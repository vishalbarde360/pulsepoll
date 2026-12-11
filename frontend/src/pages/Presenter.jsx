import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import { api, errorMessage } from '../lib/api';
import { createHostSocket, emitAck } from '../lib/socket';
import { ConfirmModal, FullPageSpinner, StatusChip, Toast, Spinner, Logo } from '../components/ui';
import ResultsView from '../components/Results';
import Countdown from '../components/Countdown';
import { QUESTION_TYPES, joinUrl, cx } from '../lib/utils';

export default function Presenter() {
  const { id } = useParams();
  const navigate = useNavigate();
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [state, setState] = useState(null); // host snapshot
  const [chart, setChart] = useState('bar');
  const [showQna, setShowQna] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [forceLobby, setForceLobby] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [toast, setToast] = useState(null);

  const notify = (message, tone) => setToast({ message, tone });

  /* ---------- socket wiring ---------- */
  useEffect(() => {
    const socket = createHostSocket();
    socketRef.current = socket;

    const join = async () => {
      const res = await emitAck(socket, 'host:join', { sessionId: id });
      if (res.ok) setState(res.snapshot);
      else {
        notify(res.message || 'Could not open session', 'error');
        if (res.reason === 'FORBIDDEN' || res.reason === 'NOT_FOUND') setTimeout(() => navigate('/dashboard'), 1200);
      }
    };

    socket.on('connect', () => { setConnected(true); join(); }); // also re-runs after every reconnect
    socket.on('disconnect', () => setConnected(false));
    socket.on('host:snapshot', (snap) => setState(snap));
    socket.on('question:update', ({ question, results, currentQuestionId, resultsPublic }) => {
      setState((s) =>
        s && {
          ...s,
          session: { ...s.session, currentQuestionId },
          questions: s.questions.map((q) => (q.id === question.id ? question : q)),
          results: results ? { ...s.results, [question.id]: results } : s.results,
          resultsPublic: { ...s.resultsPublic, [question.id]: resultsPublic },
        }
      );
      setForceLobby(false);
    });
    socket.on('results:update', (agg) => {
      setState((s) => s && { ...s, results: { ...s.results, [agg.questionId]: agg } });
    });
    socket.on('participants:count', (n) => setState((s) => s && { ...s, participants: n }));
    const upsertQna = (item) =>
      setState((s) => {
        if (!s) return s;
        const exists = s.qna.some((i) => i.id === item.id);
        return { ...s, qna: exists ? s.qna.map((i) => (i.id === item.id ? item : i)) : [item, ...s.qna] };
      });
    socket.on('qna:new', upsertQna);
    socket.on('qna:update', upsertQna);
    socket.on('session:ended', () => navigate(`/sessions/${id}/summary`));

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [id, navigate]);

  const session = state?.session;
  const questions = state?.questions || [];
  const currentIndex = questions.findIndex((q) => q.id === session?.currentQuestionId);
  const current = currentIndex >= 0 ? questions[currentIndex] : null;
  const showLobby = !current || forceLobby;

  /* ---------- host actions ---------- */
  const act = useCallback(
    async (event, questionId) => {
      if (!socketRef.current || !questionId) return;
      setBusy(true);
      const res = await emitAck(socketRef.current, event, { sessionId: id, questionId });
      setBusy(false);
      if (!res.ok) notify(res.message || 'Action failed', 'error');
    },
    [id]
  );

  const next = useCallback(() => {
    const target = questions[currentIndex + 1];
    if (target) act('question:open', target.id);
  }, [questions, currentIndex, act]);
  const prev = useCallback(() => {
    const target = questions[currentIndex - 1];
    if (target) act('question:open', target.id);
  }, [questions, currentIndex, act]);
  const toggleOpen = useCallback(() => {
    if (!current) return questions[0] && act('question:open', questions[0].id);
    act(current.state === 'open' ? 'question:close' : 'question:open', current.id);
  }, [current, questions, act]);
  const reveal = useCallback(() => current && act('question:reveal', current.id), [current, act]);

  const goLive = async () => {
    try {
      await api.post(`/sessions/${id}/start`);
      const res = await emitAck(socketRef.current, 'host:join', { sessionId: id });
      if (res.ok) setState(res.snapshot);
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  };

  const endSession = async () => {
    try {
      await api.post(`/sessions/${id}/end`);
      navigate(`/sessions/${id}/summary`);
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  };

  const toggleResultsPublic = async () => {
    try {
      await api.patch(`/sessions/${id}`, { settings: { hideResultsUntilReveal: !session.settings.hideResultsUntilReveal } });
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  };

  const fullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };

  /* ---------- keyboard shortcuts ---------- */
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'arrowright' || k === 'n') next();
      else if (k === 'arrowleft' || k === 'p') prev();
      else if (k === ' ' || k === 'o' || k === 'c') { e.preventDefault(); toggleOpen(); }
      else if (k === 'r') reveal();
      else if (k === 'f') fullscreen();
      else if (k === 'q') setShowQna((v) => !v);
      else if (k === 'h') setShowControls((v) => !v);
      else if (k === 'l') setForceLobby((v) => !v);
      else if (k === 'b') setChart((c) => (c === 'bar' ? 'pie' : 'bar'));
      else return;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, toggleOpen, reveal]);

  if (!state) return <FullPageSpinner label={connected ? 'Opening session…' : 'Connecting…'} />;

  if (session.status === 'draft') {
    return (
      <div className="grid min-h-screen place-items-center p-6 text-center">
        <div className="card max-w-md p-10">
          <h1 className="text-2xl font-extrabold">{session.title}</h1>
          <p className="mt-2 text-slate-500">This session is still a draft. Go live to get a join code.</p>
          <div className="mt-6 flex justify-center gap-2">
            <Link className="btn btn-secondary" to={`/sessions/${id}/edit`}>Edit questions</Link>
            <button className="btn btn-primary" onClick={goLive}>▶ Go live</button>
          </div>
        </div>
        <Toast message={toast?.message} tone={toast?.tone} onDone={() => setToast(null)} />
      </div>
    );
  }
  if (session.status === 'ended') return <Navigate to={`/sessions/${id}/summary`} replace />;

  const results = current ? state.results[current.id] : null;
  const pendingQna = state.qna.filter((i) => i.status === 'pending').length;
  const host = window.location.host;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-surface">
      {/* Top bar */}
      <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-3">
        <div className="flex min-w-0 items-center gap-4">
          <Logo to="/dashboard" className="hidden md:inline-flex" />
          <span className="truncate text-lg font-bold text-slate-600">{session.title}</span>
        </div>
        <div className="flex items-center gap-5">
          <div className="text-right leading-tight">
            <p className="text-xs font-semibold text-slate-500">Join at <span className="text-ink">{host}/join</span></p>
            <p className="font-data text-3xl font-extrabold tracking-[0.25em] text-primary">{session.code}</p>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-primary-soft px-4 py-2 font-data text-2xl font-extrabold text-primary-dark" aria-label={`${state.participants} participants`}>
            👥 <motion.span key={state.participants} initial={{ scale: 1.3 }} animate={{ scale: 1 }}>{state.participants}</motion.span>
          </div>
          <span className={cx('h-3 w-3 rounded-full', connected ? 'bg-emerald-500' : 'animate-pulse bg-rose-500')} title={connected ? 'Connected' : 'Reconnecting…'} />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Stage */}
        <main className="min-h-0 flex-1 overflow-y-auto px-6 py-8 lg:px-16">
          <AnimatePresence mode="wait">
            {showLobby ? (
              <motion.div key="lobby" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex h-full flex-col items-center justify-center text-center">
                <p className="text-2xl font-semibold text-slate-500">Join at <span className="text-ink">{host}/join</span> and enter</p>
                <p className="my-4 font-data text-[clamp(4rem,12vw,10rem)] font-extrabold leading-none tracking-[0.15em] text-primary">{session.code}</p>
                <div className="card mt-4 p-5">
                  <QRCodeSVG value={joinUrl(session.code)} size={220} fgColor="#0F172A" level="M" />
                </div>
                <p className="mt-6 text-xl font-semibold text-slate-500">
                  {state.participants} {state.participants === 1 ? 'person has' : 'people have'} joined
                </p>
              </motion.div>
            ) : (
              <motion.div key={current.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="mx-auto max-w-6xl">
                <div className="mb-4 flex flex-wrap items-center gap-3">
                  <span className="font-data text-lg font-bold text-slate-400">Q{currentIndex + 1}/{questions.length}</span>
                  <StatusChip status={current.state} />
                  <span className="text-sm font-semibold text-slate-500">{QUESTION_TYPES[current.type].label}</span>
                  <div className="ml-auto">{current.state === 'open' && <Countdown closesAt={current.closesAt} total={current.timerSec} size="lg" />}</div>
                </div>
                <h1 className="text-[clamp(2rem,4vw,3.75rem)] font-extrabold leading-tight">{current.text}</h1>
                <p className="mb-8 mt-3 font-data text-xl font-bold text-slate-500">
                  {results?.total || 0} response{results?.total === 1 ? '' : 's'}
                </p>
                <ResultsView question={current} results={results} size="lg" chart={chart} showCorrect={current.state === 'revealed'} />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Q&A board */}
        <AnimatePresence>
          {showQna && (
            <motion.aside initial={{ width: 0, opacity: 0 }} animate={{ width: 420, opacity: 1 }} exit={{ width: 0, opacity: 0 }} className="shrink-0 overflow-hidden border-l border-slate-200 bg-white">
              <QnaBoard items={state.qna} socket={socketRef.current} sessionId={id} enabled={session.settings.qnaEnabled} onError={(m) => notify(m, 'error')} />
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* Host control bar */}
      {showControls ? (
        <footer className="border-t border-slate-200 bg-white px-4 py-3">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <select
              className="input w-56 py-2"
              aria-label="Jump to question"
              value={current?.id || ''}
              onChange={(e) => e.target.value && act('question:open', e.target.value)}
            >
              <option value="">Lobby (no question)</option>
              {questions.map((q, i) => (
                <option key={q.id} value={q.id}>{i + 1}. {q.text.slice(0, 40)} · {q.state}</option>
              ))}
            </select>
            <CtrlButton onClick={prev} disabled={busy || currentIndex <= 0} kbd="←">Prev</CtrlButton>
            <CtrlButton onClick={toggleOpen} disabled={busy} kbd="Space" primary>
              {!current ? 'Start Q1' : current.state === 'open' ? '■ Close voting' : '▶ Open voting'}
            </CtrlButton>
            <CtrlButton onClick={reveal} disabled={busy || !current || current.state === 'revealed' || current.state === 'idle'} kbd="R">Reveal</CtrlButton>
            <CtrlButton onClick={next} disabled={busy || currentIndex >= questions.length - 1} kbd="→">Next</CtrlButton>
            <span className="mx-1 h-8 w-px bg-slate-200" />
            <CtrlButton onClick={() => setChart((c) => (c === 'bar' ? 'pie' : 'bar'))} kbd="B">{chart === 'bar' ? '◔ Pie' : '▤ Bars'}</CtrlButton>
            <CtrlButton onClick={() => setForceLobby((v) => !v)} kbd="L">{showLobby ? 'Show question' : 'Show code'}</CtrlButton>
            <CtrlButton onClick={toggleResultsPublic} title="Whether participants see live results before you reveal">
              {session.settings.hideResultsUntilReveal ? '🙈 Results hidden' : '👀 Results visible'}
            </CtrlButton>
            <CtrlButton onClick={() => setShowQna((v) => !v)} kbd="Q">
              Q&amp;A {pendingQna > 0 && <span className="chip bg-accent text-white">{pendingQna}</span>}
            </CtrlButton>
            <CtrlButton onClick={fullscreen} kbd="F">⛶</CtrlButton>
            <CtrlButton onClick={() => setShowControls(false)} kbd="H">Hide</CtrlButton>
            <button className="btn btn-ghost min-h-10 text-rose-600 hover:bg-rose-50" onClick={() => setConfirmEnd(true)}>End session</button>
          </div>
        </footer>
      ) : (
        <button className="fixed bottom-3 right-3 rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-slate-400 shadow" onClick={() => setShowControls(true)}>
          Show controls (H)
        </button>
      )}

      <ConfirmModal
        open={confirmEnd}
        title="End this session?"
        message="Voting stops for everyone, the join code is released and you will see the summary."
        confirmLabel="End session"
        danger
        onConfirm={endSession}
        onClose={() => setConfirmEnd(false)}
      />
      <Toast message={toast?.message} tone={toast?.tone} onDone={() => setToast(null)} />
    </div>
  );
}

function CtrlButton({ children, kbd, primary, ...props }) {
  return (
    <button className={cx('btn min-h-10 px-4 py-2 text-sm', primary ? 'btn-primary' : 'btn-secondary')} {...props}>
      {children}
      {kbd && <kbd className="hidden rounded bg-black/10 px-1.5 font-data text-[10px] font-bold xl:inline">{kbd}</kbd>}
    </button>
  );
}

function QnaBoard({ items, socket, sessionId, enabled, onError }) {
  const [filter, setFilter] = useState('active');
  const [working, setWorking] = useState(null);

  const sorted = useMemo(() => {
    const list = items.filter((i) =>
      filter === 'active' ? i.status === 'visible' : filter === 'pending' ? i.status === 'pending' : i.status === 'answered' || i.status === 'hidden'
    );
    return list.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.upvotes - a.upvotes || new Date(b.createdAt) - new Date(a.createdAt));
  }, [items, filter]);

  const moderate = async (itemId, action) => {
    setWorking(itemId + action);
    const res = await emitAck(socket, 'qna:moderate', { sessionId, itemId, action });
    setWorking(null);
    if (!res.ok) onError(res.message || 'Action failed');
  };

  const counts = {
    active: items.filter((i) => i.status === 'visible').length,
    pending: items.filter((i) => i.status === 'pending').length,
    done: items.filter((i) => i.status === 'answered' || i.status === 'hidden').length,
  };

  return (
    <div className="flex h-full w-[420px] flex-col">
      <div className="border-b border-slate-100 p-4">
        <h2 className="text-lg font-extrabold">Audience Q&amp;A</h2>
        {!enabled && <p className="text-xs text-amber-600">Q&amp;A is turned off in session settings.</p>}
        <div className="mt-3 flex gap-1 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
          {[['active', 'Live'], ['pending', 'Pending'], ['done', 'Done']].map(([k, label]) => (
            <button key={k} onClick={() => setFilter(k)} className={cx('flex-1 rounded-lg py-1.5', filter === k ? 'bg-white shadow-sm' : 'text-slate-500')}>
              {label} <span className="font-data text-xs text-slate-400">{counts[k]}</span>
            </button>
          ))}
        </div>
      </div>
      <ul className="flex-1 space-y-3 overflow-y-auto p-4">
        {sorted.length === 0 && <li className="py-10 text-center text-sm text-slate-400">Nothing here yet.</li>}
        <AnimatePresence initial={false}>
          {sorted.map((item) => (
            <motion.li key={item.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={cx('rounded-2xl border p-4', item.pinned ? 'border-accent bg-amber-50' : 'border-slate-200')}>
              <div className="flex gap-3">
                <div className="flex shrink-0 flex-col items-center rounded-xl bg-primary-soft px-2.5 py-1 font-data font-extrabold text-primary-dark">
                  <span className="text-xs">▲</span>
                  {item.upvotes}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="break-words font-semibold">{item.text}</p>
                  <p className="mt-1 text-xs text-slate-500">{item.pinned && '📌 '}{item.authorName} · {item.status}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {item.status === 'pending' && <ModBtn onClick={() => moderate(item.id, 'approve')} busy={working === item.id + 'approve'}>Approve</ModBtn>}
                {item.status === 'visible' && <ModBtn onClick={() => moderate(item.id, item.pinned ? 'unpin' : 'pin')}>{item.pinned ? 'Unpin' : '📌 Pin'}</ModBtn>}
                {item.status !== 'answered' && <ModBtn onClick={() => moderate(item.id, 'answered')}>✓ Answered</ModBtn>}
                {item.status !== 'hidden' && <ModBtn onClick={() => moderate(item.id, 'hide')}>Hide</ModBtn>}
                {item.status === 'hidden' && <ModBtn onClick={() => moderate(item.id, 'approve')}>Restore</ModBtn>}
                <ModBtn danger onClick={() => moderate(item.id, 'ban')}>Ban author</ModBtn>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}

function ModBtn({ children, danger, busy, ...props }) {
  return (
    <button className={cx('rounded-lg border px-2.5 py-1 text-xs font-semibold transition', danger ? 'border-rose-200 text-rose-600 hover:bg-rose-50' : 'border-slate-200 text-slate-600 hover:border-primary hover:text-primary')} {...props}>
      {busy ? <Spinner className="h-3 w-3" /> : children}
    </button>
  );
}
