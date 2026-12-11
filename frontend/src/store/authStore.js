import { create } from 'zustand';

// The access token lives only in memory; the refresh token is an httpOnly cookie.
export const useAuth = create((set) => ({
  user: null,
  accessToken: null,
  status: 'loading', // 'loading' | 'authed' | 'guest'
  setAuth: (user, accessToken) => set({ user, accessToken, status: 'authed' }),
  clear: () => set({ user: null, accessToken: null, status: 'guest' }),
}));
