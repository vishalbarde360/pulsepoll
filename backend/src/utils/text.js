// Small, dependency-free profanity filter and nickname generator.
const BAD_WORDS = [
  'fuck', 'shit', 'bitch', 'bastard', 'asshole', 'dick', 'cunt', 'slut', 'whore',
  'nigger', 'nigga', 'faggot', 'retard', 'chutiya', 'madarchod', 'bhenchod', 'behenchod',
  'gandu', 'bhosdi', 'lavda', 'lauda', 'randi',
];

const pattern = new RegExp(`\\b(${BAD_WORDS.join('|')})\\w*`, 'gi');

export function containsProfanity(text) {
  pattern.lastIndex = 0;
  return pattern.test(String(text || ''));
}

export function cleanText(text) {
  return String(text || '').replace(pattern, (m) => m[0] + '*'.repeat(m.length - 1));
}

const ADJECTIVES = ['Happy', 'Swift', 'Clever', 'Brave', 'Sunny', 'Cosmic', 'Witty', 'Calm', 'Bold', 'Lucky', 'Zesty', 'Jolly'];
const ANIMALS = ['Panda', 'Tiger', 'Otter', 'Falcon', 'Koala', 'Dolphin', 'Fox', 'Owl', 'Lynx', 'Penguin', 'Gecko', 'Yak'];

export function randomNickname() {
  const a = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const b = ANIMALS[Math.floor(Math.random() * ANIMALS.length)];
  return `${a} ${b}`;
}
