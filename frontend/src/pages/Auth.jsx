import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../store/authStore';
import { Logo, Spinner } from '../components/ui';

function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col justify-center px-6 py-10 sm:px-16">
        <Logo />
        <div className="mt-10 w-full max-w-sm">
          <h1 className="text-3xl font-extrabold">{title}</h1>
          <p className="mt-1 text-slate-500">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-6 text-sm text-slate-500">{footer}</p>
        </div>
      </div>
      <div className="relative hidden overflow-hidden bg-primary lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,_#14B8A6_0%,_transparent_50%),radial-gradient(circle_at_80%_80%,_#0891B2_0%,_transparent_50%)]" />
        <div className="relative flex h-full flex-col justify-end p-16 text-white">
          <p className="text-4xl font-extrabold leading-tight">“Engage any audience in seconds.”</p>
          <p className="mt-3 text-primary-soft">Polls, word clouds and Q&amp;A that update live on the big screen.</p>
        </div>
      </div>
    </div>
  );
}

function useAuthSubmit(path) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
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
    } finally {
      setBusy(false);
    }
  };
  return { error, busy, submit };
}

export function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const { error, busy, submit } = useAuthSubmit('/auth/login');
  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in to run your sessions."
      footer={<>New here? <Link to="/register" className="font-semibold text-primary">Create an account</Link></>}
    >
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit(form); }} noValidate>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="email" className="input" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete="current-password" className="input" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </div>
        {error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>{busy && <Spinner className="h-4 w-4" />} Log in</button>
      </form>
    </AuthLayout>
  );
}

export function Register() {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const { error, busy, submit } = useAuthSubmit('/auth/register');
  const short = form.password.length > 0 && form.password.length < 8;
  return (
    <AuthLayout
      title="Create your account"
      subtitle="Free for hosts. Participants never need one."
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-primary">Log in</Link></>}
    >
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit(form); }} noValidate>
        <div>
          <label className="label" htmlFor="name">Name</label>
          <input id="name" autoComplete="name" className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="email" className="input" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete="new-password" className="input" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} aria-describedby="pw-hint" />
          <p id="pw-hint" className={short ? 'mt-1 text-xs text-rose-600' : 'mt-1 text-xs text-slate-400'}>At least 8 characters</p>
        </div>
        {error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}
        <button className="btn btn-primary w-full" disabled={busy || short}>{busy && <Spinner className="h-4 w-4" />} Create account</button>
      </form>
    </AuthLayout>
  );
}
