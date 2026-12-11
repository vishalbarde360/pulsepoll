import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { api, errorMessage } from '../lib/api';
import { Logo, Spinner } from '../components/ui';
import { AuroraBackground } from '../components/fx';
import { cleanCode, storage, cx } from '../lib/utils';

const AVATARS = ['🦊', '🐼', '🦄', '🐯', '🐙', '🦉', '🐸', '🐧'];

/** Six animated boxes in front of one real input (keeps paste + mobile keyboards working). */
function CodeBoxes({ value, onChange, invalid }) {
  const ref = useRef(null);
  const [focused, setFocused] = useState(false);
  return (
    <motion.div
      className="relative mt-7 cursor-text"
      onClick={() => ref.current?.focus()}
      animate={invalid ? { x: [0, -12, 12, -8, 8, 0] } : { x: 0 }}
      transition={{ duration: 0.45 }}
    >
      <input
        ref={ref}
        id="code"
        aria-label="Join code"
        className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
        autoFocus
        autoComplete="off"
        autoCapitalize="characters"
        value={value}
        onChange={(e) => onChange(cleanCode(e.target.value))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
      <div className="grid grid-cols-6 gap-2" aria-hidden="true">
        {Array.from({ length: 6 }).map((_, i) => {
          const ch = value[i];
          const active = focused && i === Math.min(value.length, 5);
          return (
            <motion.div
              key={i}
              className={cx(
                'grid aspect-[4/5] place-items-center rounded-2xl border-2 bg-white font-data text-3xl font-extrabold transition-colors',
                invalid ? 'border-rose-300' : ch ? 'border-primary text-primary shadow-lg shadow-violet-500/20' : active ? 'border-fuchsia-400' : 'border-violet-100'
              )}
              animate={active ? { scale: [1, 1.06, 1] } : { scale: 1 }}
              transition={active ? { duration: 1.2, repeat: Infinity } : undefined}
            >
              <AnimatePresence mode="popLayout">
                {ch ? (
                  <motion.span key={ch + i} initial={{ y: 20, opacity: 0, scale: 0.4 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -20, opacity: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 20 }}>
                    {ch}
                  </motion.span>
                ) : active ? (
                  <motion.span className="h-8 w-0.5 rounded bg-fuchsia-500" animate={{ opacity: [1, 0, 1] }} transition={{ duration: 1, repeat: Infinity }} />
                ) : null}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}

export default function Join() {
  const params = useParams();
  const navigate = useNavigate();
  const [code, setCode] = useState(cleanCode(params.code));
  const [session, setSession] = useState(null);
  const [nickname, setNickname] = useState(storage.get('pp_nick') || '');
  const [avatar, setAvatar] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const check = async (c = code) => {
    if (c.length !== 6) return;
    setBusy(true);
    setError('');
    try {
      const { data } = await api.get(`/join/${c}`);
      setSession(data.session);
    } catch (err) {
      setError(errorMessage(err, 'Could not find that session'));
    } finally {
      setBusy(false);
    }
  };

  // A QR link (/join/ABC234) pre-fills the code and checks it right away.
  useEffect(() => {
    const c = cleanCode(params.code);
    if (c.length === 6) check(c);
  }, [params.code]);

  // Spin through avatars for a playful touch.
  useEffect(() => {
    if (!session) return undefined;
    const t = setInterval(() => setAvatar((a) => (a + 1) % AVATARS.length), 1400);
    return () => clearInterval(t);
  }, [session]);

  const enter = (e) => {
    e.preventDefault();
    storage.set('pp_nick', nickname.trim().slice(0, 30));
    navigate(`/play/${session.code}`);
  };

  return (
    <div className="relative flex min-h-screen flex-col px-5 py-6">
      <AuroraBackground intensity={0.8} />
      <Logo className="mx-auto" />
      <div className="mx-auto mt-10 w-full max-w-sm">
        <AnimatePresence mode="wait">
          {!session ? (
            <motion.form
              key="code"
              onSubmit={(e) => { e.preventDefault(); check(); }}
              className="card p-7"
              initial={{ opacity: 0, y: 30, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: -60, rotate: -4 }}
              transition={{ type: 'spring', stiffness: 160, damping: 20 }}
            >
              <motion.div animate={{ rotate: [0, -10, 10, 0] }} transition={{ duration: 2, repeat: Infinity, repeatDelay: 1.5 }} className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-pink-500 text-3xl shadow-lg shadow-fuchsia-500/40">
                🎟️
              </motion.div>
              <h1 className="mt-4 text-center text-2xl font-extrabold">Join a session</h1>
              <p className="mt-1 text-center text-slate-500">Enter the code shown on screen</p>
              <CodeBoxes value={code} onChange={(v) => { setCode(v); setError(''); }} invalid={!!error} />
              <AnimatePresence>
                {error && (
                  <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-center text-sm font-semibold text-rose-700">
                    {error}
                  </motion.p>
                )}
              </AnimatePresence>
              <button className="btn btn-primary mt-5 h-14 w-full text-lg" disabled={code.length !== 6 || busy}>
                {busy ? <Spinner /> : 'Continue →'}
              </button>
            </motion.form>
          ) : (
            <motion.form
              key="nick"
              onSubmit={enter}
              className="card p-7 text-center"
              initial={{ opacity: 0, x: 60, rotate: 4 }}
              animate={{ opacity: 1, x: 0, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 160, damping: 20 }}
            >
              <div className="relative mx-auto h-24 w-24">
                <span className="absolute inset-0 animate-pulse-ring rounded-full bg-fuchsia-300" />
                <div className="relative grid h-24 w-24 place-items-center rounded-full bg-gradient-to-br from-violet-500 via-fuchsia-500 to-pink-500 shadow-xl shadow-fuchsia-500/40">
                  <AnimatePresence mode="popLayout">
                    <motion.span key={avatar} className="text-5xl" initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0, rotate: 90 }} transition={{ type: 'spring', stiffness: 300, damping: 15 }}>
                      {AVATARS[avatar]}
                    </motion.span>
                  </AnimatePresence>
                </div>
              </div>
              <p className="mt-5 text-sm font-bold text-primary">You are joining</p>
              <h1 className="mt-1 text-2xl font-extrabold">{session.title}</h1>
              <label htmlFor="nick" className="label mt-6 text-left">Nickname <span className="font-normal text-slate-400">(optional)</span></label>
              <input
                id="nick"
                className="input h-14 text-lg"
                placeholder="Leave empty for a fun random name"
                maxLength={30}
                autoComplete="nickname"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
              />
              <button className="btn btn-primary mt-4 h-14 w-full text-lg" autoFocus>Let’s go 🚀</button>
              <button type="button" className="btn btn-ghost mt-2 w-full" onClick={() => { setSession(null); setCode(''); }}>Use a different code</button>
            </motion.form>
          )}
        </AnimatePresence>
        <p className="mt-6 text-center text-xs font-semibold text-slate-400">🔒 No account needed. We don’t store any personal data.</p>
      </div>
    </div>
  );
}
