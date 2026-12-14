import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { api, errorMessage } from '../lib/api';
import { Logo, Spinner, ErrorNote } from '../components/ui';
import Icon from '../components/Icon';
import { Backdrop } from '../components/fx';
import { cleanCode, storage, cx, initials } from '../lib/utils';

/** Six animated boxes in front of one real input (keeps paste and mobile keyboards working). */
function CodeBoxes({ value, onChange, invalid }) {
  const ref = useRef(null);
  const [focused, setFocused] = useState(false);
  return (
    <motion.div className="relative mt-8 cursor-text" onClick={() => ref.current?.focus()} animate={invalid ? { x: [0, -10, 10, -6, 6, 0] } : { x: 0 }} transition={{ duration: 0.4 }}>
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
            <div
              key={i}
              className={cx(
                'relative grid aspect-[4/5] place-items-center rounded-2xl border bg-white font-data text-3xl font-semibold transition-all duration-300',
                ch ? 'border-ink-900 bg-ink-900 text-cream-50' : active ? 'border-ink-900/40 ring-4 ring-sage-300/50' : invalid ? 'border-ink-900/30' : 'border-ink-900/10'
              )}
            >
              <AnimatePresence mode="popLayout">
                {ch ? (
                  <motion.span key={ch + i} initial={{ y: 18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -18, opacity: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 26 }}>
                    {ch}
                  </motion.span>
                ) : active ? (
                  <motion.span className="h-7 w-0.5 rounded bg-ink-900" animate={{ opacity: [1, 0, 1] }} transition={{ duration: 1, repeat: Infinity }} />
                ) : null}
              </AnimatePresence>
            </div>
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

  const enter = (e) => {
    e.preventDefault();
    storage.set('pp_nick', nickname.trim().slice(0, 30));
    navigate(`/play/${session.code}`);
  };

  return (
    <div className="relative flex min-h-screen flex-col px-5 py-6">
      <Backdrop />
      <Logo className="mx-auto" />
      <div className="mx-auto my-auto w-full max-w-sm py-10">
        <AnimatePresence mode="wait">
          {!session ? (
            <motion.form
              key="code"
              onSubmit={(e) => { e.preventDefault(); check(); }}
              className="card p-8"
              initial={{ opacity: 0, y: 30, filter: 'blur(8px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, x: -50, filter: 'blur(8px)' }}
              transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-ink-900 text-sage-300">
                <Icon name="ticket" className="h-6 w-6" />
              </div>
              <h1 className="mt-6 text-3xl font-semibold">Join a <span className="serif text-sage-600">session</span></h1>
              <p className="mt-1.5 text-ink-500">Enter the 6-character code shown on screen.</p>
              <CodeBoxes value={code} onChange={(v) => { setCode(v); setError(''); }} invalid={!!error} />
              <AnimatePresence>{error && <motion.div className="mt-4" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}><ErrorNote>{error}</ErrorNote></motion.div>}</AnimatePresence>
              <button className="btn btn-primary mt-6 h-13 w-full text-[15px]" disabled={code.length !== 6 || busy}>
                {busy ? <Spinner /> : <>Continue <Icon name="arrowRight" className="h-4 w-4" /></>}
              </button>
            </motion.form>
          ) : (
            <motion.form
              key="nick"
              onSubmit={enter}
              className="card p-8"
              initial={{ opacity: 0, x: 50, filter: 'blur(8px)' }}
              animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
              transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <div className="relative mx-auto h-20 w-20">
                <span className="absolute inset-0 animate-pulse-ring rounded-full bg-sage-300" />
                <motion.div layout className="relative grid h-20 w-20 place-items-center rounded-full bg-ink-900 text-2xl font-semibold text-sage-300">
                  <AnimatePresence mode="popLayout">
                    <motion.span key={initials(nickname)} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }}>
                      {nickname.trim() ? initials(nickname) : <Icon name="user" className="h-8 w-8" />}
                    </motion.span>
                  </AnimatePresence>
                </motion.div>
              </div>
              <p className="eyebrow mt-6 w-full justify-center">You are joining</p>
              <h1 className="mt-2 text-center text-2xl font-semibold">{session.title}</h1>
              <label htmlFor="nick" className="label mt-8">Nickname <span className="font-normal text-ink-400">(optional)</span></label>
              <input id="nick" className="input h-13" placeholder="Leave empty for a random name" maxLength={30} autoComplete="nickname" value={nickname} onChange={(e) => setNickname(e.target.value)} />
              <button className="btn btn-primary mt-4 h-13 w-full text-[15px]" autoFocus>
                Enter session <Icon name="arrowRight" className="h-4 w-4" />
              </button>
              <button type="button" className="btn btn-ghost mt-2 w-full" onClick={() => { setSession(null); setCode(''); }}>Use a different code</button>
            </motion.form>
          )}
        </AnimatePresence>
        <p className="mt-6 flex items-center justify-center gap-2 text-center text-xs text-ink-400">
          <Icon name="lock" className="h-3.5 w-3.5" /> No account needed. No personal data stored.
        </p>
      </div>
    </div>
  );
}
