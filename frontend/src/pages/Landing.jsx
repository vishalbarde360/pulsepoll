import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Logo } from '../components/ui';
import { AuroraBackground, AnimatedNumber, TiltCard, RotatingWords, Reveal, fadeUp, stagger, LiveDot } from '../components/fx';
import { useAuth } from '../store/authStore';
import { cleanCode, OPTION_GRADIENTS } from '../lib/utils';

const DEMO = ['React', 'Vue', 'Svelte', 'Angular'];
const REACTIONS = ['🔥', '👏', '🎉', '💜', '😮', '🚀'];

function LiveDemo() {
  const [counts, setCounts] = useState([12, 7, 5, 3]);
  const [people, setPeople] = useState(27);
  const [floaters, setFloaters] = useState([]);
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
      const id = Math.random();
      setFloaters((f) => [...f.slice(-6), { id, emoji: REACTIONS[Math.floor(Math.random() * REACTIONS.length)], x: 10 + Math.random() * 80 }]);
    }, 750);
    return () => clearInterval(t);
  }, []);
  const total = counts.reduce((a, b) => a + b, 0);
  const max = Math.max(...counts);
  const leader = counts.indexOf(max);

  return (
    <div className="relative" aria-hidden="true">
      {/* orbit rings */}
      <div className="absolute left-1/2 top-1/2 -z-10 h-[130%] w-[130%] -translate-x-1/2 -translate-y-1/2 animate-spin-slow rounded-full border border-dashed border-violet-300/60" />
      <div className="absolute left-1/2 top-1/2 -z-10 h-[105%] w-[105%] -translate-x-1/2 -translate-y-1/2 animate-spin-slow rounded-full border border-fuchsia-300/40 [animation-direction:reverse]" />

      <TiltCard className="rounded-[2rem]">
        <div className="card relative overflow-hidden !rounded-[2rem] p-6 sm:p-8">
          <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-gradient-to-br from-fuchsia-400/30 to-violet-500/30 blur-2xl" />
          <div className="relative mb-6 flex items-center justify-between">
            <span className="chip bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-lg shadow-rose-500/30">
              <LiveDot color="bg-white" className="!h-2 !w-2" /> Live
            </span>
            <span className="rounded-full bg-violet-50 px-3 py-1 font-data text-sm font-extrabold text-primary">
              👥 <AnimatedNumber value={people} /> joined
            </span>
          </div>
          <p className="relative mb-6 text-xl font-extrabold">Which framework do you prefer?</p>
          <div className="relative space-y-4">
            {DEMO.map((label, i) => {
              const [c1, c2] = OPTION_GRADIENTS[i];
              return (
                <div key={label}>
                  <div className="mb-1.5 flex justify-between text-sm font-bold">
                    <span>{label} {leader === i && <span className="inline-block animate-wiggle">👑</span>}</span>
                    <span className="font-data text-slate-500"><AnimatedNumber value={Math.round((counts[i] / total) * 100)} />%</span>
                  </div>
                  <div className="h-4 overflow-hidden rounded-full bg-violet-100/70">
                    <motion.div
                      className="relative h-full overflow-hidden rounded-full"
                      style={{ backgroundImage: `linear-gradient(90deg, ${c1}, ${c2})`, boxShadow: `0 0 14px ${c1}88` }}
                      animate={{ width: `${(counts[i] / max) * 100}%` }}
                      transition={{ type: 'spring', stiffness: 120, damping: 16 }}
                    >
                      <span className="absolute inset-y-0 left-0 w-1/3 animate-shine bg-gradient-to-r from-transparent via-white/60 to-transparent" />
                    </motion.div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="relative mt-6 flex items-center justify-between rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-3 text-sm text-white">
            <span className="text-white/80">Join with code</span>
            <span className="font-data text-lg font-extrabold tracking-[0.25em]">K7PQ2X</span>
          </div>
        </div>
      </TiltCard>

      {/* floating emoji reactions */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-full overflow-visible">
        <AnimatePresence>
          {floaters.map((f) => (
            <motion.span
              key={f.id}
              className="absolute bottom-0 text-3xl"
              style={{ left: `${f.x}%` }}
              initial={{ y: 0, opacity: 0, scale: 0.4 }}
              animate={{ y: -360, opacity: [0, 1, 1, 0], scale: [0.4, 1.2, 1, 0.8], x: [0, 15, -15, 0] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 3.2, ease: 'easeOut' }}
            >
              {f.emoji}
            </motion.span>
          ))}
        </AnimatePresence>
      </div>

      {/* floating badges */}
      <motion.div className="absolute -left-6 top-10 hidden animate-float rounded-2xl bg-white px-4 py-2.5 text-sm font-extrabold shadow-xl shadow-violet-500/20 sm:block">
        <span className="text-emerald-500">●</span> +1 vote · 120 ms
      </motion.div>
      <motion.div className="absolute -right-4 bottom-16 hidden animate-float-slow rounded-2xl bg-white px-4 py-2.5 text-sm font-extrabold shadow-xl shadow-pink-500/20 sm:block [animation-delay:-3s]">
        🙋 “Can you share the slides?” <span className="ml-1 rounded-full bg-violet-100 px-2 text-primary">▲ 14</span>
      </motion.div>
    </div>
  );
}

const FEATURES = [
  { icon: '⚡', title: 'Live in under 300 ms', text: 'Votes hit the big screen the moment they are cast. No refresh, ever.', g: 0 },
  { icon: '📱', title: 'No app, no signup', text: 'Scan a QR or type a 6-character code and vote in two taps.', g: 1 },
  { icon: '📊', title: '5 question types', text: 'Multiple choice, multi-select, ratings, word clouds and open text.', g: 2 },
  { icon: '🙋', title: 'Moderated Q&A', text: 'Audience questions with upvotes. Approve, pin, hide or mark answered.', g: 3 },
  { icon: '🛡️', title: 'Fair by design', text: 'One vote per person, rate limits and a profanity filter built in.', g: 4 },
  { icon: '📥', title: 'Export anything', text: 'Session history, summary charts and one-click CSV export.', g: 6 },
];

const STEPS = [
  { n: '01', title: 'Create', text: 'Add questions in seconds with the visual builder.', icon: '✏️' },
  { n: '02', title: 'Share', text: 'A code and QR appear on screen. The room joins instantly.', icon: '📲' },
  { n: '03', title: 'Watch it live', text: 'Animated results, word clouds and Q&A update in real time.', icon: '📈' },
];

const USES = ['🎓 Classrooms', '🎤 Meetups', '🏢 All-hands', '💻 Webinars', '🧠 Workshops', '🎉 Team retros', '🏆 Quiz nights', '📣 Conferences'];

export default function Landing() {
  const [code, setCode] = useState('');
  const navigate = useNavigate();
  const authed = useAuth((s) => s.status === 'authed');

  const submit = (e) => {
    e.preventDefault();
    if (code.length === 6) navigate(`/join/${code}`);
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <AuroraBackground />

      <motion.header
        initial={{ y: -40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 120, damping: 18 }}
        className="sticky top-0 z-30 border-b border-white/50 bg-white/40 backdrop-blur-xl"
      >
        <div className="mx-auto flex h-18 max-w-6xl items-center justify-between px-4 py-3">
          <Logo />
          <nav className="flex items-center gap-2">
            {authed ? (
              <Link to="/dashboard" className="btn btn-primary">Dashboard →</Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost">Log in</Link>
                <Link to="/register" className="btn btn-primary">Host for free</Link>
              </>
            )}
          </nav>
        </div>
      </motion.header>

      <main className="mx-auto max-w-6xl px-4">
        {/* HERO */}
        <section className="grid items-center gap-16 py-12 lg:grid-cols-[1.05fr_1fr] lg:py-24">
          <motion.div variants={stagger(0.12)} initial="hidden" animate="show">
            <motion.span variants={fadeUp} className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white/70 px-4 py-1.5 text-sm font-bold text-primary shadow-sm backdrop-blur">
              <span className="animate-wiggle">✨</span> Real-time polls, word clouds &amp; Q&amp;A
            </motion.span>
            <motion.h1 variants={fadeUp} className="mt-6 text-5xl font-extrabold leading-[1.05] tracking-tight sm:text-7xl">
              Make every
              <br />
              <RotatingWords words={['classroom', 'meetup', 'all-hands', 'webinar', 'workshop']} />
              <br />
              feel alive.
            </motion.h1>
            <motion.p variants={fadeUp} className="mt-6 max-w-lg text-lg text-slate-600">
              Create a poll in 30 seconds, share a code, and watch the room respond live on the big screen. No app and no login for your audience.
            </motion.p>

            <motion.form variants={fadeUp} onSubmit={submit} className="mt-9 max-w-md">
              <label htmlFor="landing-code" className="label">Got a code? Jump in 👇</label>
              <div className="gradient-border flex gap-2 rounded-2xl p-1.5 shadow-xl shadow-violet-500/10">
                <input
                  id="landing-code"
                  className="min-h-12 w-full rounded-xl bg-transparent px-3 font-data text-2xl font-extrabold uppercase tracking-[0.3em] outline-none placeholder:text-slate-300"
                  placeholder="ABC234"
                  autoComplete="off"
                  autoCapitalize="characters"
                  value={code}
                  onChange={(e) => setCode(cleanCode(e.target.value))}
                />
                <motion.button whileTap={{ scale: 0.92 }} className="btn btn-primary shrink-0 px-7" disabled={code.length !== 6}>Join →</motion.button>
              </div>
            </motion.form>

            <motion.div variants={fadeUp} className="mt-10 flex flex-wrap gap-8">
              {[
                { v: 300, s: 'ms', l: 'vote to screen' },
                { v: 200, s: '+', l: 'live voters' },
                { v: 0, s: '', l: 'signups for guests' },
              ].map((x) => (
                <div key={x.l}>
                  <p className="text-gradient font-data text-4xl font-extrabold"><AnimatedNumber value={x.v} />{x.s}</p>
                  <p className="text-sm font-semibold text-slate-500">{x.l}</p>
                </div>
              ))}
            </motion.div>
          </motion.div>

          <motion.div initial={{ opacity: 0, scale: 0.85, rotate: 4 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 70, damping: 14, delay: 0.3 }}>
            <LiveDemo />
          </motion.div>
        </section>

        {/* MARQUEE */}
        <div className="relative -mx-4 overflow-hidden py-6 [mask-image:linear-gradient(90deg,transparent,black_15%,black_85%,transparent)]">
          <div className="flex w-max animate-marquee gap-4">
            {[...USES, ...USES].map((u, i) => (
              <span key={i} className="whitespace-nowrap rounded-full border border-violet-100 bg-white/80 px-5 py-2.5 font-bold text-slate-700 shadow-sm backdrop-blur">{u}</span>
            ))}
          </div>
        </div>

        {/* FEATURES */}
        <section className="py-20">
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="font-bold text-primary">Everything you need</p>
            <h2 className="mt-2 text-4xl font-extrabold sm:text-5xl">Built to make rooms <span className="text-gradient">light up</span></h2>
          </Reveal>
          <motion.div
            className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
            variants={stagger(0.1)}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: '-80px' }}
          >
            {FEATURES.map((f) => (
              <motion.div key={f.title} variants={fadeUp}>
                <TiltCard className="h-full rounded-3xl">
                  <div className="card h-full p-7">
                    <motion.div
                      whileHover={{ rotate: [0, -12, 12, 0], scale: 1.15 }}
                      className="grid h-14 w-14 place-items-center rounded-2xl text-2xl shadow-lg"
                      style={{ backgroundImage: `linear-gradient(135deg, ${OPTION_GRADIENTS[f.g][0]}, ${OPTION_GRADIENTS[f.g][1]})`, boxShadow: `0 10px 25px -8px ${OPTION_GRADIENTS[f.g][0]}` }}
                    >
                      {f.icon}
                    </motion.div>
                    <h3 className="mt-5 text-lg font-extrabold">{f.title}</h3>
                    <p className="mt-1.5 text-slate-600">{f.text}</p>
                  </div>
                </TiltCard>
              </motion.div>
            ))}
          </motion.div>
        </section>

        {/* HOW IT WORKS */}
        <section className="py-10">
          <Reveal className="text-center">
            <h2 className="text-4xl font-extrabold">Three steps. <span className="text-gradient">Zero friction.</span></h2>
          </Reveal>
          <div className="relative mt-14 grid gap-8 md:grid-cols-3">
            <motion.div
              className="absolute left-[16%] right-[16%] top-10 hidden h-1 origin-left rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-400 md:block"
              initial={{ scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 1.4, ease: [0.2, 0.8, 0.2, 1] }}
            />
            {STEPS.map((s, i) => (
              <Reveal key={s.n} delay={i * 0.2} className="relative text-center">
                <motion.div
                  whileHover={{ scale: 1.1, rotate: 6 }}
                  className="relative mx-auto grid h-20 w-20 place-items-center rounded-3xl bg-white text-3xl shadow-xl shadow-violet-500/20"
                >
                  {s.icon}
                  <span className="absolute -right-2 -top-2 grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-violet-600 to-pink-500 font-data text-xs font-extrabold text-white">{s.n}</span>
                </motion.div>
                <h3 className="mt-5 text-xl font-extrabold">{s.title}</h3>
                <p className="mx-auto mt-1 max-w-xs text-slate-600">{s.text}</p>
              </Reveal>
            ))}
          </div>
        </section>

        {/* CTA */}
        <Reveal className="my-24">
          <section className="relative overflow-hidden rounded-[2.5rem] bg-night px-6 py-20 text-center text-white sm:px-12">
            <div className="absolute -left-20 -top-20 h-80 w-80 animate-blob rounded-full bg-violet-600/50 blur-3xl" />
            <div className="absolute -bottom-24 -right-10 h-80 w-80 animate-blob rounded-full bg-pink-500/40 blur-3xl [animation-delay:-8s]" />
            <div className="absolute inset-0 bg-grid-dark" />
            <div className="relative">
              <motion.div animate={{ y: [0, -10, 0] }} transition={{ duration: 3, repeat: Infinity }} className="text-6xl">🚀</motion.div>
              <h2 className="mt-4 text-4xl font-extrabold sm:text-5xl">Ready to hear from your audience?</h2>
              <p className="mx-auto mt-3 max-w-md text-lg text-white/70">Set up your first poll in under a minute. Free for hosts, effortless for everyone else.</p>
              <Link to={authed ? '/dashboard' : '/register'} className="btn btn-primary mt-8 px-10 py-4 text-lg">Start a session ✨</Link>
            </div>
          </section>
        </Reveal>
      </main>
      <footer className="pb-10 text-center text-sm font-semibold text-slate-400">
        Made with 💜 · React · Node · Socket.io · MongoDB
      </footer>
    </div>
  );
}
