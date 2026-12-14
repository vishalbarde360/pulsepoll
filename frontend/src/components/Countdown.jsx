import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { cx } from '../lib/utils';

/** Countdown ring to a server-provided closesAt. The server closes the question; this only renders. */
export default function Countdown({ closesAt, total, size = 'sm', dark = false }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!closesAt) return undefined;
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, [closesAt]);
  if (!closesAt) return null;
  const left = Math.max(0, Math.ceil((new Date(closesAt).getTime() - now) / 1000));
  const pct = total ? Math.min(100, (left / total) * 100) : 0;
  const urgent = left <= 5;
  const lg = size === 'lg';
  return (
    <motion.div
      className={cx('flex items-center gap-2.5 font-data font-semibold', dark ? 'text-cream-50' : 'text-ink-900', lg ? 'text-4xl' : 'text-base')}
      animate={urgent ? { scale: [1, 1.08, 1] } : { scale: 1 }}
      transition={urgent ? { duration: 0.6, repeat: Infinity } : undefined}
      aria-live="polite"
      aria-label={`${left} seconds left`}
    >
      <svg viewBox="0 0 36 36" className={lg ? 'h-14 w-14' : 'h-8 w-8'} aria-hidden="true">
        <circle cx="18" cy="18" r="15" fill="none" stroke="currentColor" strokeOpacity=".12" strokeWidth="3.5" />
        <circle
          cx="18" cy="18" r="15" fill="none" stroke={urgent ? 'currentColor' : '#4F9572'} strokeWidth="3.5" strokeLinecap="round"
          strokeDasharray={`${(pct / 100) * 94.25} 94.25`} transform="rotate(-90 18 18)"
          style={{ transition: 'stroke-dasharray .2s linear' }}
        />
      </svg>
      <span className="tabular-nums">{left}s</span>
    </motion.div>
  );
}
