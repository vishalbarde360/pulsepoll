// Full-width shell for every host page: header on top, sidebar on the left,
// page content filling the rest of the screen (no empty gutters).
import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api } from '../lib/api';
import { useAuth } from '../store/authStore';
import { cleanCode, cx } from '../lib/utils';
import { HostHeader, Avatar } from './ui';
import Icon from './Icon';
import { Backdrop } from './fx';

const NAV = [
  { to: '/dashboard', icon: 'layout', label: 'Dashboard', end: true },
  { to: '/dashboard?new=1', icon: 'plus', label: 'New session', match: false },
  { to: '/profile', icon: 'user', label: 'My profile' },
];

function Sidebar() {
  const user = useAuth((s) => s.user);
  const clear = useAuth((s) => s.clear);
  const navigate = useNavigate();
  const [code, setCode] = useState('');

  const logout = async () => {
    try { await api.post('/auth/logout'); } catch { /* ignore */ }
    clear();
    navigate('/');
  };

  return (
    <motion.aside
      initial={{ opacity: 0, x: -24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
      className="sticky top-20 hidden h-[calc(100vh-6rem)] w-64 shrink-0 flex-col gap-5 xl:flex"
    >
      <nav className="neu flex flex-col gap-1.5 rounded-[1.75rem] p-3" aria-label="Main">
        <p className="eyebrow px-3 pb-1 pt-2">Menu</p>
        {NAV.map((item, i) => (
          <motion.div key={item.to} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.06 }}>
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cx(
                  'flex items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-semibold transition-all duration-300',
                  isActive && item.match !== false ? 'neu-inset text-sage-700' : 'text-ink-600 hover:text-ink-900 hover:shadow-[4px_4px_10px_var(--neu-dark),-4px_-4px_10px_var(--neu-light)]'
                )
              }
            >
              <Icon name={item.icon} className="h-[18px] w-[18px]" />
              {item.label}
            </NavLink>
          </motion.div>
        ))}
        <a href="/join" target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-semibold text-ink-600 transition-all duration-300 hover:text-ink-900 hover:shadow-[4px_4px_10px_var(--neu-dark),-4px_-4px_10px_var(--neu-light)]">
          <Icon name="ticket" className="h-[18px] w-[18px]" /> Join as audience
          <Icon name="arrowUpRight" className="ml-auto h-3.5 w-3.5 text-ink-300" />
        </a>
      </nav>

      <form
        className="neu rounded-[1.75rem] p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === 6) window.open(`/join/${code}`, '_blank', 'noopener');
        }}
      >
        <p className="text-sm font-semibold">Test as a participant</p>
        <p className="mt-0.5 text-xs text-ink-400">Open your live session like your audience sees it.</p>
        <div className="neu-inset mt-3 flex items-center gap-1 rounded-full p-1 pl-4">
          <input
            aria-label="Join code"
            className="w-full bg-transparent font-data text-sm font-semibold uppercase tracking-[0.2em] outline-none placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-ink-300"
            placeholder="Code"
            value={code}
            onChange={(e) => setCode(cleanCode(e.target.value))}
          />
          <button className="btn btn-primary min-h-9 px-3" disabled={code.length !== 6} aria-label="Open">
            <Icon name="arrowRight" className="h-4 w-4" />
          </button>
        </div>
      </form>

      <div className="neu rounded-[1.75rem] p-4">
        <p className="flex items-center gap-2 text-sm font-semibold"><Icon name="zap" className="h-4 w-4 text-sage-600" /> Presenter shortcuts</p>
        <ul className="mt-3 space-y-2 text-xs text-ink-500">
          {[['Space', 'Open / close voting'], ['R', 'Reveal results'], ['→ ←', 'Next / previous'], ['F', 'Fullscreen']].map(([k, t]) => (
            <li key={k} className="flex items-center justify-between gap-2">
              <span>{t}</span>
              <kbd className="neu-inset-sm rounded-lg px-2 py-0.5 font-data text-[10px] font-semibold text-ink-700">{k}</kbd>
            </li>
          ))}
        </ul>
      </div>

      <div className="neu mt-auto flex items-center gap-3 rounded-[1.75rem] p-3">
        <Avatar name={user?.name} src={user?.avatar} className="h-10 w-10 text-xs" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{user?.name}</p>
          <p className="truncate text-xs text-ink-400">{user?.role || 'Host'}</p>
        </div>
        <button onClick={logout} className="neu-sm neu-press grid h-9 w-9 place-items-center rounded-full text-ink-500 hover:text-ink-900" aria-label="Log out" title="Log out">
          <Icon name="logout" className="h-4 w-4" />
        </button>
      </div>
    </motion.aside>
  );
}

export default function HostLayout({ children, headerContent }) {
  return (
    <div className="relative min-h-screen">
      <Backdrop glow={false} />
      <HostHeader>{headerContent}</HostHeader>
      <div className="flex w-full gap-6 px-4 sm:px-6 lg:px-8">
        <Sidebar />
        <main className="min-w-0 flex-1 py-8">{children}</main>
      </div>
    </div>
  );
}
