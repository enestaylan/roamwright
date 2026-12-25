import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { GB } from '../geometry/builder/builder.js';
import { boundCross, createCreepingPool, createHeavyDrip, creepTo, dripAt, forgedSpike, hangBody, iceGlaze, iceRuns } from '../index.js';

// Collects what a builder is given: points, normals, colours, three to a triangle.
function sink() {
  const at = [],
    normals = [],
    colours = [];
  return {
    at,
    normals,
    colours,
    ox: 0,
    oy: 0,
    oz: 0,
    raw(x, y, z, nx, ny, nz, r, g, b) {
      at.push([x, y, z]);
      normals.push([nx, ny, nz]);
      colours.push([r, g, b]);
    },
  };
}
const volume = at => {
  let v = 0;
  for (let i = 0; i < at.length; i += 3) {
    const [a, b, c] = [at[i], at[i + 1], at[i + 2]];
    v += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return v;
};

test('ice lies level in the hollows and leaves the knobs of the rock bare', () => {
  const ground = (x, z) => 0.1 * Math.sin(x * 2) * Math.sin(z * 2),
    out = sink(),
    laid = iceGlaze(out, { minX: 0, maxX: 8, minZ: 0, maxZ: 8, ground, level: 0, seed: 4 }),
    whole = iceGlaze(sink(), { minX: 0, maxX: 8, minZ: 0, maxZ: 8, ground: () => -1, level: 0, seed: 4 });
  assert.ok(laid > 20 && laid < whole, `${laid} of ${whole} plates`);
  assert.equal(iceGlaze(sink(), { minX: 0, maxX: 8, minZ: 0, maxZ: 8, ground: () => 1, level: 0 }), 0);
  for (const [x, y, z] of out.at) {
    assert.ok(Math.abs(y) < 0.06, `level: ${y}`);
    assert.ok(x >= -1e-6 && x <= 8 + 1e-6 && z >= -1e-6 && z <= 8 + 1e-6);
  }
  // Every face looks up.
  for (let i = 0; i < out.at.length; i += 3) {
    const [a, b, c] = out.at.slice(i, i + 3),
      up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    assert.ok(up > -1e-9, 'a plate turned over');
  }
});

test('a run of ice stands off the wall it froze on', () => {
  const out = sink();
  iceRuns(out, { runs: [{ along: 2, top: 3, width: 0.5, thick: 0.12 }], face: () => 0.2, place: (a, h, o) => [a, h, o], seed: 2 });
  const off = out.at.map(p => p[2]);
  assert.ok(Math.max(...off) > 0.25 && Math.max(...off) < 0.6 && Math.min(...off) > 0.1);
  assert.ok(out.normals.filter(n => n[2] > 0).length > out.normals.length * 0.9, 'it faces away from the wall');
});

test('a cross of whole trunks stands as high and as wide as it is asked, its skin turned out', () => {
  const out = sink(),
    { face, beam } = boundCross(out, { height: 12, span: 9, beamAt: 8, foot: 0.5, thick: 1.2, seed: 2 }),
    of = k => out.at.map(p => p[k]);
  assert.equal(beam, 8);
  assert.ok(face > 0.6 && face < 1.6);
  assert.ok(Math.max(...of(1)) > 10.5 && Math.max(...of(1)) < 12.6 && Math.min(...of(1)) < 0.3);
  assert.ok(Math.max(...of(0)) > 3.9 && Math.max(...of(0)) < 5);
  // each bundle's timbers fill most of a round of its own thickness, and none is turned inside out
  assert.ok(volume(out.at) > 0.6 * Math.PI * 0.6 ** 2 * (12.5 + 9), `turned out: ${volume(out.at)}`);
  assert.ok(out.at.every(p => p.every(Number.isFinite)));
});

test('a spike runs from its head to its point', () => {
  const out = sink();
  forgedSpike(out, [0, 2, 3], [0, 2, 0], { radius: 0.3 });
  assert.ok(volume(out.at) > 0.1, `turned out: ${volume(out.at)}`);
  const z = out.at.map(p => p[2]);
  assert.ok(Math.abs(Math.max(...z) - 3) < 0.05 && Math.abs(Math.min(...z)) < 0.05);
});

test('a limp chain falls straight down from what holds it, as far as each joint turns', () => {
  const root = new THREE.Group(),
    joints = [];
  root.rotation.set(0.3, 0.8, 1.1);
  let last = root;
  for (let i = 0; i < 6; i++) {
    const bone = new THREE.Bone();
    bone.position.z = i ? 1 : 0;
    last.add(bone);
    last = bone;
    joints.push({ bone, along: [0, 0, 1], limit: 0.6 });
  }
  hangBody(joints);
  root.updateMatrixWorld(true);
  const way = joints.map(({ bone }) => new THREE.Vector3(0, 0, 1).applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion())).y);
  for (let i = 1; i < way.length; i++) assert.ok(way[i] <= way[i - 1] + 1e-6, 'each hangs lower than the one before');
  assert.ok(way.at(-1) < -0.999, `${way}`);
  assert.ok(way[0] > -0.95, 'the first turns only as far as it can');
});

test('a pool finds the low places first and never passes its reach', () => {
  assert.ok(creepTo(2, 0.1, 0.5) > creepTo(2, 0, 0.5) && creepTo(2, -0.1, 0.5) < creepTo(2, 0, 0.5));
  assert.equal(creepTo(1, -9, 0.5), 0);
  const pool = createCreepingPool({ at: [1, 2], reach: 3, ground: (x, z) => 0.03 * Math.sin(x * 5) * Math.sin(z * 5) });
  pool.update(99, 0.4);
  assert.ok(pool.covers(1, 2) < 0.05 && pool.covers(4, 2) > 1.5);
  assert.ok(pool.mesh.geometry.index.count > 300);
  pool.dispose();
});

test('a heavy drop swells, lets go, falls slowly and lands once a turn', () => {
  const drip = { every: 5, forming: 0.6, radius: 0.05, pull: 2 },
    fall = 4,
    seen = [];
  for (let t = 5; t < 10; t += 0.05) seen.push({ t, ...dripAt(t, fall, drip) });
  const falling = seen.filter(s => s.down >= 0);
  assert.ok(Math.abs(falling.length * 0.05 - 2) < 0.11, 'two seconds in the air');
  assert.ok(falling.every(s => s.down <= fall));
  assert.ok(Math.min(...seen.map(s => s.ring)) < 0.06 && Math.max(...seen.map(s => s.ring)) < 5.01);
  const drop = createHeavyDrip({ from: [0, 6, 0], to: 0, material: new THREE.MeshStandardMaterial(), every: 1, pull: 2 });
  for (let t = 0; t < 6; t += 0.1) assert.ok(drop.update(t) >= 0);
  assert.ok(drop.mesh.instanceMatrix.array.every(Number.isFinite));
  drop.dispose();
});

test('a cross goes into the geometry builder as it is', () => {
  const b = new GB();
  boundCross(b, { height: 6, span: 5, beamAt: 4, thick: 0.8 });
  assert.ok(b.count > 1000);
});
