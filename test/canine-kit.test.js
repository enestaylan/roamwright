import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { NO_ANIMAL_OPTIONS } from '../geometry/animals/animal-options.js';
import { CANINE_BREEDS, breedOf } from '../geometry/animals/animal-canine-breeds.js';
import { CANINE_EARS } from '../geometry/animals/canine-ears.js';
import { EYE_TAG } from '../geometry/animals/animal-skin.js';
import { TUFT_TAG } from '../geometry/animals/coat-tags.js';
import { canineBodies, canineHeadWork, canineRig } from '../geometry/animals/canine-body.js';
import { buildCanine, buildCanineAtOnce } from '../rendering/animals/animal-canine-figure.js';
import { caninePose } from '../motion/animals/animal-canine-bearing.js';
import { BONE, LEGS } from '../motion/animals/quadruped-rig.js';
import { atOnce } from '../runtime/frames/in-steps.js';
import { assertSkin } from './skin-checks.js';

test('a fox stands lower than a wolf, in a deeper coat, with a heavier brush and smaller ears', () => {
  const fox = breedOf({ breed: 'arcticFox' }),
    wolf = breedOf({ breed: 'wolf' });
  assert.ok(fox.leg < wolf.leg && fox.bone < wolf.bone);
  assert.ok(fox.fur > wolf.fur && fox.tail[2] > wolf.tail[2]);
  assert.ok(fox.ear.height < wolf.ear.height);
});

test('every canine breed makes two skins and a figure that walks over the ground it is given', () => {
  for (const breed of Object.keys(CANINE_BREEDS)) {
    const [far, near] = canineBodies({ breed });
    const { rig } = buildCanine({ breed }, null, NO_ANIMAL_OPTIONS, [far, near]);
    assertSkin(far, rig.bones.length, breed + ' far');
    assertSkin(near, rig.bones.length, breed + ' near');
  }
  const dog = buildCanineAtOnce({ breed: 'wolf', h: 1, glow: 0xffb040 }, null);
  let eyes = 0;
  dog.group.traverse(o => (eyes += o.isMesh && !o.isSkinnedMesh ? 1 : 0));
  assert.equal(eyes, 2, 'glowing eyes');
  const a = { rig: dog.rig, pose: 'walk', seed: 0.3, x: 0, y: 0, z: 0, yaw: 0, group: dog.group, cur: null, speed: 1.2 };
  for (let t = 0; t < 2; t += 1 / 30) caninePose(a, 1 / 30, t, null, () => 0.5);
  assert.ok(dog.rig.bones.every(b => b.position.toArray().every(Number.isFinite)));
});

test('a canine can keep one eye socket closed, including when its other eye glows', () => {
  const { rig, pupils } = canineRig({ breed: 'wolf' }),
    [wholeFar, wholeNear] = canineBodies({ breed: 'wolf' }),
    [, blindNear] = canineBodies({ breed: 'wolf', blind: 1 });
  assertSkin(wholeFar, rig.bones.length, 'the unchanged far skin');
  let [lost, kept] = [0, 0];
  for (let i = 0; i < wholeNear.position.length; i += 3)
    if (blindNear.position[i + 1] !== wholeNear.position[i + 1]) wholeNear.position[i] > 0 ? lost++ : kept++;
  assert.ok(lost > 20 && !kept, 'the lids are shut over the lost eye alone');
  assert.ok(blindNear.position.every(Number.isFinite));
  const dog = buildCanineAtOnce({ breed: 'wolf', glow: 0xffb040, blind: 1 }, null);
  let eyes = 0;
  dog.group.traverse(o => {
    if (!o.isMesh || o.isSkinnedMesh) return;
    eyes++;
    o.geometry.computeBoundingSphere();
    const radius = o.geometry.boundingSphere.radius * o.scale.x;
    assert.ok(Math.abs(radius - pupils[1].r) < 1e-6, 'the light fits inside the pupil');
  });
  assert.equal(eyes, 1, 'only the sighted eye glows');
});

test('every canid breed wears mirror-symmetric cupped ears seated at real skull heights within budget', () => {
  const earStats = (near, bone) => {
    let count = 0,
      minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity;
    for (let v = 0; v < near.skinIndex.length / 4; v++) {
      if (near.skinIndex[v * 4] !== bone || near.aTag[v] >= TUFT_TAG) continue; // its hair is not the same on both sides
      count++;
      const x = near.position[v * 3],
        y = near.position[v * 3 + 1],
        z = near.position[v * 3 + 2];
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
    return { count, minX, maxX, minY, maxY, minZ, maxZ };
  };

  const canids = ['wolf', 'redFox', 'jackal', 'hound', 'streetDog', 'mastiff', 'terrier', 'lapdog'];
  for (const breed of canids) {
    assert.ok(CANINE_EARS[breed], `CANINE_EARS defines ${breed}`);
    const [, near] = canineBodies({ breed }, 2);
    const L = earStats(near, BONE.earL);
    const R = earStats(near, BONE.earR);
    assert.equal(L.count, R.count, `${breed}: left and right ear have identical vertex count`);
    assert.ok(L.count >= 200 && L.count <= 1400, `${breed}: near ear stays within its triangle budget (${L.count} verts)`);
    assert.ok(Math.abs(L.minX + R.maxX) < 1e-4 && Math.abs(L.maxX + R.minX) < 1e-4, `${breed}: X mirror symmetry`);
    assert.ok(Math.abs(L.minY - R.minY) < 1e-4 && Math.abs(L.maxY - R.maxY) < 1e-4, `${breed}: Y mirror symmetry`);
    assert.ok(Math.abs(L.minZ - R.minZ) < 1e-4 && Math.abs(L.maxZ - R.maxZ) < 1e-4, `${breed}: Z mirror symmetry`);
  }

  // An ear's `size` is a share of its row's height and width.
  const reach = size => {
    const { minY, maxY } = earStats(canineBodies({ breed: 'wolf', ear: { ...CANINE_EARS.wolf, size } }, 2)[1], BONE.earL);
    return maxY - minY;
  };
  assert.ok(reach(0.7) < 0.85 * reach(1), 'a smaller ear of the same shape stands lower');

  // Wolf and jackal roots sit higher on the skull than street, cattle, and lapdog ears; jackal ears stand taller than wolf ears.
  const rootLift = breed => {
    const { rig } = canineRig({ breed });
    return (rig.joints[BONE.earR][1] - rig.joints[BONE.head][1]) / rig.breed.head;
  };
  assert.ok(rootLift('wolf') > rootLift('streetDog'), 'wolf ear root sits higher than street dog');
  assert.ok(rootLift('wolf') > rootLift('mastiff'), 'wolf ear root sits higher than cattle dog');
  assert.ok(rootLift('jackal') > rootLift('lapdog'), 'jackal ear root sits higher than lapdog');

  const [, wolfNear] = canineBodies({ breed: 'wolf' }, 2);
  const [, jackalNear] = canineBodies({ breed: 'jackal' }, 2);
  const wolfSpan = earStats(wolfNear, BONE.earR);
  const jackalSpan = earStats(jackalNear, BONE.earR);
  assert.ok(jackalSpan.maxY - jackalSpan.minY > wolfSpan.maxY - wolfSpan.minY, 'jackal ears stand taller than wolf ears');
});

test('a severed canine head is a rigid mesh of its own, its poll at the origin and its nose ahead', () => {
  for (const detail of [0, 2]) {
    const parts = atOnce(canineHeadWork({ breed: 'wolf' }, { scale: 1, detail })),
      count = parts.position.length / 3;
    assert.ok(count > 800);
    assert.ok(parts.position.every(Number.isFinite));
    assert.equal(parts.skinWeight, undefined);
    assert.equal(parts.aTag.length, count);
    let back = Infinity,
      nose = -Infinity;
    for (let i = 2; i < parts.position.length; i += 3) {
      back = Math.min(back, parts.position[i]);
      nose = Math.max(nose, parts.position[i]);
    }
    assert.ok(back > -0.2 && nose > 0.25 && nose < 0.45, `cut at ${back.toFixed(2)}, nose at ${nose.toFixed(2)}`);
  }
});

test('a canine thrown on its back lies on it, its paws up in the air over its belly, and rights itself after', () => {
  const dog = buildCanineAtOnce({ breed: 'wolf', h: 0.7 }, null),
    a = { rig: dog.rig, pose: 'supine', seed: 0.3, x: 0, y: 0, z: 0, yaw: 0, group: dog.group, cur: null, speed: 0, fixY: null };
  const ground = () => 0,
    at = new Vector3(),
    height = bone => (bone.updateWorldMatrix(true, false), at.setFromMatrixPosition(bone.matrixWorld).y),
    paws = () => LEGS.map(k => height(dog.rig.bones[k + 3]));
  let t = 0;
  for (; t < 3; t += 1 / 30) caninePose(a, 1 / 30, t, null, ground);
  const root = height(dog.rig.bones[0]);
  assert.ok(root > 0.05 && root < 0.3, `the body low on the ground: ${root.toFixed(2)}`);
  for (const paw of paws()) assert.ok(paw > root + 0.05, `a paw up over the belly: ${paw.toFixed(2)} over ${root.toFixed(2)}`);
  assert.ok(dog.rig.bones.every(b => b.position.toArray().every(Number.isFinite)));
  a.pose = 'guard';
  for (const end = t + 3; t < end; t += 1 / 30) caninePose(a, 1 / 30, t, null, ground);
  for (const paw of paws()) assert.ok(paw < height(dog.rig.bones[0]) - 0.1, 'on its feet again');
});

test('one long dead is the living one with the flesh gone: its loins are fallen in, its sockets are empty, and it stands on the same feet', () => {
  const [gone, alive] = [{ withered: 1, fur: 0.8 }, { fur: 0.8 }].map(breed => canineBodies({ breed, c1: 0x777a73 }, 2, {})[1]),
    count = ({ aTag }, tag) => aTag.reduce((sum, v) => sum + (Math.abs(v - tag) < 0.02), 0),
    // how wide the body is behind the ribs, over the thigh, which keeps its bone
    loins = ({ position }) => {
      let most = 0;
      for (let i = 0; i < position.length; i += 3)
        if (Math.abs(position[i + 1] - 1.17) < 0.04 && Math.abs(position[i + 2] + 0.25) < 0.06) most = Math.max(most, position[i]);
      return most;
    },
    waste = loins(gone) / loins(alive);
  assert.ok(gone.position.every(Number.isFinite));
  assert.ok(waste < 0.9, `${waste}`);
  assert.equal(count(gone, EYE_TAG), 0);
  assert.ok(count(alive, EYE_TAG) > 50);
  const low = ({ position }) => Math.min(...Array.from({ length: position.length / 3 }, (_, i) => position[i * 3 + 1]));
  assert.ok(Math.abs(low(gone) - low(alive)) < 0.005);
});
