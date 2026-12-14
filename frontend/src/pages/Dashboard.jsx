import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../store/authStore';
import { StatusChip, Modal, ConfirmModal, EmptyState, Spinner, Toast, ErrorNote } from '../components/ui';
import Icon from '../components/Icon';
import HostLayout from '../components/HostLayout';
import { Spotlight, AnimatedNumber, fadeUp, stagger } from '../components/fx';
import { formatDate, cx } from '../lib/utils';

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'draft', label: 'Drafts' },
  { value: 'live', label: 'Live' },
  { value: 'ended', label: 'Ended' },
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
  const [params, setParams] = useSearchParams();
  const [templating, setTemplating] = useState(null);

  // Sidebar "New session" links here with ?new=1
  useEffect(() => {
    if (params.get('new') === '1') {
      setCreating(true);
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  const applyTemplate = async (tpl) => {
    setTemplating(tpl.title);
    try {
      const { data } = await api.post('/sessions', { title: tpl.title });
      for (const q of tpl.questions) await api.post(`/sessions/${data.session.id}/questions`, q);
      navigate(`/sessions/${data.session.id}/edit`);
    } catch (err) {
      setToast({ message: errorMessage(err), tone: 'error' });
      setTemplating(null);
    }
  };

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
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const stats = [
    { label: 'Sessions', v: data?.total || 0, icon: 'layers' },
    { label: 'Participants', v: items.reduce((a, s) => a + s.participantCount, 0), icon: 'users', note: 'on this page' },
    { label: 'Live now', v: items.filter((s) => s.status === 'live').length, icon: 'wifi' },
    { label: 'Questions', v: items.reduce((a, s) => a + s.questionCount, 0), icon: 'help', note: 'on this page' },
  ];

  return (
    <HostLayout>
      <div className="w-full">
        {/* Heading */}
        <motion.div variants={stagger(0.08)} initial="hidden" animate="show" className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <motion.p variants={fadeUp} className="eyebrow">{greet}</motion.p>
            <motion.h1 variants={fadeUp} className="mt-3 text-5xl font-semibold">
              {user?.name?.split(' ')[0]}<span className="serif text-sage-600">’s sessions</span>
            </motion.h1>
          </div>
          <motion.button variants={fadeUp} whileTap={{ scale: 0.96 }} className="btn btn-primary h-12 px-6" onClick={() => setCreating(true)}>
            <Icon name="plus" className="h-4 w-4" /> New session
          </motion.button>
        </motion.div>

        {/* Stats */}
        <motion.div className="mt-10 grid gap-5 sm:grid-cols-2 xl:grid-cols-4" variants={stagger(0.08, 0.2)} initial="hidden" animate="show">
          {stats.map((s, i) => (
            <motion.div key={s.label} variants={fadeUp} className={cx('flex items-center justify-between rounded-3xl p-6', i === 0 ? 'neu-sage' : 'card')}>
              <div>
                <p className={cx('text-sm', i === 0 ? 'text-cream-50/70' : 'text-ink-500')}>{s.label} {s.note && <span className="text-xs opacity-70">· {s.note}</span>}</p>
                <p className="mt-1 font-data text-4xl font-semibold tracking-tight"><AnimatedNumber value={s.v} /></p>
              </div>
              <span className={cx('grid h-12 w-12 place-items-center rounded-2xl', i === 0 ? 'neu-sage-inset' : 'neu-inset-sm text-ink-700')}>
                <Icon name={s.icon} />
              </span>
            </motion.div>
          ))}
        </motion.div>

        {/* Templates */}
        <section className="mt-12">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Quick start</p>
              <h2 className="mt-2 text-2xl font-semibold">Start from a <span className="serif text-sage-600">template</span></h2>
            </div>
            <p className="hidden text-sm text-ink-400 md:block">Ready-made questions you can edit before going live.</p>
          </div>
          <motion.div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-4" variants={stagger(0.06, 0.1)} initial="hidden" animate="show">
            {TEMPLATES.map((tpl) => (
              <motion.button
                key={tpl.title}
                variants={fadeUp}
                whileHover={{ y: -4 }}
                whileTap={{ scale: 0.98 }}
                disabled={!!templating}
                onClick={() => applyTemplate(tpl)}
                className="card group flex flex-col items-start p-5 text-left transition disabled:opacity-60"
              >
                <span className="neu-inset-sm grid h-11 w-11 place-items-center rounded-2xl text-sage-700 transition group-hover:text-sage-600">
                  {templating === tpl.title ? <Spinner className="h-4 w-4" /> : <Icon name={tpl.icon} />}
                </span>
                <p className="mt-4 font-semibold">{tpl.title}</p>
                <p className="mt-1 text-sm text-ink-500">{tpl.text}</p>
                <span className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-sage-700">
                  {tpl.questions.length} questions <Icon name="arrowRight" className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
                </span>
              </motion.button>
            ))}
          </motion.div>
        </section>

        {/* Toolbar */}
        <div className="mt-12 flex flex-wrap items-center justify-between gap-3">
          <div className="flex rounded-full neu-sm p-1" role="tablist">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                role="tab"
                aria-selected={status === f.value}
                onClick={() => { setStatus(f.value); setPage(1); }}
                className={cx('relative rounded-full px-4 py-2 text-sm font-semibold transition-colors', status === f.value ? 'text-ink-900' : 'text-ink-500 hover:text-ink-900')}
              >
                {status === f.value && <motion.span layoutId="dash-filter" className="absolute inset-0 rounded-full neu-inset" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                <span className="relative">{f.label}</span>
              </button>
            ))}
          </div>
          <div className="relative w-full max-w-xs">
            <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input className="input h-11 min-h-0 rounded-full pl-11" placeholder="Search sessions" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search sessions" />
          </div>
        </div>

        {/* Grid */}
        <div className="mt-6">
          {!data ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton h-56 rounded-3xl" />)}
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon="layers"
              title={query || status ? 'No sessions match' : 'No sessions yet'}
              text={query || status ? 'Try another search or filter.' : 'Create your first session and add a question. It takes under a minute.'}
              action={!query && !status && <button className="btn btn-primary" onClick={() => setCreating(true)}><Icon name="plus" className="h-4 w-4" /> Create a session</button>}
            />
          ) : (
            <motion.div key={`${status}-${query}-${page}`} className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" variants={stagger(0.06)} initial="hidden" animate="show">
              {items.map((s) => (
                <motion.div key={s.id} variants={fadeUp}>
                  <SessionCard s={s} onDuplicate={() => duplicate(s)} onDelete={() => setToDelete(s)} />
                </motion.div>
              ))}
            </motion.div>
          )}
        </div>

        {data && data.pages > 1 && (
          <div className="mt-10 flex items-center justify-center gap-3">
            <button className="btn btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><Icon name="arrowLeft" className="h-4 w-4" /> Prev</button>
            <span className="font-data text-sm text-ink-500">{page} / {data.pages}</span>
            <button className="btn btn-secondary" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>Next <Icon name="arrowRight" className="h-4 w-4" /></button>
          </div>
        )}
      </div>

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
    </HostLayout>
  );
}

function SessionCard({ s, onDuplicate, onDelete }) {
  const live = s.status === 'live';
  const primary = live
    ? { to: `/sessions/${s.id}/present`, label: 'Present', icon: 'play' }
    : s.status === 'ended'
      ? { to: `/sessions/${s.id}/summary`, label: 'Summary', icon: 'chart' }
      : { to: `/sessions/${s.id}/edit`, label: 'Edit', icon: 'edit' };
  return (
    <motion.div whileHover={{ y: -4 }} transition={{ type: 'spring', stiffness: 300, damping: 22 }} className="h-full">
      <Spotlight className={cx('h-full rounded-3xl', live ? 'card border-beam' : 'card')}>
        <article className="flex h-full flex-col p-6">
          <div className="flex items-start justify-between gap-2">
            <StatusChip status={s.status} />
            {live && s.code && <span className="font-data text-sm font-semibold tracking-[0.2em] text-sage-700">{s.code}</span>}
          </div>
          <h2 className="mt-5 line-clamp-2 text-xl font-semibold leading-snug">{s.title}</h2>
          <p className={cx('mt-2 flex items-center gap-1.5 text-sm', 'text-ink-400')}>
            <Icon name="calendar" className="h-3.5 w-3.5" /> {formatDate(s.createdAt)}
          </p>
          <div className={cx('mt-5 flex gap-5 text-sm', 'text-ink-600')}>
            <span className="flex items-center gap-1.5"><Icon name="help" className="h-4 w-4" /> {s.questionCount} questions</span>
            <span className="flex items-center gap-1.5"><Icon name="users" className="h-4 w-4" /> {s.participantCount}</span>
          </div>
          <div className={cx('mt-auto flex items-center gap-1 pt-6', live ? 'border-cream-50/10' : '')}>
            <Link to={primary.to} className={cx('btn min-h-10 flex-1', live ? 'btn-accent' : 'btn-primary')}>
              <Icon name={primary.icon} className="h-4 w-4" /> {primary.label}
            </Link>
            {live && (
              <Link to={`/sessions/${s.id}/edit`} className="btn btn-glass min-h-10 px-3" aria-label="Edit questions"><Icon name="edit" className="h-4 w-4" /></Link>
            )}
            <button className={cx('btn min-h-10 px-3', live ? 'btn-glass' : 'btn-ghost')} onClick={onDuplicate} title="Duplicate" aria-label="Duplicate session"><Icon name="copy" className="h-4 w-4" /></button>
            <button className={cx('btn min-h-10 px-3', live ? 'btn-glass' : 'btn-ghost')} onClick={onDelete} title="Delete" aria-label="Delete session"><Icon name="trash" className="h-4 w-4" /></button>
          </div>
        </article>
      </Spotlight>
    </motion.div>
  );
}

const TEMPLATES = [
  {
    title: 'Class check-in',
    icon: 'target',
    text: 'See who is following and who needs help.',
    questions: [
      { type: 'rating', text: 'How clear was today’s lesson?' },
      { type: 'mcq', text: 'Which topic needs more practice?', options: [{ id: 'a', label: 'Topic 1' }, { id: 'b', label: 'Topic 2' }, { id: 'c', label: 'Topic 3' }] },
      { type: 'open', text: 'What is one thing you are still unsure about?' },
    ],
  },
  {
    title: 'Team retro',
    icon: 'layers',
    text: 'Reflect on the sprint together.',
    questions: [
      { type: 'cloud', text: 'One word for this sprint?' },
      { type: 'open', text: 'What should we keep doing?' },
      { type: 'open', text: 'What should we change?' },
      { type: 'rating', text: 'How happy are you with the sprint?' },
    ],
  },
  {
    title: 'Event feedback',
    icon: 'star',
    text: 'Collect quick ratings after a talk or event.',
    questions: [
      { type: 'rating', text: 'How would you rate the event overall?' },
      { type: 'multi', text: 'Which parts did you enjoy?', options: [{ id: 'a', label: 'Talks' }, { id: 'b', label: 'Networking' }, { id: 'c', label: 'Workshops' }, { id: 'd', label: 'Venue' }] },
      { type: 'open', text: 'Anything we should improve next time?' },
    ],
  },
  {
    title: 'Icebreaker',
    icon: 'sparkle',
    text: 'Warm up the room in two minutes.',
    questions: [
      { type: 'cloud', text: 'Describe your morning in one word' },
      { type: 'mcq', text: 'Tea or coffee?', options: [{ id: 'a', label: 'Tea' }, { id: 'b', label: 'Coffee' }, { id: 'c', label: 'Neither' }] },
    ],
  },
];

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
    <Modal open={open} onClose={onClose} title="New session">
      <form onSubmit={submit}>
        <label className="label" htmlFor="session-title">Session name</label>
        <input id="session-title" className="input" autoFocus maxLength={120} placeholder="e.g. Friday all-hands" value={title} onChange={(e) => setTitle(e.target.value)} />
        <div className="mt-3 flex flex-wrap gap-2">
          <AnimatePresence>
            {IDEAS.map((idea, i) => (
              <motion.button
                type="button"
                key={idea}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.05 }}
                onClick={() => setTitle(idea)}
                className="rounded-full neu-sm px-3 py-1 text-xs font-medium text-ink-600 transition neu-press hover:text-ink-900"
              >
                {idea}
              </motion.button>
            ))}
          </AnimatePresence>
        </div>
        {error && <div className="mt-3"><ErrorNote>{error}</ErrorNote></div>}
        <div className="mt-7 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy || !title.trim()}>{busy ? <Spinner className="h-4 w-4" /> : <>Create <Icon name="arrowRight" className="h-4 w-4" /></>}</button>
        </div>
      </form>
    </Modal>
  );
}
