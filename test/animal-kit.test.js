import * as THREE from 'three';
import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { GeometryBuilder } from '../index.js';
import { mulberry32 } from '../math/numbers/random.js';
import { breedOf } from '../geometry/animals/animal-canine-breeds.js';
import { canineBodies } from '../geometry/animals/canine-body.js';
import { CATTLE_BUILDS } from '../geometry/animals/cattle-breeds.js';
import { horseGeometry, horseParts, riderHorseWork } from '../geometry/animals/animal-horse-body.js';
import { HORSE_BUILDS, horseBuild } from '../geometry/animals/horse-breeds.js';
import { gathered } from '../geometry/land/grid-gather.js';
import { createCentripetalProfile } from '../math/plane/curve.js';
import { rigHorseAtOnce } from '../rendering/animals/animal-horse-figure.js';
import { buildCattle } from '../rendering/animals/animal-cattle-figure.js';
import { createToadFigure } from '../rendering/animals/toad-figure.js';
import { toadPose } from '../motion/animals/toad-pose.js';
import { castBeast } from '../motion/animals/animal-bearing.js';
import { createHouseKitMaterials, createHouseKitMeshes } from '../rendering/towns/house-kit-meshes.js';
import { createKitFrame } from '../geometry/towns/house-kit-frame.js';
import { fitKitFarForm } from '../geometry/builder/far-forms.js';
import { isCoat } from '../geometry/animals/coat-tags.js';
import { stillHorses, stillHorsesWork } from '../rendering/animals/animal-horse-still.js';
import { LEGS } from '../motion/animals/quadruped-rig.js';
import { atOnce } from '../runtime/frames/in-steps.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';
import { maxOf, assertSkin, assertGeometry, pose } from './skin-checks.js';

const riderHorseParts = (...of) => atOnce(riderHorseWork(...of));

test('every horse build makes a whole skin at each detail with nothing passed', () => {
  const rig = rigHorseAtOnce(null, { hex: 0x6a4a32, cloth: 0x6a2a26, tack: true, build: 'horse', marked: true, detail: [2, 0] });
  for (const build of Object.keys(HORSE_BUILDS))
    for (const q of [0, 1, 2])
      assertSkin(
        horseParts(0x6a4a32, { cloth: 0x6a2a26, tack: true, build: horseBuild(build), detail: q, marked: true }),
        rig.rig.bones.length,
        `${build} q${q}`,
      );
  for (const skin of riderHorseParts({ horse: 0x5c3e2a, saddle: 0x3a2a1e })) assertSkin(skin, rig.rig.bones.length, 'a rider’s horse');
  assertGeometry(horseGeometry(0x6a4630), rig.rig.bones.length, 'a still horse');
});

test('a warhorse is barded in plates of its armour over croup, breast, crest and face, near and far', () => {
  const rig = rigHorseAtOnce(null, {
    hex: 0x3a2a20,
    cloth: 0x2a2a2a,
    tack: true,
    build: 'horse',
    marked: true,
    detail: [2, 0],
    barding: 0x34363a,
  });
  const tagged = (parts, tag) => parts.aTag.filter(t => Math.abs(t - tag) < 0.05).length;
  for (const q of [0, 1, 2]) {
    const bare = horseParts(0x3a2a20, { cloth: 0x2a2a2a, tack: true, build: horseBuild('horse'), detail: q, marked: true }),
      barded = horseParts(0x3a2a20, {
        cloth: 0x2a2a2a,
        tack: true,
        build: horseBuild('horse'),
        detail: q,
        marked: true,
        barding: 0x34363a,
      });
    assertSkin(barded, rig.rig.bones.length, `barded q${q}`);
    assert.ok(tagged(barded, 1.6) > tagged(bare, 1.6) + 400, `q${q}: the plates add their metal`); // the mane is gathered under them
  }
  const [near, far] = riderHorseParts({ horse: 0x3a2a20, saddle: 0x2a2a2a, barding: 0x34363a });
  const [plainNear] = riderHorseParts({ horse: 0x3a2a20, saddle: 0x2a2a2a });
  assert.ok(tagged(near, 1.6) > tagged(plainNear, 1.6) + 400, 'a rider’s horse is barded when its look names a barding');
  assertSkin(far, rig.rig.bones.length, 'a barded rider’s horse, far');
});

test('a world adds its own builds and breeds, and an unknown name falls back', () => {
  const kinds = createKindList(),
    options = { kinds, canineFallback: 'dingo' };
  defineKind('creature', 'pony', { title: 'pony', breed: { like: 'horse', size: 0.7 } }, { list: kinds });
  defineKind('creature', 'dingo', { title: 'dingo', breed: { like: 'jackal', saddle: 0.2 } }, { list: kinds });
  assert.equal(horseBuild('pony', options).size, 0.7);
  assert.equal(horseBuild('nothing'), HORSE_BUILDS.horse);
  assert.equal(breedOf({ breed: 'nothing' }, options).saddle, 0.2);
  assert.equal(breedOf({ breed: 'nothing' }).saddle, breedOf({ breed: 'streetDog' }).saddle);
  const small = horseParts(0x6a4a32, { cloth: 0, tack: false, build: horseBuild('pony', options), detail: 0, marked: false, kit: options }),
    full = horseParts(0x6a4a32, { cloth: 0, tack: false, build: horseBuild('horse', options), detail: 0, marked: false, kit: options });
  const top = p => maxOf(p.position.filter((_, i) => i % 3 === 1));
  assert.ok(top(small) < top(full) * 0.8, 'a pony stands lower than a riding horse');
  const ponyMounts = riderHorseParts({ horse: 0x5c3e2a, saddle: 0x3a2a1e, steed: 'pony' }, options),
    mounts = riderHorseParts({ horse: 0x5c3e2a, saddle: 0x3a2a1e });
  assert.ok(
    ponyMounts.every((skin, i) => top(skin) < top(mounts[i]) * 0.8),
    'and a rider`s horse takes the build its look names',
  );
});

test('a rigged horse walks and gallops on its four legs and is cast still', () => {
  const H = rigHorseAtOnce(null, { hex: 0x6a4a32, cloth: 0x6a2a26, tack: true, build: 'horse', marked: true, detail: [1, 0] });
  assert.equal(H.mesh.skeleton.bones.length, H.rig.bones.length);
  for (const speed of [1.6, 8]) {
    pose(H, 2, speed);
    assert.ok(
      H.rig.bones.every(b => b.quaternion.toArray().every(Number.isFinite)),
      `posed at ${speed} m/s`,
    );
  }
  const still = castBeast(H, H.near);
  assertGeometry(still, Infinity, 'a cast horse');
});

test('cattle, sheep and camels stand on their bones with nothing passed', () => {
  for (const build of Object.keys(CATTLE_BUILDS)) {
    const C = buildCattle(build, [1, 0]);
    assertGeometry(C.near, C.rig.bones.length, build);
    assertGeometry(C.far, C.rig.bones.length, build + ' far');
    assert.equal(C.grazeBend.length, 4);
    pose(C, 1, 0);
    pose(C, 1, 1.2);
  }
});

test('a toad stands on folded limbs and hops with an eased body arc', () => {
  const figure = createToadFigure({ h: 0.18 }, null);
  for (const mesh of [figure.hi, figure.lo]) assertGeometry(mesh.geometry, mesh.skeleton.bones.length, 'a toad');
  const actor = { ...figure, x: 0, z: 0, speed: 0, seed: 0.2 },
    out = {};
  const { body } = figure.rig.bones,
    rest = body.position.y,
    heights = [];
  toadPose(actor, out, 1 / 30, 0);
  assert.ok(Math.abs(body.position.y - rest) * figure.rig.length < 0.01, 'it sits');
  for (let i = 1; i <= 90; i++) {
    actor.speed = 0.8;
    actor.x += 0.8 / 30;
    toadPose(actor, out, 1 / 30, i / 30);
    heights.push((body.position.y - rest) * figure.rig.length);
  }
  const top = Math.max(...heights);
  assert.ok(top > 0.03 && top < 0.35, `${top} m up`);
  assert.ok(heights.filter(h => h < top * 0.05).length > 8, 'it comes back to the ground between hops');
  assert.ok(
    heights.every((h, i) => !i || Math.abs(h - heights[i - 1]) < top * 0.7),
    'and goes up and down in an arc',
  );
});

test('still horses are cast into a builder, standing and fallen', () => {
  const b = new GeometryBuilder(),
    R = mulberry32(3);
  const horses = atOnce(stillHorsesWork());
  horses.standing(b, 0, 0, 0, 0, [0.3, 0.2, 0.12], R);
  horses.fallen(b, 3, 0, 0, 1, [0.4, 0.4, 0.41], R);
  const part = b.parts(true);
  assert.ok(part.position.length > 0 && part.position.every(Number.isFinite));
});

test('a still horse in a kit goes into its hides with its tags, its eyes into the glass, and stands as a mesh of the figures’ material', () => {
  const { kitNew } = createKitFrame(),
    kit = kitNew(),
    materials = createHouseKitMaterials(),
    parent = new THREE.Group();
  materials.hide = new THREE.MeshStandardMaterial();
  atOnce(stillHorsesWork()).standing(kit, 0, 0, 0, 0, [0.3, 0.2, 0.12], mulberry32(3));
  assert.equal(kit.cloth.count, 0, 'no hide is woven');
  assert.ok(kit.hide.count > 9000 && kit.glass.count > 0);
  assert.ok(
    kit.hide.tg.every(tag => !isCoat(tag)),
    'smooth from every side, whichever way it faces',
  );
  const tall = fitKitFarForm(kit);
  assert.ok(tall.max[1] > 1.6, 'its far form is as tall as it is');
  const meshes = createHouseKitMeshes({ materials }).kitStatic(kit, parent),
    hide = meshes.find(mesh => mesh.material === materials.hide);
  assert.ok(hide?.geometry.attributes.aTag && hide.castShadow);
});

test('a still horse stands where its builders frame puts it, as the other casters do, and the frame is left as it was', () => {
  const frame = new Matrix4().makeTranslation(40, 3, -25).multiply(new Matrix4().makeRotationY(0.7)),
    framed = new GeometryBuilder(),
    plain = new GeometryBuilder(),
    spot = new Vector3(1.5, 0.2, 2).applyMatrix4(frame);
  framed.M = frame;
  const horses = atOnce(stillHorsesWork());
  horses.standing(framed, 1.5, 0.2, 2, 0.5, [0.3, 0.2, 0.12], mulberry32(5), true);
  horses.standing(plain, spot.x, spot.y, spot.z, 0.5 + 0.7, [0.3, 0.2, 0.12], mulberry32(5), true);
  assert.equal(framed.M, frame, 'the frame is put back');
  const a = framed.parts(true).position,
    b = plain.parts(true).position;
  assert.equal(a.length, b.length);
  for (let i = 0; i < a.length; i++) assert.ok(Math.abs(a[i] - b[i]) < 1e-3, `vertex ${i}: ${a[i]} against ${b[i]}`);
  const near = Math.hypot(a[0] - 40, a[2] + 25);
  assert.ok(near < 20, `the horse is by its frame, not at the origin: ${near} m`);
});

test('a skin gathered on a grid keeps fewer points, and the spline passes through its middle values', () => {
  const geo = horseGeometry(0x6a4630);
  const fewer = gathered(geo, 0.1);
  assert.ok(fewer.attributes.position.count < geo.attributes.position.count);
  const sample = createCentripetalProfile([
    [0, 0, 0.2],
    [1, 0, 1],
    [1, 0, 2],
    [8, 1, 3],
  ]);
  assert.equal(sample(1, 2, 0), 1);
  assert.equal(sample(1, 2, 1), 2);
  assert.ok(Number.isFinite(sample(1, 1, 0.5)));
  assert.notEqual(sample(2, 2, 0.5), 2.5);
});

test('camels, cattle and sheep use paired hind-leg IK and stay grounded on y = 0', () => {
  const minY = geo => {
    const pos = geo.attributes.position.array;
    let lo = Infinity;
    for (let i = 1; i < pos.length; i += 3) if (pos[i] < lo) lo = pos[i];
    return lo;
  };
  for (const build of Object.keys(CATTLE_BUILDS)) {
    const c = buildCattle(build, [2, 0]);
    assert.equal(c.rig.o.hind.paired, true, `${build}: paired hind legs`);
    const lo = minY(c.near);
    assert.ok(lo > -0.04 && lo < 0.04, `${build}: grounded at y=${lo.toFixed(3)}`);
  }
});

test('the shared skin cast agrees with Three.js for a moving, translated rig', () => {
  const H = rigHorseAtOnce(null, { hex: 0x6a4a32, cloth: 0x6a2a26, tack: true, build: 'horse', marked: true, detail: [1, 0] });
  H.mesh.position.set(13, 2, -21);
  H.mesh.rotation.y = 0.38;
  pose(H, 1, 2.9);
  const skin = H.near;
  const cast = castBeast(H, skin);
  const point = new Vector3();
  const tip = new Vector3();
  const { position, normal } = skin.attributes;
  for (let i = 0; i < position.count; i += 71) {
    point.fromBufferAttribute(position, i);
    tip.fromBufferAttribute(normal, i).multiplyScalar(0.01).add(point);
    H.mesh.applyBoneTransform(i, point);
    H.mesh.applyBoneTransform(i, tip);
    tip.sub(point).normalize();
    const out = cast.attributes;
    assert.ok(Math.abs(point.x - out.position.getX(i)) < 2e-6);
    assert.ok(Math.abs(point.y - out.position.getY(i)) < 2e-6);
    assert.ok(Math.abs(point.z - out.position.getZ(i)) < 2e-6);
    assert.ok(Math.abs(tip.x - out.normal.getX(i)) <= 1 / 127);
    assert.ok(Math.abs(tip.y - out.normal.getY(i)) <= 1 / 127);
    assert.ok(Math.abs(tip.z - out.normal.getZ(i)) <= 1 / 127);
  }
});

test('still horses whose skins come from a pool are cast as those made here and now', async () => {
  const here = {},
    pooled = {},
    into = () => ({ cloth: new GeometryBuilder(), glass: new GeometryBuilder() });
  let asked = 0,
    breaths = 0;
  const cast = horses => {
    const kit = into();
    horses.standing(kit, 1, 0, -2, 0.5, [0.3, 0.2, 0.12], mulberry32(71), true);
    horses.fallen(kit, 4, 0, -2, 0.5, [0.3, 0.2, 0.12], mulberry32(72));
    return kit;
  };
  const order = () =>
    stillHorses({
      options: pooled,
      skin: async () => {
        asked++;
        return horseParts('shared', { cloth: 0, tack: false, build: horseBuild('horse', pooled), detail: 2, marked: false, kit: pooled });
      },
      breathe: async () => {
        breaths++;
      },
    });
  const [first, second] = await Promise.all([order(), order()]);
  assert.equal(first, second, 'made once, however many ask');
  assert.equal(asked, 1);
  assert.equal(breaths, 2, 'one before the model is put on its bones, and one before the first horse is cast');
  const a = cast(atOnce(stillHorsesWork(here))),
    b = cast(first);
  assert.deepEqual(b.cloth.positions, a.cloth.positions);
  assert.deepEqual(b.cloth.colours, a.cloth.colours);
  assert.deepEqual(b.glass.positions, a.glass.positions);
  const lost = {};
  await assert.rejects(stillHorses({ options: lost, skin: async () => Promise.reject(new Error('gone')) }), /gone/);
  assert.ok((await stillHorses({ options: lost })).standing, 'the next to ask after a failure has them made');
});

test('a shortened foreleg keeps the shoulder and removes the lower bones at both details', () => {
  for (const side of [-1, 1]) {
    for (const parts of canineBodies({ breed: 'streetDog', missingForeleg: side })) {
      const bones = new Set(parts.skinIndex.filter((_, i) => parts.skinWeight[i] > 0));
      const missing = side < 0 ? 0 : 1;
      assert.ok(bones.has(LEGS[missing]));
      assert.ok(!bones.has(LEGS[missing] + 3));
      assert.ok(bones.has(LEGS[1 - missing] + 3));
    }
  }
});

test('horses in a line each have a coat of their own, whatever colour they are given', async () => {
  const horses = await stillHorses({ lod: 0 }),
    coats = Array.from({ length: 6 }, (_, k) => {
      const kit = new GeometryBuilder();
      horses.standing(kit, 0, 0, 0, 0, [0.12, 0.07, 0.04], mulberry32(900 + k));
      const { array } = kit.build().attributes.color,
        light = [];
      for (let i = 0; i < array.length; i += 3) light.push(array[i] + array[i + 1] + array[i + 2]);
      return light;
    });
  for (let k = 1; k < coats.length; k++) {
    assert.equal(coats[k].length, coats[0].length);
    const apart = coats[k].filter((v, i) => Math.abs(v - coats[k - 1][i]) > 0.05 * Math.max(v, coats[k - 1][i])).length;
    assert.ok(apart > 0.3 * coats[k].length, `horse ${k} is painted as the one beside it: ${apart} of ${coats[k].length} corners differ`);
  }
});
