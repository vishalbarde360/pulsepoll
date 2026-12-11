// Unit tests for pure logic. Run with: npm test  (uses Node's built-in test runner)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateCode, isValidCode, normalizeCode, CODE_ALPHABET } from '../src/utils/code.js';
import { normalizeChoice, emptyAggregate, applyVote, ratingAverage } from '../src/utils/choice.js';
import { containsProfanity, cleanText, randomNickname } from '../src/utils/text.js';

test('join codes are 6 chars from the unambiguous alphabet', () => {
  for (let i = 0; i < 2000; i++) {
    const c = generateCode();
    assert.equal(c.length, 6);
    assert.ok(isValidCode(c), c);
    assert.ok(![...c].some((ch) => '0O1I'.includes(ch)));
  }
  assert.equal(CODE_ALPHABET.length, 32);
});

test('normalizeCode uppercases and strips spaces/dashes', () => {
  assert.equal(normalizeCode(' ab-c 23x '), 'ABC23X');
  assert.equal(isValidCode('ABC10O'), false);
});

const mcq = { _id: 'q1', type: 'mcq', options: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }] };
const multi = { ...mcq, type: 'multi' };

test('mcq accepts exactly one valid option', () => {
  assert.deepEqual(normalizeChoice(mcq, 'a'), { ok: true, choice: ['a'] });
  assert.equal(normalizeChoice(mcq, ['a', 'b']).ok, false);
  assert.equal(normalizeChoice(mcq, 'z').ok, false);
  assert.equal(normalizeChoice(mcq, []).ok, false);
});

test('multi dedupes and validates options', () => {
  assert.deepEqual(normalizeChoice(multi, ['a', 'b', 'a']), { ok: true, choice: ['a', 'b'] });
  assert.equal(normalizeChoice(multi, ['a', 'x']).ok, false);
});

test('rating accepts 1..5 only', () => {
  const q = { _id: 'q', type: 'rating', options: [] };
  assert.equal(normalizeChoice(q, '5').ok, true);
  assert.equal(normalizeChoice(q, 6).ok, false);
});

test('word cloud lowercases, trims and keeps max 3 words', () => {
  const q = { _id: 'q', type: 'cloud', options: [] };
  assert.deepEqual(normalizeChoice(q, ['React', ' react ', 'Vue', 'Svelte', 'Solid']).choice, ['react', 'vue', 'svelte']);
});

test('aggregates count votes and average ratings', () => {
  const agg = emptyAggregate(mcq);
  applyVote(agg, ['a']);
  applyVote(agg, ['a']);
  applyVote(agg, ['b']);
  assert.deepEqual(agg.counts, { a: 2, b: 1 });
  assert.equal(agg.total, 3);

  const r = emptyAggregate({ _id: 'r', type: 'rating', options: [] });
  applyVote(r, ['5']);
  applyVote(r, ['4']);
  assert.equal(ratingAverage(r), 4.5);
});

test('profanity filter masks bad words', () => {
  assert.equal(containsProfanity('hello world'), false);
  assert.equal(containsProfanity('what the fuck'), true);
  assert.equal(cleanText('oh shit'), 'oh s***');
  assert.match(randomNickname(), /^[A-Z][a-z]+ [A-Z][a-z]+$/);
});
