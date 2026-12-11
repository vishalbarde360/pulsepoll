import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { createParticipantSocket, emitAck } from '../lib/socket';
import { getDeviceToken, storage, cx, gradientOf, OPTION_GRADIENTS } from '../lib/utils';
import { FullPageSpinner, Logo, Spinner, Toast } from '../components/ui';
import { AuroraBackground, useConfetti, AnimatedNumber, LiveDot } from '../components/fx';
import ResultsView from '../components/Results';
import Countdown from '../components/Countdown';

const FATAL = {
  SESSION_ENDED: { icon: '👋', title: 'This session has ended', text: 'Thanks for taking part!' },
  CODE_NOT_FOUND: { icon: '🔍', title: 'Session not found', text: 'Check the code on screen and try again.' },
  INVALID_CODE: { icon: '🔍', title: 'That code looks wrong', text: 'Codes have 6 letters and numbers.' },
  BANNED: { icon: '🚫', title: 'You were removed', text: 'The host removed you from this session.' },
};

export default function Play() {
  const { code } = useParams();
  const socketRef = useRef(null);
  const questionRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [fatal, setFatal] = useState(null);
  const [snap, setSnap] = useState(null);
  const [question, setQuestion] = useState(null);
  const [results, setResults] = useState(null);
  const [myVote, setMyVote] = useState(null);
  const [participants, setParticipants] = useState(0);
  const [qna, setQna] = useState([]);
  const [myUpvotes, setMyUpvotes] = useState(() => new Set());
  const [tab, setTab] = useState('poll');
  const [toast, setToast] = useState(null);
  const [confetti, fireConfetti] = useConfetti();

  const applySnapshot = (s) => {
    setSnap(s);
    setQuestion(s.question);
    questionRef.current = s.question;
    setResults(s.results);
    setMyVote(s.myVote);
    setParticipants(s.participants);
    setQna(s.qna);
    setMyUpvotes(new Set(s.qna.filter((i) => i.upvoted).map((i) => i.id)));
  };

  useEffect(() => {
    const socket = createParticipantSocket();
    socketRef.current = socket;

    // (Re)join on every connect: this is how state is recovered after a network drop.
    socket.on('connect', async () => {
      setConnected(true);
      const res = await emitAck(socket, 'session:join', {
        code,
        nickname: storage.get('pp_nick') || '',
        deviceToken: getDeviceToken(),
      });
      if (res.ok) applySnapshot(res.snapshot);
      else if (FATAL[res.reason]) {
        setFatal(res.reason);
        socket.disconnect();
      } else if (res.reason === 'NICKNAME_NOT_ALLOWED') {
        storage.set('pp_nick', '');
        setToast({ message: 'That nickname is not allowed, we picked one for you', tone: 'error' });
        socket.disconnect().connect();
      } else setToast({ message: res.message || 'Could not join', tone: 'error' });
    });
    socket.on('disconnect', () => setConnected(false));

    const onQuestion = ({ question: q, results: r }) => {
      const prev = questionRef.current;
      if (!prev || prev.id !== q.id) setMyVote(null);
      questionRef.current = q;
      setQuestion(q);
      setResults(r);
      setTab('poll');
    };
    socket.on('question:open', (p) => { onQuestion(p); navigator.vibrate?.(30); });
    socket.on('question:close', onQuestion);
    socket.on('question:reveal', onQuestion);
    socket.on('results:update', (agg) => {
      if (questionRef.current?.id === agg.questionId) setResults(agg);
    });
    socket.on('results:visibility', ({ questionId, results: r }) => {
      if (questionRef.current?.id === questionId) setResults(r);
    });
    socket.on('participants:count', setParticipants);
    socket.on('session:settings', ({ settings, title }) => setSnap((s) => s && { ...s, session: { ...s.session, settings, title } }));
    socket.on('session:ended', () => { setFatal('SESSION_ENDED'); socket.disconnect(); });
    socket.on('participant:banned', () => { setFatal('BANNED'); socket.disconnect(); });

    const upsert = (item) => setQna((list) => (list.some((i) => i.id === item.id) ? list.map((i) => (i.id === item.id ? item : i)) : [item, ...list]));
    socket.on('qna:new', upsert);
    socket.on('qna:update', upsert);
    socket.on('qna:remove', ({ id }) => setQna((list) => list.filter((i) => i.id !== id)));

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [code]);

  // Celebrate a correct answer when the host reveals it.
  useEffect(() => {
    if (question?.state !== 'revealed' || !myVote || !question.correctOptionIds?.length) return;
    const ok = myVote.length === question.correctOptionIds.length && myVote.every((v) => question.correctOptionIds.includes(v));
    if (ok) fireConfetti({ count: 110, y: 35 });
  }, [question?.state, question?.id]);

  if (fatal) {
    const f = FATAL[fatal];
    return (
      <div className="relative grid min-h-screen place-items-center p-6 text-center">
        <AuroraBackground intensity={0.6} />
        <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring' }} className="card max-w-sm p-10">
          <motion.div animate={{ rotate: [0, 14, -8, 14, 0] }} transition={{ duration: 1.5, repeat: Infinity, repeatDelay: 1 }} className="text-7xl">{f.icon}</motion.div>
          <h1 className="mt-4 text-2xl font-extrabold">{f.title}</h1>
          <p className="mt-1 text-slate-500">{f.text}</p>
          <Link to="/join" className="btn btn-primary mt-6">Join another session</Link>
        </motion.div>
      </div>
    );
  }
  if (!snap) return <FullPageSpinner label={connected ? 'Joining…' : 'Connecting…'} />;

  const qnaEnabled = snap.session.settings?.qnaEnabled;

  return (
    <div className="relative mx-auto flex min-h-screen max-w-lg flex-col px-4 pb-10">
      <AuroraBackground intensity={0.5} />
      {confetti}
      <header className="flex items-center justify-between py-4">
        <Logo className="scale-90" to="/join" />
        <div className="flex items-center gap-2 text-sm font-bold">
          <span className="rounded-full bg-white/80 px-3 py-1 text-slate-600 shadow-sm">👥 <AnimatedNumber value={participants} /></span>
          <span className={cx('chip', connected ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700')} role="status">
            <LiveDot color={connected ? 'bg-emerald-500' : 'bg-amber-500'} className="!h-2 !w-2" />
            {connected ? 'Live' : 'Reconnecting'}
          </span>
        </div>
      </header>

      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="relative mb-4 flex items-center gap-3 overflow-hidden rounded-3xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-pink-500 bg-[length:200%_100%] px-4 py-3.5 text-white shadow-lg shadow-fuchsia-500/30 animate-gradient">
        <div className="grid h-11 w-11 place-items-center rounded-full bg-white/25 text-lg font-extrabold backdrop-blur" aria-hidden="true">
          {snap.me.nickname[0]?.toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="truncate font-extrabold">{snap.session.title}</p>
          <p className="truncate text-xs text-white/80">You are <b>{snap.me.nickname}</b></p>
        </div>
        <span className="absolute -right-4 -top-6 text-7xl opacity-20">✦</span>
      </motion.div>

      {qnaEnabled && (
        <div className="relative mb-4 flex rounded-2xl bg-white/70 p-1.5 font-bold shadow-sm backdrop-blur" role="tablist">
          {[['poll', '📊 Poll'], ['qna', `🙋 Q&A${qna.length ? ` · ${qna.length}` : ''}`]].map(([k, label]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cx('relative min-h-11 flex-1 rounded-xl transition-colors', tab === k ? 'text-white' : 'text-slate-500')}>
              {tab === k && <motion.span layoutId="play-tab" className="absolute inset-0 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-500 shadow-md shadow-fuchsia-500/30" transition={{ type: 'spring', stiffness: 400, damping: 30 }} />}
              <span className="relative">{label}</span>
            </button>
          ))}
        </div>
      )}

      <AnimatePresence mode="wait">
        {tab === 'poll' || !qnaEnabled ? (
          <motion.div key="poll" initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }}>
            <PollPanel
              socket={socketRef.current}
              question={question}
              results={results}
              myVote={myVote}
              onVoted={(choice) => { setMyVote(choice); fireConfetti({ count: 60, y: 55 }); }}
              onError={(m) => setToast({ message: m, tone: 'error' })}
            />
          </motion.div>
        ) : (
          <motion.div key="qna" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }}>
            <QnaPanel
              socket={socketRef.current}
              items={qna}
              myUpvotes={myUpvotes}
              setMyUpvotes={setMyUpvotes}
              preModeration={snap.session.settings?.qnaPreModeration}
              onToast={setToast}
            />
          </motion.div>
        )}
      </AnimatePresence>
      <Toast message={toast?.message} tone={toast?.tone} onDone={() => setToast(null)} />
    </div>
  );
}

/* ---------------- Poll ---------------- */

function Waiting() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
      <div className="relative h-36 w-36">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="absolute inset-0 rounded-full border-2 border-fuchsia-400/60"
            animate={{ scale: [0.6, 1.5], opacity: [0.8, 0] }}
            transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.8, ease: 'easeOut' }}
          />
        ))}
        <motion.div
          animate={{ y: [0, -8, 0], rotate: [0, 6, -6, 0] }}
          transition={{ duration: 3, repeat: Infinity }}
          className="absolute inset-6 grid place-items-center rounded-full bg-gradient-to-br from-violet-500 via-fuchsia-500 to-pink-500 text-5xl shadow-2xl shadow-fuchsia-500/50"
        >
          🎯
        </motion.div>
      </div>
      <h2 className="mt-8 text-2xl font-extrabold">You’re in! 🎉</h2>
      <p className="mt-1 text-slate-500">Waiting for the host to start the next question</p>
      <div className="mt-4 flex gap-1.5">
        {[0, 1, 2].map((i) => (
          <motion.span key={i} className="h-2.5 w-2.5 rounded-full bg-gradient-to-br from-violet-500 to-pink-500" animate={{ y: [0, -10, 0] }} transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.15 }} />
        ))}
      </div>
    </div>
  );
}

function PollPanel({ socket, question, results, myVote, onVoted, onError }) {
  if (!question || question.state === 'idle') return <Waiting />;

  const voted = !!myVote;
  const isOpen = question.state === 'open';
  const showResults = !!results && (question.state === 'revealed' || voted || !isOpen);

  return (
    <motion.section
      key={question.id}
      initial={{ opacity: 0, y: 40, rotateX: -15, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 140, damping: 18 }}
      className="card p-6"
      style={{ transformPerspective: 1000 }}
    >
      <div className="mb-3 flex items-center justify-between">
        <span className={cx('chip', isOpen ? 'bg-gradient-to-r from-emerald-400 to-teal-500 text-white' : question.state === 'revealed' ? 'bg-gradient-to-r from-cyan-400 to-blue-500 text-white' : 'bg-amber-100 text-amber-700')}>
          {isOpen ? '● Voting open' : question.state === 'revealed' ? '✦ Results' : 'Voting closed'}
        </span>
        {isOpen && <Countdown closesAt={question.closesAt} total={question.timerSec} />}
      </div>
      <h2 className="text-2xl font-extrabold leading-snug">{question.text}</h2>

      <div className="mt-6">
        {voted ? (
          <VotedBadge question={question} myVote={myVote} />
        ) : isOpen ? (
          <VoteForm socket={socket} question={question} onVoted={onVoted} onError={onError} />
        ) : (
          <p className="rounded-2xl bg-slate-100 px-4 py-4 text-center font-bold text-slate-500">⏹ Voting for this question has closed.</p>
        )}
      </div>

      <AnimatePresence>
        {showResults && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mt-6 border-t border-violet-100 pt-6">
            <ResultsView question={question} results={results} showCorrect={question.state === 'revealed'} />
          </motion.div>
        )}
      </AnimatePresence>
      {!showResults && voted && isOpen && <p className="mt-4 text-center text-sm font-semibold text-slate-500">👀 Results will appear on the big screen.</p>}
    </motion.section>
  );
}

function VotedBadge({ question, myVote }) {
  const labels =
    question.type === 'mcq' || question.type === 'multi'
      ? myVote.map((id) => question.options.find((o) => o.id === id)?.label || id)
      : question.type === 'rating'
        ? ['★'.repeat(Number(myVote[0]))]
        : myVote;
  const correct = question.state === 'revealed' && question.correctOptionIds?.length > 0
    ? myVote.every((v) => question.correctOptionIds.includes(v)) && myVote.length === question.correctOptionIds.length
    : null;
  return (
    <motion.div
      initial={{ scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 16 }}
      className={cx('relative flex items-center gap-4 overflow-hidden rounded-3xl p-5 text-white shadow-xl',
        correct === false ? 'bg-gradient-to-r from-slate-500 to-slate-600' : correct ? 'bg-gradient-to-r from-amber-400 to-orange-500 shadow-amber-500/30' : 'bg-gradient-to-r from-emerald-400 to-teal-500 shadow-emerald-500/30')}
    >
      <span className="absolute inset-y-0 left-0 w-1/3 animate-shine bg-gradient-to-r from-transparent via-white/30 to-transparent" />
      <div className="relative grid h-14 w-14 shrink-0 place-items-center rounded-full bg-white/25">
        <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: 0.15 }} />
        </svg>
      </div>
      <div className="relative min-w-0">
        <p className="text-lg font-extrabold">
          {correct === true ? '🎉 Correct!' : correct === false ? 'Not quite this time' : 'Vote received!'}
        </p>
        <p className="truncate text-sm text-white/90">{labels.join(', ')}</p>
      </div>
    </motion.div>
  );
}

function SubmitBtn({ disabled, busy, onClick, label = 'Submit' }) {
  return (
    <motion.button whileTap={{ scale: 0.95 }} className="btn btn-primary mt-5 h-14 w-full text-lg" disabled={disabled || busy} onClick={onClick}>
      {busy ? <Spinner /> : <>{label} ✨</>}
    </motion.button>
  );
}

function VoteForm({ socket, question, onVoted, onError }) {
  const [selected, setSelected] = useState([]);
  const [text, setText] = useState('');
  const [words, setWords] = useState([]);
  const [busy, setBusy] = useState(false);

  const submit = async (choice) => {
    if (!socket || busy) return;
    setBusy(true);
    const res = await emitAck(socket, 'vote:submit', { questionId: question.id, choice });
    setBusy(false);
    if (res.ok) {
      navigator.vibrate?.(15);
      onVoted(res.choice);
    } else if (res.reason === 'ALREADY_VOTED') {
      onVoted(Array.isArray(choice) ? choice : [choice]);
    } else onError(res.message || 'Vote failed, try again');
  };

  const toggle = (id) => {
    if (question.type === 'mcq') setSelected([id]);
    else setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };

  if (question.type === 'mcq' || question.type === 'multi') {
    return (
      <div>
        {question.type === 'multi' && <p className="mb-2 text-sm font-semibold text-slate-500">Select all that apply</p>}
        <motion.div
          className="space-y-3"
          role={question.type === 'mcq' ? 'radiogroup' : 'group'}
          initial="hidden"
          animate="show"
          variants={{ show: { transition: { staggerChildren: 0.06 } } }}
        >
          {question.options.map((o, i) => {
            const on = selected.includes(o.id);
            return (
              <motion.button
                key={o.id}
                variants={{ hidden: { opacity: 0, x: -24 }, show: { opacity: 1, x: 0 } }}
                whileTap={{ scale: 0.96 }}
                whileHover={{ x: 4 }}
                role={question.type === 'mcq' ? 'radio' : 'checkbox'}
                aria-checked={on}
                onClick={() => toggle(o.id)}
                className={cx('relative flex min-h-16 w-full items-center gap-3 overflow-hidden rounded-2xl border-2 px-4 py-3 text-left text-lg font-bold transition-colors',
                  on ? 'border-transparent text-white shadow-lg' : 'border-violet-100 bg-white text-ink')}
                style={on ? { backgroundImage: gradientOf(i), boxShadow: `0 12px 24px -10px ${OPTION_GRADIENTS[i % 8][0]}` } : undefined}
              >
                <motion.span
                  animate={on ? { scale: [1, 1.3, 1], rotate: [0, 15, 0] } : { scale: 1 }}
                  className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-extrabold', on ? 'bg-white/25 text-white' : 'text-white')}
                  style={on ? undefined : { backgroundImage: gradientOf(i) }}
                >
                  {on ? '✓' : String.fromCharCode(65 + i)}
                </motion.span>
                {o.label}
              </motion.button>
            );
          })}
        </motion.div>
        <SubmitBtn disabled={!selected.length} busy={busy} onClick={() => submit(selected)} />
      </div>
    );
  }

  if (question.type === 'rating') {
    const value = Number(selected[0] || 0);
    const faces = ['😞', '😕', '😐', '🙂', '🤩'];
    return (
      <div>
        <div className="h-16 text-center text-6xl">
          <AnimatePresence mode="popLayout">
            {value > 0 && (
              <motion.span key={value} className="inline-block" initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 14 }}>
                {faces[value - 1]}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        <div className="mt-2 flex justify-between gap-1" role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <motion.button
              key={n}
              whileTap={{ scale: 0.7 }}
              whileHover={{ scale: 1.2, rotate: 10 }}
              animate={n <= value ? { scale: [1, 1.35, 1] } : { scale: 1 }}
              transition={{ delay: n * 0.03 }}
              role="radio"
              aria-checked={value === n}
              aria-label={`${n} star${n > 1 ? 's' : ''}`}
              onClick={() => setSelected([String(n)])}
              className={cx('grid h-16 flex-1 place-items-center text-5xl transition-colors', n <= value ? 'text-amber-400 drop-shadow-[0_4px_10px_rgba(245,158,11,0.6)]' : 'text-violet-100')}
            >
              ★
            </motion.button>
          ))}
        </div>
        <SubmitBtn disabled={!value} busy={busy} onClick={() => submit(String(value))} />
      </div>
    );
  }

  if (question.type === 'cloud') {
    const add = () => {
      const w = text.trim().toLowerCase().slice(0, 25);
      if (w && !words.includes(w) && words.length < 3) setWords([...words, w]);
      setText('');
    };
    return (
      <div>
        <p className="mb-2 text-sm font-semibold text-slate-500">☁️ Add up to 3 words</p>
        <div className="flex gap-2">
          <input
            className="input h-14 text-lg"
            placeholder="Type a word"
            maxLength={25}
            value={text}
            disabled={words.length >= 3}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())}
            aria-label="Word"
          />
          <button className="btn btn-secondary h-14" onClick={add} disabled={!text.trim() || words.length >= 3}>Add</button>
        </div>
        <div className="mt-3 flex min-h-9 flex-wrap gap-2">
          <AnimatePresence>
            {words.map((w, i) => (
              <motion.button
                key={w}
                layout
                initial={{ scale: 0, y: 10 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0 }}
                className="chip px-3 py-1.5 text-sm normal-case text-white shadow-md"
                style={{ backgroundImage: gradientOf(i) }}
                onClick={() => setWords(words.filter((x) => x !== w))}
                aria-label={`Remove ${w}`}
              >
                {w} ✕
              </motion.button>
            ))}
          </AnimatePresence>
        </div>
        <SubmitBtn
          disabled={!words.length && !text.trim()}
          busy={busy}
          onClick={() => submit(words.length ? [...words, ...(text.trim() && words.length < 3 ? [text.trim()] : [])] : [text.trim()])}
        />
      </div>
    );
  }

  return (
    <div>
      <textarea
        className="input min-h-36 resize-none text-lg"
        placeholder="Type your answer…"
        maxLength={280}
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="Your answer"
      />
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-violet-100">
        <motion.div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-pink-500" animate={{ width: `${(text.length / 280) * 100}%` }} />
      </div>
      <p className="mt-1 text-right text-xs font-semibold text-slate-400">{text.length}/280</p>
      <SubmitBtn disabled={!text.trim()} busy={busy} onClick={() => submit(text.trim())} />
    </div>
  );
}

/* ---------------- Q&A ---------------- */

function QnaPanel({ socket, items, myUpvotes, setMyUpvotes, preModeration, onToast }) {
  const [text, setText] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [busy, setBusy] = useState(false);

  const sorted = useMemo(
    () => [...items].sort((a, b) => Number(b.pinned) - Number(a.pinned) || Number(a.status === 'answered') - Number(b.status === 'answered') || b.upvotes - a.upvotes),
    [items]
  );

  const submit = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    const res = await emitAck(socket, 'qna:submit', { text: text.trim(), anonymous });
    setBusy(false);
    if (res.ok) {
      setText('');
      onToast({ message: res.pending ? 'Sent! It will appear once the host approves it.' : 'Question posted' });
    } else onToast({ message: res.message || 'Could not send', tone: 'error' });
  };

  const upvote = async (id) => {
    if (myUpvotes.has(id)) return;
    setMyUpvotes((s) => new Set(s).add(id));
    const res = await emitAck(socket, 'qna:upvote', { itemId: id });
    if (!res.ok) {
      setMyUpvotes((s) => { const n = new Set(s); n.delete(id); return n; });
      onToast({ message: res.message || 'Could not upvote', tone: 'error' });
    }
  };

  return (
    <section>
      <form onSubmit={submit} className="card p-5">
        <label htmlFor="qna-text" className="label">💭 Ask the host a question</label>
        <textarea id="qna-text" className="input min-h-24 resize-none" maxLength={280} placeholder="Type your question…" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="mt-2 flex items-center justify-between">
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-600">
            <input type="checkbox" className="h-4 w-4 accent-violet-600" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
            🥷 Ask anonymously
          </label>
          <span className="text-xs font-semibold text-slate-400">{text.length}/280</span>
        </div>
        <button className="btn btn-primary mt-3 w-full" disabled={busy || !text.trim()}>{busy ? <Spinner className="h-4 w-4" /> : 'Send question 🚀'}</button>
        {preModeration && <p className="mt-2 text-center text-xs text-slate-400">The host reviews questions before they appear.</p>}
      </form>

      <ul className="mt-4 space-y-3">
        {sorted.length === 0 && (
          <li className="py-10 text-center">
            <span className="inline-block animate-float text-5xl">🙋</span>
            <p className="mt-2 font-semibold text-slate-400">No questions yet. Be the first!</p>
          </li>
        )}
        <AnimatePresence initial={false}>
          {sorted.map((item) => {
            const mine = myUpvotes.has(item.id);
            return (
              <motion.li
                key={item.id}
                layout
                initial={{ opacity: 0, y: 20, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 60 }}
                transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                className={cx('card flex gap-3 p-4', item.pinned && 'gradient-border', item.status === 'answered' && 'opacity-60')}
              >
                <motion.button
                  whileTap={{ scale: 0.8 }}
                  onClick={() => upvote(item.id)}
                  disabled={mine || item.status === 'answered'}
                  aria-label={mine ? 'Upvoted' : 'Upvote'}
                  aria-pressed={mine}
                  className={cx('flex min-h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl border-2 font-data font-extrabold transition',
                    mine ? 'border-transparent bg-gradient-to-br from-violet-600 to-pink-500 text-white shadow-lg shadow-fuchsia-500/30' : 'border-violet-100 text-slate-600 hover:border-primary hover:text-primary')}
                >
                  <motion.span animate={mine ? { y: [0, -6, 0] } : {}} className="text-xs">▲</motion.span>
                  <AnimatedNumber value={item.upvotes} />
                </motion.button>
                <div className="min-w-0">
                  <p className="break-words font-bold">{item.text}</p>
                  <p className="mt-1 text-xs font-semibold text-slate-500">
                    {item.pinned && '📌 Pinned · '}
                    {item.status === 'answered' && '✓ Answered · '}
                    {item.authorName}
                  </p>
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </section>
  );
}
