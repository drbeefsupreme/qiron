import test from "node:test";
import assert from "node:assert/strict";
import { Cursor, Interpreter, parse } from "../../reader/ui/script.mjs";
const catalog = new Set(["knot", "erdos", "beef"]);
const sample = parse(
  "[CHIRON knot]\nLook at this knot.\n[PAUSE]\n[CHIRON erdos]\nIs your brain open?\n---\nThank you!",
  catalog,
);

test("directions stay out of the speech stream and empty or unknown cues fail", () => {
  assert.equal(sample.text, "Look at this knot.\n---\nIs your brain open?\n---\nThank you!");
  assert.equal(sample.words.length, 10);
  assert.deepEqual(
    sample.cards.map((c) => c.scene),
    ["knot", "erdos", "erdos"],
  );
  assert.throws(() => parse("[CHIRON nope]\nHere", catalog), /Unknown/);
  assert.throws(() => parse("Start.\n[CHIRON knot]", catalog), /Add words/);
  assert.throws(() => parse("[CHIRON knot]\n[CHIRON erdos]\nHi", catalog), /between/);
  assert.equal(parse("Read me.\n[CHIRON HOLD]\nNow stop.", catalog).cards.length, 2);
});

test("a command needs its own complete utterance and never advances on partials", () => {
  const m = new Interpreter();
  const hear = (text, final = true) => m.process({ text, final }, sample, 0);
  assert.equal(hear("kai ron next slide", false).action, false);
  assert.equal(hear("kai ron next slide").action, "next slide");
  assert.equal(hear("chiron next slide").action, "next slide");
  assert.equal(hear("next slide").action, undefined);
  assert.equal(hear("please say chiron next slide").action, undefined);
  assert.equal(hear("kai ron go").missed, true);
  assert.equal(hear("chiron repeat cue").action, "repeat cue");
  assert.equal(hear("chiron freeze").action, "freeze");
  assert.equal(hear("chiron next slide").index, 0);
});

test("speech crosses a cue once, a correction never fires it twice, a deliberate pickup can", () => {
  const cursor = new Cursor(sample),
    m = new Interpreter();
  const hear = (text, final = false) =>
    cursor.advance(m.process({ text, final }, sample, cursor.index).index, true);
  assert.equal(hear("look at"), null);
  assert.equal(hear("look at this knot"), "erdos");
  assert.equal(hear("look at this knot", true), null);
  assert.equal(hear("is your brain", true), null);
  assert.equal(hear("look at this", true), null);
  assert.equal(cursor.index, 3);
  assert.equal(hear("knot", true), null);
  cursor.pickup(0);
  assert.equal(hear("look at this knot", true), "erdos");
});

test("spoken mode waits for a manual or voice jump, even when narration continues", () => {
  const cursor = new Cursor(sample);
  assert.equal(cursor.advance(9, false), null);
  assert.equal(cursor.frontier, 0);
  assert.equal(cursor.index, 4);
  cursor.pickup(4);
  assert.equal(cursor.frontier, 1);
});

test("two common words cannot skip a whole scene, a distinctive triple may recover", () => {
  const data = parse(
    "I would have taken the bet given what we knew.\n[CHIRON knot]\nMy title.\n[CHIRON beef]\nI have a doctorate.",
    catalog,
  );
  const m = new Interpreter();
  const partial = m.process({ text: "i have", final: false }, data, 0);
  assert.ok(partial.index <= 3);
  const match = m.process({ text: "i have a doctorate", final: true }, data, partial.index);
  assert.equal(match.index, data.words.length);
});

test("blank separators and stage notes never become speech or accidental commands", () => {
  const script = parse("I built a Chiron to show you some math.\n[Camera moves]\n---\n\n---\nOkay.", catalog);
  assert.equal(script.cards.length, 2);
  const m = new Interpreter();
  const result = m.process({ text: "i built a chiron to show you some math", final: true }, script, 0);
  assert.equal(result.index, 9);
  assert.equal(result.missed, false);
});
