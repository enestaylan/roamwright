// A people with parts of its own in a crowd: more arms, whose bones have a row of their own, and hair that the wind takes.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { ARM_BONES, CLOAK, HAIR, HAND_R } from '../geometry/bodies/figure-bones.js';
import { CROWD_BONES, CROWD_HAIR, CROWD_MORE, crowdJoint, hairSwings } from '../geometry/people/crowd-weld.js';
import { madeOfOthers, toBeSent } from '../geometry/people/people-look.js';
import { hand } from '../geometry/people/hand-part.js';
import { createCrowdSystem } from '../rendering/people/crowd-system.js';
import { CROWD_POSE_WIDTH } from '../geometry/people/crowd-own.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';

const walkers = z =>
    [-3, -1, 1, 3].map((x, i) => ({ ph: i * 0.7, s: 1, ax: x, az: z, bx: x, bz: z + 30, dx: 0, dz: 30, len: 30, sp: 1.2 })),
  LONG = [['plain', { person: {}, garb: 'tunic', hairStyle: 'long' }]];

// A street of the kinds told, each a crowd of four, after a second and a half; how a member's bone lies is read from the pose texture.
async function street(kinds, names, wind = null) {
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 500),
    way = new THREE.Vector3(0, 1, 0);
  let time = 0;
  camera.position.set(0, 1.6, 9);
  camera.updateMatrixWorld(true);
  const system = createCrowdSystem({
    scene: new THREE.Group(),
    camera,
    kinds,
    looks: LONG,
    byRole: { other: ['plain'], walk: ['plain'] },
    getTime: () => time,
    getFrame: () => Math.round(time * 30),
    getLightDir: () => way,
    updaterOptions: { getWind: () => wind },
  });
  names.forEach((name, i) => system.addCrowd(walkers(i * 2 - 2), { tones: [0x8c4b3a], x: 0, z: 0, range: 60, kind: name }));
  system.build();
  for (const variant of system.batches.batches.variants) if (variant?.size) system.batches.wantLook(variant);
  await system.batches.raiseWantedLooks();
  for (; time < 1.5; time += 1 / 30) system.updateCrowds();
  return { system, image: system.poseTexture.image, fold: system.batches.batches.poseFold };
}
const rowsOf = ({ system }) => {
  const rows = new Map();
  for (const variant of system.batches.batches.variants)
    for (const { count, rows: drawn } of variant.lod ?? []) for (let i = 0; i < count; i++) rows.set(drawn.getX(i), variant);
  return rows;
};
const boneOf = ({ image }, row, bone) =>
  image.data.slice((row * CROWD_POSE_WIDTH + bone * 3) * 4, (row * CROWD_POSE_WIDTH + bone * 3 + 3) * 4);

test('people with four arms walk beside people with two, and each follows bones of their own', async () => {
  const kinds = createKindList();
  defineKind('people', 'weavers', { looks: ['plain'], shoulders: [1.43, 1.27] }, { list: kinds });
  const seen = await street(kinds, ['weavers', 'plain']),
    rows = rowsOf(seen);
  assert.ok(seen.fold >= 2, 'the second row of a pose lies beside the first');
  assert.equal(rows.size, 8);
  const armed = [...rows].filter(([, variant]) => variant.manyArmed).map(([row]) => row);
  assert.equal(armed.length, 4);
  for (const row of armed) {
    assert.ok(!rows.has(row + 1), 'nobody else is posed in the row their further arms take');
    assert.notEqual(row % seen.fold, seen.fold - 1);
    for (let bone = CROWD_MORE; bone < CROWD_MORE + 2 * ARM_BONES; bone++) {
      const [a, b, c, at] = boneOf(seen, row, bone);
      assert.ok(Math.abs(Math.hypot(a, b, c) - 1) < 1e-4 && Number.isFinite(at), `bone ${bone} of row ${row} turns and does not stretch`);
    }
    assert.notDeepEqual(boneOf(seen, row, CROWD_MORE + 2), boneOf(seen, row, HAND_R), 'a further hand is nowhere near the first');
  }
  for (const [row, variant] of rows)
    for (const { mesh } of variant.lod.slice(0, 1)) {
      const { array } = mesh.geometry.attributes.aJoints,
        most = array.reduce((top, bone) => Math.max(top, bone), 0);
      assert.equal(most, armed.includes(row) ? CROWD_MORE + 2 * ARM_BONES - 1 : Math.min(most, CROWD_BONES - 1));
    }
  seen.system.dispose();
});

test('the wind takes the hanging hair of a crowd as much as its people say', async () => {
  const kinds = createKindList(),
    blowing = { x: 1, z: 0, speed: 5, gust: 0.5 };
  defineKind('people', 'maned', { looks: ['plain'], wind: 2 }, { list: kinds });
  defineKind('people', 'oiled', { looks: ['plain'], wind: 0 }, { list: kinds });
  const [still, windy] = [await street(kinds, ['maned', 'oiled'], null), await street(kinds, ['maned', 'oiled'], blowing)],
    moved = [...rowsOf(windy)].map(([row, variant]) => [
      variant.look,
      Math.hypot(...boneOf(windy, row, CROWD_HAIR).map((v, i) => v - boneOf(still, row, CROWD_HAIR)[i])),
    ]);
  assert.equal(moved.length, 8);
  assert.equal(moved.filter(([, far]) => far > 0.2).length, 4, `maned: ${moved.map(([, far]) => far.toFixed(2))}`);
  assert.equal(moved.filter(([, far]) => far < 1e-6).length, 4, 'and the oiled hair of the others lies as it did');
  still.system.dispose();
  windy.system.dispose();
});

test('a worker is sent what a people is, and one whose parts are functions by name', () => {
  const kinds = createKindList();
  defineKind('people', 'weavers', { shoulders: [1.43, 1.27], look: { size: 1.2 }, parts: { hands: { skin: 0x3050a0 } } }, { list: kinds });
  defineKind('people', 'made', { parts: { hands: { part: hand } } }, { list: kinds });
  const sent = toBeSent({ people: 'weavers', garb: 'tunic' }, kinds);
  assert.deepEqual(structuredClone(sent), sent);
  assert.deepEqual([sent.people, sent.shoulders, sent.parts, sent.h], [undefined, [1.43, 1.27], { hands: { skin: 0x3050a0 } }, 1.2]);
  assert.deepEqual(toBeSent({ people: 'made' }, kinds), { people: 'made' });
  assert.deepEqual(toBeSent({ garb: 'gown' }, kinds), { garb: 'gown' });
});

test('hair swings on a bone of its own beside what they push, lean on or hold up, and lies on the chest under a cloak', () => {
  for (const thing of ['pram', 'stick', 'lead', 'umbrella', 'phone'])
    assert.ok(hairSwings({ hairStyle: 'long', has: [[thing, 0x333333]] }), thing);
  for (const over of [{ cloak: 0x333333 }, { hood: 0x333333 }, { garb: 'fur' }])
    assert.equal(hairSwings({ hairStyle: 'long', ...over }), false);
  assert.ok(![CLOAK, ...Array.from({ length: 18 }, (_, i) => i)].includes(crowdJoint(HAIR, true)), 'nothing else is on it');
  assert.equal(madeOfOthers({ shoulders: [1.43, 1.24] }), false, 'more arms leave them the head of a common person');
  assert.equal(madeOfOthers({ parts: { hands: { skin: 0x3050a0 } } }), true);
});
