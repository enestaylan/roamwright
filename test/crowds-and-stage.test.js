import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createCrowdAlarms } from '../motion/crowds/crowd-alarms.js';
import { createWalkFit, easeHeading, followRoutine } from '../motion/crowds/crowd-routine.js';
import { detailLevel } from '../runtime/frames/detail-range.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { createLightBudget, createShadowRedraw } from '../rendering/light/light-budget.js';
import { createParticleEmitters, shakeOffset } from '../rendering/effects/particle-emitters.js';
import { createFlock } from '../rendering/animals/flocks.js';
import { createCellLod } from '../rendering/batches/cell-lod.js';
import { cameraKeyAt } from '../rendering/camera/camera-track.js';
import { createNarrowFraming, createStageLights } from '../rendering/camera/stage-lights.js';
import { mulberry32 } from '../math/numbers/random.js';
import { wingedLook } from './winged-shape.js';

test('an alarm scatters a person round a wall and they walk back once it is quiet', () => {
  const s = createSpaces({ id: 'world' });
  s.addCircle(s.worldSpace, 2, 0, 0.6);
  const alarms = createCrowdAlarms({ steer: s.steer });
  const g = { ph: 0.3, ft: -1 },
    at = { x: 0, z: 0, yaw: 0, speed: 0, travel: 0, focus: 'talk' };
  alarms.raise(-1, 0, 0);
  alarms.raise(-1.5, 0, 0.5, 20); // renews the one within 3 m
  assert.equal(alarms.alarms.length, 1);
  assert.equal(alarms.alarms[0].r, 20);
  let t = 0;
  for (let i = 0; i < 120; i++) {
    t += 1 / 30;
    at.x = at.z = 0;
    alarms.flee(g, at, t);
  }
  assert.ok(Math.hypot(g.fx, g.fz) > 3, 'ran away');
  assert.ok(!s.collide(at.x, at.z, 0.3), 'not through the wall');
  assert.equal(at.focus, undefined);
  alarms.expire(t + 10);
  assert.equal(alarms.alarms.length, 0);
  for (let i = 0; i < 900 && (g.fx || g.fz); i++) {
    t += 1 / 30;
    at.x = at.z = 0;
    alarms.flee(g, at, t);
  }
  assert.equal(g.fx, 0, 'walked back');
  assert.equal(alarms.alarmed(g), false);
  alarms.watch(10, 0);
  const idle = { x: 0, z: 0, yaw: 1 };
  alarms.watchStage(idle);
  assert.equal(idle.yaw, Math.PI / 2);
  alarms.watch();
  idle.yaw = 1;
  alarms.watchStage(idle);
  assert.equal(idle.yaw, 1);
});

test('a surge presses onlookers in toward a ring, the front rank first and none past its edge, and they walk back after', () => {
  const s = createSpaces({ id: 'world' });
  const alarms = createCrowdAlarms({ steer: s.steer });
  const front = { ph: 0, ft: -1 },
    back = { ph: 0, ft: -1 },
    near = { ph: 0, ft: -1 },
    step = (g, x, z, t) => {
      const at = { x, z, yaw: 0, speed: 0, travel: 0, focus: 'idle' };
      return alarms.surging(g) && alarms.pressIn(g, at, t) ? at : null;
    };
  alarms.surge(0, 0, 0, { reach: 30, stop: 6, depth: 3, hold: 5 });
  let t = 0,
    frontAt = null,
    backAt = null;
  for (let i = 0; i < 30; i++) {
    t += 1 / 30;
    frontAt = step(front, 8, 0, t) ?? frontAt;
    backAt = step(back, 20, 0, t);
  }
  assert.ok(Math.hypot(front.fx, front.fz) > 0.5, 'the front rank is moving in');
  assert.equal(backAt, null, 'the press behind it has not started yet');
  for (let i = 0; i < 120; i++) {
    t += 1 / 30;
    frontAt = step(front, 8, 0, t) ?? frontAt;
    backAt = step(back, 20, 0, t) ?? backAt;
    step(near, 6.5, 0, t);
  }
  assert.ok(Math.abs(frontAt.x - 6) < 0.05 && frontAt.speed === 0, 'stopped at the ring, not past it');
  assert.ok(Math.abs(frontAt.yaw - -Math.PI / 2) < 1e-6, 'facing its middle');
  assert.ok(Math.abs(backAt.x - 17) < 0.05, 'the rank behind pressed in its full depth');
  assert.ok(Math.abs(near.fx + 0.5) < 0.05, 'one at the edge already moves only to it');
  for (let i = 0; i < 600 && (front.fx || front.fz); i++) {
    t += 1 / 30;
    step(front, 8, 0, t);
  }
  assert.equal(front.fx, 0, 'walked back once it was over');
  alarms.expire(t + 10);
  assert.equal(alarms.surges.length, 0);
  assert.equal(alarms.surging(front), false);
});

test('routines walk legs with eased starts, circles and ways to and fro', () => {
  const at = {};
  const g = {
    ax: 0,
    az: 0,
    ph: 0,
    T: 10,
    walkSpeed: 1.2,
    legs: [
      { t0: 0, tw: 4, x0: 0, z0: 0, dx: 4, dz: 0, dir: Math.PI / 2, len: 4, travel: 0, start: true, stop: true },
      { t0: 4, tw: 0, x0: 4, z0: 0, dx: 0, dz: 0, dir: 0, len: 0, travel: 4, role: 'sit', hide: false },
    ],
  };
  assert.equal(followRoutine(g, 0.05, at), true);
  assert.ok(at.speed > 0 && at.speed < 1.2, 'easing in');
  followRoutine(g, 2, at);
  assert.equal(at.speed, 1, 'four metres in four seconds');
  assert.equal(at.x, 2);
  followRoutine(g, 6, at, () => 0.5);
  assert.equal(at.focus, 'sit');
  assert.equal(at.head, 0.5);
  g.legs[1].hide = true;
  assert.equal(followRoutine(g, 6, at), false);
  const walker = { ax: 0, az: 0, ph: 0, sp: 1, len: 4, dx: 4, dz: 0, pathYaw: Math.PI / 2 };
  followRoutine(walker, 6, at);
  assert.equal(at.x, 2);
  assert.equal(at.yaw, Math.PI / 2 + Math.PI, 'turned back');
  const round = { ax: 0, az: 0, ph: 0, r: 2, w: 1 };
  followRoutine(round, 0, at);
  assert.equal(at.x, 2);
  assert.equal(at.speed, 2);
});

test('walks are fitted short of walls, and standers are set outside them', () => {
  const s = createSpaces({ id: 'world' });
  s.addCircle(s.worldSpace, 5, 0, 1);
  s.addCircle(s.worldSpace, 0, 10, 1);
  const fitWalk = createWalkFit(s);
  const walker = { ox: 0, oz: 0, bx: 10, bz: 0, sp: 1 };
  fitWalk(walker, s.worldSpace);
  assert.equal(walker.len, 10, 'stopped soon by the wall, it walks the longer way back from its spot');
  assert.equal(walker.pathYaw, -Math.PI / 2);
  const hemmed = { ox: 0, oz: 0, bx: 10, bz: 0, sp: 1 };
  s.addCircle(s.worldSpace, -3, 0, 1);
  fitWalk(hemmed, s.worldSpace);
  assert.ok(hemmed.len > 2 && hemmed.len < 4, 'short of the nearer wall');
  assert.equal(hemmed.pathYaw, Math.PI / 2);
  const stander = { ox: 0.2, oz: 10 };
  fitWalk(stander, s.worldSpace);
  assert.ok(Math.hypot(stander.ax, stander.az - 10) >= 1, 'set outside the collider');
  assert.equal(stander.fit, 3);
});

test('levels of detail hold on their edges and headings ease', () => {
  const ranges = { near: [12, 14], medium: [22, 26], light: [36, 40] };
  assert.equal(detailLevel(13 ** 2, 3, 1, ranges), 3);
  assert.equal(detailLevel(13 ** 2, 2, 1, ranges), 2);
  assert.equal(detailLevel(38 ** 2, 0, 1, ranges), 0);
  assert.equal(detailLevel(38 ** 2, 1, 1, ranges), 1);
  assert.equal(detailLevel(38 ** 2, 0, 2, ranges), 2);
  assert.equal(easeHeading(0, 1, 1, 2), 1);
  assert.equal(easeHeading(0, 1, 0.05, 2), 0.1);
  assert.ok(Math.abs(easeHeading(3, -3, 0.05, 2) - (3 + (2 * Math.PI - 6) * 0.1)) < 1e-12, 'the short way round');
});

test('the light budget lights the strongest sources in view, fades and never switches a light off', () => {
  const parent = new THREE.Group(),
    camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
  camera.position.set(0, 2, 0);
  camera.lookAt(0, 2, -10);
  camera.updateMatrixWorld();
  const budget = createLightBudget({ parent, count: 2, strength: s => s.power, flicker: () => 1 });
  const source = (z, power) => ({ x: 0, y: 1, z, r: 1, g: 0.6, b: 0.3, power, reach: 10, held: -1, flicker: 1 });
  const near = source(-5, 2),
    far = source(-30, 2),
    behind = source(6, 2),
    weak = source(-6, 0.01);
  budget.begin(camera);
  for (const s of [near, far, behind, weak]) budget.consider(s, 0, 2, 0, 1);
  budget.settle();
  assert.deepEqual(
    budget.picked.map(s => s.z),
    [-5, 6],
  );
  assert.equal(parent.children.length, 2);
  const lead = budget.fadeLights(0.1, 0, 1);
  assert.ok(budget.lights[near.held].intensity > 0);
  assert.equal(budget.lights[lead].position.z, -5);
  for (let i = 0; i < 40; i++) budget.fadeLights(0.1, 0, 1);
  assert.equal(budget.lights[near.held].intensity, 2);
  assert.equal(budget.due(0.1), true);
  assert.equal(budget.due(0.1), false);
  budget.soon();
  assert.equal(budget.due(0), true);
  const redraw = createShadowRedraw();
  const L = budget.lights[0];
  L.castShadow = true;
  assert.equal(
    redraw(
      L,
      2,
      () => 1,
      () => false,
    ),
    true,
  );
  assert.equal(L.shadow.needsUpdate, true);
  L.shadow.needsUpdate = false;
  L.shadow.map = {};
  assert.equal(
    redraw(
      L,
      4,
      () => 1,
      () => false,
    ),
    false,
    'nothing moved',
  );
  assert.equal(
    redraw(
      L,
      6,
      () => 2,
      () => false,
    ),
    true,
    'something moved',
  );
  assert.equal(
    redraw(
      L,
      7,
      () => 3,
      () => false,
    ),
    false,
    'not this frame',
  );
});

test('emitters fill the spawn record and hand each particle over', () => {
  const spawn = {},
    put = [];
  const emit = createParticleEmitters({ spawn, put: pool => put.push([pool, spawn.y, spawn.e1]), random: mulberry32(7) });
  emit.mist({ x: 0, z: 0, r: 5, size: 3 }, () => 10, 0, 'alpha');
  assert.ok(put[0][1] >= 10.25 && put[0][1] <= 10.85);
  emit.smoke({ x: 0, y: 0, z: 0, size: 2 }, 'alpha');
  for (let i = 0; i < 50; i++) emit.fire({ x: 0, y: 0, z: 0, size: 1, sparks: 1, halo: 1, soot: 1 }, 'add', 'alpha');
  assert.equal(put.length, 2 + 50 * 4);
  assert.equal(put.filter(([pool]) => pool === 'add').length, 150);
  // a thread of smoke is one small puff at a time, all of one pace and long in the air
  const puffs = [];
  const thin = createParticleEmitters({ spawn, put: () => puffs.push({ ...spawn }), random: mulberry32(7) });
  for (let i = 0; i < 40; i++) thin.smoke({ x: 0, y: 3, z: 0, size: 1.4, thread: true }, 'alpha');
  assert.equal(puffs.length, 40);
  assert.ok(puffs.every(({ size, life, vy, y }) => size < 0.5 && life > 10 && vy > 0.8 && vy < 1.6 && y === 3));
  const v = shakeOffset(new THREE.Vector3(), 1, 0, 1);
  assert.equal(v.length(), 0, 'spent');
  assert.ok(shakeOffset(new THREE.Vector3(), 1, 0.5, 1).length() < 0.18);
});

test('a flock wheels, banks and keeps from the lens, and one of it calls now and then', () => {
  const lens = new THREE.PerspectiveCamera();
  lens.position.set(0, 50, 0);
  const sounds = [];
  const flock = createFlock({
    count: 6,
    size: 1,
    look: wingedLook(),
    time: { value: 0 },
    lens,
    random: mulberry32(3),
    calls: { sound: (...a) => sounds.push(a), heard: 1e6, gap: [0, 0] },
  });
  for (let t = 0; t < 2; t += 0.1) flock.update(0, 50, 0, 20, 4, t);
  const m = flock.mesh.instanceMatrix.array;
  for (let i = 0; i < 6; i++)
    assert.ok(Math.hypot(m[i * 16 + 12], m[i * 16 + 13] - 50, m[i * 16 + 14]) >= 16 - 1e-4, 'kept clear (float32 matrices)');
  assert.ok(sounds.length > 0);
  assert.equal(flock.reach(4), 13, 'its height and the bob, at most 9 m');
});

test('cells show their near mesh near, their batched far copy far, and nothing past the distance', () => {
  const geo = new THREE.BoxGeometry(),
    mat = new THREE.MeshStandardMaterial();
  mat.onBeforeCompile = () => {};
  const cell = (cx, n) => {
    const mesh = new THREE.InstancedMesh(geo, mat, n),
      lo = new THREE.InstancedMesh(geo, mat, n);
    return { mesh, lo, cx, cz: 0, r: 10, full: n };
  };
  const cells = [cell(0, 4), cell(300, 4), cell(2000, 4)],
    parent = new THREE.Group(),
    lod = createCellLod();
  lod.batch(cells, parent);
  assert.equal(parent.children.length, 2, 'one batch for each 500 m square');
  lod.update(cells, 0, 0, 1000, 100, 1);
  assert.equal(cells[0].mesh.visible, true);
  assert.equal(cells[1].mesh.visible, false);
  assert.equal(lod.batches[0].visible, true);
  assert.equal(lod.batches[1].visible, false);
  assert.equal(cells[1].mesh.count, 4);
  lod.update(cells, 0, 0, 500, 100, 1);
  assert.equal(cells[1].mesh.count, 2, 'thinned past 45% of the distance');
  assert.equal(lod.batches[0].count, 6, 'four hidden slots before two visible far instances');
  lod.update(cells, 300, 0, 500, 100, 1);
  assert.equal(lod.batches[0].count, 2, 'hidden final cell does not reach the GPU');
  assert.equal(lod.batches[1].count, 0);
  lod.update(cells, 0, 0, 1000, 100, 1);
  assert.equal(lod.batches[0].count, 8, 'the original four slots return when in range');
});

test('cell detail can follow altitude while its visibility range stays horizontal', () => {
  const geo = new THREE.BoxGeometry(),
    mat = new THREE.MeshStandardMaterial();
  const cell = { mesh: new THREE.InstancedMesh(geo, mat, 1), lo: new THREE.InstancedMesh(geo, mat, 1), cx: 0, cy: 120, cz: 0, r: 10 };
  cell.mesh.castShadow = true;
  const lod = createCellLod(),
    cells = [cell];
  const [far] = lod.batch(cells, new THREE.Group());
  lod.update(cells, 0, 0, 200, 50, 1, 120);
  assert.ok(cell.mesh.visible && !far.visible);
  lod.update(cells, 0, 0, 200, 50, 1, 190);
  assert.ok(!cell.mesh.visible && far.visible);
  lod.update(cells, 0, 0, 200, 50, 1, 190, 2);
  assert.ok(cell.mesh.visible && !far.visible);
  lod.update(cells, 421, 0, 200, 50, 1, 120, 2);
  assert.ok(!cell.mesh.visible && !far.visible);
  assert.ok(far.customDepthMaterial && far.customDistanceMaterial);
});

test('by night whoever is filmed is lit from one side, more than the ground, with the rim across; by day nothing of it', () => {
  const lights = () => ({ fill: new THREE.SpotLight(), rim: new THREE.SpotLight(), bounce: new THREE.PointLight() });
  const l = new THREE.Vector3(0, 1.4, 0),
    p = new THREE.Vector3(10, 2.4, 0),
    toLens = new THREE.Vector3(1, 0, 0),
    up = new THREE.Vector3(0, 1, 0);
  const shareOn = (light, at, normal) => Math.max(0, new THREE.Vector3().subVectors(light.position, at).normalize().dot(normal));

  const night = lights(),
    rig = createStageLights(night);
  rig.update(p, l, false, 0, 1 / 60);
  assert.ok(shareOn(night.fill, l, toLens) > 1.3 * shareOn(night.fill, l, up), 'a face takes more of the key than the ground does');
  assert.ok(night.fill.position.z * night.rim.position.z < 0, 'the rim stands across from the key');
  const side = Math.sign(night.fill.position.z),
    drive = night.fill.intensity;
  rig.update(p, l, false, 0, 1 / 60);
  assert.equal(Math.sign(night.fill.position.z), side);

  const dim = lights();
  createStageLights({ ...dim, nightStrength: () => 0.5 }).update(p, l, false, 0, 1 / 60);
  assert.ok(dim.fill.intensity < drive && dim.fill.intensity > drive * 0.4, 'a place has its own strength');

  const lamp = lights(),
    fire = { position: new THREE.Vector3(0, 1.4, 4 * -side), intensity: 8, on: true, color: new THREE.Color(0xff9f4a) };
  createStageLights({ ...lamp, fire }).update(p, l, false, 0, 1 / 60);
  assert.equal(Math.sign(lamp.fill.position.z), -side, 'a lamp near by has the key come from its side');
  assert.ok(lamp.fill.color.r / lamp.fill.color.b > night.fill.color.r / night.fill.color.b, 'and warms it');

  const clouded = lights(),
    closed = createStageLights({ ...clouded, cloudFill: 0x000000, cloudKey: 0x808080 });
  closed.overcast(1);
  closed.update(p, l, false, 0, 1 / 60);
  assert.ok(clouded.rim.color.getHex() === 0, 'under a closed sky no moonlight stands behind them');
  assert.ok(Math.abs(clouded.fill.color.r - clouded.fill.color.b) < 1e-6, 'and the key is grey');

  // a lens that looks past somebody at a wall: the key is held for them, and the wall gets less of it
  const wall = new THREE.Vector3(-1, 0, 0),
    lightAt = (rig, at) => (rig.fill.intensity * Math.max(0, 1 - (rig.fill.position.distanceTo(at) / rig.fill.distance) ** 4) ** 2) / rig.fill.position.distanceTo(at) ** 1.2, // prettier-ignore
    past = (...people) => {
      const rigged = lights();
      createStageLights(rigged).update(p, l, false, 0, 1 / 60, people);
      return rigged;
    },
    who = { active: true, x: 5, y: 0.2, z: 0.4, height: 1.8 },
    alone = past(who),
    withOther = past(who, { ...who, x: 0.3 });
  assert.ok(
    lightAt(alone, l.clone().add(wall)) < 0.6 * lightAt(night, l.clone().add(wall)),
    'the wall behind them is no brighter than they are',
  );
  assert.ok(
    Math.abs(lightAt(alone, new THREE.Vector3(5, 1.6, 0.4)) / lightAt(night, l) - 1) < 0.25,
    'and they have what the aim would have',
  );
  assert.ok(Math.abs(withOther.fill.intensity - night.fill.intensity) < 1e-6, 'with somebody at the aim, the light is theirs');

  // a lens coming in by night: nothing jumps on the subject from one step to the next
  const coming = lights(),
    dolly = createStageLights(coming);
  let before = null;
  for (let far = 34; far > 8; far -= 0.1) {
    dolly.update(new THREE.Vector3(far, 2.4, 0), l, false, 0, 10);
    const now = [coming.fill.intensity, coming.fill.angle, coming.fill.position.x, coming.fill.position.y, coming.fill.position.z];
    before?.forEach((was, i) => assert.ok(Math.abs(now[i] - was) <= 0.06 * Math.max(4, Math.abs(was)), `step ${i} at ${far.toFixed(1)} m`));
    before = now;
  }

  const day = lights();
  createStageLights(day).update(p, l, false, 1, 1 / 60);
  assert.ok(day.fill.intensity < 1e-9 && day.rim.intensity < 1e-9, 'no light of the stage on a wide shot by day');
  const near = new THREE.Vector3(4, 1.6, 0),
    keyAt = sun => {
      const rigged = lights();
      createStageLights({ ...rigged, sunDirection: () => sun }).update(near, l, false, 1, 1 / 60);
      return rigged.fill.intensity;
    },
    usual = lights();
  createStageLights(usual).update(near, l, false, 1, 1 / 60);
  assert.ok(keyAt(new THREE.Vector3(-0.95, 0.3, 0)) > 2 * usual.fill.intensity, 'faces before the sun take a stronger key');
  for (const sun of [new THREE.Vector3(0.95, 0.3, 0), new THREE.Vector3(0, 1, 0)])
    assert.equal(keyAt(sun), usual.fill.intensity, 'and those it lights have what they had');
});

test('stage lights cut at a jump and keep their strength on the subject; keys and narrow framing', () => {
  const fill = new THREE.SpotLight(),
    rim = new THREE.SpotLight(),
    bounce = new THREE.PointLight();
  const stage = createStageLights({ fill, rim, bounce });
  const p = new THREE.Vector3(10, 2, 0),
    l = new THREE.Vector3(0, 1, 0);
  assert.equal(stage.update(p, l, false, 0, 1 / 60), true, 'the first frame is a cut');
  const night = fill.intensity;
  assert.ok(night > 0 && rim.intensity > 0);
  assert.equal(stage.update(p, l, false, 0, 1 / 60), false);
  assert.ok(Math.abs(fill.intensity - night) < 1e-9);
  // the light from behind falls on the players, wherever between them the lens looks; one far off or fallen counts for nothing
  const player = (x, z, more) => ({ x, z, active: true, pose: 'idle', ...more }),
    players = [player(-3, 2), player(-3, 4), player(-40, 0), player(-2, -4, { pose: 'dead' })];
  stage.update(p, l, false, 0, 100, players);
  const middle = rim.target.position,
    into = players.slice(0, 2).map(({ x, z }) => {
      const to = new THREE.Vector3(x, 1, z).sub(rim.position);
      return to.angleTo(middle.clone().sub(rim.position)) / rim.angle;
    });
  assert.ok(middle.x < -1 && middle.x > -3 && middle.z > 1 && middle.z < 4, `${middle.toArray()}`);
  assert.ok(Math.max(...into) < 0.65, `both well within its cone, whose outer part is soft: ${into}`);
  assert.ok(rim.position.x < middle.x, 'and from beyond them');
  const hangs = (beside, metres = 32) => {
    stage.update(new THREE.Vector3(metres, 2, 0), l, false, 0, 100, [player(0, -beside), player(0, beside)]);
    return fill.position.x;
  };
  assert.ok(hangs(7) > hangs(0) + 4, 'over a wide stage the fill hangs nearer the lens, to light the side that is seen');
  assert.ok(hangs(7, 16) > 6, 'and nearer by, the key of the night stands on that side');
  stage.update(p, l, true, 1, 1);
  assert.equal(fill.target.position.distanceTo(l), 0, 'a closer shot aims its key at the subject');
  const keys = [
    [0, 0, 0, 0, 0, 0, 0],
    [2, 2, 0, 0, 0, 0, 0],
    [4, 9, 0, 0, 0, 0, 0, 1],
  ];
  const at = cameraKeyAt(keys, 1, {});
  assert.equal(at.src, keys[0]);
  assert.equal(at.u, 0.5);
  assert.equal(cameraKeyAt(keys, 3, {}).dst, keys[1], 'a cut holds');
  assert.equal(cameraKeyAt(keys, 4.5, {}).src, keys[2]);
  const ferry = [
    [0, 0, 2, 0, 9, 1, 0, 1, 40, { steady: true }],
    [8, 16, 2, 0, 25, 1, 0, 0, 40, { steady: true }],
  ];
  assert.equal(cameraKeyAt(ferry, 2, {}).u, 0.25, 'a steady key keeps pace with a ferry');
  assert.equal(cameraKeyAt([[...ferry[0].slice(0, 9)], ferry[1]], 2, {}).u, 0.15625, 'any other eases');
  const frame = createNarrowFraming({ blocked: () => false });
  const shot = { p: new THREE.Vector3(10, 0, 0), l: new THREE.Vector3(), drawn: -1 };
  const lens = frame(shot, 10, 1 / 60, 60, 60, 0.6);
  assert.ok(shot.p.x > 10 && lens >= 60 - 5.5);
  const fresh = { p: new THREE.Vector3(10, 0, 0), l: new THREE.Vector3() };
  assert.equal(frame(fresh, 10, 1 / 60, 60, 60, 0.6), lens, 'a film that names no draw-back opens as one that starts at -1');
  assert.deepEqual(fresh.p.toArray(), shot.p.toArray());

  // Fire bounce light stays clear of foreground actors standing between lens and look target and preserves irradiance across decay.
  const fire = { position: new THREE.Vector3(-0.8, 2.8, -0.3), intensity: 10, on: true, flicker: 1 };
  const b2 = new THREE.PointLight(0xffa654, 0, 8, 2);
  const bSoft = new THREE.PointLight(0xffa654, 0, 8, 1.2);
  const s2 = createStageLights({ fill: new THREE.SpotLight(), rim: new THREE.SpotLight(), bounce: b2, fire });
  const sSoft = createStageLights({ fill: new THREE.SpotLight(), rim: new THREE.SpotLight(), bounce: bSoft, fire });
  const camPos = new THREE.Vector3(-8.5, 2.4, 1.15);
  const aimPos = new THREE.Vector3(0, 0.6, -0.2);
  s2.update(camPos, aimPos, false, 1, 1);
  sSoft.update(camPos, aimPos, false, 1, 1);
  const d2 = b2.position.distanceTo(aimPos);
  const dSoft = bSoft.position.distanceTo(aimPos);
  assert.ok(Math.abs(b2.intensity / d2 ** 2 - bSoft.intensity / dSoft ** 1.2) < 1e-6, 'irradiance at aim matches across decay');

  const foregroundActor = { active: true, pose: 'idle', x: -2.77, y: 0, z: 0.14, height: 2.12 };
  sSoft.update(camPos, aimPos, false, 1, 1, [foregroundActor]);
  const actorShoulder = new THREE.Vector3(foregroundActor.x, foregroundActor.y + foregroundActor.height * 0.85, foregroundActor.z);
  assert.ok(
    bSoft.position.distanceTo(actorShoulder) >= 1.8,
    `bounce light stays clear of foreground actor (${bSoft.position.distanceTo(actorShoulder).toFixed(2)} m)`,
  );
});

test('moving sources track their position without displacing a stationary cubemap', () => {
  const camera = new THREE.PerspectiveCamera();
  const budget = createLightBudget({ parent: new THREE.Group(), count: 2, strength: s => s.power, flicker: () => 1 });
  const source = (power, moving) => ({ x: 0, y: 0, z: -2, r: 1, g: 1, b: 1, reach: 10, held: -1, power, moving });
  const steady = source(1, false),
    bright = source(80, true),
    dim = source(60, true);
  budget.lights[0].castShadow = true;
  budget.begin(camera);
  for (const s of [steady, bright, dim]) budget.consider(s, 0, 0, 0, 1);
  budget.settle();
  assert.equal(steady.held, 0);
  assert.equal(bright.held, 1);
  assert.equal(dim.held, -1);
  bright.x = 3;
  budget.fadeLights(0.1, 0, 1);
  assert.equal(budget.lights[1].position.x, 3);
});

test('after a cut the lights stand at once with the flames of the new view', () => {
  const camera = new THREE.PerspectiveCamera(),
    budget = createLightBudget({ parent: new THREE.Group(), count: 2, strength: s => s.power, flicker: () => 1 }),
    row = [0, -4, -40, -44].map(z => ({ x: 0, y: 0, z, r: 1, g: 1, b: 1, reach: 10, held: -1, power: 3 })),
    lookFrom = z => {
      camera.position.z = z;
      camera.updateMatrixWorld();
      budget.begin(camera);
      for (const flame of row) budget.consider(flame, 0, 0, z, 1);
      budget.settle();
      budget.fadeLights(1 / 60, 0, 1);
      return row.map(({ held }) => (held < 0 ? 0 : budget.lights[held].intensity));
    };
  budget.cut();
  assert.deepEqual(lookFrom(3), [3, 3, 0, 0]);
  budget.cut();
  assert.equal(budget.due(0), true, 'it does not wait its turn');
  assert.deepEqual(lookFrom(-37), [0, 0, 3, 3]);
  assert.ok(
    lookFrom(3).every(shown => shown < 3),
    'without a cut they fade',
  );
});

test('a lane opens through a crowd as somebody walks it, widest at its line, and all is forgotten at a calm', () => {
  const s = createSpaces({ id: 'world' }),
    alarms = createCrowdAlarms({ steer: s.steer }),
    near = { ph: 0, ft: -1 },
    beside = { ph: 0, ft: -1 },
    far = { ph: 0, ft: -1 },
    ahead = { ph: 0, ft: -1 },
    at = {},
    step = (g, x, z, t) => {
      Object.assign(at, { x, z, yaw: 0, speed: 0, travel: 0, focus: 'talk' });
      return alarms.alarmed(g) && alarms.flee(g, at, t);
    };
  alarms.part(0, 0, 40, 0, 0, { half: 2, reach: 8, pace: 1, hold: 30 });
  let t = 0;
  for (let i = 0; i < 150; i++) {
    t += 1 / 30;
    step(near, 2, 0.4, t);
    step(beside, 2, 4, t);
    step(far, 2, 9, t);
    step(ahead, 30, 0.4, t);
  }
  assert.ok(Math.abs(near.fz - 1.9) < 0.05 && Math.abs(near.fx) < 1e-6, 'the nearest gives the most ground');
  assert.ok(Math.abs(beside.fz - 1) < 0.05, 'the next less, so that they keep apart');
  assert.ok(!far.fz && !ahead.fz, 'nobody out of reach, or whom the walker has not come to');
  step(near, 2, 0.4, t);
  assert.ok(Math.abs(Math.abs(at.yaw) - Math.PI) < 1e-6, 'facing the lane');
  alarms.calm();
  step(near, 2, 0.4, t);
  assert.equal(near.fz, 0);
  assert.equal(alarms.lanes.length, 0);
});

test('an alarm in a street sends people up and down it', () => {
  const s = createSpaces({ id: 'world' }),
    alarms = createCrowdAlarms({ steer: s.steer }),
    north = { ph: 0.2, ft: -1 },
    south = { ph: 3.1, ft: -1 };
  alarms.raise(0, 0, 0, 60, [0, 1]);
  for (let t = 1 / 30; t < 5; t += 1 / 30) {
    alarms.flee(north, { x: 6, z: -1 }, t);
    alarms.flee(south, { x: 6, z: 1 }, t);
  }
  assert.ok(north.fz < -12 && south.fz > 12);
  assert.ok(Math.abs(north.fx) < 4 && Math.abs(south.fx) < 4);
});

test('people packed in a street run up and down it without running through one another, and stand apart at its ends', () => {
  const alarms = createCrowdAlarms({ steer: (x, z, want) => want }),
    at = { x: 0, z: 0, yaw: 0, speed: 0 },
    crowd = Array.from({ length: 160 }, (_, i) => ({
      x: (i % 8) * 0.85,
      z: (Math.floor(i / 8) - 9.5) * 0.8,
      ph: (i * 2.399) % 6.28,
      ft: -1,
    }));
  let nearest = Infinity;
  for (let frame = 1; frame <= 480; frame++) {
    const t = frame / 30;
    if (frame % 140 === 1) alarms.raise(3, 0, t, 40, [0, 1]); // and again while they run
    alarms.expire(t);
    const now = crowd.map(one => {
      Object.assign(at, { x: one.x, z: one.z, yaw: 0, speed: 0 });
      alarms.flee(one, at, t);
      return [at.x, at.z];
    });
    for (let i = 0; i < now.length; i++)
      for (let j = i + 1; j < now.length; j++) nearest = Math.min(nearest, Math.hypot(now[i][0] - now[j][0], now[i][1] - now[j][1]));
  }
  assert.ok(nearest > 0.4, `two came within ${nearest.toFixed(2)} m of each other`);
  assert.ok(
    crowd.every(one => Math.abs(one.z + one.fz) >= 0.3 * 40 - 1e-6),
    'and nobody stopped near what they fled from',
  );
});
