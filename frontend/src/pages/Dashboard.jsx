import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, errorMessage } from '../lib/api';
import { HostHeader, StatusChip, Modal, ConfirmModal, EmptyState, Spinner, Toast } from '../components/ui';
import { formatDate, cx } from '../lib/utils';

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'draft', label: 'Drafts' },
  { value: 'live', label: 'Live' },
  { value: 'ended', label: 'Ended' },
];

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [toast, setToast] = useState(null);
  const navigate = useNavigate();

  // Debounce the search box.
  useEffect(() => {
    const t = setTimeout(() => { setQuery(q.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/sessions', { params: { page, limit: 12, status: status || undefined, q: query || undefined } });
      setData(data);
    } catch (err) {
      setToast({ message: errorMessage(err), tone: 'error' });
      setData((d) => d || { items: [], total: 0, pages: 1 });
    }
  }, [page, status, query]);

  useEffect(() => { load(); }, [load]);

  const duplicate = async (s) => {
    try {
      await api.post(`/sessions/${s.id}/duplicate`);
      setToast({ message: 'Session duplicated' });
      load();
    } catch (err) {
      setToast({ message: errorMessage(err), tone: 'error' });
    }
  };

  const remove = async () => {
    try {
      await api.delete(`/sessions/${toDelete.id}`);
      setToDelete(null);
      setToast({ message: 'Session deleted' });
      load();
    } catch (err) {
      setToast({ message: errorMessage(err), tone: 'error' });
    }
  };

  return (
    <div className="min-h-screen">
      <HostHeader />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold">Your sessions</h1>
            <p className="text-slate-500">Build a poll, go live, share the code.</p>
          </div>
          <button className="btn btn-primary" onClick={() => setCreating(true)}>＋ New session</button>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <input className="input max-w-xs" placeholder="Search sessions…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search sessions" />
          <div className="flex rounded-xl border border-slate-200 bg-white p-1" role="tablist">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                role="tab"
                aria-selected={status === f.value}
                onClick={() => { setStatus(f.value); setPage(1); }}
                className={cx('rounded-lg px-3 py-1.5 text-sm font-semibold transition', status === f.value ? 'bg-primary text-white' : 'text-slate-600 hover:bg-slate-100')}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6">
          {!data ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-44 rounded-2xl" />)}
            </div>
          ) : data.items.length === 0 ? (
            <EmptyState
              icon="🗳️"
              title={query || status ? 'No sessions match' : 'No sessions yet'}
              text={query || status ? 'Try another search or filter.' : 'Create your first session and add a question. It takes under a minute.'}
              action={!query && !status && <button className="btn btn-primary" onClick={() => setCreating(true)}>Create a session</button>}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.items.map((s) => (
                <SessionCard key={s.id} s={s} onDuplicate={() => duplicate(s)} onDelete={() => setToDelete(s)} />
              ))}
            </div>
          )}
        </div>

        {data && data.pages > 1 && (
          <div className="mt-8 flex items-center justify-center gap-3">
            <button className="btn btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Prev</button>
            <span className="text-sm font-semibold text-slate-500">Page {page} of {data.pages}</span>
            <button className="btn btn-secondary" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>Next →</button>
          </div>
        )}
      </main>

      <CreateModal open={creating} onClose={() => setCreating(false)} onCreated={(s) => navigate(`/sessions/${s.id}/edit`)} />
      <ConfirmModal
        open={!!toDelete}
        title="Delete session?"
        message={`“${toDelete?.title}” and all its questions, votes and Q&A will be permanently deleted.`}
        confirmLabel="Delete"
        danger
        onConfirm={remove}
        onClose={() => setToDelete(null)}
      />
      <Toast message={toast?.message} tone={toast?.tone} onDone={() => setToast(null)} />
    </div>
  );
}

function SessionCard({ s, onDuplicate, onDelete }) {
  const primary =
    s.status === 'live'
      ? { to: `/sessions/${s.id}/present`, label: 'Present ▶' }
      : s.status === 'ended'
        ? { to: `/sessions/${s.id}/summary`, label: 'View summary' }
        : { to: `/sessions/${s.id}/edit`, label: 'Edit' };
  return (
    <article className="card flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-2">
        <StatusChip status={s.status} />
        {s.status === 'live' && s.code && <span className="font-data text-sm font-extrabold tracking-widest text-primary">{s.code}</span>}
      </div>
      <h2 className="mt-3 line-clamp-2 text-lg font-bold">{s.title}</h2>
      <p className="mt-1 text-sm text-slate-500">{formatDate(s.createdAt)}</p>
      <div className="mt-3 flex gap-4 text-sm font-semibold text-slate-600">
        <span>❓ {s.questionCount} question{s.questionCount === 1 ? '' : 's'}</span>
        <span>👥 {s.participantCount}</span>
      </div>
      <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4">
        <Link to={primary.to} className="btn btn-primary min-h-9 flex-1 py-1.5 text-sm">{primary.label}</Link>
        {s.status !== 'draft' && s.status !== 'ended' && (
          <Link to={`/sessions/${s.id}/edit`} className="btn btn-ghost min-h-9 px-3 py-1.5 text-sm">Edit</Link>
        )}
        <button className="btn btn-ghost min-h-9 px-3 py-1.5 text-sm" onClick={onDuplicate} title="Duplicate" aria-label="Duplicate session">⧉</button>
        <button className="btn btn-ghost min-h-9 px-3 py-1.5 text-sm text-rose-600 hover:bg-rose-50 hover:text-rose-700" onClick={onDelete} title="Delete" aria-label="Delete session">🗑</button>
      </div>
    </article>
  );
}

function CreateModal({ open, onClose, onCreated }) {
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/sessions', { title: title.trim() });
      setTitle('');
      onCreated(data.session);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} title="New session">
      <form onSubmit={submit}>
        <label className="label" htmlFor="session-title">Session name</label>
        <input id="session-title" className="input" autoFocus maxLength={120} placeholder="e.g. Friday all-hands" value={title} onChange={(e) => setTitle(e.target.value)} />
        {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy || !title.trim()}>{busy && <Spinner className="h-4 w-4" />} Create</button>
        </div>
      </form>
    </Modal>
  );
}
