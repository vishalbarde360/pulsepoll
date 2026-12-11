import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import { api, errorMessage } from '../lib/api';
import { createHostSocket, emitAck } from '../lib/socket';
import { ConfirmModal, FullPageSpinner, StatusChip, Toast, Spinner, Logo } from '../components/ui';
import ResultsView from '../components/Results';
import Countdown from '../components/Countdown';
import { QUESTION_TYPES, joinUrl, cx, gradientOf } from '../lib/utils';
import { AuroraBackground, AnimatedNumber, useConfetti, LiveDot } from '../components/fx';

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
  const [confetti, fireConfetti] = useConfetti();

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
      if (question.state === 'revealed') fireConfetti({ count: 140, y: 40 });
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
      <div className="relative grid min-h-screen place-items-center p-6 text-center">
        <AuroraBackground dark />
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
    <div className="relative flex h-screen flex-col overflow-hidden text-white">
      <AuroraBackground dark intensity={1.2} />
      {confetti}

      {/* Top bar */}
      <motion.header
        initial={{ y: -80 }}
        animate={{ y: 0 }}
        transition={{ type: 'spring', stiffness: 120, damping: 20 }}
        className="flex items-center justify-between gap-4 border-b border-white/10 bg-white/[0.04] px-6 py-3 backdrop-blur-xl"
      >
        <div className="flex min-w-0 items-center gap-4">
          <Logo to="/dashboard" light className="hidden md:inline-flex" />
          <span className="truncate text-lg font-bold text-white/70">{session.title}</span>
        </div>
        <div className="flex items-center gap-5">
          <div className="text-right leading-tight">
            <p className="text-xs font-semibold text-white/50">Join at <span className="text-white">{host}/join</span></p>
            <p className="text-gradient font-data text-3xl font-extrabold tracking-[0.25em]">{session.code}</p>
          </div>
          <div className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2 font-data text-2xl font-extrabold shadow-lg shadow-fuchsia-500/30" aria-label={`${state.participants} participants`}>
            👥 <AnimatedNumber value={state.participants} />
          </div>
          <span title={connected ? 'Connected' : 'Reconnecting…'}>
            <LiveDot color={connected ? 'bg-emerald-400' : 'bg-rose-500'} />
          </span>
        </div>
      </motion.header>

      <div className="flex min-h-0 flex-1">
        {/* Stage */}
        <main className="min-h-0 flex-1 overflow-y-auto px-6 py-8 lg:px-16">
          <AnimatePresence mode="wait">
            {showLobby ? (
              <Lobby key="lobby" code={session.code} host={host} participants={state.participants} />
            ) : (
              <motion.div
                key={current.id}
                initial={{ opacity: 0, y: 40, filter: 'blur(10px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -40, filter: 'blur(10px)' }}
                transition={{ type: 'spring', stiffness: 110, damping: 20 }}
                className="mx-auto max-w-6xl"
              >
                <div className="mb-5 flex flex-wrap items-center gap-3">
                  <span className="rounded-full px-3 py-1 font-data text-sm font-extrabold" style={{ backgroundImage: gradientOf(currentIndex) }}>
                    Q{currentIndex + 1}/{questions.length}
                  </span>
                  <StatusChip status={current.state} />
                  <span className="text-sm font-bold text-white/50">{QUESTION_TYPES[current.type].icon} {QUESTION_TYPES[current.type].label}</span>
                  <div className="ml-auto">{current.state === 'open' && <Countdown closesAt={current.closesAt} total={current.timerSec} size="lg" />}</div>
                </div>
                <motion.h1
                  className="text-[clamp(2rem,4vw,4rem)] font-extrabold leading-tight"
                  initial="hidden"
                  animate="show"
                  variants={{ show: { transition: { staggerChildren: 0.04 } } }}
                >
                  {current.text.split(' ').map((w, i) => (
                    <motion.span key={i} className="mr-[0.25em] inline-block" variants={{ hidden: { opacity: 0, y: 30, rotateX: -60 }, show: { opacity: 1, y: 0, rotateX: 0 } }}>
                      {w}
                    </motion.span>
                  ))}
                </motion.h1>
                <p className="mb-10 mt-4 font-data text-xl font-bold text-white/50">
                  <span className="text-gradient text-3xl"><AnimatedNumber value={results?.total || 0} /></span> response{results?.total === 1 ? '' : 's'}
                </p>
                <ResultsView question={current} results={results} size="lg" chart={chart} dark showCorrect={current.state === 'revealed'} />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Q&A board */}
        <AnimatePresence>
          {showQna && (
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 420, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 160, damping: 24 }}
              className="shrink-0 overflow-hidden border-l border-white/10 bg-white/[0.04] backdrop-blur-xl"
            >
              <QnaBoard items={state.qna} socket={socketRef.current} sessionId={id} enabled={session.settings.qnaEnabled} onError={(m) => notify(m, 'error')} />
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* Host control bar */}
      <AnimatePresence>
        {showControls ? (
          <motion.footer
            key="controls"
            initial={{ y: 100 }}
            animate={{ y: 0 }}
            exit={{ y: 100 }}
            transition={{ type: 'spring', stiffness: 160, damping: 22 }}
            className="border-t border-white/10 bg-night/70 px-4 py-3 backdrop-blur-xl"
          >
            <div className="flex flex-wrap items-center justify-center gap-2">
              <select
                className="min-h-10 w-56 rounded-xl border border-white/15 bg-white/10 px-3 text-sm font-semibold text-white outline-none focus:ring-2 focus:ring-fuchsia-400 [&>option]:text-ink"
                aria-label="Jump to question"
                value={current?.id || ''}
                onChange={(e) => e.target.value && act('question:open', e.target.value)}
              >
                <option value="">Lobby (no question)</option>
                {questions.map((q, i) => (
                  <option key={q.id} value={q.id}>{i + 1}. {q.text.slice(0, 40)} · {q.state}</option>
                ))}
              </select>
              <CtrlButton onClick={prev} disabled={busy || currentIndex <= 0} kbd="←">◀ Prev</CtrlButton>
              <CtrlButton onClick={toggleOpen} disabled={busy} kbd="Space" primary>
                {!current ? '🚀 Start Q1' : current.state === 'open' ? '■ Close voting' : '▶ Open voting'}
              </CtrlButton>
              <CtrlButton onClick={reveal} disabled={busy || !current || current.state === 'revealed' || current.state === 'idle'} kbd="R">✨ Reveal</CtrlButton>
              <CtrlButton onClick={next} disabled={busy || currentIndex >= questions.length - 1} kbd="→">Next ▶</CtrlButton>
              <span className="mx-1 h-8 w-px bg-white/15" />
              <CtrlButton onClick={() => setChart((c) => (c === 'bar' ? 'pie' : 'bar'))} kbd="B">{chart === 'bar' ? '◔ Pie' : '▤ Bars'}</CtrlButton>
              <CtrlButton onClick={() => setForceLobby((v) => !v)} kbd="L">{showLobby ? 'Show question' : 'Show code'}</CtrlButton>
              <CtrlButton onClick={toggleResultsPublic} title="Whether participants see live results before you reveal">
                {session.settings.hideResultsUntilReveal ? '🙈 Hidden' : '👀 Visible'}
              </CtrlButton>
              <CtrlButton onClick={() => setShowQna((v) => !v)} kbd="Q">
                🙋 Q&amp;A {pendingQna > 0 && <motion.span animate={{ scale: [1, 1.25, 1] }} transition={{ duration: 1, repeat: Infinity }} className="chip bg-amber-400 text-ink">{pendingQna}</motion.span>}
              </CtrlButton>
              <CtrlButton onClick={fullscreen} kbd="F">⛶</CtrlButton>
              <CtrlButton onClick={() => setShowControls(false)} kbd="H">Hide</CtrlButton>
              <button className="btn min-h-10 border border-rose-400/40 bg-rose-500/15 text-sm text-rose-200 hover:bg-rose-500/30" onClick={() => setConfirmEnd(true)}>End session</button>
            </div>
          </motion.footer>
        ) : (
          <motion.button
            key="show"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed bottom-3 right-3 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/60 backdrop-blur"
            onClick={() => setShowControls(true)}
          >
            Show controls (H)
          </motion.button>
        )}
      </AnimatePresence>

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

function Lobby({ code, host, participants }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.05, filter: 'blur(10px)' }}
      className="flex h-full flex-col items-center justify-center text-center"
    >
      <p className="text-2xl font-semibold text-white/60">Join at <span className="font-bold text-white">{host}/join</span> and enter</p>
      <div className="my-8 flex gap-3">
        {code.split('').map((ch, i) => (
          <motion.span
            key={i}
            initial={{ opacity: 0, y: 60, rotateX: -90 }}
            animate={{ opacity: 1, y: [0, -10, 0], rotateX: 0 }}
            transition={{ opacity: { delay: i * 0.08 }, rotateX: { delay: i * 0.08, type: 'spring' }, y: { duration: 2.4, repeat: Infinity, delay: i * 0.15, ease: 'easeInOut' } }}
            className="grid h-[clamp(5rem,11vw,9rem)] w-[clamp(4rem,9vw,7.5rem)] place-items-center rounded-3xl font-data text-[clamp(3rem,7vw,6rem)] font-extrabold shadow-2xl"
            style={{ backgroundImage: gradientOf(i), boxShadow: '0 20px 50px -15px rgba(236,72,153,.6)' }}
          >
            {ch}
          </motion.span>
        ))}
      </div>
      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }} className="relative">
        <div className="absolute -inset-1 animate-spin-slow rounded-[2rem] bg-[conic-gradient(from_0deg,#7C3AED,#EC4899,#F59E0B,#06B6D4,#7C3AED)] blur-md" />
        <div className="relative rounded-[1.8rem] bg-white p-5">
          <QRCodeSVG value={joinUrl(code)} size={210} fgColor="#0B0A1F" level="M" />
        </div>
      </motion.div>
      <motion.p key={participants} initial={{ scale: 1.2 }} animate={{ scale: 1 }} className="mt-8 text-2xl font-bold text-white/70">
        <span className="text-gradient font-data text-4xl font-extrabold"><AnimatedNumber value={participants} /></span>{' '}
        {participants === 1 ? 'person has' : 'people have'} joined
      </motion.p>
      <div className="mt-4 flex -space-x-3">
        {Array.from({ length: Math.min(participants, 12) }).map((_, i) => (
          <motion.span
            key={i}
            initial={{ scale: 0, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 15, delay: i * 0.04 }}
            className="grid h-10 w-10 place-items-center rounded-full border-2 border-night text-lg"
            style={{ backgroundImage: gradientOf(i) }}
          >
            {['🦊', '🐼', '🦄', '🐯', '🐙', '🦉', '🐸', '🐧'][i % 8]}
          </motion.span>
        ))}
      </div>
    </motion.div>
  );
}

function CtrlButton({ children, kbd, primary, ...props }) {
  return (
    <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.94 }} className={cx('btn min-h-10 px-4 py-2 text-sm', primary ? 'btn-primary' : 'btn-glass')} {...props}>
      {children}
      {kbd && <kbd className="hidden rounded bg-white/15 px-1.5 font-data text-[10px] font-bold xl:inline">{kbd}</kbd>}
    </motion.button>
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
      <div className="border-b border-white/10 p-4">
        <h2 className="text-lg font-extrabold">🙋 Audience Q&amp;A</h2>
        {!enabled && <p className="text-xs text-amber-300">Q&amp;A is turned off in session settings.</p>}
        <div className="mt-3 flex gap-1 rounded-xl bg-white/5 p-1 text-sm font-bold">
          {[['active', 'Live'], ['pending', 'Pending'], ['done', 'Done']].map(([k, label]) => (
            <button key={k} onClick={() => setFilter(k)} className={cx('relative flex-1 rounded-lg py-1.5', filter === k ? 'text-white' : 'text-white/50')}>
              {filter === k && <motion.span layoutId="qna-filter" className="absolute inset-0 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-500" />}
              <span className="relative">{label} <span className="font-data text-xs opacity-70">{counts[k]}</span></span>
            </button>
          ))}
        </div>
      </div>
      <ul className="flex-1 space-y-3 overflow-y-auto p-4">
        {sorted.length === 0 && (
          <li className="py-12 text-center text-white/40">
            <span className="inline-block animate-float text-4xl">💭</span>
            <p className="mt-2 text-sm">Nothing here yet.</p>
          </li>
        )}
        <AnimatePresence initial={false}>
          {sorted.map((item) => (
            <motion.li
              key={item.id}
              layout
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40, scale: 0.9 }}
              transition={{ type: 'spring', stiffness: 260, damping: 24 }}
              className={cx('rounded-2xl border p-4', item.pinned ? 'border-amber-400/60 bg-amber-400/10 shadow-lg shadow-amber-500/10' : 'border-white/10 bg-white/5')}
            >
              <div className="flex gap-3">
                <div className="flex shrink-0 flex-col items-center rounded-xl bg-gradient-to-br from-violet-600 to-pink-500 px-2.5 py-1 font-data font-extrabold">
                  <span className="text-xs">▲</span>
                  <AnimatedNumber value={item.upvotes} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="break-words font-semibold">{item.text}</p>
                  <p className="mt-1 text-xs text-white/50">{item.pinned && '📌 '}{item.authorName} · {item.status}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {item.status === 'pending' && <ModBtn onClick={() => moderate(item.id, 'approve')} busy={working === item.id + 'approve'}>✓ Approve</ModBtn>}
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
    <motion.button
      whileTap={{ scale: 0.9 }}
      className={cx('rounded-lg border px-2.5 py-1 text-xs font-bold transition', danger ? 'border-rose-400/40 text-rose-300 hover:bg-rose-500/20' : 'border-white/15 text-white/70 hover:border-fuchsia-400 hover:text-white')}
      {...props}
    >
      {busy ? <Spinner className="h-3 w-3" /> : children}
    </motion.button>
  );
}
