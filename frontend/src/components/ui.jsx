import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { api } from '../lib/api';
import { useAuth } from '../store/authStore';
import { cx, initials } from '../lib/utils';
import Icon from './Icon';
import { LiveDot } from './fx';

/* ---------- Logo: a pulse line drawn inside an ink tile ---------- */
export function Logo({ className = '', to = '/', light = false }) {
  return (
    <Link to={to} className={cx('group inline-flex items-center gap-2.5', className)}>
      <span className={cx('grid h-9 w-9 place-items-center rounded-xl transition-transform duration-500 group-hover:rotate-[-8deg]', light ? 'bg-cream-50' : 'bg-ink-900')}>
        <svg viewBox="0 0 64 64" className="h-6 w-6" aria-hidden="true">
          <motion.path
            d="M8 34h10l5-12 8 22 6-14 3 4h16"
            fill="none"
            stroke="#A3B888"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: [0, 1, 1], opacity: [1, 1, 0.9] }}
            transition={{ duration: 2.6, repeat: Infinity, repeatDelay: 1.6, ease: 'easeInOut' }}
          />
        </svg>
      </span>
      <span className={cx('text-[17px] font-semibold tracking-tight', light ? 'text-cream-50' : 'text-ink-900')}>
        Pulse<span className="serif text-[19px] text-sage-600">poll</span>
      </span>
    </Link>
  );
}

export function Spinner({ className = 'h-5 w-5' }) {
  return (
    <svg className={cx('animate-spin', className)} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeOpacity=".18" strokeWidth="3" />
      <path d="M21.5 12a9.5 9.5 0 0 1-9.5 9.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function FullPageSpinner({ label = 'Loading' }) {
  return (
    <div className="grid min-h-screen place-items-center bg-cream-100" role="status">
      <div className="flex flex-col items-center gap-5">
        <div className="flex h-10 items-end gap-1.5">
          {[0, 1, 2, 3, 4].map((i) => (
            <motion.span
              key={i}
              className={cx('w-2 rounded-full', i % 2 ? 'bg-sage-400' : 'bg-ink-900')}
              animate={{ height: [10, 40, 10] }}
              transition={{ duration: 1, repeat: Infinity, delay: i * 0.12, ease: 'easeInOut' }}
            />
          ))}
        </div>
        <span className="eyebrow">{label}</span>
      </div>
    </div>
  );
}

const STATUS = {
  draft: 'border border-ink-900/10 text-ink-500',
  live: 'bg-ink-900 text-cream-50',
  ended: 'bg-sage-100 text-sage-800',
  idle: 'border border-ink-900/10 text-ink-500',
  open: 'bg-sage-400 text-ink-950',
  closed: 'bg-ink-900/[0.06] text-ink-700',
  revealed: 'bg-ink-900 text-sage-300',
};

export function StatusChip({ status, dark = false }) {
  const darkStyles = { idle: 'border border-cream-50/15 text-cream-200', closed: 'bg-cream-50/10 text-cream-100', live: 'bg-cream-50 text-ink-900', revealed: 'bg-cream-50 text-ink-900' };
  return (
    <motion.span
      key={status}
      initial={{ scale: 0.7, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className={cx('chip', (dark && darkStyles[status]) || STATUS[status] || STATUS.draft)}
    >
      {(status === 'live' || status === 'open') && <LiveDot tone={status === 'open' ? 'ink' : dark ? 'ink' : 'sage'} className="!h-1.5 !w-1.5" />}
      {status}
    </motion.span>
  );
}

export function Avatar({ name, className = 'h-9 w-9 text-xs', tone = 'ink' }) {
  return (
    <span className={cx('grid shrink-0 place-items-center rounded-full font-semibold', tone === 'sage' ? 'bg-sage-300 text-ink-900' : 'bg-ink-900 text-cream-50', className)}>
      {initials(name)}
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
          className="fixed inset-0 z-50 grid place-items-center bg-ink-950/40 p-4 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="card w-full max-w-md p-7"
            initial={{ scale: 0.94, y: 24, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.96, y: 12, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 26 }}
          >
            <div className="flex items-start justify-between gap-4">
              <h2 className="text-xl font-semibold">{title}</h2>
              <button className="grid h-8 w-8 place-items-center rounded-full text-ink-400 hover:bg-ink-900/5 hover:text-ink-900" onClick={onClose} aria-label="Close">
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3">{children}</div>
            {footer && <div className="mt-7 flex justify-end gap-2">{footer}</div>}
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
      <p className="text-ink-500">{message}</p>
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
          className="fixed bottom-6 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-3 overflow-hidden rounded-full bg-ink-900 py-2.5 pl-2.5 pr-5 text-sm font-medium text-cream-50 shadow-[0_20px_50px_-15px_rgba(15,17,14,0.6)]"
          initial={{ opacity: 0, y: 30, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 340, damping: 26 }}
        >
          <span className={cx('grid h-7 w-7 place-items-center rounded-full', tone === 'error' ? 'bg-cream-50 text-ink-900' : 'bg-sage-400 text-ink-950')}>
            <Icon name={tone === 'error' ? 'x' : 'check'} className="h-3.5 w-3.5" strokeWidth={2.5} />
          </span>
          {message}
          <motion.span className="absolute bottom-0 left-0 h-[2px] bg-sage-400" initial={{ width: '100%' }} animate={{ width: 0 }} transition={{ duration: 3.2, ease: 'linear' }} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function ErrorNote({ children }) {
  return (
    <motion.p
      role="alert"
      initial={{ opacity: 0, x: 0 }}
      animate={{ opacity: 1, x: [0, -8, 8, -4, 4, 0] }}
      transition={{ duration: 0.4 }}
      className="flex items-center gap-2.5 rounded-2xl border border-ink-900/15 bg-ink-900/[0.04] px-4 py-3 text-sm font-medium text-ink-800"
    >
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ink-900 text-[11px] font-bold text-cream-50">!</span>
      {children}
    </motion.p>
  );
}

export function HostHeader({ children }) {
  const user = useAuth((s) => s.user);
  const clear = useAuth((s) => s.clear);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !menuRef.current?.contains(e.target)) setOpen(false);
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', close);
    };
  }, [open]);

  const logout = async () => {
    try { await api.post('/auth/logout'); } catch { /* ignore */ }
    clear();
    navigate('/');
  };

  const items = [
    { to: '/profile', icon: 'user', label: 'My profile' },
    { to: '/dashboard', icon: 'layout', label: 'Dashboard' },
  ];

  return (
    <motion.header
      initial={{ y: -60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
      className="sticky top-0 z-30 border-b hairline bg-cream-100/75 backdrop-blur-xl"
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
        <div className="flex items-center gap-6">
          <Logo to="/dashboard" />
          {children}
        </div>
        <div ref={menuRef} className="relative">
          <button
            onClick={() => setOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={open}
            className={cx('flex items-center gap-2.5 rounded-full border py-1 pl-1 pr-3 transition', open ? 'border-ink-900 bg-cream-50' : 'hairline bg-cream-50 hover:border-ink-900/30')}
          >
            <Avatar name={user?.name} className="h-8 w-8 text-[11px]" />
            <span className="hidden text-sm font-medium text-ink-700 sm:inline">{user?.name?.split(' ')[0]}</span>
            <motion.span animate={{ rotate: open ? 180 : 0 }} className="text-ink-400">
              <Icon name="arrowDown" className="h-3.5 w-3.5" />
            </motion.span>
          </button>
          <AnimatePresence>
            {open && (
              <motion.div
                role="menu"
                initial={{ opacity: 0, y: -8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.97 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className="absolute right-0 mt-2 w-64 origin-top-right overflow-hidden rounded-3xl border hairline bg-cream-50 p-2 shadow-[0_30px_60px_-25px_rgba(15,17,14,0.45)]"
              >
                <div className="flex items-center gap-3 rounded-2xl bg-ink-900 p-3 text-cream-50">
                  <Avatar name={user?.name} tone="sage" className="h-10 w-10 text-xs" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{user?.name}</p>
                    <p className="truncate text-xs text-cream-50/55">{user?.email}</p>
                  </div>
                </div>
                <div className="mt-2 space-y-0.5">
                  {items.map((it, i) => (
                    <motion.div key={it.to} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.04 * (i + 1) }}>
                      <Link to={it.to} role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium text-ink-700 transition hover:bg-ink-900/5 hover:text-ink-900">
                        <Icon name={it.icon} className="h-4 w-4 text-ink-400" /> {it.label}
                      </Link>
                    </motion.div>
                  ))}
                  <div className="my-1 h-px bg-ink-900/[0.06]" />
                  <button role="menuitem" onClick={logout} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium text-ink-700 transition hover:bg-ink-900 hover:text-cream-50">
                    <Icon name="logout" className="h-4 w-4" /> Log out
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.header>
  );
}

export function EmptyState({ icon = 'sparkle', title, text, action }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card flex flex-col items-center px-6 py-16 text-center">
      <div className="relative">
        <span className="absolute inset-0 animate-pulse-ring rounded-2xl bg-sage-300" />
        <div className="relative grid h-16 w-16 animate-float place-items-center rounded-2xl bg-ink-900 text-sage-300">
          <Icon name={icon} className="h-7 w-7" />
        </div>
      </div>
      <h3 className="mt-6 text-xl font-semibold">{title}</h3>
      {text && <p className="mt-1.5 max-w-sm text-ink-500">{text}</p>}
      {action && <div className="mt-7">{action}</div>}
    </motion.div>
  );
}

export function Toggle({ checked, onChange, label, description, dark = false }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-3">
      <span>
        <span className={cx('block text-sm font-semibold', dark ? 'text-cream-50' : 'text-ink-900')}>{label}</span>
        {description && <span className={cx('mt-0.5 block text-xs', dark ? 'text-cream-50/50' : 'text-ink-400')}>{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx('relative mt-0.5 flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-300', checked ? 'justify-end bg-ink-900' : 'justify-start bg-ink-900/15')}
      >
        <motion.span layout transition={{ type: 'spring', stiffness: 600, damping: 32 }} className={cx('h-5 w-5 rounded-full shadow-sm', checked ? 'bg-sage-400' : 'bg-cream-50')} />
      </button>
    </label>
  );
}
