import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../store/authStore';
import { HostHeader, StatusChip, Modal, ConfirmModal, EmptyState, Spinner, Toast } from '../components/ui';
import { AuroraBackground, TiltCard, AnimatedNumber, fadeUp, stagger } from '../components/fx';
import { formatDate, cx, gradientOf } from '../lib/utils';

const FILTERS = [
  { value: '', label: 'All', icon: '✦' },
  { value: 'draft', label: 'Drafts', icon: '✏️' },
  { value: 'live', label: 'Live', icon: '🔴' },
  { value: 'ended', label: 'Ended', icon: '✅' },
];

export default function Dashboard() {
  const user = useAuth((s) => s.user);
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [toast, setToast] = useState(null);
  const navigate = useNavigate();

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

  const items = data?.items || [];
  const totals = {
    sessions: data?.total || 0,
    participants: items.reduce((a, s) => a + s.participantCount, 0),
    live: items.filter((s) => s.status === 'live').length,
  };
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="relative min-h-screen">
      <AuroraBackground intensity={0.5} />
      <HostHeader />
      <main className="mx-auto max-w-6xl px-4 py-8">
        {/* Welcome banner */}
        <motion.section
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 120, damping: 18 }}
          className="relative overflow-hidden rounded-[2rem] bg-night p-8 text-white shadow-2xl shadow-violet-900/30"
        >
          <div className="absolute -right-10 -top-20 h-72 w-72 animate-blob rounded-full bg-fuchsia-500/50 blur-3xl" />
          <div className="absolute -bottom-24 left-10 h-72 w-72 animate-blob rounded-full bg-violet-600/50 blur-3xl [animation-delay:-6s]" />
          <div className="absolute inset-0 bg-grid-dark" />
          <div className="relative flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="font-semibold text-white/60">{greet},</p>
              <h1 className="mt-1 text-4xl font-extrabold">
                {user?.name?.split(' ')[0]} <motion.span className="inline-block" animate={{ rotate: [0, 18, -8, 18, 0] }} transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 2 }}>👋</motion.span>
              </h1>
              <p className="mt-2 text-white/70">Build a poll, go live, and watch the room light up.</p>
            </div>
            <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="btn btn-primary px-7 py-3.5 text-base" onClick={() => setCreating(true)}>
              ＋ New session
            </motion.button>
          </div>
          <div className="relative mt-8 grid grid-cols-3 gap-3">
            {[
              { label: 'Sessions', v: totals.sessions, icon: '🗂️' },
              { label: 'Participants (this page)', v: totals.participants, icon: '👥' },
              { label: 'Live now', v: totals.live, icon: '🔴' },
            ].map((t, i) => (
              <motion.div key={t.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.1 }} className="card-dark p-4">
                <p className="text-xs font-bold text-white/60 sm:text-sm">{t.icon} {t.label}</p>
                <p className="mt-1 font-data text-3xl font-extrabold"><AnimatedNumber value={t.v} /></p>
              </motion.div>
            ))}
          </div>
        </motion.section>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <div className="relative w-full max-w-xs">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2" aria-hidden="true">🔎</span>
            <input className="input pl-11" placeholder="Search sessions…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search sessions" />
          </div>
          <div className="flex rounded-2xl border border-violet-100 bg-white/80 p-1 backdrop-blur" role="tablist">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                role="tab"
                aria-selected={status === f.value}
                onClick={() => { setStatus(f.value); setPage(1); }}
                className={cx('relative rounded-xl px-3.5 py-2 text-sm font-bold transition-colors', status === f.value ? 'text-white' : 'text-slate-600 hover:text-primary')}
              >
                {status === f.value && <motion.span layoutId="dash-filter" className="absolute inset-0 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-500 shadow-md shadow-fuchsia-500/30" transition={{ type: 'spring', stiffness: 400, damping: 30 }} />}
                <span className="relative">{f.icon} {f.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6">
          {!data ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-52 rounded-3xl" />)}
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon="🗳️"
              title={query || status ? 'No sessions match' : 'No sessions yet'}
              text={query || status ? 'Try another search or filter.' : 'Create your first session and add a question. It takes under a minute.'}
              action={!query && !status && <button className="btn btn-primary" onClick={() => setCreating(true)}>Create a session ✨</button>}
            />
          ) : (
            <motion.div key={`${status}-${query}-${page}`} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" variants={stagger(0.07)} initial="hidden" animate="show">
              {items.map((s, i) => (
                <motion.div key={s.id} variants={fadeUp}>
                  <SessionCard s={s} index={i} onDuplicate={() => duplicate(s)} onDelete={() => setToDelete(s)} />
                </motion.div>
              ))}
            </motion.div>
          )}
        </div>

        {data && data.pages > 1 && (
          <div className="mt-10 flex items-center justify-center gap-3">
            <button className="btn btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Prev</button>
            <span className="rounded-full bg-white px-4 py-2 text-sm font-bold text-slate-500 shadow-sm">Page {page} of {data.pages}</span>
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

function SessionCard({ s, index, onDuplicate, onDelete }) {
  const primary =
    s.status === 'live'
      ? { to: `/sessions/${s.id}/present`, label: 'Present ▶' }
      : s.status === 'ended'
        ? { to: `/sessions/${s.id}/summary`, label: 'View summary' }
        : { to: `/sessions/${s.id}/edit`, label: 'Edit ✏️' };
  return (
    <TiltCard className="h-full rounded-3xl" max={6}>
      <article className="card relative flex h-full flex-col overflow-hidden p-5">
        <div className="absolute inset-x-0 top-0 h-1.5" style={{ backgroundImage: gradientOf(index) }} />
        <div className="absolute -right-10 -top-10 h-28 w-28 rounded-full opacity-20 blur-2xl" style={{ backgroundImage: gradientOf(index) }} />
        <div className="relative flex items-start justify-between gap-2">
          <StatusChip status={s.status} />
          {s.status === 'live' && s.code && <span className="text-gradient font-data text-sm font-extrabold tracking-widest">{s.code}</span>}
        </div>
        <h2 className="relative mt-4 line-clamp-2 text-lg font-extrabold">{s.title}</h2>
        <p className="relative mt-1 text-sm font-medium text-slate-500">📅 {formatDate(s.createdAt)}</p>
        <div className="relative mb-5 mt-4 flex gap-2 text-sm font-bold">
          <span className="rounded-full bg-violet-50 px-3 py-1 text-violet-700">❓ {s.questionCount}</span>
          <span className="rounded-full bg-pink-50 px-3 py-1 text-pink-700">👥 {s.participantCount}</span>
        </div>
        <div className="relative mt-auto flex items-center gap-1.5 border-t border-violet-50 pt-4">
          <Link to={primary.to} className="btn btn-primary min-h-10 flex-1 py-2 text-sm">{primary.label}</Link>
          {s.status === 'live' && <Link to={`/sessions/${s.id}/edit`} className="btn btn-ghost min-h-10 px-3 text-sm">Edit</Link>}
          <motion.button whileHover={{ rotate: 12 }} className="btn btn-ghost min-h-10 px-3 text-sm" onClick={onDuplicate} title="Duplicate" aria-label="Duplicate session">⧉</motion.button>
          <motion.button whileHover={{ rotate: -12 }} className="btn btn-ghost min-h-10 px-3 text-sm text-rose-600 hover:bg-rose-50 hover:text-rose-700" onClick={onDelete} title="Delete" aria-label="Delete session">🗑</motion.button>
        </div>
      </article>
    </TiltCard>
  );
}

const IDEAS = ['Friday all-hands', 'Physics quiz · Chapter 4', 'Product launch Q&A', 'Sprint retro'];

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
    <Modal open={open} onClose={onClose} title="✨ New session">
      <form onSubmit={submit}>
        <label className="label" htmlFor="session-title">Session name</label>
        <input id="session-title" className="input" autoFocus maxLength={120} placeholder="e.g. Friday all-hands" value={title} onChange={(e) => setTitle(e.target.value)} />
        <div className="mt-3 flex flex-wrap gap-2">
          <AnimatePresence>
            {IDEAS.map((idea, i) => (
              <motion.button
                type="button"
                key={idea}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.1 + i * 0.05 }}
                whileHover={{ y: -2 }}
                onClick={() => setTitle(idea)}
                className="rounded-full border border-violet-100 bg-violet-50 px-3 py-1 text-xs font-bold text-violet-700 hover:border-primary"
              >
                {idea}
              </motion.button>
            ))}
          </AnimatePresence>
        </div>
        {error && <p className="mt-2 text-sm font-semibold text-rose-600">{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy || !title.trim()}>{busy && <Spinner className="h-4 w-4" />} Create →</button>
        </div>
      </form>
    </Modal>
  );
}
