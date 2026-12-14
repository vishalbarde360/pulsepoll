import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../store/authStore';
import { Logo, Spinner, ErrorNote } from '../components/ui';
import Icon from '../components/Icon';
import { AnimatedNumber, LiveDot, fadeUp, stagger } from '../components/fx';
import { cx } from '../lib/utils';

/* Right-hand panel: a calm, live product vignette */
function Showcase() {
  const [bars, setBars] = useState([62, 38, 84, 46, 70]);
  const [people, setPeople] = useState(96);
  useEffect(() => {
    const t = setInterval(() => {
      setBars((b) => b.map((v) => Math.max(18, Math.min(96, v + (Math.random() - 0.5) * 26))));
      setPeople((p) => (p > 180 ? 96 : p + Math.ceil(Math.random() * 3)));
    }, 1100);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="relative hidden overflow-hidden bg-ink-950 lg:block">
      <div className="absolute inset-0 bg-grid-dark [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
      <div className="absolute -right-32 -top-32 h-[32rem] w-[32rem] animate-glow rounded-full bg-sage-500/20 blur-3xl" />
      <div className="relative flex h-full flex-col justify-between p-14 text-cream-50">
        <div className="flex items-center gap-2 text-sm text-cream-50/50"><LiveDot /> Live preview</div>

        <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }} className="card-dark mx-auto w-full max-w-md p-7">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-cream-50/60">Team pulse · Q4</span>
            <span className="flex items-center gap-1.5 rounded-full bg-cream-50/[0.06] px-3 py-1 font-data text-xs">
              <Icon name="users" className="h-3.5 w-3.5" /> <AnimatedNumber value={people} />
            </span>
          </div>
          <div className="mt-8 flex h-44 items-end gap-3">
            {bars.map((h, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-2">
                <motion.div
                  className={cx('w-full rounded-xl', i === bars.indexOf(Math.max(...bars)) ? 'bg-sage-400' : 'bg-cream-50/15')}
                  animate={{ height: `${h}%` }}
                  transition={{ type: 'spring', stiffness: 80, damping: 16 }}
                />
                <span className="font-data text-[11px] text-cream-50/40">{i + 1}</span>
              </div>
            ))}
          </div>
        </motion.div>

        <div>
          <h2 className="max-w-md text-4xl font-semibold leading-tight">
            Engage any audience <span className="serif text-sage-300">in seconds.</span>
          </h2>
          <p className="mt-3 max-w-sm text-cream-50/50">Polls, word clouds and Q&amp;A that come alive on the big screen.</p>
        </div>
      </div>
    </div>
  );
}

function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen bg-cream-100 lg:grid-cols-[1fr_1.05fr]">
      <div className="relative flex flex-col px-6 py-8 sm:px-14">
        <Logo />
        <motion.div variants={stagger(0.08, 0.1)} initial="hidden" animate="show" className="my-auto w-full max-w-sm py-12">
          <motion.h1 variants={fadeUp} className="text-4xl font-semibold leading-tight">{title}</motion.h1>
          <motion.p variants={fadeUp} className="mt-2 text-ink-500">{subtitle}</motion.p>
          <motion.div variants={fadeUp} className="mt-10">{children}</motion.div>
          <motion.p variants={fadeUp} className="mt-8 text-sm text-ink-500">{footer}</motion.p>
        </motion.div>
        <p className="text-xs text-ink-400">Protected with encrypted passwords and short-lived sessions.</p>
      </div>
      <Showcase />
    </div>
  );
}

function useAuthSubmit(path) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const setAuth = useAuth((s) => s.setAuth);
  const navigate = useNavigate();
  const location = useLocation();
  const submit = async (body) => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post(path, body);
      setAuth(data.user, data.accessToken);
      navigate(location.state?.from || '/dashboard', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setAttempt((n) => n + 1);
    } finally {
      setBusy(false);
    }
  };
  return { error, busy, submit, attempt };
}

function Field({ id, label, icon, hint, hintStrong, ...props }) {
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="relative">
        <Icon name={icon} className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-400" />
        <input id={id} className="input pl-11" {...props} />
      </div>
      {hint && <p className={cx('mt-1.5 text-xs', hintStrong ? 'font-semibold text-ink-900' : 'text-ink-400')}>{hint}</p>}
    </div>
  );
}

function Errors({ error, attempt }) {
  return <AnimatePresence>{error && <div key={attempt}><ErrorNote>{error}</ErrorNote></div>}</AnimatePresence>;
}

export function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const { error, busy, submit, attempt } = useAuthSubmit('/auth/login');
  return (
    <AuthLayout
      title={<>Welcome <span className="serif text-sage-600">back</span></>}
      subtitle="Log in to run your live sessions."
      footer={<>New to PulsePoll? <Link to="/register" className="font-semibold text-ink-900 underline decoration-sage-400 decoration-2 underline-offset-4">Create an account</Link></>}
    >
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); submit(form); }} noValidate>
        <Field id="email" label="Email" icon="mail" type="email" autoComplete="email" placeholder="you@company.com" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Field id="password" label="Password" icon="lock" type="password" autoComplete="current-password" placeholder="••••••••" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <Errors error={error} attempt={attempt} />
        <button className="btn btn-primary h-12 w-full" disabled={busy}>
          {busy ? <Spinner className="h-4 w-4" /> : <>Log in <Icon name="arrowRight" className="h-4 w-4" /></>}
        </button>
      </form>
    </AuthLayout>
  );
}

export function Register() {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const { error, busy, submit, attempt } = useAuthSubmit('/auth/register');
  const short = form.password.length > 0 && form.password.length < 8;
  const strength = Math.min(4, Math.floor(form.password.length / 3));
  return (
    <AuthLayout
      title={<>Create your <span className="serif text-sage-600">account</span></>}
      subtitle="Free for hosts. Participants never need one."
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-ink-900 underline decoration-sage-400 decoration-2 underline-offset-4">Log in</Link></>}
    >
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); submit(form); }} noValidate>
        <Field id="name" label="Name" icon="user" autoComplete="name" placeholder="Your name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Field id="email" label="Email" icon="mail" type="email" autoComplete="email" placeholder="you@company.com" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <div>
          <Field id="password" label="Password" icon="lock" type="password" autoComplete="new-password" placeholder="At least 8 characters" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} hint={short ? 'Use at least 8 characters' : undefined} hintStrong />
          <div className="mt-2.5 flex gap-1.5" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-ink-900/10">
                <motion.span className={cx('block h-full rounded-full', strength >= 3 ? 'bg-sage-500' : 'bg-ink-900')} animate={{ width: i < strength ? '100%' : '0%' }} transition={{ duration: 0.4 }} />
              </span>
            ))}
          </div>
        </div>
        <Errors error={error} attempt={attempt} />
        <button className="btn btn-primary h-12 w-full" disabled={busy || short}>
          {busy ? <Spinner className="h-4 w-4" /> : <>Create account <Icon name="arrowRight" className="h-4 w-4" /></>}
        </button>
      </form>
    </AuthLayout>
  );
}
