/** A whole camp: what stands where in it, and what it tells the world. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { pitchCamp } from '../geometry/props/camp.js';
import { buildThing } from '../geometry/props/thing-kinds.js';

const kit = () => ({ wood: new GB(), cloth: new GB(), stone: new GB(), trim: new GB(), stain: new GB() });
const drawn = into => Object.values(into).reduce((sum, { count }) => sum + count, 0);
const slope = (x, z) => x * 0.06 - z * 0.03;

test('a camp stands round its fire, every door to it, one way left open, each thing on its own ground', () => {
  for (const tents of [1, 2, 4, 9]) {
    const { placed, reach, flames, seats } = pitchCamp(kit(), { x: 30, z: -8, yaw: 0.7, tents, groundAt: slope, seed: tents }),
      pitched = placed.filter(({ thing }) => thing === 'ridgeTent');
    assert.equal(pitched.length, tents);
    for (const { x, y, z } of placed) {
      assert.equal(y, slope(x, z));
      assert.ok(Math.hypot(x - 30, z + 8) < reach);
    }
    for (const { x, z, yaw } of pitched) {
      const away = Math.hypot(x - 30, z + 8),
        faces = (Math.sin(yaw) * (30 - x) + Math.cos(yaw) * (-8 - z)) / away,
        entry = (Math.sin(0.7) * (x - 30) + Math.cos(0.7) * (z + 8)) / away;
      assert.ok(faces > 0.99, 'its door looks at the fire');
      assert.ok(entry < Math.cos(0.45), 'it is out of the way in');
    }
    assert.equal(flames.length, 1);
    assert.ok(Math.hypot(flames[0][0] - 30, flames[0][2] + 8) < 0.01);
    assert.equal(seats.length, 3);
  }
});

test('no tent of a camp stands in another, however many there are', () => {
  for (const tents of [3, 6, 12]) {
    const at = pitchCamp(kit(), { tents }).placed.filter(({ thing }) => thing === 'ridgeTent');
    for (const [i, a] of at.entries()) for (const b of at.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 3.4, `${tents} tents`);
  }
});

test('a camp is of the things, colours and size it is told, and the same again for the same seed', () => {
  const [one, same, bare] = [{}, {}, { goods: [], seats: 0, fire: null, tent: 'wallTent', style: { pole: 0x111111 } }].map(options => {
    const into = kit(),
      { placed, flames } = pitchCamp(into, options);
    return { names: placed.map(({ thing }) => thing), flames, size: drawn(into), cloth: into.cloth.parts(false).position };
  });
  assert.deepEqual(one, same);
  assert.deepEqual([...new Set(bare.names)], ['wallTent']);
  assert.equal(bare.flames.length, 0);
  assert.ok(bare.size < one.size);
});

test('nobody sees into a tent, or past the dark in its doorway', () => {
  const into = kit();
  buildThing(into, 'ridgeTent');
  const { positions, count } = into.cloth;
  // straight lines from before the tent, at a slant, through its front
  const hit = (from, to) => {
    for (let i = 0; i < count * 3; i += 9) {
      const p = [0, 3, 6].map(k => positions.slice(i + k, i + k + 3)),
        sub = (a, b) => a.map((v, k) => v - b[k]),
        cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
        dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
        way = sub(to, from),
        [e, f] = [sub(p[1], p[0]), sub(p[2], p[0])],
        h = cross(way, f),
        a = dot(e, h);
      if (Math.abs(a) < 1e-9) continue;
      const s = sub(from, p[0]),
        u = dot(s, h) / a,
        q = cross(s, e),
        v = dot(way, q) / a,
        t = dot(f, q) / a;
      if (u >= 0 && v >= 0 && u + v <= 1 && t > 0 && t < 1) return true;
    }
    return false;
  };
  for (const side of [-1, 0, 1])
    for (const y of [0.3, 0.7, 1, 1.4])
      for (const x of [-1.2, -0.6, 0, 0.6, 1.2]) {
        const through = [x * (1 - Math.max(0, y - 0.75) * 0.6), y, 2.3];
        assert.ok(hit([through[0] + side * 3, y, 5.3], [through[0] - side * 1.8, y, 0.5]), `${x} ${y} from ${side}`);
      }
});

test('the outer side of a tent of hides is the one that takes the light', () => {
  for (const thing of ['tipi', 'domeTent']) {
    const into = kit();
    buildThing(into, thing, { seed: 3 });
    const { p: points, n: normals } = into.cloth;
    for (let i = 0; i < points.length; i += 3)
      if (points[i + 1] > 0.3 && points[i + 1] < 2) assert.ok(points[i] * normals[i] + points[i + 2] * normals[i + 2] > 0, thing);
  }
});

test('a tent of hides is a cone or a dome, its door to +z and its poles out over its crown', () => {
  const reach = (thing, told) => {
    const into = kit(),
      { door, crown } = buildThing(into, thing, { seed: 3, tent: told }).tent,
      points = into.cloth.p;
    let half = 0;
    for (let i = 0; i < points.length; i += 3) if (points[i + 1] > 1.4 && points[i + 1] < 1.6) half = Math.max(half, Math.abs(points[i]));
    return {
      half,
      door: door.at.elements[14],
      crown: crown.at.elements[13],
      poles: Math.max(...into.wood.p.filter((_, i) => i % 3 === 1)),
    };
  };
  const cone = reach('tipi', { high: 6 }),
    dome = reach('domeTent', { wide: 4, high: 3 });
  assert.equal(cone.door, 2.5);
  assert.ok(cone.poles > cone.crown + 0.5);
  assert.equal(dome.crown, 3);
  assert.ok(dome.half > 1.5, 'a dome stands wide at the height of a man');
});
