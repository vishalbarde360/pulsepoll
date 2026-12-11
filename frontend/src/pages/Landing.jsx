import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Logo } from '../components/ui';
import { useAuth } from '../store/authStore';
import { cleanCode } from '../lib/utils';

const DEMO = [
  { label: 'React', color: '#0D9488' },
  { label: 'Vue', color: '#0891B2' },
  { label: 'Svelte', color: '#6366F1' },
  { label: 'Angular', color: '#EC4899' },
];

function LiveDemo() {
  const [counts, setCounts] = useState([12, 7, 5, 3]);
  const [people, setPeople] = useState(27);
  useEffect(() => {
    const t = setInterval(() => {
      setCounts((c) => {
        const next = [...c];
        const weights = [0.42, 0.28, 0.2, 0.1];
        let r = Math.random();
        const i = weights.findIndex((w) => (r -= w) < 0);
        next[i === -1 ? 0 : i] += 1;
        return next.some((n) => n > 60) ? [12, 7, 5, 3] : next;
      });
      setPeople((p) => (p > 90 ? 27 : p + 1));
    }, 700);
    return () => clearInterval(t);
  }, []);
  const total = counts.reduce((a, b) => a + b, 0);
  const max = Math.max(...counts);
  return (
    <div className="card relative overflow-hidden p-6 shadow-xl shadow-primary/10 sm:p-8" aria-hidden="true">
      <div className="mb-6 flex items-center justify-between">
        <span className="chip bg-rose-100 text-rose-600">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-500" /> Live
        </span>
        <span className="font-data text-sm font-bold text-slate-500">👥 {people} joined</span>
      </div>
      <p className="mb-6 text-xl font-bold">Which framework do you prefer?</p>
      <div className="space-y-4">
        {DEMO.map((d, i) => (
          <div key={d.label}>
            <div className="mb-1 flex justify-between text-sm font-semibold">
              <span>{d.label}</span>
              <span className="font-data text-slate-500">{Math.round((counts[i] / total) * 100)}%</span>
            </div>
            <div className="h-4 overflow-hidden rounded-full bg-slate-100">
              <motion.div
                className="h-full rounded-full"
                style={{ backgroundColor: d.color }}
                animate={{ width: `${(counts[i] / max) * 100}%` }}
                transition={{ type: 'spring', stiffness: 120, damping: 18 }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-6 flex items-center justify-between rounded-xl bg-surface px-4 py-3 text-sm">
        <span className="text-slate-500">Join at pulsepoll with code</span>
        <span className="font-data text-lg font-extrabold tracking-[0.2em] text-primary">K7PQ2X</span>
      </div>
    </div>
  );
}

const FEATURES = [
  { icon: '⚡', title: 'Live in under 300 ms', text: 'Votes appear on the big screen the moment they are cast. No refresh, ever.' },
  { icon: '📱', title: 'No app, no signup', text: 'Participants scan a QR or type a 6-character code and vote in two taps.' },
  { icon: '📊', title: '5 question types', text: 'Multiple choice, multi-select, rating scales, word clouds and open text.' },
  { icon: '🙋', title: 'Moderated Q&A', text: 'Audience questions with upvotes. Approve, pin, hide or mark answered.' },
  { icon: '🛡️', title: 'Fair by design', text: 'One vote per person per question, rate limits and a profanity filter.' },
  { icon: '📥', title: 'Export anything', text: 'Session history, summary charts and one-click CSV export.' },
];

export default function Landing() {
  const [code, setCode] = useState('');
  const navigate = useNavigate();
  const authed = useAuth((s) => s.status === 'authed');

  const submit = (e) => {
    e.preventDefault();
    if (code.length === 6) navigate(`/join/${code}`);
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_left,_#CCFBF1_0%,_transparent_45%),radial-gradient(ellipse_at_bottom_right,_#CFFAFE_0%,_transparent_40%)]">
      <header className="mx-auto flex h-20 max-w-6xl items-center justify-between px-4">
        <Logo />
        <nav className="flex items-center gap-2">
          {authed ? (
            <Link to="/dashboard" className="btn btn-primary">Dashboard</Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost">Log in</Link>
              <Link to="/register" className="btn btn-primary">Host for free</Link>
            </>
          )}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4">
        <section className="grid items-center gap-12 py-10 lg:grid-cols-2 lg:py-20">
          <div>
            <span className="chip bg-primary-soft text-primary-dark">Real-time polls and Q&amp;A</span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-6xl">
              Create a poll in 30 seconds. <span className="text-primary">Watch the room respond, live.</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg text-slate-600">
              Share a code, and your audience votes from any phone. No app install and no login for participants.
            </p>

            <form onSubmit={submit} className="mt-8 max-w-md">
              <label htmlFor="landing-code" className="label">Got a code? Join a session</label>
              <div className="flex gap-2">
                <input
                  id="landing-code"
                  className="input font-data text-xl font-bold uppercase tracking-[0.3em]"
                  placeholder="ABC234"
                  inputMode="text"
                  autoComplete="off"
                  autoCapitalize="characters"
                  value={code}
                  onChange={(e) => setCode(cleanCode(e.target.value))}
                />
                <button className="btn btn-primary shrink-0 px-6" disabled={code.length !== 6}>Join</button>
              </div>
            </form>
          </div>
          <LiveDemo />
        </section>

        <section className="grid gap-4 pb-16 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="card p-6">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-primary-soft text-xl">{f.icon}</div>
              <h3 className="mt-4 font-bold">{f.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{f.text}</p>
            </div>
          ))}
        </section>

        <section className="mb-16 overflow-hidden rounded-3xl bg-ink px-6 py-12 text-center text-white sm:px-12">
          <h2 className="text-3xl font-extrabold">Ready to hear from your audience?</h2>
          <p className="mx-auto mt-2 max-w-md text-slate-300">Classrooms, meetups, all-hands. Set up your first poll in under a minute.</p>
          <Link to={authed ? '/dashboard' : '/register'} className="btn btn-primary mt-6 px-8">Start a session</Link>
        </section>
      </main>
      <footer className="pb-8 text-center text-sm text-slate-400">PulsePoll · Built with React, Node, Socket.io and MongoDB</footer>
    </div>
  );
}
