// Hand-drawn style illustrations (pure SVG/HTML) used in place of stock photos.
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { OPTION_GRADIENTS, cx } from '../lib/utils';

/** A simple, friendly person bust. Tones are earthy and configurable. */
export function Person({ skin = '#D9B08C', hair = '#3E2E21', shirt = '#5E6C52', hairStyle = 'short', className = '' }) {
  return (
    <svg viewBox="0 0 200 220" className={className} aria-hidden="true">
      {/* body */}
      <path d="M20 220 C24 160 60 140 100 140 C140 140 176 160 180 220 Z" fill={shirt} />
      <path d="M84 140 L100 168 L116 140 Z" fill="#FAF8F4" opacity=".85" />
      {/* neck */}
      <rect x="88" y="112" width="24" height="32" rx="10" fill={skin} />
      {/* long hair behind */}
      {hairStyle === 'long' && <path d="M58 70 C56 30 144 30 142 70 L146 150 C130 160 70 160 54 150 Z" fill={hair} />}
      {/* head */}
      <ellipse cx="100" cy="80" rx="38" ry="44" fill={skin} />
      {/* hair top */}
      {hairStyle === 'short' && <path d="M62 74 C60 36 140 32 138 74 C130 58 112 50 96 54 C82 56 70 62 62 74 Z" fill={hair} />}
      {hairStyle === 'long' && <path d="M62 76 C62 38 138 36 138 76 C124 56 92 50 62 76 Z" fill={hair} />}
      {hairStyle === 'bun' && (
        <>
          <circle cx="100" cy="30" r="16" fill={hair} />
          <path d="M62 76 C62 40 138 40 138 76 C120 58 84 56 62 76 Z" fill={hair} />
        </>
      )}
      {hairStyle === 'curly' &&
        [70, 84, 100, 116, 130, 64, 136].map((x, i) => <circle key={i} cx={x} cy={i > 4 ? 66 : 48 + (i % 2) * 4} r="15" fill={hair} />)}
      {/* face */}
      <circle cx="86" cy="84" r="3.2" fill="#2A2A25" />
      <circle cx="114" cy="84" r="3.2" fill="#2A2A25" />
      <path d="M88 102 Q100 112 112 102" stroke="#2A2A25" strokeWidth="3" fill="none" strokeLinecap="round" />
      <ellipse cx="78" cy="98" rx="6" ry="3.5" fill="#C77F64" opacity=".25" />
      <ellipse cx="122" cy="98" rx="6" ry="3.5" fill="#C77F64" opacity=".25" />
    </svg>
  );
}

/** A phone showing a live poll with bars that keep moving. */
export function PhonePoll({ className = '' }) {
  const [v, setV] = useState([46, 28, 18, 8]);
  useEffect(() => {
    const t = setInterval(() => {
      setV((old) => {
        const n = [...old];
        n[Math.floor(Math.random() * 4)] += 2 + Math.floor(Math.random() * 3);
        const s = n.reduce((a, b) => a + b, 0);
        return s > 220 ? [46, 28, 18, 8] : n;
      });
    }, 900);
    return () => clearInterval(t);
  }, []);
  const total = v.reduce((a, b) => a + b, 0);
  const labels = ['Very clear', 'Mostly', 'A bit lost', 'Lost'];
  return (
    <div className={cx('w-56 rounded-[2.2rem] border-[9px] border-night bg-paper p-4 shadow-2xl shadow-sage-900/30', className)}>
      <div className="mx-auto mb-3 h-1.5 w-14 rounded-full bg-stone-300" />
      <p className="eyebrow !text-[9px]">Question 2 of 5</p>
      <p className="mt-1 text-sm font-semibold leading-snug">How clear was today’s topic?</p>
      <div className="mt-3 space-y-2.5">
        {labels.map((l, i) => (
          <div key={l}>
            <div className="mb-1 flex justify-between text-[10px] font-semibold text-sage-800">
              <span>{l}</span>
              <span>{Math.round((v[i] / total) * 100)}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-sand-100">
              <motion.div
                className="h-full rounded-full"
                style={{ backgroundImage: `linear-gradient(90deg, ${OPTION_GRADIENTS[i][0]}, ${OPTION_GRADIENTS[i][1]})` }}
                animate={{ width: `${(v[i] / Math.max(...v)) * 100}%` }}
                transition={{ type: 'spring', stiffness: 90, damping: 16 }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 rounded-full bg-primary py-2 text-center text-[11px] font-semibold text-paper">✓ Vote received</div>
    </div>
  );
}

/** A laptop showing a slowly breathing word cloud. */
export function LaptopCloud({ className = '' }) {
  const words = [
    ['teamwork', 1.5, '#F2E9DC'],
    ['ideas', 1.1, '#CDD6C2'],
    ['focus', 0.85, '#D9BE86'],
    ['growth', 1.25, '#FAF8F4'],
    ['fun', 0.8, '#AEBB9F'],
    ['clarity', 0.95, '#E5D3BA'],
    ['trust', 0.75, '#CDD6C2'],
  ];
  return (
    <div className={cx('w-full max-w-md', className)}>
      <div className="rounded-t-2xl border-[8px] border-b-0 border-night bg-sage-800 p-5">
        <div className="mb-3 flex items-center justify-between text-[10px] font-semibold text-sage-200">
          <span>● LIVE · Word cloud</span>
          <span>👥 128</span>
        </div>
        <div className="flex min-h-36 flex-wrap items-center justify-center gap-x-3 gap-y-1">
          {words.map(([w, size, color], i) => (
            <motion.span
              key={w}
              className="font-semibold"
              style={{ fontSize: `${size}rem`, color }}
              initial={{ opacity: 0, scale: 0.5 }}
              whileInView={{ opacity: 1, scale: 1 }}
              animate={{ y: [0, -4, 0] }}
              transition={{ y: { duration: 3 + i * 0.3, repeat: Infinity, ease: 'easeInOut' }, default: { delay: i * 0.1 } }}
            >
              {w}
            </motion.span>
          ))}
        </div>
      </div>
      <div className="h-3 rounded-b-xl bg-night" />
      <div className="mx-auto h-2 w-1/3 rounded-b-xl bg-stone-400" />
    </div>
  );
}

/** Small Q&A card stack used in list rows. */
export function QnaStack({ className = '' }) {
  const items = [
    ['Can we get the slides?', 24],
    ['What is the next milestone?', 17],
    ['Any hiring plans?', 9],
  ];
  return (
    <div className={cx('space-y-2', className)}>
      {items.map(([t, n], i) => (
        <motion.div
          key={t}
          initial={{ opacity: 0, x: -20 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ delay: i * 0.15 }}
          className="flex items-center gap-2 rounded-2xl bg-paper/95 px-3 py-2 text-xs font-semibold shadow-sm"
        >
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-primary text-[10px] text-paper">▲{n}</span>
          {t}
        </motion.div>
      ))}
    </div>
  );
}
