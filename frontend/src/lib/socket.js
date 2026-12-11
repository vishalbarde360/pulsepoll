import { io } from 'socket.io-client';
import { API_URL, refreshAccessToken } from './api';
import { useAuth } from '../store/authStore';

const baseOptions = {
  transports: ['websocket', 'polling'],
  reconnection: true,
  reconnectionDelay: 500, // exponential backoff: 0.5s, 1s, 2s ... up to 5s
  reconnectionDelayMax: 5000,
  randomizationFactor: 0.5,
  timeout: 10000,
};

/** Anonymous participant socket. */
export function createParticipantSocket() {
  return io(API_URL || undefined, baseOptions);
}

/** Host / presenter socket: sends the JWT and refreshes it when it expires. */
export function createHostSocket() {
  const socket = io(API_URL || undefined, {
    ...baseOptions,
    auth: (cb) => cb({ token: useAuth.getState().accessToken }),
  });
  socket.on('connect_error', async (err) => {
    if (err?.message === 'TOKEN_EXPIRED') {
      try {
        await refreshAccessToken();
        socket.connect();
      } catch {
        /* user will be redirected to login by the router */
      }
    }
  });
  return socket;
}

/** emit with an ack, as a promise. Resolves with the server's { ok, ... } reply. */
export function emitAck(socket, event, payload, timeoutMs = 8000) {
  return new Promise((resolve) => {
    socket.timeout(timeoutMs).emit(event, payload, (err, res) => {
      if (err) resolve({ ok: false, reason: 'TIMEOUT', message: 'Connection is slow, try again' });
      else resolve(res);
    });
  });
}
