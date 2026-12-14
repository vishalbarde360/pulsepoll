import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Logo } from '../components/ui';
import { AuroraBackground, AnimatedNumber, Reveal, RotatingWords, fadeUp, stagger, LiveDot } from '../components/fx';
import { Person, PhonePoll, LaptopCloud, QnaStack } from '../components/Illustrations';
import { useAuth } from '../store/authStore';
import { cleanCode } from '../lib/utils';

const FEATURES = [
  { icon: '⚡', title: 'Real-time', text: 'Votes land on the big screen in under 300 ms. No refresh, ever.', tone: '#E6EBDF' },
  { icon: '📱', title: 'No sign-up', text: 'Your audience scans a QR or types a 6-character code and votes in two taps.', tone: '#F2E9DC' },
  { icon: '🛡️', title: 'Fair & safe', text: 'One vote per person, rate limits, profanity filter and host moderation.', tone: '#E2E9E5' },
];

const ROOMS = [
  { title: 'Teachers check who is lost, right now', person: { skin: '#E3B998', hair: '#5A3A24', shirt: '#AD8259', hairStyle: 'short' }, bg: '#E5D3BA' },
  { title: 'Organisers run polls on stage', person: { skin: '#C99474', hair: '#2C2A1C', shirt: '#E5D3BA', hairStyle: 'curly' }, bg: '#AEBB9F' },
  { title: 'Team leads get honest feedback', person: { skin: '#8D5B3E', hair: '#1F1B16', shirt: '#3A4434', hairStyle: 'short' }, bg: '#D3CFAF' },
  { title: 'Speakers take the best questions', person: { skin: '#EBC6A6', hair: '#72543A', shirt: '#F2E9DC', hairStyle: 'long' }, bg: '#C7D3CC' },
];

const SOCIALS = ['in', 'X', '▶', '◎'];

export default function Landing() {
  const [code, setCode] = useState('');
  const navigate = useNavigate();
  const authed = useAuth((s) => s.status === 'authed');
  const cta = authed ? '/dashboard' : '/register';

  const submit = (e) => {
    e.preventDefault();
    if (code.length === 6) navigate(`/join/${code}`);
  };

  return (
    <div className="relative min-h-screen px-3 py-4 sm:px-6 sm:py-8">
      <AuroraBackground intensity={0.7} />

      {/* The whole site sits on one large rounded sheet, like the reference */}
      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }}
        className="mx-auto max-w-6xl overflow-hidden rounded-[2.5rem] bg-paper shadow-[0_40px_120px_-40px_rgba(42,49,38,0.45)]"
      >
        {/* NAV */}
        <header className="flex items-center justify-between gap-4 px-6 py-5 sm:px-10">
          <Logo />
          <nav className="hidden items-center gap-1 rounded-full bg-surface px-2 py-1.5 md:flex">
            {[['Features', '#features'], ['Use cases', '#rooms'], ['How it works', '#how']].map(([l, h]) => (
              <a key={h} href={h} className="rounded-full px-4 py-1.5 text-sm font-medium text-sage-800 transition hover:bg-paper hover:shadow-sm">{l}</a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {!authed && <Link to="/login" className="hidden px-3 text-sm font-semibold text-sage-800 hover:text-ink sm:inline">Log in</Link>}
            <Link to={cta} className="btn btn-primary min-h-10 px-5 text-sm">{authed ? 'Dashboard' : 'Get started'}</Link>
          </div>
        </header>

        {/* HERO */}
        <section className="grid items-center gap-10 px-6 pb-14 pt-6 sm:px-10 lg:grid-cols-[1.1fr_1fr]">
          <motion.div variants={stagger(0.12, 0.2)} initial="hidden" animate="show">
            <motion.p variants={fadeUp} className="eyebrow">Live polling · Q&amp;A · Word clouds</motion.p>
            <motion.h1 variants={fadeUp} className="mt-4 text-5xl font-semibold leading-[1.05] text-ink sm:text-6xl">
              Hear every voice in your <RotatingWords words={['classroom', 'meetup', 'all-hands', 'webinar']} />
            </motion.h1>
            <motion.p variants={fadeUp} className="mt-5 max-w-md text-base leading-relaxed text-stone-600">
              Create a poll in 30 seconds, share a code, and watch the room respond live. Nothing to install and no login for your audience.
            </motion.p>
            <motion.div variants={fadeUp} className="mt-8 flex flex-wrap items-center gap-3">
              <Link to={cta} className="btn btn-primary px-7">Start a free session</Link>
              <a href="#how" className="btn btn-ghost">See how it works ↓</a>
            </motion.div>

            <motion.form variants={fadeUp} onSubmit={submit} className="mt-10 max-w-sm">
              <label htmlFor="landing-code" className="label text-xs font-medium text-stone-500">Joining a session? Enter the code</label>
              <div className="flex items-center gap-2 rounded-full border border-sand-200 bg-white p-1.5 pl-5 shadow-sm transition focus-within:border-sage-500 focus-within:ring-4 focus-within:ring-sage-500/15">
                <input
                  id="landing-code"
                  className="w-full bg-transparent font-data text-lg font-semibold uppercase tracking-[0.3em] outline-none placeholder:text-sand-300"
                  placeholder="ABC234"
                  autoComplete="off"
                  autoCapitalize="characters"
                  value={code}
                  onChange={(e) => setCode(cleanCode(e.target.value))}
                />
                <motion.button whileTap={{ scale: 0.92 }} className="btn btn-primary min-h-10 shrink-0 px-5 text-sm" disabled={code.length !== 6}>Join</motion.button>
              </div>
            </motion.form>
          </motion.div>

          {/* hero "photo" */}
          <motion.div
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 1, delay: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
            className="relative h-[28rem] overflow-hidden rounded-[2rem] bg-gradient-to-br from-sand-100 via-sand-200 to-sage-200"
          >
            <div className="absolute right-6 top-6 h-24 w-16 rounded-xl bg-paper/60" />
            <div className="absolute right-24 top-10 h-16 w-4 rounded-full bg-sand-300/70" />
            <Person className="absolute -bottom-2 left-4 w-64 sm:w-72" skin="#E8BF9C" hair="#8F6A47" shirt="#FAF8F4" hairStyle="long" />
            <motion.div className="absolute bottom-6 right-6" animate={{ y: [0, -12, 0], rotate: [-4, -2, -4] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}>
              <PhonePoll />
            </motion.div>
            <motion.div
              className="absolute left-6 top-6 flex items-center gap-2 rounded-full bg-paper/90 px-4 py-2 text-xs font-semibold shadow-md backdrop-blur"
              animate={{ y: [0, -6, 0] }}
              transition={{ duration: 4, repeat: Infinity }}
            >
              <LiveDot color="bg-terra-500" className="!h-2 !w-2" /> 128 people voting
            </motion.div>
          </motion.div>
        </section>

        {/* SECONDARY BAR */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-y border-sand-100 px-6 py-5 sm:px-10">
          <span className="text-lg font-semibold">PulsePoll</span>
          <div className="flex flex-wrap gap-6 text-sm font-medium text-sage-800">
            {[['300', 'ms', 'vote to screen'], ['200', '+', 'live voters'], ['5', '', 'question types']].map(([v, s, l]) => (
              <span key={l}><b className="font-data text-ink"><AnimatedNumber value={Number(v)} />{s}</b> {l}</span>
            ))}
          </div>
          <Link to={cta} className="btn btn-secondary min-h-10 px-5 text-sm">Host your first poll</Link>
        </div>

        {/* BANNER */}
        <Reveal className="px-4 pt-10 sm:px-8">
          <section className="relative grid overflow-hidden rounded-[2rem] bg-sage-800 lg:grid-cols-2">
            <div className="absolute -left-20 -top-24 h-72 w-72 rounded-full bg-sage-700/70" />
            <div className="relative z-10 flex flex-col justify-center p-8 sm:p-12">
              <h2 className="text-4xl font-semibold leading-tight text-paper sm:text-5xl">Let’s hear your audience together!</h2>
              <p className="mt-4 max-w-sm text-sage-200">Polls, word clouds and moderated Q&amp;A on one calm, beautiful screen.</p>
              <Link to={cta} className="btn btn-light mt-8 w-fit px-7">Start for free ↗</Link>
            </div>
            <div className="relative flex items-end justify-center px-6 pb-0 pt-6 lg:pt-14">
              <motion.div initial={{ y: 60, opacity: 0 }} whileInView={{ y: 0, opacity: 1 }} viewport={{ once: true }} transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }} className="w-full">
                <LaptopCloud />
              </motion.div>
            </div>
          </section>
        </Reveal>

        {/* THREE FEATURES */}
        <section id="features" className="px-6 py-14 sm:px-10">
          <motion.div className="grid gap-8 md:grid-cols-3 md:divide-x md:divide-sand-200" variants={stagger(0.15)} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }}>
            {FEATURES.map((f) => (
              <motion.div key={f.title} variants={fadeUp} className="md:px-8 md:first:pl-0">
                <div className="flex items-center gap-3">
                  <motion.span whileHover={{ rotate: 20, scale: 1.1 }} className="grid h-12 w-12 place-items-center rounded-full text-xl" style={{ backgroundColor: f.tone }}>
                    {f.icon}
                  </motion.span>
                  <h3 className="text-lg font-semibold">{f.title}</h3>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-stone-600">{f.text}</p>
              </motion.div>
            ))}
          </motion.div>
        </section>

        {/* ROOMS (portrait cards) */}
        <section id="rooms" className="bg-surface/70 px-6 py-14 sm:px-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <Reveal>
              <p className="eyebrow">Use cases</p>
              <h2 className="mt-2 text-3xl font-semibold">Made for every room</h2>
            </Reveal>
            <Link to={cta} className="text-sm font-semibold text-sage-700 hover:text-ink">Explore all →</Link>
          </div>
          <motion.div className="mt-8 grid grid-cols-2 gap-5 lg:grid-cols-4" variants={stagger(0.1)} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }}>
            {ROOMS.map((r) => (
              <motion.article key={r.title} variants={fadeUp} whileHover={{ y: -8 }} className="group">
                <div className="relative aspect-[4/5] overflow-hidden rounded-[1.5rem]" style={{ backgroundColor: r.bg }}>
                  <motion.div className="absolute inset-x-0 bottom-0 flex justify-center transition-transform duration-700 group-hover:scale-105">
                    <Person className="w-[85%]" {...r.person} />
                  </motion.div>
                  <span className="absolute left-3 top-3 rounded-full bg-paper/80 px-3 py-1 text-[11px] font-semibold backdrop-blur">Live</span>
                </div>
                <p className="mt-3 text-sm font-semibold leading-snug">{r.title}</p>
              </motion.article>
            ))}
          </motion.div>
        </section>

        {/* HOW IT WORKS: list rows */}
        <section id="how" className="space-y-5 px-6 py-14 sm:px-10">
          <Reveal>
            <p className="eyebrow">How it works</p>
            <h2 className="mt-2 text-3xl font-semibold">Two things your audience will love</h2>
          </Reveal>
          {[
            {
              title: 'Live polls & word clouds',
              text: 'Multiple choice, multi-select, rating scales, word clouds and open text. Results animate on screen as each vote arrives, and stay hidden until you reveal them.',
              visual: <div className="flex h-full items-center justify-center bg-sage-200 p-4"><PhonePoll className="scale-[0.72]" /></div>,
              tags: ['📊', '☁️', '★'],
            },
            {
              title: 'Moderated audience Q&A',
              text: 'People ask anonymously or by nickname and upvote the best questions. You approve, pin, hide or mark them answered, and the list updates instantly for everyone.',
              visual: <div className="flex h-full items-center bg-sand-200 p-5"><QnaStack className="w-full" /></div>,
              tags: ['🙋', '📌', '✓'],
            },
          ].map((row, i) => (
            <Reveal key={row.title} delay={i * 0.1}>
              <article className="grid items-center gap-6 rounded-[1.75rem] border border-sand-100 bg-paper p-4 transition hover:shadow-[0_20px_50px_-25px_rgba(42,49,38,0.35)] sm:grid-cols-[14rem_1fr]">
                <div className="h-48 overflow-hidden rounded-[1.25rem]">{row.visual}</div>
                <div className="pr-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xl font-semibold">{row.title}</h3>
                    <span className="rounded-full border border-sand-200 px-3 py-1 text-xs font-medium text-stone-500">Step {i + 1}</span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-stone-600">{row.text}</p>
                  <div className="mt-4 flex items-center justify-between">
                    <div className="flex gap-2">
                      {row.tags.map((t) => (
                        <motion.span key={t} whileHover={{ y: -3 }} className="grid h-9 w-9 place-items-center rounded-full border border-sand-200 text-sm">{t}</motion.span>
                      ))}
                    </div>
                    <Link to={cta} className="btn btn-primary min-h-9 px-5 text-sm">Try it</Link>
                  </div>
                </div>
              </article>
            </Reveal>
          ))}
        </section>

        {/* FOOTER */}
        <footer className="bg-night px-6 pb-8 pt-12 text-paper sm:px-10">
          <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
            <div>
              <Logo light />
              <p className="mt-4 max-w-xs text-sm text-stone-400">Real-time polls and Q&amp;A for classrooms, meetups and teams.</p>
            </div>
            <div>
              <p className="text-sm font-semibold">Product</p>
              <ul className="mt-3 space-y-2 text-sm text-stone-400">
                <li><a href="#features" className="hover:text-paper">Features</a></li>
                <li><a href="#rooms" className="hover:text-paper">Use cases</a></li>
                <li><a href="#how" className="hover:text-paper">How it works</a></li>
              </ul>
            </div>
            <div>
              <p className="text-sm font-semibold">Get going</p>
              <ul className="mt-3 space-y-2 text-sm text-stone-400">
                <li><Link to="/join" className="hover:text-paper">Join a session</Link></li>
                <li><Link to="/register" className="hover:text-paper">Create account</Link></li>
                <li><Link to="/login" className="hover:text-paper">Log in</Link></li>
              </ul>
            </div>
            <div>
              <p className="text-sm font-semibold">Follow along</p>
              <div className="mt-3 flex gap-2">
                {SOCIALS.map((s, i) => (
                  <motion.span
                    key={s}
                    whileHover={{ y: -4, backgroundColor: '#FAF8F4', color: '#23231F' }}
                    className={i === 1 ? 'grid h-10 w-10 place-items-center rounded-full bg-paper text-sm font-semibold text-ink' : 'grid h-10 w-10 place-items-center rounded-full border border-white/20 text-sm font-semibold'}
                  >
                    {s}
                  </motion.span>
                ))}
              </div>
            </div>
          </div>
          <p className="mt-12 border-t border-white/10 pt-6 text-center text-xs text-stone-500">© {new Date().getFullYear()} PulsePoll · Built with React, Node, Socket.io and MongoDB</p>
        </footer>
      </motion.div>
    </div>
  );
}
