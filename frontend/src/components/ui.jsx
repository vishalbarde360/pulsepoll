import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { api } from '../lib/api';
import { useAuth } from '../store/authStore';
import { cx } from '../lib/utils';

export function Logo({ className = '', to = '/' }) {
  return (
    <Link to={to} className={cx('inline-flex items-center gap-2 font-extrabold tracking-tight', className)}>
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary shadow-sm shadow-primary/40">
        <svg viewBox="0 0 64 64" className="h-6 w-6" aria-hidden="true">
          <rect x="12" y="34" width="10" height="18" rx="3" fill="#fff" />
          <rect x="27" y="22" width="10" height="30" rx="3" fill="#fff" />
          <rect x="42" y="12" width="10" height="40" rx="3" fill="#F59E0B" />
        </svg>
      </span>
      <span className="text-xl">
        Pulse<span className="text-primary">Poll</span>
      </span>
    </Link>
  );
}

export function Spinner({ className = 'h-5 w-5' }) {
  return (
    <svg className={cx('animate-spin', className)} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity=".2" strokeWidth="4" />
      <path d="M22 12a10 10 0 0 1-10 10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export function FullPageSpinner({ label = 'Loading…' }) {
  return (
    <div className="grid min-h-screen place-items-center text-primary" role="status">
      <div className="flex flex-col items-center gap-3">
        <Spinner className="h-8 w-8" />
        <span className="text-sm font-medium text-slate-500">{label}</span>
      </div>
    </div>
  );
}

const STATUS_STYLES = {
  draft: 'bg-slate-100 text-slate-600',
  live: 'bg-rose-100 text-rose-600',
  ended: 'bg-primary-soft text-primary-dark',
  idle: 'bg-slate-100 text-slate-500',
  open: 'bg-emerald-100 text-emerald-700',
  closed: 'bg-amber-100 text-amber-700',
  revealed: 'bg-sky-100 text-sky-700',
};

export function StatusChip({ status }) {
  return (
    <span className={cx('chip', STATUS_STYLES[status] || STATUS_STYLES.draft)}>
      {status === 'live' && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-500" />}
      {status}
    </span>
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
          className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="card w-full max-w-md p-6"
            initial={{ scale: 0.95, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 10 }}
          >
            <h2 className="text-lg font-bold">{title}</h2>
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
              try {
                await onConfirm();
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy && <Spinner className="h-4 w-4" />}
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-slate-600">{message}</p>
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
            'fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg',
            tone === 'error' ? 'bg-rose-600' : 'bg-ink'
          )}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
        >
          {message}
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
    try {
      await api.post('/auth/logout');
    } catch {
      /* ignore */
    }
    clear();
    navigate('/');
  };
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <div className="flex items-center gap-4">
          <Logo to="/dashboard" />
          {children}
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden text-sm font-medium text-slate-500 sm:inline">Hi, {user?.name?.split(' ')[0]}</span>
          <button className="btn btn-ghost min-h-9 px-3 py-1.5 text-sm" onClick={logout}>Log out</button>
        </div>
      </div>
    </header>
  );
}

export function EmptyState({ icon = '✨', title, text, action }) {
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center">
      <div className="grid h-16 w-16 place-items-center rounded-2xl bg-primary-soft text-3xl">{icon}</div>
      <h3 className="mt-4 text-lg font-bold">{title}</h3>
      {text && <p className="mt-1 max-w-sm text-slate-500">{text}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function Toggle({ checked, onChange, label, description }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-2">
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        {description && <span className="block text-xs text-slate-500">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx('relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition', checked ? 'bg-primary' : 'bg-slate-300')}
      >
        <span className={cx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-5.5' : 'left-0.5')} />
      </button>
    </label>
  );
}
