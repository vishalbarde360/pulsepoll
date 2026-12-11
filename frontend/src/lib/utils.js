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

export const OPTION_COLORS = ['#7C3AED', '#EC4899', '#06B6D4', '#F59E0B', '#22C55E', '#F43F5E', '#6366F1', '#14B8A6'];

// Gradient pairs used for bars, option buttons and avatars.
export const OPTION_GRADIENTS = [
  ['#8B5CF6', '#6D28D9'],
  ['#F472B6', '#DB2777'],
  ['#22D3EE', '#0891B2'],
  ['#FBBF24', '#F97316'],
  ['#4ADE80', '#16A34A'],
  ['#FB7185', '#E11D48'],
  ['#818CF8', '#4F46E5'],
  ['#2DD4BF', '#0D9488'],
];
export const gradientOf = (i) => {
  const [a, b] = OPTION_GRADIENTS[i % OPTION_GRADIENTS.length];
  return `linear-gradient(135deg, ${a}, ${b})`;
};
