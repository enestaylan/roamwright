import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createCrowdDresser } from '../geometry/people/crowd-dresser.js';
import { crowdGeometry } from '../geometry/people/crowd-geometry.js';
import { BEARER_POLE } from '../geometry/bodies/figure-bones.js';
import { mulberry32 } from '../math/numbers/random.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { geometryOf } from '../geometry/meshes/geometry-view.js';
import { CROWD_GEAR, crowdGearParts, FIREWOOD } from '../geometry/people/crowd-dress.js';
import { farCrowdArrays, farCrowdFigure } from '../geometry/people/crowd-far.js';
import { buildCrowdLook, createCrowdLookBuilder } from '../geometry/people/crowd-look.js';
import { DEFAULT_CROWD_LOOKS } from '../geometry/people/crowd-looks.js';
import { CROWD_BONES, CROWD_CHEST, CROWD_DYE, CROWD_PANTS, crowdArrays } from '../geometry/people/crowd-weld.js';
import { TOOLS } from '../geometry/props/tool-kinds.js';
import { createCrowdAlarms } from '../motion/crowds/crowd-alarms.js';
import { createStreetBeasts, STREET_BEAST_KINDS, streetBeast, waysOf } from '../motion/herds/crowd-beasts.js';
import { CAMP_REACH, createCampGrid, planCampWalkers, shareCamp, sharedFields } from '../motion/crowds/crowd-camp.js';
import { CrowdFigure } from '../motion/crowds/crowd-figure.js';
import { headAtHalt, peckAt } from '../motion/herds/crowd-herd.js';
import { crowdHold, gripPosed, holdAt, holdPose } from '../motion/crowds/crowd-hold.js';
import { createCrowdPoser, crowdMotion, crowdPose } from '../motion/crowds/crowd-pose.js';
import { windlass } from '../motion/walking/body-poses.js';
import { planCrewAtStations, planTownsfolk } from '../motion/towns/crowd-town.js';
import { driveToWater, figurePlace, trekToWater, waterNear } from '../motion/herds/crowd-water.js';
import { createHoursAway } from '../motion/crowds/crowd-hours.js';
import { crowdStride } from '../motion/walking/crowd-stride.js';
import { grazeHerd } from '../motion/herds/herd-graze.js';
import { penRound } from '../motion/herds/pen-flocks.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { defaultTroopRole } from '../motion/troops/troop-director.js';
import { createCrowdBatches } from '../rendering/people/crowd-batches.js';
import { CROWD_POSE_ROWS, foldOf } from '../rendering/people/crowd-rows.js';
import { createHerdRenderer, createHerdSkins } from '../rendering/animals/crowd-herd.js';
import { packPoseTable } from '../motion/bodies/pose-table.js';
import { bindPoseTable } from '../rendering/bodies/pose-table.js';
import { CROWD_POSE_WIDTH } from '../geometry/people/crowd-own.js';
import { crowdRig } from '../rendering/people/crowd-rig.js';
import { createCrowdUpdater } from '../rendering/people/crowd-update.js';
import { registerCrowd } from '../rendering/people/crowd-register.js';
import { createCrowdVisibility } from '../rendering/people/crowd-visibility.js';
import { createFigureAssembler } from '../rendering/people/figure-skeleton.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';

const { buildBody } = createFigureBuilder();
const { assembleFigure } = createFigureAssembler({
  material: () => new THREE.MeshStandardMaterial({ vertexColors: true }),
});
const buildFig = (look, seed, _near, bodies) => {
  const far = bodies?.[0] || buildBody(look, seed, 1);
  return assembleFigure(look, 'human', { ...far, geo: geometryOf(far.parts) }, null);
};

test('crowd dress, welding, look builder, and far impostors produce valid indexed crowd geometry', () => {
  assert.equal(CROWD_BONES, 17);
  assert.ok(FIREWOOD.r > 0 && FIREWOOD.half > 0);

  for (const name of Object.keys(CROWD_GEAR))
    for (const low of [0, 1]) assert.ok(crowdGearParts([name], 0.21, low).position.length > 0, `expected parts for ${name}`);
  // a tool is carried in the hand by its name, or put away, and takes the words of its parts
  for (const tool of Object.keys(TOOLS))
    for (const on of ['hand', 'hip', 'belt', 'back'])
      assert.ok(crowdGearParts([{ tool, on }], 0.21, 1).position.length > 0, `${tool} ${on}`);
  assert.deepEqual(crowdGearParts(['axe'], 0.21), crowdGearParts([{ tool: 'axe', on: 'hand' }], 0.21));
  assert.notDeepEqual(crowdGearParts(['axe'], 0.21).color, crowdGearParts([{ tool: 'axe', steel: 0x3f6fae }], 0.21).color);
  assert.throws(() => crowdGearParts([{ tool: 'axe', on: 'head' }], 0.21), /head/);
  assert.equal(crowdGearParts(undefined, 0.21, 0), null);
  assert.equal(crowdGearParts([], 0.21, 0), null);
  assert.throws(() => crowdGearParts(['lantern'], 0.21, 0), /lantern/);
  // every look of the engine's names pieces there are, and a world's own piece stands beside them
  for (const [, look] of DEFAULT_CROWD_LOOKS) for (const name of look.gear ?? []) assert.ok(CROWD_GEAR[name] ?? TOOLS[name], name);
  const lantern = (g, { shapes, iron, sx }) => {
    g.bone = 13;
    g.add(shapes.box, iron, new THREE.Matrix4().makeTranslation(-sx, 0.7, 0));
  };
  const alone = crowdGearParts(['lantern'], 0.21, 0, { pieces: { ...CROWD_GEAR, lantern } }),
    after = crowdGearParts(['cap', 'lantern'], 0.21, 0, { pieces: { ...CROWD_GEAR, lantern } });
  assert.deepEqual(after.position.slice(-alone.position.length), alone.position, 'a piece is the same whatever is built before it');

  const lookBuilder = createCrowdLookBuilder({ buildBody });
  const dyed = { c1: CROWD_DYE, c2: CROWD_PANTS, shirt: CROWD_DYE, skin: 0xededed, hair: 0x0000e7, garb: 'tunic', hairStyle: 'parted' };
  const made = lookBuilder(dyed, 481);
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
  assert.ok(buildCrowdLook(buildBody, { ...dyed, gear: ['apron'] }, 481).figures[0].position.length > made.figures[0].position.length);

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
  const made = buildCrowdLook(buildBody, { ...dyed, gear: ['vambraces', 'swordBelt'] }, 510);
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

  holdPose(rig.body, 0.5);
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
  const beasts = grazeHerd(rng, { count: 4, x: 6, z: 0, size: 0.9, spread: 0.15 }).map(g => new CrowdFigure(g));
  assert.ok(beasts.every(b => b.legs && b.legs.length >= 3));
  assert.ok(headAtHalt({ graze: true }, 1, 2) > 0 && headAtHalt({ graze: false }, 1, 2) === 0);
  assert.ok(peckAt(2.45, 0.9) > 0);

  driveToWater(beasts, { cx: 6, cz: 0, wx: 60, wz: 20, seed: 123 });
  const at = { x: beasts[0].ax, z: beasts[0].az, yaw: 0, speed: 0, travel: 0, head: 1, focus: undefined };
  trekToWater(beasts[0], at, { t: 0, dt: 0.1 }, false, 0.5);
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

test('crowd batches, herd renderer, visibility, and updater drive an end-to-end frame loop', async () => {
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
      registerCrowd(crowds, list, { tones, x: cx, z: cz, range, kind, beasts, space: sp, groundAt: () => 0 }),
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
    { tones: [0x884433, 0x446677], x: 0, z: 0, range: 120, kind: 'city', groundAt: () => 0 },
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
    if (!i) await herdSkins.herdsCast(); // the hens are cast from the first frame that asks for them, and drawn once they have come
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
  const releasedHerd = crowds[1].herd,
    { x } = camera.position;
  camera.position.x = x + 170;
  updater.updateCrowds();
  assert.equal(crowds[1].herd, releasedHerd, 'a herd just out of sight is kept');
  camera.position.x = x + 260;
  updater.updateCrowds();
  assert.equal(crowds[1].herd, null, 'one far behind lets its buffers go');
  herds.releaseHerd(releasedHerd);
  for (const mesh of releasedHerd.all) assert.equal(mesh.parent, null);
  batches.dropCrowdBatches();
  assert.equal(batches.poseTexture, null);
});

// A herd's level as its cast binds it: a beast of one point in one pose.
function onePose(from, most) {
  const body = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3)),
    table = bindPoseTable(packPoseTable([{ position: new Float32Array(3), normal: new Int8Array([0, 127, 0]) }]));
  return { body, table, rows: { rests: [[0, 1]], walk: [0, 0], low: null }, stride: 1, pace: 1, from, most, materials: null };
}

test('a herd released while its shaders warm is never added to the scene', async () => {
  const scene = new THREE.Scene(),
    level = onePose(1, 10),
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
});

test('a herd joins the scene only once its poses are on the card, and nothing of it shows until then', async () => {
  const scene = new THREE.Scene(),
    level = onePose(1, 10);
  let handed = null,
    done = null;
  const renderer = createHerdRenderer({
      scene,
      material: () => new THREE.MeshBasicMaterial(),
      herdPoses: () => [level],
      handOver: group => {
        handed = group;
        return new Promise(resolve => (done = resolve));
      },
    }),
    herd = renderer.raiseHerd({ list: [{}], beasts: { reach: 10 } });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(handed.visible, false);
  assert.deepEqual(handed.children, herd.all);
  assert.equal(scene.children.length, 0);
  done();
  await renderer.herdsRaised();
  assert.deepEqual(scene.children, herd.all);
});

test('of a herd whose finest level only so many may have, the nearest have it, whatever their place in the list', () => {
  const herds = createHerdRenderer({
      scene: new THREE.Scene(),
      material: () => new THREE.MeshBasicMaterial(),
      herdPoses: () => [onePose(0, 2), onePose(20, Infinity)],
    }),
    list = [9, 3, 12, 1, 7],
    herd = herds.raiseHerd({ list, beasts: { reach: 100 } }),
    beasts = list.map(() => ({ lod: -1 })),
    white = new THREE.Color(1, 1, 1),
    frame = far => {
      herds.herdBegin(herd);
      list.forEach((d, i) => {
        const gait = { seen: (d + far) ** 2, clock: 0, speed: 0, travel: 0, rest: 0, head: 0 };
        herds.herdBeast(herd, { x: 0, y: 0, z: 0, s: 1, ry: 0, rx: 0 }, gait, white, beasts[i]);
      });
      return beasts.map(beast => beast.lod).join();
    };
  frame(0);
  assert.equal(frame(0), '1,0,1,0,1');
  // drawing slowly off, the same two keep it
  for (let far = 0; far < 5; far += 0.1) assert.equal(frame(far), '1,0,1,0,1');
});

test("A world's own people, and createCrowdUpdater pose-texture handoff and upload", () => {
  const customLooks = [...DEFAULT_CROWD_LOOKS, ['ranger', { garb: 'leather', hairStyle: 'long', cloak: 0x334433, h: 1.25 }]];
  const rangerIndex = customLooks.length - 1;
  const rangerSkin = 0x303440;
  const rangerHair = 0xc8c4b8;
  const kinds = createKindList();
  defineKind(
    'people',
    'ranger',
    { looks: ['ranger'], bearer: 'fur bearer', palette: { skins: [rangerSkin], hair: [rangerHair] }, armed: true },
    { list: kinds },
  );
  defineKind('people', 'elf', { looks: ['elf'] }, { list: kinds });
  const first = (_i, _s, a) => a[0];
  const { dress } = createCrowdDresser({ looks: customLooks, kinds }),
    pickLook = (group, member, index, pick) => dress(group).lookOf(member, index, pick);
  assert.throws(() => pickLook({ kind: 'elf' }, {}, 0, first), /named "elf"/);
  assert.equal(defaultTroopRole({ kind: 'ranger' }, kinds), 'ready');
  assert.equal(defaultTroopRole({ kind: 'camp' }), 'wait');
  assert.throws(() => defaultTroopRole({ kind: 'ranger' }), /no people "ranger"/, 'the page itself was told of none');
  assert.equal(pickLook({ kind: 'ranger' }, { role: '' }, 0, first), rangerIndex);
  assert.equal(pickLook({ kind: 'ranger' }, { held: {} }, 0, first), 13);
  assert.equal(pickLook({ kind: 'camp' }, { held: {} }, 0, first), 11);
  assert.equal(pickLook({ kind: 'city' }, { role: 'carry' }, 0, first), 4);
  // a crowd of guards in the rangers' dress wears it, and a crowd registered with no uniform its own kind's
  assert.equal(pickLook({ kind: 'guard', uniform: 'ranger' }, { role: '' }, 0, first), rangerIndex);
  const registered = [];
  registerCrowd(registered, [{ ax: 0, az: 0, bx: 0, bz: 0 }], {
    tones: [0x665544],
    x: 0,
    z: 0,
    range: 50,
    kind: 'guard',
    uniform: 'ranger',
  });
  registerCrowd(registered, [{ ax: 0, az: 0, bx: 0, bz: 0 }], { tones: [0x665544], x: 0, z: 0, range: 50, kind: 'guard' });
  assert.equal(pickLook(registered[0], { role: '' }, 0, first), rangerIndex);
  assert.equal(pickLook(registered[1], { role: '' }, 0, first), 6);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.2, 500);
  camera.position.set(0, 2.2, 6);
  camera.lookAt(0, 1.2, 0);
  camera.updateMatrixWorld();

  const spaceKit = createSpaces({ id: 'world', ground: () => 0 });
  const crowds = [];
  const lookBuilder = createCrowdLookBuilder({ buildBody });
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
    kinds,
  });
  registerCrowd(crowds, [{ ax: 0, az: 0, bx: 4, bz: 0, sp: 1.2, ph: 0.4, s: 1 }], {
    tones: [0x506050],
    x: 0,
    z: 0,
    range: 120,
    kind: 'ranger',
    groundAt: () => 0,
  });
  registerCrowd(crowds, [{ ax: 1.2, az: 0.5, bx: 1.2, bz: 0.5, sp: 0, ph: 0.8, s: 1, role: 'sell' }], {
    tones: [0x705040],
    x: 0,
    z: 0,
    range: 120,
    kind: 'city',
    groundAt: () => 0,
  });
  crowds[0].bodyPlate = {};
  // a third, out of reach of the camera: in the texture, never posed
  registerCrowd(crowds, [{ ax: 900, az: 900, bx: 904, bz: 900, sp: 1.2, ph: 0.4, s: 1 }], {
    tones: [0x506050],
    x: 900,
    z: 900,
    range: 60,
    kind: 'city',
    groundAt: () => 0,
  });
  // a crew that walks only in the twilight
  registerCrowd(crowds, [{ ax: 6, az: 2, bx: 10, bz: 2, sp: 1.1, ph: 0.5, s: 1, twilight: true }], {
    tones: [0x605060],
    x: 8,
    z: 2,
    range: 120,
    kind: 'city',
    groundAt: () => 0,
  });
  batches.buildCrowdBatches([farCrowdFigure('distant'), farCrowdFigure('remote')], crowds);

  assert.equal(crowds[0].list[0].look, rangerIndex);
  assert.equal(batches.batches.variants[rangerIndex].tall, 1.25);
  assert.ok(Math.abs(crowds[0].list[0].stride - crowdStride(1.2, 1.25)) < 1e-9, 'stride stays a ground distance');
  const expectedSkin = new THREE.Color(rangerSkin);
  const expectedHair = new THREE.Color(rangerHair);
  const paletteOffset = (crowds[0].list[0].row * CROWD_POSE_WIDTH + CROWD_BONES * 3) * 4;
  const poseData = batches.poseTexture.image.data;
  // each their own shade of the kind's skin and hair (green: the ruddier have more red alone)
  const skinShade = poseData[paletteOffset + 5] / expectedSkin.g,
    hairShade = poseData[paletteOffset + 9] / expectedHair.g;
  assert.ok(skinShade > 0.8 && skinShade < 1.15, `skin ${skinShade}`);
  assert.ok(hairShade > 0.5 && hairShade < 1.4, `hair ${hairShade}`);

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
  elapsed += 0.05;
  updater.updateCrowds(true);
  const unseenScales = drawnScales(); // a member turning to step round another has the same scale but for its last bits
  assert.equal(unseenScales.length, nearScales.length, 'unseen steps still place the members');
  assert.ok(unseenScales.every((scale, i) => Math.abs(scale - nearScales[i]) < 1e-6));
  assert.equal(seenPoseTargets.length, 0, 'no bone transforms for an intermediate pose');
  assert.equal(texture.version, version, 'no intermediate upload');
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
  // Person 1 stands 8 m ahead in view (near at scale 1, medium at scale 0.5).
  registerCrowd(
    crowds,
    [
      { ax: 0, az: 5, bx: 0, bz: 5, sp: 0, ph: 0.1, s: 1, role: 'wait' },
      { ax: 0, az: -8, bx: 0, bz: -8, sp: 0, ph: 0.2, s: 1, role: 'wait' },
    ],
    { tones: [0x667788], x: 0, z: 0, range: 120, kind: 'city', groundAt: () => 0 },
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
  let maxLod = 3;
  let remoteScale = 1;
  let depthFirst = true;
  const updater = createCrowdUpdater({
    camera,
    getTime: () => 1,
    getShadowsEnabled: () => true,
    getLightDir: () => ({ x: 0, y: 0.2, z: 0.98 }),
    getSpace: () => spaceKit.worldSpace,
    getDetailScale: () => detailScale,
    getMaxLod: () => maxLod,
    getRemoteScale: () => remoteScale,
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

  // Scaling LOD down to 0.5 moves the 8 m in-view member from near to medium, and disabling depthFirst hides first.
  detailScale = 0.5;
  depthFirst = false;
  updater.updateCrowds();
  assert.equal(nearBatch.count, 0, 'scaled LOD demotes the 8 m member out of near');
  assert.equal(medBatch.count, 1, 'and promotes them into medium instead');
  assert.equal(medBatch.first.visible, false, 'depthFirst=false hides the depth-first prepass mesh');
  assert.equal(medBatch.mesh.visible, true, 'colour mesh still draws');

  // Capping maxLod to 1 demotes rigged members to light; capping to 0 + remoteScale 0.1 moves them to remote without dropping anyone.
  detailScale = 1;
  maxLod = 1;
  updater.updateCrowds();
  const [, , lightBatch] = batches.batches.variants[0].lod;
  assert.equal(nearBatch.count, 0, 'maxLod=1 keeps members out of near');
  assert.equal(medBatch.count, 0, 'maxLod=1 keeps members out of medium');
  assert.equal(lightBatch.count, 1, 'maxLod=1 places close in-view member in light');
  maxLod = 0;
  remoteScale = 0.1;
  camera.fov = 68;
  camera.position.z = 2.6; // a step back, past the ten metres where the remote walkers begin
  camera.updateProjectionMatrix();
  updater.updateCrowds();
  assert.equal(lightBatch.count, 0, 'maxLod=0 skips rigged tiers');
  assert.equal(batches.batches.remote.count, 1, 'remoteScale=0.1 promotes the member 10.6 m ahead into remote (>10 m)');
  assert.equal(batches.batches.distant.count, 1, 'the member behind stays in distant (<10 m)');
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
  registerCrowd(crowds, list, { tones: [0x667788], x: 0, z: 0, range: 120, kind: 'city', groundAt: () => 0 });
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

test('herd-only spaces settle and draw beasts when no human crowd variants exist', () => {
  const scene = new THREE.Scene(),
    crowds = [],
    drawn = [],
    plates = [];
  const spaceKit = createSpaces({ id: 'world', ground: () => 0 });
  const camera = new THREE.PerspectiveCamera(60, 1.5, 0.1, 300);
  camera.position.set(0, 1.8, 12);
  camera.lookAt(0, 1, 0);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  const beasts = [
    { ax: 0, az: 0, bx: 0, bz: 0, sp: 0, ph: 0.1, s: 0.95, yaw: 0, home: 0.2 },
    { ax: 2, az: 0, bx: 2, bz: 0, sp: 0, ph: 0.5, s: 1.05, yaw: 1, home: 0.8 },
  ];
  const group = registerCrowd(crowds, beasts, {
    tones: [0xd8c8b8],
    x: 0,
    z: 0,
    range: 120,
    kind: 'herd',
    groundAt: () => 0,
    beasts: { kind: 'goat' },
  });
  group.bodyPlate = { name: 'goats', x: 0, y: 0, z: 0, height: 0 };

  const batches = createCrowdBatches({
    scene,
    buildFigure: buildFig,
    buildCrowdLook: createCrowdLookBuilder({ buildBody }),
    crowdPose,
    pickLook: () => 0,
  });
  // No human crowds -> people === 0, so variants are all null.
  batches.buildCrowdBatches([], crowds);
  assert.equal(batches.batches.people, 0);
  assert.ok(batches.batches.variants.every(v => v === null));

  let away = 0;
  const updater = createCrowdUpdater({
    camera,
    getTime: () => 1,
    getShadowsEnabled: () => false,
    getLightDir: () => ({ x: 0, y: 0.2, z: 0.98 }),
    getSpace: () => spaceKit.worldSpace,
    crowds,
    batches,
    visibility: createCrowdVisibility(),
    alarms: createCrowdAlarms({ steer: spaceKit.steer }),
    crowdPose,
    getAwayShare: () => away,
    onMemberSeen: (plate, x, y, z, h) => plates.push([plate.name, x, y, z, h]),
    herds: {
      orderHerd() {},
      raiseHerd: c => ({ peck: false, group: c }),
      releaseHerd: () => null,
      herdBegin() {},
      herdBeast: (_h, place) => {
        drawn.push([place.x, place.z]);
        return 0;
      },
      herdEnd() {},
    },
  });

  // Initial settle (out === -1) and body-plate height must not crash on null variants[0].
  updater.updateCrowds();
  assert.equal(drawn.length, 2, 'both beasts draw once settled in a herd-only space');
  assert.equal(plates.length, 2, 'body-plate callback receives finite beast height');
  assert.ok(plates.every(([, , , , h]) => Number.isFinite(h) && h > 0));

  // Visibility transition when already settled (out === 1, in camera view -> stays visible until out of view).
  away = 0.5;
  drawn.length = 0;
  updater.updateCrowds();
  assert.equal(drawn.length, 2, 'in-view beast stays visible instead of popping out or crashing on null variant');

  // Turn camera away so the unwanted beast settles out cleanly, then turn back to confirm only the remaining beast draws.
  camera.position.set(0, 1.8, -40);
  camera.lookAt(0, 1, -100);
  camera.updateMatrixWorld();
  drawn.length = 0;
  updater.updateCrowds();
  assert.deepEqual(
    group.list.map(g => g.out),
    [0, 1],
    'out-of-view unwanted beast settles out cleanly',
  );
  camera.position.set(0, 1.8, 12);
  camera.lookAt(0, 1, 0);
  camera.updateMatrixWorld();
  drawn.length = 0;
  updater.updateCrowds();
  assert.equal(drawn.length, 1, 'only the wanted beast draws once camera looks back');
  batches.dropCrowdBatches();
});

test('hours are kept by name: a crowd keeps its own, a member another besides, and each name is asked for once a frame', () => {
  const asked = [];
  const shares = { '': 0.2, market: 0.5, feast: 1 };
  const away = createHoursAway(name => (asked.push(name), shares[name]));
  for (const frame of [1, 2]) {
    away.begin();
    for (let i = 0; i < 3; i++) for (const name in shares) assert.equal(away.awayOf(name), shares[name]);
    assert.equal(asked.length, frame * 3);
  }
  const seller = new CrowdFigure({ role: 'sell', ph: 2 });
  assert.equal(seller.hours, 'market');
  assert.equal(seller.hoursRank, (2 * 0.618034) % 1);
  assert.equal(new CrowdFigure({ role: 'talk', ph: 2 }).hours, '');
  assert.equal(new CrowdFigure({ role: 'sell', hours: 'feast' }).hours, 'feast', 'a world names the hours of its own feast');
  assert.equal(new CrowdFigure({ role: 'sell', hours: '' }).hours, '');
});

test('figurePlace stands a figure where it is drawn: at its routine, moved by the share of its walk to water', () => {
  const grazing = { ax: 10, az: 20, lead: 0.5, trips: 2, wx: 100, wz: -40 };
  assert.deepEqual(figurePlace(grazing, 0), { x: 10, z: 20, homeX: 10, homeZ: 20 });
  assert.deepEqual(
    figurePlace(grazing, 0, () => 0.5),
    { x: 60, z: 0, homeX: 10, homeZ: 20 },
  );
  assert.deepEqual(
    figurePlace({ ax: 1, az: 2 }, 0, () => 1),
    { x: 1, z: 2, homeX: 1, homeZ: 2 },
    'no water, no walk',
  );
});

test('a grazing beast laid out about its camp walks at the camp when the camp is moved', async () => {
  const { followRoutine } = await import('../motion/crowds/crowd-routine.js');
  const { movedWalker } = await import('../motion/crowds/crowd-stander.js');
  let n = 0;
  const own = penRound(() => (n = (n + 0.37) % 1), [5, -7, 0, 1, 0], 4),
    moved = movedWalker(own, 3000, -400),
    a = {},
    b = {};
  for (const t of [0, 20, 90]) {
    followRoutine(own, t, a);
    followRoutine(moved, t, b);
    assert.ok(Math.abs(b.x - a.x - 3000) < 1e-6 && Math.abs(b.z - a.z + 400) < 1e-6, `at ${t} s`);
  }
});

test("a creature of a world's own goes about its streets, and one that no row sends there is refused", () => {
  const kinds = createKindList(),
    crowds = [];
  defineKind('creature', 'fox', { street: { ...STREET_BEAST_KINDS.dog, heel: undefined, tints: [0xc8703a] } }, { list: kinds });
  defineKind('creature', 'mammoth', { title: 'Mammoth' }, { list: kinds });
  const beasts = createStreetBeasts({
      kinds,
      herdLook: (build, coat, { levels }) => ({ build, coat, levels }),
      addCrowd: (list, tints, _x, _z, _range, kind, look) => crowds.push({ n: list.length, tints, kind, look }),
    }),
    folk = [{ sp: 1.2, len: 30, ax: 0, az: 0, dx: 30, dz: 0, bx: 30, bz: 0 }];
  beasts.streetBeasts(folk, mulberry32(4), { fox: 3, dog: 0, cat: 2 }, 0, 0, 100, 'world');
  assert.deepEqual(
    crowds.map(({ n, tints: [tint] }) => [n, tint]),
    [
      [3, 0xc8703a],
      [2, STREET_BEAST_KINDS.cat.tints[0]],
    ],
  );
  assert.equal(streetBeast('dog', kinds), STREET_BEAST_KINDS.dog);
  assert.throws(() => beasts.streetBeasts(folk, mulberry32(4), { foxx: 1 }, 0, 0, 100, 'world'), /No creature "foxx".*"fox"/);
  assert.throws(() => beasts.beastsAbout('mammoth', [[0, 0, 1, 2]], mulberry32(4), 0, 0, 100, 'world'), /has no `street`/);
  assert.throws(() => streetBeast('fox'), /No creature "fox"/, 'a page with two worlds keeps their creatures apart');
});
