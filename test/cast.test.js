import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createHash } from '../math/numbers/random.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';
import {
  actorNameSeed,
  atRest,
  createCastActor,
  homesOf,
  homeOnFrame,
  isActorInPlay,
  normalizeSeat,
  placeActorAtHome,
  placeCastActor,
  settleCastPose,
} from '../motion/films/cast-actors.js';
import { createCastManager } from '../motion/films/cast-manager.js';
import { POSE_HIPS, POSE_LIE, takePose } from '../motion/bodies/figure-pose-table.js';
import { FAR_BODY, NEAR_BODY } from '../runtime/workers/figure-orders.js';
import { createCastStage, createStandIn, uploadCastMeshes, warmFigureShaders } from '../rendering/films/cast-stage.js';
import { FIGURE_HEIGHT, RIDER, createFigureAssembler, createFigureBuilder, geometryOf, rigHorseAtOnce } from '../index.js';

test('actorNameSeed is deterministic and unsigned 32-bit', () => {
  const a = actorNameSeed('warden');
  const b = actorNameSeed('warden');
  const c = actorNameSeed('courier');
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.ok(a >= 0 && a <= 0xffffffff);
});

test('homesOf normalizes missing, single, and multi-home definitions', () => {
  assert.deepEqual(homesOf({}), []);
  assert.deepEqual(homesOf({ home: { at: 'square', d: [1, 2] } }), [{ at: 'square', d: [1, 2] }]);
  assert.equal(
    homesOf({
      home: [
        { at: 'a', d: [0, 0] },
        { in: 'hall', d: [1, 1] },
      ],
    }).length,
    2,
  );
});

test('createCastActor initializes monomorphic actor built on figureActor', () => {
  const standIn = createStandIn({ kind: 'human', h: 1.1, horse: true });
  assert.equal(standIn.kind, 'human');
  assert.ok(Math.abs(standIn.height - (FIGURE_HEIGHT * 1.1 + RIDER)) < 1e-9);
  const actor = createCastActor('scout', { look: { h: 1.1 } }, standIn, 3, { hash: createHash(7), defaultRange: 10 });
  assert.equal(actor.id, 'scout');
  assert.equal(actor.built, false);
  assert.equal(actor.active, false);
  assert.equal(actor.range, 10);
  assert.equal(actor.cur.length, 9);
  assert.equal(actor.joints.length, 8);
  assert.equal(Number.isNaN(actor.turn), true);
});

test('a stand-in, a headless cast and the built figure report one height, so nothing moves when the body comes', () => {
  const material = new THREE.MeshStandardMaterial(),
    { buildBody } = createFigureBuilder(),
    { assembleFigure } = createFigureAssembler({
      material,
      mount: () => rigHorseAtOnce(material, { hex: 0x6a4a30, cloth: 0x6a2a26, tack: true, build: 'horse', marked: true, detail: [2, 0] }),
    }),
    geo = body => ({ ...body, geo: geometryOf(body.parts) }),
    looks = [
      { garb: 'tunic', h: 1, w: 1 },
      { garb: 'tunic', h: 0.92, w: 0.95 },
      { garb: 'tunic', h: 1.18, w: 1, horse: 0x6a4a30 },
    ],
    headless = createCastManager({
      camera: new THREE.PerspectiveCamera(),
      getElapsed: () => 0,
      hash: createHash(3),
      motion: {
        applyActorLinks: () => {},
        clearActorLinks: () => {},
        faceTo: () => {},
        newMove: () => null,
        poseActor: () => {},
        setAfoot: () => {},
        takePose: () => {},
        travel: () => {},
      },
    });
  headless.buildActors(Object.fromEntries(looks.map((look, i) => ['one' + i, { look }])));
  for (const [i, look] of looks.entries()) {
    const figure = assembleFigure(look, 'human', geo(buildBody(look, 7, 1)), geo(buildBody(look, 7, 0))),
      staged = createStandIn(look),
      bare = headless.actors['one' + i];
    assert.ok(Math.abs(figure.height - (FIGURE_HEIGHT * look.h + (look.horse ? RIDER : 0))) < 1e-9, `the figure: ${figure.height}`);
    assert.ok(Math.abs(staged.height - figure.height) < 1e-9, `the stand-in: ${staged.height}`);
    assert.ok(Math.abs(bare.height - figure.height) < 1e-9, `the headless cast's: ${bare.height}`);
    assert.ok(Math.abs(staged.group.scale.y - figure.group.scale.y) < 1e-9, "and each stands at the figure's scale");
    assert.ok(Math.abs(bare.group.scale.y - figure.group.scale.y) < 1e-9);
  }
});

test('releasing a home space stands its actors down and lets their figures go, and no other home’s', () => {
  const cast = createCastManager({
    camera: new THREE.PerspectiveCamera(),
    getElapsed: () => 0,
    getSpace: () => ({ origin: { x: 4, z: 8 }, ground: () => 2 }),
    resolvePlace: key => ({ fountain: { x: 30, z: -15 } })[key],
    isSpaceBuilt: () => true,
    motion: {
      applyActorLinks: () => {},
      clearActorLinks: () => {},
      faceTo: () => {},
      newMove: () => null,
      poseActor: () => {},
      setAfoot: () => {},
      takePose: () => {},
      travel: () => {},
    },
  });
  cast.buildActors({
    keeper: { look: {}, home: { in: 'hall', d: [1, 1] } },
    gardener: { look: {}, home: { in: 'yard', at: 'fountain', d: [2, 3], look: [5, 3], y: 0.5 } },
  });
  const actor = cast.actors.keeper;
  cast.raiseActor(actor);
  const gardener = cast.actors.gardener;
  cast.raiseActor(gardener);
  assert.deepEqual([actor.x, actor.z], [5, 9]);
  assert.deepEqual([gardener.space, gardener.x, gardener.z, gardener.fixY], ['yard', 32, -12, 2.5]);
  assert.equal(gardener.yaw, Math.PI / 2);
  assert.equal(actor.active, true);
  cast.onSpaceReleased('hall');
  assert.equal(actor.active, false);
  assert.equal(actor.group.visible, false);
  assert.equal(actor.move, null);
  assert.equal(actor.built, false);
  assert.equal(cast.actors.gardener.built, true);
  cast.onSpaceBuilt('hall');
  assert.equal(actor.active, true, 'built again, the space sets its actors down; the figure comes when it is seen');
  assert.equal(actor.built, false);
});

test('homeOnFrame resolves standing and orbiting actors on moving reference frames', () => {
  const frames = {
    airship: {
      origin: { x: 100, y: 50, z: -40 },
      turn: () => Math.PI / 2,
      ground: (x, z) => (x > 90 ? 52 + 0.01 * z : -Infinity),
    },
  };
  const deckActor = { home: { on: 'airship', d: [0, 4], look: [0, 0], y: 0.2 }, x: 0, z: 0, fixY: null, yaw: 0 };
  assert.equal(homeOnFrame(deckActor, frames, 0), true);
  assert.ok(Math.abs(deckActor.x - 104) < 1e-6);
  assert.ok(Math.abs(deckActor.z - -40) < 1e-6);
  assert.ok(Math.abs(deckActor.fixY - 51.8) < 1e-6);

  const flier = { home: { on: 'airship', orbit: [20, 12, 10, 0] }, x: 0, z: 0, fixY: null, yaw: 0 };
  assert.equal(homeOnFrame(flier, frames, 2.5, 4), true);
  assert.ok(Math.abs(flier.x - 100) < 1e-5);
  assert.ok(Math.abs(flier.z - -20) < 1e-5);
  assert.ok(Math.abs(flier.fixY - (62 + Math.sin(2.5 * 0.21) * 4)) < 1e-5);

  const missing = { home: { on: 'unknown', d: [0, 0] } };
  assert.equal(homeOnFrame(missing, frames, 0), false);
});

test('placeCastActor, settleCastPose, atRest and isActorInPlay handle scene transitions', () => {
  const actor = {
    x: 5,
    z: 5,
    px: 0,
    pz: 0,
    yaw: 0,
    fixY: 3,
    move: { dur: 2 },
    active: false,
    space: 'world',
    pose: 'lie',
    awake: false,
    unconscious: 0,
    act: { name: 'wave' },
    seat: { y: 0.42 },
    group: { visible: true },
    drawn: true,
    effort: 0.9,
  };
  placeCastActor(actor, 12, -8, 1.5);
  assert.equal(actor.x, 12);
  assert.equal(actor.px, 12);
  assert.equal(actor.fixY, null);
  assert.equal(actor.active, true);
  assert.equal(actor.move, null);

  let posed = false;
  settleCastPose(actor, () => {
    posed = true;
  });
  assert.equal(posed, true);
  assert.equal(actor.unconscious, 1);
  assert.equal(actor.act, null);
  assert.equal(actor.drawn, false);
  assert.equal(actor.effort, 0);
  assert.equal(actor.seat.y, 0.42);

  atRest(actor);
  assert.equal(isActorInPlay(actor, 0, 'world', {}), true);
  assert.equal(isActorInPlay(actor, 0, 'other', {}), false);
  actor.primary = { inScene: true };
  assert.equal(isActorInPlay(actor, 0, 'world', {}), false);
  placeActorAtHome(actor, {});
  assert.equal(actor.seat, null);
});

test('createCastManager + createCastStage lifecycle: echoes, LOD hysteresis, near drop, GPU upload, contact shadows', async () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.2, 1000);
  let elapsed = 0;
  let roomBuilt = false;
  let handed = 0;
  let paints = 0;
  const warmed = [];
  const warmKinds = [];
  const shades = [];
  const linked = [],
    cleared = [];

  const makeGeo = verts => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(verts * 3), 3));
    return geo;
  };
  const handOver = {
    anyFrameDrawn: () => true,
    heldBytes: geo => geo.attributes.position?.array?.byteLength ?? 0,
    countHanded: b => (handed += b),
    frameFull: () => handed >= 400,
  };
  const stage = createCastStage({
    scene,
    buildFigure(look, _seed, near) {
      const group = new THREE.Group();
      const hi = new THREE.Mesh(near ? makeGeo(60) : new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
      const lo = new THREE.Mesh(makeGeo(30), new THREE.MeshBasicMaterial());
      hi.visible = near;
      lo.visible = !near;
      group.add(hi, lo);
      return { group, hi, lo, kind: look.kind || 'human', height: FIGURE_HEIGHT * (look.h || 1), nearBuilt: !!near };
    },
    buildNearBody: () => makeGeo(60),
    warmShaders(roots) {
      warmed.push(roots);
      return Promise.resolve();
    },
    getWarmMaterials: active => {
      warmKinds.push(active.map(a => a.kind).sort());
      return { skinned: new THREE.MeshBasicMaterial(), plain: new THREE.MeshBasicMaterial() };
    },
    handOver,
    painted: () => {
      paints++;
      handed = 0;
      return Promise.resolve();
    },
  });

  const kinds = createKindList();
  defineKind('creature', 'wyvern', { sight: 600, footShade: 'none' }, { list: kinds });
  const cast = createCastManager({
    stage,
    camera,
    getElapsed: () => elapsed,
    getSpaceId: () => 'world',
    getSpace: () => ({ origin: { x: 20, z: 30 }, ground: () => 4 }),
    isSpaceBuilt: id => id === 'world' || (id === 'hall' && roomBuilt),
    resolvePlace: key => (key === 'plaza' ? { x: 0, z: 10 } : { x: 0, z: 0 }),
    worldGround: () => 1,
    hash: createHash(12),
    motion: {
      applyActorLinks: dt => linked.push(dt),
      keepClear: a => cleared.push(a.id),
      clearActorLinks: () => {},
      faceTo: (a, yaw) => (a.turn = yaw),
      newMove: (_a, x, z, dur) => ({ x, z, dur }),
      poseActor: () => {},
      setAfoot: () => {},
      takePose: () => {},
      travel: a => {
        a.y = a.fixY ?? 1;
      },
    },
    onFootShade: (x, y, z, s, d2, k = 1) => shades.push([x, y, z, s, d2, k]),
    kinds,
  });

  cast.buildActors(
    {
      captain: {
        look: { h: 1 },
        home: [
          { at: 'plaza', d: [0, 0] },
          { in: 'hall', d: [1, 2] },
        ],
      },
      wyvern: { look: { kind: 'wyvern', h: 2 }, home: { at: 'plaza', d: [0, 400] } },
    },
    { hasGrip: id => id === 'captain' },
  );

  assert.equal(cast.actorList.length, 3);
  assert.equal(cast.actors.captain.def.look.grip, true);
  assert.equal(warmed.length, 1);
  assert.deepEqual(warmKinds, [['human', 'wyvern']]); // handed the actors active at the start-up, by kind

  const echo = cast.actorList.find(a => a.primary === cast.actors.captain);
  assert.equal(echo.active, false);
  roomBuilt = true;
  cast.onSpaceBuilt('hall');
  assert.equal(echo.active, true);
  assert.equal(echo.space, 'hall');

  await cast.prepareCast(['captain']);
  assert.equal(cast.actors.captain.built, true);
  assert.equal(cast.actors.captain.nearBuilt, true);
  assert.ok(paints >= 1);
  const paintsAfterFirstUpload = paints;
  await uploadCastMeshes([[cast.actors.captain, true]], handOver, {
    painted: () => {
      paints++;
      return Promise.resolve();
    },
  });
  assert.equal(paints, paintsAfterFirstUpload, 'already-uploaded geometry must not be uploaded again');

  // Near -> far hysteresis -> drop near body beyond nearDrop (90m)
  camera.position.set(0, 2, 0);
  elapsed = 1;
  const rider = cast.actors.captain;
  rider.inScene = true;
  rider.handL = new THREE.Group();
  rider.handL.position.x = 2;
  rider.group.add(rider.handL);
  cast.updateActors(0.016, true);
  assert.equal(rider.handL.matrixWorld.elements[12], rider.group.position.x + 2);
  rider.inScene = false;
  assert.equal(cast.actors.captain.hi.visible, true);
  assert.equal(cast.actors.wyvern.group.visible, true); // within 600m override
  assert.equal(shades.length, 1); // wyvern is unshaded, captain shaded
  assert.equal(linked.length, 1);
  assert.ok(cleared.includes('captain')); // each figure shown is kept clear of the furniture, last of all

  camera.position.set(0, 2, -100);
  elapsed = 2;
  cast.updateActors(0.016);
  assert.equal(cast.actors.captain.nearBuilt, false);
  assert.equal(cast.actors.captain.lo.visible, true);
});

test('a space let go takes the figures raised for it, and they stand afresh when it is built again', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.2, 1000);
  const material = new THREE.MeshBasicMaterial(), // every figure's
    shared = new THREE.BufferGeometry(), // a shape each figure is built on, so the figure left still draws it
    figures = [];
  let ownDisposed = 0,
    sharedDisposed = 0,
    materialDisposed = 0;
  shared.addEventListener('dispose', () => sharedDisposed++);
  material.addEventListener('dispose', () => materialDisposed++);
  const stage = createCastStage({
    scene,
    buildFigure(look, _seed, near) {
      const group = new THREE.Group();
      const own = new THREE.BufferGeometry();
      own.addEventListener('dispose', () => ownDisposed++);
      const hi = new THREE.Mesh(near ? own : shared, material),
        lo = new THREE.Mesh(shared, material);
      lo.visible = !near;
      group.add(hi, lo);
      figures.push(group);
      return { group, hi, lo, kind: look.kind || 'human', height: FIGURE_HEIGHT * (look.h || 1), nearBuilt: !!near };
    },
    handOver: { anyFrameDrawn: () => false, heldBytes: () => 0, countHanded() {}, frameFull: () => false },
  });
  let hallBuilt = true;
  const cast = createCastManager({
    stage,
    camera,
    getElapsed: () => 0,
    getSpaceId: () => 'world',
    getSpace: () => ({ origin: { x: 0, z: 0 }, ground: () => 0 }),
    isSpaceBuilt: id => id === 'world' || (id === 'hall' && hallBuilt),
    resolvePlace: () => ({ x: 0, z: 0 }),
    worldGround: () => 0,
    hash: createHash(3),
    motion: {
      applyActorLinks() {},
      clearActorLinks() {},
      faceTo() {},
      newMove: () => ({}),
      poseActor() {},
      setAfoot() {},
      takePose() {},
      travel() {},
    },
  });
  cast.buildActors({
    keeper: { look: { h: 1 }, home: { in: 'hall', d: [1, 2] } },
    passer: { look: { h: 1 }, home: { at: 'plaza', d: [0, 0] } },
  });
  cast.onSpaceBuilt('hall');
  cast.raiseActor(cast.actors.keeper);
  cast.raiseActor(cast.actors.passer);
  const keeper = cast.actors.keeper,
    figure = keeper.group;
  assert.ok(scene.children.includes(figure));

  cast.onSpaceReleased('hall');
  assert.equal(keeper.active, false);
  assert.equal(keeper.built, false);
  assert.equal(scene.children.includes(figure), false, 'the figure leaves the scene');
  assert.equal(ownDisposed, 1, 'its own geometry goes');
  assert.equal(sharedDisposed, 0, 'a shape the figure left still draws stays');
  assert.equal(materialDisposed, 0, 'a figure’s material is every figure’s');
  assert.equal(keeper.hi, null, 'the actor holds its stand-in’s parts again');
  assert.equal(keeper.group.visible, false);
  assert.equal(cast.actors.passer.built, true, 'a figure raised for another home stays');
  assert.ok(scene.children.includes(cast.actors.passer.group));
  cast.onSpaceReleased('hall');
  assert.equal(ownDisposed, 1, 'nothing is left to take');

  hallBuilt = false;
  cast.onSpaceBuilt('hall');
  assert.equal(keeper.active, false, 'a space that does not stand sets nobody down');
  hallBuilt = true;
  cast.onSpaceBuilt('hall');
  assert.equal(keeper.active, true);
  assert.equal(keeper.group.visible, true, 'the rebuilt home shows its stand-in until the figure is raised');
  assert.equal(keeper.built, false, 'the figure is not back until it is seen or called for');
  cast.raiseActor(keeper);
  assert.equal(keeper.built, true);
  assert.equal(keeper.group.visible, true);
  assert.notEqual(keeper.group, figure);
  assert.ok(scene.children.includes(keeper.group));
  assert.equal(figures.length, 3);
});

test('warmFigureShaders attaches smooth-shaded position and normal attributes', () => {
  let seen = null;
  warmFigureShaders(
    g => {
      seen = g;
    },
    new THREE.MeshBasicMaterial(),
    new THREE.MeshBasicMaterial(),
  );
  assert.equal(seen.children.length, 2);
  assert.ok(seen.children[0].geometry.getAttribute('position'));
  assert.ok(seen.children[0].geometry.getAttribute('normal'));
});

test('warmFigureShaders links only the variants it is handed', () => {
  const seen = [];
  warmFigureShaders(g => seen.push(g), null, new THREE.MeshBasicMaterial());
  assert.equal(seen.length, 1);
  assert.equal(seen[0].children.length, 1);
  assert.equal(seen[0].children[0].isSkinnedMesh, undefined);
  assert.equal(
    warmFigureShaders(g => seen.push(g), null, null),
    undefined,
  );
  assert.equal(seen.length, 1);
});

test('uploadCastMeshes no-ops before first frame is drawn', async () => {
  let called = false;
  await uploadCastMeshes(
    [],
    { anyFrameDrawn: () => false },
    {
      painted: () => {
        called = true;
        return Promise.resolve();
      },
    },
  );
  assert.equal(called, false);
});

test('uploadCastMeshes tracks upload per geometry and still uploads a clone', async () => {
  const makeActor = geometry => {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()));
    return { group };
  };
  const original = new THREE.BoxGeometry(1, 1, 1);
  const cloned = original.clone();
  const actorA = makeActor(original);
  const actorB = makeActor(cloned);

  let paints = 0;
  let handed = 0;
  const handOver = {
    anyFrameDrawn: () => true,
    heldBytes: geo => geo.attributes.position.array.byteLength,
    countHanded: bytes => (handed += bytes),
    frameFull: () => false,
  };
  const painted = () => {
    paints++;
    return Promise.resolve();
  };

  await uploadCastMeshes([[actorA, true]], handOver, { painted });
  assert.equal(paints, 1);
  const firstHanded = handed;
  assert.ok(firstHanded > 0);

  // Calling again on the same geometry must not re-upload it.
  await uploadCastMeshes([[actorA, true]], handOver, { painted });
  assert.equal(paints, 1);
  assert.equal(handed, firstHanded);

  // A BufferGeometry.clone() shares userData by reference, so the clone must still be uploaded.
  await uploadCastMeshes([[actorB, true]], handOver, { painted });
  assert.equal(paints, 2);
  assert.equal(handed, firstHanded * 2);
});

test('a stage given a frame budget raises each body and each near body through its task', () => {
  const makeStage = detailBudget =>
    createCastStage({
      scene: new THREE.Scene(),
      buildFigure: () => new THREE.Group(),
      buildNearBody: () => new THREE.BufferGeometry(),
      handOver: { anyFrameDrawn: () => false, heldBytes: () => 0, countHanded() {}, frameFull: () => false },
      detailBudget,
    });
  // a budget whose task only notes what it was asked to run, so no figure is built here
  const tasked = [];
  const stage = makeStage({ task: fn => () => tasked.push(fn.name) }),
    plain = makeStage(null);
  assert.notEqual(stage.buildVisibleActor, stage.raiseActor, 'the budgeted raise stands in for the plain one');
  assert.notEqual(stage.buildNearBody, stage.raiseNear, 'and the budgeted near body for its plain one');
  assert.notEqual(plain.buildVisibleActor, plain.raiseActor, 'with no budget a figure in sight is still raised within the upload share');
  assert.equal(plain.buildNearBody, plain.raiseNear);
  stage.buildVisibleActor();
  stage.buildNearBody();
  assert.deepEqual(tasked, ['raiseInSight', 'raiseNear'], 'each raise is one of the budget`s tasks');
});

test('a cast takes its commands, orders bodies from the workers ahead of the eye, raises them in sight, and lets a scene hold and release them', async () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.2, 1000);
  camera.position.set(0, 1.6, 0);
  const orders = [];
  const made = [];
  const stage = createCastStage({
    scene,
    buildFigure(look, seed, near, bodies) {
      const group = new THREE.Group();
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
      mesh.visible = near;
      group.add(mesh);
      made.push({ seed, near, fromWorker: !!bodies });
      return { group, hi: mesh, lo: mesh, kind: 'human', height: FIGURE_HEIGHT, nearBuilt: !!near };
    },
    buildNearBody(look, seed, built) {
      made.push({ seed, nearBody: built?.parts.tag ?? null });
      return new THREE.BufferGeometry();
    },
    // a worker: its bodies come back a moment after they were asked for
    orderBodies(look, seed, kind) {
      const order = { bodies: null, done: Promise.resolve().then(() => (order.bodies = [{ parts: { tag: kind } }])) };
      orders.push(kind);
      return order;
    },
    handOver: { anyFrameDrawn: () => true, heldBytes: () => 0, countHanded() {}, frameFull: () => false },
  });
  const cast = createCastManager({
    stage,
    camera,
    getElapsed: () => 0,
    getSpace: () => ({ origin: { x: 0, z: 0 }, ground: () => 0 }),
    resolvePlace: key => (key === 'gate' ? { x: 0, z: 20 } : { x: 0, z: 400 }),
    worldGround: () => 0,
    hash: createHash(12),
    defaultRange: 60,
    motion: {
      applyActorLinks() {},
      clearActorLinks() {},
      faceTo: (a, yaw) => (a.turn = yaw),
      newMove: (_a, x, z, dur) => ({ x, z, dur }),
      poseActor() {},
      setAfoot() {},
      takePose() {},
      travel: a => (a.y = a.fixY ?? 0),
    },
  });
  cast.buildActors({
    scout: { look: { h: 1 }, home: { at: 'gate', d: [0, 20] } },
    porter: { look: { h: 1 }, home: { at: 'gate', d: [0, 10] } },
    keeper: { look: { h: 1 }, home: { at: 'yard', d: [0, 0] } },
  });
  const { scout, porter, keeper } = cast.actors;
  cast.updateActors(0.016);
  assert.equal(orders.filter(kind => kind === FAR_BODY).length, 2, 'those in sight have their far body ordered from the workers');
  assert.ok(orders.includes(NEAR_BODY), 'and the one close by its near body');
  cast.orderSeenFrom('world', 0, 1.6, 0);
  assert.equal(orders.length, 3, 'and nothing is ordered twice');
  assert.equal(made.length, 0, 'nothing is raised until the workers have answered');
  await cast.orderCast(['porter']);
  assert.equal(porter.nearOrder.cast, true, 'a scene holds the near body it ordered');
  cast.releaseCast(['porter']);
  assert.equal(porter.nearOrder.cast, false, 'and lets it go when it is done');
  await cast.raiseInSight();
  assert.ok(
    scout.built && !scout.nearBuilt && porter.built && porter.nearBuilt,
    'what is in sight is raised at once, the far one far off, the close one near',
  );
  assert.ok(
    made.some(entry => entry.fromWorker && !entry.near),
    'from the parts the workers made',
  );
  assert.equal(keeper.built, false, 'and nothing out of sight');
  cast.actorPlace(scout, 0, 10, 0);
  cast.updateActors(0.016);
  assert.equal(orders.length, 4, 'one built far off that has come close has its near body ordered');
  await scout.nearOrder.done;
  cast.raiseActor(scout, true);
  assert.ok(
    scout.nearBuilt && made.some(entry => entry.nearBody === NEAR_BODY),
    'and that near body is raised from the worker`s near parts',
  );
  await cast.prepareCast(['keeper']);
  assert.ok(keeper.built && keeper.nearBuilt, 'a scene raises its own cast whole, though nobody walking is near');
  cast.actorPlace(scout, 5, 6, 1.2);
  assert.deepEqual([scout.x, scout.z, scout.yaw], [5, 6, 1.2], 'placed');
  cast.actorMoveTo(scout, 9, 9, 2);
  assert.deepEqual(scout.move, { x: 9, z: 9, dur: 2 }, 'and sent walking');
  cast.turnActor(scout, 2.5);
  assert.equal(scout.turn, 2.5, 'and turned');
});

test('a stage orders the bodies an actor asks for first, and hands what came to the hook that takes the figure', async () => {
  const raised = [],
    stage = createCastStage({
      scene: new THREE.Scene(),
      buildFigure: (look, seed, near, bodies) => {
        const group = new THREE.Group(),
          mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
        group.add(mesh);
        return { group, hi: mesh, lo: mesh, kind: 'human', height: FIGURE_HEIGHT, nearBuilt: false, bodies };
      },
      orderBodies: (look, seed, lods) => {
        const order = { bodies: null, done: Promise.resolve().then(() => (order.bodies = lods.map(lod => ({ lod })))) };
        return order;
      },
      farLods: actor => (actor.lighter ? [1, 2] : null),
      onFigureRaised: (actor, bodies) => raised.push([actor.id, bodies?.map(b => b.lod) ?? null]),
      handOver: { anyFrameDrawn: () => true, heldBytes: () => 0, countHanded() {}, frameFull: () => false },
    }),
    actor = id => ({ id, kind: 'human', def: { look: {} }, figureSeed: 1, group: new THREE.Group(), lighter: id === 'far' });
  const far = actor('far'),
    plain = actor('plain'),
    unordered = actor('unordered');
  stage.orderActor(far, false);
  stage.orderActor(plain, false);
  await Promise.all([far.order.done, plain.order.done]);
  for (const a of [far, plain, unordered]) stage.raiseActor(a, false);
  assert.deepEqual(raised, [
    ['far', [1, 2]],
    ['plain', [1]],
    ['unordered', null],
  ]);
});

test('a figure raised in sight waits for a frame whose upload share is not spent, and counts its bodies against it', () => {
  let handed = 0;
  const share = 1000,
    stage = createCastStage({
      scene: new THREE.Scene(),
      buildFigure: () => {
        const group = new THREE.Group(),
          geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(150), 3)); // 600 bytes
        const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
        group.add(mesh);
        return { group, hi: mesh, lo: mesh, kind: 'human', height: FIGURE_HEIGHT, nearBuilt: false };
      },
      handOver: {
        anyFrameDrawn: () => true,
        heldBytes: g => g.attributes.position.array.byteLength,
        countHanded: bytes => (handed += bytes),
        frameFull: () => handed >= share,
      },
    }),
    actor = id => ({ id, kind: 'human', def: { look: {} }, figureSeed: 1, group: new THREE.Group() }),
    crowd = ['a', 'b', 'c'].map(actor);
  for (const a of crowd) stage.buildVisibleActor(a, false);
  assert.deepEqual(
    crowd.map(a => !!a.built),
    [true, true, false],
    'two fill the share; the third waits',
  );
  assert.equal(handed, 1200);
  handed = 0; // the next frame
  stage.buildVisibleActor(crowd[2], false);
  assert.equal(crowd[2].built, true);
  // a scene's raise is not held back
  handed = share;
  const called = actor('called');
  stage.raiseActor(called, false);
  assert.equal(called.built, true);
});

test('room homes settle seated, supine dead, face-down dead, and awake lying poses with normalized seats', () => {
  assert.equal(normalizeSeat(undefined, 'inn'), null);
  assert.deepEqual(normalizeSeat(0.45, 'inn'), { y: 0.45, table: 0, foot: 0, tuckRobe: false, sp: 'inn' });
  assert.deepEqual(normalizeSeat({ y: 0.52, table: 0.78, tuckRobe: true }, 'study'), {
    y: 0.52,
    table: 0.78,
    foot: 0,
    tuckRobe: true,
    sp: 'study',
  });

  const spaces = {
    inn: { origin: { x: 100, z: -20 }, ground: () => 0 },
    hall: { origin: { x: 200, z: 40 }, ground: () => 0 },
  };
  let built = true;
  const cast = createCastManager({
    camera: new THREE.PerspectiveCamera(),
    getElapsed: () => 0,
    getSpace: id => spaces[id],
    isSpaceBuilt: () => built,
    motion: {
      applyActorLinks: () => {},
      clearActorLinks: () => {},
      faceTo: () => {},
      newMove: () => null,
      poseActor: () => {},
      setAfoot: () => {},
      takePose,
      travel: () => {},
    },
  });
  cast.buildActors({
    drinker: { look: {}, home: { in: 'inn', d: [1, 2], look: [1, 3], pose: 'sit', seat: { y: 0.46, table: 0.76, tuckRobe: true } } },
    fallenBack: { look: {}, home: { in: 'hall', d: [0, 0], look: [1, 0], pose: 'dead' } },
    fallenFront: { look: {}, home: { in: 'hall', d: [2, 0], look: [0, 0], pose: 'dead', forward: true } },
    sleeper: { look: {}, home: { in: 'hall', d: [4, 0], look: [4, 1], pose: 'lie', awake: true } },
  });

  const { drinker, fallenBack, fallenFront, sleeper } = cast.actors;
  assert.equal(drinker.pose, 'sit');
  assert.deepEqual(drinker.seat, { y: 0.46, table: 0.76, foot: 0, tuckRobe: true, sp: 'inn' });
  assert.equal(drinker.cur[POSE_HIPS], -0.5);
  assert.equal(drinker.unconscious, 0);

  assert.equal(fallenBack.pose, 'dead');
  assert.equal(fallenBack.cur[POSE_LIE], 1);
  assert.equal(fallenBack.fall, 1);
  assert.equal(fallenBack.unconscious, 1);

  assert.equal(fallenFront.pose, 'dead');
  assert.equal(fallenFront.cur[POSE_LIE], 1);
  assert.equal(fallenFront.fall, -1);
  assert.equal(fallenFront.unconscious, 1);

  assert.equal(sleeper.pose, 'lie');
  assert.equal(sleeper.cur[POSE_LIE], 1);
  assert.equal(sleeper.fall, 1);
  assert.equal(sleeper.unconscious, 0);

  // Releasing and rebuilding restores the settled room pose and seat cleanly.
  cast.onSpaceReleased('inn');
  assert.equal(drinker.active, false);
  cast.onSpaceBuilt('inn');
  assert.equal(drinker.active, true);
  assert.equal(drinker.pose, 'sit');
  assert.equal(drinker.seat.sp, 'inn');
  assert.equal(drinker.cur[POSE_HIPS], -0.5);
});
