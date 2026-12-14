import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import { api, errorMessage } from '../lib/api';
import { createHostSocket, emitAck } from '../lib/socket';
import { ConfirmModal, FullPageSpinner, StatusChip, Toast, Spinner, Logo, Avatar } from '../components/ui';
import Icon from '../components/Icon';
import ResultsView from '../components/Results';
import Countdown from '../components/Countdown';
import { QUESTION_TYPES, joinUrl, cx } from '../lib/utils';
import { Backdrop, AnimatedNumber, useConfetti, LiveDot } from '../components/fx';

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
        <Backdrop />
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card max-w-md p-10">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-ink-900 text-sage-300"><Icon name="monitor" className="h-6 w-6" /></div>
          <h1 className="mt-6 text-2xl font-semibold">{session.title}</h1>
          <p className="mt-2 text-ink-500">This session is still a draft. Go live to get a join code.</p>
          <div className="mt-8 flex justify-center gap-2">
            <Link className="btn btn-secondary" to={`/sessions/${id}/edit`}><Icon name="edit" className="h-4 w-4" /> Edit questions</Link>
            <button className="btn btn-primary" onClick={goLive}><Icon name="play" className="h-4 w-4" /> Go live</button>
          </div>
        </motion.div>
        <Toast message={toast?.message} tone={toast?.tone} onDone={() => setToast(null)} />
      </div>
    );
  }
  if (session.status === 'ended') return <Navigate to={`/sessions/${id}/summary`} replace />;

  const results = current ? state.results[current.id] : null;
  const pendingQna = state.qna.filter((i) => i.status === 'pending').length;
  const host = window.location.host;

  return (
    <div className="relative flex h-screen flex-col overflow-hidden text-cream-50">
      <Backdrop dark />
      {confetti}

      {/* Top bar */}
      <motion.header
        initial={{ y: -70, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
        className="flex items-center justify-between gap-4 border-b border-cream-50/[0.07] px-6 py-3.5"
      >
        <div className="flex min-w-0 items-center gap-5">
          <Logo to="/dashboard" light className="hidden md:inline-flex" />
          <span className="hidden h-5 w-px bg-cream-50/15 md:block" />
          <span className="truncate text-sm font-medium text-cream-50/60">{session.title}</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden text-right leading-tight sm:block">
            <p className="text-[11px] text-cream-50/45">Join at {host}/join</p>
            <p className="font-data text-2xl font-semibold tracking-[0.25em] text-sage-300">{session.code}</p>
          </div>
          <div className="flex items-center gap-2 rounded-full bg-cream-50/[0.06] px-4 py-2 font-data text-lg font-semibold" aria-label={`${state.participants} participants`}>
            <Icon name="users" className="h-4 w-4 text-sage-300" /> <AnimatedNumber value={state.participants} />
          </div>
          <span title={connected ? 'Connected' : 'Reconnecting'} className="px-1"><LiveDot tone={connected ? 'sage' : 'cream'} /></span>
        </div>
      </motion.header>

      <div className="flex min-h-0 flex-1">
        {/* Stage */}
        <main className="min-h-0 flex-1 overflow-y-auto px-6 py-10 lg:px-20">
          <AnimatePresence mode="wait">
            {showLobby ? (
              <Lobby key="lobby" code={session.code} host={host} participants={state.participants} />
            ) : (
              <motion.div
                key={current.id}
                initial={{ opacity: 0, y: 40, filter: 'blur(12px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -30, filter: 'blur(12px)' }}
                transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
                className="mx-auto max-w-6xl"
              >
                <div className="mb-6 flex flex-wrap items-center gap-3">
                  <span className="font-data text-sm text-cream-50/40">
                    <span className="text-cream-50">{String(currentIndex + 1).padStart(2, '0')}</span> / {String(questions.length).padStart(2, '0')}
                  </span>
                  <StatusChip status={current.state} dark />
                  <span className="flex items-center gap-1.5 text-sm text-cream-50/45">
                    <Icon name={QUESTION_TYPES[current.type].icon} className="h-4 w-4" /> {QUESTION_TYPES[current.type].label}
                  </span>
                  <div className="ml-auto">{current.state === 'open' && <Countdown closesAt={current.closesAt} total={current.timerSec} size="lg" dark />}</div>
                </div>
                <motion.h1 className="max-w-5xl text-[clamp(2.2rem,4.4vw,4.4rem)] font-semibold leading-[1.05]" initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.04 } } }}>
                  {current.text.split(' ').map((w, i) => (
                    <span key={i} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
                      <motion.span className="mr-[0.25em] inline-block" variants={{ hidden: { y: '110%' }, show: { y: 0, transition: { duration: 0.7, ease: [0.2, 0.8, 0.2, 1] } } }}>
                        {w}
                      </motion.span>
                    </span>
                  ))}
                </motion.h1>
                <p className="mb-12 mt-5 flex items-baseline gap-2 text-cream-50/45">
                  <span className="font-data text-4xl font-semibold text-sage-300"><AnimatedNumber value={results?.total || 0} /></span>
                  response{results?.total === 1 ? '' : 's'}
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
              transition={{ type: 'spring', stiffness: 180, damping: 26 }}
              className="shrink-0 overflow-hidden border-l border-cream-50/[0.07] bg-cream-50/[0.02]"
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
            initial={{ y: 90, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 90, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 200, damping: 26 }}
            className="px-4 pb-4"
          >
            <div className="mx-auto flex max-w-max flex-wrap items-center justify-center gap-1.5 rounded-full border border-cream-50/10 bg-ink-900/80 p-1.5 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.8)] backdrop-blur-xl">
              <select
                className="h-10 max-w-52 rounded-full border-0 bg-cream-50/[0.06] px-4 text-sm font-medium text-cream-50 outline-none focus:ring-2 focus:ring-sage-400 [&>option]:text-ink-900"
                aria-label="Jump to question"
                value={current?.id || ''}
                onChange={(e) => e.target.value && act('question:open', e.target.value)}
              >
                <option value="">Lobby</option>
                {questions.map((q, i) => (
                  <option key={q.id} value={q.id}>{i + 1}. {q.text.slice(0, 40)} · {q.state}</option>
                ))}
              </select>
              <Ctrl onClick={prev} disabled={busy || currentIndex <= 0} kbd="←" icon="arrowLeft" label="Previous" />
              <Ctrl onClick={toggleOpen} disabled={busy} kbd="Space" primary icon={current?.state === 'open' ? 'stop' : 'play'}>
                {!current ? 'Start' : current.state === 'open' ? 'Close voting' : 'Open voting'}
              </Ctrl>
              <Ctrl onClick={reveal} disabled={busy || !current || current.state === 'revealed' || current.state === 'idle'} kbd="R" icon="sparkle">Reveal</Ctrl>
              <Ctrl onClick={next} disabled={busy || currentIndex >= questions.length - 1} kbd="→" icon="arrowRight" label="Next" />
              <span className="mx-1 h-6 w-px bg-cream-50/10" />
              <Ctrl onClick={() => setChart((c) => (c === 'bar' ? 'pie' : 'bar'))} kbd="B" icon={chart === 'bar' ? 'pie' : 'bars'} label={chart === 'bar' ? 'Pie chart' : 'Bar chart'} />
              <Ctrl onClick={() => setForceLobby((v) => !v)} kbd="L" icon="qr" label={showLobby ? 'Show question' : 'Show join code'} active={showLobby} />
              <Ctrl onClick={toggleResultsPublic} icon={session.settings.hideResultsUntilReveal ? 'eyeOff' : 'eye'} label={session.settings.hideResultsUntilReveal ? 'Results hidden from audience' : 'Results visible to audience'} />
              <Ctrl onClick={() => setShowQna((v) => !v)} kbd="Q" icon="message" active={showQna} label="Q&A">
                {pendingQna > 0 && <motion.span animate={{ scale: [1, 1.2, 1] }} transition={{ duration: 1.2, repeat: Infinity }} className="grid h-5 min-w-5 place-items-center rounded-full bg-sage-400 px-1 font-data text-[10px] font-semibold text-ink-950">{pendingQna}</motion.span>}
              </Ctrl>
              <Ctrl onClick={fullscreen} kbd="F" icon="maximize" label="Fullscreen" />
              <Ctrl onClick={() => setShowControls(false)} kbd="H" icon="arrowDown" label="Hide controls" />
              <button className="ml-1 h-10 rounded-full border border-cream-50/15 px-4 text-sm font-semibold text-cream-50/80 transition hover:bg-cream-50 hover:text-ink-900" onClick={() => setConfirmEnd(true)}>End</button>
            </div>
          </motion.footer>
        ) : (
          <motion.button
            key="show"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed bottom-4 right-4 flex items-center gap-2 rounded-full border border-cream-50/10 bg-cream-50/[0.06] px-4 py-2 text-xs text-cream-50/50 backdrop-blur hover:text-cream-50"
            onClick={() => setShowControls(true)}
          >
            <Icon name="arrowUp" className="h-3.5 w-3.5" /> Controls (H)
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
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.02, filter: 'blur(10px)' }}
      transition={{ duration: 0.6 }}
      className="grid h-full items-center gap-16 lg:grid-cols-[1.2fr_1fr]"
    >
      <div>
        <p className="eyebrow !text-cream-50/45">Join the session</p>
        <h2 className="mt-5 text-[clamp(2.4rem,4.5vw,4.5rem)] font-semibold leading-[1.05]">
          Go to <span className="serif text-sage-300">{host}/join</span>
          <br />and enter the code
        </h2>
        <div className="mt-10 flex gap-2.5">
          {code.split('').map((ch, i) => (
            <motion.span
              key={i}
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + i * 0.07, duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
              className={cx('grid h-[clamp(4.5rem,9vw,8rem)] w-[clamp(3.6rem,7vw,6.4rem)] place-items-center rounded-3xl font-data text-[clamp(2.6rem,5.5vw,5rem)] font-semibold', i % 3 === 1 ? 'bg-sage-400 text-ink-950' : 'border border-cream-50/10 bg-cream-50/[0.05]')}
            >
              {ch}
            </motion.span>
          ))}
        </div>
        <div className="mt-12 flex items-center gap-5">
          <div className="flex -space-x-2.5">
            <AnimatePresence>
              {Array.from({ length: Math.min(participants, 8) }).map((_, i) => (
                <motion.span
                  key={i}
                  initial={{ scale: 0, x: -10 }}
                  animate={{ scale: 1, x: 0 }}
                  exit={{ scale: 0 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 18, delay: i * 0.04 }}
                  className={cx('h-10 w-10 rounded-full border-2 border-ink-950', i % 2 ? 'bg-sage-400' : 'bg-cream-50/80')}
                />
              ))}
            </AnimatePresence>
          </div>
          <p className="text-lg text-cream-50/55">
            <span className="font-data text-3xl font-semibold text-cream-50"><AnimatedNumber value={participants} /></span>{' '}
            {participants === 1 ? 'person has' : 'people have'} joined
          </p>
        </div>
      </div>
      <motion.div initial={{ opacity: 0, rotate: -4, y: 30 }} animate={{ opacity: 1, rotate: 0, y: 0 }} transition={{ delay: 0.4, duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }} className="relative mx-auto">
        <div className="absolute -inset-10 animate-glow rounded-full bg-sage-500/20 blur-3xl" />
        <div className="border-beam relative rounded-[2.2rem] bg-cream-50 p-7">
          <QRCodeSVG value={joinUrl(code)} size={260} fgColor="#0F110E" bgColor="#FBFAF6" level="M" />
          <p className="mt-4 flex items-center justify-center gap-2 text-sm font-medium text-ink-500"><Icon name="phone" className="h-4 w-4" /> Scan to join</p>
        </div>
      </motion.div>
    </motion.div>
  );
}

function Ctrl({ children, kbd, primary, icon, label, active, ...props }) {
  return (
    <motion.button
      whileTap={{ scale: 0.94 }}
      title={label ? `${label}${kbd ? ` (${kbd})` : ''}` : kbd}
      aria-label={label}
      className={cx(
        'flex h-10 items-center gap-2 rounded-full text-sm font-semibold transition disabled:pointer-events-none disabled:opacity-30',
        children ? 'px-4' : 'w-10 justify-center',
        primary ? 'bg-sage-400 text-ink-950 hover:bg-sage-300' : active ? 'bg-cream-50 text-ink-900' : 'text-cream-50/75 hover:bg-cream-50/10 hover:text-cream-50'
      )}
      {...props}
    >
      {icon && <Icon name={icon} className="h-4 w-4" />}
      {children}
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
      <div className="p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Icon name="message" className="h-5 w-5 text-sage-300" /> Audience Q&amp;A</h2>
        {!enabled && <p className="mt-1 text-xs text-cream-50/45">Q&amp;A is turned off in session settings.</p>}
        <div className="mt-4 flex rounded-full bg-cream-50/[0.05] p-1 text-sm font-semibold">
          {[['active', 'Live'], ['pending', 'Pending'], ['done', 'Done']].map(([k, label]) => (
            <button key={k} onClick={() => setFilter(k)} className={cx('relative flex-1 rounded-full py-1.5', filter === k ? 'text-ink-950' : 'text-cream-50/50')}>
              {filter === k && <motion.span layoutId="qna-filter" className="absolute inset-0 rounded-full bg-cream-50" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
              <span className="relative">{label} <span className="font-data text-xs opacity-60">{counts[k]}</span></span>
            </button>
          ))}
        </div>
      </div>
      <ul className="flex-1 space-y-2.5 overflow-y-auto px-5 pb-5">
        {sorted.length === 0 && (
          <li className="flex flex-col items-center py-14 text-cream-50/30">
            <Icon name="inbox" className="h-10 w-10 animate-float" />
            <p className="mt-3 text-sm">Nothing here yet</p>
          </li>
        )}
        <AnimatePresence initial={false}>
          {sorted.map((item) => (
            <motion.li
              key={item.id}
              layout
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 30 }}
              transition={{ type: 'spring', stiffness: 280, damping: 28 }}
              className={cx('rounded-3xl p-4', item.pinned ? 'bg-sage-400 text-ink-950' : 'border border-cream-50/[0.07] bg-cream-50/[0.03]')}
            >
              <div className="flex gap-3">
                <div className={cx('flex h-12 w-11 shrink-0 flex-col items-center justify-center rounded-2xl font-data text-sm font-semibold', item.pinned ? 'bg-ink-950 text-sage-300' : 'bg-cream-50/[0.07]')}>
                  <Icon name="arrowUp" className="h-3.5 w-3.5" strokeWidth={2.5} />
                  <AnimatedNumber value={item.upvotes} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="break-words font-medium leading-snug">{item.text}</p>
                  <p className={cx('mt-1.5 flex items-center gap-2 text-xs', item.pinned ? 'text-ink-800/70' : 'text-cream-50/40')}>
                    <Avatar name={item.authorName} tone={item.pinned ? 'ink' : 'sage'} className="h-5 w-5 text-[8px]" />
                    {item.authorName} · {item.status}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {item.status === 'pending' && <ModBtn pinned={item.pinned} icon="check" onClick={() => moderate(item.id, 'approve')} busy={working === item.id + 'approve'}>Approve</ModBtn>}
                {item.status === 'visible' && <ModBtn pinned={item.pinned} icon="pin" onClick={() => moderate(item.id, item.pinned ? 'unpin' : 'pin')}>{item.pinned ? 'Unpin' : 'Pin'}</ModBtn>}
                {item.status !== 'answered' && <ModBtn pinned={item.pinned} icon="check" onClick={() => moderate(item.id, 'answered')}>Answered</ModBtn>}
                {item.status !== 'hidden' && <ModBtn pinned={item.pinned} icon="eyeOff" onClick={() => moderate(item.id, 'hide')}>Hide</ModBtn>}
                {item.status === 'hidden' && <ModBtn pinned={item.pinned} icon="eye" onClick={() => moderate(item.id, 'approve')}>Restore</ModBtn>}
                <ModBtn pinned={item.pinned} icon="ban" onClick={() => moderate(item.id, 'ban')}>Ban</ModBtn>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}

function ModBtn({ children, icon, busy, pinned, ...props }) {
  return (
    <motion.button
      whileTap={{ scale: 0.92 }}
      className={cx('flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition', pinned ? 'bg-ink-950/10 hover:bg-ink-950 hover:text-sage-300' : 'bg-cream-50/[0.06] text-cream-50/70 hover:bg-cream-50 hover:text-ink-900')}
      {...props}
    >
      {busy ? <Spinner className="h-3 w-3" /> : <><Icon name={icon} className="h-3 w-3" />{children}</>}
    </motion.button>
  );
}
