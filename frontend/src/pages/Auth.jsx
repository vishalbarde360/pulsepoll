import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../store/authStore';
import { Logo, Spinner } from '../components/ui';
import { AuroraBackground, fadeUp, stagger } from '../components/fx';
import { OPTION_GRADIENTS } from '../lib/utils';

function Showcase() {
  const bars = [72, 48, 90, 35];
  return (
    <div className="relative hidden overflow-hidden bg-night lg:block">
      <div className="absolute -left-20 top-10 h-96 w-96 animate-blob rounded-full bg-violet-600/50 blur-3xl" />
      <div className="absolute -bottom-20 right-0 h-96 w-96 animate-blob rounded-full bg-pink-500/40 blur-3xl [animation-delay:-7s]" />
      <div className="absolute right-20 top-1/3 h-64 w-64 animate-blob rounded-full bg-cyan-400/30 blur-3xl [animation-delay:-12s]" />
      <div className="absolute inset-0 bg-grid-dark" />

      <div className="relative flex h-full flex-col justify-between p-14 text-white">
        <motion.div
          initial={{ opacity: 0, y: 30, rotate: -3 }}
          animate={{ opacity: 1, y: 0, rotate: -3 }}
          transition={{ delay: 0.3, type: 'spring' }}
          className="card-dark ml-auto mt-10 w-80 animate-float p-6"
        >
          <p className="text-sm font-bold text-white/60">Live results</p>
          <div className="mt-4 flex h-40 items-end gap-3">
            {bars.map((h, i) => (
              <motion.div
                key={i}
                className="flex-1 rounded-t-xl"
                style={{ backgroundImage: `linear-gradient(180deg, ${OPTION_GRADIENTS[i][0]}, ${OPTION_GRADIENTS[i][1]})`, boxShadow: `0 0 20px ${OPTION_GRADIENTS[i][0]}66` }}
                initial={{ height: 0 }}
                animate={{ height: [`${h}%`, `${Math.max(20, h - 25)}%`, `${h}%`] }}
                transition={{ duration: 3 + i * 0.5, repeat: Infinity, ease: 'easeInOut', delay: i * 0.2 }}
              />
            ))}
          </div>
        </motion.div>
        <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5, type: 'spring' }} className="card-dark w-72 animate-float-slow p-5">
          <p className="text-3xl">☁️</p>
          <p className="mt-2 font-extrabold"><span className="text-gradient text-2xl">innovation</span> <span className="text-fuchsia-300">teamwork</span> <span className="text-sm text-cyan-300">fun</span></p>
        </motion.div>
        <div>
          <p className="text-5xl font-extrabold leading-tight">
            Engage any audience <span className="text-gradient">in seconds.</span>
          </p>
          <p className="mt-3 text-lg text-white/60">Polls, word clouds and Q&amp;A that come alive on the big screen.</p>
        </div>
      </div>
    </div>
  );
}

function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="relative grid min-h-screen lg:grid-cols-2">
      <AuroraBackground intensity={0.6} />
      <div className="flex flex-col justify-center px-6 py-10 sm:px-16">
        <Logo />
        <motion.div variants={stagger(0.08, 0.1)} initial="hidden" animate="show" className="card mt-10 w-full max-w-md p-8">
          <motion.h1 variants={fadeUp} className="text-3xl font-extrabold">{title}</motion.h1>
          <motion.p variants={fadeUp} className="mt-1 text-slate-500">{subtitle}</motion.p>
          <motion.div variants={fadeUp} className="mt-8">{children}</motion.div>
          <motion.p variants={fadeUp} className="mt-6 text-sm text-slate-500">{footer}</motion.p>
        </motion.div>
      </div>
      <Showcase />
    </div>
  );
}

function useAuthSubmit(path) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);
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
      setShake((n) => n + 1);
    } finally {
      setBusy(false);
    }
  };
  return { error, busy, submit, shake };
}

function Field({ id, label, icon, hint, hintError, ...props }) {
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="relative">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg" aria-hidden="true">{icon}</span>
        <input id={id} className="input pl-12" {...props} />
      </div>
      {hint && <p className={hintError ? 'mt-1 text-xs font-semibold text-rose-600' : 'mt-1 text-xs text-slate-400'}>{hint}</p>}
    </div>
  );
}

function ErrorBox({ error, shake }) {
  return (
    <AnimatePresence>
      {error && (
        <motion.p
          key={shake}
          role="alert"
          initial={{ opacity: 0, x: 0 }}
          animate={{ opacity: 1, x: [0, -10, 10, -6, 6, 0] }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45 }}
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"
        >
          {error}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

export function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const { error, busy, submit, shake } = useAuthSubmit('/auth/login');
  return (
    <AuthLayout
      title="Welcome back 👋"
      subtitle="Log in to run your live sessions."
      footer={<>New here? <Link to="/register" className="font-bold text-primary hover:underline">Create an account</Link></>}
    >
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit(form); }} noValidate>
        <Field id="email" label="Email" icon="✉️" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Field id="password" label="Password" icon="🔒" type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <ErrorBox error={error} shake={shake} />
        <button className="btn btn-primary w-full py-3 text-base" disabled={busy}>{busy && <Spinner className="h-4 w-4" />} Log in →</button>
      </form>
    </AuthLayout>
  );
}

export function Register() {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const { error, busy, submit, shake } = useAuthSubmit('/auth/register');
  const short = form.password.length > 0 && form.password.length < 8;
  const strength = Math.min(4, Math.floor(form.password.length / 3));
  return (
    <AuthLayout
      title="Create your account ✨"
      subtitle="Free for hosts. Participants never need one."
      footer={<>Already have an account? <Link to="/login" className="font-bold text-primary hover:underline">Log in</Link></>}
    >
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit(form); }} noValidate>
        <Field id="name" label="Name" icon="🙂" autoComplete="name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Field id="email" label="Email" icon="✉️" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <div>
          <Field id="password" label="Password" icon="🔒" type="password" autoComplete="new-password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} hint="At least 8 characters" hintError={short} />
          <div className="mt-2 flex gap-1.5" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <motion.span
                key={i}
                className="h-1.5 flex-1 rounded-full"
                animate={{ backgroundColor: i < strength ? ['#F43F5E', '#F59E0B', '#8B5CF6', '#22C55E'][strength - 1] : '#EDE9FE' }}
              />
            ))}
          </div>
        </div>
        <ErrorBox error={error} shake={shake} />
        <button className="btn btn-primary w-full py-3 text-base" disabled={busy || short}>{busy && <Spinner className="h-4 w-4" />} Create account →</button>
      </form>
    </AuthLayout>
  );
}
