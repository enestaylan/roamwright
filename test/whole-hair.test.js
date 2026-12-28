import assert from 'node:assert/strict';
import test from 'node:test';
import { headMesh } from '../geometry/people/head-mesh.js';
import { headNear } from '../geometry/people/head-near.js';
import { cutOf } from '../geometry/people/hair-choice.js';
import { STRAND } from '../geometry/people/hair-ribbon.js';
import { growPersonHair } from '../geometry/people/person-hair.js';
import { fibreLines } from '../geometry/shapes/fibre-lines.js';
import { fieldSkin } from '../geometry/shapes/field-skin.js';
import { mulberry32 } from '../math/numbers/random.js';

const box = half => ({ from: [-half, -half, -half], to: [half, half, half], step: 1 }),
  ball = (x, y, z) => Math.hypot(x, y, z) - 10;

test('a field is given a shut skin that faces outward', () => {
  const { at, index } = fieldSkin(ball, box(13)),
    sides = new Map(),
    p = i => at.slice(i * 3, i * 3 + 3);
  let space = 0;
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => p(index[t + k]));
    space += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    for (let k = 0; k < 3; k++) {
      const side = `${index[t + k]},${index[t + ((k + 1) % 3)]}`;
      assert.ok(!sides.has(side), 'no side of a face is there twice the same way');
      sides.set(side, true);
    }
  }
  for (const side of sides.keys()) assert.ok(sides.has(side.split(',').reverse().join(',')), 'every side has its neighbour');
  assert.ok(Math.abs(space / ((4 / 3) * Math.PI * 1000) - 1) < 0.03, `it holds ${space.toFixed(0)}`);
  for (let i = 0; i < at.length; i += 3) assert.ok(Math.abs(ball(at[i], at[i + 1], at[i + 2])) < 0.4);
});

test('fibres are counted evenly across, and stay themselves along their length', () => {
  // a rounded post: on a ball the lines would have to draw together to its poles
  const post = (x, y, z) => Math.hypot(x, y - Math.max(-30, Math.min(30, y)), z) - 8,
    { at, index } = fieldSkin(post, { from: [-11, -42, -11], to: [11, 42, 11], step: 1.5 }),
    down = (p, out) => {
      out[0] = out[2] = 0;
      out[1] = -1;
    },
    { across, along } = fibreLines(at, index, down, n => n[2] < 0);
  // on the front of it, down the middle, the count changes from side to side and hardly from top to bottom
  const near = [];
  for (let i = 0; i < across.length; i++)
    if (at[i * 3 + 2] > 6.5 && Math.abs(at[i * 3 + 1]) < 20) near.push([at[i * 3], at[i * 3 + 1], across[i], along[i]]);
  const slope = (of, by) => {
    const [mx, my] = [0, 1].map(k => near.reduce((s, r) => s + r[k ? of : by], 0) / near.length);
    return near.reduce((s, r) => s + (r[by] - mx) * (r[of] - my), 0) / near.reduce((s, r) => s + (r[by] - mx) ** 2, 0);
  };
  assert.ok(Math.abs(Math.abs(slope(2, 0)) - 1) < 0.25, `${slope(2, 0)} across for each millimetre across`);
  assert.ok(Math.abs(slope(2, 1)) < 0.1, `${slope(2, 1)} across for each millimetre down`);
  assert.ok(Math.abs(Math.abs(slope(3, 1)) - 1) < 0.25, `${slope(3, 1)} along for each millimetre down`);
});

const DARK = [0.01, 0.01, 0.01],
  LOOK = { colour: DARK, whole: true, brow: 0, lashes: false },
  same = (p, out) => {
    for (let k = 0; k < 3; k++) out[k] = p[k];
    return out;
  },
  grow = look => growPersonHair({ ...LOOK, ...look }, { mesh: headMesh(), warp: same }, same, mulberry32(3)),
  reach = (mesh, k, way) => {
    let most = -Infinity;
    for (let i = 0; i < mesh.count; i++) most = Math.max(most, mesh.position[i * 3 + k] * way);
    return most;
  };

test('hair that is whole has no locks, and is drawn at any distance', () => {
  const mesh = grow({ cut: 'combed', beard: 'broad', moustache: 'natural' });
  assert.equal(mesh.locks.length, 0);
  assert.equal(mesh.always, mesh.corners.length);
  assert.equal(mesh.shade.length, mesh.corners.length);
  for (let i = 0; i < mesh.count; i++) assert.ok(mesh.aRun[i * 4 + 3] >= STRAND.whole);
  const strands = grow({ cut: 'combed', beard: 'broad', moustache: 'natural', whole: false });
  assert.ok(mesh.count < strands.count, 'and it is less to draw');
});

test('a whole beard keeps the form its row tells, and none of it lies in the skin', () => {
  const short = grow({ beard: 'broad', beardLength: 0.5 }),
    long = grow({ beard: 'broad' }),
    pointed = grow({ beard: 'pointed' });
  assert.ok(reach(long, 1, -1) > reach(short, 1, -1) + 40, 'a longer one hangs lower');
  const lowest = mesh => {
    const end = -reach(mesh, 1, -1);
    let wide = 0;
    for (let i = 0; i < mesh.count; i++) if (mesh.position[i * 3 + 1] < end + 12) wide = Math.max(wide, Math.abs(mesh.position[i * 3]));
    return wide;
  };
  assert.ok(lowest(pointed) < lowest(long) * 0.75, 'a pointed one ends narrower');
  let sunk = 0;
  for (let i = 0; i < long.count; i++) if (headNear.distance(...long.position.slice(i * 3, i * 3 + 3)) < -3.5) sunk++;
  assert.ok(sunk < long.count * 0.02, `${sunk} of ${long.count} points under the skin`);
});

test('the side hair is combed to is the person`s own, whichever way the figure is drawn', () => {
  const cut = { cut: 'combed', fade: { from: 90, sides: 6 } },
    longAt = (look, x) => cutOf({ ...cut, ...look }).long(x, 84, 0);
  assert.ok(longAt({ combed: 'left' }, 60) > longAt({ combed: 'left' }, -60) + 5);
  assert.ok(longAt({ combed: 'right' }, -60) > longAt({ combed: 'right' }, 60) + 5);
  assert.equal(longAt({ combed: 'left', mirrored: true }, -60), longAt({ combed: 'left' }, 60));
});
