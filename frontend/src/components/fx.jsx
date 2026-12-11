// Visual effects: animated backgrounds, confetti, counters, tilt cards, rotating words.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { cx } from '../lib/utils';

/* ---------- Aurora background: drifting gradient blobs + dotted grid + floating sparks ---------- */
export function AuroraBackground({ dark = false, intensity = 1, className = '' }) {
  const sparks = useMemo(
    () =>
      Array.from({ length: Math.round(14 * intensity) }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        top: Math.random() * 100,
        size: 3 + Math.random() * 5,
        delay: Math.random() * 6,
        duration: 6 + Math.random() * 8,
      })),
    [intensity]
  );
  const blobs = dark
    ? ['bg-violet-600/40', 'bg-fuchsia-500/30', 'bg-cyan-500/25']
    : ['bg-violet-400/35', 'bg-fuchsia-300/40', 'bg-cyan-300/35'];
  return (
    <div aria-hidden="true" className={cx('pointer-events-none fixed inset-0 -z-10 overflow-hidden', dark ? 'bg-night' : 'bg-surface', className)}>
      <div className={cx('absolute -left-32 -top-32 h-[34rem] w-[34rem] animate-blob rounded-full blur-3xl', blobs[0])} />
      <div className={cx('absolute -right-24 top-1/4 h-[30rem] w-[30rem] animate-blob rounded-full blur-3xl [animation-delay:-6s]', blobs[1])} />
      <div className={cx('absolute -bottom-40 left-1/3 h-[32rem] w-[32rem] animate-blob rounded-full blur-3xl [animation-delay:-12s]', blobs[2])} />
      <div className={cx('absolute inset-0', dark ? 'bg-grid-dark' : 'bg-grid', '[mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]')} />
      {sparks.map((s) => (
        <motion.span
          key={s.id}
          className={cx('absolute rounded-full', dark ? 'bg-white/60' : 'bg-primary/40')}
          style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size }}
          animate={{ y: [0, -40, 0], opacity: [0, 1, 0], scale: [0.6, 1.2, 0.6] }}
          transition={{ duration: s.duration, delay: s.delay, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
    </div>
  );
}

/* ---------- Confetti ---------- */
const CONFETTI_COLORS = ['#7C3AED', '#EC4899', '#F59E0B', '#06B6D4', '#22C55E', '#F43F5E', '#A78BFA'];

export function useConfetti() {
  const [bursts, setBursts] = useState([]);
  const fire = useCallback((opts = {}) => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const id = Math.random().toString(36).slice(2);
    const count = opts.count || 70;
    const pieces = Array.from({ length: count }, (_, i) => {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const power = 180 + Math.random() * 320;
      return {
        i,
        x: Math.cos(angle) * power,
        y: Math.sin(angle) * power - 160,
        rotate: Math.random() * 720 - 360,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        w: 6 + Math.random() * 8,
        h: 8 + Math.random() * 10,
        round: Math.random() > 0.6,
      };
    });
    setBursts((b) => [...b, { id, pieces, x: opts.x ?? 50, y: opts.y ?? 45 }]);
    setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 2600);
  }, []);

  const node = (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      {bursts.map((b) => (
        <div key={b.id} className="absolute" style={{ left: `${b.x}%`, top: `${b.y}%` }}>
          {b.pieces.map((p) => (
            <motion.span
              key={p.i}
              className="absolute block"
              style={{ width: p.w, height: p.h, backgroundColor: p.color, borderRadius: p.round ? '50%' : 2 }}
              initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.4 }}
              animate={{ x: p.x, y: [0, p.y, p.y + 420], opacity: [1, 1, 0], rotate: p.rotate, scale: 1 }}
              transition={{ duration: 2.3, ease: [0.15, 0.7, 0.35, 1], times: [0, 0.35, 1] }}
            />
          ))}
        </div>
      ))}
    </div>
  );
  return [node, fire];
}

/* ---------- Counter that springs to its new value ---------- */
export function AnimatedNumber({ value = 0, decimals = 0, className = '' }) {
  const ref = useRef(null);
  const prev = useRef(0);
  useEffect(() => {
    const controls = animate(prev.current, value, {
      duration: 0.8,
      ease: [0.2, 0.8, 0.2, 1],
      onUpdate: (v) => {
        if (ref.current) ref.current.textContent = v.toFixed(decimals);
      },
    });
    prev.current = value;
    return () => controls.stop();
  }, [value, decimals]);
  return <span ref={ref} className={cx('tabular-nums', className)}>{Number(value).toFixed(decimals)}</span>;
}

/* ---------- 3D tilt on hover ---------- */
export function TiltCard({ children, className = '', max = 8 }) {
  const x = useMotionValue(0.5);
  const y = useMotionValue(0.5);
  const rx = useSpring(useTransform(y, [0, 1], [max, -max]), { stiffness: 200, damping: 18 });
  const ry = useSpring(useTransform(x, [0, 1], [-max, max]), { stiffness: 200, damping: 18 });
  const glowX = useTransform(x, (v) => `${v * 100}%`);
  const glowY = useTransform(y, (v) => `${v * 100}%`);
  return (
    <motion.div
      className={cx('group relative [transform-style:preserve-3d]', className)}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - r.left) / r.width);
        y.set((e.clientY - r.top) / r.height);
      }}
      onMouseLeave={() => { x.set(0.5); y.set(0.5); }}
    >
      {children}
      <motion.div
        className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: useTransform([glowX, glowY], ([gx, gy]) => `radial-gradient(400px circle at ${gx} ${gy}, rgba(167,139,250,0.22), transparent 45%)`) }}
      />
    </motion.div>
  );
}

/* ---------- Rotating highlighted word ---------- */
export function RotatingWords({ words, interval = 2200, className = '' }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % words.length), interval);
    return () => clearInterval(t);
  }, [words.length, interval]);
  return (
    <span className={cx('relative inline-grid align-bottom', className)}>
      <AnimatePresence mode="wait">
        <motion.span
          key={words[i]}
          className="text-gradient col-start-1 row-start-1 whitespace-nowrap"
          initial={{ y: '60%', opacity: 0, filter: 'blur(8px)' }}
          animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
          exit={{ y: '-60%', opacity: 0, filter: 'blur(8px)' }}
          transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
        >
          {words[i]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/* ---------- Page and list entrance helpers ---------- */
export const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 120, damping: 18 } },
};
export const stagger = (gap = 0.08, delay = 0) => ({
  hidden: {},
  show: { transition: { staggerChildren: gap, delayChildren: delay } },
});

export function Page({ children, className = '' }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** Reveals children when scrolled into view. */
export function Reveal({ children, className = '', delay = 0 }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ type: 'spring', stiffness: 90, damping: 18, delay }}
    >
      {children}
    </motion.div>
  );
}

/* ---------- Pulsing live dot ---------- */
export function LiveDot({ color = 'bg-rose-500', className = '' }) {
  return (
    <span className={cx('relative inline-flex h-2.5 w-2.5', className)}>
      <span className={cx('absolute inset-0 animate-pulse-ring rounded-full', color)} />
      <span className={cx('relative inline-flex h-2.5 w-2.5 rounded-full', color)} />
    </span>
  );
}
