// Simulates many participants joining a live session and voting on the open question.
// Usage: npm run load-test -- <JOIN_CODE> [clients=200] [url=http://localhost:5000]
// Open a multiple choice / rating / word cloud question in the presenter first.
import crypto from 'node:crypto';
import { io } from 'socket.io-client';

const [code, clientsArg = '200', url = 'http://localhost:5000'] = process.argv.slice(2);
if (!code) {
  console.log('Usage: npm run load-test -- <JOIN_CODE> [clients] [url]');
  process.exit(1);
}
const N = Number(clientsArg);
const latencies = [];
let joined = 0;
let accepted = 0;
let rejected = 0;

const ack = (s, ev, payload) => new Promise((res) => s.timeout(10000).emit(ev, payload, (err, r) => res(err ? { ok: false, reason: 'TIMEOUT' } : r)));

function pickChoice(q) {
  if (q.type === 'mcq') return q.options[Math.floor(Math.random() * q.options.length)].id;
  if (q.type === 'multi') return q.options.filter(() => Math.random() > 0.5).map((o) => o.id).concat(q.options[0].id);
  if (q.type === 'rating') return String(1 + Math.floor(Math.random() * 5));
  if (q.type === 'cloud') return [['react', 'vue', 'svelte', 'node', 'mongo'][Math.floor(Math.random() * 5)]];
  return `Load test answer ${Math.random().toString(36).slice(2, 7)}`;
}

async function client(i) {
  const s = io(url, { transports: ['websocket'], forceNew: true });
  await new Promise((r) => s.on('connect', r));
  const res = await ack(s, 'session:join', { code, nickname: `Bot ${i}`, deviceToken: crypto.randomBytes(16).toString('hex') });
  if (!res.ok) {
    console.error('join failed', res.reason);
    return s;
  }
  joined++;
  const q = res.snapshot.question;
  if (!q || q.state !== 'open') return s;
  await new Promise((r) => setTimeout(r, Math.random() * 10000)); // spread votes over 10 s
  const t0 = performance.now();
  const v = await ack(s, 'vote:submit', { questionId: q.id, choice: pickChoice(q) });
  latencies.push(performance.now() - t0);
  if (v.ok) accepted++;
  else rejected++;
  return s;
}

const started = Date.now();
const sockets = await Promise.all(Array.from({ length: N }, (_, i) => client(i)));
latencies.sort((a, b) => a - b);
const p = (x) => (latencies.length ? latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * x))].toFixed(1) : '-');
console.log(`clients=${N} joined=${joined} votes ok=${accepted} rejected=${rejected} in ${((Date.now() - started) / 1000).toFixed(1)}s`);
console.log(`vote ack latency ms: p50=${p(0.5)} p95=${p(0.95)} max=${p(0.999)}`);
sockets.forEach((s) => s.close());
process.exit(0);
