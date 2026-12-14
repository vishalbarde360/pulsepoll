import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { createParticipantSocket, emitAck } from '../lib/socket';
import { getDeviceToken, storage, cx, letter } from '../lib/utils';
import { FullPageSpinner, Logo, Spinner, Toast, Avatar } from '../components/ui';
import Icon from '../components/Icon';
import { Backdrop, useConfetti, AnimatedNumber, LiveDot } from '../components/fx';
import ResultsView from '../components/Results';
import Countdown from '../components/Countdown';
import FinalResults from '../components/FinalResults';

const FATAL = {
  SESSION_ENDED: { icon: 'check', title: 'This session has ended', text: 'Thanks for taking part.' },
  CODE_NOT_FOUND: { icon: 'search', title: 'Session not found', text: 'Check the code on screen and try again.' },
  INVALID_CODE: { icon: 'search', title: 'That code looks wrong', text: 'Codes have 6 letters and numbers.' },
  BANNED: { icon: 'ban', title: 'You were removed', text: 'The host removed you from this session.' },
};

export default function Play() {
  const { code } = useParams();
  const socketRef = useRef(null);
  const questionRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [fatal, setFatal] = useState(null);
  const [endedSessionId, setEndedSessionId] = useState(null);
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
    storage.set(`pp_sid_${code}`, s.session.id); // lets us show final results even after a reload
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
      else if (res.reason === 'SESSION_ENDED' && storage.get(`pp_sid_${code}`)) {
        setEndedSessionId(storage.get(`pp_sid_${code}`));
        socket.disconnect();
      } else if (FATAL[res.reason]) {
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
    socket.on('session:ended', () => {
      const sid = storage.get(`pp_sid_${code}`);
      if (sid) setEndedSessionId(sid);
      else setFatal('SESSION_ENDED');
      socket.disconnect();
    });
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

  if (endedSessionId) return <FinalResults sessionId={endedSessionId} />;
  if (fatal) {
    const f = FATAL[fatal];
    return (
      <div className="relative grid min-h-screen place-items-center p-6 text-center">
        <Backdrop />
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card max-w-sm p-10">
          <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', delay: 0.15 }} className="mx-auto grid h-16 w-16 place-items-center rounded-2xl neu-sm text-sage-700">
            <Icon name={f.icon} className="h-7 w-7" />
          </motion.div>
          <h1 className="mt-6 text-2xl font-semibold">{f.title}</h1>
          <p className="mt-1.5 text-ink-500">{f.text}</p>
          <Link to="/join" className="btn btn-primary mt-8">Join another session</Link>
        </motion.div>
      </div>
    );
  }
  if (!snap) return <FullPageSpinner label={connected ? 'Joining' : 'Connecting'} />;

  const qnaEnabled = snap.session.settings?.qnaEnabled;

  return (
    <div className="relative mx-auto flex min-h-screen max-w-lg flex-col px-4 pb-10">
      <Backdrop />
      {confetti}
      <header className="flex items-center justify-between py-4">
        <Logo to="/join" />
        <div className="flex items-center gap-2 text-sm">
          <span className="flex items-center gap-1.5 rounded-full neu-sm px-3 py-1 font-data font-medium">
            <Icon name="users" className="h-3.5 w-3.5 text-ink-400" /> <AnimatedNumber value={participants} />
          </span>
          <span className={cx('chip', connected ? 'neu-sage' : 'neu-inset-sm text-ink-600')} role="status">
            <LiveDot tone="cream" className="!h-1.5 !w-1.5" />
            {connected ? 'Live' : 'Reconnecting'}
          </span>
        </div>
      </header>

      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="neu mb-6 flex items-center gap-3 rounded-3xl px-4 py-3.5 text-ink-900">
        <Avatar name={snap.me.nickname} tone="sage" className="h-10 w-10 text-sm" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{snap.session.title}</p>
          <p className="truncate text-xs text-ink-400">You are {snap.me.nickname}</p>
        </div>
      </motion.div>

      {qnaEnabled && (
        <div className="mb-4 flex rounded-full neu-sm p-1 text-sm font-semibold" role="tablist">
          {[['poll', 'Poll', 'chart'], ['qna', `Q&A${qna.length ? ` · ${qna.length}` : ''}`, 'message']].map(([k, label, icon]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cx('relative flex min-h-10 flex-1 items-center justify-center gap-2 rounded-full transition-colors', tab === k ? 'text-ink-900' : 'text-ink-500')}>
              {tab === k && <motion.span layoutId="play-tab" className="absolute inset-0 rounded-full neu-inset" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
              <Icon name={icon} className="relative h-4 w-4" />
              <span className="relative">{label}</span>
            </button>
          ))}
        </div>
      )}

      <AnimatePresence mode="wait">
        {tab === 'poll' || !qnaEnabled ? (
          <motion.div key="poll" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            <PollPanel
              socket={socketRef.current}
              question={question}
              results={results}
              myVote={myVote}
              onVoted={(choice) => { setMyVote(choice); fireConfetti({ count: 50, y: 55 }); }}
              onError={(m) => setToast({ message: m, tone: 'error' })}
            />
          </motion.div>
        ) : (
          <motion.div key="qna" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}>
            <QnaPanel socket={socketRef.current} items={qna} myUpvotes={myUpvotes} setMyUpvotes={setMyUpvotes} preModeration={snap.session.settings?.qnaPreModeration} onToast={setToast} />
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
      <div className="relative grid h-40 w-40 place-items-center">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="absolute inset-0 rounded-full border border-sage-500/40"
            animate={{ scale: [0.5, 1.35], opacity: [0.9, 0] }}
            transition={{ duration: 2.6, repeat: Infinity, delay: i * 0.85, ease: 'easeOut' }}
          />
        ))}
        <motion.div animate={{ y: [0, -6, 0] }} transition={{ duration: 3, repeat: Infinity }} className="neu-lg grid h-24 w-24 place-items-center rounded-full text-sage-700">
          <Icon name="target" className="h-9 w-9" />
        </motion.div>
      </div>
      <h2 className="mt-8 text-3xl font-semibold">You’re <span className="serif text-sage-600">in.</span></h2>
      <p className="mt-2 text-ink-500">Waiting for the host to start the next question</p>
      <div className="mt-5 flex gap-1.5">
        {[0, 1, 2].map((i) => (
          <motion.span key={i} className="neu-sage h-1.5 w-6 rounded-full" animate={{ opacity: [0.15, 1, 0.15] }} transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }} />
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
    <motion.section key={question.id} initial={{ opacity: 0, y: 30, filter: 'blur(8px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }} className="card p-6">
      <div className="mb-4 flex items-center justify-between">
        <span className={cx('chip', isOpen ? 'neu-sage' : question.state === 'revealed' ? 'neu-sm text-sage-700' : 'neu-inset-sm text-ink-600')}>
          {isOpen && <LiveDot tone="cream" className="!h-1.5 !w-1.5" />}
          {isOpen ? 'Voting open' : question.state === 'revealed' ? 'Results' : 'Voting closed'}
        </span>
        {isOpen && <Countdown closesAt={question.closesAt} total={question.timerSec} />}
      </div>
      <h2 className="text-2xl font-semibold leading-snug">{question.text}</h2>

      <div className="mt-6">
        {voted ? (
          <VotedBadge question={question} myVote={myVote} />
        ) : isOpen ? (
          <VoteForm socket={socket} question={question} onVoted={onVoted} onError={onError} />
        ) : (
          <p className="flex items-center justify-center gap-2 rounded-2xl neu-inset-sm px-4 py-4 font-medium text-ink-500">
            <Icon name="lock" className="h-4 w-4" /> Voting for this question has closed.
          </p>
        )}
      </div>

      <AnimatePresence>
        {showResults && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mt-6 border-t hairline pt-6">
            <ResultsView question={question} results={results} showCorrect={question.state === 'revealed'} />
          </motion.div>
        )}
      </AnimatePresence>
      {!showResults && voted && isOpen && (
        <p className="mt-4 flex items-center justify-center gap-2 text-sm text-ink-400"><Icon name="monitor" className="h-4 w-4" /> Results will appear on the big screen.</p>
      )}
    </motion.section>
  );
}

function VotedBadge({ question, myVote }) {
  const labels =
    question.type === 'mcq' || question.type === 'multi'
      ? myVote.map((id) => question.options.find((o) => o.id === id)?.label || id)
      : question.type === 'rating'
        ? [`${myVote[0]} of 5 stars`]
        : myVote;
  const correct = question.state === 'revealed' && question.correctOptionIds?.length > 0
    ? myVote.every((v) => question.correctOptionIds.includes(v)) && myVote.length === question.correctOptionIds.length
    : null;
  return (
    <motion.div
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
      className={cx('relative flex items-center gap-4 overflow-hidden rounded-3xl p-5', correct === false ? 'neu-inset text-ink-900' : 'neu-inset text-ink-900')}
    >
      {correct !== false && <span className="absolute inset-y-0 left-0 w-1/3 animate-shine bg-gradient-to-r from-transparent via-sage-300/30 to-transparent" />}
      <div className={cx('relative grid h-12 w-12 shrink-0 place-items-center rounded-full', correct === false ? 'neu-sm text-ink-900' : 'neu-sage')}>
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          {correct === false ? (
            <motion.path d="M7 7l10 10M17 7 7 17" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4 }} />
          ) : (
            <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: 0.1 }} />
          )}
        </svg>
      </div>
      <div className="relative min-w-0">
        <p className="text-lg font-semibold">{correct === true ? 'Correct!' : correct === false ? 'Not quite this time' : 'Vote received'}</p>
        <p className={cx('truncate text-sm', 'text-ink-500')}>{labels.join(', ')}</p>
      </div>
    </motion.div>
  );
}

function SubmitBtn({ disabled, busy, onClick }) {
  return (
    <motion.button whileTap={{ scale: 0.97 }} className="btn btn-primary mt-6 h-13 w-full text-[15px]" disabled={disabled || busy} onClick={onClick}>
      {busy ? <Spinner /> : <>Submit answer <Icon name="arrowRight" className="h-4 w-4" /></>}
    </motion.button>
  );
}

const RATING_WORDS = ['Poor', 'Fair', 'Good', 'Great', 'Excellent'];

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
        {question.type === 'multi' && <p className="mb-3 text-sm text-ink-400">Select all that apply</p>}
        <motion.div className="space-y-2.5" role={question.type === 'mcq' ? 'radiogroup' : 'group'} initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.05 } } }}>
          {question.options.map((o, i) => {
            const on = selected.includes(o.id);
            return (
              <motion.button
                key={o.id}
                variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}
                whileTap={{ scale: 0.98 }}
                role={question.type === 'mcq' ? 'radio' : 'checkbox'}
                aria-checked={on}
                onClick={() => toggle(o.id)}
                className={cx('flex min-h-15 w-full items-center gap-3.5 rounded-2xl px-4 py-3.5 text-left text-base font-medium transition-all duration-300', on ? 'neu-inset text-ink-900' : 'neu-sm neu-press')}
              >
                <span className={cx('grid h-8 w-8 shrink-0 place-items-center rounded-xl font-data text-sm font-semibold transition-colors', on ? 'neu-sage' : 'neu-inset-sm text-ink-700')}>
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span key={on ? 'on' : 'off'} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }}>
                      {on ? <Icon name="check" className="h-4 w-4" strokeWidth={2.8} /> : letter(i)}
                    </motion.span>
                  </AnimatePresence>
                </span>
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
    return (
      <div>
        <div className="flex justify-between gap-2" role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <motion.button
              key={n}
              whileTap={{ scale: 0.85 }}
              whileHover={{ y: -3 }}
              role="radio"
              aria-checked={value === n}
              aria-label={`${n} star${n > 1 ? 's' : ''}`}
              onClick={() => setSelected([String(n)])}
              className={cx('grid h-16 flex-1 place-items-center rounded-2xl transition-shadow duration-300', n <= value ? 'neu-inset text-sage-600' : 'neu-sm text-ink-200')}
            >
              <motion.span animate={n <= value ? { scale: [1, 1.3, 1] } : { scale: 1 }} transition={{ delay: n * 0.04 }}>
                <Icon name={n <= value ? 'starFill' : 'star'} className="h-7 w-7" />
              </motion.span>
            </motion.button>
          ))}
        </div>
        <div className="mt-4 h-8 text-center">
          <AnimatePresence mode="wait">
            {value > 0 && (
              <motion.p key={value} className="serif text-2xl text-ink-900" initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -10, opacity: 0 }}>
                {RATING_WORDS[value - 1]}
              </motion.p>
            )}
          </AnimatePresence>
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
        <p className="mb-3 text-sm text-ink-400">Add up to 3 words</p>
        <div className="flex gap-2">
          <input className="input h-13" placeholder="Type a word" maxLength={25} value={text} disabled={words.length >= 3} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} aria-label="Word" />
          <button className="btn btn-secondary h-13" onClick={add} disabled={!text.trim() || words.length >= 3}><Icon name="plus" className="h-4 w-4" /> Add</button>
        </div>
        <div className="mt-3 flex min-h-9 flex-wrap gap-2">
          <AnimatePresence>
            {words.map((w, i) => (
              <motion.button
                key={w}
                layout
                initial={{ scale: 0, y: 8 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0 }}
                className={cx('flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium', i % 2 ? 'neu-sage' : 'neu-sm text-ink-900')}
                onClick={() => setWords(words.filter((x) => x !== w))}
                aria-label={`Remove ${w}`}
              >
                {w} <Icon name="x" className="h-3 w-3" />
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
      <textarea className="input min-h-36 resize-none text-base" placeholder="Type your answer" maxLength={280} value={text} onChange={(e) => setText(e.target.value)} aria-label="Your answer" />
      <div className="mt-2 flex items-center gap-3">
        <div className="neu-inset-sm h-2.5 flex-1 overflow-hidden rounded-full p-[2px]">
          <motion.div className="h-full rounded-full bg-gradient-to-r from-sage-600 to-sage-400" animate={{ width: `${(text.length / 280) * 100}%` }} />
        </div>
        <span className="font-data text-xs text-ink-400">{text.length}/280</span>
      </div>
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
      onToast({ message: res.pending ? 'Sent. It will appear once the host approves it.' : 'Question posted' });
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
        <label htmlFor="qna-text" className="label">Ask the host a question</label>
        <textarea id="qna-text" className="input min-h-24 resize-none" maxLength={280} placeholder="Type your question" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="mt-3 flex items-center justify-between">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-600">
            <input type="checkbox" className="h-4 w-4 accent-ink-900" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
            Ask anonymously
          </label>
          <span className="font-data text-xs text-ink-400">{text.length}/280</span>
        </div>
        <button className="btn btn-primary mt-4 w-full" disabled={busy || !text.trim()}>{busy ? <Spinner className="h-4 w-4" /> : <>Send question <Icon name="arrowUpRight" className="h-4 w-4" /></>}</button>
        {preModeration && <p className="mt-3 text-center text-xs text-ink-400">The host reviews questions before they appear.</p>}
      </form>

      <ul className="mt-4 space-y-2.5">
        {sorted.length === 0 && (
          <li className="flex flex-col items-center py-12 text-ink-300">
            <Icon name="message" className="h-10 w-10 animate-float" />
            <p className="mt-3 text-sm font-medium text-ink-400">No questions yet. Be the first.</p>
          </li>
        )}
        <AnimatePresence initial={false}>
          {sorted.map((item) => {
            const mine = myUpvotes.has(item.id);
            return (
              <motion.li
                key={item.id}
                layout
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: 40 }}
                transition={{ type: 'spring', stiffness: 280, damping: 26 }}
                className={cx('flex gap-3 rounded-3xl border p-4', item.pinned ? 'neu-inset border-transparent' : 'neu border-transparent', item.status === 'answered' && 'opacity-55')}
              >
                <motion.button
                  whileTap={{ scale: 0.85 }}
                  onClick={() => upvote(item.id)}
                  disabled={mine || item.status === 'answered'}
                  aria-label={mine ? 'Upvoted' : 'Upvote'}
                  aria-pressed={mine}
                  className={cx('flex h-14 w-12 shrink-0 flex-col items-center justify-center rounded-2xl font-data text-sm font-semibold transition', mine ? 'neu-sage' : item.pinned ? 'neu-sm' : 'neu-sm neu-press')}
                >
                  <motion.span animate={mine ? { y: [0, -4, 0] } : {}}><Icon name="arrowUp" className="h-3.5 w-3.5" strokeWidth={2.5} /></motion.span>
                  <AnimatedNumber value={item.upvotes} />
                </motion.button>
                <div className="min-w-0">
                  <p className="break-words font-medium">{item.text}</p>
                  <p className={cx('mt-1.5 flex items-center gap-2 text-xs', 'text-ink-400')}>
                    {item.pinned && <span className="flex items-center gap-1"><Icon name="pin" className="h-3 w-3" /> Pinned</span>}
                    {item.status === 'answered' && <span className="flex items-center gap-1"><Icon name="check" className="h-3 w-3" /> Answered</span>}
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
