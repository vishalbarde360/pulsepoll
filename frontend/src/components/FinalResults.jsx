// Shown on a participant's phone after the host ends the session:
// score, rank, their answers, the correct answers and the full results.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api, errorMessage } from '../lib/api';
import { getDeviceToken, cx, letter, QUESTION_TYPES } from '../lib/utils';
import { FullPageSpinner, Logo } from './ui';
import Icon from './Icon';
import ResultsView from './Results';
import { Backdrop, AnimatedNumber, Reveal, useConfetti, fadeUp, stagger } from './fx';

function answerLabel(question, choice) {
  if (!choice) return null;
  if (question.type === 'mcq' || question.type === 'multi') {
    return choice.map((id) => {
      const i = question.options.findIndex((o) => o.id === id);
      return i >= 0 ? `${letter(i)}. ${question.options[i].label}` : id;
    }).join(', ');
  }
  if (question.type === 'rating') return `${choice[0]} of 5 stars`;
  return choice.join(', ');
}

function ScoreRing({ correct, total }) {
  const pct = total ? correct / total : 0;
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className="neu relative grid h-40 w-40 shrink-0 place-items-center rounded-full">
      <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r={r} fill="none" stroke="currentColor" strokeOpacity=".08" strokeWidth="9" />
        <motion.circle
          cx="60" cy="60" r={r} fill="none" stroke="#205C3C" strokeWidth="9" strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ duration: 1.4, delay: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
        />
      </svg>
      <div className="text-center">
        <p className="font-data text-4xl font-semibold leading-none"><AnimatedNumber value={correct} /><span className="text-xl text-ink-400">/{total}</span></p>
        <p className="mt-1 text-xs font-medium text-ink-500">correct</p>
      </div>
    </div>
  );
}

export default function FinalResults({ sessionId }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [confetti, fireConfetti] = useConfetti();

  useEffect(() => {
    api
      .get(`/sessions/${sessionId}/my-results`, { headers: { 'X-Device-Token': getDeviceToken() } })
      .then(({ data }) => {
        setData(data);
        const { correct, graded } = data.score;
        if (graded && correct / graded >= 0.5) setTimeout(() => fireConfetti({ count: 120, y: 30 }), 900);
      })
      .catch((err) => setError({ code: err?.response?.data?.error?.code, message: errorMessage(err, 'Could not load the results') }));
  }, [sessionId, fireConfetti]);

  if (error) {
    const quiet = error.code === 'RESULTS_PRIVATE' || error.code === 'NOT_A_PARTICIPANT';
    return (
      <div className="relative grid min-h-screen place-items-center p-6 text-center">
        <Backdrop />
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card max-w-sm p-10">
          <div className="neu-sage mx-auto grid h-16 w-16 place-items-center rounded-2xl"><Icon name="check" className="h-7 w-7" /></div>
          <h1 className="mt-6 text-2xl font-semibold">This session has ended</h1>
          <p className="mt-1.5 text-ink-500">{quiet ? 'Thanks for taking part.' : error.message}</p>
          <Link to="/join" className="btn btn-primary mt-8">Join another session</Link>
        </motion.div>
      </div>
    );
  }
  if (!data) return <FullPageSpinner label="Preparing your results" />;

  const { score, items, session, me } = data;
  const pct = score.graded ? Math.round((score.correct / score.graded) * 100) : null;
  const headline = pct === null ? 'Thanks for taking part' : pct === 100 ? 'Perfect score!' : pct >= 70 ? 'Great job!' : pct >= 40 ? 'Nice effort!' : 'Keep practising!';

  return (
    <div className="relative mx-auto min-h-screen max-w-2xl px-4 pb-16">
      <Backdrop />
      {confetti}
      <header className="flex items-center justify-between py-5">
        <Logo to="/join" />
        <span className="chip neu-inset-sm text-sage-700"><Icon name="check" className="h-3 w-3" strokeWidth={3} /> Session ended</span>
      </header>

      {/* Score card */}
      <motion.section
        initial={{ opacity: 0, y: 30, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
        className="neu-lg rounded-[2rem] p-7 sm:p-9"
      >
        <p className="eyebrow">Final results · {session.title}</p>
        <div className="mt-6 flex flex-col items-center gap-7 sm:flex-row sm:items-center">
          {score.graded > 0 ? (
            <ScoreRing correct={score.correct} total={score.graded} />
          ) : (
            <div className="neu-sage grid h-40 w-40 shrink-0 place-items-center rounded-full"><Icon name="trophy" className="h-14 w-14" /></div>
          )}
          <div className="text-center sm:text-left">
            <h1 className="text-4xl font-semibold leading-tight">{headline.split(' ')[0]} <span className="serif text-sage-600">{headline.split(' ').slice(1).join(' ')}</span></h1>
            <p className="mt-2 text-ink-500">Well played, {me.nickname}.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2 sm:justify-start">
              {pct !== null && <span className="neu-inset-sm rounded-full px-3.5 py-1.5 font-data text-sm font-semibold"><AnimatedNumber value={pct} />% correct</span>}
              {score.rank && <span className="neu-sage rounded-full px-3.5 py-1.5 font-data text-sm font-semibold">Rank #{score.rank} of {score.participants}</span>}
              <span className="neu-inset-sm rounded-full px-3.5 py-1.5 text-sm font-medium text-ink-600">{score.answered}/{score.questions} answered</span>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Per-question breakdown */}
      <motion.h2 variants={fadeUp} initial="hidden" animate="show" className="mt-12 text-2xl font-semibold">
        Question by <span className="serif text-sage-600">question</span>
      </motion.h2>
      <motion.div className="mt-5 space-y-5" variants={stagger(0.06, 0.2)} initial="hidden" animate="show">
        {items.map((it, i) => {
          const status = it.correct === true ? 'correct' : it.correct === false ? (it.myAnswer ? 'wrong' : 'missed') : it.myAnswer ? 'answered' : 'skipped';
          const badge = {
            correct: { text: 'Correct', icon: 'check', cls: 'neu-sage' },
            wrong: { text: 'Incorrect', icon: 'x', cls: 'neu-inset-sm text-ink-700' },
            missed: { text: 'Not answered', icon: 'x', cls: 'neu-inset-sm text-ink-500' },
            answered: { text: 'Answered', icon: 'check', cls: 'neu-inset-sm text-sage-700' },
            skipped: { text: 'Skipped', icon: 'arrowRight', cls: 'neu-inset-sm text-ink-400' },
          }[status];
          const correctLabel = it.question.correctOptionIds?.length ? answerLabel(it.question, it.question.correctOptionIds) : null;
          return (
            <Reveal key={it.question.id}>
              <article className="card p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm text-ink-400">
                    <span className="font-data font-semibold text-ink-900">{String(i + 1).padStart(2, '0')}</span>
                    <span className="flex items-center gap-1.5"><Icon name={QUESTION_TYPES[it.question.type].icon} className="h-4 w-4" /> {QUESTION_TYPES[it.question.type].label}</span>
                  </div>
                  <motion.span initial={{ scale: 0 }} whileInView={{ scale: 1 }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 400, damping: 16 }} className={cx('chip shrink-0', badge.cls)}>
                    <Icon name={badge.icon} className="h-3 w-3" strokeWidth={3} /> {badge.text}
                  </motion.span>
                </div>
                <h3 className="mt-3 text-xl font-semibold leading-snug">{it.question.text}</h3>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div className="neu-inset rounded-2xl p-4">
                    <p className="text-xs font-medium text-ink-400">Your answer</p>
                    <p className={cx('mt-1 font-semibold', !it.myAnswer && 'text-ink-400')}>{answerLabel(it.question, it.myAnswer) || 'No answer'}</p>
                  </div>
                  {correctLabel && (
                    <div className="neu-sage rounded-2xl p-4">
                      <p className="text-xs font-medium text-cream-50/70">Correct answer</p>
                      <p className="mt-1 font-semibold">{correctLabel}</p>
                    </div>
                  )}
                </div>

                <div className="mt-6">
                  <p className="mb-3 text-xs font-medium text-ink-400">Everyone · {it.results.total} response{it.results.total === 1 ? '' : 's'}</p>
                  <ResultsView question={it.question} results={it.results} showCorrect={!!correctLabel} />
                </div>
              </article>
            </Reveal>
          );
        })}
      </motion.div>

      <div className="mt-12 text-center">
        <Link to="/join" className="btn btn-primary h-12 px-7">Join another session <Icon name="arrowRight" className="h-4 w-4" /></Link>
      </div>
    </div>
  );
}
