// Shared helpers for socket handlers.

/** Wraps an async handler: always answers the ack with { ok, ... } and never crashes the socket. */
export function handler(fn) {
  return async (payload, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    try {
      const result = await fn(payload && typeof payload === 'object' ? payload : {});
      reply({ ok: true, ...(result || {}) });
    } catch (err) {
      if (err instanceof SocketError) return reply({ ok: false, reason: err.reason, message: err.message });
      console.error('[socket]', err);
      reply({ ok: false, reason: 'INTERNAL', message: 'Something went wrong' });
    }
  };
}

export class SocketError extends Error {
  constructor(reason, message) {
    super(message || reason);
    this.reason = reason;
  }
}

/**
 * Sliding-window rate limiter. `store` is any Map (per socket, or a shared
 * one for per-IP limits). Throws SocketError when the limit is exceeded.
 */
export function limit(store, key, max, windowMs, message = 'Slow down a little') {
  const now = Date.now();
  const hits = (store.get(key) || []).filter((t) => now - t < windowMs);
  if (hits.length >= max) throw new SocketError('RATE_LIMITED', message);
  hits.push(now);
  store.set(key, hits);
}

// Shared per-IP store, cleaned periodically.
export const ipStore = new Map();
setInterval(() => {
  const now = Date.now();
  for (const [k, hits] of ipStore) if (!hits.some((t) => now - t < 60_000)) ipStore.delete(k);
}, 60_000).unref?.();

export function clientIp(socket) {
  const fwd = socket.handshake.headers['x-forwarded-for'];
  return (typeof fwd === 'string' && fwd.split(',')[0].trim()) || socket.handshake.address;
}

export const isObjectId = (v) => typeof v === 'string' && /^[a-f\d]{24}$/i.test(v);
