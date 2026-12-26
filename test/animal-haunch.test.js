import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder, buildCanineAtOnce, buildCattle, rigHorseAtOnce } from '../index.js';
import { tube } from '../geometry/animals/animal-skin.js';
import { haunchStations } from '../geometry/animals/animal-haunch.js';
import { LEGS } from '../motion/animals/quadruped-rig.js';

const coat = (col, x, y, z, nx, ny) => {
  col[0] = col[1] = col[2] = 0.5;
  col[3] = 0.5;
};

// The least and the greatest of a flat array of points along an axis.
const extent = (flat, axis) => {
  let lo = Infinity,
    hi = -Infinity;
  for (let i = axis; i < flat.length; i += 3) {
    lo = Math.min(lo, flat[i]);
    hi = Math.max(hi, flat[i]);
  }
  return [lo, hi];
};

test('a haunch binds its slices to the bones by height, tucks into the upper croup, and keeps rounded width below it', () => {
  const slices = [
      [0.9, 0.1, -0.2, 0.08, -0.02],
      [0.85, 0.12, -0.22, 0.08, -0.01],
      [0.6, 0.14, -0.22, 0.06, 0],
      [0.5, 0.1, -0.2, 0.05, 0],
      [0.4, -0.05, -0.2, 0.04, 0, 2, 0.5],
      [0.3, -0.15, -0.2, 0.03, 0, 2, 0],
    ],
    leg = { x: 0.1, hip: 0.8, stifle: 0.55, hock: 0.3 },
    rump = { y: 0.8, h: 0.2, w: 0.16, n: 3 },
    S = haunchStations(slices, leg, rump);
  assert.equal(S.length, 6);
  for (let i = 0; i < 4; i++) assert.equal(S[i][8], 1, 'upper thigh stations lie level');
  assert.equal(S[4][8], 0.5, 'optional level blends smoothly');
  assert.equal(S[5][8], 0, 'optional level reaches perpendicular');
  // the rump's own mass above the hip follows the hips, the thigh the femur, the gaskin passes to the tibia, the hock is the tibia's
  assert.equal(S[0][5], 0);
  assert.ok(Math.abs(S[1][5] - 0.2) < 1e-9);
  assert.equal(S[2][5], 1);
  assert.ok(Math.abs(S[3][5] - 1.2) < 1e-9); // below the stifle the skin passes to the tibia over the gaskin's height
  assert.ok(Math.abs(S[4][5] - 1.6) < 1e-9);
  assert.equal(S[5][5], 2);
  // a level station's rise faces the nose and its fall the tail, each half the distance from the front edge to the back
  assert.ok(Math.abs(S[2][1] + 0.04) < 1e-12 && Math.abs(S[2][3] - 0.18) < 1e-12 && Math.abs(S[2][4] - 0.18) < 1e-12);
  // above rump.y the upper croup curves inward, so the slice is narrowed to stay inside that upper dome
  assert.ok(S[0][2] < 0.08, 'upper croup slice narrowed inside the croup dome');
  // at and below rump.y the thigh keeps its full rounded muscle width instead of being flattened into a plank
  assert.equal(S[2][2], 0.06, 'mid-thigh keeps full rounded width');
  // a far skin leaves out the second slice and the last but one; with no rump given, all slices stay as written
  assert.equal(haunchStations(slices, leg, rump, true).length, 4);
  assert.equal(haunchStations(slices, leg)[0][2], 0.08);
  // a closed slice has no depth, and its point is the middle of its edges
  const closed = haunchStations([[0.9, 0.1, -0.2, 0, 0]], leg)[0];
  assert.deepEqual(closed.slice(2, 5), [0, 0, 0]);
  assert.equal(closed[1], -0.05);
});

test('every four-legged kind keeps a natural hind-leg zig-zag (stifle forward of hip, hock behind stifle and heel)', () => {
  const rigs = [
    ['horse', rigHorseAtOnce(null, { hex: 0x6a4a32, cloth: 0x6a2a26, tack: false, build: 'horse', marked: false, detail: [0, 0] }).rig],
    ['cow', buildCattle('cow', [0, 0]).rig],
    ['camel', buildCattle('camel', [0, 0]).rig],
    ['dog', buildCanineAtOnce({ breed: 'streetDog' }, null).rig],
    ['cat', buildCanineAtOnce({ breed: 'cat' }, null).rig],
  ];
  for (const [name, rig] of rigs) {
    const h = LEGS[2],
      hip = rig.joints[h],
      stifle = rig.joints[h + 1],
      hock = rig.joints[h + 2],
      heel = rig.joints[h + 3];
    assert.ok(stifle[2] > hip[2], `${name}: stifle ahead of hip`);
    assert.ok(stifle[1] < hip[1] && hock[1] < stifle[1] && heel[1] < hock[1], `${name}: joints descend monotonically`);
    assert.ok(hock[2] < stifle[2] - 0.15 * rig.leg, `${name}: tibia angles clearly back from stifle to hock`);
    assert.ok(hock[2] < heel[2] - 0.03 * rig.leg, `${name}: hock projects behind heel/fetlock`);
  }
});

test("a tube's level station lies across the body: its ring shares the station's height and spans its edges", () => {
  const b = new GeometryBuilder();
  b.sk = [];
  b.sk2 = [];
  b.skw = [];
  const S = haunchStations(
    [
      [1.0, 0.1, -0.2, 0, 0],
      [0.8, 0.12, -0.22, 0.06, -0.02],
      [0.5, 0.0, -0.2, 0.05, 0],
    ],
    { x: 0.1, hip: 0.9, stifle: 0.6, hock: 0.4 },
  );
  tube(b, S, { chain: [1, 2, 3], x: 0.1, side: 1, around: 8, sub: 1, coat });
  const [x0, x1] = extent(b.p, 0),
    [y0, y1] = extent(b.p, 1),
    [z0, z1] = extent(b.p, 2);
  assert.ok(Math.abs(y0 - 0.5) < 1e-6 && Math.abs(y1 - 1.0) < 1e-6, 'the rings lie at the stations’ heights');
  assert.ok(x0 >= 0.1 - 0.02 - 0.06 - 1e-9 && x1 <= 0.1 + 0.06 + 1e-9, 'the widths lean as the slices say');
  assert.ok(z0 >= -0.22 - 1e-9 && z1 <= 0.12 + 1e-9, 'the front and back edges are where the slices put them');
  // the station at 0.8 is a ring of its own: its points are all at that height, and reach its front edge
  let front = -Infinity;
  // (a builder keeps positions in four bytes each, so a height is kept to about a part in ten million)
  for (let v = 0; v < b.sk.length; v++) if (Math.abs(b.p[v * 3 + 1] - 0.8) < 1e-6) front = Math.max(front, b.p[v * 3 + 2]);
  assert.ok(Math.abs(front - 0.12) < 1e-6, 'the ring at 0.8 reaches its front edge');
});
