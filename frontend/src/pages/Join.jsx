import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api, errorMessage } from '../lib/api';
import { Logo, Spinner } from '../components/ui';
import { cleanCode, storage } from '../lib/utils';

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
    <div className="flex min-h-screen flex-col bg-[radial-gradient(ellipse_at_top,_#CCFBF1_0%,_transparent_55%)] px-5 py-6">
      <Logo className="mx-auto" />
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mx-auto mt-12 w-full max-w-sm">
        {!session ? (
          <form onSubmit={(e) => { e.preventDefault(); check(); }} className="card p-6">
            <h1 className="text-center text-2xl font-extrabold">Join a session</h1>
            <p className="mt-1 text-center text-slate-500">Enter the code shown on screen</p>
            <label htmlFor="code" className="sr-only">Join code</label>
            <input
              id="code"
              className="input mt-6 h-16 text-center font-data text-3xl font-extrabold uppercase tracking-[0.35em]"
              placeholder="ABC234"
              autoFocus
              autoComplete="off"
              autoCapitalize="characters"
              value={code}
              onChange={(e) => { setCode(cleanCode(e.target.value)); setError(''); }}
              aria-invalid={!!error}
              aria-describedby={error ? 'code-error' : undefined}
            />
            {error && <p id="code-error" role="alert" className="mt-3 rounded-xl bg-rose-50 px-4 py-3 text-center text-sm font-medium text-rose-700">{error}</p>}
            <button className="btn btn-primary mt-4 h-14 w-full text-lg" disabled={code.length !== 6 || busy}>
              {busy ? <Spinner /> : 'Continue'}
            </button>
          </form>
        ) : (
          <form onSubmit={enter} className="card p-6">
            <p className="text-center text-sm font-semibold text-primary">You are joining</p>
            <h1 className="mt-1 text-center text-2xl font-extrabold">{session.title}</h1>
            <label htmlFor="nick" className="label mt-6">Nickname <span className="font-normal text-slate-400">(optional)</span></label>
            <input
              id="nick"
              className="input h-14 text-lg"
              placeholder="Leave empty for a fun random name"
              maxLength={30}
              autoComplete="nickname"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
            />
            <button className="btn btn-primary mt-4 h-14 w-full text-lg" autoFocus>Let’s go →</button>
            <button type="button" className="btn btn-ghost mt-2 w-full" onClick={() => { setSession(null); setCode(''); }}>Use a different code</button>
          </form>
        )}
        <p className="mt-6 text-center text-xs text-slate-400">No account needed. We don’t store any personal data.</p>
      </motion.div>
    </div>
  );
}
