const memory = new Map();

/** localStorage that never throws (private mode, blocked storage, etc.). */
export const storage = {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return memory.get(key) ?? null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      memory.set(key, value);
    }
  },
};

/** Random id stored in the browser to recognise an anonymous participant. */
export function getDeviceToken() {
  let token = storage.get('pp_device');
  if (!token || !/^[A-Za-z0-9_-]{16,64}$/.test(token)) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    token = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    storage.set('pp_device', token);
  }
  return token;
}

export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function cleanCode(input) {
  return String(input || '')
    .toUpperCase()
    .split('')
    .filter((ch) => CODE_ALPHABET.includes(ch))
    .join('')
    .slice(0, 6);
}

export const joinUrl = (code) => `${window.location.origin}/join/${code}`;

export const QUESTION_TYPES = {
  mcq: { label: 'Multiple choice', short: 'Choice', icon: '◉', hint: 'One answer from 2 to 8 options' },
  multi: { label: 'Multiple select', short: 'Multi', icon: '☑', hint: 'Pick several options' },
  rating: { label: 'Rating scale', short: 'Rating', icon: '★', hint: '1 to 5 stars' },
  cloud: { label: 'Word cloud', short: 'Cloud', icon: '☁', hint: 'Up to 3 short words' },
  open: { label: 'Open text', short: 'Open', icon: '✎', hint: 'Free text answers' },
};

export function formatDate(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export const cx = (...classes) => classes.filter(Boolean).join(' ');

export const OPTION_COLORS = ['#0D9488', '#0891B2', '#6366F1', '#EC4899', '#F59E0B', '#84CC16', '#EF4444', '#8B5CF6'];
