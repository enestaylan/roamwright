/** Birds told by one another (geometry/animals/bird-breeds.js): the name serves a figure, a flock, a herd and a single part. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { familyOf } from '../geometry/animals/creature-names.js';
import { birdKind } from '../geometry/animals/bird-breeds.js';
import { birdFrame } from '../geometry/animals/bird-frame.js';
import { BIRD_KINDS, wingbeat } from '../geometry/animals/bird-kinds.js';
import { birdPart } from '../geometry/animals/bird-parts.js';
import { mulberry32 } from '../math/numbers/random.js';
import { herdArrays } from '../rendering/animals/animal-herd-cast.js';
import { createBirdFlock } from '../rendering/animals/bird-flock.js';
import { createCreature } from '../rendering/animals/creature-figure.js';
import { createHerdSkins } from '../rendering/animals/crowd-herd.js';
import { defineKind } from '../runtime/kinds/kinds.js';

const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is ${b}`),
  DT = 1 / 60;

defineKind('creature', 'cliff crow', {
  title: 'Cliff crow',
  breed: { like: 'crow', size: 1.5, tail: 0.3, bill: { length: 0.1 } },
  coat: { color: 0x20242c, belly: 0x8d8a84 },
});
defineKind('creature', 'raven', { title: 'A cast’s raven', rest: 'perch' }); // a cast's words alone, no body

test('a breed says what differs, and the rest follows from it', () => {
  const crow = BIRD_KINDS.crow,
    bred = birdKind('cliff crow');
  near(bred.mass, crow.mass * 1.5 ** 3);
  near(bred.bill.depth, crow.bill.depth * 1.5);
  assert.equal(bred.bill.length, 0.1);
  near(birdFrame(bred).neck, birdFrame(crow).neck * 1.5); // the longer tail and bill are not taken from its neck
  assert.ok(wingbeat(bred) < wingbeat(crow));
  assert.equal(bred.plumage.base, 0x20242c);
  assert.equal(bred.plumage.belly, 0x8d8a84);
  assert.equal(birdKind('cliff crow'), bred, 'one row for one name');
  assert.equal(birdKind('raven'), BIRD_KINDS.raven);
  near(birdFrame(birdKind({ like: 'cliff crow', high: 0.2 })).stands.height, 0.2, 1e-3);
  near(birdKind({ like: 'gull', span: 2.8 }).wing, 2 * BIRD_KINDS.gull.wing);
  assert.ok(familyOf('cliff crow') === 'bird' && familyOf('duck') === 'bird');
  assert.throws(() => birdKind({ like: 'crow', tial: 1 }), /Did you mean "tail"/);
  assert.throws(() => birdKind({ like: 'crow', bill: { hok: 1 } }), /Did you mean "hook"/);
  assert.throws(() => birdKind('cliff crw'), /There is no bird/);
});

test('it does what it is told, goes over from one act to another without a jump, and stays above the ground', async () => {
  const bird = await createCreature('cliff crow'),
    bones = bird.bird.skeleton.matrices;
  let last = null,
    most = 0;
  for (const act of [
    {},
    { graze: true },
    { rest: true },
    { watch: { x: 3, y: 1, z: 0 } },
    { strike: true },
    {},
    { swim: true },
    { dead: true },
  ])
    for (let i = 0; i < 90; i++) {
      bird.move(DT, act);
      assert.ok(bones.every(Number.isFinite));
      const head = [bones[12], bones[13], bones[14]];
      if (last) most = Math.max(most, Math.hypot(...head.map((v, k) => v - last[k])));
      last = head;
    }
  assert.ok(most < 0.05, `the trunk goes ${most} m in a frame at the most`);
  bird.group.position.y = 5;
  for (let i = 0; i < 200; i++) {
    bird.group.rotation.y += 0.8 * DT;
    bird.group.position.x += 10 * DT * Math.sin(bird.group.rotation.y);
    bird.group.position.z += 10 * DT * Math.cos(bird.group.rotation.y);
    bird.move(DT, { fly: true });
  }
  assert.ok(bird.body.rotation.z < -0.4, 'it leans into its turn');
});

test('a flock, a herd and a yard take its name', () => {
  const flock = createBirdFlock({ count: 5, kind: 'cliff crow', lens: new THREE.PerspectiveCamera(), random: mulberry32(3) });
  flock.update(0, 20, 0, 12, 4, 1);
  assert.equal(flock.birds.length, 5);
  const look = createHerdSkins().herdLook('cliff crow');
  assert.ok(look.peck);
  const cast = herdArrays({ ...look.input, moments: 3 });
  assert.equal(cast.levels.length, 3);
  const high = Math.max(...cast.levels[0].stand.position.filter((_, i) => i % 3 === 1));
  near(high, birdFrame(birdKind('cliff crow')).stands.height, 0.06);
});

test('a part comes by itself, about the place where it joins', () => {
  for (const part of ['head', 'wing', 'foldedWing', 'leg', 'tail', 'feather'])
    for (const detail of [0, 1, 2]) {
      const { position, index, skinIndex } = birdPart('goose', part, { detail });
      assert.ok(position.every(Number.isFinite) && index.length > 3 && !skinIndex, part);
      const nearest = Math.min(...Array.from({ length: position.length / 3 }, (_, i) => Math.hypot(...position.slice(i * 3, i * 3 + 3))));
      assert.ok(nearest < 0.12, `${part} begins ${nearest} m from its joint`);
    }
  const [right, left] = [1, -1].map(side => birdPart('goose', 'wing', { side }).position);
  assert.ok(right.every((v, i) => Math.abs(v - (i % 3 ? left[i] : -left[i])) < 1e-6));
  assert.throws(() => birdPart('goose', 'wng'), /Did you mean "wing"/);
});
