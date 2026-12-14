// Motion and texture helpers. Everything uses ink, sage and cream only.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionTemplate, useMotionValue, useSpring } from 'framer-motion';
import { cx } from '../lib/utils';

/* ---------- Page background: grid, soft sage glow, grain ---------- */
export function Backdrop({ dark = false, glow = true, className = '' }) {
  return (
    <div aria-hidden="true" className={cx('grain pointer-events-none fixed inset-0 -z-10 overflow-hidden', dark ? 'bg-neu-dark' : 'bg-neu', className)}>
      {glow && (
        <>
          {/* soft raised discs that drift slowly, like pressed clay */}
          <motion.div
            className={cx('absolute -left-40 -top-40 h-[34rem] w-[34rem] rounded-full', dark ? 'shadow-[30px_30px_70px_#121410,-30px_-30px_70px_#343a2e]' : 'shadow-[30px_30px_70px_#cdc8bb,-30px_-30px_70px_#ffffff]')}
            animate={{ x: [0, 24, 0], y: [0, 16, 0] }}
            transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.div
            className={cx('absolute -bottom-48 -right-40 h-[30rem] w-[30rem] rounded-full', dark ? 'shadow-[inset_20px_20px_50px_#121410,inset_-20px_-20px_50px_#343a2e]' : 'shadow-[inset_24px_24px_60px_#cdc8bb,inset_-24px_-24px_60px_#ffffff]')}
            animate={{ x: [0, -20, 0], y: [0, -14, 0] }}
            transition={{ duration: 26, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.div
            className={cx('absolute right-[12%] top-[18%] h-24 w-24 rounded-full', dark ? 'bg-sage-500/10' : 'bg-sage-300/25')}
            animate={{ y: [0, -18, 0], scale: [1, 1.06, 1] }}
            transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          />
        </>
      )}
    </div>
  );
}

/* ---------- Confetti in the three brand colours ---------- */
const CONFETTI = ['#181B17', '#4F9572', '#205C3C', '#ADD1BC', '#F5F2EA'];

export function useConfetti() {
  const [bursts, setBursts] = useState([]);
  const fire = useCallback((opts = {}) => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const id = Math.random().toString(36).slice(2);
    const count = opts.count || 70;
    const pieces = Array.from({ length: count }, (_, i) => {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const power = 160 + Math.random() * 300;
      return {
        i,
        x: Math.cos(angle) * power,
        y: Math.sin(angle) * power - 150,
        rotate: Math.random() * 720 - 360,
        color: CONFETTI[i % CONFETTI.length],
        w: 5 + Math.random() * 7,
        h: 8 + Math.random() * 10,
        round: Math.random() > 0.65,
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
              style={{ width: p.w, height: p.h, backgroundColor: p.color, borderRadius: p.round ? '50%' : 2, boxShadow: '0 0 0 1px rgba(15,17,14,.08)' }}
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

/* ---------- Counter that eases to its new value ---------- */
export function AnimatedNumber({ value = 0, decimals = 0, className = '' }) {
  const ref = useRef(null);
  const prev = useRef(0);
  useEffect(() => {
    const controls = animate(prev.current, value, {
      duration: 0.9,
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

/* ---------- Card with a soft spotlight that follows the cursor ---------- */
export function Spotlight({ children, className = '', dark = false }) {
  const x = useMotionValue(-200);
  const y = useMotionValue(-200);
  const bg = useMotionTemplate`radial-gradient(360px circle at ${x}px ${y}px, ${dark ? 'rgba(163,184,136,0.16)' : 'rgba(163,184,136,0.28)'}, transparent 65%)`;
  return (
    <div
      className={cx('group relative overflow-hidden', className)}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        x.set(e.clientX - r.left);
        y.set(e.clientY - r.top);
      }}
      onMouseLeave={() => { x.set(-200); y.set(-200); }}
    >
      <motion.div className="pointer-events-none absolute inset-0 z-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" style={{ background: bg }} />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

/* ---------- Button that leans toward the cursor ---------- */
export function Magnetic({ children, strength = 0.25, className = '' }) {
  const x = useSpring(0, { stiffness: 200, damping: 15 });
  const y = useSpring(0, { stiffness: 200, damping: 15 });
  return (
    <motion.div
      className={cx('inline-block', className)}
      style={{ x, y }}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - r.left - r.width / 2) * strength);
        y.set((e.clientY - r.top - r.height / 2) * strength);
      }}
      onMouseLeave={() => { x.set(0); y.set(0); }}
    >
      {children}
    </motion.div>
  );
}

/* ---------- Rotating word in serif italic ---------- */
export function RotatingWords({ words, interval = 2400, className = '' }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % words.length), interval);
    return () => clearInterval(t);
  }, [words.length, interval]);
  return (
    <span className={cx('relative inline-grid overflow-hidden pb-[0.08em] align-bottom', className)}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={words[i]}
          className="serif col-start-1 row-start-1 whitespace-nowrap"
          initial={{ y: '100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '-100%', opacity: 0 }}
          transition={{ duration: 0.55, ease: [0.2, 0.8, 0.2, 1] }}
        >
          {words[i]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/* ---------- Words that rise in one after another ---------- */
export function SplitText({ text, className = '', delay = 0, stagger: gap = 0.05 }) {
  const words = useMemo(() => text.split(' '), [text]);
  return (
    <motion.span className={className} initial="hidden" whileInView="show" viewport={{ once: true }} transition={{ staggerChildren: gap, delayChildren: delay }}>
      {words.map((w, i) => (
        <span key={i} className="inline-block overflow-hidden pb-[0.1em] align-bottom">
          <motion.span
            className="inline-block"
            variants={{ hidden: { y: '110%' }, show: { y: 0, transition: { duration: 0.7, ease: [0.2, 0.8, 0.2, 1] } } }}
          >
            {w}&nbsp;
          </motion.span>
        </span>
      ))}
    </motion.span>
  );
}

/* ---------- Entrance helpers ---------- */
export const fadeUp = {
  hidden: { opacity: 0, y: 24, filter: 'blur(6px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.7, ease: [0.2, 0.8, 0.2, 1] } },
};
export const stagger = (gap = 0.08, delay = 0) => ({
  hidden: {},
  show: { transition: { staggerChildren: gap, delayChildren: delay } },
});

export function Reveal({ children, className = '', delay = 0, y = 30 }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y, filter: 'blur(6px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1], delay }}
    >
      {children}
    </motion.div>
  );
}

export function Page({ children, className = '' }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}>
      {children}
    </motion.div>
  );
}

/* ---------- Pulsing live dot ---------- */
export function LiveDot({ className = '', tone = 'sage' }) {
  const c = tone === 'ink' ? 'bg-ink-900' : tone === 'cream' ? 'bg-cream-50' : 'bg-sage-500';
  return (
    <span className={cx('relative inline-flex h-2 w-2', className)}>
      <span className={cx('absolute inset-0 animate-pulse-ring rounded-full', c)} />
      <span className={cx('relative inline-flex h-2 w-2 rounded-full', c)} />
    </span>
  );
}

/* ---------- Endless horizontal strip ---------- */
export function Marquee({ children, className = '' }) {
  return (
    <div className={cx('relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]', className)}>
      <div className="flex w-max animate-marquee gap-3 hover:[animation-play-state:paused]">
        {children}
        {children}
      </div>
    </div>
  );
}
