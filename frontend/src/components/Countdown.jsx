import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { cx } from '../lib/utils';

/** Countdown ring to a server-provided closesAt. The server closes the question; this only renders. */
export default function Countdown({ closesAt, total, size = 'sm' }) {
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
      className={cx('flex items-center gap-2 font-data font-extrabold', urgent ? 'text-rose-500' : 'text-primary', lg ? 'text-4xl' : 'text-lg')}
      animate={urgent ? { scale: [1, 1.12, 1] } : { scale: 1 }}
      transition={urgent ? { duration: 0.6, repeat: Infinity } : undefined}
      aria-live="polite"
      aria-label={`${left} seconds left`}
    >
      <svg viewBox="0 0 36 36" className={lg ? 'h-14 w-14' : 'h-8 w-8'} aria-hidden="true">
        <defs>
          <linearGradient id="cd-g" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor={urgent ? '#F43F5E' : '#7C3AED'} />
            <stop offset="1" stopColor={urgent ? '#F97316' : '#EC4899'} />
          </linearGradient>
        </defs>
        <circle cx="18" cy="18" r="15" fill="none" stroke="currentColor" strokeOpacity=".15" strokeWidth="4" />
        <circle
          cx="18" cy="18" r="15" fill="none" stroke="url(#cd-g)" strokeWidth="4" strokeLinecap="round"
          strokeDasharray={`${(pct / 100) * 94.25} 94.25`} transform="rotate(-90 18 18)"
          style={{ transition: 'stroke-dasharray .2s linear' }}
        />
      </svg>
      <span className="tabular-nums">{left}s</span>
    </motion.div>
  );
}
