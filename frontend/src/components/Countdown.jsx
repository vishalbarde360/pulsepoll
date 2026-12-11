import { useEffect, useState } from 'react';
import { cx } from '../lib/utils';

/** Countdown to a server-provided closesAt. The server closes the question; this only renders. */
export default function Countdown({ closesAt, total, size = 'sm' }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!closesAt) return undefined;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [closesAt]);
  if (!closesAt) return null;
  const left = Math.max(0, Math.ceil((new Date(closesAt).getTime() - now) / 1000));
  const pct = total ? Math.min(100, (left / total) * 100) : 0;
  const urgent = left <= 5;
  return (
    <div
      className={cx('flex items-center gap-2 font-data font-extrabold tabular-nums', urgent ? 'text-rose-600' : 'text-primary', size === 'lg' ? 'text-4xl' : 'text-lg')}
      aria-live="polite"
      aria-label={`${left} seconds left`}
    >
      <svg viewBox="0 0 36 36" className={size === 'lg' ? 'h-12 w-12' : 'h-7 w-7'} aria-hidden="true">
        <circle cx="18" cy="18" r="15" fill="none" stroke="#E2E8F0" strokeWidth="4" />
        <circle
          cx="18" cy="18" r="15" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round"
          strokeDasharray={`${(pct / 100) * 94.25} 94.25`} transform="rotate(-90 18 18)"
          style={{ transition: 'stroke-dasharray .25s linear' }}
        />
      </svg>
      {left}s
    </div>
  );
}
