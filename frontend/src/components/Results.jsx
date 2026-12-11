import { lazy, Suspense, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { OPTION_COLORS, cx } from '../lib/utils';

const PieResults = lazy(() => import('./PieResults'));

const spring = { type: 'spring', stiffness: 140, damping: 20 };

/**
 * Renders live results for any question type.
 * size: 'sm' (phone / cards) or 'lg' (presenter screen).
 */
export default function ResultsView({ question, results, size = 'sm', chart = 'bar', showCorrect = false }) {
  if (!question) return null;
  const total = results?.total || 0;

  if (question.type === 'cloud') return <WordCloud counts={results?.counts || {}} size={size} />;
  if (question.type === 'open') return <OpenResponses responses={results?.responses || []} size={size} />;

  const rows =
    question.type === 'rating'
      ? ['1', '2', '3', '4', '5'].map((r, i) => ({ id: r, label: `${'★'.repeat(Number(r))}`, count: results?.counts?.[r] || 0, color: OPTION_COLORS[i] }))
      : question.options.map((o, i) => ({ id: o.id, label: o.label, count: results?.counts?.[o.id] || 0, color: OPTION_COLORS[i % OPTION_COLORS.length] }));

  return (
    <div>
      {question.type === 'rating' && (
        <div className={cx('mb-4 flex items-baseline gap-2', size === 'lg' && 'mb-8 justify-center')}>
          <span className={cx('font-data font-extrabold text-accent', size === 'lg' ? 'text-7xl' : 'text-4xl')}>
            {results?.average ? results.average.toFixed(1) : '–'}
          </span>
          <span className="font-semibold text-slate-500">average of {total} rating{total === 1 ? '' : 's'}</span>
        </div>
      )}
      {chart === 'pie' && question.type !== 'rating' ? (
        <Suspense fallback={<div className="skeleton h-72 rounded-2xl" />}>
          <PieResults rows={rows} size={size} />
        </Suspense>
      ) : (
        <Bars rows={rows} total={total} size={size} correctIds={showCorrect ? question.correctOptionIds || [] : []} />
      )}
    </div>
  );
}

function Bars({ rows, total, size, correctIds }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  const lg = size === 'lg';
  return (
    <ul className={cx('flex flex-col', lg ? 'gap-5' : 'gap-3')} aria-label="Results">
      {rows.map((r) => {
        const pct = total ? Math.round((r.count / total) * 100) : 0;
        const correct = correctIds.includes(r.id);
        const dim = correctIds.length > 0 && !correct;
        return (
          <li key={r.id} className={cx('transition-opacity', dim && 'opacity-45')}>
            <div className={cx('mb-1.5 flex items-end justify-between gap-3 font-semibold', lg ? 'text-2xl xl:text-3xl' : 'text-sm')}>
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate">{r.label}</span>
                {correct && (
                  <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="chip bg-accent text-white">
                    ✓ correct
                  </motion.span>
                )}
              </span>
              <span className="shrink-0 font-data tabular-nums text-slate-600">
                {r.count} <span className="text-slate-400">· {pct}%</span>
              </span>
            </div>
            <div className={cx('overflow-hidden rounded-full bg-slate-100', lg ? 'h-10 xl:h-14' : 'h-3.5')}>
              <motion.div
                className="h-full rounded-full"
                style={{ backgroundColor: correct ? '#F59E0B' : r.color }}
                initial={{ width: 0 }}
                animate={{ width: `${(r.count / max) * 100}%` }}
                transition={spring}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function WordCloud({ counts, size = 'sm' }) {
  const words = useMemo(() => {
    const list = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 60);
    const max = Math.max(1, ...list.map(([, n]) => n));
    // Interleave big and small words so the cloud looks balanced.
    const shuffled = [];
    list.forEach((w, i) => (i % 2 ? shuffled.push(w) : shuffled.unshift(w)));
    return shuffled.map(([word, n], i) => ({ word, n, weight: n / max, color: OPTION_COLORS[i % OPTION_COLORS.length] }));
  }, [counts]);

  if (!words.length) {
    return <p className="py-10 text-center text-slate-400">Waiting for the first words…</p>;
  }
  const base = size === 'lg' ? [1.4, 5.5] : [0.9, 2.4]; // rem
  return (
    <div className={cx('flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center', size === 'lg' ? 'min-h-[50vh]' : 'min-h-40')}>
      <AnimatePresence>
        {words.map((w) => (
          <motion.span
            key={w.word}
            layout
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={spring}
            className="font-extrabold leading-tight"
            style={{ fontSize: `${base[0] + (base[1] - base[0]) * w.weight}rem`, color: w.color }}
            title={`${w.n} vote${w.n === 1 ? '' : 's'}`}
          >
            {w.word}
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  );
}

function OpenResponses({ responses, size }) {
  if (!responses.length) return <p className="py-10 text-center text-slate-400">No responses yet…</p>;
  return (
    <div className={cx('grid gap-3', size === 'lg' ? 'grid-cols-2 xl:grid-cols-3' : 'grid-cols-1')}>
      <AnimatePresence initial={false}>
        {responses.slice(0, size === 'lg' ? 18 : 30).map((r, i) => (
          <motion.div
            key={`${responses.length - i}-${r}`}
            layout
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            className={cx('card break-words p-4 font-medium', size === 'lg' && 'text-xl')}
          >
            {r}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
