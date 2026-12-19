import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { GeometryBuilder } from '../index.js';
import { mulberry32 } from '../math/random.js';
import { NO_ANIMAL_OPTIONS, presetOf } from '../geometry/animal-options.js';
import { CANINE_BREEDS, CANINE_EARS, breedOf, resolveEar } from '../geometry/animal-canine-breeds.js';
import { canineBodies, canineRig } from '../geometry/animal-canine-body.js';
import { CAT_WITHERS, catBodies, catRig } from '../geometry/animal-cat-body.js';
import { CATTLE_BUILDS } from '../geometry/animal-cattle-body.js';
import { henHerd } from '../geometry/animal-hen.js';
import { HORSE_BUILDS, buildOf, horseGeometry, horseParts, riderHorseParts } from '../geometry/animal-horse-body.js';
import { gathered } from '../geometry/grid-gather.js';
import { createCentripetalProfile } from '../math/curve.js';
import { rigHorse } from '../rendering/animal-horse-figure.js';
import { buildCattle } from '../rendering/animal-cattle-figure.js';
import { buildCamel } from '../rendering/animal-camel-figure.js';
import { buildCanine } from '../rendering/animal-canine-figure.js';
import { createToadFigure } from '../rendering/toad-figure.js';
import { toadPose } from '../motion/toad-pose.js';
import { castBeast, horsePose } from '../motion/animal-bearing.js';
import { caninePose } from '../motion/animal-canine-bearing.js';
import { catPose } from '../motion/animal-cat-bearing.js';
import { castArrays, castCattle } from '../motion/animal-cattle-cast.js';
import { herdArrays } from '../motion/animal-herd-cast.js';
import { troopArrays } from '../motion/animal-troop-cast.js';
import { forgetStillHorses, readyStillHorses, stillHorse } from '../motion/animal-horse-still.js';
import { BONE, LEGS } from '../motion/quadruped.js';

const maxOf = array => array.reduce((m, v) => (v > m ? v : m), -Infinity);

// A skin's arrays are whole: finite positions, normals and tags; three of each per vertex; bones in the rig; weights that sum to one.
function assertSkin(parts, bones, label) {
  const count = parts.position.length / 3;
  assert.ok(count > 0 && Number.isInteger(count), `${label}: vertices`);
  assert.ok(parts.position.every(Number.isFinite), `${label}: finite positions`);
  assert.equal(parts.normal.length, count * 3, `${label}: normals`);
  assert.equal(parts.color.length, count * 3, `${label}: colours`);
  assert.equal(parts.aTag.length, count, `${label}: tags`);
  assert.ok(parts.aTag.every(Number.isFinite), `${label}: finite tags`);
  assert.equal(parts.skinIndex.length, count * 4, `${label}: bone indices`);
  assert.equal(parts.skinWeight.length, count * 4, `${label}: bone weights`);
  assert.ok(maxOf(parts.skinIndex) < bones, `${label}: bones in the rig`);
  for (let v = 0; v < count; v++) {
    const w = parts.skinWeight;
    // weights are stored as normalized bytes, so their sum is 255 give or take a rounding
    assert.ok(Math.abs(w[v * 4] + w[v * 4 + 1] + w[v * 4 + 2] + w[v * 4 + 3] - 255) <= 2, `${label}: weights sum to one`);
  }
}

function assertGeometry(geo, bones, label) {
  const position = geo.attributes.position;
  assert.ok(position.count > 0, `${label}: vertices`);
  assert.ok(position.array.every(Number.isFinite), `${label}: finite positions`);
  if (geo.index) assert.ok(maxOf(geo.index.array) < position.count, `${label}: indices in range`);
  if (geo.attributes.skinIndex) assert.ok(maxOf(geo.attributes.skinIndex.array) < bones, `${label}: bones in the rig`);
}

const pose = (figure, seconds, speed, step = horsePose) => {
  for (let t = 0; t < seconds; t += 1 / 30) step(figure, 1 / 30, 40 + t, speed);
};

test('every horse build makes a whole skin at each detail with nothing passed', () => {
  const rig = rigHorse(null, 0x6a4a32, 0x6a2a26, true, 'riding', true, [2, 0]);
  for (const build of Object.keys(HORSE_BUILDS))
    for (const q of [0, 1, 2])
      assertSkin(horseParts(0x6a4a32, 0x6a2a26, true, buildOf(build), q, true), rig.rig.bones.length, `${build} q${q}`);
  for (const skin of riderHorseParts({ horse: 0x5c3e2a, saddle: 0x3a2a1e })) assertSkin(skin, rig.rig.bones.length, 'a rider’s horse');
  assertGeometry(horseGeometry(0x6a4630), rig.rig.bones.length, 'a still horse');
});

test('a warhorse is barded in plates of its armour over croup, breast, crest and face, near and far', () => {
  const rig = rigHorse(null, 0x3a2a20, 0x2a2a2a, true, 'riding', true, [2, 0], null, undefined, 0x34363a);
  const tagged = (parts, tag) => parts.aTag.filter(t => Math.abs(t - tag) < 0.05).length;
  for (const q of [0, 1, 2]) {
    const bare = horseParts(0x3a2a20, 0x2a2a2a, true, buildOf('riding'), q, true),
      barded = horseParts(0x3a2a20, 0x2a2a2a, true, buildOf('riding'), q, true, undefined, 0x34363a);
    assertSkin(barded, rig.rig.bones.length, `barded q${q}`);
    assert.ok(barded.position.length > bare.position.length, `q${q}: the plates add to the skin`);
    assert.ok(tagged(barded, 1.6) > tagged(bare, 1.6) + 40, `q${q}: and are metal`);
  }
  const [near, far] = riderHorseParts({ horse: 0x3a2a20, saddle: 0x2a2a2a, barding: 0x34363a });
  const [plainNear] = riderHorseParts({ horse: 0x3a2a20, saddle: 0x2a2a2a });
  assert.ok(near.position.length > plainNear.position.length, 'a rider’s horse is barded when its look names a barding');
  assertSkin(far, rig.rig.bones.length, 'a barded rider’s horse, far');
});

test('a fox stands lower than a wolf, in a deeper coat, with a heavier brush and smaller ears', () => {
  const fox = breedOf({ breed: 'fox' }),
    wolf = breedOf({ breed: 'wolf' });
  assert.ok(fox.leg < wolf.leg && fox.bone < wolf.bone);
  assert.ok(fox.fur > wolf.fur && fox.tail[2] > wolf.tail[2]);
  assert.ok(resolveEar(fox.ear).height < resolveEar(wolf.ear).height);
});

test('a world adds its own builds and breeds, and an unknown name falls back', () => {
  const pony = { ...HORSE_BUILDS.riding, size: 0.7 },
    options = { horseBuilds: { pony }, canineBreeds: { dingo: { ...CANINE_BREEDS.jackal, saddle: 0.2 } }, canineFallback: 'dingo' };
  assert.equal(buildOf('pony', options), pony);
  assert.equal(buildOf('nothing'), HORSE_BUILDS.riding);
  assert.equal(breedOf({ breed: 'nothing' }, options).saddle, 0.2);
  assert.equal(breedOf({ breed: 'nothing' }).saddle, breedOf({ breed: 'cur' }).saddle);
  assert.equal(presetOf('x', { y: 2 }, { z: 3 }, 'y'), 2);
  assert.equal(presetOf('x', undefined, { z: 3 }, 'z'), 3);
  const small = horseParts(0x6a4a32, 0, false, buildOf('pony', options), 0, false, options),
    full = horseParts(0x6a4a32, 0, false, buildOf('riding', options), 0, false, options);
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
  const H = rigHorse(null, 0x6a4a32, 0x6a2a26, true, 'riding', true, [1, 0]);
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
    assert.equal(C.grazeBend.length, 3);
    pose(C, 1, 0);
  }
  for (const packed of [false, true]) {
    const camel = buildCamel([1, 0], packed);
    assertGeometry(camel.near, camel.rig.bones.length, packed ? 'pack camel' : 'camel');
    pose(camel, 1, 1.2);
  }
});

test('every canine breed makes two skins and a figure that walks over the ground it is given', () => {
  for (const breed of Object.keys(CANINE_BREEDS)) {
    const [far, near] = canineBodies({ breed });
    const { rig } = buildCanine({ breed }, null, NO_ANIMAL_OPTIONS, [far, near]);
    assertSkin(far, rig.bones.length, breed + ' far');
    assertSkin(near, rig.bones.length, breed + ' near');
  }
  const dog = buildCanine({ breed: 'wolf', h: 1, glow: 0xffb040 }, null);
  let eyes = 0;
  dog.group.traverse(o => (eyes += o.isMesh && !o.isSkinnedMesh ? 1 : 0));
  assert.equal(eyes, 2, 'glowing eyes');
  const a = { rig: dog.rig, pose: 'walk', seed: 0.3, x: 0, y: 0, z: 0, yaw: 0, group: dog.group, cur: null, speed: 1.2 };
  for (let t = 0; t < 2; t += 1 / 30) caninePose(a, 1 / 30, t, null, () => 0.5);
  assert.ok(dog.rig.bones.every(b => b.position.toArray().every(Number.isFinite)));
});

test('a canine can keep one eye socket closed, including when its other eye glows', () => {
  const [wholeFar, wholeNear] = canineBodies({ breed: 'wolf' }),
    [, blindNear] = canineBodies({ breed: 'wolf', blind: 1 });
  assertSkin(wholeFar, 30, 'the unchanged far skin');
  assert.ok(blindNear.position.length < wholeNear.position.length, 'the lost eye is not drawn');
  assert.ok(blindNear.position.every(Number.isFinite));
  const dog = buildCanine({ breed: 'wolf', glow: 0xffb040, blind: 1 }, null);
  let eyes = 0;
  dog.group.traverse(o => (eyes += o.isMesh && !o.isSkinnedMesh ? 1 : 0));
  assert.equal(eyes, 1, 'only the sighted eye glows');
});

test('a toad stands on folded limbs and hops with an eased body arc', () => {
  const figure = createToadFigure({ h: 0.18 }, null),
    mesh = figure.group.children[0];
  assertGeometry(mesh.geometry, 1, 'a toad');
  const actor = { ...figure, x: 0, z: 0, speed: 0, seed: 0.2 },
    out = {};
  toadPose(actor, out, 1 / 30, 0);
  assert.ok(Math.abs(out.bob) < 0.01);
  actor.x = 0.08;
  actor.speed = 0.8;
  toadPose(actor, out, 1 / 30, 1 / 30);
  assert.ok(out.bob > 0 && out.bob <= 0.045);
});

test('herds, farm beasts and a column are cast as arrays with nothing passed', () => {
  const random = Math.random;
  Math.random = mulberry32(5);
  try {
    const levels = [
      { skin: 0, cell: 0, from: 0 },
      { skin: 1, cell: 0.1, from: 40 },
    ];
    for (const build of ['hen', 'camel', 'pack camel', 'riding', 'sheep']) {
      const herd = herdArrays({
        build,
        coat: build === 'riding' ? 0x6a4630 : null,
        speed: 1,
        moments: 4,
        rests: build === 'hen' ? ['peck', 'settle'] : null,
        look: null,
        size: 1,
        levels,
      });
      assert.equal(herd.levels.length, 2, build);
    }
    // a cur and a cat as a street's crowd asks for them: three levels, the nearest drawing four of a herd at once, and their rests
    for (const breed of ['cur', 'cat']) {
      const cat = breed === 'cat';
      const herd = herdArrays({
        build: breed,
        coat: breed,
        speed: cat ? 0.5 : 1.3,
        moments: 8,
        rests: cat ? ['sit', 'lie'] : ['sniff', 'sit', 'lie'],
        look: { kind: 'hound', breed, h: 1, c1: 0xc8b090, c2: 0x8a7050 },
        size: cat ? 0.3 : 0.355,
        levels: [
          { skin: 0, cell: 0, from: 0, most: 4 },
          { skin: 1, cell: 0, from: 8 },
          { skin: 1, cell: 0.14, from: 28 },
        ],
      });
      assert.equal(herd.levels.length, 3, breed);
      assert.equal(herd.levels[0].most, 4, `${breed}: the nearest level draws four of a herd at once`);
      assert.ok(
        herd.levels.every(level => level.rests.length === (cat ? 2 : 3) && level.walk.frames.length === 8),
        `${breed}: its rests and eight moments of its walk`,
      );
    }
    const farm = castArrays({ build: 'cow', casts: [[false, false]] });
    assert.ok(farm.length > 0);
    const low = geometry => geometry.attributes.position.array.filter((_, i) => i % 3 === 1).reduce((m, v) => (v < m ? v : m), Infinity),
      high = geometry => maxOf(geometry.attributes.position.array.filter((_, i) => i % 3 === 1));
    for (const [grazing, far] of [
      [false, false],
      [false, true],
      [true, false],
      [true, true],
    ]) {
      const cast = castArrays({ build: 'ox', casts: [[grazing, far]] })[0];
      assert.ok(
        Object.values(cast).every(array => array.length > 0 && array.every(Number.isFinite)),
        `an ox cast ${grazing ? 'grazing' : 'standing'}, ${far ? 'far' : 'near'}`,
      );
    }
    assert.ok(high(castCattle(true, false, 'ox')) < high(castCattle(false, false, 'ox')), 'a grazing beast`s head is lower');
    assert.ok(low(castCattle(false, false, 'ox', true)) > 0.1, 'a dead beast`s legs go out level over the ground');
    for (const q of [0, 1]) {
      const column = troopArrays({
          beast: 'horse',
          q,
          paces: [
            [1.6, 8],
            [3.6, 8],
            [7, 8],
          ],
        }),
        oxen = troopArrays({ beast: 'ox', q, paces: [[1.1, 8]] });
      assert.equal(column.paces.length, 3, `a column of horses at detail ${q} walks, trots and gallops`);
      assert.equal(oxen.paces.length, 1, `a column of oxen at detail ${q} walks`);
      assert.ok(
        [...column.paces, ...oxen.paces].every(pace => pace.frames.length === 8 && pace.stride > 0),
        'eight moments of each pace, and how far one stride carries',
      );
      assert.ok(column.stand.position.length > 0 && column.fallen.position.length > 0, 'a horse stands and lies fallen');
      assert.equal(oxen.fallen, null, 'an ox is never cast fallen');
    }
  } finally {
    Math.random = random;
  }
});

test('still horses are cast into a builder, standing and fallen', () => {
  forgetStillHorses();
  const b = new GeometryBuilder(),
    R = mulberry32(3);
  stillHorse(b, 0, 0, 0, 0, [0.3, 0.2, 0.12], R);
  stillHorse(b, 3, 0, 0, 1, [0.4, 0.4, 0.41], R, false, true);
  const part = b.parts(true);
  assert.ok(part.position.length > 0 && part.position.every(Number.isFinite));
});

test('a still horse stands where its builders frame puts it, as the other casters do, and the frame is left as it was', () => {
  forgetStillHorses();
  const frame = new Matrix4().makeTranslation(40, 3, -25).multiply(new Matrix4().makeRotationY(0.7)),
    framed = new GeometryBuilder(),
    plain = new GeometryBuilder(),
    spot = new Vector3(1.5, 0.2, 2).applyMatrix4(frame);
  framed.M = frame;
  stillHorse(framed, 1.5, 0.2, 2, 0.5, [0.3, 0.2, 0.12], mulberry32(5), true);
  stillHorse(plain, spot.x, spot.y, spot.z, 0.5 + 0.7, [0.3, 0.2, 0.12], mulberry32(5), true);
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

test('the dedicated cat kit builds feline proportions, paired hind legs, and clean stand/walk/sit/lie poses', () => {
  const look = { breed: 'cat', h: 0.2, c1: 0xb8a68a, c2: 0x5a4636 },
    { rig: rawRig } = catRig(look),
    [far, near] = catBodies(look, 2);
  assert.equal(rawRig.isCat, true, 'dedicated cat rig flag');
  assert.equal(rawRig.o.hind.paired, true, 'cat hind legs use paired stifle/hock IK');
  assertSkin(far, rawRig.bones.length, 'cat far');
  assertSkin(near, rawRig.bones.length, 'cat near');
  assert.ok(near.position.length / 3 < 26800, 'cat near skin stays within vertex budget');
  // real proportions, measured on the built skin in withers heights: the brisket at about half the shoulder, the nose 1.7 to 1.9
  // from the rump with the head a fifth of that, and the stifle forward under the belly with the hock well up and back
  const K = CAT_WITHERS,
    J = rawRig.joints,
    // the least and the greatest of a coordinate among the vertices that follow a bone
    spanOf = (bone, axis) => {
      let lo = Infinity,
        hi = -Infinity;
      for (let v = 0; v < near.skinIndex.length / 4; v++)
        if (near.skinIndex[v * 4] === bone) {
          lo = Math.min(lo, near.position[v * 3 + axis]);
          hi = Math.max(hi, near.position[v * 3 + axis]);
        }
      return [lo / K, hi / K];
    },
    brisket = spanOf(BONE.chest, 1)[0],
    rump = spanOf(BONE.hips, 2)[0],
    nose = spanOf(BONE.lip, 2)[1],
    [stifle, hock] = [LEGS[2] + 1, LEGS[2] + 2].map(b => J[b]);
  assert.ok(brisket > 0.44 && brisket < 0.52, `the belly at half the shoulder (${brisket.toFixed(3)})`);
  assert.ok(nose - rump > 1.7 && nose - rump < 1.9, `nose to rump ${(nose - rump).toFixed(3)}`);
  assert.ok(Math.abs((rawRig.breed.head * 0.35) / (nose - rump) - 0.2) < 0.03, 'the head a fifth of the nose-to-rump length');
  assert.ok(stifle[2] > hock[2] + 0.15 * K && stifle[1] < 0.6 * K, 'the stifle forward, under the belly');
  assert.ok(hock[1] > 0.25 * K && hock[1] < 0.35 * K, `the hock well up (${(hock[1] / K).toFixed(3)})`);
  // Dispatched transparently through buildCanine and caninePose
  const cat = buildCanine(look, null);
  assert.equal(cat.rig.isCat, true, 'buildCanine dispatches cat breed');
  const actor = { rig: cat.rig, pose: 'stand', seed: 0.2, x: 0, y: 0, z: 0, yaw: 0, group: cat.group, cur: null, speed: 0 };
  for (const [mode, speed] of [
    ['stand', 0],
    ['walk', 0.9],
    ['sit', 0],
    ['lie', 0],
  ]) {
    actor.pose = mode;
    actor.speed = speed;
    for (let t = 0; t < 0.8; t += 1 / 30) caninePose(actor, 1 / 30, 10 + t, null, () => 0);
    assert.ok(
      cat.rig.bones.every(b => b.position.toArray().every(Number.isFinite) && b.quaternion.toArray().every(Number.isFinite)),
      `cat pose ${mode} finite`,
    );
  }
  // Direct catPose export works identically
  catPose(actor, 1 / 30, 20, null, () => 0);
  assert.ok(
    cat.rig.bones.every(b => b.quaternion.toArray().every(Number.isFinite)),
    'direct catPose finite',
  );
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
  for (const packed of [false, true]) {
    const cam = buildCamel([2, 0], packed);
    assert.equal(cam.rig.o.hind.paired, true, `camel(${packed}): paired hind legs`);
    const lo = minY(cam.near);
    assert.ok(lo > -0.04 && lo < 0.04, `camel(${packed}): grounded at y=${lo.toFixed(3)}`);
  }
});

test('hen poses build continuous grounded geometry within budget for every coat', () => {
  for (const coat of ['brown', 'white', 'black', 'grey']) {
    const herd = henHerd({ coat, moments: 4, rests: ['peck', 'settle'] });
    const g = herd.skins[0];
    assertGeometry(g, Infinity, `hen ${coat}`);
    assert.ok(g.attributes.position.count <= 6560, `hen ${coat} stays within +10% vertex budget`);
    const pos = g.attributes.position.array;
    let lo = Infinity,
      hi = -Infinity;
    for (let i = 1; i < pos.length; i += 3) {
      if (pos[i] < lo) lo = pos[i];
      if (pos[i] > hi) hi = pos[i];
    }
    assert.ok(lo >= -0.01 && lo <= 0.02, `hen ${coat} feet on ground (minY=${lo.toFixed(4)})`);
    assert.ok(hi > 0.34 && hi < 0.45, `hen ${coat} standing height realistic (maxY=${hi.toFixed(3)})`);
  }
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
      if (near.skinIndex[v * 4] !== bone) continue;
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

  const canids = ['wolf', 'jackal', 'cur', 'cattle', 'ratter', 'lapdog'];
  for (const breed of canids) {
    assert.ok(CANINE_EARS[breed], `CANINE_EARS defines ${breed}`);
    const [, near] = canineBodies({ breed }, 2);
    const L = earStats(near, BONE.earL);
    const R = earStats(near, BONE.earR);
    assert.equal(L.count, R.count, `${breed}: left and right ear have identical vertex count`);
    assert.ok(L.count >= 200 && L.count <= 360, `${breed}: near ear stays within cat-order triangle budget (${L.count} verts)`);
    assert.ok(Math.abs(L.minX + R.maxX) < 1e-4 && Math.abs(L.maxX + R.minX) < 1e-4, `${breed}: X mirror symmetry`);
    assert.ok(Math.abs(L.minY - R.minY) < 1e-4 && Math.abs(L.maxY - R.maxY) < 1e-4, `${breed}: Y mirror symmetry`);
    assert.ok(Math.abs(L.minZ - R.minZ) < 1e-4 && Math.abs(L.maxZ - R.maxZ) < 1e-4, `${breed}: Z mirror symmetry`);
  }

  // Legacy tuple shorthand (`['half', 1]`) resolves to cupped shells while `'round'` stays null for rat/bear.
  assert.ok(resolveEar(['half', 1])?.cup > 0, 'legacy half ear resolves to cupped shell');
  assert.equal(resolveEar(['round', 1.25]), null, 'round ear stays untouched for non-canids');

  // Wolf and jackal roots sit higher on the skull than street, cattle, and lapdog ears; jackal ears stand taller than wolf ears.
  const rootLift = breed => {
    const { rig } = canineRig({ breed });
    return (rig.joints[BONE.earR][1] - rig.joints[BONE.head][1]) / rig.breed.head;
  };
  assert.ok(rootLift('wolf') > rootLift('cur'), 'wolf ear root sits higher than street dog');
  assert.ok(rootLift('wolf') > rootLift('cattle'), 'wolf ear root sits higher than cattle dog');
  assert.ok(rootLift('jackal') > rootLift('lapdog'), 'jackal ear root sits higher than lapdog');

  const [, wolfNear] = canineBodies({ breed: 'wolf' }, 2);
  const [, jackalNear] = canineBodies({ breed: 'jackal' }, 2);
  const wolfSpan = earStats(wolfNear, BONE.earR);
  const jackalSpan = earStats(jackalNear, BONE.earR);
  assert.ok(jackalSpan.maxY - jackalSpan.minY > wolfSpan.maxY - wolfSpan.minY, 'jackal ears stand taller than wolf ears');
});

test('the shared skin cast agrees with Three.js for a moving, translated rig', () => {
  const H = rigHorse(null, 0x6a4a32, 0x6a2a26, true, 'riding', true, [1, 0]);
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

test('readyStillHorses pre-builds base rigs from worker skin arrays identically to synchronous stillHorse', async () => {
  const optsA = { builds: {} };
  const optsB = { builds: {} };
  forgetStillHorses(optsA);
  forgetStillHorses(optsB);
  const a = { cloth: new GeometryBuilder(), glass: new GeometryBuilder() };
  stillHorse(a, 1, 0, -2, 0.5, [0.3, 0.2, 0.12], mulberry32(71), true, false, optsA);
  let built = 0;
  let breaths = 0;
  await readyStillHorses({
    options: optsB,
    buildSkin: async marked => {
      built++;
      return horseParts(null, 0, false, buildOf('riding', optsB), 1, marked, optsB);
    },
    breathe: async () => {
      breaths++;
    },
  });
  assert.equal(built, 3);
  assert.equal(breaths, 3);
  const b = { cloth: new GeometryBuilder(), glass: new GeometryBuilder() };
  stillHorse(b, 1, 0, -2, 0.5, [0.3, 0.2, 0.12], mulberry32(71), true, false, optsB);
  assert.deepEqual(b.cloth.positions, a.cloth.positions);
  assert.deepEqual(b.cloth.colours, a.cloth.colours);
  assert.deepEqual(b.glass.positions, a.glass.positions);
  forgetStillHorses(optsA);
  forgetStillHorses(optsB);
});

test('a shortened foreleg keeps the shoulder and removes the lower bones at both details', () => {
  for (const side of [-1, 1]) {
    for (const parts of canineBodies({ breed: 'cur', missingForeleg: side })) {
      const bones = new Set(parts.skinIndex.filter((_, i) => parts.skinWeight[i] > 0));
      const missing = side < 0 ? 0 : 1;
      assert.ok(bones.has(LEGS[missing]));
      assert.ok(!bones.has(LEGS[missing] + 3));
      assert.ok(bones.has(LEGS[1 - missing] + 3));
    }
  }
});

test('a separate rigid canine head needs no limb geometry or skin weights', async () => {
  const { GB } = await import('../geometry/builder.js');
  const { appendCanineHead } = await import('../geometry/animal-canine-body.js');
  for (const detail of [0, 2]) {
    const body = new GB();
    body.tg = [];
    appendCanineHead(body, { breed: 'wolf' }, undefined, detail);
    const parts = body.parts(true);
    assert.ok(parts.position.length > 800);
    assert.ok(parts.position.every(Number.isFinite));
    assert.equal(parts.skinWeight, undefined);
  }
});

test('a canine thrown on its back lies on it, its paws up in the air over its belly, and rights itself after', () => {
  const dog = buildCanine({ breed: 'wolf', h: 0.7 }, null),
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
