import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../store/authStore';
import { HostHeader, StatusChip, Spinner, Toast, FullPageSpinner, ErrorNote, Avatar } from '../components/ui';
import Icon from '../components/Icon';
import { Backdrop, AnimatedNumber, Reveal, Spotlight, fadeUp, stagger } from '../components/fx';
import { formatDate, cx } from '../lib/utils';

function memberFor(date) {
  if (!date) return '';
  const days = Math.max(1, Math.round((Date.now() - new Date(date).getTime()) / 864e5));
  if (days < 30) return `${days} day${days === 1 ? '' : 's'}`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months} month${months === 1 ? '' : 's'}`;
  const years = Math.round(months / 12);
  return `${years} year${years === 1 ? '' : 's'}`;
}

export default function Profile() {
  const setAuth = useAuth((s) => s.setAuth);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const settingsRef = useRef(null);

  const load = () =>
    api
      .get('/auth/profile')
      .then(({ data }) => setData(data))
      .catch((err) => setError(errorMessage(err, 'Could not load your profile')));

  useEffect(() => { load(); }, []);

  if (error && !data) {
    return (
      <div className="relative min-h-screen">
        <Backdrop glow={false} />
        <HostHeader />
        <main className="mx-auto max-w-md px-5 py-20">
          <ErrorNote>{error}</ErrorNote>
          <button className="btn btn-primary mt-6" onClick={() => { setError(''); load(); }}>Try again</button>
        </main>
      </div>
    );
  }
  if (!data) return <FullPageSpinner label="Loading profile" />;

  const { user, stats, activity, recent } = data;
  const tiles = [
    { label: 'Sessions created', v: stats.sessions, icon: 'layers' },
    { label: 'People reached', v: stats.participants, icon: 'users' },
    { label: 'Votes collected', v: stats.votes, icon: 'chart' },
    { label: 'Questions asked', v: stats.questions, icon: 'help' },
    { label: 'Audience questions', v: stats.qnaItems, icon: 'message' },
    { label: 'Avg. people / session', v: stats.avgParticipants, icon: 'target' },
  ];

  return (
    <div className="relative min-h-screen">
      <Backdrop glow={false} />
      <HostHeader>
        <Link to="/dashboard" className="hidden items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-ink-900 sm:flex">
          <Icon name="arrowLeft" className="h-4 w-4" /> Dashboard
        </Link>
      </HostHeader>

      <main className="mx-auto max-w-6xl px-5 py-10">
        {/* Identity banner */}
        <motion.section
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
          className="relative overflow-hidden rounded-[2rem] bg-ink-900 p-8 text-cream-50 sm:p-10"
        >
          <div className="absolute inset-0 bg-grid-dark [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_70%)]" />
          <div className="absolute -right-24 -top-24 h-80 w-80 animate-glow rounded-full bg-sage-500/25 blur-3xl" />
          <div className="relative flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-6">
              <div className="relative">
                <span className="absolute inset-0 animate-pulse-ring rounded-full bg-sage-400" />
                <motion.div initial={{ scale: 0.6, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 14, delay: 0.2 }}>
                  <Avatar name={user.name} tone="sage" className="relative h-24 w-24 text-3xl" />
                </motion.div>
              </div>
              <div>
                <p className="eyebrow !text-cream-50/45">Host profile</p>
                <h1 className="mt-2 text-4xl font-semibold leading-tight sm:text-5xl">{user.name}</h1>
                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-cream-50/60">
                  <span className="flex items-center gap-1.5"><Icon name="mail" className="h-4 w-4" /> {user.email}</span>
                  <span className="flex items-center gap-1.5"><Icon name="calendar" className="h-4 w-4" /> Joined {formatDate(user.createdAt)}</span>
                  <span className="flex items-center gap-1.5"><Icon name="clock" className="h-4 w-4" /> Member for {memberFor(user.createdAt)}</span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-glass" onClick={() => settingsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
                <Icon name="edit" className="h-4 w-4" /> Edit profile
              </button>
              <Link to="/dashboard" className="btn btn-accent"><Icon name="plus" className="h-4 w-4" /> New session</Link>
            </div>
          </div>

          <div className="relative mt-10 grid grid-cols-3 gap-px overflow-hidden rounded-2xl border border-cream-50/10 bg-cream-50/10">
            {[['Drafts', stats.draft], ['Live now', stats.live], ['Completed', stats.ended]].map(([label, v], i) => (
              <div key={label} className="bg-ink-900 px-5 py-4">
                <p className="flex items-center gap-2 text-xs text-cream-50/50">
                  {i === 1 && v > 0 && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sage-400" />}
                  {label}
                </p>
                <p className="mt-1 font-data text-2xl font-semibold"><AnimatedNumber value={v} /></p>
              </div>
            ))}
          </div>
        </motion.section>

        {/* Lifetime stats */}
        <motion.div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6" variants={stagger(0.06, 0.25)} initial="hidden" animate="show">
          {tiles.map((t) => (
            <motion.div key={t.label} variants={fadeUp} whileHover={{ y: -4 }} className="card p-5">
              <Icon name={t.icon} className="h-5 w-5 text-sage-600" />
              <p className="mt-5 font-data text-3xl font-semibold tracking-tight"><AnimatedNumber value={t.v} /></p>
              <p className="mt-1 text-xs text-ink-500">{t.label}</p>
            </motion.div>
          ))}
        </motion.div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          {/* Activity */}
          <Reveal>
            <div className="card h-full p-7">
              <div className="flex items-center justify-between">
                <div>
                  <p className="eyebrow">Activity</p>
                  <h2 className="mt-2 text-xl font-semibold">Sessions in the last 6 months</h2>
                </div>
                <span className="font-data text-sm text-ink-400">{activity.reduce((a, m) => a + m.count, 0)} total</span>
              </div>
              <ActivityChart activity={activity} />
            </div>
          </Reveal>

          {/* Breakdown + highlight */}
          <Reveal delay={0.1}>
            <div className="flex h-full flex-col gap-6">
              <div className="card p-7">
                <p className="eyebrow">Breakdown</p>
                <h2 className="mt-2 text-xl font-semibold">Where your sessions are</h2>
                <div className="mt-6 space-y-4">
                  {[['Completed', stats.ended, 'bg-ink-900'], ['Live', stats.live, 'bg-sage-400'], ['Draft', stats.draft, 'bg-ink-900/20']].map(([label, v, color]) => (
                    <div key={label}>
                      <div className="mb-1.5 flex justify-between text-sm">
                        <span className="text-ink-600">{label}</span>
                        <span className="font-data font-semibold">{v}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-ink-900/[0.06]">
                        <motion.div
                          className={cx('h-full rounded-full', color)}
                          initial={{ width: 0 }}
                          whileInView={{ width: `${stats.sessions ? (v / stats.sessions) * 100 : 0}%` }}
                          viewport={{ once: true }}
                          transition={{ duration: 1, ease: [0.2, 0.8, 0.2, 1] }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <Spotlight className="flex-1 rounded-3xl bg-sage-400 text-ink-950">
                <div className="p-7">
                  <Icon name="trophy" className="h-6 w-6" />
                  <p className="mt-5 text-sm text-ink-800/70">Biggest audience</p>
                  {stats.biggestSession ? (
                    <>
                      <p className="mt-1 line-clamp-2 text-xl font-semibold">{stats.biggestSession.title}</p>
                      <p className="mt-1 font-data text-3xl font-semibold"><AnimatedNumber value={stats.biggestSession.n} /> <span className="text-base font-medium">people</span></p>
                    </>
                  ) : (
                    <p className="mt-1 text-lg font-semibold">Run your first live session to see it here.</p>
                  )}
                </div>
              </Spotlight>
            </div>
          </Reveal>
        </div>

        {/* Recent sessions */}
        <Reveal className="mt-6">
          <div className="card p-7">
            <div className="flex items-center justify-between">
              <div>
                <p className="eyebrow">Recent</p>
                <h2 className="mt-2 text-xl font-semibold">Latest sessions</h2>
              </div>
              <Link to="/dashboard" className="flex items-center gap-1.5 text-sm font-semibold text-ink-700 hover:text-ink-900">View all <Icon name="arrowRight" className="h-4 w-4" /></Link>
            </div>
            {recent.length === 0 ? (
              <p className="mt-6 rounded-2xl bg-ink-900/[0.04] px-5 py-8 text-center text-ink-500">No sessions yet. Create one from your dashboard.</p>
            ) : (
              <ul className="mt-5 divide-y divide-ink-900/[0.06]">
                {recent.map((s, i) => {
                  const to = s.status === 'live' ? `/sessions/${s.id}/present` : s.status === 'ended' ? `/sessions/${s.id}/summary` : `/sessions/${s.id}/edit`;
                  return (
                    <motion.li key={s.id} initial={{ opacity: 0, x: -12 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06 }}>
                      <Link to={to} className="group flex items-center gap-4 rounded-2xl px-2 py-4 transition hover:bg-ink-900/[0.03]">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-ink-900/[0.05] font-data text-sm font-semibold text-ink-600 transition group-hover:bg-ink-900 group-hover:text-sage-300">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold">{s.title}</p>
                          <p className="mt-0.5 text-xs text-ink-400">{formatDate(s.createdAt)} · {s.participantCount} participants</p>
                        </div>
                        <StatusChip status={s.status} />
                        <Icon name="arrowUpRight" className="h-4 w-4 text-ink-300 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink-900" />
                      </Link>
                    </motion.li>
                  );
                })}
              </ul>
            )}
          </div>
        </Reveal>

        {/* Account settings */}
        <div ref={settingsRef} className="scroll-mt-24">
          <Reveal className="mt-6">
            <AccountSettings
              user={user}
              onSaved={(u, token, message) => {
                setAuth(u, token);
                setData((d) => ({ ...d, user: u }));
                setToast({ message });
              }}
            />
          </Reveal>
        </div>
      </main>
      <Toast message={toast?.message} tone={toast?.tone} onDone={() => setToast(null)} />
    </div>
  );
}

function ActivityChart({ activity }) {
  const max = Math.max(1, ...activity.map((m) => m.count));
  const [hover, setHover] = useState(null);
  return (
    <div className="mt-8 flex h-56 items-end gap-3">
      {activity.map((m, i) => {
        const last = i === activity.length - 1;
        return (
          <div key={m.label} className="flex h-full flex-1 flex-col items-center justify-end gap-2" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <AnimatePresence>
              {(hover === i || (hover === null && last)) && (
                <motion.span initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-full bg-ink-900 px-2.5 py-0.5 font-data text-xs font-semibold text-cream-50">
                  {m.count}
                </motion.span>
              )}
            </AnimatePresence>
            <motion.div
              className={cx('w-full rounded-2xl', last ? 'bg-ink-900' : hover === i ? 'bg-sage-500' : 'bg-sage-300')}
              initial={{ height: 0 }}
              whileInView={{ height: `${Math.max(4, (m.count / max) * 100)}%` }}
              viewport={{ once: true }}
              transition={{ duration: 0.9, delay: i * 0.07, ease: [0.2, 0.8, 0.2, 1] }}
            />
            <span className={cx('text-xs', last ? 'font-semibold text-ink-900' : 'text-ink-400')}>{m.label}</span>
          </div>
        );
      })}
    </div>
  );
}

function AccountSettings({ user, onSaved }) {
  const [tab, setTab] = useState('profile');
  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b hairline px-7 pt-7">
        <div className="pb-5">
          <p className="eyebrow">Account</p>
          <h2 className="mt-2 text-xl font-semibold">Settings</h2>
        </div>
        <div className="flex gap-1 self-end" role="tablist">
          {[['profile', 'Profile', 'user'], ['security', 'Security', 'lock']].map(([k, label, icon]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cx('relative flex items-center gap-2 px-4 pb-4 text-sm font-semibold transition', tab === k ? 'text-ink-900' : 'text-ink-400 hover:text-ink-700')}>
              <Icon name={icon} className="h-4 w-4" /> {label}
              {tab === k && <motion.span layoutId="settings-tab" className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-ink-900" />}
            </button>
          ))}
        </div>
      </div>
      <div className="p-7">
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25 }}>
            {tab === 'profile' ? <ProfileForm user={user} onSaved={onSaved} /> : <PasswordForm onSaved={onSaved} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function ProfileForm({ user, onSaved }) {
  const [name, setName] = useState(user.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const changed = name.trim() !== user.name && name.trim().length >= 2;

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { data } = await api.patch('/auth/me', { name: name.trim() });
      onSaved(data.user, data.accessToken, 'Profile updated');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="grid gap-8 md:grid-cols-[220px_1fr]">
      <div className="flex flex-col items-center text-center">
        <motion.div key={name} initial={{ scale: 0.9 }} animate={{ scale: 1 }}>
          <Avatar name={name || user.name} className="h-24 w-24 text-3xl" />
        </motion.div>
        <p className="mt-3 text-xs text-ink-400">Your initials are used as your avatar.</p>
      </div>
      <div className="max-w-lg space-y-5">
        <div>
          <label className="label" htmlFor="p-name">Display name</label>
          <input id="p-name" className="input" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="p-email">Email</label>
          <div className="relative">
            <input id="p-email" className="input cursor-not-allowed bg-ink-900/[0.03] pr-11 text-ink-500" value={user.email} readOnly />
            <Icon name="lock" className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-300" />
          </div>
          <p className="mt-1.5 text-xs text-ink-400">Email is used to log in and cannot be changed here.</p>
        </div>
        {error && <ErrorNote>{error}</ErrorNote>}
        <div className="flex gap-2">
          <button className="btn btn-primary" disabled={!changed || busy}>{busy ? <Spinner className="h-4 w-4" /> : <Icon name="check" className="h-4 w-4" />} Save changes</button>
          {name !== user.name && <button type="button" className="btn btn-ghost" onClick={() => setName(user.name)}>Reset</button>}
        </div>
      </div>
    </form>
  );
}

function PasswordForm({ onSaved }) {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const strength = Math.min(4, Math.floor(form.newPassword.length / 3));
  const mismatch = form.confirm.length > 0 && form.confirm !== form.newPassword;
  const valid = form.currentPassword && form.newPassword.length >= 8 && form.confirm === form.newPassword;

  const save = async (e) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/auth/password', { currentPassword: form.currentPassword, newPassword: form.newPassword });
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
      onSaved(data.user, data.accessToken, 'Password changed. Other devices were signed out.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const field = (key, label, autoComplete) => (
    <div>
      <label className="label" htmlFor={`pw-${key}`}>{label}</label>
      <div className="relative">
        <Icon name="lock" className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-400" />
        <input id={`pw-${key}`} type="password" className="input pl-11" autoComplete={autoComplete} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
      </div>
    </div>
  );

  return (
    <form onSubmit={save} className="grid gap-8 md:grid-cols-[220px_1fr]">
      <div className="text-sm text-ink-500">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-ink-900 text-sage-300"><Icon name="shield" /></div>
        <p className="mt-4">Use at least 8 characters. Changing your password signs you out on every other device.</p>
      </div>
      <div className="max-w-lg space-y-5">
        {field('currentPassword', 'Current password', 'current-password')}
        <div>
          {field('newPassword', 'New password', 'new-password')}
          <div className="mt-2.5 flex gap-1.5" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-ink-900/10">
                <motion.span className={cx('block h-full rounded-full', strength >= 3 ? 'bg-sage-500' : 'bg-ink-900')} animate={{ width: i < strength ? '100%' : '0%' }} transition={{ duration: 0.4 }} />
              </span>
            ))}
          </div>
        </div>
        <div>
          {field('confirm', 'Confirm new password', 'new-password')}
          {mismatch && <p className="mt-1.5 text-xs font-semibold text-ink-900">Passwords do not match</p>}
        </div>
        {error && <ErrorNote>{error}</ErrorNote>}
        <button className="btn btn-primary" disabled={!valid || busy}>{busy ? <Spinner className="h-4 w-4" /> : <Icon name="lock" className="h-4 w-4" />} Update password</button>
      </div>
    </form>
  );
}
