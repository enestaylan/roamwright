import assert from 'node:assert/strict';
import test from 'node:test';
import { finerAlong } from '../geometry/people/head-finer.js';
import { headMesh } from '../geometry/people/head-mesh.js';
import { headWarp } from '../geometry/people/head-traits.js';
import { CUTS } from '../geometry/people/hair-cuts.js';
import { HAIR_TODAY } from '../geometry/people/hair-today.js';
import { rootsOf } from '../geometry/people/hair-shade.js';
import { STRAND } from '../geometry/people/hair-ribbon.js';
import { growPersonHair } from '../geometry/people/person-hair.js';
import { shoulderForm } from '../geometry/people/shoulder-form.js';
import { mulberry32 } from '../math/numbers/random.js';
import { createFigureBuilder } from '../index.js';
import { HAIR, HEAD } from '../geometry/bodies/figure-bones.js';

const WIDE = 250, // half the breadth over a cloaked pair of shoulders (millimetres),
  DEEP = 138, //   and half their depth
  NECK = -135, // the height of the joint the head turns on
  SUNK = 14, // how deep a hair may lie in what it falls over before it is seen to cut through
  DYES = 0.45;
// Ten ways a head is held: how far it is turned aside, and bowed (radians).
const HELD = [
  [0, 0],
  [0.35, 0],
  [-0.35, 0],
  [0.7, 0],
  [-0.7, 0],
  [0, 0.2],
  [0, -0.15],
  [0.45, 0.15],
  [-0.45, 0.15],
  [0.6, -0.1],
];

// A head of hair as it is worn over cloaked shoulders, in the head's own millimetres.
const grown = (cut, seed = 5) =>
  growPersonHair(
    { cut, lashes: false, colour: [DYES, DYES, DYES], over: shoulderForm(WIDE, DEEP) },
    { mesh: headMesh(), warp: headWarp({}) },
    (p, out) => {
      for (let k = 0; k < 3; k++) out[k] = p[k];
      return out;
    },
    mulberry32(seed),
  );

// The points of it with the head turned and bowed: what follows the head goes with it, all else hangs from the chest and stays.
function* posed({ position, skinIndex, skinWeight, count }, turn, bow) {
  const [ct, st, cb, sb] = [Math.cos(turn), Math.sin(turn), Math.cos(bow), Math.sin(bow)];
  for (let i = 0; i < count; i++) {
    let share = 0;
    for (let k = 0; k < 4; k++) if (skinIndex[i * 4 + k] === HEAD) share += skinWeight[i * 4 + k] / 255;
    const [x, y, z] = position.subarray(i * 3, i * 3 + 3),
      [y1, z1] = [NECK + (y - NECK) * cb - z * sb, (y - NECK) * sb + z * cb],
      to = [x * ct + z1 * st, y1, z1 * ct - x * st];
    yield [x, y, z].map((v, k) => v + (to[k] - v) * share);
  }
}

test('long hair keeps off the shoulders and the cloak however the head is held', () => {
  const inside = shoulderForm(WIDE - SUNK, DEEP - SUNK);
  for (const cut of ['long', 'mane', 'halfTied', 'templePlaits']) {
    const mesh = grown(cut);
    for (const [turn, bow] of HELD) {
      let sunk = 0;
      for (const p of posed(mesh, turn, bow)) if (inside(p, 0)) sunk++;
      assert.ok(sunk < mesh.count * 0.02, `${cut} turned ${turn} and bowed ${bow}: ${sunk} of ${mesh.count} points lie in the cloak`);
    }
  }
});

test('heavy hair falls as one: its locks wind with their neighbours, some before the shoulders and most down the back', () => {
  for (const cut of ['long', 'mane']) {
    const { position, aRun, count } = grown(cut);
    let [heavy, before, behind, low] = [0, 0, 0, 0];
    for (let i = 0; i < count; i++) {
      if (aRun[i * 4 + 3] === STRAND.heavy) heavy++;
      if (position[i * 3 + 1] > -200) continue;
      low = Math.min(low, position[i * 3 + 1]);
      if (position[i * 3 + 2] > 20) before++;
      else behind++;
    }
    assert.ok(heavy > count * 0.6, `${cut}: ${heavy} of ${count} points are heavy hair`);
    assert.ok(before > 50 && behind > before, `${cut}: ${before} before, ${behind} behind`);
    assert.ok(low < -280, `${cut} reaches ${low}`);
  }
});

test('a cut worn with another on the same head grows each on its own part, and no head of hair weighs much more than another', () => {
  const corners = cut => grown(cut).corners.length / 3;
  assert.equal(CUTS.halfTied.also.length, 1);
  assert.ok(corners('halfTied') < corners('mane'));
  for (const cut of ['long', 'mane', 'templePlaits', 'halfTied', 'highTail'])
    assert.ok(corners(cut) < 104000, `${cut}: ${corners(cut)} triangles`);
});

test('from afar what hangs is a sheet and two falls before the shoulders, lit from outside and not from within', () => {
  const { buildBody } = createFigureBuilder({}),
    { parts } = buildBody({ garb: 'tunic', h: 1, w: 1, skin: 0x2a2627, hair: 0xb4b9c2, person: { hair: { cut: 'long' } } }, 7, 1),
    { index, position, normal, skinIndex, skinWeight } = parts,
    hangs = i => [0, 1, 2, 3].some(k => skinIndex[i * 4 + k] === HAIR && skinWeight[i * 4 + k] > 200);
  let [outward, all] = [0, 0];
  for (let t = 0; t < index.length; t += 3) {
    const corners = [index[t], index[t + 1], index[t + 2]];
    if (!corners.every(hangs)) continue;
    const [a, b, c] = corners.map(i => position.subarray(i * 3, i * 3 + 3)),
      u = [0, 1, 2].map(k => b[k] - a[k]),
      v = [0, 1, 2].map(k => c[k] - a[k]),
      out = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
      wide = normal.length / (position.length / 3);
    all++;
    if (corners.reduce((sum, i) => sum + out.reduce((s, w, k) => s + w * normal[i * wide + k], 0), 0) > 0) outward++;
  }
  assert.ok(all > 10 && outward > all * 0.9, `${outward} of ${all} face outward`);
});

test('no lock stands up from the head like a wire', () => {
  for (const cut of Object.keys(CUTS))
    for (const seed of [2, 8]) {
      const { position, count } = grown(cut, seed).parts();
      let top = 0;
      for (let i = 0; i < count; i++) top = Math.max(top, position[i * 3 + 1]);
      assert.ok(top < 165, `${cut} reaches ${top.toFixed(0)} mm over the eyes`);
    }
});
test('a feathered hairline keeps its fine hairs however far off the head is, and casts shade with its locks alone', () => {
  const plain = grown('short'),
    soft = grown({ ...CUTS.short, feathered: true }),
    kindOf = ({ aRun, corners }, c) => aRun[corners[c] * 4 + 3];
  assert.ok(soft.always > plain.always + 3000, `${soft.always} corners last, of a plain line ${plain.always}`);
  for (let c = plain.always; c < soft.always; c += 300) assert.equal(kindOf(soft, c), STRAND.single);
  assert.notEqual(kindOf(soft, soft.always), STRAND.single);
  assert.ok(soft.shade.length > 9000 && soft.shade.every(i => soft.aRun[i * 4 + 3] !== STRAND.single));
  // (the hair of a tail is drawn after its locks were put in order: it casts as much as any other)
  assert.ok(grown('tail').shade.length > 9000);
});
test('the skin under a feathered line is divided finer where the hair thins out, and nowhere else', () => {
  const mesh = headMesh(),
    much = rootsOf({ cut: { ...CUTS.short, feathered: true } }),
    fine = finerAlong(mesh, much),
    count = mesh.at.length / 3,
    more = fine.at.length / 3 - count;
  assert.ok(more > 300 && more < 6000, `${more} points more`);
  assert.deepEqual(fine.at.slice(0, count * 3), mesh.at);
  let steepest = 0;
  for (let t = 0; t < fine.index.length; t += 3) {
    const [a, b] = [fine.index[t], fine.index[t + 1]].map(i => much(fine.at[i * 3], fine.at[i * 3 + 1], fine.at[i * 3 + 2]));
    steepest = Math.max(steepest, Math.abs(a - b));
  }
  assert.ok(steepest < 0.75, `a step of ${steepest}`);
  assert.equal(finerAlong(mesh, () => 0.5).at.length, mesh.at.length);
});

test('short hair of today is as long on one half of the head as on the other, before the ears and behind them', () => {
  for (const name of ['short', 'crew', 'fade', 'combed', 'pushed back', 'receding'])
    for (const [y, z] of [
      [82, 20],
      [70, -40],
      [40, -80],
    ]) {
      const { long } = HAIR_TODAY[name],
        [left, right] = [long(-50, y, z), long(50, y, z)];
      assert.ok(Math.min(left, right) > 0.7 * Math.max(left, right), `${name} at ${y}, ${z}: ${left} and ${right} mm`);
    }
});
