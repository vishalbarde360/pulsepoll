import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api, errorMessage } from '../lib/api';
import { HostHeader, StatusChip, Spinner, Toast, FullPageSpinner, EmptyState } from '../components/ui';
import { AuroraBackground, AnimatedNumber, Reveal, useConfetti, fadeUp, stagger } from '../components/fx';
import ResultsView from '../components/Results';
import { QUESTION_TYPES, formatDate, gradientOf } from '../lib/utils';

export default function Summary() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState(null);
  const [confetti, fireConfetti] = useConfetti();

  useEffect(() => {
    api
      .get(`/sessions/${id}/summary`)
      .then(({ data }) => {
        setData(data);
        if (data.session.status === 'ended' && data.stats.votes > 0) setTimeout(() => fireConfetti({ count: 120, y: 30 }), 400);
      })
      .catch((err) => {
        setToast({ message: errorMessage(err), tone: 'error' });
        setTimeout(() => navigate('/dashboard'), 1200);
      });
  }, [id, navigate, fireConfetti]);

  const exportCsv = async () => {
    setExporting(true);
    try {
      const res = await api.get(`/sessions/${id}/export.csv`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pulsepoll-${data.session.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setToast({ message: 'CSV downloaded' });
    } catch (err) {
      setToast({ message: errorMessage(err, 'Export failed'), tone: 'error' });
    } finally {
      setExporting(false);
    }
  };

  if (!data) return <FullPageSpinner />;
  const { session, stats, items } = data;
  const tiles = [
    { label: 'Participants', value: stats.participants, icon: '👥' },
    { label: 'Votes', value: stats.votes, icon: '🗳️' },
    { label: 'Questions', value: stats.questions, icon: '❓' },
    { label: 'Q&A items', value: stats.qnaItems, icon: '🙋' },
  ];

  return (
    <div className="relative min-h-screen">
      <AuroraBackground intensity={0.6} />
      {confetti}
      <HostHeader>
        <Link to="/dashboard" className="hidden text-sm font-bold text-slate-500 hover:text-primary sm:inline">← Dashboard</Link>
      </HostHeader>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <StatusChip status={session.status} />
            <h1 className="mt-3 text-4xl font-extrabold">
              {session.title} <span className="inline-block animate-wiggle">🏆</span>
            </h1>
            <p className="mt-1 font-medium text-slate-500">
              {session.startedAt ? `Ran ${formatDate(session.startedAt)}` : `Created ${formatDate(session.createdAt)}`}
              {session.endedAt && ` · ended ${formatDate(session.endedAt)}`}
            </p>
          </div>
          <div className="flex gap-2">
            {session.status === 'live' && <Link to={`/sessions/${id}/present`} className="btn btn-secondary">Back to presenter</Link>}
            <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.95 }} className="btn btn-primary" onClick={exportCsv} disabled={exporting}>
              {exporting ? <Spinner className="h-4 w-4" /> : '⬇'} Export CSV
            </motion.button>
          </div>
        </motion.div>

        <motion.div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4" variants={stagger(0.1, 0.15)} initial="hidden" animate="show">
          {tiles.map((t, i) => (
            <motion.div key={t.label} variants={fadeUp} whileHover={{ y: -6, rotate: i % 2 ? 1.5 : -1.5 }} className="relative overflow-hidden rounded-3xl p-5 text-white shadow-xl" style={{ backgroundImage: gradientOf(i) }}>
              <span className="absolute -right-3 -top-3 text-6xl opacity-25">{t.icon}</span>
              <p className="relative text-sm font-bold text-white/85">{t.label}</p>
              <p className="relative mt-1 font-data text-4xl font-extrabold"><AnimatedNumber value={t.value} /></p>
            </motion.div>
          ))}
        </motion.div>

        <div className="mt-10 space-y-6">
          {items.length === 0 && <EmptyState icon="📭" title="No questions in this session" />}
          {items.map((item, i) => (
            <Reveal key={item.question.id} delay={0.05}>
              <article className="card relative overflow-hidden p-7">
                <div className="absolute inset-y-0 left-0 w-1.5" style={{ backgroundImage: gradientOf(i) }} />
                <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-500">
                  <span className="rounded-full px-2.5 py-0.5 font-data text-white" style={{ backgroundImage: gradientOf(i) }}>Q{i + 1}</span>
                  <span>{QUESTION_TYPES[item.question.type].icon} {QUESTION_TYPES[item.question.type].label}</span>·
                  <span>{item.results.total} response{item.results.total === 1 ? '' : 's'}</span>
                </div>
                <h2 className="mt-2 text-2xl font-extrabold">{item.question.text}</h2>
                {item.top && item.question.type !== 'open' && (
                  <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-700">
                    👑 Top answer: <b>{item.top.label}</b> ({item.top.count})
                  </p>
                )}
                <div className="mt-6">
                  <ResultsView question={item.question} results={item.results} showCorrect={item.question.correctOptionIds?.length > 0} />
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </main>
      <Toast message={toast?.message} tone={toast?.tone} onDone={() => setToast(null)} />
    </div>
  );
}
