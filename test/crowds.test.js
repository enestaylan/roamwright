import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { mulberry32 } from '../math/random.js';
import { createFigureBuilder } from '../geometry/figure-body.js';
import { geometryOf } from '../geometry/builder.js';
import { crowdAccessoryParts, carriesFirewood, FIREWOOD } from '../geometry/crowd-dress.js';
import { farCrowdArrays, farCrowdFigure } from '../geometry/crowd-far.js';
import { buildCrowdLook, createCrowdLookBuilder } from '../geometry/crowd-look.js';
import { CROWD_BONES, CROWD_CHEST, CROWD_DYE, CROWD_PANTS, crowdArrays } from '../geometry/crowd-weld.js';
import { createCrowdAlarms } from '../motion/crowd-alarms.js';
import { createStreetBeasts, STREET_BEAST_KINDS, waysOf } from '../motion/crowd-beasts.js';
import { CAMP_REACH, createCampGrid, planCampWalkers, shareCamp, sharedFields } from '../motion/crowd-camp.js';
import { CrowdFigure } from '../motion/crowd-figure.js';
import { grazeRound, headAtHalt, peckAt } from '../motion/crowd-herd.js';
import { BEARER_POLE, crowdHold, gripPosed, holdAt, holdPose } from '../motion/crowd-hold.js';
import { createCrowdPoser, crowdMotion, crowdPose, windlass } from '../motion/crowd-pose.js';
import { planCrewAtStations, planTownsfolk } from '../motion/crowd-town.js';
import { driveToWater, trekToWater, waterNear } from '../motion/crowd-water.js';
import { createSpaces } from '../motion/spaces.js';
import {
  createCrowdBatches,
  createLookPicker,
  CROWD_POSE_ROWS,
  DEFAULT_CROWD_LOOKS,
  DEFAULT_UNIFORMS,
  foldOf,
} from '../rendering/crowd-batches.js';
import { createHerdRenderer, createHerdSkins } from '../rendering/crowd-herd.js';
import { CROWD_POSE_WIDTH, crowdGeometry, crowdRig } from '../rendering/crowd-rig.js';
import { planCrowdRows, planCrowdRowsAppend, rowsAtOnce } from '../rendering/crowd-rows.js';
import { castCrowdShadow, createCrowdBatch, growCrowdBatch, growCrowdCapacity } from '../rendering/crowd-skinning.js';
import { createCrowdUpdater, registerCrowd } from '../rendering/crowd-update.js';
import { createCrowdVisibility } from '../rendering/crowd-visibility.js';
import { createFigureAssembler } from '../rendering/figure-skeleton.js';
import { createTextureBandUploader } from '../rendering/textures.js';

const { buildBody, kit } = createFigureBuilder();
const { assembleFigure } = createFigureAssembler({
  material: () => new THREE.MeshStandardMaterial({ vertexColors: true }),
  holds: kit.holds,
});
const buildFig = (look, seed, _near, bodies) => {
  const far = bodies?.[0] || buildBody(look, seed, 1);
  return assembleFigure(look, 'human', { ...far, geo: geometryOf(far.parts) }, null);
};

test('crowd dress, welding, look builder, and far impostors produce valid indexed crowd geometry', () => {
  assert.equal(CROWD_BONES, 17);
  assert.equal(carriesFirewood('sapper'), true);
  assert.equal(carriesFirewood('walker'), false);
  assert.ok(FIREWOOD.r > 0 && FIREWOOD.half > 0);

  for (const kind of ['apron', 'basket', 'sack', 'cap', 'fur', 'soldier', 'trooper', 'raider', 'soldier bearer', 'sapper']) {
    const parts = crowdAccessoryParts(kind, 0.21, 0);
    assert.ok(parts && parts.position.length > 0, `expected parts for ${kind}`);
  }
  assert.equal(crowdAccessoryParts('walker', 0.21, 0), null);

  const lookBuilder = createCrowdLookBuilder({ buildBody });
  const dyed = { c1: CROWD_DYE, c2: CROWD_PANTS, shirt: CROWD_DYE, skin: 0xededed, hair: 0x0000e7, garb: 'tunic', hairStyle: 'parted' };
  const made = lookBuilder(dyed, 481, 'walker');
  assert.equal(made.figures.length, 3);
  for (const fig of made.figures) {
    const geometry = crowdGeometry(fig);
    for (const [name, attribute] of Object.entries(geometry.attributes)) assert.equal(attribute.array, fig[name]);
    assert.equal(geometry.index.array, fig.index);
    assert.ok(fig.position.length > 0 && fig.index.length > 0);
    assert.equal(fig.aPalette.length, fig.position.length / 3);
    assert.equal(fig.aJoints.length, (fig.position.length / 3) * 2);
    for (let i = 0; i < fig.aJoints.length; i++) assert.ok(fig.aJoints[i] < CROWD_BONES);
  }
  assert.ok(buildCrowdLook(buildBody, dyed, 481, 'apron').figures[0].position.length > made.figures[0].position.length);

  const distantArr = farCrowdArrays('distant');
  const remoteArr = farCrowdArrays('remote');
  assert.ok(remoteArr.index.length < distantArr.index.length);
  const distantGeo = farCrowdFigure('distant');
  assert.equal(distantGeo.attributes.position.count, distantArr.position.length / 3);
  assert.ok(crowdGeometry(crowdArrays(made.far.parts, null)).index.count > 0);
  distantGeo.dispose();
});

test('crowd rig, poser, windlass, and bearer hold write finite pose-texture rows', () => {
  const w1 = windlass(2, 0);
  assert.equal(w1.turning, true);
  const w2 = windlass(12.5, 0);
  assert.equal(w2.turning, false);

  const dyed = {
    c1: CROWD_DYE,
    c2: CROWD_PANTS,
    shirt: CROWD_DYE,
    skin: 0xededed,
    hair: 0x0000e7,
    garb: 'armor',
    helm: true,
    fist: BEARER_POLE,
  };
  const made = buildCrowdLook(buildBody, dyed, 510, 'soldier bearer');
  const fig = buildFig(dyed, 510, false, [made.far]);
  const rig = crowdRig(fig);
  assert.equal(rig.bones.length, CROWD_BONES);
  assert.equal(rig.order[1], CROWD_CHEST);

  const poser = createCrowdPoser({
    bearing: (kind, focus) => (kind === 'mob' ? 'unruly' : focus === 'ready' ? 'armed' : 'calm'),
  });
  const variant = { head: fig.head, lidA: fig.lidA, cloak: fig.cloak, rig, grip: [0.1, 0.1, 0], clear: fig.armClear, firewood: true };
  const row = new Float32Array(CROWD_POSE_WIDTH * 4);
  const motion = crowdMotion();
  const member = new CrowdFigure({ ph: 1.5, s: 1, stride: 1.1, vary: 0.4, held: crowdHold() });

  for (const focus of [undefined, 'sell', 'well', 'crank', 'sit', 'kneel', 'ground', 'hang', 'writhe', 'ride', 'fight', 'ready']) {
    row.fill(0);
    motion.t = 5.2;
    motion.phase = 0.35;
    motion.speed = focus ? 0 : 1.3;
    motion.focus = focus;
    motion.kind = 'mob';
    motion.stage = { on: true, x: 4, z: 4 };
    motion.alarm = 0.4;
    poser(member, variant, 0, motion, row);
    for (let i = 0; i < CROWD_BONES * 12; i++) assert.ok(Number.isFinite(row[i]), `non-finite pose value for ${focus}`);
  }
  assert.equal(typeof crowdPose, 'function');

  holdPose(rig.bones, 0.5);
  const h = crowdHold();
  const W = new Float64Array(CROWD_BONES * 12);
  W[14 * 12] = W[14 * 12 + 4] = W[14 * 12 + 8] = 1;
  gripPosed(h, [0.1, 0.2, 0.3], W);
  assert.ok(Math.abs(h.uz - 1) < 1e-6);
  holdAt(member, { x: 5, y: 1, z: -3, s: 1, rx: 0, ry: 0.5 }, true, 99);
  assert.equal(member.held.frame, 99);
  assert.ok(Number.isFinite(member.held.x));
});

test("a crowd look's height leaves its walk and well-crank reach in metres", () => {
  const fig = buildFig({ garb: 'tunic' }, 7, false),
    rig = crowdRig(fig),
    variant = { head: fig.head, lidA: fig.lidA, cloak: fig.cloak, rig, grip: null, clear: fig.armClear, firewood: false },
    poser = createCrowdPoser(),
    motion = crowdMotion(),
    direct = new CrowdFigure({ ph: 1.5, s: 1.2, stride: 1.32 }),
    factored = new CrowdFigure({ ph: 1.5, s: 1, stride: 1.32 }),
    expected = new Float32Array(CROWD_POSE_WIDTH * 4),
    actual = new Float32Array(CROWD_POSE_WIDTH * 4);
  for (const focus of [undefined, 'crank']) {
    motion.t = 5.2;
    motion.phase = 0.35;
    motion.speed = focus ? 0 : 2.1;
    motion.focus = focus;
    poser(direct, { ...variant, tall: 1 }, 0, motion, expected);
    poser(factored, { ...variant, tall: 1.2 }, 0, motion, actual);
    // A member scale of 1.2 and a member scale of 1 under a look of h 1.2 are the same drawn body and the same motion.
    assert.deepEqual(actual, expected, `pose for ${focus || 'walking'}`);
  }
});

test('herd grazing, pecking, water treks, street beasts, camp walkers, and townsfolk planners work generically', () => {
  const rng = mulberry32(42);
  const beasts = Array.from({ length: 4 }, (_, i) => new CrowdFigure(grazeRound(rng, i * 4, 0, 0.9, 0.15)));
  assert.ok(beasts.every(b => b.legs && b.legs.length >= 3));
  assert.ok(headAtHalt({ graze: true }, 1, 2) > 0 && headAtHalt({ graze: false }, 1, 2) === 0);
  assert.ok(peckAt(2.45, 0.9) > 0);

  driveToWater(beasts, 6, 0, 60, 20, 123);
  const at = { x: beasts[0].ax, z: beasts[0].az, yaw: 0, speed: 0, travel: 0, head: 1, focus: undefined };
  trekToWater(beasts[0], at, 0.1, false, 0.5);
  assert.ok(beasts[0].trek > 0);
  const near = waterNear(0, 0, 120, {
    rivers: [
      {
        fine: [
          [50, 10],
          [60, 10],
          [70, 10],
          [80, 10],
        ],
      },
    ],
  });
  assert.ok(near && near[2] < 60);

  const ways = waysOf(beasts, 1);
  assert.ok(ways.length > 0);
  assert.ok(STREET_BEAST_KINDS.dog && STREET_BEAST_KINDS.cat && STREET_BEAST_KINDS.hen);

  const camp = {
    x: 0,
    z: 0,
    r: 40,
    tents: [
      { x: -8, z: -6, ry: 0, hw: 1.4, hl: 2.1 },
      { x: 8, z: -6, ry: 0.4, hw: 1.4, hl: 2.1 },
      { x: 0, z: 10, ry: 1.2, hw: 1.4, hl: 2.1 },
    ],
    fires: [
      { x: 0, z: 0 },
      { x: 12, z: 6 },
    ],
    seats: [{ x: 2, z: 0, yaw: -Math.PI / 2 }],
  };
  assert.equal(CAMP_REACH, 62);
  const grid = sharedFields(createCampGrid(camp));
  const parts = shareCamp(camp, { fires: [1], lines: [4, 25, -20, 20], walkers: 3, idle: 1 }, [], {
    hostWalkers: 3,
    stations: [{ along: [-15, -5, 12, 3, 0], role: 'buy', w: [6, 12] }],
  });
  const hostWalkers = planCampWalkers(camp, grid, rng, parts.host);
  const divWalkers = planCampWalkers(camp, grid, rng, parts.division);
  assert.ok(hostWalkers.length > 0 && divWalkers.length > 0);

  const folk = planTownsfolk({
    rng,
    life: {
      stand: [{ x: 2, z: 2, yaw: 0, k: 'sell' }],
      routes: [
        {
          pts: [
            { x: 0, z: 0, w: 2 },
            { x: 12, z: 0, w: 2 },
          ],
          sp: 1.2,
          carry: true,
        },
      ],
      spots: [{ x: 8, z: 0, yaw: 1 }],
      doors: [{ x: 16, z: 0 }],
    },
    bounds: { x0: -20, spanX: 40, z0: -20, spanZ: 40 },
    avenues: [-10, 0, 10],
    crossLane: (k, u, o) => ({ x: (k - 1) * 12 + o, z: u }),
    inTown: (x, z) => Math.hypot(x, z) < 35,
    walkers: 12,
  });
  const crews = planCrewAtStations({ rng, stations: [{ x: 4, z: 5, ry: 0.2 }], crewedShare: 1 });
  assert.ok(folk.length >= 4 && crews.length >= 2);
});

test('crowd batches, herd renderer, visibility, and updater drive an end-to-end frame loop', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.2, 500);
  camera.position.set(0, 4, 18);
  camera.lookAt(0, 1, 0);
  camera.updateMatrixWorld();

  const spaceKit = createSpaces({ id: 'world', ground: () => 0 });
  const crowds = [];
  const lookBuilder = createCrowdLookBuilder({ buildBody });
  const batches = createCrowdBatches({
    scene,
    releaseWalkPixels: true,
    buildFigure: buildFig,
    buildCrowdLook: lookBuilder,
    crowdPose,
  });
  const herdSkins = createHerdSkins();
  const herds = createHerdRenderer({
    scene,
    material: () => new THREE.MeshStandardMaterial({ vertexColors: true }),
    herdPoses: herdSkins.herdPoses,
  });
  const { beastsAbout } = createStreetBeasts({
    addCrowd: (list, tones, cx, cz, range, kind, beasts, sp) =>
      registerCrowd(crowds, list, tones, cx, cz, range, kind, { beasts, space: sp, groundAt: () => 0 }),
    herdLook: herdSkins.herdLook,
  });

  const rng = mulberry32(99);
  registerCrowd(
    crowds,
    [
      { ax: -2, az: 0, bx: 4, bz: 0, sp: 1.2, ph: 0.5, s: 1, role: 'walk' },
      { ax: 2, az: 2, bx: 2, bz: 2, sp: 0, ph: 1.2, s: 1, role: 'sell' },
      // hidden from the start (a troop's `hide`: home -1, never yet settled): never drawn
      { ax: 0, az: 3, bx: 0, bz: 3, sp: 0, ph: 0.7, s: 1, role: 'sell', home: -1 },
    ],
    [0x884433, 0x446677],
    0,
    0,
    120,
    'city',
    { groundAt: () => 0 },
  );
  beastsAbout('hen', [[3, 1, 2, 2]], rng, 3, 1, 100, 'world');

  const fars = [farCrowdFigure('distant'), farCrowdFigure('remote')];
  batches.buildCrowdBatches(fars, crowds);

  let elapsed = 0;
  const visibility = createCrowdVisibility();
  const alarms = createCrowdAlarms({ steer: spaceKit.steer });
  const updater = createCrowdUpdater({
    camera,
    getTime: () => elapsed,
    getShadowsEnabled: () => true,
    getLightDir: () => ({ x: 0.3, y: 0.8, z: 0.5 }),
    getSpace: () => spaceKit.worldSpace,
    crowds,
    batches,
    visibility,
    alarms,
    crowdPose,
    herds: { ...herds, orderHerd: herdSkins.orderHerd },
  });

  for (let i = 0; i < 4; i++) {
    elapsed = i * 0.2;
    updater.updateCrowds();
  }
  const { distant, unshadowed, variants } = batches.batches;
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader };
  distant.mesh.material.onBeforeCompile(shader);
  const walk = shader.uniforms.uCrowdWalk.value;
  assert.ok(walk.image.data.length);
  walk.onUpdate(walk);
  assert.equal(walk.image.data, null);
  assert.ok(batches.poseTexture.image.data.length);
  assert.equal(distant.mesh.geometry.attributes.position, unshadowed.mesh.geometry.attributes.position);
  assert.notEqual(distant.rows, unshadowed.rows);
  const levels = variants.find(v => v?.lod?.length)?.lod;
  assert.ok(levels);
  for (const level of levels) {
    assert.equal(level.shadow.geometry.index, levels[2].mesh.geometry.index);
    assert.equal(level.shadow.geometry.attributes.position, levels[2].mesh.geometry.attributes.position);
    assert.notEqual(level.shadowRows, levels[2].rows);
  }
  const drawnPeople = batches.batches.batches.reduce((sum, b) => sum + b.count, 0);
  assert.equal(drawnPeople, 2);
  assert.ok(crowds[1].herd && crowds[1].herd.all.some(m => m.count > 0));
  const releasedHerd = crowds[1].herd;
  herds.releaseHerd(releasedHerd);
  herds.releaseHerd(releasedHerd);
  for (const mesh of releasedHerd.all) assert.equal(mesh.parent, null);
  batches.dropCrowdBatches();
  assert.equal(batches.poseTexture, null);
});

test('a herd released while its shaders warm is never added to the scene', async () => {
  const scene = new THREE.Scene(),
    geometry = new THREE.BufferGeometry(),
    level = { rests: [[geometry]], walk: { frames: [], stride: 1 }, from: 1, most: 10 },
    renderer = createHerdRenderer({
      scene,
      material: () => new THREE.MeshBasicMaterial(),
      herdPoses: () => [level],
      warmShaders: () => new Promise(resolve => (renderer.warm = resolve)),
    });
  const herd = renderer.raiseHerd({ list: [{}], beasts: { reach: 10 } });
  renderer.releaseHerd(herd);
  renderer.warm();
  await renderer.herdsRaised();
  for (const mesh of herd.all) assert.equal(mesh.parent, null);
  geometry.dispose();
});

test('createLookPicker, palettesByKind, and createCrowdUpdater pose-texture handoff and upload', () => {
  const customLooks = [...DEFAULT_CROWD_LOOKS, ['ranger', { garb: 'leather', hairStyle: 'long', cloak: 0x334433, h: 1.25 }]];
  const rangerIndex = customLooks.length - 1;
  const pickLook = createLookPicker({
    uniforms: { ...DEFAULT_UNIFORMS, ranger: [rangerIndex] },
    bearers: { ranger: 13 },
  });
  const first = (_i, _s, a) => a[0];
  assert.equal(pickLook({ kind: 'ranger' }, { role: '' }, 0, first), rangerIndex);
  assert.equal(pickLook({ kind: 'ranger' }, { held: {} }, 0, first), 13);
  assert.equal(pickLook({ kind: 'camp' }, { held: {} }, 0, first), 11);
  assert.equal(pickLook({ kind: 'city' }, { role: 'carry' }, 0, first), 4);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.2, 500);
  camera.position.set(0, 2.2, 6);
  camera.lookAt(0, 1.2, 0);
  camera.updateMatrixWorld();

  const spaceKit = createSpaces({ id: 'world', ground: () => 0 });
  const crowds = [];
  const lookBuilder = createCrowdLookBuilder({ buildBody });
  const rangerSkin = 0x303440;
  const rangerHair = 0xc8c4b8;
  const seenPoseTargets = [],
    footScales = [],
    plateHeights = [],
    rangerViews = [],
    visibility = createCrowdVisibility(),
    inView = visibility.inView.bind(visibility);
  visibility.inView = (x, y, z, radius, reflect, casts, light, water) => {
    rangerViews.push([x, y, z, radius]);
    return inView(x, y, z, radius, reflect, casts, light, water);
  };
  const basePoser = createCrowdPoser();
  const spyPoser = (g, variant, row, motion, data) => {
    seenPoseTargets.push(data);
    basePoser(g, variant, row, motion, data);
  };
  const batches = createCrowdBatches({
    scene,
    buildFigure: buildFig,
    buildCrowdLook: lookBuilder,
    crowdPose: spyPoser,
    looks: customLooks,
    uniforms: { ...DEFAULT_UNIFORMS, ranger: [rangerIndex] },
    palettesByKind: { ranger: { skins: [rangerSkin], hair: [rangerHair] } },
  });
  registerCrowd(crowds, [{ ax: 0, az: 0, bx: 4, bz: 0, sp: 1.2, ph: 0.4, s: 1 }], [0x506050], 0, 0, 120, 'ranger', {
    groundAt: () => 0,
  });
  registerCrowd(crowds, [{ ax: 1.2, az: 0.5, bx: 1.2, bz: 0.5, sp: 0, ph: 0.8, s: 1, role: 'sell' }], [0x705040], 0, 0, 120, 'city', {
    groundAt: () => 0,
  });
  crowds[0].bodyPlate = {};
  // a third, out of reach of the camera: in the texture, never posed
  registerCrowd(crowds, [{ ax: 900, az: 900, bx: 904, bz: 900, sp: 1.2, ph: 0.4, s: 1 }], [0x506050], 900, 900, 60, 'city', {
    groundAt: () => 0,
  });
  // a crew that walks only in the twilight
  registerCrowd(crowds, [{ ax: 6, az: 2, bx: 10, bz: 2, sp: 1.1, ph: 0.5, s: 1, twilight: true }], [0x605060], 8, 2, 120, 'city', {
    groundAt: () => 0,
  });
  batches.buildCrowdBatches([farCrowdFigure('distant'), farCrowdFigure('remote')], crowds);

  assert.equal(crowds[0].list[0].look, rangerIndex);
  assert.equal(batches.batches.variants[rangerIndex].tall, 1.25);
  assert.ok(Math.abs(crowds[0].list[0].stride - (0.66 + 0.34 * 1.2) * 1.25) < 1e-9, 'stride stays a ground distance');
  const expectedSkin = new THREE.Color(rangerSkin);
  const expectedHair = new THREE.Color(rangerHair);
  const paletteOffset = (crowds[0].list[0].row * CROWD_POSE_WIDTH + CROWD_BONES * 3) * 4;
  const poseData = batches.poseTexture.image.data;
  assert.ok(Math.abs(poseData[paletteOffset + 4] - expectedSkin.r) < 1e-5);
  assert.ok(Math.abs(poseData[paletteOffset + 8] - expectedHair.r) < 1e-5);

  seenPoseTargets.length = 0;
  let elapsed = 0;
  let twilightAsks = 0;
  // What the card holds of the pose texture, as Three.js keeps it: empty until the texture has been drawn once.
  const card = {};
  const updater = createCrowdUpdater({
    camera,
    renderer: { properties: { get: () => card } },
    getTime: () => elapsed,
    getShadowsEnabled: () => false,
    getLightDir: () => ({ x: 0.3, y: 0.8, z: 0.5 }),
    getSpace: () => spaceKit.worldSpace,
    crowds,
    batches,
    visibility,
    alarms: createCrowdAlarms({ steer: spaceKit.steer }),
    crowdPose: spyPoser,
    isTwilight: () => (twilightAsks++, false),
    onFootShade: (_x, _y, _z, scale) => footScales.push(scale),
    onMemberSeen: (_plate, _x, _y, _z, height) => plateHeights.push(height),
  });
  const drawnScales = () => {
    const scales = [];
    for (const batch of batches.batches.batches)
      for (let i = 0; i < batch.count; i++)
        if (batch.rows.array[i * 2 + 1] === crowds[0].list[0].row) {
          const matrix = batch.mesh.instanceMatrix.array,
            at = i * 16;
          scales.push(Math.hypot(matrix[at], matrix[at + 1], matrix[at + 2]));
        }
    return scales;
  };
  // First frame queues near look; second frame draws posed near members and hands poseTexture data directly to crowdPose.
  updater.updateCrowds();
  const farScales = drawnScales();
  elapsed = 0.2;
  updater.updateCrowds();
  const nearScales = drawnScales();
  assert.ok(seenPoseTargets.length > 0, 'expected updater to invoke crowdPose for near members');
  for (const target of seenPoseTargets) assert.equal(target, batches.poseTexture.image.data);
  assert.ok(poseData[0] !== 0 || poseData[5] !== 0, 'expected posed bone transform in poseTexture');
  const tallViews = rangerViews.filter(([, , , radius]) => radius > 1.3);
  assert.ok(tallViews.length > 0, 'the taller look is culled at its own size');
  for (const [, y, , radius] of tallViews) {
    assert.ok(Math.abs(y - 0.92 * 1.25) < 1e-9, 'the culling centre rises with the look');
    assert.ok(Math.abs(radius - (0.12 + 1.05 * 1.25)) < 1e-9, 'the culling radius covers the look');
  }
  assert.ok(footScales.includes(1.25), 'the contact shade has the drawn body scale');
  assert.ok(plateHeights.length > 0 && plateHeights.every(height => Math.abs(height - 1.85 * 1.25) < 1e-9));
  for (const scales of [farScales, nearScales])
    assert.ok(scales.length > 0 && scales.every(scale => Math.abs(scale - 1.25) < 1e-6), 'near and far instances use the look height');

  // What is asked to be uploaded of the pose texture (its version rises when something is): Three.js uploads it as high as
  // its image says, so a frame with people posed makes the image as high as the posed rows, from the first, once the card
  // holds the whole texture.
  const texture = batches.poseTexture;
  const people = texture.image.height;
  let version = texture.version;
  seenPoseTargets.length = 0;
  elapsed += 0.2;
  updater.updateCrowds();
  assert.ok(seenPoseTargets.length > 0 && seenPoseTargets.length < people, 'a frame poses some of the people');
  assert.ok(texture.version > version, 'an upload is asked for');
  assert.equal(texture.image.height, people, 'the whole texture goes up until the card has it');

  card.__webglTexture = {}; // Three.js has made it on the card and uploaded it once
  version = texture.version;
  seenPoseTargets.length = 0;
  elapsed += 0.2;
  updater.updateCrowds();
  assert.ok(texture.version > version, 'an upload is asked for');
  assert.equal(texture.image.height, seenPoseTargets.length, 'then the posed rows only');
  assert.equal(texture.updateRanges.length, 0, 'in one call: each range would be a call of its own');

  camera.position.set(0, 2.2, 600); // nobody near enough to be posed
  camera.lookAt(0, 1.2, 0);
  camera.updateMatrixWorld();
  const lastPosed = texture.image.height;
  version = texture.version;
  seenPoseTargets.length = 0;
  elapsed += 0.2;
  updater.updateCrowds();
  assert.equal(seenPoseTargets.length, 0, 'expected nobody to be posed from afar');
  assert.deepEqual([texture.version, texture.image.height], [version, lastPosed], 'nothing is asked for');

  delete card.__webglTexture; // a context restored: Three.js makes the texture anew, as high as the image then says
  updater.updateCrowds();
  assert.deepEqual([texture.version > version, texture.image.height], [true, people], 'the whole height again, and it is asked for');

  // a crew that walks only while the lamps are lit: its members keep their flag, and the updater asks the clock for it each frame
  const crew = crowds.at(-1).list[0];
  updater.updateCrowds();
  assert.equal(crew.twilight, true, 'a member keeps the flag it was registered with');
  assert.ok(twilightAsks > 0, 'and each frame the updater asks whether the lamps are lit');
  batches.dropCrowdBatches();
});

test('shadow-only off-frustum rigged crowd members populate only the shadow proxy, and getDetailScale scales LOD tiers', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.2, 500);
  camera.position.set(0, 2, 0);
  camera.lookAt(0, 2, -20);
  camera.updateMatrixWorld();

  const spaceKit = createSpaces({ id: 'world', ground: () => 0 });
  const crowds = [];
  // Person 0 stands behind the camera (z = +5), outside the frustum, with a low sun behind them casting their shadow forward into view.
  // Person 1 stands 14 m ahead in view (near at scale 1, medium at scale 0.5).
  registerCrowd(
    crowds,
    [
      { ax: 0, az: 5, bx: 0, bz: 5, sp: 0, ph: 0.1, s: 1, role: 'wait' },
      { ax: 0, az: -14, bx: 0, bz: -14, sp: 0, ph: 0.2, s: 1, role: 'wait' },
    ],
    [0x667788],
    0,
    0,
    120,
    'city',
    { groundAt: () => 0 },
  );
  const batches = createCrowdBatches({
    scene,
    buildFigure: buildFig,
    buildCrowdLook: createCrowdLookBuilder({ buildBody }),
    crowdPose,
    pickLook: () => 0,
  });
  batches.buildCrowdBatches([farCrowdFigure('distant'), farCrowdFigure('remote')], crowds);

  const visibility = createCrowdVisibility();
  let detailScale = 1;
  let depthFirst = true;
  const updater = createCrowdUpdater({
    camera,
    getTime: () => 1,
    getShadowsEnabled: () => true,
    getLightDir: () => ({ x: 0, y: 0.2, z: 0.98 }),
    getSpace: () => spaceKit.worldSpace,
    getDetailScale: () => detailScale,
    getDepthFirst: () => depthFirst,
    crowds,
    batches,
    visibility,
    alarms: createCrowdAlarms({ steer: spaceKit.steer }),
    crowdPose,
  });

  updater.updateCrowds();
  const [nearBatch, medBatch] = batches.batches.variants[0].lod;
  // Both members are within near range at scale 1, so both populate nearBatch.shadow,
  // while only the in-camera member (person 1) populates nearBatch.mesh and nearBatch.first.
  assert.equal(nearBatch.shadowCount, 2, 'both in-view and shadow-only members cast shadows');
  assert.equal(nearBatch.count, 1, 'off-frustum shadow-only member skips the near colour and depth-first meshes');
  assert.equal(nearBatch.first.count, 1, 'depth-first draws only the in-camera member');

  // Scaling LOD down to 0.5 moves the 14 m in-view member from near to medium, and disabling depthFirst hides first.
  detailScale = 0.5;
  depthFirst = false;
  updater.updateCrowds();
  assert.equal(nearBatch.count, 0, 'scaled LOD demotes the 14 m member out of near');
  assert.equal(medBatch.count, 1, 'and promotes them into medium instead');
  assert.equal(medBatch.first.visible, false, 'depthFirst=false hides the depth-first prepass mesh');
  assert.equal(medBatch.mesh.visible, true, 'colour mesh still draws');
  batches.dropCrowdBatches();
});

test("a crowd past the pose texture's rows folds its members side by side, each row the same run of floats", () => {
  assert.equal(foldOf(1), 1);
  assert.equal(foldOf(CROWD_POSE_ROWS), 1);
  assert.equal(foldOf(CROWD_POSE_ROWS + 1), 2);
  const people = 25561,
    fold = foldOf(people),
    width = CROWD_POSE_WIDTH * fold;
  assert.ok(Math.ceil(people / fold) <= CROWD_POSE_ROWS);
  // the shader's texel for member r's column c (crowd-skinning.js, crowdTexel) is where the writers put it: r * width + c
  for (const r of [0, 1, fold - 1, fold, 4097, people - 1])
    for (const c of [0, 7, CROWD_POSE_WIDTH - 1]) {
      const x = c + (r % fold) * CROWD_POSE_WIDTH,
        y = Math.floor(r / fold);
      assert.equal(y * width + x, r * CROWD_POSE_WIDTH + c);
    }
});

test('a planned pose texture is sent to the card a band of rows at a time, and is the one the swapped batches draw with', () => {
  const scene = new THREE.Scene(),
    crowds = [],
    sent = [];
  const list = Array.from({ length: 300 }, (_, i) => ({ ax: i, az: 0, bx: i, bz: 0, sp: 0, ph: i / 300, s: 1, role: 'wait' }));
  registerCrowd(crowds, list, [0x667788], 0, 0, 120, 'city', { groundAt: () => 0 });
  const batches = createCrowdBatches({
    scene,
    buildFigure: buildFig,
    buildCrowdLook: createCrowdLookBuilder({ buildBody }),
    crowdPose,
    pickLook: () => 0,
    uploadTexture: texture => {
      sent.push([texture, texture.updateRanges.map(r => [r.start, r.count])]);
      texture.clearUpdateRanges(); // as the renderer does once it has sent them
    },
  });
  const rows = (() => {
    const steps = batches.crowdRows(crowds);
    let r = steps.next();
    while (!r.done) r = steps.next();
    return r.value;
  })();
  const rowFloats = CROWD_POSE_WIDTH * rows.fold * 4,
    bandBytes = rowFloats * 4 * 64; // 64 rows of texels a band
  const bands = [...batches.sendPoses(rows, bandBytes)];
  assert.deepEqual(bands, [0, 64, 128, 192, 256]);
  assert.equal(sent.length, 5, 'one upload a band');
  assert.ok(sent.every(([texture]) => texture === rows.texture));
  const covered = sent.flatMap(([, ranges]) => ranges);
  assert.equal(covered.length, 300, 'every row of texels once');
  assert.deepEqual(covered[64], [64 * rowFloats, rowFloats]);
  batches.buildCrowdBatches([farCrowdFigure('distant'), farCrowdFigure('remote')], crowds, rows);
  assert.equal(batches.poseTexture, rows.texture, 'the swapped batches draw with the texture already sent');
  batches.dropCrowdBatches();
});

test('growCrowdBatch grows capacity in place, preserves active instances, and leaves shared static attributes intact', () => {
  const scene = new THREE.Scene(),
    source = new THREE.BoxGeometry(1, 1, 1),
    mat = new THREE.MeshBasicMaterial(),
    firstMat = new THREE.MeshBasicMaterial({ colorWrite: false }),
    casting = [new THREE.MeshDepthMaterial(), new THREE.MeshDistanceMaterial()],
    batch = createCrowdBatch(scene, source.clone(), 4, mat, casting, 'test crowd', true, firstMat);
  castCrowdShadow(scene, batch, source.clone(), casting, 4);
  const sharedPos = batch.mesh.geometry.attributes.position,
    sharedIdx = batch.mesh.geometry.index,
    oldMesh = batch.mesh,
    oldRows = batch.rows,
    oldShadow = batch.shadow;
  assert.equal(growCrowdBatch(scene, batch, 4), false, 'no-op when capacity already fits');
  assert.equal(batch.mesh, oldMesh);

  batch.count = 2;
  batch.mesh.instanceMatrix.array[0] = 7;
  batch.rows.array[3] = 9;
  batch.shadowCount = 1;
  batch.shadow.instanceMatrix.array[0] = 5;
  batch.shadowRows.array[1] = 11;

  let disposedOldGeo = false;
  batch.mesh.geometry.addEventListener('dispose', () => {
    disposedOldGeo = true;
  });

  assert.equal(growCrowdBatch(scene, batch, 12), true);
  assert.equal(disposedOldGeo, true, 'old dynamic geometry wrapper disposed');
  assert.notEqual(batch.mesh, oldMesh);
  assert.notEqual(batch.rows, oldRows);
  assert.notEqual(batch.shadow, oldShadow);
  assert.equal(batch.capacity, 12);
  assert.equal(batch.shadowCapacity, 12);
  assert.equal(batch.mesh.geometry.attributes.position, sharedPos, 'static position attribute stays shared');
  assert.equal(batch.mesh.geometry.index, sharedIdx, 'static index stays shared');
  assert.equal(batch.mesh.instanceMatrix.array[0], 7, 'active instance matrix preserved');
  assert.equal(batch.rows.array[3], 9, 'active crowd rows preserved');
  assert.equal(batch.shadow.instanceMatrix.array[0], 5, 'active shadow matrix preserved');
  assert.equal(batch.shadowRows.array[1], 11, 'active shadow rows preserved');
  assert.equal(batch.first.instanceMatrix, batch.mesh.instanceMatrix, 'depth-first shares grown instanceMatrix');
  assert.equal(scene.children.length, 3, 'old meshes removed and replacements added');
  assert.equal(growCrowdCapacity(12, 10), 12);
  assert.equal(growCrowdCapacity(100, 200), 200 + 256);
  assert.equal(growCrowdCapacity(100, 30000), 30000 + 4096);
  source.dispose();
});

test('appendCrowdBatches grows in place across sequential sets, preserves existing members, and supports fold growth and press crowds', () => {
  const scene = new THREE.Scene(),
    crowds = [],
    bandCalls = [];
  const makePeople = (n, offset = 0) =>
    Array.from({ length: n }, (_, i) => ({ ax: offset + i, az: 0, bx: offset + i + 1, bz: 0, sp: 1.1, ph: i / Math.max(1, n), s: 1 }));
  registerCrowd(crowds, makePeople(60, 0), [0x667788], 0, 0, 120, 'city', { groundAt: () => 0 });

  const upload = (texture, y, bandRows) => {
    bandCalls.push({ texture, y, bandRows, height: texture.image.height, width: texture.image.width });
  };
  upload.bandUpload = true;

  const batches = createCrowdBatches({
    scene,
    buildFigure: buildFig,
    buildCrowdLook: createCrowdLookBuilder({ buildBody }),
    crowdPose,
    pickLook: c => (c.kind === 'trooper' ? 9 : 0),
    uploadTexture: upload,
    bandBytes: CROWD_POSE_WIDTH * 4 * 4 * 64,
  });

  const fars = () => [farCrowdFigure('distant'), farCrowdFigure('remote'), farCrowdFigure('press')];
  const firstBuilt = batches.buildCrowdBatches(fars().slice(0, 2), crowds);
  const existingMember = crowds[0].list[17];
  existingMember.lod = 2;
  existingMember.dir = 1.23;
  const firstPoseDataSnapshot = batches.poseTexture.image.data.slice(0, 60 * CROWD_POSE_WIDTH * 4);

  // Append 1: exceeds initial exact capacity (60) -> grows pose texture and far batches with reserved headroom.
  registerCrowd(crowds, makePeople(120, 100), [0x884433], 0, 0, 120, 'trooper', { groundAt: () => 0, press: 2 });
  assert.equal(batches.canAppend(crowds), true);
  const appendPlan1 = rowsAtOnce(batches.crowdRowsAppend(crowds.slice(1)));
  assert.equal(appendPlan1.startRow, 60);
  assert.equal(appendPlan1.addedPeople, 120);
  const bands1 = [...batches.sendPoseAppend(appendPlan1)];
  assert.ok(bands1.length >= 1, 'grown pose texture uploaded in bands');
  const after1 = batches.appendCrowdBatches(fars(), crowds, appendPlan1);
  assert.equal(after1, firstBuilt, 'activeBatches mutated in place');
  assert.equal(after1.groupCount, 2);
  assert.equal(after1.people, 180);
  assert.equal(after1.hasPress, true, 'press batches lazily created when first press crowd appends');
  assert.equal(existingMember.row, 17, 'existing member row unchanged');
  assert.equal(existingMember.lod, 2, 'existing member lod preserved');
  assert.equal(existingMember.dir, 1.23, 'existing member heading preserved');
  assert.equal(crowds[1].list[0].row, 60, 'appended member starts right after existing people');
  assert.deepEqual(
    batches.poseTexture.image.data.subarray(0, 60 * CROWD_POSE_WIDTH * 4),
    firstPoseDataSnapshot,
    'existing pose rows copied verbatim',
  );

  // Append 2: fits completely inside reserved capacity -> zero texture reallocation, zero InstancedMesh rebuild!
  const poseBefore2 = batches.poseTexture,
    distantMeshBefore2 = after1.distant.mesh,
    pressMeshBefore2 = after1.press.mesh;
  bandCalls.length = 0;
  registerCrowd(crowds, makePeople(40, 300), [0x336699], 0, 0, 120, 'city', { groundAt: () => 0 });
  const appendPlan2 = rowsAtOnce(batches.crowdRowsAppend(crowds.slice(2)));
  const bands2 = [...batches.sendPoseAppend(appendPlan2)];
  assert.ok(bands2.length >= 1);
  assert.ok(
    bandCalls.every(c => c.texture === poseBefore2 && c.y >= 180 && c.y + c.bandRows <= 220),
    'in-place append uploads only newly appended pose rows',
  );
  batches.appendCrowdBatches(fars(), crowds, appendPlan2);
  assert.equal(batches.poseTexture, poseBefore2, 'poseTexture reused in place');
  assert.equal(after1.distant.mesh, distantMeshBefore2, 'distant InstancedMesh reused in place');
  assert.equal(after1.press.mesh, pressMeshBefore2, 'press InstancedMesh reused in place');
  assert.equal(crowds[2].list[0].row, 180);

  // Parity check: tints for all 220 people match a fresh full planCrowdRows byte-for-byte.
  const full = rowsAtOnce(batches.crowdRows(crowds));
  assert.equal(full.people, 220);
  for (let r = 0; r < 220; r++) {
    const off = (r * CROWD_POSE_WIDTH + CROWD_BONES * 3) * 4;
    for (let j = 0; j < 12; j++) {
      assert.equal(batches.poseTexture.image.data[off + j], full.data[off + j], `tint mismatch at row ${r} float ${j}`);
    }
  }

  // Append 3: push past CROWD_POSE_ROWS so fold grows from 1 -> 2 while keeping flat row offsets identical.
  registerCrowd(crowds, makePeople(CROWD_POSE_ROWS, 500), [0x557744], 0, 0, 120, 'city', { groundAt: () => 0 });
  const appendPlan3 = rowsAtOnce(batches.crowdRowsAppend(crowds.slice(3)));
  [...batches.sendPoseAppend(appendPlan3)];
  batches.appendCrowdBatches(fars(), crowds, appendPlan3);
  assert.equal(after1.poseFold, 2, 'pose fold doubled cleanly past CROWD_POSE_ROWS');
  assert.equal(crowds[3].list[0].row, 220);
  assert.deepEqual(
    batches.poseTexture.image.data.subarray(0, 60 * CROWD_POSE_WIDTH * 4),
    firstPoseDataSnapshot,
    'original rows still intact after fold increase',
  );
  batches.dropCrowdBatches();
});

test('createTextureBandUploader allocates via initTexture once then uploads contiguous row bands via single texSubImage2D calls', () => {
  const calls = [],
    props = new WeakMap();
  const mockRenderer = {
    properties: {
      get(tex) {
        if (!props.has(tex)) props.set(tex, {});
        return props.get(tex);
      },
    },
    initTexture(tex) {
      calls.push({ kind: 'initTexture', ranges: tex.updateRanges.length, height: tex.image.height });
      tex.clearUpdateRanges();
      props.get(tex).__webglTexture = { id: 1 };
    },
    getContext() {
      return {
        TEXTURE_2D: 0x0de1,
        RGBA: 0x1908,
        FLOAT: 0x1406,
        UNPACK_ROW_LENGTH: 1,
        UNPACK_SKIP_PIXELS: 2,
        UNPACK_SKIP_ROWS: 3,
        UNPACK_FLIP_Y_WEBGL: 4,
        UNPACK_PREMULTIPLY_ALPHA_WEBGL: 5,
        UNPACK_ALIGNMENT: 6,
      };
    },
    state: {
      bindTexture() {},
      pixelStorei() {},
      texSubImage2D(_t, _l, _x, y, w, h, _fmt, _type, arr) {
        calls.push({ kind: 'texSubImage2D', y, w, h, len: arr.length });
      },
    },
  };
  const upload = createTextureBandUploader(mockRenderer);
  assert.equal(upload.bandUpload, true);
  const data = new Float32Array(64 * 100 * 4),
    tex = new THREE.DataTexture(data, 64, 100, THREE.RGBAFormat, THREE.FloatType);
  upload(tex, 0, 50);
  upload(tex, 50, 50);
  assert.deepEqual(calls, [
    { kind: 'initTexture', ranges: 1, height: 100 },
    { kind: 'texSubImage2D', y: 1, w: 64, h: 49, len: 64 * 49 * 4 },
    { kind: 'texSubImage2D', y: 50, w: 64, h: 50, len: 64 * 50 * 4 },
  ]);
});
