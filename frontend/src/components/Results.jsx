import { lazy, Suspense, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { OPTION_COLORS, OPTION_GRADIENTS, gradientOf, cx } from '../lib/utils';
import { AnimatedNumber } from './fx';

const PieResults = lazy(() => import('./PieResults'));

const spring = { type: 'spring', stiffness: 110, damping: 18 };

/**
 * Live results for every question type.
 * size: 'sm' (phone / cards) or 'lg' (presenter). dark: light text on a dark stage.
 */
export default function ResultsView({ question, results, size = 'sm', chart = 'bar', showCorrect = false, dark = false }) {
  if (!question) return null;
  const total = results?.total || 0;

  if (question.type === 'cloud') return <WordCloud counts={results?.counts || {}} size={size} dark={dark} />;
  if (question.type === 'open') return <OpenResponses responses={results?.responses || []} size={size} dark={dark} />;

  const rows =
    question.type === 'rating'
      ? ['1', '2', '3', '4', '5'].map((r, i) => ({ id: r, label: '★'.repeat(Number(r)), count: results?.counts?.[r] || 0, idx: i }))
      : question.options.map((o, i) => ({ id: o.id, label: o.label, count: results?.counts?.[o.id] || 0, idx: i }));

  return (
    <div>
      {question.type === 'rating' && (
        <div className={cx('mb-5 flex items-center gap-4', size === 'lg' && 'mb-10 justify-center')}>
          <motion.span
            animate={{ rotate: [0, -12, 12, 0], scale: [1, 1.15, 1] }}
            transition={{ duration: 2.4, repeat: Infinity, repeatDelay: 1 }}
            className={size === 'lg' ? 'text-7xl' : 'text-4xl'}
          >
            ⭐
          </motion.span>
          <span className={cx('text-gradient font-data font-extrabold', size === 'lg' ? 'text-8xl' : 'text-5xl')}>
            {results?.average ? <AnimatedNumber value={results.average} decimals={1} /> : '–'}
          </span>
          <span className={cx('font-bold', dark ? 'text-white/60' : 'text-slate-500', size === 'lg' && 'text-2xl')}>
            avg · {total} rating{total === 1 ? '' : 's'}
          </span>
        </div>
      )}
      {chart === 'pie' && question.type !== 'rating' ? (
        <Suspense fallback={<div className="skeleton h-72 rounded-3xl" />}>
          <PieResults rows={rows.map((r) => ({ ...r, color: OPTION_COLORS[r.idx % OPTION_COLORS.length] }))} size={size} dark={dark} />
        </Suspense>
      ) : (
        <Bars rows={rows} total={total} size={size} dark={dark} correctIds={showCorrect ? question.correctOptionIds || [] : []} />
      )}
    </div>
  );
}

function Bars({ rows, total, size, correctIds, dark }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  const leader = total ? rows.reduce((a, b) => (b.count > a.count ? b : a), rows[0]) : null;
  const lg = size === 'lg';
  return (
    <motion.ul
      className={cx('flex flex-col', lg ? 'gap-6' : 'gap-3.5')}
      aria-label="Results"
      initial="hidden"
      animate="show"
      variants={{ show: { transition: { staggerChildren: 0.07 } } }}
    >
      {rows.map((r) => {
        const pct = total ? Math.round((r.count / total) * 100) : 0;
        const correct = correctIds.includes(r.id);
        const dim = correctIds.length > 0 && !correct;
        const isLeader = leader && leader.id === r.id && r.count > 0 && !correctIds.length;
        const [c1, c2] = correct ? ['#FBBF24', '#F97316'] : OPTION_GRADIENTS[r.idx % OPTION_GRADIENTS.length];
        return (
          <motion.li
            key={r.id}
            variants={{ hidden: { opacity: 0, x: -30 }, show: { opacity: 1, x: 0 } }}
            className={cx('transition-opacity duration-500', dim && 'opacity-35')}
          >
            <div className={cx('mb-2 flex items-end justify-between gap-3 font-bold', lg ? 'text-2xl xl:text-3xl' : 'text-sm', dark ? 'text-white' : 'text-ink')}>
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate">{r.label}</span>
                {isLeader && (
                  <motion.span initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} className="animate-wiggle">👑</motion.span>
                )}
                {correct && (
                  <motion.span
                    initial={{ scale: 0, rotate: -20 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 12 }}
                    className="chip bg-gradient-to-r from-amber-400 to-orange-500 text-white shadow-lg shadow-amber-500/40"
                  >
                    ✓ correct
                  </motion.span>
                )}
              </span>
              <span className={cx('shrink-0 font-data', dark ? 'text-white/80' : 'text-slate-600')}>
                <AnimatedNumber value={pct} />%
                <span className={cx('ml-2 text-[0.7em]', dark ? 'text-white/40' : 'text-slate-400')}>
                  (<AnimatedNumber value={r.count} />)
                </span>
              </span>
            </div>
            <div className={cx('relative overflow-hidden rounded-full', lg ? 'h-12 xl:h-16' : 'h-4', dark ? 'bg-white/10' : 'bg-violet-100/70')}>
              <motion.div
                className="relative h-full overflow-hidden rounded-full"
                style={{ backgroundImage: `linear-gradient(90deg, ${c1}, ${c2})`, boxShadow: `0 0 ${lg ? 30 : 14}px ${c1}88` }}
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(r.count ? 3 : 0, (r.count / max) * 100)}%` }}
                transition={spring}
              >
                <span className="absolute inset-y-0 left-0 w-1/3 animate-shine bg-gradient-to-r from-transparent via-white/50 to-transparent" />
              </motion.div>
            </div>
          </motion.li>
        );
      })}
    </motion.ul>
  );
}

export function WordCloud({ counts, size = 'sm', dark = false }) {
  const words = useMemo(() => {
    const list = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 60);
    const max = Math.max(1, ...list.map(([, n]) => n));
    const shuffled = [];
    list.forEach((w, i) => (i % 2 ? shuffled.push(w) : shuffled.unshift(w)));
    return shuffled.map(([word, n], i) => ({
      word,
      n,
      weight: n / max,
      grad: gradientOf(i),
      rot: (i % 5 === 0 ? -1 : 1) * (i % 3) * 3,
      delay: (i % 7) * 0.3,
    }));
  }, [counts]);

  if (!words.length) {
    return (
      <div className={cx('flex flex-col items-center py-12 text-center', dark ? 'text-white/50' : 'text-slate-400')}>
        <span className="animate-float text-5xl">☁️</span>
        <p className="mt-3 font-semibold">Waiting for the first words…</p>
      </div>
    );
  }
  const base = size === 'lg' ? [1.5, 6] : [0.95, 2.6];
  return (
    <div className={cx('flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-center', size === 'lg' ? 'min-h-[50vh]' : 'min-h-40')}>
      <AnimatePresence>
        {words.map((w) => (
          <motion.span
            key={w.word}
            layout
            initial={{ opacity: 0, scale: 0.2, rotate: -30 }}
            animate={{ opacity: 1, scale: 1, rotate: w.rot, y: [0, -6, 0] }}
            transition={{ ...spring, y: { duration: 3 + w.delay, repeat: Infinity, ease: 'easeInOut', delay: w.delay } }}
            whileHover={{ scale: 1.15 }}
            className="bg-clip-text font-extrabold leading-tight text-transparent"
            style={{ fontSize: `${base[0] + (base[1] - base[0]) * w.weight}rem`, backgroundImage: w.grad, filter: w.weight > 0.7 ? 'drop-shadow(0 6px 18px rgba(236,72,153,.35))' : undefined }}
            title={`${w.n} vote${w.n === 1 ? '' : 's'}`}
          >
            {w.word}
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  );
}

function OpenResponses({ responses, size, dark }) {
  if (!responses.length) {
    return (
      <div className={cx('flex flex-col items-center py-12', dark ? 'text-white/50' : 'text-slate-400')}>
        <span className="animate-float text-5xl">💬</span>
        <p className="mt-3 font-semibold">No responses yet…</p>
      </div>
    );
  }
  return (
    <div className={cx('grid gap-4', size === 'lg' ? 'grid-cols-2 xl:grid-cols-3' : 'grid-cols-1')}>
      <AnimatePresence initial={false}>
        {responses.slice(0, size === 'lg' ? 18 : 30).map((r, i) => (
          <motion.div
            key={`${responses.length - i}-${r}`}
            layout
            initial={{ opacity: 0, y: -30, scale: 0.8, rotate: -4 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotate: ((responses.length - i) % 3) - 1 }}
            whileHover={{ rotate: 0, scale: 1.03 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
            className={cx('relative overflow-hidden rounded-2xl p-5 font-semibold text-white shadow-xl', size === 'lg' && 'text-xl')}
            style={{ backgroundImage: gradientOf(responses.length - i) }}
          >
            <span className="absolute -right-2 -top-4 text-7xl opacity-15">”</span>
            <span className="relative break-words">{r}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
