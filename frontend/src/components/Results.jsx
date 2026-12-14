import { lazy, Suspense, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { OPTION_COLORS, OPTION_COLORS_DARK, cx, letter } from '../lib/utils';
import { AnimatedNumber } from './fx';
import Icon from './Icon';

const PieResults = lazy(() => import('./PieResults'));
const spring = { type: 'spring', stiffness: 110, damping: 20 };

/**
 * Live results for every question type, in ink and sage only.
 * size: 'sm' (phone / cards) or 'lg' (presenter). dark: for the dark stage.
 */
export default function ResultsView({ question, results, size = 'sm', chart = 'bar', showCorrect = false, dark = false }) {
  if (!question) return null;
  const total = results?.total || 0;

  if (question.type === 'cloud') return <WordCloud counts={results?.counts || {}} size={size} dark={dark} />;
  if (question.type === 'open') return <OpenResponses responses={results?.responses || []} size={size} dark={dark} />;

  const rows =
    question.type === 'rating'
      ? ['5', '4', '3', '2', '1'].map((r, i) => ({ id: r, label: `${r} star${r === '1' ? '' : 's'}`, tag: r, count: results?.counts?.[r] || 0, idx: i }))
      : question.options.map((o, i) => ({ id: o.id, label: o.label, tag: letter(i), count: results?.counts?.[o.id] || 0, idx: i }));

  return (
    <div>
      {question.type === 'rating' && <RatingHeadline average={results?.average} total={total} size={size} dark={dark} />}
      {chart === 'pie' && question.type !== 'rating' ? (
        <Suspense fallback={<div className="skeleton h-72 rounded-3xl" />}>
          <PieResults rows={rows.map((r) => ({ ...r, color: (dark ? OPTION_COLORS_DARK : OPTION_COLORS)[r.idx % 8] }))} size={size} dark={dark} />
        </Suspense>
      ) : (
        <Bars rows={rows} total={total} size={size} dark={dark} correctIds={showCorrect ? question.correctOptionIds || [] : []} />
      )}
    </div>
  );
}

function RatingHeadline({ average, total, size, dark }) {
  const lg = size === 'lg';
  const avg = average || 0;
  return (
    <div className={cx('mb-6 flex items-end gap-5', lg && 'mb-12')}>
      <span className={cx('font-data font-semibold leading-none tracking-tight', lg ? 'text-[7rem]' : 'text-6xl', dark ? 'text-cream-50' : 'text-ink-900')}>
        {avg ? <AnimatedNumber value={avg} decimals={1} /> : '–'}
      </span>
      <div className="pb-2">
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <motion.span key={n} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: n * 0.06, type: 'spring' }}>
              <Icon name={n <= Math.round(avg) ? 'starFill' : 'star'} className={cx(lg ? 'h-8 w-8' : 'h-5 w-5', n <= Math.round(avg) ? 'text-sage-500' : dark ? 'text-cream-50/25' : 'text-ink-200')} />
            </motion.span>
          ))}
        </div>
        <p className={cx('mt-1.5 font-medium', lg ? 'text-xl' : 'text-sm', dark ? 'text-cream-50/50' : 'text-ink-400')}>
          average · {total} rating{total === 1 ? '' : 's'}
        </p>
      </div>
    </div>
  );
}

function Bars({ rows, total, size, correctIds, dark }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  const leaderCount = Math.max(...rows.map((r) => r.count));
  const lg = size === 'lg';
  const revealing = correctIds.length > 0;
  return (
    <motion.ul className={cx('flex flex-col', lg ? 'gap-6' : 'gap-4')} aria-label="Results" initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.06 } } }}>
      {rows.map((r) => {
        const pct = total ? Math.round((r.count / total) * 100) : 0;
        const correct = correctIds.includes(r.id);
        const leader = !revealing && r.count > 0 && r.count === leaderCount;
        const strong = revealing ? correct : leader;
        const fill = dark ? (strong ? 'bg-sage-400' : 'bg-cream-50/25') : strong ? 'bg-ink-900' : 'bg-sage-300';
        return (
          <motion.li key={r.id} variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }} className={cx('transition-opacity duration-500', revealing && !correct && 'opacity-40')}>
            <div className={cx('mb-2 flex items-center justify-between gap-4', lg ? 'text-2xl xl:text-3xl' : 'text-sm')}>
              <span className="flex min-w-0 items-center gap-3">
                <span
                  className={cx(
                    'grid shrink-0 place-items-center rounded-lg font-data font-semibold',
                    lg ? 'h-11 w-11 text-lg' : 'h-6 w-6 text-[11px]',
                    strong ? (dark ? 'bg-sage-400 text-ink-950' : 'bg-ink-900 text-cream-50') : dark ? 'bg-cream-50/10 text-cream-50' : 'bg-ink-900/[0.06] text-ink-700'
                  )}
                >
                  {r.tag}
                </span>
                <span className={cx('truncate font-medium', dark ? 'text-cream-50' : 'text-ink-900')}>{r.label}</span>
                {correct && (
                  <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 14 }} className={cx('chip', dark ? 'bg-sage-400 text-ink-950' : 'bg-sage-400 text-ink-950')}>
                    <Icon name="check" className="h-3 w-3" strokeWidth={3} /> correct
                  </motion.span>
                )}
                {leader && (
                  <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }}>
                    <Icon name="crown" className={cx(lg ? 'h-7 w-7' : 'h-4 w-4', dark ? 'text-sage-400' : 'text-sage-600')} />
                  </motion.span>
                )}
              </span>
              <span className={cx('shrink-0 font-data font-semibold', dark ? 'text-cream-50' : 'text-ink-900')}>
                <AnimatedNumber value={pct} />%
                <span className={cx('ml-2 text-[0.7em] font-medium', dark ? 'text-cream-50/40' : 'text-ink-400')}>
                  <AnimatedNumber value={r.count} />
                </span>
              </span>
            </div>
            <div className={cx('relative overflow-hidden rounded-full', lg ? 'h-4 xl:h-5' : 'h-2', dark ? 'bg-cream-50/[0.07]' : 'bg-ink-900/[0.06]')}>
              <motion.div
                className={cx('relative h-full overflow-hidden rounded-full', fill)}
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(r.count ? 2 : 0, (r.count / max) * 100)}%` }}
                transition={spring}
              >
                {strong && <span className="absolute inset-y-0 left-0 w-1/3 animate-shine bg-gradient-to-r from-transparent via-white/40 to-transparent" />}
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
    return shuffled.map(([word, n], i) => ({ word, n, weight: n / max, delay: (i % 7) * 0.35 }));
  }, [counts]);

  if (!words.length) {
    return (
      <div className={cx('flex flex-col items-center py-14 text-center', dark ? 'text-cream-50/40' : 'text-ink-300')}>
        <Icon name="cloud" className="h-12 w-12 animate-float" />
        <p className="mt-3 text-sm font-medium">Waiting for the first words</p>
      </div>
    );
  }
  const base = size === 'lg' ? [1.4, 6] : [0.95, 2.6];
  const colorFor = (w) => {
    if (dark) return w > 0.66 ? 'text-sage-300' : w > 0.33 ? 'text-cream-50' : 'text-cream-50/45';
    return w > 0.66 ? 'text-ink-900' : w > 0.33 ? 'text-sage-600' : 'text-ink-300';
  };
  return (
    <div className={cx('flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-center', size === 'lg' ? 'min-h-[50vh]' : 'min-h-40')}>
      <AnimatePresence>
        {words.map((w) => (
          <motion.span
            key={w.word}
            layout
            initial={{ opacity: 0, scale: 0.3, filter: 'blur(8px)' }}
            animate={{ opacity: 1, scale: 1, filter: 'blur(0px)', y: [0, -5, 0] }}
            transition={{ ...spring, y: { duration: 3.4 + w.delay, repeat: Infinity, ease: 'easeInOut', delay: w.delay } }}
            className={cx('font-semibold leading-tight tracking-tight', w.weight > 0.66 && 'serif', colorFor(w.weight))}
            style={{ fontSize: `${base[0] + (base[1] - base[0]) * w.weight}rem` }}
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
      <div className={cx('flex flex-col items-center py-14', dark ? 'text-cream-50/40' : 'text-ink-300')}>
        <Icon name="message" className="h-12 w-12 animate-float" />
        <p className="mt-3 text-sm font-medium">No responses yet</p>
      </div>
    );
  }
  return (
    <div className={cx('grid gap-3', size === 'lg' ? 'grid-cols-2 xl:grid-cols-3' : 'grid-cols-1')}>
      <AnimatePresence initial={false}>
        {responses.slice(0, size === 'lg' ? 18 : 30).map((r, i) => {
          const n = responses.length - i;
          const style = dark
            ? n % 3 === 0 ? 'bg-sage-400 text-ink-950' : 'bg-cream-50/[0.06] text-cream-50 border border-cream-50/10'
            : n % 3 === 0 ? 'bg-ink-900 text-cream-50' : n % 3 === 1 ? 'bg-sage-100 text-ink-900' : 'bg-cream-50 text-ink-900 border hairline';
          return (
            <motion.div
              key={`${n}-${r}`}
              layout
              initial={{ opacity: 0, y: -20, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 22 }}
              className={cx('relative overflow-hidden rounded-2xl p-5', style, size === 'lg' && 'text-xl')}
            >
              <Icon name="quote" className="absolute right-3 top-3 h-6 w-6 opacity-20" />
              <span className="relative break-words font-medium">{r}</span>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
