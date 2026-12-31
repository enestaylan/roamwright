import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { speakingSteps, wallNiche } from '../geometry/props/devotion-parts.js';
import { foldedPier } from '../geometry/props/folded-pier.js';
import { beadRow, bookRest } from '../geometry/props/reading-rest.js';
import { ringChandelier } from '../geometry/props/ring-lights.js';
import { frettedScreen, starRoundel } from '../geometry/props/star-work.js';
import { burningIn } from '../geometry/props/craft.js';
import { THINGS, buildThing } from '../geometry/props/thing-kinds.js';

const at = joint => new Vector3().setFromMatrixPosition(joint.at),
  near = (a, b, off = 1e-6) => Math.abs(a - b) < off,
  // a part's bounds, its corners, and how many of its faces look the other way than their light does
  made = (part, told) => {
    const into = new GB(),
      joints = part(into, told),
      { position, normal, index } = into.parts(false),
      corners = index ?? position.map((_, i) => i).slice(0, position.length / 3),
      low = [Infinity, Infinity, Infinity],
      high = [-Infinity, -Infinity, -Infinity],
      point = (from, i) => new Vector3().fromArray(from, i * 3);
    let wrong = 0;
    for (let i = 0; i < corners.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map(k => point(position, corners[i + k])),
        face = b.clone().sub(a).cross(c.clone().sub(a));
      if (face.length() < 1e-9) continue;
      const light = [0, 1, 2].reduce((sum, k) => sum.add(point(normal, corners[i + k])), new Vector3());
      if (face.normalize().dot(light.normalize()) < -0.05) wrong++;
      for (const corner of [a, b, c])
        corner.toArray().forEach((value, axis) => {
          low[axis] = Math.min(low[axis], value);
          high[axis] = Math.max(high[axis], value);
        });
    }
    return { low, high, joints, wrong, faces: corners.length / 3 };
  };

test('every face of a hall of prayer looks the way its light does, near and far', () => {
  const turned = [];
  for (const detail of [0, 1, 2])
    for (const [part, told] of [
      [frettedScreen, { leaves: 3, fold: 0.4 }],
      [frettedScreen, { pattern: 'diamond', foot: 0 }],
      [frettedScreen, { pattern: 'square' }],
      [starRoundel, {}],
      [ringChandelier, { wide: 6, drop: 5 }],
      [ringChandelier, { of: 'candles' }],
      [ringChandelier, { of: 'strip' }],
      [foldedPier, { spreads: 0.3 }],
      [wallNiche, { tiers: 5, taper: 0.1 }],
      [wallNiche, { tiers: 4, arch: 'round' }],
      [speakingSteps, { canopy: 2.1, gate: 2.1, figure: 0xc9a05c }],
      [speakingSteps, { canopy: 2.1, cap: 'cone' }],
      [bookRest, {}],
      [beadRow, {}],
    ]) {
      const { wrong, faces } = made(part, { ...told, detail });
      if (wrong) turned.push(`${wrong} of ${faces} faces of ${part.title ?? part.name} ${JSON.stringify(told)} at ${detail}`);
    }
  assert.deepEqual(turned, []);
});

test('a screen stands as broad as it is told however far it folds, with whole figures in it', () => {
  for (const fold of [0, 0.35, 0.8]) {
    const { low, high, joints } = made(frettedScreen, { wide: 6, high: 1.4, leaves: 6, fold });
    assert.ok(near(high[0] - low[0], 6, 0.06) && near(high[1], 1.4, 0.03), `${low} ${high}`);
    assert.equal(joints.leaves.length, 6);
  }
  assert.ok(made(frettedScreen, { detail: 1 }).faces < made(frettedScreen, {}).faces / 1.5);
  assert.throws(() => frettedScreen(new GB(), { pattern: 'roses' }), /star, diamond, square/);
  assert.throws(() => frettedScreen(new GB(), { wide: 2, leaves: 20, frame: 0.06 }), /no room for bars/);
});

test('a chandelier hangs down as far as it is told, and a broad one burns in several places', () => {
  const { low, high, joints } = made(ringChandelier, { wide: 9, rings: 3, drop: 8 });
  assert.ok(high[1] <= 1e-6 && near(low[1], -8, 0.1) && near(high[0], 4.5, 0.12));
  assert.ok(burningIn({ rings: joints }).length >= 3 && joints.rings.length === 3);
  assert.equal(burningIn({ rings: ringChandelier(new GB(), { wide: 1.4 }) }).length, 1);
  assert.throws(() => ringChandelier(new GB(), { rings: 6, apart: 1, drop: 4 }), /more `drop`/);
});

test('a chandelier fits its span and carries the same lights with either ring uppermost', () => {
  const counts = [];
  for (const narrows of [0.2, -0.25, 0]) {
    const { high, joints, faces } = made(ringChandelier, { wide: 8, rings: 3, drop: 6, lights: 40, narrows });
    const widths = joints.rings.map(r => r.wide);
    assert.ok(near(high[0], 4, 0.1));
    assert.equal(Math.max(...widths), 8);
    assert.equal(Math.sign(widths[2] - widths[0]), Math.sign(narrows));
    for (const joint of joints.flame) {
      const { x, z } = at(joint);
      assert.ok(near(Math.hypot(x, z), widths[2] * 0.4));
    }
    counts.push(faces);
  }
  assert.equal(counts[0], counts[1]);
  assert.ok(counts[2] > counts[0]);
  assert.equal(made(ringChandelier, { wide: 5, rings: 1, narrows: -0.3 }).joints.rings[0].wide, 5);
});

test('a niche of small cells keeps its size, and says when it has no arch to build them under', () => {
  const plain = made(wallNiche, { wide: 1.3, high: 3 }),
    cells = made(wallNiche, { wide: 1.3, high: 3, tiers: 5, taper: 0.12 });
  assert.ok(near(plain.high[1], cells.high[1]) && cells.faces > plain.faces);
  assert.throws(() => wallNiche(new GB(), { arch: 'flat', tiers: 3 }), /flat arch/);
  assert.throws(() => wallNiche(new GB(), { margin: 0.1, taper: 0.4 }), /no room under a slab/);
});

test('steps with a roof stand higher by it, and whoever speaks stands under it', () => {
  const { high, joints } = made(speakingSteps, { steps: 10, rise: 0.2, canopy: 2.1 });
  assert.ok(near(at(joints.stand).y, 2) && high[1] > 4.4 && high[1] < 5.4);
});

test('each is a thing of its own name, with the room it takes', () => {
  for (const name of ['frettedScreen', 'starRoundel', 'foldedPier', 'bookRest', 'beadRow', 'ringChandelier']) {
    assert.ok(THINGS[name], name);
    const into = new GB();
    buildThing(into, name, {});
    assert.ok(into.drawn, name);
  }
});

test('a wall pier returns to a flat back over its whole breadth, including the ends of its cap', () => {
  const pier = { wide: 2.4, deep: 1.4, folds: 1, fold: 0.5, flatBack: true, high: 7 },
    into = new GB();
  foldedPier(into, pier);
  const { position } = into.parts(false);
  for (const sign of [-1, 1]) {
    assert.ok(position.some((x, i) => i % 3 === 0 && near(x, sign * 1.2) && near(position[i + 1], 7) && near(position[i + 2], -0.7)));
  }
  assert.equal(made(foldedPier, pier).wrong, 0);
});

test('a flat lintel carries tiers the full width of its mouth behind a splayed stone surround', () => {
  const told = { arch: 'flat', wide: 2, high: 4, up: 0.2, hollow: 0.5, head: 2.5, tiers: 8, margin: 1, splay: 0.6 },
    into = new GB(),
    { face } = wallNiche(into, told),
    { position } = into.parts(false),
    has = (x, y, z) => position.some((v, i) => i % 3 === 0 && near(v, x) && near(position[i + 1], y) && near(position[i + 2], z));
  assert.ok(has(0, 1.7, 0.05)); // springing at the back
  assert.ok(has(0, 4.2, 0.55)); // the top row closes against the lintel
  for (const sign of [-1, 1]) {
    assert.ok(has(sign, 4.2, 0.55));
    assert.ok(has(sign * 1.6, 4.8, 1.15));
  }
  const room = THINGS.wallNiche.takesRoom(told);
  assert.ok(near(room.deep, at(face).z) && near(room.high, 5.2) && near(room.wide, 4));
  for (const detail of [0, 1, 2]) assert.equal(made(wallNiche, { ...told, detail }).wrong, 0);
  for (const bad of [{ head: 4.1 }, { slab: 1 }, { splay: 1 }, { arch: 'round' }, { tiers: 0 }])
    assert.throws(() => wallNiche(new GB(), { ...told, ...bad }), RangeError);
});

test('the cap above the speaking steps can be gilt without changing the wood below it', () => {
  const build = capColor => {
    const into = new GB();
    speakingSteps(into, { canopy: 2, capColor });
    return into.parts(false);
  };
  const plain = build(),
    gilt = build(0xd8ac60);
  assert.deepEqual(plain.position, gilt.position);
  const changed = gilt.color.some((value, i) => value !== plain.color[i]);
  assert.ok(changed);
  for (let i = 0; i < gilt.color.length; i++) {
    if (gilt.color[i] !== plain.color[i]) assert.ok(gilt.position[i - (i % 3) + 1] > 3.4);
  }
});
