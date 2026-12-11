import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { createParticipantSocket, emitAck } from '../lib/socket';
import { getDeviceToken, storage, cx, OPTION_COLORS } from '../lib/utils';
import { FullPageSpinner, Logo, Spinner, Toast } from '../components/ui';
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
      if (!prev || prev.id !== q.id) setMyVote(null); // a new question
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

  if (fatal) {
    const f = FATAL[fatal];
    return (
      <div className="grid min-h-screen place-items-center p-6 text-center">
        <div>
          <div className="text-6xl">{f.icon}</div>
          <h1 className="mt-4 text-2xl font-extrabold">{f.title}</h1>
          <p className="mt-1 text-slate-500">{f.text}</p>
          <Link to="/join" className="btn btn-primary mt-6">Join another session</Link>
        </div>
      </div>
    );
  }
  if (!snap) return <FullPageSpinner label={connected ? 'Joining…' : 'Connecting…'} />;

  const qnaEnabled = snap.session.settings?.qnaEnabled;

  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col px-4 pb-8">
      <header className="flex items-center justify-between py-4">
        <Logo className="scale-90" to="/join" />
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span className="text-slate-500">👥 {participants}</span>
          <span className={cx('chip', connected ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700')} role="status">
            <span className={cx('h-1.5 w-1.5 rounded-full', connected ? 'bg-emerald-500' : 'animate-pulse bg-amber-500')} />
            {connected ? 'Live' : 'Reconnecting'}
          </span>
        </div>
      </header>

      <div className="mb-4 flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm">
        <div className="grid h-10 w-10 place-items-center rounded-full bg-primary text-lg font-extrabold text-white" aria-hidden="true">
          {snap.me.nickname[0]?.toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{snap.session.title}</p>
          <p className="truncate text-xs text-slate-500">You are <b>{snap.me.nickname}</b></p>
        </div>
      </div>

      {qnaEnabled && (
        <div className="mb-4 flex rounded-xl bg-slate-200/60 p-1 font-semibold" role="tablist">
          {[['poll', 'Poll'], ['qna', `Q&A${qna.length ? ` · ${qna.length}` : ''}`]].map(([k, label]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cx('min-h-11 flex-1 rounded-lg transition', tab === k ? 'bg-white shadow-sm' : 'text-slate-500')}>
              {label}
            </button>
          ))}
        </div>
      )}

      {tab === 'poll' || !qnaEnabled ? (
        <PollPanel
          socket={socketRef.current}
          question={question}
          results={results}
          myVote={myVote}
          onVoted={(choice) => setMyVote(choice)}
          onError={(m) => setToast({ message: m, tone: 'error' })}
        />
      ) : (
        <QnaPanel
          socket={socketRef.current}
          items={qna}
          myUpvotes={myUpvotes}
          setMyUpvotes={setMyUpvotes}
          preModeration={snap.session.settings?.qnaPreModeration}
          onToast={setToast}
        />
      )}
      <Toast message={toast?.message} tone={toast?.tone} onDone={() => setToast(null)} />
    </div>
  );
}

/* ---------------- Poll ---------------- */

function PollPanel({ socket, question, results, myVote, onVoted, onError }) {
  if (!question || question.state === 'idle') {
    return (
      <div className="flex flex-1 flex-col items-center justify-center py-20 text-center">
        <motion.div animate={{ scale: [1, 1.08, 1] }} transition={{ repeat: Infinity, duration: 2 }} className="grid h-20 w-20 place-items-center rounded-full bg-primary-soft text-4xl">
          ⏳
        </motion.div>
        <h2 className="mt-5 text-xl font-extrabold">You’re in!</h2>
        <p className="mt-1 text-slate-500">Waiting for the host to start the next question…</p>
      </div>
    );
  }

  const voted = !!myVote;
  const isOpen = question.state === 'open';
  const showResults = !!results && (question.state === 'revealed' || voted || !isOpen);

  return (
    <motion.section key={question.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card p-5">
      <div className="mb-3 flex items-center justify-between">
        <span className={cx('chip', isOpen ? 'bg-emerald-100 text-emerald-700' : question.state === 'revealed' ? 'bg-sky-100 text-sky-700' : 'bg-amber-100 text-amber-700')}>
          {isOpen ? 'Voting open' : question.state === 'revealed' ? 'Results' : 'Voting closed'}
        </span>
        {isOpen && <Countdown closesAt={question.closesAt} total={question.timerSec} />}
      </div>
      <h2 className="text-2xl font-extrabold leading-snug">{question.text}</h2>

      <div className="mt-5">
        {voted ? (
          <VotedBadge question={question} myVote={myVote} />
        ) : isOpen ? (
          <VoteForm socket={socket} question={question} onVoted={onVoted} onError={onError} />
        ) : (
          <p className="rounded-xl bg-slate-100 px-4 py-3 text-center font-semibold text-slate-500">Voting for this question has closed.</p>
        )}
      </div>

      {showResults && (
        <div className="mt-6 border-t border-slate-100 pt-5">
          <ResultsView question={question} results={results} showCorrect={question.state === 'revealed'} />
        </div>
      )}
      {!showResults && voted && isOpen && <p className="mt-4 text-center text-sm text-slate-500">Results will appear on the big screen.</p>}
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
    <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex items-center gap-3 rounded-2xl bg-primary-soft p-4">
      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 12 }} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary text-xl font-bold text-white">
        ✓
      </motion.div>
      <div className="min-w-0">
        <p className="font-bold text-primary-dark">
          {correct === true ? '🎉 Correct!' : correct === false ? 'Answer received' : 'Vote received!'}
        </p>
        <p className="truncate text-sm text-slate-600">{labels.join(', ')}</p>
      </div>
    </motion.div>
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

  const SubmitBtn = ({ disabled, onClick, label = 'Submit' }) => (
    <button className="btn btn-primary mt-4 h-14 w-full text-lg" disabled={disabled || busy} onClick={onClick}>
      {busy ? <Spinner /> : label}
    </button>
  );

  if (question.type === 'mcq' || question.type === 'multi') {
    return (
      <div>
        {question.type === 'multi' && <p className="mb-2 text-sm text-slate-500">Select all that apply</p>}
        <div className="space-y-2.5" role={question.type === 'mcq' ? 'radiogroup' : 'group'}>
          {question.options.map((o, i) => {
            const on = selected.includes(o.id);
            return (
              <motion.button
                key={o.id}
                whileTap={{ scale: 0.97 }}
                role={question.type === 'mcq' ? 'radio' : 'checkbox'}
                aria-checked={on}
                onClick={() => toggle(o.id)}
                className={cx('flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-lg font-semibold transition', on ? 'border-primary bg-primary-soft/50' : 'border-slate-200 bg-white')}
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-sm font-bold text-white" style={{ backgroundColor: OPTION_COLORS[i % OPTION_COLORS.length] }}>
                  {on ? '✓' : String.fromCharCode(65 + i)}
                </span>
                {o.label}
              </motion.button>
            );
          })}
        </div>
        <SubmitBtn disabled={!selected.length} onClick={() => submit(selected)} />
      </div>
    );
  }

  if (question.type === 'rating') {
    const value = Number(selected[0] || 0);
    return (
      <div>
        <div className="flex justify-between gap-1" role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <motion.button
              key={n}
              whileTap={{ scale: 0.85 }}
              role="radio"
              aria-checked={value === n}
              aria-label={`${n} star${n > 1 ? 's' : ''}`}
              onClick={() => setSelected([String(n)])}
              className={cx('grid h-14 flex-1 place-items-center text-4xl transition', n <= value ? 'text-accent' : 'text-slate-300')}
            >
              ★
            </motion.button>
          ))}
        </div>
        <SubmitBtn disabled={!value} onClick={() => submit(String(value))} />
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
        <p className="mb-2 text-sm text-slate-500">Add up to 3 words</p>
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
        <div className="mt-3 flex flex-wrap gap-2">
          {words.map((w) => (
            <button key={w} className="chip bg-primary-soft text-sm normal-case text-primary-dark" onClick={() => setWords(words.filter((x) => x !== w))} aria-label={`Remove ${w}`}>
              {w} ✕
            </button>
          ))}
        </div>
        <SubmitBtn
          disabled={!words.length && !text.trim()}
          onClick={() => submit(words.length ? [...words, ...(text.trim() && words.length < 3 ? [text.trim()] : [])] : [text.trim()])}
        />
      </div>
    );
  }

  // open text
  return (
    <div>
      <textarea
        className="input min-h-32 resize-none text-lg"
        placeholder="Type your answer…"
        maxLength={280}
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="Your answer"
      />
      <p className="mt-1 text-right text-xs text-slate-400">{text.length}/280</p>
      <SubmitBtn disabled={!text.trim()} onClick={() => submit(text.trim())} />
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
      <form onSubmit={submit} className="card p-4">
        <label htmlFor="qna-text" className="label">Ask the host a question</label>
        <textarea id="qna-text" className="input min-h-24 resize-none" maxLength={280} placeholder="Type your question…" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="mt-2 flex items-center justify-between">
          <label className="flex items-center gap-2 text-sm font-medium text-slate-600">
            <input type="checkbox" className="h-4 w-4 accent-primary" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
            Ask anonymously
          </label>
          <span className="text-xs text-slate-400">{text.length}/280</span>
        </div>
        <button className="btn btn-primary mt-3 w-full" disabled={busy || !text.trim()}>{busy ? <Spinner className="h-4 w-4" /> : 'Send question'}</button>
        {preModeration && <p className="mt-2 text-center text-xs text-slate-400">The host reviews questions before they appear.</p>}
      </form>

      <ul className="mt-4 space-y-2.5">
        {sorted.length === 0 && <li className="py-8 text-center text-sm text-slate-400">No questions yet. Be the first!</li>}
        <AnimatePresence initial={false}>
          {sorted.map((item) => {
            const mine = myUpvotes.has(item.id);
            return (
              <motion.li key={item.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={cx('card flex gap-3 p-4', item.pinned && 'border-accent bg-amber-50', item.status === 'answered' && 'opacity-60')}>
                <button
                  onClick={() => upvote(item.id)}
                  disabled={mine || item.status === 'answered'}
                  aria-label={mine ? 'Upvoted' : 'Upvote'}
                  aria-pressed={mine}
                  className={cx('flex min-h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border-2 font-data font-extrabold transition', mine ? 'border-primary bg-primary text-white' : 'border-slate-200 text-slate-600')}
                >
                  <span className="text-xs">▲</span>
                  {item.upvotes}
                </button>
                <div className="min-w-0">
                  <p className="break-words font-semibold">{item.text}</p>
                  <p className="mt-1 text-xs text-slate-500">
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
