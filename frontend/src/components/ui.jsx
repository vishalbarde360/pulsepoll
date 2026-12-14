import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { api } from '../lib/api';
import { useAuth } from '../store/authStore';
import { cx } from '../lib/utils';
import { LiveDot } from './fx';

/* ---------- Logo: a four-leaf sage mark that turns gently on hover ---------- */
export function Logo({ className = '', to = '/', light = false }) {
  return (
    <Link to={to} className={cx('group inline-flex items-center gap-2.5 font-semibold tracking-tight', className)}>
      <motion.svg viewBox="0 0 40 40" className="h-9 w-9" aria-hidden="true" whileHover={{ rotate: 90 }} transition={{ type: 'spring', stiffness: 120, damping: 12 }}>
        {[0, 90, 180, 270].map((r, i) => (
          <motion.ellipse
            key={r}
            cx="20"
            cy="11"
            rx="6.5"
            ry="9"
            fill={i % 2 ? '#8E9D7E' : '#4B5742'}
            transform={`rotate(${r} 20 20)`}
            animate={{ ry: [9, 8, 9] }}
            transition={{ duration: 3, repeat: Infinity, delay: i * 0.4, ease: 'easeInOut' }}
          />
        ))}
        <circle cx="20" cy="20" r="3.2" fill={light ? '#FAF8F4' : '#C9A66B'} />
      </motion.svg>
      <span className={cx('text-lg', light ? 'text-paper' : 'text-ink')}>
        Pulse<span className={light ? 'text-sage-300' : 'text-sage-600'}>Poll</span>
      </span>
    </Link>
  );
}

export function Spinner({ className = 'h-5 w-5' }) {
  return (
    <svg className={cx('animate-spin', className)} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="spin-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="currentColor" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity=".15" strokeWidth="4" />
      <path d="M22 12a10 10 0 0 1-10 10" stroke="url(#spin-g)" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export function FullPageSpinner({ label = 'Loading…' }) {
  return (
    <div className="grid min-h-screen place-items-center" role="status">
      <div className="flex flex-col items-center gap-5">
        <div className="relative h-20 w-20">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="absolute inset-0 rounded-3xl border-4 border-transparent"
              style={{ borderTopColor: ['#5E6C52', '#AD8259', '#6C7F75'][i], borderRightColor: ['#5E6C52', '#AD8259', '#6C7F75'][i] }}
              animate={{ rotate: 360 }}
              transition={{ duration: 1.2 + i * 0.4, repeat: Infinity, ease: 'linear' }}
            />
          ))}
          <span className="absolute inset-5 animate-pulse rounded-xl bg-gradient-to-br from-sage-500 to-sand-500" />
        </div>
        <motion.span className="text-sm font-bold text-stone-500" animate={{ opacity: [0.4, 1, 0.4] }} transition={{ duration: 1.6, repeat: Infinity }}>
          {label}
        </motion.span>
      </div>
    </div>
  );
}

const STATUS_STYLES = {
  draft: 'bg-stone-100 text-stone-600',
  live: 'bg-gradient-to-r from-terra-500 to-sand-500 text-white shadow-md shadow-terra-500/30',
  ended: 'bg-sage-100 text-sage-700',
  idle: 'bg-stone-100 text-stone-500',
  open: 'bg-gradient-to-r from-sage-400 to-sage-600 text-white shadow-md shadow-sage-500/30',
  closed: 'bg-gold-100 text-gold-700',
  revealed: 'bg-gradient-to-r from-mist-400 to-mist-600 text-white shadow-md shadow-mist-500/30',
};

export function StatusChip({ status }) {
  return (
    <motion.span key={status} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={cx('chip', STATUS_STYLES[status] || STATUS_STYLES.draft)}>
      {(status === 'live' || status === 'open') && <LiveDot color="bg-white" className="!h-2 !w-2" />}
      {status}
    </motion.span>
  );
}

export function Modal({ open, onClose, title, children, footer }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-center bg-ink/50 p-4 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="card gradient-border w-full max-w-md !bg-white p-7"
            initial={{ scale: 0.85, y: 30, rotateX: 12 }}
            animate={{ scale: 1, y: 0, rotateX: 0 }}
            exit={{ scale: 0.9, y: 20, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 22 }}
          >
            <h2 className="text-xl font-semibold">{title}</h2>
            <div className="mt-3">{children}</div>
            {footer && <div className="mt-6 flex justify-end gap-2">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function ConfirmModal({ open, title, message, confirmLabel = 'Confirm', danger, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button
            className={cx('btn', danger ? 'btn-danger' : 'btn-primary')}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try { await onConfirm(); } finally { setBusy(false); }
            }}
          >
            {busy && <Spinner className="h-4 w-4" />}
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-stone-600">{message}</p>
    </Modal>
  );
}

export function Toast({ message, tone = 'info', onDone }) {
  useEffect(() => {
    if (!message) return undefined;
    const t = setTimeout(() => onDone?.(), 3200);
    return () => clearTimeout(t);
  }, [message, onDone]);
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          role="status"
          className={cx(
            'fixed bottom-6 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-3 overflow-hidden rounded-2xl px-5 py-3.5 text-sm font-bold text-white shadow-2xl',
            tone === 'error' ? 'bg-gradient-to-r from-terra-500 to-terra-600 shadow-terra-500/30' : 'bg-gradient-to-r from-sage-600 to-olive-600 shadow-sage-500/30'
          )}
          initial={{ opacity: 0, y: 40, scale: 0.8 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.9 }}
          transition={{ type: 'spring', stiffness: 320, damping: 22 }}
        >
          <span className="grid h-6 w-6 place-items-center rounded-full bg-white/25">{tone === 'error' ? '!' : '✓'}</span>
          {message}
          <motion.span className="absolute bottom-0 left-0 h-0.5 bg-white/60" initial={{ width: '100%' }} animate={{ width: 0 }} transition={{ duration: 3.2, ease: 'linear' }} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function HostHeader({ children }) {
  const user = useAuth((s) => s.user);
  const clear = useAuth((s) => s.clear);
  const navigate = useNavigate();
  const logout = async () => {
    try { await api.post('/auth/logout'); } catch { /* ignore */ }
    clear();
    navigate('/');
  };
  return (
    <motion.header
      initial={{ y: -70 }}
      animate={{ y: 0 }}
      transition={{ type: 'spring', stiffness: 140, damping: 20 }}
      className="sticky top-0 z-30 border-b border-sand-100 bg-paper/75 backdrop-blur-xl"
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <div className="flex items-center gap-5">
          <Logo to="/dashboard" />
          {children}
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 sm:flex">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-sage-500 to-sand-500 font-semibold text-white shadow-md shadow-olive-500/30">
              {user?.name?.[0]?.toUpperCase()}
            </span>
            <span className="text-sm font-bold text-stone-600">{user?.name?.split(' ')[0]}</span>
          </div>
          <button className="btn btn-ghost min-h-9 px-3 py-1.5 text-sm" onClick={logout}>Log out</button>
        </div>
      </div>
    </motion.header>
  );
}

export function EmptyState({ icon = '✨', title, text, action }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="card flex flex-col items-center px-6 py-16 text-center">
      <div className="relative">
        <span className="absolute inset-0 animate-pulse-ring rounded-3xl bg-sage-300" />
        <div className="relative grid h-20 w-20 animate-float place-items-center rounded-3xl bg-gradient-to-br from-sage-100 to-sand-100 text-4xl shadow-inner">{icon}</div>
      </div>
      <h3 className="mt-6 text-xl font-semibold">{title}</h3>
      {text && <p className="mt-1 max-w-sm text-stone-500">{text}</p>}
      {action && <div className="mt-6">{action}</div>}
    </motion.div>
  );
}

export function Toggle({ checked, onChange, label, description }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-2.5">
      <span>
        <span className="block text-sm font-bold">{label}</span>
        {description && <span className="block text-xs text-stone-500">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx('relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors duration-300', checked ? 'bg-gradient-to-r from-sage-600 to-olive-500 shadow-md shadow-olive-500/30' : 'bg-stone-300')}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
          className={cx('absolute top-1 h-5 w-5 rounded-full bg-white shadow', checked ? 'right-1' : 'left-1')}
        />
      </button>
    </label>
  );
}
