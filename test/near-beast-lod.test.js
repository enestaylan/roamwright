import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { NO_ANIMAL_OPTIONS } from '../geometry/animals/animal-options.js';
import { horseBodyOf, horseGeometry, horseParts } from '../geometry/animals/animal-horse-body.js';
import { HORSE_BUILDS, horseBuild } from '../geometry/animals/horse-breeds.js';
import { horsePlan } from '../geometry/animals/horse-anatomy.js';
import { headFrame } from '../geometry/animals/horse-landmarks.js';
import { bridle } from '../geometry/animals/animal-horse-bridle.js';
import { tackUp } from '../geometry/animals/animal-horse-tack.js';
import { GB } from '../geometry/builder/builder.js';
import { C } from '../geometry/builder/primitives.js';
import { cattleBodyOf } from '../geometry/animals/cattle-body.js';
import { cattleBuild } from '../geometry/animals/cattle-breeds.js';
import { breedOf } from '../geometry/animals/animal-canine-breeds.js';
import { sealAtOnce, SEALS } from '../geometry/animals/seal-body.js';
import { birdBody } from '../geometry/animals/bird-body.js';
import { birdFrame } from '../geometry/animals/bird-frame.js';
import { BIRD_KINDS } from '../geometry/animals/bird-kinds.js';
import { herdArrays } from '../rendering/animals/animal-herd-cast.js';
import { stillHorsesWork } from '../rendering/animals/animal-horse-still.js';
import { troopArrays } from '../rendering/animals/animal-troop-cast.js';
import { STREET_BEAST_KINDS } from '../motion/herds/crowd-beasts.js';
import { planHerdRun } from '../motion/herds/herd-run.js';
import { runArrays, runFigure } from '../rendering/animals/animal-run-cast.js';
import { HORSE_HERD, stockHerd } from '../rendering/animals/crowd-herd.js';
import { createLivestockCache } from '../rendering/animals/farm-livestock.js';
import { canineStrideSteps } from '../rendering/animals/flier-carpet.js';
import { canineBodyOf } from '../geometry/animals/canine-body.js';
import { createFrameBeasts } from '../rendering/animals/frame-beasts.js';
import { bindRunLook } from '../rendering/animals/herd-run-poses.js';
import { createHerdRunRenderer } from '../rendering/animals/herd-run.js';
import { beastSkins, createStaticBeastLod, standBeastLines } from '../rendering/animals/static-beast-lod.js';
import { createTroopMounts } from '../rendering/people/troop-mounts.js';
import { atOnce } from '../runtime/frames/in-steps.js';
import { drawnLight, middleSkinFaults } from '../tools/drawn-light.mjs';

const FLIER_LIMIT_DEG = 40, // the most that neighbouring normals may differ on the trunk of a bird or a winged beast
  SEAL_LIGHT = { mean: 8, most: 66 }; // a seal's far skin, drawn from 14 m

function edgeAngleDeg(nor, u, v) {
  const ux = nor[u * 3],
    uy = nor[u * 3 + 1],
    uz = nor[u * 3 + 2],
    vx = nor[v * 3],
    vy = nor[v * 3 + 1],
    vz = nor[v * 3 + 2],
    ul = Math.hypot(ux, uy, uz),
    vl = Math.hypot(vx, vy, vz);
  if (ul < 1e-6 || vl < 1e-6) return 0;
  return (Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy + uz * vz) / (ul * vl)))) * 180) / Math.PI;
}

function maxEdgeDeg(position, normal, index, accept) {
  const nTri = index ? index.length / 3 : position.length / 9;
  let worst = 0;
  for (let t = 0; t < nTri; t++) {
    const a = index ? index[t * 3] : t * 3,
      b = index ? index[t * 3 + 1] : t * 3 + 1,
      c = index ? index[t * 3 + 2] : t * 3 + 2;
    if (accept && !(accept(position, a) && accept(position, b) && accept(position, c))) continue;
    for (const [u, v] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const deg = edgeAngleDeg(normal, u, v);
      if (deg > worst) worst = deg;
    }
  }
  return worst;
}

function backfacingCount(pos, nor, idx) {
  const nTri = idx ? idx.length / 3 : pos.length / 9;
  let back = 0;
  for (let t = 0; t < nTri; t++) {
    const a = idx ? idx[t * 3] : t * 3,
      b = idx ? idx[t * 3 + 1] : t * 3 + 1,
      c = idx ? idx[t * 3 + 2] : t * 3 + 2,
      ux = pos[b * 3] - pos[a * 3],
      uy = pos[b * 3 + 1] - pos[a * 3 + 1],
      uz = pos[b * 3 + 2] - pos[a * 3 + 2],
      vx = pos[c * 3] - pos[a * 3],
      vy = pos[c * 3 + 1] - pos[a * 3 + 1],
      vz = pos[c * 3 + 2] - pos[a * 3 + 2],
      fx = uy * vz - uz * vy,
      fy = uz * vx - ux * vz,
      fz = ux * vy - uy * vx,
      nx = nor[a * 3] + nor[b * 3] + nor[c * 3],
      ny = nor[a * 3 + 1] + nor[b * 3 + 1] + nor[c * 3 + 1],
      nz = nor[a * 3 + 2] + nor[b * 3 + 2] + nor[c * 3 + 2];
    if (fx * nx + fy * ny + fz * nz < 0) back++;
  }
  return back;
}

// A mesh of a host's beasts that shows some in the skin with every hair.
const isFinest = mesh => mesh.visible && mesh.geometry.index?.count / 3 > 10000;

test('troop mounts draw nearest beasts with the full-body q=2 skin within near distance, capped and with hysteresis', async () => {
  const camera = { position: { x: 0, y: 2, z: 0 } };
  let limit = 4;
  const pending = [],
    mounts = createTroopMounts({
      camera,
      finestDistance: 12,
      finestLimit: () => limit,
      run: (_name, spec) =>
        new Promise(resolve => {
          pending.push(() => resolve(troopArrays(spec)));
        }),
      material: () => new THREE.MeshStandardMaterial({ vertexColors: true }),
    });
  const flushWork = async () => {
    while (pending.length) pending.shift()();
    await new Promise(r => setTimeout(r, 0));
  };
  const orderP = mounts.orderBeasts();
  await flushWork();
  await orderP;
  const group = new THREE.Group(),
    host = mounts.makeMounts(group, 10),
    tint = new THREE.Color(1, 1, 1);

  // Trigger lazy q=2 cast by placing beasts near: middle skin must stand in while the worker cast is still in flight.
  host.begin(0);
  for (let i = 0; i < 6; i++) host.horse(0, 0, 2 + i * 1.5, 0, 0, 0, 0, 1, false, true, i);
  host.end();
  assert.equal(group.children.filter(isFinest).length, 0, 'middle skin stands in without blocking while q=2 worker cast is pending');

  // Complete the worker q=2 cast and re-frame.
  await flushWork();
  host.begin(0);
  for (let i = 0; i < 6; i++) host.horse(0, 0, 2 + i * 1.5, 0, 0, 0, 0, 1, false, true, i);
  host.end();

  const nearMeshes = group.children.filter(isFinest);
  assert.equal(nearMeshes.length, 1, 'all near q=2 horses share one draw');
  assert.equal(nearMeshes[0].count, 4, 'nearest 4 horses win q=2 when finestLimit is 4');
  assert.ok(nearMeshes[0].geometry.index.count / 3 > 12000, 'q=2 near mesh carries full-body triangle detail');

  // Hysteresis: move beast 0 out to 13 m (inside 12 * 1.15 = 13.8 m) — it must stay on q=2.
  host.begin(0);
  host.horse(0, 0, 13, 0, 0, 0, 0, 1, false, true, 0);
  host.end();
  assert.equal(nearMeshes[0].count, 1, 'hysteresis keeps a beast on q=2 inside 12..13.8 m');

  // Move beast 0 past 14.5 m — it steps down to middle skin.
  host.begin(0);
  host.horse(0, 0, 14.5, 0, 0, 0, 0, 1, false, true, 0);
  host.end();
  assert.equal(nearMeshes[0].visible, false, 'past hysteresis band the beast steps down from q=2');

  // Dynamic limit increase (Medium 4 -> High 8): all 6 near horses now win q=2.
  limit = 8;
  host.begin(0);
  for (let i = 0; i < 6; i++) host.horse(0, 0, 2 + i * 1.5, 0, 0, 0, 0, 1, false, true, i);
  host.end();
  assert.equal(nearMeshes[0].count, 6, 'raising finestLimit admits all 6 near horses to q=2');

  // Oxen within 12 m also get the full-body q=2 skin.
  const herdGroup = new THREE.Group(),
    herd = mounts.makeHerd(herdGroup, 4);
  herd.begin(0);
  herd.beast(0, 0, 4, 0, 0, 0, tint, 1, true, 0);
  herd.end();
  await flushWork();
  herd.begin(0);
  herd.beast(0, 0, 4, 0, 0, 0, tint, 1, true, 0);
  herd.end();
  const oxNear = herdGroup.children.filter(isFinest);
  assert.equal(oxNear.length, 1, 'near wagon ox draws from the q=2 mesh');
  assert.ok(oxNear[0].geometry.index.count / 3 > 10000, 'q=2 ox carries full-body triangle detail');
});

test('static beast LOD promotes nearest beasts within 12 m with shared cap, hysteresis and zero unchanged uploads', async () => {
  const camera = { position: new THREE.Vector3(0, 1.7, 0) },
    nearGeo = new THREE.BoxGeometry(1, 1, 1),
    midGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5),
    farGeo = new THREE.BoxGeometry(0.2, 0.2, 0.2),
    mat = new THREE.MeshStandardMaterial(),
    mAt = z => new THREE.Matrix4().makeTranslation(0, 0, z),
    lod = createStaticBeastLod({
      groups: [
        { matrices: [mAt(3), mAt(7), mAt(25)], material: mat, near: () => Promise.resolve(nearGeo), mid: midGeo, far: farGeo },
        { matrices: [mAt(4), mAt(8), mAt(30)], material: mat, near: () => Promise.resolve(nearGeo), mid: midGeo, far: farGeo },
      ],
      camera,
      finestDistance: 12,
      finestLimit: 3,
      midRange: 100,
      farRange: 400,
    });
  lod.update();
  await new Promise(r => setTimeout(r, 10));
  lod.update();
  assert.equal(lod.nearCount(), 3, 'shared nearest-K cap picks 3 closest across both coat groups (3 m, 4 m, 7 m)');
  const nearMeshes = lod.group.children.filter(m => m.geometry === nearGeo && m.visible);
  assert.equal(
    nearMeshes.reduce((s, m) => s + m.count, 0),
    3,
  );
  // A camera that looks away draws none of them; one that looks at them draws all.
  const eye = new THREE.PerspectiveCamera(60, 1, 0.1, 500),
    inView = () => {
      eye.updateMatrixWorld(true);
      const view = new THREE.Frustum().setFromProjectionMatrix(
        new THREE.Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse),
      );
      return lod.group.children.filter(m => m.visible && (!m.frustumCulled || view.intersectsObject(m))).length;
    };
  lod.group.updateMatrixWorld(true);
  eye.position.set(0, 1.7, -10); // looks down -z, the beasts stand at its back
  assert.equal(inView(), 0, 'beasts behind the eye are not drawn');
  eye.rotation.y = Math.PI;
  assert.equal(inView(), lod.group.children.filter(m => m.visible).length, 'beasts before the eye are');
  // Second update at same camera position uploads nothing.
  const versions = lod.group.children.map(m => m.instanceMatrix.version);
  lod.update();
  assert.deepEqual(
    lod.group.children.map(m => m.instanceMatrix.version),
    versions,
    'unchanged camera triggers zero matrix uploads',
  );
  // Stepping slightly beyond 12 m (13 m) keeps held beasts via hysteresis.
  camera.position.z = -9.5; // beast at z=3 is now 12.5 m away
  lod.update();
  assert.ok(lod.nearCount() >= 1, 'hysteresis holds beast at 12.5 m on near skin');
  lod.dispose();
});

test('a near skin that cannot be made is ordered once, and the middle skin stays', async () => {
  let orders = 0;
  const midGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5),
    lod = createStaticBeastLod({
      groups: [
        {
          matrices: [new THREE.Matrix4().makeTranslation(0, 0, 3)],
          material: new THREE.MeshStandardMaterial(),
          near: () => {
            orders++;
            return Promise.reject(new Error('no worker'));
          },
          mid: midGeo,
        },
      ],
      camera: { position: new THREE.Vector3(0, 1.7, 0) },
    });
  for (let frame = 0; frame < 4; frame++) {
    lod.update();
    await new Promise(r => setTimeout(r, 1));
  }
  assert.equal(orders, 1);
  assert.equal(lod.nearCount(), 0);
  assert.ok(lod.group.children.some(m => m.geometry === midGeo && m.visible && m.count === 1));
  lod.dispose();
});

test('every engine herd, pack, carpet, frame-beast and still-beast preset uses its nearest skin within near distance', async () => {
  // Herd presets: horses, stock (cow, ox, sheep, goat, bison, camel), street dogs & cats
  assert.equal(HORSE_HERD.levels[0].skin, 2, 'HORSE_HERD uses finest skin=2 at 0 m');
  for (const kind of ['cow', 'ox', 'sheep', 'goat', 'bison', 'camel']) {
    const preset = stockHerd(kind);
    assert.equal(preset.levels[0].skin, 2, `stockHerd(${kind}) uses finest skin=2 at 0 m`);
  }
  assert.equal(STREET_BEAST_KINDS.dog.levels[0].skin, 2, 'street dogs use finest skin=2 within 5 m');
  assert.equal(STREET_BEAST_KINDS.cat.levels[0].skin, 2, 'street cats use finest skin=2 within 4 m');
  assert.equal(STREET_BEAST_KINDS.hen.levels[0].skin, 0, 'hens use full near skin=0 at 0 m');

  // Verify street dog herdArrays casts full near skin larger than middle skin
  const dogHerd = herdArrays({
    build: 'dog',
    coat: 'streetDog',
    look: STREET_BEAST_KINDS.dog.look,
    size: 0.355,
    speed: STREET_BEAST_KINDS.dog.speed,
    moments: 4,
    rests: ['sniff'],
    levels: STREET_BEAST_KINDS.dog.levels,
  });
  assert.ok(dogHerd.levels[0].aTag.length > dogHerd.levels[1].aTag.length * 2, 'street dog level 0 is full q=2 skin');

  // Default still horses & livestock use lod=2
  const stillHorse = horseGeometry(0x6a4630);
  assert.ok(
    (stillHorse.index ? stillHorse.index.count : stillHorse.attributes.position.count) / 3 > 12000,
    'horseGeometry defaults to q=2',
  );
  const stock = createLivestockCache(),
    oxGeo = await stock.cattleGeometry(false, undefined, 'ox');
  assert.ok((oxGeo.index ? oxGeo.index.count : oxGeo.attributes.position.count) / 3 > 10000, 'cattleGeometry defaults to lod=2');
  const campSet = atOnce(stillHorsesWork());
  assert.ok(typeof campSet.standing === 'function' && typeof campSet.fallen === 'function');

  // Frame beasts: nearest K within levels[1].from win level 0 with hysteresis
  const camera = { position: { x: 0, z: 0 } },
    g0 = new THREE.BoxGeometry(1, 1, 1),
    g1 = new THREE.BoxGeometry(0.5, 0.5, 0.5),
    makeBeasts = createFrameBeasts({
      camera,
      material: () => new THREE.MeshStandardMaterial(),
      levels: [
        { stand: g0, walk: [], stride: 2, from: 0, most: 2 },
        { stand: g1, walk: [], stride: 2, from: 12 },
      ],
    }),
    grp = new THREE.Group(),
    fb = makeBeasts(grp, 6);
  await Promise.resolve();
  const white = new THREE.Color(1, 1, 1);
  fb.begin(0);
  fb.beast(0, 0, 10, 0, 0, 0, white, 1, true, 0);
  fb.beast(0, 0, 3, 0, 0, 0, white, 1, true, 1);
  fb.beast(0, 0, 6, 0, 0, 0, white, 1, true, 2);
  fb.end();
  const lvl0 = grp.children.filter(m => m.geometry.index === g0.index && m.visible),
    lvl1 = grp.children.filter(m => m.geometry.index === g1.index && m.visible);
  assert.equal(lvl0[0].count, 2, 'frame beasts cap nearest level to most=2');
  assert.equal(lvl1[0].count, 1, 'overflow beast falls back cleanly to level 1');

  // Herd run: closer beast evicts farther held full figure instead of starving
  const input = {
      build: 'horse',
      coat: 0x6e6c68,
      paces: [
        [2, 4],
        [10, 4],
      ],
      cues: [
        { kind: 'buck', speed: 6, seconds: 0.9, moments: 2 },
        { kind: 'toss', speed: 10, seconds: 0.8, moments: 2 },
      ],
      levels: [
        { skin: 0, from: 0, most: 8 },
        { skin: 1, cell: 0.15, from: 20 },
      ],
      figure: true,
    },
    arrays = runArrays(input),
    look = bindRunLook(arrays),
    mat = new THREE.MeshBasicMaterial(),
    run = planHerdRun({
      seed: 7,
      centre: [0, 0],
      ring: { inner: 30, ranks: 2, rankGap: 4.5, spacing: 2.2, foalRoom: 1.2 },
      from: [{ bearing: 0, pull: 1 }],
      start: 100,
      haltAt: 10,
      pace: [10, 13],
    }),
    grown = { look, size: 1, spread: 0, figure: share => runFigure(arrays, input, mat, undefined, share) },
    herd = createHerdRunRenderer({ run, looks: [grown, grown, grown], material: mat, ground: () => 0, figures: 2, figureReach: 25 });
  // Stand beside beast 0 first so 2 beasts take the 2 figure slots; then move to opposite side of ring near beast 40 (still < 25*1.15 from beast 0? Place eye 22 m from beast 0 and 2 m from a closer beast).
  herd.update(15, 1 / 60, { x: 0, z: 0 });
  const b0 = { x: herd.state.x[0], z: herd.state.z[0] };
  herd.update(15.1, 1 / 60, b0);
  assert.equal(herd.figuresShown(), 2);
  // Pick a beast ~18 m from b0 (so b0 is still inside 25*1.15 = 28.75 m!) and move eye directly onto it.
  let target = -1;
  for (let i = 1; i < run.adults; i++) {
    const d = Math.hypot(herd.state.x[i] - b0.x, herd.state.z[i] - b0.z);
    if (d > 14 && d < 22) {
      target = i;
      break;
    }
  }
  assert.ok(target >= 0);
  const eye2 = { x: herd.state.x[target], z: herd.state.z[target] };
  herd.update(15.2, 1 / 60, eye2);
  // Confirm one of the two visible SkinnedMesh figures stands at `eye2` (evicted the farther held beast).
  const livePos = herd.group.children
    .filter(m => m.isSkinnedMesh && m.visible)
    .map(m => Math.hypot(m.position.x - eye2.x, m.position.z - eye2.z));
  assert.ok(
    Math.min(...livePos) < 0.2,
    `closer beast at target evicted farther held figure (min dist ${Math.min(...livePos).toFixed(2)} m)`,
  );
  herd.dispose();

  // Rat carpet uses full near q=2 skin at level 0
  const carpet = atOnce(canineStrideSteps({ look: { breed: 'rat' }, material: new THREE.MeshBasicMaterial() }));
  assert.ok(
    carpet.levels[0][0].attributes.position.count > carpet.levels[1][0].attributes.position.count,
    'rat carpet near level uses full q=2 skin',
  );
});

test('every species is lit alike in its middle skin and its near one, fliers are smooth, and no tack faces inwards', () => {
  const hPlan = horsePlan(horseBuild('horse'));

  // Bridle & tack strap winding: zero backfacing triangles across q=0, 1, 2; bridle straps present whenever bit ring is drawn
  const ridingBuild = horseBuild('horse'),
    head = headFrame(hPlan.landmarks, ridingBuild);
  for (const q of [0, 1, 2]) {
    const bb = new GB();
    bb.sk = [];
    bb.sk2 = [];
    bb.skw = [];
    bb.tg = [];
    bridle(bb, hPlan.field, head, ridingBuild.head, q);
    const bridleParts = bb.parts(true);
    assert.equal(
      backfacingCount(bridleParts.position, bridleParts.normal, bridleParts.index),
      0,
      `bridle q=${q} has zero backfacing triangles`,
    );
    if (q > 0)
      assert.ok(bridleParts.position.length / 9 >= 200, `bridle q=${q} includes full cheekpiece/brow/nose straps alongside bit rings`);
    const tb = new GB();
    tb.sk = [];
    tb.sk2 = [];
    tb.skw = [];
    tb.tg = [];
    tackUp(tb, { field: hPlan.field, landmarks: hPlan.landmarks, build: ridingBuild, cloth: C(0x6a2a26), detail: q, head });
    const tackParts = tb.parts(true);
    assert.equal(backfacingCount(tackParts.position, tackParts.normal, tackParts.index), 0, `tackUp q=${q} has zero backfacing triangles`);
  }

  // Every sculpted species as it is drawn, from the engine's own body stores: thinned from its own net, and from the near skin it is worn beside
  const checks = [];
  const measure = (name, body) => assert.deepEqual(middleSkinFaults(body), [], name);
  for (const build of Object.keys(HORSE_BUILDS)) measure(`horse:${build}`, horseBodyOf(horseBuild(build)));
  for (const build of ['cow', 'ox', 'sheep', 'goat', 'reindeer', 'bison', 'camel'])
    measure(`cattle:${build}`, cattleBodyOf(cattleBuild(build, NO_ANIMAL_OPTIONS)));
  for (const breed of ['wolf', 'hound', 'streetDog', 'jackal', 'arcticFox', 'cat', 'tiger', 'bear', 'boar', 'rat', 'ape'])
    measure(`beast:${breed}`, canineBodyOf(breedOf({ breed })));
  for (const kind of Object.keys(SEALS)) {
    const [far, near] = sealAtOnce({ kind }),
      { mean, most } = drawnLight(far, near);
    assert.ok(mean <= SEAL_LIGHT.mean && most <= SEAL_LIGHT.most, `seal ${kind}: ${JSON.stringify({ mean, most })}`);
  }
  // Feathered birds: smooth analytical normals on body trunk
  for (const name of Object.keys(BIRD_KINDS)) {
    const kind = BIRD_KINDS[name],
      frame = birdFrame(kind),
      b = birdBody(kind, 1),
      zLo = frame.rear + 0.05 * frame.trunk,
      zHi = frame.front + 0.05 * frame.trunk,
      skinIdx = b.index.subarray(0, 13 * 18 * 2 * 3);
    checks.push([`bird:${name}`, maxEdgeDeg(b.position, b.normal, skinIdx, (p, i) => p[i * 3 + 2] >= zLo && p[i * 3 + 2] <= zHi)]);
  }

  for (const [species, deg] of checks) {
    assert.ok(deg <= FLIER_LIMIT_DEG, `${species}: trunk max neighbour-normal angle ${deg.toFixed(1)}° exceeds ${FLIER_LIMIT_DEG}°`);
  }

  // Also verify horseParts q=1 preserves mane & hoof detail
  const hp1 = horseParts(0x8a7a64, { cloth: 0x6a2a26, tack: true, build: horseBuild('horse'), detail: 1 });
  assert.ok(
    hp1.position.length / 9 <= 8400 && hp1.position.length / 9 >= 4200,
    'saddled horse q=1 stays inside budget while keeping mane, bridle and hooves',
  );
});

test('beasts stand at their lines once their middle and far skins have come, the near one asked for when they are looked at', async () => {
  const asked = [],
    skins = [0, 1, 2].map(() => new THREE.BoxGeometry(1, 1, 1)),
    coat = beastSkins(lod => {
      asked.push(lod);
      return Promise.resolve(skins[lod]);
    }),
    camera = { position: new THREE.Vector3(0, 1.7, 300) },
    parent = new THREE.Group();
  assert.deepEqual(asked, [1, 0], 'asked for before the place is built');
  const matrices = [2, 5].map(z => new THREE.Matrix4().makeTranslation(0, 0, z)),
    lines = await standBeastLines({ groups: [{ matrices, material: new THREE.MeshStandardMaterial(), ...coat }], camera, parent }),
    seen = () => lines.group.children.filter(mesh => mesh.visible).map(mesh => skins.indexOf(mesh.geometry));
  assert.equal(parent.children[0], lines.group);
  assert.deepEqual([seen(), asked], [[0], [1, 0]], 'the far skin, chosen already');
  camera.position.z = 0;
  for (let frame = 0; frame < 3; frame++) {
    lines.update();
    await new Promise(settled => setTimeout(settled, 1));
  }
  assert.deepEqual(asked, [1, 0, 2]);
  assert.equal(lines.nearCount(), 2);
  lines.dispose();
});
