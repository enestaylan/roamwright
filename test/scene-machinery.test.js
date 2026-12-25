import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { applyBurstWear, resolveScenePos, resolveSceneY, stepMounts, stepWalksOn } from '../runtime/films/scene-script.js';
import { captionIndexAt, captionWindows, collectSceneZones, prepareSceneZones, resolveSceneAnchor } from '../runtime/films/scene-zones.js';
import { createSurfaceClassifier } from '../runtime/sound/foley-surface.js';
import { actorHeadTop, createSceneCoverage } from '../rendering/camera/scene-coverage.js';
import { createSceneShots, gallopTremorLevel, trackOrigin } from '../rendering/camera/scene-shots.js';
import { protectMasterHeadroom } from '../rendering/camera/master-framing.js';
import { createSceneProps } from '../rendering/films/scene-props.js';

test('scene script helpers resolve heights, positions, continuous walks and burst wear', () => {
  const ground = (x, z) => 1 + 0.1 * x - 0.05 * z;
  const named = k => ({ terrace: { x: 20, y: 8, z: -10 }, parapet: 5.5 })[k];
  assert.equal(resolveSceneY(2, 3, 0, 0, ground, named), 5);
  assert.equal(resolveSceneY('ground', 3, 10, 0, ground, named), 2);
  assert.equal(resolveSceneY(['ground', 0.5], 3, 10, 0, ground, named), 2.5);
  assert.equal(resolveSceneY(['terrace', 1.5], 3, 0, 0, ground, named), 9.5);
  assert.equal(resolveSceneY('parapet', 3, 0, 0, ground, named), 5.5);

  const out = { x: 0, y: 0, z: 0 };
  const actors = { hero: { x: 4, y: 1, z: -2, height: 1.8, active: true, wear: new THREE.Vector4() } };
  resolveScenePos('hero', { x: 0, y: 0, z: 0 }, actors, ground, named, null, out);
  assert.deepEqual(out, { x: 4, y: 1 + 1.8 * 0.72, z: -2 });
  actors.hero.yaw = Math.PI / 2; // facing +x
  resolveScenePos('hero:eyes', { x: 0, y: 0, z: 0 }, actors, ground, named, null, out);
  assert.ok(Math.abs(out.x - 4.1) < 1e-9 && Math.abs(out.z + 2) < 1e-9, 'just before the eyes, along the facing');
  assert.ok(Math.abs(out.y - (1 + 1.8 * 0.93)) < 1e-9, 'at eye height');
  delete actors.hero.yaw;
  resolveScenePos([10, ['ground', 1], 0], { x: 0, y: 0, z: 0 }, actors, ground, named, null, out);
  assert.deepEqual(out, { x: 10, y: 3, z: 0 });

  const steps = [
    [0, 'move', 'hero', 2, 0, 3],
    [3.05, 'move', 'hero', 5, 0, 2],
    [3.05, 'prop', 'ferry', 'to', 5, 0, 0, 1, 2],
  ];
  assert.equal(stepWalksOn(steps, 1, steps[0]), true);
  assert.equal(stepMounts(steps, 1, steps[0]), false);
  assert.equal(stepMounts([steps[0], [9, 'mount', steps[0][2]]], 1, steps[0]), true);

  const wearCalls = [];
  applyBurstWear({ hero: {} }, actors, {
    kind: 'fire',
    target: [4, 1, -2],
    x: 4,
    z: -2,
    size: 2,
    addWear: (a, d, s, b, sc) => wearCalls.push([a, d, s, b, sc]),
  });
  assert.equal(wearCalls.length, 1);
  assert.ok(wearCalls[0][4] > 0.4);
  const wear = (a, d, s, b, sc) => wearCalls.push([a, d, s, b, sc]);
  applyBurstWear({ hero: {} }, actors, { kind: 'dark', target: [4, 1, -2], x: 4, z: -2, size: 2, addWear: wear });
  assert.equal(wearCalls.length, 1, 'darkness that comes and goes scorches nobody');
  applyBurstWear({ hero: {} }, actors, { kind: 'dark', target: [4, 1, -2], x: 4, z: -2, size: 2, addWear: wear, burns: true });
  assert.equal(wearCalls.length, 2);
  assert.ok(wearCalls[1][4] > 0.4, 'a dark burst that burns scorches');
  applyBurstWear({ hero: {} }, actors, { kind: 'darkFire', target: [4, 1, -2], x: 4, z: -2, size: 2, addWear: wear });
  assert.equal(wearCalls.length, 2, 'dark fire scorches only when its step says it burns');
  applyBurstWear({ hero: {} }, actors, { kind: 'darkFire', target: [4, 1, -2], x: 4, z: -2, size: 2, addWear: wear, burns: true });
  assert.ok(wearCalls[2][4] > 0.4, 'dark fire that burns scorches');
});

test('scene zones resolve anchors, collect distinct pre-stream zones and compute caption indices', async () => {
  const spaces = { world: { origin: { x: 0, z: 0 }, ground: () => 2 } };
  const places = { plaza: { x: 10, z: -5 }, citadel: { x: 240, z: 120 } };
  const anchor = resolveSceneAnchor({ space: 'world', at: 'plaza', off: [3, 4] }, null, spaces, k => places[k], { x: 0, y: 0, z: 0 });
  assert.deepEqual(anchor, { x: 13, y: 2, z: -1 });
  const own = { isle: { origin: { x: 100, z: 200 }, ground: (x, z) => x + z } },
    from = (event, key) => resolveSceneAnchor(event, key, own, k => places[k], { x: 0, y: 0, z: 0 });
  assert.deepEqual(from({ space: 'isle' }, null), { x: 100, y: 300, z: 200 });
  assert.deepEqual(from({ space: 'isle', off: [3, 4] }, null), { x: 103, y: 307, z: 204 }, 'an offset counts from the origin too');
  assert.deepEqual(from({ space: 'isle', off: [3, 4] }, 'plaza'), { x: 10, y: 5, z: -5 }, 'a place moved to has no offset');
  const vision = { glade: { origin: { x: 5, z: 7 }, ground: (x, z) => x + z } };
  const inSpace = off => resolveSceneAnchor({ space: 'glade', off }, null, vision, () => null, { x: 0, y: 0, z: 0 });
  assert.deepEqual(inSpace(undefined), { x: 5, y: 12, z: 7 }, 'a space of its own starts at its origin');
  assert.deepEqual(inSpace([-20, -98]), { x: -15, y: -106, z: -91 }, 'and a scene deeper in it is moved by its offset');

  const ev = {
    space: 'world',
    steps: [
      [5, 'move', 'hero', 120, 0, 4],
      [12, 'anchor', 'citadel'],
    ],
    cam: [[14, 10, 2, 10, 0, 1.4, 0, 1]],
  };
  const zones = collectSceneZones(ev, anchor, (key, out) => resolveSceneAnchor(ev, key, spaces, k => places[k], out), 90);
  assert.equal(zones.length, 3);

  const ordered = [];
  await prepareSceneZones(ev, anchor, {
    resolveAnchor: (key, out) => resolveSceneAnchor(ev, key, spaces, k => places[k], out),
    groundAt: () => 2,
    orderSeenFrom: (...args) => ordered.push(args),
    nearDetailAt: () => Promise.resolve('ok'),
  });
  assert.equal(ordered.length, 3);
  assert.equal(captionIndexAt(1.0, 20, 3), -1);
  assert.equal(captionIndexAt(2.0, 20, 3), 0);
  assert.equal(captionIndexAt(19.0, 20, 3), 2);
  // Explicit beat timings (numbers and [start, end] windows) override equal-share slots.
  const beats = [1.6, [13.0, 36.0], 40.0, 67.6];
  assert.equal(captionIndexAt(1.0, 100, 4, beats), -1);
  assert.equal(captionIndexAt(1.6, 100, 4, beats), 0);
  assert.equal(captionIndexAt(12.9, 100, 4, beats), 0);
  assert.equal(captionIndexAt(13.0, 100, 4, beats), 1);
  assert.equal(captionIndexAt(35.9, 100, 4, beats), 1);
  assert.equal(captionIndexAt(36.0, 100, 4, beats), -1);
  assert.equal(captionIndexAt(40.0, 100, 4, beats), 2);
  assert.equal(captionIndexAt(67.6, 100, 4, beats), 3);
  assert.equal(captionIndexAt(99.5, 100, 4, beats), 3);
  assert.deepEqual(captionWindows(100, 4, beats), [
    [1.6, 13.0],
    [13.0, 36.0],
    [40.0, 67.6],
    [67.6, 99.2],
  ]);
  const equal = captionWindows(20, 2);
  assert.equal(equal.length, 2);
  assert.ok(Math.abs(equal[0][0] - 1.6) < 1e-9 && Math.abs(equal[0][1] - 10.4) < 1e-9);
  assert.ok(Math.abs(equal[1][0] - 10.4) < 1e-9 && Math.abs(equal[1][1] - 19.2) < 1e-9);
});

test('surface classifier distinguishes wood, water, stone, ash, mud, sand and earth without allocating', () => {
  let state = { wood: false, waterY: -Infinity, nearBank: false, stone: false, ash: false, wet: false, sand: false };
  const classify = createSurfaceClassifier({
    isWood: () => state.wood,
    waterAt: (_x, _y, _z, out) => {
      out.waterY = state.waterY;
      out.nearBank = state.nearBank;
    },
    isStone: () => state.stone,
    isAsh: () => state.ash,
    isWet: () => state.wet,
    isSand: () => state.sand,
  });
  const first = classify(0, 0, 0);
  assert.equal(first.kind, 'earth');
  state = { ...state, sand: true };
  assert.equal(classify(0, 0, 0), first);
  assert.equal(first.kind, 'sand');
  state = { ...state, wet: true };
  assert.equal(classify(0, 0, 0).kind, 'mud');
  state = { ...state, ash: true };
  assert.equal(classify(0, 0, 0).kind, 'ash');
  state = { ...state, stone: true };
  assert.equal(classify(0, 0, 0).kind, 'stone');
  state = { ...state, waterY: 0.4 };
  assert.equal(classify(0, 0, 0).kind, 'water');
  state = { ...state, wood: true };
  assert.equal(classify(0, 0, 0).kind, 'wood');
});

test('coverage, shots and props validate sightlines, tremor, headroom, handoffs and occlusion', () => {
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.2, 500);
  const space = { id: 'world', indoors: false, lowLens: false, ground: () => 0 };
  const speaker = {
    id: 's',
    kind: 'human',
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    height: 1.8,
    active: true,
    inScene: true,
    built: false,
    pose: 'talk',
    group: new THREE.Group(),
    def: { look: {} },
  };
  const rider = {
    id: 'r',
    kind: 'human',
    x: 8,
    y: 0,
    z: 2,
    yaw: 0,
    height: 1.8,
    active: true,
    inScene: true,
    built: false,
    mount: {},
    speed: 8,
    group: new THREE.Group(),
    def: { look: {} },
  };
  const actorList = [speaker, rider];

  assert.ok(actorHeadTop(speaker) > 1.8);
  assert.ok(Math.abs(actorHeadTop(speaker) - 1.976) < 1e-9, 'an unbuilt standing head keeps its metres');
  assert.ok(Math.abs(actorHeadTop({ ...speaker, pose: 'sit' }) - 1.482) < 1e-9, 'and so does a seated one');
  assert.ok(Math.abs(actorHeadTop({ ...speaker, pose: 'kneel' }) - 1.216) < 1e-9, 'and a low one');
  const cov = createSceneCoverage({ camera, actorList, getSpace: () => space });
  assert.equal(cov.lensBlocked(0, 2, 0), false);
  assert.equal(cov.lensBlocked(0, -4, 0), true);

  const p = new THREE.Vector3(6, 2, 8),
    l = new THREE.Vector3(0, 1.4, 0);
  cov.coverCue(6, speaker, 'close');
  const fov = cov.coverShot({ dur: 30 }, 6.1, p, l, { sinceCut: 5, speed: 0 });
  assert.ok(fov > 0);

  assert.ok(gallopTremorLevel(new THREE.Vector3(0, 2, 0), actorList) > 0);
  const nearP = new THREE.Vector3(0, 1.5, 3),
    nearL = new THREE.Vector3(0, 1.1, 0);
  protectMasterHeadroom(nearP, nearL, 34, actorList);
  assert.ok(nearL.y > 1.1);
  assert.equal(trackOrigin({ camOn: 'r' }, { x: 0, y: 1, z: 0 }, { r: rider }, { x: 0, y: 0, z: 0 }).x, 8);

  const fovs = [];
  const shots = createSceneShots({
    camera,
    actorList,
    actors: { s: speaker, r: rider },
    setFov: v => fovs.push(v),
    getSpace: () => space,
    coverShot: cov.coverShot,
    lensBlocked: cov.lensBlocked,
  });
  const d = {
    t: 0.5,
    A: { x: 0, y: 0, z: 0 },
    p: new THREE.Vector3(),
    l: new THREE.Vector3(),
    rig: new THREE.PerspectiveCamera(),
    blend: 1,
    fromPos: new THREE.Vector3(),
    fromQuat: new THREE.Quaternion(),
  };
  shots.shoot(d, { dur: 30, coverage: false, cam: [[0, 0, 2, 6, 0, 1.4, 0, 1]] }, 0.05);
  assert.equal(fovs.length, 1);
  assert.throws(
    () => shots.shoot(d, { dur: 30, coverage: false, cam: [[0, 0, 2, 6, '@kite', 0, 0, 1]] }, 0.05),
    /Unknown camera target @kite: there is none/,
  );
  // a close shot low on something by a standing figure is lifted for the head, unless its row turns headroom off
  const aimOf = flags => {
    shots.shoot(d, { dur: 30, coverage: false, cam: [[0, 0, 1.5, 3, 0, 1.1, 0, 1, 34, flags]] }, 0.05);
    return d.l.y;
  };
  assert.ok(aimOf(undefined) > aimOf({ headroom: false }) + 0.05);

  const scene = new THREE.Scene();
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  const propMgr = createSceneProps({
    scene,
    makers: { crate: () => crate },
    spins: { crate: 2 },
    solidRadii: { crate: 1.5 },
  });
  propMgr.show('crate', 4, 0, 0, 1);
  assert.equal(propMgr.inTheWay(new THREE.Vector3(0, 1, 0), new THREE.Vector3(8, 1, 0)), true);
  propMgr.update(0.5);
  assert.ok(crate.rotation.y > 0.9);
  propMgr.hide('crate');
  assert.equal(propMgr.inTheWay(new THREE.Vector3(0, 1, 0), new THREE.Vector3(8, 1, 0)), false);

  const load = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.24, 0.3), new THREE.MeshBasicMaterial());
  load.userData.twoHanded = true;
  load.userData.grip = 0.025;
  load.userData.carrySpan = 0.2;
  load.userData.carryOffset = [0, 0.12, 0.04];
  load.userData.carryYaw = -Math.PI / 2;
  const closed = [],
    opened = [];
  const carrier = {
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    pose: 'carry',
    carryingProp: false,
    def: { look: {} },
    handL: new THREE.Object3D(),
    handR: new THREE.Object3D(),
  };
  const twoHandMgr = createSceneProps({
    scene,
    makers: { load: () => load },
    closeHand: (_a, _r, _snap, left) => {
      closed.push(!!left);
      return true;
    },
    openHand: (_a, left) => opened.push(!!left),
    inHand: (_a, _r, out, left) => out.set(left ? -0.15 : 0.15, 1.0, 0.35),
  });
  twoHandMgr.inHand('load', carrier, 1);
  assert.deepEqual(closed, [false, true]);
  assert.equal(carrier.carryingProp, true);
  twoHandMgr.update(0.016);
  assert.ok(Math.abs(load.position.x) < 1e-6);
  assert.ok(Math.abs(load.position.y - 1.12) < 1e-6);
  assert.ok(Math.abs(load.position.z - 0.39) < 1e-6);
  assert.ok(Math.abs(load.rotation.y + Math.PI / 2) < 1e-6);
  twoHandMgr.hide('load');
  assert.deepEqual(opened, [false, true]);
  assert.equal(carrier.carryingProp, false);
});
