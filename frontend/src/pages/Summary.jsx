import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, errorMessage } from '../lib/api';
import { HostHeader, StatusChip, Spinner, Toast, FullPageSpinner, EmptyState } from '../components/ui';
import ResultsView from '../components/Results';
import { QUESTION_TYPES, formatDate } from '../lib/utils';

export default function Summary() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    api
      .get(`/sessions/${id}/summary`)
      .then(({ data }) => setData(data))
      .catch((err) => {
        setToast({ message: errorMessage(err), tone: 'error' });
        setTimeout(() => navigate('/dashboard'), 1200);
      });
  }, [id, navigate]);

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
    <div className="min-h-screen">
      <HostHeader>
        <Link to="/dashboard" className="hidden text-sm font-semibold text-slate-500 hover:text-primary sm:inline">← Dashboard</Link>
      </HostHeader>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <StatusChip status={session.status} />
            <h1 className="mt-2 text-3xl font-extrabold">{session.title}</h1>
            <p className="text-slate-500">
              {session.startedAt ? `Ran ${formatDate(session.startedAt)}` : `Created ${formatDate(session.createdAt)}`}
              {session.endedAt && ` · ended ${formatDate(session.endedAt)}`}
            </p>
          </div>
          <div className="flex gap-2">
            {session.status === 'live' && <Link to={`/sessions/${id}/present`} className="btn btn-secondary">Back to presenter</Link>}
            <button className="btn btn-primary" onClick={exportCsv} disabled={exporting}>
              {exporting ? <Spinner className="h-4 w-4" /> : '⬇'} Export CSV
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {tiles.map((t) => (
            <div key={t.label} className="card p-5">
              <p className="text-sm font-semibold text-slate-500">{t.icon} {t.label}</p>
              <p className="mt-1 font-data text-3xl font-extrabold">{t.value}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 space-y-4">
          {items.length === 0 && <EmptyState icon="📭" title="No questions in this session" />}
          {items.map((item, i) => (
            <article key={item.question.id} className="card p-6">
              <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-500">
                <span className="font-data">Q{i + 1}</span>·<span>{QUESTION_TYPES[item.question.type].label}</span>·
                <span>{item.results.total} response{item.results.total === 1 ? '' : 's'}</span>
              </div>
              <h2 className="mt-1 text-xl font-bold">{item.question.text}</h2>
              {item.top && item.question.type !== 'open' && (
                <p className="mt-1 text-sm text-slate-500">
                  Top answer: <b className="text-ink">{item.top.label}</b> ({item.top.count})
                </p>
              )}
              <div className="mt-5">
                <ResultsView question={item.question} results={item.results} showCorrect={item.question.correctOptionIds?.length > 0} />
              </div>
            </article>
          ))}
        </div>
      </main>
      <Toast message={toast?.message} tone={toast?.tone} onDone={() => setToast(null)} />
    </div>
  );
}
