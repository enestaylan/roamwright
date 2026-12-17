import assert from 'node:assert/strict';
import test from 'node:test';
import { MOODS, createFigureHead } from '../motion/figure-head.js';

const part = () => ({ position: { set() {} }, rotation: { x: 0, y: 0, z: 0 } });
const actor = (pose, mood) => ({
  pose,
  mood,
  inScene: true,
  seed: 3,
  speech: 0,
  unconscious: pose === 'dead' ? 1 : 0,
  expression: [0, 0, 0, 0, 0],
  def: { look: {} },
  face: { brow: [part(), part()], corner: [part(), part()], browX: 0.03, browY: 0.05, browZ: 0.09 },
  jaw: part(),
  lid: null,
});
const settle = (a, seconds = 4) => {
  const { face } = createFigureHead({ lookOf: () => ({ yaw: 0, pitch: 0 }), random: () => 0.5 });
  const w = { i: 0, talking: false, easeK: 0.2, still: true, listener: null };
  for (let t = 0; t < seconds; t += 1 / 30) face(a, w, 1 / 30, t);
  return a.jaw.rotation.x;
};

test('every mood moves the same five parts of the face', () => {
  for (const [name, parts] of Object.entries(MOODS)) assert.equal(parts.length, 5, name);
});

test('a slack mood lets a dead jaw hang open; a calm dead face keeps it shut', () => {
  const open = settle(actor('dead', 'slack'));
  assert.ok(open > 0.25, `slack jaw ${open}`);
  assert.equal(settle(actor('dead', 'calm')), 0);
  assert.equal(settle(actor('dead', undefined)), 0);
});

test('a screaming face opens the jaw and raises and draws the brows', () => {
  const a = actor('idle', 'scream'),
    open = settle(a);
  assert.ok(open > 0.2);
  assert.ok(a.expression[1] > 0.4 && a.expression[2] > 0.6);
});
