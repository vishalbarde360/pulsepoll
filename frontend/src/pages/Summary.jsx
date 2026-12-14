import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api, errorMessage } from '../lib/api';
import { HostHeader, StatusChip, Spinner, Toast, FullPageSpinner, EmptyState } from '../components/ui';
import Icon from '../components/Icon';
import { Backdrop, AnimatedNumber, Reveal, useConfetti, fadeUp, stagger } from '../components/fx';
import ResultsView from '../components/Results';
import { QUESTION_TYPES, formatDate, cx } from '../lib/utils';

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
        if (data.session.status === 'ended' && data.stats.votes > 0) setTimeout(() => fireConfetti({ count: 90, y: 25 }), 500);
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
    { label: 'Participants', value: stats.participants, icon: 'users' },
    { label: 'Votes', value: stats.votes, icon: 'chart' },
    { label: 'Questions', value: stats.questions, icon: 'help' },
    { label: 'Q&A items', value: stats.qnaItems, icon: 'message' },
  ];

  return (
    <div className="relative min-h-screen">
      <Backdrop glow={false} />
      {confetti}
      <HostHeader>
        <Link to="/dashboard" className="hidden items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-ink-900 sm:flex">
          <Icon name="arrowLeft" className="h-4 w-4" /> Dashboard
        </Link>
      </HostHeader>
      <main className="mx-auto max-w-5xl px-5 py-10">
        <motion.div variants={stagger(0.08)} initial="hidden" animate="show" className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <motion.div variants={fadeUp} className="flex items-center gap-3">
              <StatusChip status={session.status} />
              <span className="flex items-center gap-1.5 text-sm text-ink-400">
                <Icon name="calendar" className="h-3.5 w-3.5" />
                {session.startedAt ? formatDate(session.startedAt) : formatDate(session.createdAt)}
              </span>
            </motion.div>
            <motion.h1 variants={fadeUp} className="mt-4 max-w-2xl text-5xl font-semibold leading-tight">
              {session.title} <span className="serif text-sage-600">recap</span>
            </motion.h1>
          </div>
          <motion.div variants={fadeUp} className="flex gap-2">
            {session.status === 'live' && <Link to={`/sessions/${id}/present`} className="btn btn-secondary"><Icon name="monitor" className="h-4 w-4" /> Presenter</Link>}
            <button className="btn btn-primary" onClick={exportCsv} disabled={exporting}>
              {exporting ? <Spinner className="h-4 w-4" /> : <Icon name="download" className="h-4 w-4" />} Export CSV
            </button>
          </motion.div>
        </motion.div>

        <motion.div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4" variants={stagger(0.08, 0.2)} initial="hidden" animate="show">
          {tiles.map((t, i) => (
            <motion.div key={t.label} variants={fadeUp} whileHover={{ y: -4 }} className={cx('rounded-3xl p-6', i === 0 ? 'bg-ink-900 text-cream-50' : i === 1 ? 'bg-sage-400 text-ink-950' : 'card')}>
              <Icon name={t.icon} className={cx('h-5 w-5', i === 0 ? 'text-sage-300' : i === 1 ? 'text-ink-900' : 'text-ink-400')} />
              <p className="mt-6 font-data text-4xl font-semibold tracking-tight"><AnimatedNumber value={t.value} /></p>
              <p className={cx('mt-1 text-sm', i === 0 ? 'text-cream-50/55' : i === 1 ? 'text-ink-800/70' : 'text-ink-500')}>{t.label}</p>
            </motion.div>
          ))}
        </motion.div>

        <div className="mt-14 space-y-4">
          {items.length === 0 && <EmptyState icon="inbox" title="No questions in this session" />}
          {items.map((item, i) => (
            <Reveal key={item.question.id}>
              <article className="card p-8">
                <div className="flex flex-wrap items-center gap-3 text-sm text-ink-400">
                  <span className="font-data font-semibold text-ink-900">{String(i + 1).padStart(2, '0')}</span>
                  <span className="h-4 w-px bg-ink-900/10" />
                  <span className="flex items-center gap-1.5"><Icon name={QUESTION_TYPES[item.question.type].icon} className="h-4 w-4" /> {QUESTION_TYPES[item.question.type].label}</span>
                  <span className="h-4 w-px bg-ink-900/10" />
                  <span>{item.results.total} response{item.results.total === 1 ? '' : 's'}</span>
                </div>
                <h2 className="mt-3 text-2xl font-semibold leading-snug">{item.question.text}</h2>
                {item.top && item.question.type !== 'open' && (
                  <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-sage-100 px-3.5 py-1.5 text-sm text-sage-800">
                    <Icon name="crown" className="h-4 w-4" /> Top answer: <b className="font-semibold">{item.top.label}</b> <span className="font-data">({item.top.count})</span>
                  </p>
                )}
                <div className="mt-7">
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
