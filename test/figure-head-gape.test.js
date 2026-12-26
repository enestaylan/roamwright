import assert from 'node:assert/strict';
import test from 'node:test';
import { MOODS, createFigureHead } from '../motion/people/figure-head.js';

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

test('a staged blink repeats without consulting the page random stream', () => {
  const { face } = createFigureHead({ random: () => assert.fail('random blink') });
  const blink = () => {
    const a = { ...actor('idle', 'calm'), eyePitch: 0, lid: part(), lidA: 1, blinkIn: -1 };
    face(a, { easeK: 0.2 }, 0.05, 10);
    return a.blinkIn;
  };
  assert.ok(blink() > 0);
  assert.equal(blink(), blink());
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

test('a face that says how much of a mood it shows moves its brows and lips by that share', () => {
  const shown = felt => {
    const a = actor('idle', 'grief'),
      moved = [];
    a.face.felt = felt;
    a.face.brow[1].position.set = (x, y) => (moved[0] = y - a.face.browY);
    a.face.corner[1].position.set = (x, y) => (moved[1] = y);
    settle(a);
    return [...moved, a.face.brow[1].rotation.z];
  };
  const [whole, half] = [shown(undefined), shown(0.5)];
  whole.forEach((move, i) => assert.ok(move !== 0 && Math.abs(half[i] - move / 2) < 1e-9));
});
