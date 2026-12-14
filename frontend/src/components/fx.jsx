// Visual effects: animated backgrounds, confetti, counters, tilt cards, rotating words.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { cx } from '../lib/utils';

/* ---------- Background: large calm sage circles (like editorial print) + drifting seeds ---------- */
export function AuroraBackground({ dark = false, intensity = 1, className = '' }) {
  const seeds = useMemo(
    () =>
      Array.from({ length: Math.round(10 * intensity) }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        top: Math.random() * 100,
        size: 4 + Math.random() * 5,
        delay: Math.random() * 8,
        duration: 10 + Math.random() * 10,
      })),
    [intensity]
  );
  return (
    <div aria-hidden="true" className={cx('pointer-events-none fixed inset-0 -z-10 overflow-hidden', dark ? 'bg-night' : 'bg-surface', className)}>
      {dark ? (
        <>
          <div className="absolute -left-40 -top-40 h-[36rem] w-[36rem] animate-blob rounded-full bg-sage-700/40 blur-3xl" />
          <div className="absolute -bottom-48 -right-32 h-[38rem] w-[38rem] animate-blob rounded-full bg-olive-700/35 blur-3xl [animation-delay:-10s]" />
        </>
      ) : (
        <>
          {/* solid sage shapes in the corners, as in the reference */}
          <motion.div
            className="absolute -left-[18rem] -top-[14rem] h-[40rem] w-[40rem] rounded-full bg-sage-500/70"
            animate={{ x: [0, 18, 0], y: [0, 12, 0] }}
            transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.div
            className="absolute -bottom-[16rem] -right-[14rem] h-[34rem] w-[34rem] rounded-full bg-sage-500/60"
            animate={{ x: [0, -16, 0], y: [0, -10, 0] }}
            transition={{ duration: 26, repeat: Infinity, ease: 'easeInOut' }}
          />
          <div className="absolute -right-24 top-1/3 h-[26rem] w-[26rem] rounded-full border border-sage-300/60" />
          <div className="absolute -left-20 bottom-10 h-[20rem] w-[20rem] animate-spin-slow rounded-full border border-dashed border-sand-300/70" />
          <div className="absolute inset-x-0 top-1/2 h-[45%] bg-gradient-to-b from-transparent via-sand-100/40 to-transparent" />
        </>
      )}
      <div className={cx('absolute inset-0', dark ? 'bg-grid-dark' : 'bg-grid', '[mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]')} />
      {seeds.map((s) => (
        <motion.span
          key={s.id}
          className={cx('absolute rounded-full', dark ? 'bg-sage-200/40' : 'bg-sage-600/25')}
          style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size }}
          animate={{ y: [0, -50, 0], x: [0, 12, 0], opacity: [0, 0.9, 0] }}
          transition={{ duration: s.duration, delay: s.delay, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
    </div>
  );
}

/* ---------- Confetti ---------- */
const CONFETTI_COLORS = ['#5E6C52', '#AD8259', '#C9A66B', '#6C7F75', '#7E9A6A', '#B5654A', '#AEBB9F'];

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
        style={{ background: useTransform([glowX, glowY], ([gx, gy]) => `radial-gradient(400px circle at ${gx} ${gy}, rgba(174,187,159,0.25), transparent 45%)`) }}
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
export function LiveDot({ color = 'bg-terra-500', className = '' }) {
  return (
    <span className={cx('relative inline-flex h-2.5 w-2.5', className)}>
      <span className={cx('absolute inset-0 animate-pulse-ring rounded-full', color)} />
      <span className={cx('relative inline-flex h-2.5 w-2.5 rounded-full', color)} />
    </span>
  );
}
