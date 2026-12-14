import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../store/authStore';
import { StatusChip, Spinner, Toast, FullPageSpinner, ErrorNote, Avatar } from '../components/ui';
import Icon from '../components/Icon';
import HostLayout from '../components/HostLayout';
import { AnimatedNumber, Reveal, Spotlight, fadeUp, stagger } from '../components/fx';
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

  // Keep the header, sidebar and this page in sync after any profile change.
  const onUserChange = (u, token) => {
    setAuth(u, token || useAuth.getState().accessToken);
    setData((d) => ({ ...d, user: u }));
  };

  if (error && !data) {
    return (
      <HostLayout>
        <div className="mx-auto max-w-md py-20">
          <ErrorNote>{error}</ErrorNote>
          <button className="btn btn-primary mt-6" onClick={() => { setError(''); load(); }}>Try again</button>
        </div>
      </HostLayout>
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
    <HostLayout headerContent={<><Link to="/dashboard" className="hidden items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-ink-900 sm:flex">
          <Icon name="arrowLeft" className="h-4 w-4" /> Dashboard
        </Link></>}>
      <div className="w-full">
        {/* Identity banner */}
        <motion.section
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
          className="neu-lg relative overflow-hidden rounded-[2rem] p-8 text-ink-900 sm:p-10"
        >
                    <div className="neu-inset absolute -right-24 -top-24 h-72 w-72 rounded-full" />
          <div className="relative flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-6">
              <div className="relative">
                <span className="absolute inset-0 animate-pulse-ring rounded-full bg-sage-400" />
                <motion.div initial={{ scale: 0.6, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 14, delay: 0.2 }}>
                  <PhotoPicker user={user} size="h-28 w-28 text-3xl" onChange={onUserChange} onError={(m) => setToast({ message: m, tone: 'error' })} />
                </motion.div>
              </div>
              <div>
                <p className="eyebrow">Host profile</p>
                <h1 className="mt-2 text-4xl font-semibold leading-tight sm:text-5xl">{user.name}</h1>
                {(user.role || user.organization) && (
                  <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-base font-medium text-sage-700">
                    {user.role && <span className="flex items-center gap-1.5"><Icon name="briefcase" className="h-4 w-4" /> {user.role}</span>}
                    {user.organization && <span className="flex items-center gap-1.5"><Icon name="building" className="h-4 w-4" /> {user.organization}</span>}
                  </p>
                )}
                {user.bio && <p className="mt-3 max-w-xl text-ink-600">{user.bio}</p>}
                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-500">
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

          <div className="relative mt-10 grid grid-cols-3 gap-4">
            {[['Drafts', stats.draft], ['Live now', stats.live], ['Completed', stats.ended]].map(([label, v], i) => (
              <div key={label} className="neu-inset rounded-2xl px-5 py-4">
                <p className="flex items-center gap-2 text-xs text-ink-500">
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
                  {[['Completed', stats.ended, 'bg-gradient-to-r from-sage-700 to-sage-500'], ['Live', stats.live, 'bg-gradient-to-r from-sage-500 to-sage-300'], ['Draft', stats.draft, 'bg-ink-300']].map(([label, v, color]) => (
                    <div key={label}>
                      <div className="mb-1.5 flex justify-between text-sm">
                        <span className="text-ink-600">{label}</span>
                        <span className="font-data font-semibold">{v}</span>
                      </div>
                      <div className="neu-inset-sm h-3.5 overflow-hidden rounded-full p-[3px]">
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
              <Spotlight className="neu-sage flex-1 rounded-3xl">
                <div className="p-7">
                  <Icon name="trophy" className="h-6 w-6" />
                  <p className="mt-5 text-sm text-cream-50/70">Biggest audience</p>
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

        {/* Achievements */}
        <Reveal className="mt-6">
          <Achievements stats={stats} />
        </Reveal>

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
              <p className="mt-6 rounded-2xl neu-inset-sm px-5 py-8 text-center text-ink-500">No sessions yet. Create one from your dashboard.</p>
            ) : (
              <ul className="mt-5 divide-y divide-ink-900/[0.06]">
                {recent.map((s, i) => {
                  const to = s.status === 'live' ? `/sessions/${s.id}/present` : s.status === 'ended' ? `/sessions/${s.id}/summary` : `/sessions/${s.id}/edit`;
                  return (
                    <motion.li key={s.id} initial={{ opacity: 0, x: -12 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06 }}>
                      <Link to={to} className="group neu-press flex items-center gap-4 rounded-2xl px-3 py-4 transition hover:shadow-[4px_4px_10px_var(--neu-dark),-4px_-4px_10px_var(--neu-light)]">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl neu-inset-sm font-data text-sm font-semibold text-ink-600 transition group-hover:text-sage-700">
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
                onUserChange(u, token);
                setToast({ message });
              }}
              onError={(m) => setToast({ message: m, tone: 'error' })}
            />
          </Reveal>
        </div>
      </div>
      <Toast message={toast?.message} tone={toast?.tone} onDone={() => setToast(null)} />
    </HostLayout>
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
                <motion.span initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="neu-sage rounded-full px-2.5 py-0.5 font-data text-xs font-semibold">
                  {m.count}
                </motion.span>
              )}
            </AnimatePresence>
            <motion.div
              className={cx('w-full rounded-2xl', last ? 'neu-sage' : hover === i ? 'bg-gradient-to-t from-sage-500 to-sage-300 shadow-[4px_4px_10px_var(--neu-dark),-4px_-4px_10px_var(--neu-light)]' : 'neu-sm')}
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

function AccountSettings({ user, onSaved, onError }) {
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
              {tab === k && <motion.span layoutId="settings-tab" className="neu-sage absolute inset-x-2 bottom-0 h-1 rounded-full" />}
            </button>
          ))}
        </div>
      </div>
      <div className="p-7">
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25 }}>
            {tab === 'profile' ? <ProfileForm user={user} onSaved={onSaved} onError={onError} /> : <PasswordForm onSaved={onSaved} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

const BIO_MAX = 200;

function ProfileForm({ user, onSaved, onError }) {
  const initial = { name: user.name, role: user.role || '', organization: user.organization || '', bio: user.bio || '' };
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const changes = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()]).filter(([k, v]) => v !== (initial[k] || '').trim()));
  const valid = form.name.trim().length >= 2;
  const dirty = Object.keys(changes).length > 0;

  const save = async (e) => {
    e.preventDefault();
    if (!dirty || !valid) return;
    setBusy(true);
    setError('');
    try {
      const { data } = await api.patch('/auth/me', changes);
      onSaved(data.user, data.accessToken, 'Profile updated');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <form onSubmit={save} className="grid gap-10 lg:grid-cols-[260px_1fr]">
      <div className="flex flex-col items-center text-center">
        <PhotoPicker user={user} size="h-36 w-36 text-4xl" onChange={(u) => onSaved(u, null, u.avatar ? 'Photo updated' : 'Photo removed')} onError={onError} showActions />
        <p className="mt-4 text-xs text-ink-400">JPG, PNG or WebP. We crop it to a square and resize it to 256 px.</p>
      </div>
      <div className="grid max-w-3xl gap-5 md:grid-cols-2">
        <div>
          <label className="label" htmlFor="p-name">Display name</label>
          <input id="p-name" className="input" maxLength={80} value={form.name} onChange={set('name')} />
        </div>
        <div>
          <label className="label" htmlFor="p-email">Email</label>
          <div className="relative">
            <input id="p-email" className="input cursor-not-allowed pr-11 text-ink-500" value={user.email} readOnly />
            <Icon name="lock" className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-300" />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="p-role">Role</label>
          <div className="relative">
            <Icon name="briefcase" className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-400" />
            <input id="p-role" className="input pl-11" maxLength={60} placeholder="e.g. Teacher, Product Manager" value={form.role} onChange={set('role')} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="p-org">Organisation</label>
          <div className="relative">
            <Icon name="building" className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-400" />
            <input id="p-org" className="input pl-11" maxLength={80} placeholder="School, company or community" value={form.organization} onChange={set('organization')} />
          </div>
        </div>
        <div className="md:col-span-2">
          <label className="label" htmlFor="p-bio">Short bio</label>
          <textarea id="p-bio" className="input min-h-28 resize-none" maxLength={BIO_MAX} placeholder="A line or two about you and the sessions you run" value={form.bio} onChange={set('bio')} />
          <div className="mt-2 flex items-center gap-3">
            <div className="neu-inset-sm h-2 flex-1 overflow-hidden rounded-full p-[2px]">
              <motion.div className="h-full rounded-full bg-gradient-to-r from-sage-700 to-sage-400" animate={{ width: `${(form.bio.length / BIO_MAX) * 100}%` }} />
            </div>
            <span className="font-data text-xs text-ink-400">{form.bio.length}/{BIO_MAX}</span>
          </div>
        </div>
        {error && <div className="md:col-span-2"><ErrorNote>{error}</ErrorNote></div>}
        <div className="flex gap-2 md:col-span-2">
          <button className="btn btn-primary" disabled={!dirty || !valid || busy}>{busy ? <Spinner className="h-4 w-4" /> : <Icon name="check" className="h-4 w-4" />} Save changes</button>
          {dirty && <button type="button" className="btn btn-ghost" onClick={() => setForm(initial)}>Reset</button>}
        </div>
      </div>
    </form>
  );
}

/* ---------- Profile photo: pick, crop to square, resize, upload ---------- */

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that image')); };
    img.src = url;
  });
}

async function toSquareDataUrl(file, size = 256) {
  const img = await loadImage(file);
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const sx = (img.naturalWidth - side) / 2;
  const sy = (img.naturalHeight - side) / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#E9E6DE';
  ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
  // Step quality down until it comfortably fits the server limit.
  for (const q of [0.88, 0.8, 0.7, 0.6, 0.5]) {
    const url = canvas.toDataURL('image/jpeg', q);
    if (url.length < 110000) return url;
  }
  throw new Error('Photo is too detailed, please try another one');
}

function PhotoPicker({ user, size, onChange, onError, showActions = false }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);

  const upload = async (file) => {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return onError?.('Please choose a JPG, PNG or WebP image');
    if (file.size > 10 * 1024 * 1024) return onError?.('Please choose an image under 10 MB');
    setBusy(true);
    try {
      const avatar = await toSquareDataUrl(file);
      const { data } = await api.put('/auth/avatar', { avatar });
      onChange(data.user);
    } catch (err) {
      onError?.(errorMessage(err, err.message));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      const { data } = await api.delete('/auth/avatar');
      onChange(data.user);
    } catch (err) {
      onError?.(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col items-center">
      <div
        className={cx('group relative rounded-full p-1.5 transition', dragging ? 'neu-inset' : 'neu')}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); upload(e.dataTransfer.files?.[0]); }}
      >
        <AnimatePresence mode="wait">
          <motion.div key={user.avatar || 'initials'} initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.85 }} transition={{ duration: 0.3 }}>
            <Avatar name={user.name} src={user.avatar} tone="sage" className={size} />
          </motion.div>
        </AnimatePresence>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          aria-label={user.avatar ? 'Change profile photo' : 'Add profile photo'}
          className="absolute inset-1.5 grid place-items-center rounded-full bg-ink-950/0 text-transparent transition group-hover:bg-ink-950/45 group-hover:text-cream-50"
        >
          <span className="flex flex-col items-center gap-1 text-xs font-semibold">
            <Icon name="camera" className="h-6 w-6" />
            {user.avatar ? 'Change' : 'Add photo'}
          </span>
        </button>
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          aria-label="Upload photo"
          className="neu-sage absolute bottom-1 right-1 grid h-10 w-10 place-items-center rounded-full"
        >
          {busy ? <Spinner className="h-4 w-4" /> : <Icon name="camera" className="h-[18px] w-[18px]" />}
        </motion.button>
        <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
      </div>
      {showActions && (
        <div className="mt-5 flex gap-2">
          <button type="button" className="btn btn-secondary min-h-10 px-4" onClick={() => inputRef.current?.click()} disabled={busy}>
            <Icon name="camera" className="h-4 w-4" /> {user.avatar ? 'Change photo' : 'Upload photo'}
          </button>
          {user.avatar && (
            <button type="button" className="btn btn-ghost min-h-10 px-4" onClick={remove} disabled={busy}>
              <Icon name="trash" className="h-4 w-4" /> Remove
            </button>
          )}
        </div>
      )}
      {showActions && <p className="mt-3 text-xs text-ink-400">or drag an image onto the photo</p>}
    </div>
  );
}

/* ---------- Achievements ---------- */

function Achievements({ stats }) {
  const list = [
    { icon: 'sparkle', title: 'First steps', text: 'Create your first session', value: stats.sessions, goal: 1 },
    { icon: 'play', title: 'Went live', text: 'Run a session live', value: stats.live + stats.ended, goal: 1 },
    { icon: 'help', title: 'Question master', text: 'Write 25 questions', value: stats.questions, goal: 25 },
    { icon: 'users', title: 'Crowd pleaser', text: 'Reach 50 participants', value: stats.participants, goal: 50 },
    { icon: 'chart', title: 'Vote magnet', text: 'Collect 100 votes', value: stats.votes, goal: 100 },
    { icon: 'message', title: 'Curious crowd', text: 'Receive 10 audience questions', value: stats.qnaItems, goal: 10 },
  ];
  const unlocked = list.filter((a) => a.value >= a.goal).length;
  return (
    <div className="card p-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Achievements</p>
          <h2 className="mt-2 text-xl font-semibold">Milestones</h2>
        </div>
        <span className="neu-inset-sm rounded-full px-3 py-1 font-data text-sm font-semibold text-sage-700">{unlocked} / {list.length} unlocked</span>
      </div>
      <motion.div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6" variants={stagger(0.06)} initial="hidden" whileInView="show" viewport={{ once: true }}>
        {list.map((a) => {
          const done = a.value >= a.goal;
          const pct = Math.min(100, (a.value / a.goal) * 100);
          return (
            <motion.div key={a.title} variants={fadeUp} whileHover={{ y: -3 }} className={cx('rounded-3xl p-5', done ? 'neu' : 'neu-inset')}>
              <div className="flex items-center justify-between">
                <span className={cx('grid h-11 w-11 place-items-center rounded-2xl', done ? 'neu-sage' : 'neu-sm text-ink-300')}>
                  <Icon name={a.icon} className="h-5 w-5" />
                </span>
                {done ? <Icon name="award" className="h-5 w-5 text-sage-600" /> : <Icon name="lock" className="h-4 w-4 text-ink-300" />}
              </div>
              <p className={cx('mt-4 font-semibold', !done && 'text-ink-500')}>{a.title}</p>
              <p className="mt-0.5 text-xs text-ink-400">{a.text}</p>
              <div className="mt-4 flex items-center gap-2">
                <div className="neu-inset-sm h-2 flex-1 overflow-hidden rounded-full p-[2px]">
                  <motion.div className="h-full rounded-full bg-gradient-to-r from-sage-700 to-sage-400" initial={{ width: 0 }} whileInView={{ width: `${pct}%` }} viewport={{ once: true }} transition={{ duration: 1, ease: [0.2, 0.8, 0.2, 1] }} />
                </div>
                <span className="font-data text-[11px] text-ink-400">{Math.min(a.value, a.goal)}/{a.goal}</span>
              </div>
            </motion.div>
          );
        })}
      </motion.div>
    </div>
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
        <div className="grid h-12 w-12 place-items-center rounded-2xl neu-sm text-sage-700"><Icon name="shield" /></div>
        <p className="mt-4">Use at least 8 characters. Changing your password signs you out on every other device.</p>
      </div>
      <div className="max-w-lg space-y-5">
        {field('currentPassword', 'Current password', 'current-password')}
        <div>
          {field('newPassword', 'New password', 'new-password')}
          <div className="mt-2.5 flex gap-1.5" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="neu-inset-sm h-2 flex-1 overflow-hidden rounded-full">
                <motion.span className={cx('block h-full rounded-full', strength >= 3 ? 'bg-sage-500' : 'bg-ink-500')} animate={{ width: i < strength ? '100%' : '0%' }} transition={{ duration: 0.4 }} />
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
