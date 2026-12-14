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
  mcq: { label: 'Multiple choice', short: 'Choice', icon: 'radio', hint: 'One answer from 2 to 8 options' },
  multi: { label: 'Multiple select', short: 'Multi', icon: 'listCheck', hint: 'Pick several options' },
  rating: { label: 'Rating scale', short: 'Rating', icon: 'star', hint: '1 to 5 stars' },
  cloud: { label: 'Word cloud', short: 'Cloud', icon: 'cloud', hint: 'Up to 3 short words' },
  open: { label: 'Open text', short: 'Open', icon: 'text', hint: 'Free text answers' },
};

export function formatDate(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export const cx = (...classes) => classes.filter(Boolean).join(' ');

// Only ink and sage tones: options are told apart by letter (A, B, C...) and position, not by colour.
export const PALETTE = {
  ink: '#181B17',
  inkSoft: '#5F665C',
  sage: '#4F9572',
  sageDeep: '#205C3C',
  sageLight: '#ADD1BC',
  cream: '#F5F2EA',
};
export const OPTION_COLORS = ['#181B17', '#4F9572', '#5F665C', '#205C3C', '#A9AFA6', '#ADD1BC', '#343933', '#7FB597'];
export const OPTION_COLORS_DARK = ['#4F9572', '#F5F2EA', '#205C3C', '#ADD1BC', '#A9AFA6', '#7FB597', '#7F877C', '#D6E8DD'];
export const letter = (i) => String.fromCharCode(65 + i);
export const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || '?';
