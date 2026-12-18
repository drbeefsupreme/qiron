import { splitCards, currentCardIndex, normalize, similar, nextPosition } from "./vocal.mjs";

export const sample = {
  title: "The knot test",
  text: "[CHIRON knot]\nLook at this knot.\n\nI have a doctorate in mathematics, and I still want to pull on it.\n\n[CHIRON lasagna]\nNow let the knot move. Everywhere it goes, it leaves behind a little bit of yesterday.\n\n[CHIRON critical]\nStack those moments up, and now time is a direction you can point at.\n\n[CHIRON erdos]\nI wonder if Paul Erdős would have considered this a productive use of my afternoon.\n\n[CHIRON beef]\nAnyway, this is what I meant when I said I’d be using my degree.",
};

// Only send spoken text to the matcher and to the optional native app.
export function parse(source, scenes) {
  const blocks = [];
  let lines = [],
    key = null;
  function flush() {
    const text = lines.join("\n").trim();
    if (text) blocks.push({ key, text });
    lines = [];
    key = null;
  }
  for (const [n, raw] of source.trim().split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (/^-{3,}$/.test(line)) {
      if (key && !lines.join("").trim()) throw Error("Add words after the cue on line " + n + ".");
      flush();
      continue;
    }
    if (/^\[chiron\b/i.test(line)) {
      const match = line.match(/^\[chiron\s+([\w-]+)\]$/i);
      if (!match) throw Error("Put [CHIRON knot] or another scene on its own line. Check line " + (n + 1) + ".");
      const id = match[1];
      if (!scenes.has(id) && id.toLowerCase() !== "hold" && !/^stack-[\w-]+$/.test(id))
        throw Error("Unknown Chiron scene “" + id + "” on line " + (n + 1) + ".");
      if (key && !lines.join("").trim()) throw Error("Add words between cues at line " + (n + 1) + ".");
      flush();
      key = id.toLowerCase() === "hold" ? null : id;
    } else if (!/^\[.*\]$/.test(line)) {
      lines.push(raw.trimEnd());
    }
  }
  if (key && !lines.join("").trim()) throw Error("Add words after the last cue.");
  flush();
  if (!blocks.length) throw Error("Add a few words to read.");
  const text = blocks.map((b) => b.text).join("\n---\n");
  const cards = splitCards(text, "en-US");
  const words = [];
  let scene = null;
  for (const [n, card] of cards.entries()) {
    if (!card.wordCount) throw Error("Add spoken words to card " + (n + 1) + ".");
    card.key = blocks[n].key;
    card.scene = scene = card.key || scene;
    for (const seg of card.segments) if (seg.word !== -1) words.push(seg.text);
  }
  if (words.length > 25000) throw Error("Split this script into takes of at most 25,000 words.");
  return { cards, words, normalized: words.map(normalize), text };
}

// A manual pickup resets the frontier. A transient recognition correction can
// move the eyeline back, but never repeats a cue or undoes a take.
export class Cursor {
  constructor(script) {
    this.script = script;
    this.pickup(0);
  }
  pickup(word) {
    this.index = Math.min(this.script.words.length, Math.max(0, word));
    this.frontier = this.card;
  }
  get card() {
    return currentCardIndex(this.script.cards, this.index - 1);
  }
  get end() {
    return this.index === this.script.words.length;
  }
  advance(index, automatic) {
    const stop = automatic ? null : this.script.cards[this.frontier + 1];
    this.index = Math.max(0, Math.min(index, this.script.words.length, stop?.firstWord ?? Infinity));
    if (automatic && this.card > this.frontier) {
      this.frontier = this.card;
      return this.script.cards[this.card].scene;
    }
    return null;
  }
}

const wake = /^(?:chiron|kai ron)\b/i;
const command =
  /^(?:chiron|kai ron) (next slide|previous slide|go back|again|hold|hold screen|freeze|repeat cue|follow|blackout|melt|reset)$/i;

// Vosk revises its interim transcript. Only consume the new suffix and
// reserve an isolated utterance (with a wake word) for commands.
export class Interpreter {
  last = [];
  process({ text, final }, script, index) {
    const phrase = text.trim().toLowerCase();
    const action = final && phrase.match(command)?.[1];
    const heard = phrase
      .split(wake)[0]
      .trim()
      .split(/\s+/)
      .map((w) => (w === "[unk]" ? "" : normalize(w)));
    let common = 0;
    while (common < heard.length && this.last[common] === heard[common]) common++;
    let position = index - 1;
    for (let n = common; n < heard.length; n++) {
      if (!heard[n]) continue;
      const context = heard.slice(Math.max(0, n - 2), n + 1);
      const candidate = nextPosition(script.normalized, context, position);
      // A shared pair like "I have" can jump a whole paragraph on a
      // provisional transcript. Require a third word before a long skip.
      if (
        candidate - position > 7 &&
        (context.length < 3 || !context.every((word, i) => similar(word, script.normalized[candidate - 2 + i])))
      )
        continue;
      position = candidate;
    }
    this.last = final ? [] : heard;
    return { action, missed: final && !action && wake.test(phrase), index: position + 1 };
  }
}
