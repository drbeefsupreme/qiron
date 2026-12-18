// Vocal Teleprompter v1.9.0 (MIT), Angel Gabriel Crispin Valdivia. See Vocal-LICENSE.txt.
// src/lib/{matcher,segment,cards}.ts, combined with type annotations removed.
// Finds where the speaker is in the script from what the recognizer heard.
// Pure functions, so the behavior is covered by tests (matcher.test.ts).

const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
// How far ahead of the current word a match is looked for
const LOOKAHEAD = 25;
// How many trailing spoken words are compared against the script
const CONTEXT = 3;
// A lone word may only move the position this far; longer jumps need the
// words said before it to line up too
const NEAR = 3;
// How far back a mistaken jump can be undone (about a line and a half)
const BACKTRACK = 20;

export function normalize(word) {
  return word
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

// How distinctive a word is: an ideograph or syllable block carries about as
// much as three Latin letters, so short CJK words are not discarded as noise
function weight(normalized) {
  let w = 0;
  for (const ch of normalized) w += CJK.test(ch) ? 3 : 1;
  return w;
}

function maxEdits(length) {
  if (length <= 3) return 0;
  if (length <= 6) return 1;
  return 2;
}

// Levenshtein distance, giving up as soon as it exceeds limit
function editDistance(a, b, limit) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      rowMin = Math.min(rowMin, row[j]);
    }
    if (rowMin > limit) return limit + 1;
    prev = row;
  }
  return prev[b.length];
}

export function similar(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  const shorter = Math.min(a.length, b.length);
  // Interim results often end in a word that is still being spoken
  if (shorter >= 4 && (a.startsWith(b) || b.startsWith(a))) return true;
  const limit = maxEdits(shorter);
  return limit > 0 && editDistance(a, b, limit) <= limit;
}

/**
 * The script word the speaker just said, or `current` when nothing lines up.
 * `script` and `spoken` are normalized words; `current` is the index of the
 * last word reached (-1 before the first one).
 */
export function nextPosition(script, spoken, current) {
  if (!spoken.length) return current;
  const last = spoken[spoken.length - 1];

  // How many of the last spoken words line up with the script ending at i
  const contextAt = (i) => {
    let context = 1;
    for (let j = 1; j < CONTEXT && j < spoken.length && i - j >= 0; j++) {
      if (similar(script[i - j], spoken[spoken.length - 1 - j])) context++;
    }
    return context;
  };

  let best = -1;
  let bestContext = 0;
  const from = Math.max(0, current);
  const to = Math.min(from + LOOKAHEAD, script.length);
  for (let i = from; i < to; i++) {
    if (!similar(script[i], last)) continue;
    const context = contextAt(i);
    const distance = i - current;
    // A lone word only moves the position a few words: a distinctive word
    // repeated further on must not drag the text a line ahead. A lone
    // short word ("the", "は") is too common even for that, unless it is
    // right after where we already are.
    const reliable = context >= 2 || distance <= 2 || (weight(last) >= 4 && distance <= NEAR);
    if (!reliable) continue;
    // Strictly greater keeps the nearest candidate on ties
    if (context > bestContext) {
      best = i;
      bestContext = context;
    }
  }
  if (best !== -1) return best;

  // Nothing ahead: if the speaker is clearly reading a passage behind the
  // marker (a mistaken jump), follow them back, but only on a full match
  for (let i = current - 1; i >= Math.max(0, current - BACKTRACK); i--) {
    if (similar(script[i], last) && contextAt(i) >= CONTEXT) return i;
  }
  return current;
}

const segmenters = new Map();

function getSegmenter(language) {
  let segmenter = segmenters.get(language);
  if (!segmenter) {
    segmenter = new Intl.Segmenter(language, { granularity: "word" });
    segmenters.set(language, segmenter);
  }
  return segmenter;
}

// Splits text into words and the gaps between them. Uses the locale-aware
// segmenter so languages written without spaces (Japanese, Chinese) still
// get word boundaries.
export function segmentText(text, language) {
  let index = 0;
  if (typeof Intl.Segmenter !== "function") {
    return text
      .split(/(\s+)/)
      .filter(Boolean)
      .map((t) => ({ text: t, word: /\s/.test(t[0]) ? -1 : index++ }));
  }
  return Array.from(getSegmenter(language).segment(text), (s) => ({
    text: s.segment,
    word: s.isWordLike ? index++ : -1,
  }));
}

export function splitWords(text, language) {
  return segmentText(text, language)
    .filter((s) => s.word !== -1)
    .map((s) => s.text);
}

// A line holding only three or more dashes starts a new card (one per slide)
const SEPARATOR = /^[ \t]*-{3,}[ \t]*$/gm;

export function splitCards(text, language) {
  // Slice the text into parts around the separator lines, keeping positions
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(SEPARATOR)) {
    parts.push({ start: last, text: text.slice(last, match.index) });
    last = match.index + match[0].length;
  }
  parts.push({ start: last, text: text.slice(last) });

  const cards = [];
  let firstWord = 0;
  for (const part of parts) {
    const leading = part.text.match(/^\s*\n/)?.[0].length ?? 0;
    const body = part.text.slice(leading).replace(/\n\s*$/, "");
    if (!body.trim() && cards.length > 0) continue;
    let count = 0;
    let offset = part.start + leading;
    const segments = segmentText(body, language).map((s) => {
      const segment = {
        ...s,
        word: s.word === -1 ? -1 : firstWord + count++,
        offset,
      };
      offset += s.text.length;
      return segment;
    });
    cards.push({ segments, firstWord, wordCount: count });
    firstWord += count;
  }
  return cards;
}

// The card holding the next word to be read, so a card counts as done as soon
// as its last word has been spoken
export function currentCardIndex(cards, currentWord) {
  const next = currentWord + 1;
  let index = 0;
  for (let i = 0; i < cards.length; i++) {
    if (cards[i].wordCount > 0 && cards[i].firstWord <= next) index = i;
  }
  return index;
}
