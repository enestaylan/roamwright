/** Fishes and insects told by one another (geometry/animals/fish-kinds.js, insect-kinds.js): the name serves one alone, a shoal, a swarm and a crowd on foot. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { SHARK } from '../geometry/animals/fish-breeds.js';
import { familyOf } from '../geometry/animals/creature-names.js';
import { fishKind } from '../geometry/animals/fish-kinds.js';
import { FLIERS } from '../geometry/animals/flier-rows.js';
import { beetleBody } from '../geometry/animals/insect-body.js';
import { INSECT_BREEDS, insectCrowd, insectKind } from '../geometry/animals/insect-kinds.js';
import { createCrawlerMill } from '../rendering/animals/crawler-pack.js';
import { createCreature } from '../rendering/animals/creature-figure.js';
import { creatureHerd } from '../rendering/animals/creature-herd-cast.js';
import { createFishShoal } from '../rendering/animals/fish-shoal.js';
import { createInsectSwarm } from '../rendering/animals/insect-swarm.js';
import { defineKind } from '../runtime/kinds/kinds.js';

const near = (a, b, by = 1e-9) => assert.ok(Math.abs(a - b) <= by, `${a} is ${b}`),
  DT = 1 / 60,
  plain = () => new THREE.MeshStandardMaterial(),
  eye = new THREE.Vector3(1, 1, 1),
  // walks one through what it is told, and says how it lies at the end
  through = async (name, acts, speed = 0) => {
    const one = await createCreature(name);
    for (const act of acts)
      for (let i = 0; i < 60; i++) {
        one.group.position.z += speed * one.length * DT;
        one.group.rotation.y += 0.4 * DT;
        one.move(DT, act, () => -0.5);
        assert.ok([one.body.position.y, one.body.rotation.x, one.body.rotation.z].every(Number.isFinite));
      }
    return one;
  };

defineKind('creature', 'mud whiskerer', {
  title: 'Mud whiskerer',
  breed: { like: 'catfish', long: 2.2, deep: 1.2, barbels: 1.6, tail: 0.8 },
  coat: { color: 0x6a5a3a },
});
defineKind('creature', 'marsh hornet', {
  title: 'Marsh hornet',
  breed: { like: 'wasp', long: 0.04, stout: 1.2, wing: 1.3 },
  coat: { color: 0x2a3a2a, mark: 0x9ac23a },
});

test('a breed of fish is its form drawn out, and one that says nothing of its shape is that form', async () => {
  assert.equal(fishKind('shark').form, SHARK);
  const [plainOne, bred, again] = [fishKind('catfish'), fishKind('mud whiskerer'), fishKind({ like: 'mud whiskerer', size: 2, deep: 1.5 })];
  assert.equal(bred.long, 2.2);
  assert.equal(again.long, 4.4);
  assert.equal(bred.colours.flank, 0x6a5a3a);
  near(bred.form.sections[4][2], plainOne.form.sections[4][2] * 1.2);
  near(again.form.sections[4][2], plainOne.form.sections[4][2] * 1.8);
  assert.notEqual(bred.form.id, plainOne.form.id); // a sculpted body is kept by it
  const reach = ({ form }) => Math.hypot(...form.barbels[0].to.at(-1).map((v, axis) => v - form.barbels[0].from[axis]));
  assert.ok(reach(bred) > 1.5 * reach(plainOne));
  assert.equal(fishKind({ like: 'catfish', barbels: 0 }).form.barbels, undefined);
  assert.ok(['mud whiskerer', 'trout'].every(name => familyOf(name) === 'fish') && familyOf('horse') === 'hoofed');
  assert.throws(() => fishKind({ like: 'trout', dep: 1 }), /Did you mean "deep"/);
  assert.throws(() => fishKind({ like: 'troot' }), /Did you mean "trout"/);
  await assert.rejects(createCreature('carp', { told: { coat: { colr: 1 } } }), /Did you mean "color"/);
});

test('a breed of insect has its own breadth and wings, hung where its broader body has them', async () => {
  const [wasp, hornet] = [insectCrowd('wasp'), insectCrowd('marsh hornet')],
    [a, b] = [FLIERS.wasp.beat.hinges[0], hornet.beat.hinges[0]],
    reach = ({ position, aLimb }) => position.reduce((most, v, i) => (i % 3 === 0 && aLimb[i / 3] === -1 ? Math.max(most, v) : most), 0);
  assert.equal(hornet.size, 0.04);
  near(b[0], a[0] * 1.2);
  near(reach(hornet.bodies.near) - b[0], (reach(wasp.bodies.near) - a[0]) * 1.3, 1e-6);
  assert.deepEqual(insectCrowd('beetle').bodies.near.position, beetleBody().position);
  assert.ok(familyOf('bee') === 'insect');
  assert.throws(() => insectKind({ like: 'ant', wing: 2 }), /A breed of ant has no "wing"/);
  assert.throws(() => insectKind({ like: 'waps' }), /Did you mean "wasp"/);
  await assert.rejects(createCreature('bee', { told: { coat: { marc: 1 } } }), /Did you mean "mark"/);
});

test('each does what it is told, and lies on its side or its back when it is dead', async () => {
  for (const name of ['mud whiskerer', 'trout']) {
    const fish = await through(name, [{}, { graze: true }, { strike: true }, { dead: true }], 0.8);
    assert.ok(fish.body.rotation.z > 1, name);
    fish.dispose?.();
  }
  for (const name of Object.keys(INSECT_BREEDS)) {
    const insect = await through(name, [{}, { fly: true }, { dead: true }], 2);
    assert.ok(insect.body.rotation.z > 3, name);
    insect.dispose();
  }
});

test('a shoal, a swarm and a crowd on foot take its name', () => {
  const path = (t, out) => {
      [out[0], out[1], out[2]] = [0, 0, t];
    },
    shoal = createFishShoal({ kind: 'carp', count: 5, material: plain, eye, path, speed: 1 }),
    swarm = createInsectSwarm({ ...insectCrowd('marsh hornet'), material: plain, count: 6, manner: 'hover', anchors: [0, 1, 0], eye }),
    mill = createCrawlerMill({ ...insectCrowd('ant'), material: plain, count: 7, eye });
  shoal.update(1);
  swarm.update(1);
  mill.update(1, 0, 0, 0.3, () => 0);
  for (const [crowd, count] of [
    [shoal, 5],
    [swarm, 6],
    [mill, 7],
  ]) {
    assert.equal(
      crowd.mesh.children.reduce((sum, mesh) => sum + mesh.count, 0),
      count,
    );
    crowd.dispose();
  }
});

test('a herd of fish or of insects is refused, and the message says what many of them are', () => {
  assert.throws(() => creatureHerd({ creature: 'mud whiskerer' }).next(), /createFishShoal/);
  assert.throws(() => creatureHerd({ creature: 'marsh hornet' }).next(), /insectCrowd/);
});

test('one insect draws its clear wings by themselves, blended, and a powdered wing with its body', async () => {
  const blended = async kind => {
    const found = [],
      one = await createCreature(kind);
    one.move(DT, {});
    one.group.traverse(o => o.isMesh && o.visible && o.material.transparent && found.push(o));
    return found.length;
  };
  for (const kind of ['bee', 'dragonfly', 'marsh hornet']) assert.equal(await blended(kind), 1, kind);
  for (const kind of ['moth', 'butterfly', 'ant']) assert.equal(await blended(kind), 0, kind);
});
