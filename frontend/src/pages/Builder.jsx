import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { api, errorMessage } from '../lib/api';
import { Backdrop } from '../components/fx';
import { HostHeader, StatusChip, Spinner, Toast, ConfirmModal, Toggle, FullPageSpinner, ErrorNote } from '../components/ui';
import Icon from '../components/Icon';
import { QUESTION_TYPES, cx, letter } from '../lib/utils';

const LETTERS = 'abcdefgh';
const blankQuestion = (type = 'mcq') => ({
  type,
  text: '',
  options: type === 'mcq' || type === 'multi' ? [{ id: 'a', label: '' }, { id: 'b', label: '' }] : [],
  correctOptionIds: [],
  timerSec: null,
});

export default function Builder() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [editing, setEditing] = useState(null); // question id, 'new' or null
  const [previewId, setPreviewId] = useState(null);
  const [toast, setToast] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [starting, setStarting] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const dragFrom = useRef(null);

  const notify = (message, tone) => setToast({ message, tone });

  useEffect(() => {
    api
      .get(`/sessions/${id}`)
      .then(({ data }) => {
        setSession(data.session);
        setTitleDraft(data.session.title);
        setQuestions(data.questions);
        if (data.questions.length === 0) setEditing('new');
        else setPreviewId(data.questions[0].id);
      })
      .catch((err) => {
        notify(errorMessage(err), 'error');
        setTimeout(() => navigate('/dashboard'), 1200);
      });
  }, [id, navigate]);

  if (!session) return <FullPageSpinner />;
  const readOnly = session.status === 'ended';

  const saveTitle = async () => {
    const t = titleDraft.trim();
    if (!t || t === session.title) return setTitleDraft(session.title);
    try {
      const { data } = await api.patch(`/sessions/${id}`, { title: t });
      setSession(data.session);
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  };

  const saveSettings = async (patch) => {
    const prev = session;
    setSession({ ...session, settings: { ...session.settings, ...patch } });
    try {
      await api.patch(`/sessions/${id}`, { settings: patch });
    } catch (err) {
      setSession(prev);
      notify(errorMessage(err), 'error');
    }
  };

  const persistOrder = async (list) => {
    try {
      await api.put(`/sessions/${id}/order`, { questionIds: list.map((q) => q.id) });
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  };

  const move = (from, to) => {
    if (to < 0 || to >= questions.length || from === to) return;
    const list = [...questions];
    const [item] = list.splice(from, 1);
    list.splice(to, 0, item);
    setQuestions(list);
    return list;
  };

  const onSaved = (q, isNew) => {
    setQuestions((list) => (isNew ? [...list, q] : list.map((x) => (x.id === q.id ? q : x))));
    setEditing(null);
    setPreviewId(q.id);
    notify(isNew ? 'Question added' : 'Question saved');
  };

  const removeQuestion = async () => {
    try {
      await api.delete(`/questions/${toDelete.id}`);
      setQuestions((list) => list.filter((q) => q.id !== toDelete.id));
      if (editing === toDelete.id) setEditing(null);
      setToDelete(null);
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  };

  const goLive = async () => {
    setStarting(true);
    try {
      await api.post(`/sessions/${id}/start`);
      navigate(`/sessions/${id}/present`);
    } catch (err) {
      notify(errorMessage(err), 'error');
      setStarting(false);
    }
  };

  const preview = questions.find((q) => q.id === previewId) || questions[0];

  return (
    <div className="relative min-h-screen">
      <Backdrop glow={false} />
      <HostHeader>
        <Link to="/dashboard" className="hidden items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-ink-900 sm:flex">
          <Icon name="arrowLeft" className="h-4 w-4" /> Dashboard
        </Link>
      </HostHeader>
      <main className="mx-auto grid max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[1fr_340px]">
        <section>
          <div className="flex flex-wrap items-center gap-3">
            <StatusChip status={session.status} />
            {session.code && <span className="font-data text-sm font-semibold tracking-[0.2em] text-ink-500">{session.code}</span>}
            <span className="text-sm text-ink-400">· {questions.length} question{questions.length === 1 ? '' : 's'}</span>
          </div>
          <input
            className="mt-3 w-full rounded-2xl bg-transparent px-2 py-1 -ml-2 text-4xl font-semibold tracking-tight outline-none transition hover:bg-cream-50 focus:bg-cream-50 focus:ring-4 focus:ring-sage-300/40"
            value={titleDraft}
            disabled={readOnly}
            maxLength={120}
            aria-label="Session title"
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={saveTitle}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />

          <ol className="mt-8 space-y-3">
            <AnimatePresence initial={false}>
              {questions.map((q, i) => (
                <motion.li
                  key={q.id}
                  layout
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -60 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 28 }}
                  draggable={!readOnly && editing !== q.id}
                  onDragStart={() => (dragFrom.current = i)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragFrom.current !== null && dragFrom.current !== i) {
                      move(dragFrom.current, i);
                      dragFrom.current = i;
                    }
                  }}
                  onDragEnd={() => {
                    dragFrom.current = null;
                    persistOrder(questions);
                  }}
                >
                  {editing === q.id ? (
                    <QuestionEditor sessionId={id} initial={q} onCancel={() => setEditing(null)} onSaved={(nq) => onSaved(nq, false)} />
                  ) : (
                    <div
                      className={cx('group card flex cursor-pointer items-center gap-4 p-4 transition-all duration-300', preview?.id === q.id ? '!border-ink-900 shadow-[0_20px_40px_-25px_rgba(15,17,14,0.5)]' : 'hover:-translate-y-0.5')}
                      onClick={() => setPreviewId(q.id)}
                    >
                      {!readOnly && <Icon name="grip" className="h-5 w-5 shrink-0 cursor-grab text-ink-300" />}
                      <span className={cx('grid h-11 w-11 shrink-0 place-items-center rounded-2xl font-data text-sm font-semibold transition-colors', preview?.id === q.id ? 'bg-ink-900 text-sage-300' : 'bg-ink-900/[0.05] text-ink-700')}>
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{q.text}</p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-400">
                          <Icon name={QUESTION_TYPES[q.type].icon} className="h-3.5 w-3.5" /> {QUESTION_TYPES[q.type].label}
                          {q.options.length > 0 && ` · ${q.options.length} options`}
                          {q.timerSec && <><span>·</span><Icon name="clock" className="h-3.5 w-3.5" /> {q.timerSec}s</>}
                        </p>
                      </div>
                      {q.state !== 'idle' && <StatusChip status={q.state} />}
                      {!readOnly && (
                        <div className="flex shrink-0 items-center opacity-60 transition-opacity group-hover:opacity-100">
                          <button className="btn btn-ghost min-h-9 px-2" aria-label="Move up" onClick={(e) => { e.stopPropagation(); const l = move(i, i - 1); if (l) persistOrder(l); }}><Icon name="arrowUp" className="h-4 w-4" /></button>
                          <button className="btn btn-ghost min-h-9 px-2" aria-label="Move down" onClick={(e) => { e.stopPropagation(); const l = move(i, i + 1); if (l) persistOrder(l); }}><Icon name="arrowDown" className="h-4 w-4" /></button>
                          {q.state === 'idle' && (
                            <button className="btn btn-ghost min-h-9 px-2" aria-label="Edit question" onClick={(e) => { e.stopPropagation(); setEditing(q.id); }}><Icon name="edit" className="h-4 w-4" /></button>
                          )}
                          <button className="btn btn-ghost min-h-9 px-2" aria-label="Delete question" onClick={(e) => { e.stopPropagation(); setToDelete(q); }}><Icon name="trash" className="h-4 w-4" /></button>
                        </div>
                      )}
                    </div>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>

          {!readOnly &&
            (editing === 'new' ? (
              <motion.div className="mt-3" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
                <QuestionEditor sessionId={id} onCancel={questions.length ? () => setEditing(null) : null} onSaved={(q) => onSaved(q, true)} />
              </motion.div>
            ) : (
              <motion.button
                whileTap={{ scale: 0.99 }}
                className="group mt-3 flex w-full items-center justify-center gap-3 rounded-3xl border border-dashed border-ink-900/20 py-6 font-semibold text-ink-500 transition hover:border-ink-900 hover:bg-cream-50 hover:text-ink-900"
                onClick={() => setEditing('new')}
              >
                <span className="grid h-9 w-9 place-items-center rounded-full bg-ink-900 text-cream-50 transition-transform duration-300 group-hover:rotate-90">
                  <Icon name="plus" className="h-4 w-4" />
                </span>
                Add question
              </motion.button>
            ))}
        </section>

        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <div className="card p-6">
            {session.status === 'draft' && (
              <button className="btn btn-primary h-12 w-full" onClick={goLive} disabled={starting || questions.length === 0}>
                {starting ? <Spinner className="h-4 w-4" /> : <Icon name="play" className="h-4 w-4" />} Go live
              </button>
            )}
            {session.status === 'live' && <Link to={`/sessions/${id}/present`} className="btn btn-accent h-12 w-full"><Icon name="monitor" className="h-4 w-4" /> Open presenter</Link>}
            {session.status === 'ended' && <Link to={`/sessions/${id}/summary`} className="btn btn-primary h-12 w-full"><Icon name="chart" className="h-4 w-4" /> View summary</Link>}
            {questions.length === 0 && <p className="mt-3 text-center text-xs text-ink-400">Add a question to go live</p>}

            <p className="eyebrow mt-7">Settings</p>
            <div className="mt-2 divide-y divide-ink-900/[0.06]">
              <Toggle label="Hide results until reveal" description="Results stay private until you press Reveal" checked={session.settings.hideResultsUntilReveal} onChange={(v) => !readOnly && saveSettings({ hideResultsUntilReveal: v })} />
              <Toggle label="Audience Q&A" description="Participants can ask and upvote" checked={session.settings.qnaEnabled} onChange={(v) => !readOnly && saveSettings({ qnaEnabled: v })} />
              <Toggle label="Pre-moderate Q&A" description="Approve questions before they appear" checked={session.settings.qnaPreModeration} onChange={(v) => !readOnly && saveSettings({ qnaPreModeration: v })} />
            </div>
          </div>

          {preview && (
            <div>
              <p className="eyebrow mb-4 w-full justify-center">Participant preview</p>
              <PhonePreview question={preview} />
            </div>
          )}
        </aside>
      </main>

      <ConfirmModal open={!!toDelete} title="Delete question?" message="Its votes will be deleted too." confirmLabel="Delete" danger onConfirm={removeQuestion} onClose={() => setToDelete(null)} />
      <Toast message={toast?.message} tone={toast?.tone} onDone={() => setToast(null)} />
    </div>
  );
}

function QuestionEditor({ sessionId, initial, onSaved, onCancel }) {
  const [q, setQ] = useState(() => (initial ? structuredClone(initial) : blankQuestion()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const isChoice = q.type === 'mcq' || q.type === 'multi';

  const setType = (type) => {
    const choice = type === 'mcq' || type === 'multi';
    setQ((prev) => ({
      ...prev,
      type,
      options: choice ? (prev.options.length >= 2 ? prev.options : blankQuestion(type).options) : [],
      correctOptionIds: choice ? (type === 'mcq' ? prev.correctOptionIds.slice(0, 1) : prev.correctOptionIds) : [],
    }));
  };

  const addOption = () => {
    const used = new Set(q.options.map((o) => o.id));
    const id = [...LETTERS].find((l) => !used.has(l));
    if (id) setQ({ ...q, options: [...q.options, { id, label: '' }] });
  };

  const toggleCorrect = (id) => {
    const has = q.correctOptionIds.includes(id);
    const next = q.type === 'mcq' ? (has ? [] : [id]) : has ? q.correctOptionIds.filter((x) => x !== id) : [...q.correctOptionIds, id];
    setQ({ ...q, correctOptionIds: next });
  };

  const save = async (e) => {
    e.preventDefault();
    setError('');
    if (!q.text.trim()) return setError('Write your question first');
    if (isChoice && q.options.some((o) => !o.label.trim())) return setError('Fill in or remove empty options');
    setBusy(true);
    const body = {
      type: q.type,
      text: q.text.trim(),
      options: isChoice ? q.options.map((o) => ({ id: o.id, label: o.label.trim() })) : [],
      correctOptionIds: isChoice ? q.correctOptionIds : [],
      timerSec: q.timerSec || null,
    };
    try {
      const { data } = initial ? await api.patch(`/questions/${initial.id}`, body) : await api.post(`/sessions/${sessionId}/questions`, body);
      onSaved(data.question);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="card border-ink-900/20 p-6 shadow-[0_30px_60px_-35px_rgba(15,17,14,0.55)]">
      <p className="label">Question type</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {Object.entries(QUESTION_TYPES).map(([type, t]) => (
          <motion.button
            type="button"
            key={type}
            whileTap={{ scale: 0.96 }}
            onClick={() => setType(type)}
            className={cx('relative overflow-hidden rounded-2xl border p-3 text-left transition-colors', q.type === type ? 'border-ink-900 text-cream-50' : 'border-ink-900/10 bg-white hover:border-ink-900/30')}
            aria-pressed={q.type === type}
          >
            {q.type === type && <motion.span layoutId="type-pick" className="absolute inset-0 bg-ink-900" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
            <Icon name={t.icon} className={cx('relative h-5 w-5', q.type === type ? 'text-sage-300' : 'text-ink-500')} />
            <span className="relative mt-2 block text-sm font-semibold">{t.short}</span>
          </motion.button>
        ))}
      </div>
      <p className="mt-2 text-xs text-ink-400">{QUESTION_TYPES[q.type].hint}</p>

      <label className="label mt-6" htmlFor="q-text">Question</label>
      <input id="q-text" className="input text-lg font-medium" autoFocus maxLength={300} placeholder="What do you want to ask?" value={q.text} onChange={(e) => setQ({ ...q, text: e.target.value })} />

      {isChoice && (
        <div className="mt-6">
          <p className="label">Options <span className="font-normal text-ink-400">· tick to mark the correct answer (optional)</span></p>
          <div className="space-y-2">
            <AnimatePresence initial={false}>
              {q.options.map((o, i) => {
                const correct = q.correctOptionIds.includes(o.id);
                return (
                  <motion.div key={o.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="flex items-center gap-2">
                    <span className="grid h-12 w-10 shrink-0 place-items-center font-data text-sm font-semibold text-ink-400">{letter(i)}</span>
                    <input
                      className="input"
                      placeholder={`Option ${i + 1}`}
                      maxLength={120}
                      value={o.label}
                      onChange={(e) => setQ({ ...q, options: q.options.map((x) => (x.id === o.id ? { ...x, label: e.target.value } : x)) })}
                    />
                    <button
                      type="button"
                      onClick={() => toggleCorrect(o.id)}
                      aria-label={`Mark option ${i + 1} correct`}
                      aria-pressed={correct}
                      className={cx('grid h-12 w-12 shrink-0 place-items-center rounded-2xl border transition', correct ? 'border-sage-500 bg-sage-400 text-ink-950' : 'border-ink-900/10 text-ink-300 hover:text-ink-900')}
                    >
                      <Icon name="check" className="h-4 w-4" strokeWidth={2.5} />
                    </button>
                    <button
                      type="button"
                      className="grid h-12 w-10 shrink-0 place-items-center rounded-2xl text-ink-400 transition hover:bg-ink-900/5 hover:text-ink-900 disabled:opacity-30"
                      disabled={q.options.length <= 2}
                      aria-label={`Remove option ${i + 1}`}
                      onClick={() => setQ({ ...q, options: q.options.filter((x) => x.id !== o.id), correctOptionIds: q.correctOptionIds.filter((x) => x !== o.id) })}
                    >
                      <Icon name="x" className="h-4 w-4" />
                    </button>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
          {q.options.length < 8 && (
            <button type="button" className="btn btn-ghost mt-2 pl-3" onClick={addOption}><Icon name="plus" className="h-4 w-4" /> Add option</button>
          )}
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <label className="label mb-0 flex items-center gap-1.5" htmlFor="q-timer"><Icon name="clock" className="h-4 w-4" /> Timer</label>
        <select id="q-timer" className="input h-11 min-h-0 w-auto rounded-full" value={q.timerSec || ''} onChange={(e) => setQ({ ...q, timerSec: e.target.value ? Number(e.target.value) : null })}>
          <option value="">No timer</option>
          {[10, 15, 20, 30, 45, 60, 90, 120].map((sec) => <option key={sec} value={sec}>{sec} seconds</option>)}
        </select>
      </div>

      {error && <div className="mt-5"><ErrorNote>{error}</ErrorNote></div>}
      <div className="mt-6 flex justify-end gap-2 border-t hairline pt-5">
        {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>}
        <button className="btn btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4" />} {initial ? 'Save question' : 'Add question'}</button>
      </div>
    </form>
  );
}

function PhonePreview({ question }) {
  return (
    <div className="relative mx-auto w-64 animate-float">
      <div className="absolute -inset-8 -z-10 rounded-full bg-sage-300/40 blur-3xl" />
      <div className="rounded-[2.6rem] bg-ink-950 p-2 shadow-[0_40px_80px_-35px_rgba(15,17,14,0.8)]">
        <div className="rounded-[2.1rem] bg-cream-50 p-5">
          <div className="mx-auto mb-5 h-1.5 w-14 rounded-full bg-ink-900/15" />
          <AnimatePresence mode="wait">
            <motion.div key={question.id + question.text} initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -10, filter: 'blur(4px)' }}>
              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-ink-400">{QUESTION_TYPES[question.type].label}</p>
              <p className="mt-1.5 text-sm font-semibold leading-snug">{question.text}</p>
              <div className="mt-4 space-y-2">
                {(question.type === 'mcq' || question.type === 'multi') &&
                  question.options.map((o, i) => (
                    <motion.div key={o.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }} className={cx('flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-medium', i === 0 ? 'border-ink-900 bg-ink-900 text-cream-50' : 'border-ink-900/10 bg-white')}>
                      <span className={cx('grid h-5 w-5 place-items-center rounded-md font-data text-[10px]', i === 0 ? 'bg-sage-400 text-ink-950' : 'bg-ink-900/[0.06]')}>{letter(i)}</span>
                      {o.label}
                    </motion.div>
                  ))}
                {question.type === 'rating' && (
                  <div className="flex justify-between gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <motion.span key={n} animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 1.6, repeat: Infinity, delay: n * 0.15 }} className={cx('grid h-9 flex-1 place-items-center rounded-lg', n <= 4 ? 'bg-ink-900 text-sage-300' : 'border border-ink-900/10 text-ink-200')}>
                        <Icon name={n <= 4 ? 'starFill' : 'star'} className="h-4 w-4" />
                      </motion.span>
                    ))}
                  </div>
                )}
                {(question.type === 'cloud' || question.type === 'open') && (
                  <div className="rounded-xl border border-ink-900/10 bg-white px-3 py-6 text-xs text-ink-300">{question.type === 'cloud' ? 'Type a word' : 'Type your answer'}</div>
                )}
                <div className="mt-1 rounded-full bg-ink-900 py-2.5 text-center text-xs font-semibold text-cream-50">Submit answer</div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
