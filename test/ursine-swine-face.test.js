// The faces of a brown bear and of a wild boar (geometry/animals/ursine-head.js, geometry/animals/swine-head.js): their proportions, their eyes free of hair and
// under lids that lie on the face, a boar's tusks and the jaw they stand in.
import assert from 'node:assert/strict';
import test from 'node:test';
import { beastEyes } from '../geometry/animals/beast-face.js';
import { WITHERS, canineBodies } from '../geometry/animals/canine-body.js';
import { BONE } from '../motion/animals/quadruped-rig.js';
import { breadthAt, broadest, headOf, outlineOf } from './head-measures.js';

// Each with what photographs show of its kind, against the breadth of the head over its cheeks: how far the eyes stand apart, how wide one is open and how
// broad the muzzle is; and how far along the head, from the poll to the nose, the eyes are.
const KINDS = {
    bear: { apart: [0.27, 0.37], eye: [0.05, 0.1], muzzle: [0.25, 0.4], along: [0.55, 0.66] },
    boar: { apart: [0.42, 0.6], eye: [0.05, 0.1], muzzle: [0.25, 0.42], along: [0.36, 0.48] },
  },
  TUFT = 10, // tags from here on are tufts of hair
  heads = Object.keys(KINDS).map(breed => ({ breed, ...headOf(breed), skins: canineBodies({ breed }) }));

test('the eyes, the muzzle and the breadth of a bear and a boar are to one another as in living ones', () => {
  for (const whole of heads) {
    const { breed, T } = whole,
      wide = broadest(whole, 0.05, 0.5),
      found = {
        apart: (2 * T.eye.at[0]) / wide,
        eye: (2.1 * T.eye.open[0] * T.eye.r) / wide,
        muzzle: breadthAt(whole, -0.02, 0.8) / wide,
        along: T.eye.at[2] / T.nose.at[2],
      };
    for (const [what, [least, most]] of Object.entries(KINDS[breed]))
      assert.ok(found[what] > least && found[what] < most, `${breed}: ${what} ${found[what].toFixed(3)} (breadth ${wide.toFixed(2)})`);
  }
});

test('no tuft of hair hangs over an eye', () => {
  for (const { breed, A, T, skins } of heads) {
    const { position, aTag } = skins[1],
      radius = T.eye.r * T.long,
      eyes = beastEyes(A, T);
    for (let v = 0; v < aTag.length; v++) {
      if (aTag[v] < TUFT) continue;
      const at = [0, 1, 2].map(c => position[v * 3 + c] / WITHERS);
      for (const eye of eyes) assert.ok(Math.hypot(...eye.at.map((c, i) => c - at[i])) > 1.25 * radius, `${breed}: a tuft lies on its eye`);
    }
  }
});

test('the lids lie on the face all round and cover the top of the iris', () => {
  for (const { breed, A, T, field, skins } of heads) {
    const { position, aTag } = skins[1],
      radius = T.eye.r * T.long,
      eyes = beastEyes(A, T);
    assert.ok(T.eye.open[1] < 0.75 * T.eye.irisSize, `${breed}: the lid covers the top of the iris`);
    let looked = 0;
    for (let v = 0; v < aTag.length; v++) {
      if (aTag[v] < 1.15 || aTag[v] > 1.25) continue;
      const at = [0, 1, 2].map(c => position[v * 3 + c] / WITHERS),
        away = Math.min(...eyes.map(eye => Math.hypot(...eye.at.map((c, i) => c - at[i]))));
      if (away > 1.6 * radius) continue;
      looked++;
      assert.ok(away > 0.97 * radius && field.at(...at) < 0.6 * radius, `${breed}: a lid's edge ${away / radius} from the ball's middle`);
    }
    assert.ok(looked > 100, `${breed}: ${looked} corners of lids`);
  }
});

test('the far head has the outline of the near one', () => {
  for (const whole of heads) {
    const [far, near] = whole.skins;
    for (const across of [true, false]) {
      const [a, b] = [outlineOf(whole, far, across), outlineOf(whole, near, across)];
      for (let i = 0; i < a.length; i++)
        if (b[i] > 0.28)
          assert.ok(
            Math.abs(a[i] - b[i]) < 0.16,
            `${whole.breed}: ${across ? 'front' : 'side'} ${i}: ${a[i].toFixed(2)} for ${b[i].toFixed(2)}`,
          );
    }
  }
});

test("a boar's lower tusks move with its jaw, the upper ones with its head, and all stand outside the lips", () => {
  const { T, field, head } = heads.find(({ breed }) => breed === 'boar'),
    { upper, lower } = T.tusks;
  for (const run of [upper, lower]) {
    const [x, up, along] = run.at(-1);
    assert.ok(field.at(...head(x, up, along)) > 0, 'the point of a tusk is in the open');
    assert.ok(run.at(-1)[1] > run[0][1], 'and higher than its root');
  }
  const { position, skinIndex, skinWeight, aTag } = heads.find(({ breed }) => breed === 'boar').skins[1],
    held = new Set();
  for (let v = 0; v < aTag.length; v++) if (Math.abs(aTag[v] - 0.55) < 1e-3 && skinWeight[v * 4] > 200) held.add(skinIndex[v * 4]);
  assert.ok(position.length && held.has(BONE.jaw) && held.has(BONE.head));
});
