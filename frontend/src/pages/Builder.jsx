import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { api, errorMessage } from '../lib/api';
import { AuroraBackground } from '../components/fx';
import { HostHeader, StatusChip, Spinner, Toast, ConfirmModal, Toggle, FullPageSpinner } from '../components/ui';
import { QUESTION_TYPES, cx, gradientOf } from '../lib/utils';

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
      <AuroraBackground intensity={0.4} />
      <HostHeader>
        <Link to="/dashboard" className="hidden text-sm font-semibold text-slate-500 hover:text-primary sm:inline">← Dashboard</Link>
      </HostHeader>
      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-8 lg:grid-cols-[1fr_340px]">
        <section>
          <div className="flex flex-wrap items-center gap-3">
            <StatusChip status={session.status} />
            {session.code && <span className="font-data font-extrabold tracking-widest text-primary">{session.code}</span>}
          </div>
          <input
            className="mt-2 w-full rounded-xl bg-transparent px-1 text-3xl font-extrabold outline-none hover:bg-white focus:bg-white focus:ring-4 focus:ring-primary/15"
            value={titleDraft}
            disabled={readOnly}
            maxLength={120}
            aria-label="Session title"
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={saveTitle}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />

          <ol className="mt-6 space-y-3">
            <AnimatePresence initial={false}>
            {questions.map((q, i) => (
              <motion.li
                key={q.id}
                layout
                initial={{ opacity: 0, y: 20, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: -80, scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 260, damping: 24 }}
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
                    className={cx('card flex items-center gap-3 p-4 transition', preview?.id === q.id && 'ring-2 ring-primary/40')}
                    onClick={() => setPreviewId(q.id)}
                  >
                    {!readOnly && <span className="cursor-grab select-none text-slate-300" title="Drag to reorder" aria-hidden="true">⠿</span>}
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl font-data font-extrabold text-white shadow-md" style={{ backgroundImage: gradientOf(i) }}>{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{q.text}</p>
                      <p className="text-xs font-medium text-slate-500">
                        {QUESTION_TYPES[q.type].icon} {QUESTION_TYPES[q.type].label}
                        {q.options.length > 0 && ` · ${q.options.length} options`}
                        {q.timerSec && ` · ⏱ ${q.timerSec}s`}
                      </p>
                    </div>
                    {q.state !== 'idle' && <span className="chip bg-slate-100 text-slate-500">{q.state}</span>}
                    {!readOnly && (
                      <div className="flex shrink-0 items-center">
                        <button className="btn btn-ghost min-h-9 px-2 py-1 text-sm" aria-label="Move up" onClick={(e) => { e.stopPropagation(); const l = move(i, i - 1); if (l) persistOrder(l); }}>↑</button>
                        <button className="btn btn-ghost min-h-9 px-2 py-1 text-sm" aria-label="Move down" onClick={(e) => { e.stopPropagation(); const l = move(i, i + 1); if (l) persistOrder(l); }}>↓</button>
                        {q.state === 'idle' && (
                          <button className="btn btn-ghost min-h-9 px-3 py-1 text-sm" onClick={(e) => { e.stopPropagation(); setEditing(q.id); }}>Edit</button>
                        )}
                        <button className="btn btn-ghost min-h-9 px-2 py-1 text-sm text-rose-600 hover:bg-rose-50" aria-label="Delete question" onClick={(e) => { e.stopPropagation(); setToDelete(q); }}>🗑</button>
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
              <motion.div className="mt-3" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                <QuestionEditor sessionId={id} onCancel={questions.length ? () => setEditing(null) : null} onSaved={(q) => onSaved(q, true)} />
              </motion.div>
            ) : (
              <motion.button
                whileHover={{ scale: 1.01, y: -2 }}
                whileTap={{ scale: 0.98 }}
                className="group mt-3 flex w-full items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-violet-300 bg-white/50 py-6 font-bold text-violet-500 backdrop-blur transition hover:border-fuchsia-400 hover:bg-white hover:text-fuchsia-600"
                onClick={() => setEditing('new')}
              >
                <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-pink-500 text-xl text-white shadow-md transition group-hover:rotate-90">＋</span>
                Add question
              </motion.button>
            ))}
        </section>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="card p-5">
            {session.status === 'draft' && (
              <motion.button animate={questions.length ? { scale: [1, 1.03, 1] } : {}} transition={{ duration: 1.8, repeat: Infinity }} className="btn btn-primary w-full py-3.5 text-lg" onClick={goLive} disabled={starting || questions.length === 0}>
                {starting ? <Spinner className="h-5 w-5" /> : '🚀'} Go live
              </motion.button>
            )}
            {session.status === 'live' && <Link to={`/sessions/${id}/present`} className="btn btn-primary w-full text-lg">▶ Open presenter</Link>}
            {session.status === 'ended' && <Link to={`/sessions/${id}/summary`} className="btn btn-primary w-full">View summary</Link>}
            {questions.length === 0 && <p className="mt-2 text-center text-xs text-slate-500">Add a question to go live</p>}

            <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100 pt-2">
              <Toggle label="Hide results until reveal" description="Participants see results only after you press Reveal" checked={session.settings.hideResultsUntilReveal} onChange={(v) => !readOnly && saveSettings({ hideResultsUntilReveal: v })} />
              <Toggle label="Audience Q&A" description="Let participants ask and upvote questions" checked={session.settings.qnaEnabled} onChange={(v) => !readOnly && saveSettings({ qnaEnabled: v })} />
              <Toggle label="Pre-moderate Q&A" description="Questions appear only after you approve them" checked={session.settings.qnaPreModeration} onChange={(v) => !readOnly && saveSettings({ qnaPreModeration: v })} />
            </div>
          </div>

          {preview && (
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">Participant preview</p>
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
    <form onSubmit={save} className="card gradient-border p-6 shadow-2xl shadow-violet-500/10">
      <p className="label">Question type</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {Object.entries(QUESTION_TYPES).map(([type, t]) => (
          <motion.button
            type="button"
            key={type}
            whileHover={{ y: -3 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setType(type)}
            className={cx('relative overflow-hidden rounded-2xl border p-3 text-left transition-colors', q.type === type ? 'border-transparent text-white' : 'border-violet-100 bg-white hover:border-primary/50')}
            aria-pressed={q.type === type}
          >
            {q.type === type && <motion.span layoutId="type-pick" className="absolute inset-0 bg-gradient-to-br from-violet-600 to-fuchsia-500" transition={{ type: 'spring', stiffness: 400, damping: 30 }} />}
            <span className="relative text-lg">{t.icon}</span>
            <span className="relative block text-sm font-bold">{t.short}</span>
          </motion.button>
        ))}
      </div>
      <p className="mt-1 text-xs text-slate-500">{QUESTION_TYPES[q.type].hint}</p>

      <label className="label mt-5" htmlFor="q-text">Question</label>
      <input id="q-text" className="input text-lg font-semibold" autoFocus maxLength={300} placeholder="What do you want to ask?" value={q.text} onChange={(e) => setQ({ ...q, text: e.target.value })} />

      {isChoice && (
        <div className="mt-5">
          <p className="label">Options <span className="font-normal text-slate-400">· tap ✓ to mark the correct answer (optional)</span></p>
          <div className="space-y-2">
            {q.options.map((o, i) => (
              <div key={o.id} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleCorrect(o.id)}
                  aria-label={`Mark option ${i + 1} correct`}
                  aria-pressed={q.correctOptionIds.includes(o.id)}
                  className={cx('grid h-11 w-11 shrink-0 place-items-center rounded-xl border font-bold transition', q.correctOptionIds.includes(o.id) ? 'border-accent bg-accent text-white' : 'border-slate-200 text-slate-300 hover:text-accent')}
                >
                  ✓
                </button>
                <input
                  className="input"
                  placeholder={`Option ${i + 1}`}
                  maxLength={120}
                  value={o.label}
                  onChange={(e) => setQ({ ...q, options: q.options.map((x) => (x.id === o.id ? { ...x, label: e.target.value } : x)) })}
                />
                <button
                  type="button"
                  className="btn btn-ghost px-3"
                  disabled={q.options.length <= 2}
                  aria-label={`Remove option ${i + 1}`}
                  onClick={() => setQ({ ...q, options: q.options.filter((x) => x.id !== o.id), correctOptionIds: q.correctOptionIds.filter((x) => x !== o.id) })}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
          {q.options.length < 8 && (
            <button type="button" className="btn btn-ghost mt-2 text-primary" onClick={addOption}>＋ Add option</button>
          )}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <label className="label mb-0" htmlFor="q-timer">⏱ Timer</label>
        <select id="q-timer" className="input w-auto" value={q.timerSec || ''} onChange={(e) => setQ({ ...q, timerSec: e.target.value ? Number(e.target.value) : null })}>
          <option value="">No timer</option>
          {[10, 15, 20, 30, 45, 60, 90, 120].map((s) => <option key={s} value={s}>{s} seconds</option>)}
        </select>
      </div>

      {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}
      <div className="mt-5 flex justify-end gap-2">
        {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>}
        <button className="btn btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4" />} {initial ? 'Save question' : 'Add question'}</button>
      </div>
    </form>
  );
}

function PhonePreview({ question }) {
  return (
    <div className="relative mx-auto w-64 animate-float">
      <div className="absolute -inset-6 -z-10 rounded-full bg-gradient-to-br from-violet-400/40 to-pink-400/40 blur-2xl" />
      <div className="rounded-[2.4rem] border-[10px] border-night bg-surface p-4 shadow-2xl shadow-violet-900/30">
        <div className="mx-auto mb-4 h-1.5 w-16 rounded-full bg-slate-300" />
        <AnimatePresence mode="wait">
          <motion.div key={question.id + question.text} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
            <p className="text-sm font-extrabold">{question.text}</p>
            <div className="mt-3 space-y-2">
              {(question.type === 'mcq' || question.type === 'multi') &&
                question.options.map((o, i) => (
                  <motion.div key={o.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.06 }} className="flex items-center gap-2 rounded-xl border-2 border-violet-100 bg-white px-2 py-1.5 text-xs font-bold">
                    <span className="grid h-5 w-5 place-items-center rounded-md text-[10px] text-white" style={{ backgroundImage: gradientOf(i) }}>{String.fromCharCode(65 + i)}</span>
                    {o.label}
                  </motion.div>
                ))}
              {question.type === 'rating' && <div className="flex justify-between text-2xl text-amber-400">{'★★★★★'.split('').map((s, i) => <motion.span key={i} animate={{ scale: [1, 1.25, 1] }} transition={{ duration: 1.5, repeat: Infinity, delay: i * 0.15 }}>{s}</motion.span>)}</div>}
              {(question.type === 'cloud' || question.type === 'open') && (
                <div className="rounded-xl border-2 border-violet-100 bg-white px-3 py-6 text-xs text-slate-400">{question.type === 'cloud' ? 'Type a word…' : 'Type your answer…'}</div>
              )}
              <div className="rounded-xl bg-gradient-to-r from-violet-600 to-pink-500 py-2 text-center text-xs font-bold text-white">Submit ✨</div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
