import assert from 'node:assert/strict';
import test from 'node:test';
import { barnacle } from '../geometry/animals/barnacles.js';
import { HideBuilder } from '../geometry/animals/hide-builder.js';
import { clearWing, insectChest, insectHead, insectLimb, ringedTail } from '../geometry/animals/insect-parts.js';
import { shieldHead } from '../geometry/animals/shield-head.js';
import { shellCowl, shellPad } from '../geometry/animals/shell-saddle.js';

function drawn(draw) {
  const builder = new HideBuilder();
  draw(builder);
  const { position, skinIndex, aLimb } = builder.parts({ limbs: true });
  assert.ok(position.length > 0 && position.every(Number.isFinite));
  const least = [Infinity, Infinity, Infinity],
    most = [-Infinity, -Infinity, -Infinity];
  position.forEach((v, i) => {
    least[i % 3] = Math.min(least[i % 3], v);
    most[i % 3] = Math.max(most[i % 3], v);
  });
  return { many: position.length / 3, least, most, bones: new Set(skinIndex), aLimb };
}
const near = (a, b, by) => assert.ok(Math.abs(a - b) < by, `${a} is not within ${by} of ${b}`);

test('a tail runs from where it is told to where it is told, tip and claspers behind it', () => {
  const told = { from: [0, 0.3, 0], to: [0, 0.5, -2], thick: [0.2, 0.05], hues: [0x2a524c, 0x5e5030], rim: 0x10161a },
    tail = drawn(b => ringedTail(b, told)),
    bare = drawn(b => ringedTail(b, { ...told, tip: 0 }));
  near(tail.least[2], -2.36, 0.02);
  near(bare.least[2], -2, 0.06);
  assert.ok(drawn(b => ringedTail(b, { ...told, rings: 5, claspers: false })).many < tail.many);
  assert.ok(drawn(b => ringedTail(b, { ...told, plain: true, sides: 6 })).many < tail.many / 3);
  assert.ok(drawn(b => ringedTail(b, { ...told, hues: [0x2a524c] })).many === tail.many);
});

test('a chest, a limb with spines and a wing by their numbers', () => {
  const rows = [
      [0, 0, 1, 0.2, 0.2, 0.2],
      [0, 0, 0, 0.5, 0.4, 0.4],
      [0, 0, -1, 0.2, 0.2, 0.2],
    ],
    chest = drawn(b =>
      insectChest(b, { rows, plates: [1, 1], hues: { back: 0x2b463c, under: 0x22342c, seam: 0x18261f, bloom: 0x2a524c } }),
    );
  assert.ok(chest.most[0] > 0.45 && chest.most[0] < 0.6);
  const joints = [
      [0, 1, 0],
      [0.5, 1.5, 0],
      [0.6, 0, 0],
    ],
    leg = spines => drawn(b => insectLimb(b, { joints, thick: [0.05, 0.03, 0.01], colour: 0x22342c, spines }));
  near(leg(0).least[1], 0, 0.02);
  assert.ok(leg(5).many > leg(0).many);
  const wing = side =>
    drawn(b => clearWing(b, { side, hinge: [0.2, 0.3, 0], long: 2, wide: 0.6, hues: { wing: 0xb9c4bb, knob: 0, spar: 0 } }));
  near(wing(1).most[0], 2.2, 1e-6);
  near(wing(-1).least[0], -2.2, 1e-6);
  near(Math.max(...wing(1).aLimb.filter(Number.isFinite)), 2, 0.05);
});

test('a head has what it is told of on both sides, and nothing else', () => {
  const hues = { shell: 0x2b463c, cloud: 0x18261f, face: 0x34271c, legs: 0x22342c, claws: 0, eyes: 0, sheen: 0x2e5a3c },
    skull = [
      [0, 0, 0, 0.1, 0.1, 0.1],
      [0, 0, 0.4, 0.3, 0.2, 0.2],
      [0, 0, 1, 0.05, 0.05, 0.05],
    ],
    head = more => drawn(b => insectHead(b, { skull, hues, face: [0.6, 0.9], ...more })),
    bare = head(),
    eyed = head({ eye: { at: [0.3, 0.1, 0.4], r: [0.1, 0.1, 0.1] } }),
    whole = head({
      eye: { at: [0.3, 0.1, 0.4], r: [0.1, 0.1, 0.1] },
      feeler: {
        path: [
          [0.1, 0.1, 0.8],
          [0.4, 0.5, 1],
          [0.9, 0.5, 0.5],
        ],
        thick: [0.02, 0.01, 0.005],
      },
    });
  assert.ok(bare.many < eyed.many && eyed.many < whole.many);
  near(whole.most[0], 0.9, 0.02);
  near(whole.least[0], -0.9, 0.02);
});

test('saddles lie where they are put, and never under the back they are told of', () => {
  const hues = { colour: 0x34271c, rim: 0x5a4430 },
    pad = drawn(b => shellPad(b, { at: [1, 0.5, 0], long: 0.3, wide: 0.3, least: 0.4, ...hues })),
    cowl = drawn(b => shellCowl(b, { at: [0, 0.4, 0], ...hues }));
  assert.ok(pad.least[1] > 0.37 && pad.most[1] < 0.56);
  near((pad.least[0] + pad.most[0]) / 2, 1, 0.01);
  near(cowl.most[1], 0.8, 0.05);
  assert.ok(cowl.most[2] < 0.05);
  assert.ok(drawn(b => shellCowl(b, { at: [0, 0.4, 0], plain: true, ...hues })).many < cowl.many);
});

test('a shield head is as large as it is told, its jaw on a bone of its own, and may have no barnacles', () => {
  const told = { half: 1.5, long: 2, tall: 0.6, hinge: 0.35, scale: 0.2, teeth: { rows: 1, many: 12 } },
    head = drawn(b => shieldHead(b, { ...told, barnacles: 0, bones: { head: 4, jaw: 7 }, arms: [] }));
  assert.ok(head.bones.has(4) && head.bones.has(7));
  assert.ok(head.most[1] < 0.95 && head.most[2] < 1.2, `${head.most}`);
  const grown = drawn(b => shieldHead(b, { ...told, barnacles: 8 }));
  assert.ok(grown.many > head.many);
  const one = drawn(b => barnacle(b, { at: [0, 1, 0], out: [0, 1, 0], size: 0.05, colour: 0x9c9886 }));
  near(one.most[1], 1.031, 0.004);
});
