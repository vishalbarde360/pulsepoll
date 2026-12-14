import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useScroll, useTransform } from 'framer-motion';
import { Logo } from '../components/ui';
import Icon from '../components/Icon';
import { Backdrop, AnimatedNumber, Reveal, RotatingWords, Spotlight, Magnetic, Marquee, SplitText, LiveDot, fadeUp, stagger } from '../components/fx';
import { useAuth } from '../store/authStore';
import { cleanCode, cx, letter } from '../lib/utils';

/* ---------- live product mock-ups ---------- */

function useLiveCounts(seed, step = 900) {
  const [v, setV] = useState(seed);
  useEffect(() => {
    const t = setInterval(() => {
      setV((old) => {
        const n = [...old];
        const weights = [0.42, 0.3, 0.18, 0.1];
        let r = Math.random();
        const i = weights.findIndex((w) => (r -= w) < 0);
        n[i === -1 ? 0 : i] += 1 + Math.floor(Math.random() * 2);
        return n.reduce((a, b) => a + b, 0) > 260 ? seed : n;
      });
    }, step);
    return () => clearInterval(t);
  }, [seed, step]);
  return v;
}

const SEED = [34, 22, 14, 6];
const OPTIONS = ['Ship it this sprint', 'Needs one more review', 'Park for next quarter', 'Not sure yet'];

function PresenterMock() {
  const counts = useLiveCounts(SEED);
  const total = counts.reduce((a, b) => a + b, 0);
  const max = Math.max(...counts);
  return (
    <div className="border-beam rounded-[28px] bg-ink-950 p-2 shadow-[0_60px_120px_-40px_rgba(15,17,14,0.7)]">
      <div className="rounded-[22px] bg-ink-900 p-6 text-cream-50 sm:p-9">
        <div className="flex items-center justify-between">
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => <span key={i} className="h-2.5 w-2.5 rounded-full bg-cream-50/15" />)}
          </div>
          <div className="flex items-center gap-4 text-xs font-medium text-cream-50/50">
            <span className="flex items-center gap-2"><LiveDot /> Live</span>
            <span className="flex items-center gap-1.5"><Icon name="users" className="h-3.5 w-3.5" /><AnimatedNumber value={total} /></span>
            <span className="rounded-full border border-cream-50/10 px-2.5 py-1 font-data tracking-[0.2em] text-cream-50">K7PQ2X</span>
          </div>
        </div>
        <p className="mt-8 text-xs font-medium uppercase tracking-[0.2em] text-cream-50/40">Question 3 of 6</p>
        <p className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Should we ship the new onboarding?</p>
        <div className="mt-8 space-y-4">
          {OPTIONS.map((label, i) => {
            const lead = counts[i] === max;
            return (
              <div key={label}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2.5">
                    <span className={cx('grid h-6 w-6 place-items-center rounded-md font-data text-[11px] font-semibold', lead ? 'bg-sage-400 text-ink-950' : 'bg-cream-50/10')}>{letter(i)}</span>
                    {label}
                  </span>
                  <span className="font-data font-semibold"><AnimatedNumber value={Math.round((counts[i] / total) * 100)} />%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-cream-50/[0.07]">
                  <motion.div
                    className={cx('h-full rounded-full', lead ? 'bg-sage-400' : 'bg-cream-50/30')}
                    animate={{ width: `${(counts[i] / max) * 100}%` }}
                    transition={{ type: 'spring', stiffness: 90, damping: 18 }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function PhoneMock() {
  const [picked, setPicked] = useState(null);
  useEffect(() => {
    let i = 0;
    const t = setInterval(() => {
      i = (i + 1) % 5;
      setPicked(i < 4 ? i : null);
    }, 1400);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="w-[13.5rem] rounded-[2.4rem] bg-ink-950 p-2 shadow-[0_40px_80px_-30px_rgba(15,17,14,0.7)]">
      <div className="rounded-[1.9rem] bg-cream-50 p-4">
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-ink-900/15" />
        <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-ink-400">Your vote</p>
        <p className="mt-1 text-[13px] font-semibold leading-snug">Should we ship the new onboarding?</p>
        <div className="mt-3 space-y-2">
          {OPTIONS.map((o, i) => (
            <motion.div
              key={o}
              animate={{ scale: picked === i ? 1.03 : 1 }}
              className={cx('flex items-center gap-2 rounded-xl border px-2.5 py-2 text-[11px] font-medium transition-colors duration-300', picked === i ? 'border-ink-900 bg-ink-900 text-cream-50' : 'border-ink-900/10 bg-white')}
            >
              <span className={cx('grid h-4 w-4 place-items-center rounded font-data text-[9px]', picked === i ? 'bg-sage-400 text-ink-950' : 'bg-ink-900/[0.06]')}>{letter(i)}</span>
              {o}
            </motion.div>
          ))}
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={picked === null ? 'idle' : 'sent'}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className={cx('mt-3 flex items-center justify-center gap-1.5 rounded-full py-2 text-[11px] font-semibold', picked === null ? 'bg-ink-900/[0.06] text-ink-500' : 'bg-sage-400 text-ink-950')}
          >
            {picked === null ? 'Tap an answer' : <><Icon name="check" className="h-3 w-3" strokeWidth={3} /> Vote received</>}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function CloudTile() {
  const words = [['clarity', 2.1, true], ['teamwork', 1.3], ['speed', 1], ['focus', 1.6, true], ['fun', 0.85], ['trust', 1.1], ['ideas', 0.95]];
  return (
    <div className="flex flex-wrap items-baseline justify-center gap-x-3 gap-y-0">
      {words.map(([w, s, serif], i) => (
        <motion.span
          key={w}
          className={cx('font-semibold tracking-tight', serif ? 'serif text-ink-900' : i % 2 ? 'text-sage-600' : 'text-ink-400')}
          style={{ fontSize: `${s}rem` }}
          initial={{ opacity: 0, scale: 0.5, filter: 'blur(6px)' }}
          whileInView={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          viewport={{ once: true }}
          animate={{ y: [0, -4, 0] }}
          transition={{ y: { duration: 3 + i * 0.4, repeat: Infinity, ease: 'easeInOut' }, default: { delay: i * 0.08, duration: 0.6 } }}
        >
          {w}
        </motion.span>
      ))}
    </div>
  );
}

function QnaTile() {
  const [votes, setVotes] = useState([24, 17, 9]);
  useEffect(() => {
    const t = setInterval(() => setVotes((v) => v.map((n, i) => n + (Math.random() > 0.5 + i * 0.15 ? 1 : 0))), 1300);
    return () => clearInterval(t);
  }, []);
  const items = ['Can we get the slides?', 'What is the next milestone?', 'Are we hiring this year?'];
  const order = [0, 1, 2].sort((a, b) => votes[b] - votes[a]);
  return (
    <div className="space-y-2">
      {order.map((i, pos) => (
        <motion.div key={items[i]} layout transition={{ type: 'spring', stiffness: 300, damping: 28 }} className={cx('flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm', pos === 0 ? 'bg-ink-900 text-cream-50' : 'bg-white')}>
          <span className={cx('flex w-9 shrink-0 flex-col items-center rounded-lg py-0.5 font-data text-xs font-semibold', pos === 0 ? 'bg-sage-400 text-ink-950' : 'bg-ink-900/[0.06]')}>
            <Icon name="arrowUp" className="h-3 w-3" strokeWidth={2.5} />
            <AnimatedNumber value={votes[i]} />
          </span>
          <span className="truncate font-medium">{items[i]}</span>
        </motion.div>
      ))}
    </div>
  );
}

/* ---------- page ---------- */

const USES = ['Classrooms', 'Meetups', 'All-hands', 'Webinars', 'Workshops', 'Team retros', 'Quiz nights', 'Conferences', 'Town halls'];

const STEPS = [
  { n: '01', icon: 'edit', title: 'Create', text: 'Build a session with five question types in the visual builder.' },
  { n: '02', icon: 'qr', title: 'Share', text: 'A six-character code and QR appear on screen. No app, no account.' },
  { n: '03', icon: 'chart', title: 'Watch it live', text: 'Results animate as votes arrive. Reveal answers when you are ready.' },
];

export default function Landing() {
  const [code, setCode] = useState('');
  const navigate = useNavigate();
  const authed = useAuth((s) => s.status === 'authed');
  const cta = authed ? '/dashboard' : '/register';
  const { scrollY } = useScroll();
  const mockY = useTransform(scrollY, [0, 600], [0, -60]);
  const mockRotate = useTransform(scrollY, [0, 600], [6, 0]);
  const navShadow = useTransform(scrollY, [0, 80], ['0 0 0 rgba(0,0,0,0)', '0 18px 40px -24px rgba(15,17,14,0.45)']);

  const submit = (e) => {
    e.preventDefault();
    if (code.length === 6) navigate(`/join/${code}`);
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <Backdrop />

      {/* Floating pill navigation */}
      <div className="sticky top-4 z-40 px-4">
        <motion.nav
          initial={{ y: -40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
          style={{ boxShadow: navShadow }}
          className="mx-auto flex max-w-5xl items-center justify-between rounded-full border hairline bg-cream-50/80 py-2 pl-4 pr-2 backdrop-blur-xl"
        >
          <Logo />
          <div className="hidden items-center gap-1 md:flex">
            {[['Product', '#product'], ['How it works', '#how'], ['Use cases', '#uses']].map(([l, h]) => (
              <a key={h} href={h} className="rounded-full px-4 py-2 text-sm font-medium text-ink-500 transition hover:bg-ink-900/5 hover:text-ink-900">{l}</a>
            ))}
          </div>
          <div className="flex items-center gap-1">
            {!authed && <Link to="/login" className="btn btn-ghost min-h-10 px-4">Log in</Link>}
            <Link to={cta} className="btn btn-primary min-h-10 px-5">{authed ? 'Dashboard' : 'Get started'}</Link>
          </div>
        </motion.nav>
      </div>

      <main>
        {/* HERO */}
        <section className="mx-auto max-w-6xl px-5 pb-10 pt-20 text-center sm:pt-28">
          <motion.div variants={stagger(0.12, 0.15)} initial="hidden" animate="show">
            <motion.div variants={fadeUp} className="inline-flex items-center gap-2.5 rounded-full border hairline bg-cream-50 py-1.5 pl-1.5 pr-4 text-sm font-medium text-ink-600">
              <span className="chip bg-ink-900 text-cream-50"><LiveDot className="!h-1.5 !w-1.5" /> New</span>
              Real-time polls, word clouds &amp; Q&amp;A
            </motion.div>
            <motion.h1 variants={fadeUp} className="mx-auto mt-8 max-w-4xl text-[clamp(2.8rem,7vw,5.8rem)] font-semibold leading-[0.98] text-ink-900">
              Hear every voice
              <br />
              in the <RotatingWords words={['classroom', 'meetup', 'all-hands', 'webinar', 'room']} className="text-sage-600" />
            </motion.h1>
            <motion.p variants={fadeUp} className="mx-auto mt-7 max-w-xl text-lg leading-relaxed text-ink-500">
              Create a poll in thirty seconds, share a code, and watch the room respond live. Nothing to install, no login for your audience.
            </motion.p>
            <motion.div variants={fadeUp} className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Magnetic>
                <Link to={cta} className="btn btn-primary h-13 px-8 text-[15px]">
                  Start for free <Icon name="arrowRight" className="h-4 w-4" />
                </Link>
              </Magnetic>
              <form onSubmit={submit} className="flex h-13 items-center gap-1 rounded-full border hairline bg-cream-50 p-1 pl-5 transition focus-within:border-ink-900/30 focus-within:ring-4 focus-within:ring-sage-300/40">
                <Icon name="ticket" className="h-4 w-4 text-ink-400" />
                <label htmlFor="landing-code" className="sr-only">Join code</label>
                <input
                  id="landing-code"
                  className="w-32 bg-transparent pl-1 font-data text-[15px] font-semibold uppercase tracking-[0.25em] outline-none placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-ink-400"
                  placeholder="Enter code"
                  autoComplete="off"
                  autoCapitalize="characters"
                  value={code}
                  onChange={(e) => setCode(cleanCode(e.target.value))}
                />
                <button className="btn btn-accent h-11 min-h-0 px-5" disabled={code.length !== 6}>Join</button>
              </form>
            </motion.div>
          </motion.div>

          {/* Product mock-up with parallax */}
          <motion.div
            id="product"
            initial={{ opacity: 0, y: 80 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.1, delay: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
            style={{ y: mockY, rotateX: mockRotate, transformPerspective: 1400 }}
            className="relative mx-auto mt-20 max-w-4xl text-left"
          >
            <div className="absolute -inset-x-10 -top-10 bottom-0 -z-10 animate-glow rounded-full bg-sage-300/40 blur-3xl" />
            <PresenterMock />
            <motion.div className="absolute -bottom-14 -right-4 hidden sm:block lg:-right-16" animate={{ y: [0, -12, 0] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}>
              <PhoneMock />
            </motion.div>
            <motion.div
              className="absolute -left-6 top-24 hidden items-center gap-3 rounded-2xl border hairline bg-cream-50 p-3 pr-5 shadow-[0_20px_40px_-20px_rgba(15,17,14,0.4)] md:flex lg:-left-16"
              animate={{ y: [0, -10, 0] }}
              transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
            >
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-sage-400 text-ink-950"><Icon name="zap" className="h-4 w-4" /></span>
              <span className="text-sm"><b className="font-data font-semibold">120 ms</b><span className="block text-xs text-ink-400">vote to screen</span></span>
            </motion.div>
          </motion.div>
        </section>

        {/* USE CASES MARQUEE */}
        <section id="uses" className="mt-24">
          <p className="text-center text-sm font-medium text-ink-400">Built for every room where people gather</p>
          <Marquee className="mt-6">
            {USES.map((u) => (
              <span key={u} className="flex items-center gap-3 whitespace-nowrap px-6 text-2xl font-semibold tracking-tight text-ink-300 transition hover:text-ink-900">
                <span className="h-1.5 w-1.5 rounded-full bg-sage-400" />
                {u}
              </span>
            ))}
          </Marquee>
        </section>

        {/* BENTO */}
        <section className="mx-auto max-w-6xl px-5 py-28">
          <Reveal className="max-w-2xl">
            <p className="eyebrow"><span className="h-px w-6 bg-ink-400" /> Features</p>
            <h2 className="mt-4 text-4xl font-semibold leading-tight sm:text-5xl">
              <SplitText text="Everything a live room needs," /> <span className="serif text-sage-600">nothing it doesn’t.</span>
            </h2>
          </Reveal>

          <motion.div className="mt-14 grid gap-4 md:grid-cols-6" variants={stagger(0.08)} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-80px' }}>
            <motion.div variants={fadeUp} className="md:col-span-4">
              <Spotlight dark className="h-full rounded-3xl bg-ink-900 text-cream-50">
                <div className="flex h-full flex-col justify-between gap-10 p-8 sm:flex-row">
                  <div className="max-w-xs">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-sage-400 text-ink-950"><Icon name="zap" /></span>
                    <h3 className="mt-6 text-2xl font-semibold">Real-time, for real</h3>
                    <p className="mt-2 text-cream-50/60">Votes land on the big screen in under 300 ms. Two hundred people can vote at once and nothing lags.</p>
                  </div>
                  <Sparkline />
                </div>
              </Spotlight>
            </motion.div>
            <motion.div variants={fadeUp} className="md:col-span-2">
              <Spotlight className="card h-full">
                <div className="flex h-full flex-col p-8">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-ink-900 text-sage-300"><Icon name="qr" /></span>
                  <h3 className="mt-6 text-xl font-semibold">No app, no signup</h3>
                  <p className="mt-2 text-ink-500">Scan a QR or type a code. Two taps and they are in.</p>
                  <div className="mt-auto flex gap-1.5 pt-8">
                    {'K7PQ2X'.split('').map((c, i) => (
                      <motion.span key={i} initial={{ y: 20, opacity: 0 }} whileInView={{ y: 0, opacity: 1 }} viewport={{ once: true }} transition={{ delay: 0.3 + i * 0.07 }} className="grid h-11 flex-1 place-items-center rounded-xl border hairline bg-white font-data text-lg font-semibold">
                        {c}
                      </motion.span>
                    ))}
                  </div>
                </div>
              </Spotlight>
            </motion.div>
            <motion.div variants={fadeUp} className="md:col-span-2">
              <Spotlight className="card h-full">
                <div className="p-8">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-ink-900 text-sage-300"><Icon name="cloud" /></span>
                  <h3 className="mt-6 text-xl font-semibold">Word clouds that breathe</h3>
                  <div className="mt-6 rounded-2xl bg-sage-100 p-5"><CloudTile /></div>
                </div>
              </Spotlight>
            </motion.div>
            <motion.div variants={fadeUp} className="md:col-span-2">
              <Spotlight className="card h-full">
                <div className="p-8">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-ink-900 text-sage-300"><Icon name="message" /></span>
                  <h3 className="mt-6 text-xl font-semibold">Moderated Q&amp;A</h3>
                  <div className="mt-6 rounded-2xl bg-cream-200 p-3"><QnaTile /></div>
                </div>
              </Spotlight>
            </motion.div>
            <motion.div variants={fadeUp} className="md:col-span-2">
              <Spotlight className="h-full rounded-3xl bg-sage-400">
                <div className="flex h-full flex-col p-8 text-ink-950">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-ink-950 text-sage-300"><Icon name="shield" /></span>
                  <h3 className="mt-6 text-xl font-semibold">Fair by design</h3>
                  <p className="mt-2 text-ink-800/80">One vote per person, rate limits, a profanity filter and host moderation.</p>
                  <div className="mt-auto flex flex-wrap gap-2 pt-8">
                    {['1 vote each', 'Rate limited', 'Filtered'].map((t) => (
                      <span key={t} className="rounded-full bg-ink-950/10 px-3 py-1 text-xs font-semibold">{t}</span>
                    ))}
                  </div>
                </div>
              </Spotlight>
            </motion.div>
          </motion.div>
        </section>

        {/* HOW IT WORKS */}
        <section id="how" className="relative overflow-hidden bg-ink-950 py-28 text-cream-50">
          <div className="absolute inset-0 bg-grid-dark [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
          <div className="absolute left-1/2 top-0 h-80 w-[50rem] -translate-x-1/2 animate-glow rounded-full bg-sage-500/15 blur-3xl" />
          <div className="relative mx-auto max-w-6xl px-5">
            <Reveal className="text-center">
              <p className="eyebrow justify-center !text-cream-50/50">How it works</p>
              <h2 className="mt-4 text-4xl font-semibold sm:text-5xl">
                Three steps. <span className="serif text-sage-300">Zero friction.</span>
              </h2>
            </Reveal>
            <div className="relative mt-20 grid gap-10 md:grid-cols-3">
              <svg className="absolute left-[16%] right-[16%] top-7 hidden h-2 w-[68%] md:block" viewBox="0 0 100 2" preserveAspectRatio="none" aria-hidden="true">
                <motion.line x1="0" y1="1" x2="100" y2="1" stroke="#A3B888" strokeWidth="0.4" strokeDasharray="1.5 1.5" initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1.6, ease: 'easeInOut' }} />
              </svg>
              {STEPS.map((s, i) => (
                <Reveal key={s.n} delay={i * 0.15} className="relative text-center">
                  <motion.div whileHover={{ scale: 1.08, rotate: -4 }} className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-sage-400 text-ink-950">
                    <Icon name={s.icon} className="h-6 w-6" />
                  </motion.div>
                  <p className="serif mt-6 text-5xl text-cream-50/20">{s.n}</p>
                  <h3 className="mt-1 text-xl font-semibold">{s.title}</h3>
                  <p className="mx-auto mt-2 max-w-xs text-cream-50/55">{s.text}</p>
                </Reveal>
              ))}
            </div>

            <div className="mt-24 grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-cream-50/10 bg-cream-50/10 md:grid-cols-4">
              {[
                { v: 300, s: 'ms', l: 'Vote to screen' },
                { v: 200, s: '+', l: 'Live voters per room' },
                { v: 5, s: '', l: 'Question types' },
                { v: 0, s: '', l: 'Sign-ups for guests' },
              ].map((x) => (
                <div key={x.l} className="bg-ink-950 p-8">
                  <p className="font-data text-5xl font-semibold tracking-tight">
                    <AnimatedNumber value={x.v} /><span className="text-sage-400">{x.s}</span>
                  </p>
                  <p className="mt-2 text-sm text-cream-50/50">{x.l}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-6xl px-5 py-28">
          <Reveal>
            <div className="relative overflow-hidden rounded-[2.5rem] bg-sage-400 px-8 py-20 text-center text-ink-950 sm:px-16">
              <motion.div className="absolute -left-24 -top-24 h-80 w-80 rounded-full border border-ink-950/10" animate={{ rotate: 360 }} transition={{ duration: 40, repeat: Infinity, ease: 'linear' }} />
              <motion.div className="absolute -bottom-32 -right-20 h-96 w-96 rounded-full border border-dashed border-ink-950/15" animate={{ rotate: -360 }} transition={{ duration: 60, repeat: Infinity, ease: 'linear' }} />
              <h2 className="relative mx-auto max-w-2xl text-4xl font-semibold leading-tight sm:text-6xl">
                Ready to hear from <span className="serif">your audience?</span>
              </h2>
              <p className="relative mx-auto mt-5 max-w-md text-ink-800/80">Set up your first poll in under a minute. Free for hosts, effortless for everyone else.</p>
              <Magnetic className="relative mt-10">
                <Link to={cta} className="btn btn-primary h-13 px-9 text-[15px]">
                  Start a session <Icon name="arrowUpRight" className="h-4 w-4" />
                </Link>
              </Magnetic>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="border-t hairline">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-5 py-10 sm:flex-row">
          <Logo />
          <div className="flex gap-6 text-sm text-ink-500">
            <Link to="/join" className="hover:text-ink-900">Join a session</Link>
            <Link to="/register" className="hover:text-ink-900">Create account</Link>
            <Link to="/login" className="hover:text-ink-900">Log in</Link>
          </div>
          <p className="text-sm text-ink-400">© {new Date().getFullYear()} PulsePoll</p>
        </div>
      </footer>
    </div>
  );
}

/** Live line chart for the "real-time" bento tile. */
function Sparkline() {
  const [pts, setPts] = useState(() => Array.from({ length: 24 }, (_, i) => 30 + Math.sin(i / 2) * 12 + i));
  useEffect(() => {
    const t = setInterval(() => setPts((p) => [...p.slice(1), Math.max(10, Math.min(90, p[p.length - 1] + (Math.random() - 0.4) * 14))]), 700);
    return () => clearInterval(t);
  }, []);
  const d = pts.map((y, i) => `${(i / (pts.length - 1)) * 300},${100 - y}`).join(' L ');
  return (
    <div className="relative w-full max-w-sm self-end">
      <div className="mb-3 flex items-center justify-between text-xs text-cream-50/50">
        <span>Votes / second</span>
        <span className="flex items-center gap-1.5 font-data text-sage-300"><LiveDot /> <AnimatedNumber value={Math.round(pts[pts.length - 1])} /></span>
      </div>
      <svg viewBox="0 0 300 100" className="h-40 w-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id="spark-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#A3B888" stopOpacity=".35" />
            <stop offset="1" stopColor="#A3B888" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[25, 50, 75].map((y) => <line key={y} x1="0" x2="300" y1={y} y2={y} stroke="#F5F2EA" strokeOpacity=".06" />)}
        <path d={`M ${d} L 300,100 L 0,100 Z`} fill="url(#spark-fill)" style={{ transition: 'd .6s ease' }} />
        <path d={`M ${d}`} fill="none" stroke="#A3B888" strokeWidth="2.5" strokeLinejoin="round" style={{ transition: 'd .6s ease' }} />
        <circle cx="300" cy={100 - pts[pts.length - 1]} r="5" fill="#A3B888" style={{ transition: 'cy .6s ease' }} />
      </svg>
    </div>
  );
}
