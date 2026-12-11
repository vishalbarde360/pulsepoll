// Pure helpers for validating votes and computing aggregates.
// Kept dependency-free so they can be unit tested without a database.

export const RATING_VALUES = ['1', '2', '3', '4', '5'];

/**
 * Validates and normalises a vote choice for a question.
 * Returns { ok: true, choice: string[] } or { ok: false, reason }.
 */
export function normalizeChoice(question, raw) {
  const arr = (Array.isArray(raw) ? raw : [raw]).map((v) => String(v ?? '').trim()).filter(Boolean);
  if (arr.length === 0) return { ok: false, reason: 'EMPTY_CHOICE' };
  const optionIds = new Set((question.options || []).map((o) => o.id));

  switch (question.type) {
    case 'mcq':
      if (arr.length !== 1 || !optionIds.has(arr[0])) return { ok: false, reason: 'INVALID_OPTION' };
      return { ok: true, choice: arr };
    case 'multi': {
      const uniq = [...new Set(arr)];
      if (!uniq.every((id) => optionIds.has(id))) return { ok: false, reason: 'INVALID_OPTION' };
      return { ok: true, choice: uniq };
    }
    case 'rating':
      if (arr.length !== 1 || !RATING_VALUES.includes(arr[0])) return { ok: false, reason: 'INVALID_RATING' };
      return { ok: true, choice: arr };
    case 'cloud': {
      // up to 3 short words/phrases, lowercased
      const words = [...new Set(arr.map((w) => w.toLowerCase().replace(/\s+/g, ' ').slice(0, 25)))].slice(0, 3);
      return { ok: true, choice: words };
    }
    case 'open': {
      const text = arr.join(' ').slice(0, 280);
      return { ok: true, choice: [text] };
    }
    default:
      return { ok: false, reason: 'UNKNOWN_TYPE' };
  }
}

/** Creates an empty aggregate for a question. */
export function emptyAggregate(question) {
  const agg = { questionId: String(question._id), type: question.type, total: 0, counts: {}, responses: [] };
  if (question.type === 'mcq' || question.type === 'multi') {
    for (const o of question.options) agg.counts[o.id] = 0;
  } else if (question.type === 'rating') {
    for (const r of RATING_VALUES) agg.counts[r] = 0;
  }
  return agg;
}

/** Applies one vote (array of choices) to an aggregate, mutating it. */
export function applyVote(agg, choice) {
  agg.total += 1;
  if (agg.type === 'open') {
    agg.responses.unshift(choice[0]);
    if (agg.responses.length > 100) agg.responses.length = 100;
    return agg;
  }
  for (const c of choice) agg.counts[c] = (agg.counts[c] || 0) + 1;
  return agg;
}

/** Average rating for rating questions. */
export function ratingAverage(agg) {
  let sum = 0;
  let n = 0;
  for (const [k, v] of Object.entries(agg.counts)) {
    sum += Number(k) * v;
    n += v;
  }
  return n ? Math.round((sum / n) * 100) / 100 : 0;
}
