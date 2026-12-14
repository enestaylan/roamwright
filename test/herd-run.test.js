import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { WebGLAttributes } from 'three/src/renderers/webgl/WebGLAttributes.js';
import { HORSE_BUCK_SECONDS, HORSE_TOSS_SECONDS, poseHorseAction } from '../motion/horse-action.js';
import { HERD_RUN_CUE, HERD_RUN_KIND, herdRunAt, herdRunState, herdRunStill, planHerdRun } from '../motion/herd-run.js';
import { bakeHerdRunGround, herdRunGroundReader, visitHerdRunLooks } from '../motion/herd-run-ground.js';
import { runArrays, runFigure } from '../motion/animal-run-cast.js';
import { bindRunLook, createHerdRunRenderer } from '../rendering/herd-run.js';

const PLAN = {
  seed: 7,
  centre: [40, -30],
  ring: { inner: 70, ranks: 3, rankGap: 4.5, spacing: 2.2, foalRoom: 1.2 },
  from: [
    { bearing: -1, pull: 0.6 },
    { bearing: 2, pull: 0.4 },
  ],
  start: 300,
  haltAt: 30,
  pace: [10, 13],
};

// The smallest distance between any two beasts out at a moment, on a grid of cells so the herd is not compared pair by pair.
function closest(state, count) {
  const cells = new Map();
  let nearest = Infinity;
  for (let i = 0; i < count; i++) {
    if (!state.shown[i]) continue;
    const key = `${Math.floor(state.x[i] / 4)},${Math.floor(state.z[i] / 4)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(i);
  }
  for (const [key, list] of cells) {
    const [cx, cz] = key.split(',').map(Number);
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        const other = cells.get(`${cx + dx},${cz + dz}`);
        if (other)
          for (const i of list)
            for (const j of other) if (i < j) nearest = Math.min(nearest, Math.hypot(state.x[i] - state.x[j], state.z[i] - state.z[j]));
      }
  }
  return nearest;
}

test('a herd run fills its ring with mares, stallions and foals at their mothers', () => {
  const run = planHerdRun(PLAN);
  assert.ok(run.adults > 250, `${run.adults} grown beasts`);
  let stallions = 0;
  for (let i = 0; i < run.adults; i++) if (run.kind[i] === HERD_RUN_KIND.stallion) stallions++;
  assert.ok(stallions > 0 && stallions < run.adults / 4);
  for (let f = run.adults; f < run.count; f++) {
    assert.equal(run.kind[f], HERD_RUN_KIND.foal);
    assert.equal(run.kind[run.mother[f]], HERD_RUN_KIND.mare);
  }
  assert.ok(run.count > run.adults, 'some mares have foals');
});

test('every beast halts at its place in the ring, facing its centre, by the halt', () => {
  const run = planHerdRun(PLAN),
    state = herdRunState(run),
    [cx, cz] = PLAN.centre;
  herdRunAt(run, herdRunStill(run) + 0.01, state);
  assert.equal(state.moving, 0);
  for (let i = 0; i < run.adults; i++) {
    const r = Math.hypot(state.x[i] - cx, state.z[i] - cz),
      toCentre = Math.atan2(cx - state.x[i], cz - state.z[i]),
      off = Math.abs(Math.atan2(Math.sin(toCentre - state.yaw[i]), Math.cos(toCentre - state.yaw[i])));
    assert.ok(r > PLAN.ring.inner - 0.01 && r < PLAN.ring.inner + 2 * PLAN.ring.rankGap + 0.01, `beast ${i} at ${r} m`);
    assert.ok(off < 0.02, `beast ${i} faces ${off} rad off the centre`);
    assert.equal(state.speed[i], 0);
  }
  for (let f = run.adults; f < run.count; f++) {
    const m = run.mother[f],
      apart = Math.hypot(state.x[f] - state.x[m], state.z[f] - state.z[m]);
    assert.ok(Math.abs(apart - Math.hypot(1.4, 0.7)) < 0.01, `foal ${f} ${apart} m from its mother`);
    assert.equal(state.yaw[f], state.yaw[m]);
  }
  assert.ok(herdRunStill(run) < PLAN.haltAt + 2 && herdRunStill(run) > PLAN.haltAt - 2);
});

test('no two beasts of a run come closer than a body apart on the way in or at the halt, ragged ranks or ruled', () => {
  for (const jitter of [0, 0.5]) {
    const run = planHerdRun({ ...PLAN, ring: { ...PLAN.ring, jitter } }),
      state = herdRunState(run);
    for (const t of [0, 8, 16, 24, 28, 29.5, 30.5, 34]) {
      herdRunAt(run, t, state);
      assert.ok(closest(state, run.count) > 1.4, `jitter ${jitter}, at ${t} s two beasts are ${closest(state, run.count)} m apart`);
    }
  }
});

test('a run gallops no faster than its fastest pace, slows to a stand and is the same every time', () => {
  const run = planHerdRun(PLAN),
    a = herdRunState(run),
    b = herdRunState(planHerdRun(PLAN));
  let last = new Float32Array(run.count);
  for (let t = 0; t < 34; t += 0.5) {
    herdRunAt(run, t, a);
    for (let i = 0; i < run.adults; i++) {
      assert.ok(a.speed[i] <= PLAN.pace[1] + 1e-6);
      assert.ok(a.travel[i] >= last[i] - 1e-3, 'nobody goes back');
    }
    last = Float32Array.from(a.travel);
  }
  herdRunAt(run, 21.3, a);
  herdRunAt(planHerdRun(PLAN), 21.3, b);
  assert.deepEqual(a.x, b.x);
  assert.deepEqual(a.cue, b.cue);
});

test('stallions buck only while running, and heads are tossed running and now and then once still', () => {
  const run = planHerdRun(PLAN),
    state = herdRunState(run);
  let bucks = 0,
    tossesRunning = 0,
    tossesStill = 0;
  for (let t = 0; t < 60; t += 0.25) {
    herdRunAt(run, t, state);
    for (let i = 0; i < run.count; i++) {
      if (state.cue[i] === HERD_RUN_CUE.buck) {
        bucks++;
        assert.equal(run.kind[i], HERD_RUN_KIND.stallion);
        assert.ok(state.speed[i] > 0);
        assert.ok(state.cueTime[i] < HORSE_BUCK_SECONDS);
      }
      if (state.cue[i] === HERD_RUN_CUE.toss) {
        assert.notEqual(run.kind[i], HERD_RUN_KIND.foal);
        assert.ok(state.cueTime[i] < HORSE_TOSS_SECONDS);
        if (state.speed[i] > 0) tossesRunning++;
        else tossesStill++;
      }
    }
  }
  assert.ok(bucks > 0 && tossesRunning > 0 && tossesStill > 0);
});

test('a buck throws the rump up over the forehand and the hinds out behind; a toss flings the head up and lets it down', () => {
  const rig = { leg: 1, seed: 30, yawRate: 0, joints: [[0, 1.2, 0]], legs: [{ fz: 0.5 }, { fz: 0.5 }, { fz: -0.7 }, { fz: -0.7 }] },
    manner = () => ({ dy: 0, dz: 0, pitch: 0, roll: 0, legs: Array.from({ length: 4 }, () => ({ w: 0 })) }),
    top = manner();
  poseHorseAction(top, rig, { kind: 'buck', time: 0.42 }, 0, 0);
  assert.ok(top.pitch > 0.3, 'nose down, rump up');
  assert.ok(top.dy > 0);
  assert.equal(top.legs[2].w + top.legs[3].w, 2);
  assert.ok(top.legs[2].y > 0.6 && top.legs[2].z < -1.2, 'the hinds lashed out behind');
  assert.equal(top.legs[0].w + top.legs[1].w, 0, 'the forefeet stay on the ground');
  const done = manner();
  poseHorseAction(done, rig, { kind: 'buck', time: HORSE_BUCK_SECONDS }, 0, 0);
  assert.equal(done.pitch, 0);
  assert.ok(poseHorseAction(manner(), rig, { kind: 'toss', time: 0.25 }, 0, 0) < -0.8);
  assert.equal(Math.abs(poseHorseAction(manner(), rig, { kind: 'toss', time: HORSE_TOSS_SECONDS }, 0, 0)), 0);
});

const INPUT = {
  build: 'riding',
  coat: 0x6e6c68,
  paces: [
    [2, 4],
    [10, 6],
  ],
  cues: [
    { kind: 'buck', speed: 6, seconds: 0.9, moments: 3 },
    { kind: 'toss', speed: 10, seconds: 0.8, moments: 3 },
  ],
  levels: [
    { skin: 0, from: 0, most: 8 },
    { skin: 1, cell: 0.15, from: 20 },
  ],
  figure: true,
};

test('a running horse is cast standing, at each pace and through each cue, at each level', () => {
  const arrays = runArrays(INPUT);
  assert.equal(arrays.levels.length, 2);
  for (const level of arrays.levels) {
    assert.deepEqual(
      level.paces.map(p => p.frames.length),
      [4, 6],
    );
    assert.deepEqual(
      level.cues.map(c => c.frames.length),
      [3, 3],
    );
    assert.ok(level.paces[1].stride > level.paces[0].stride);
    const points = level.stand.position.length;
    for (const pose of [...level.paces.flatMap(p => p.frames), ...level.cues.flatMap(c => c.frames)])
      assert.equal(pose.position.length, points, 'every pose of a level has the same points');
  }
  // the far level is gathered lighter than the middle one, and a buck's top is no gallop
  const [middle, far] = arrays.levels,
    triangles = level => (level.index ? level.index.length : level.stand.position.length / 3) / 3;
  assert.ok(triangles(far) < triangles(middle));
  assert.notDeepEqual(middle.cues[0].frames[1].position, middle.paces[1].frames[1].position);
  const first = runFigure(arrays, INPUT, new THREE.MeshBasicMaterial()),
    second = runFigure(arrays, INPUT, new THREE.MeshBasicMaterial(), undefined, first);
  assert.equal(second.near, first.near, 'figures of one look share one skin');
  assert.ok(first.near.attributes.position.count > middle.stand.position.length / 3);
});

test('a herd run is drawn from instances, with full figures for the nearest few', () => {
  const arrays = runArrays(INPUT),
    look = bindRunLook(arrays),
    material = new THREE.MeshBasicMaterial(),
    run = planHerdRun(PLAN),
    grown = { look, size: 1, spread: 0.1, figure: share => runFigure(arrays, INPUT, material, undefined, share) },
    dust = [];
  let terrainReads = 0;
  const herd = createHerdRunRenderer({
      run,
      looks: [grown, grown, { look, size: 0.6, spread: 0.1, figure: null }],
      material,
      ground: () => {
        terrainReads++;
        return 2;
      },
      figures: 3,
      figureReach: 25,
      onDust: (x, y, z, speed) => dust.push(speed),
      dustRate: 120,
    }),
    count = () => herd.group.children.reduce((n, m) => n + (m.isInstancedMesh && m.visible ? m.count : 0), 0);
  const preparedReads = terrainReads;
  assert.ok(preparedReads > 0);
  herd.update(20, 1 / 60, { x: 0, z: 0 });
  let shown = 0;
  for (let i = 0; i < run.count; i++) shown += herd.state.shown[i];
  assert.equal(count(), shown);
  assert.ok(dust.length >= 1 && dust.every(speed => speed >= 5));
  // the eye beside a beast at the halt: the nearest become figures and leave the instances
  const still = herdRunStill(run) + 1;
  herd.update(still, 1 / 60, { x: 0, z: 0 });
  const at = { x: herd.state.x[0], z: herd.state.z[0] };
  herd.update(still + 0.1, 1 / 60, at);
  assert.equal(count() + herd.figuresShown(), run.count, 'each new full figure leaves its instance on the same frame');
  herd.update(still + 0.2, 1 / 60, at);
  assert.equal(herd.figuresShown(), 3);
  assert.equal(count(), run.count - 3);
  for (const mesh of herd.group.children)
    if (mesh.isInstancedMesh && mesh.count) assert.equal(mesh.getMatrixAt(mesh.count - 1, new THREE.Matrix4()).elements[13], 2);
  herd.update(Math.min(...run.setOut) - 1, 1 / 60, at);
  assert.equal(count() + herd.figuresShown(), 0, 'seeking before the run clears full figures too');
  // given a view, only the beasts it can see are placed: a camera at the centre looking along +x sees about half the ring
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 2000);
  camera.position.set(PLAN.centre[0], 5, PLAN.centre[1]);
  camera.lookAt(PLAN.centre[0] + 100, 5, PLAN.centre[1]);
  camera.updateMatrixWorld();
  const view = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
  herd.update(still + 0.3, 1 / 60, { x: PLAN.centre[0], z: PLAN.centre[1] }, view);
  const seen = count();
  assert.ok(seen > run.count * 0.1 && seen < run.count * 0.5, `${seen} of ${run.count} placed`);
  assert.equal(terrainReads, preparedReads, 'live feet, dust, moving and standing bodies use the prepared contacts');
  herd.dispose();
});

test('a halted beast is written once and left alone until it moves again', () => {
  const arrays = runArrays(INPUT),
    look = bindRunLook(arrays),
    material = new THREE.MeshBasicMaterial(),
    run = planHerdRun({ ...PLAN, toss: { halted: 0 } }), // no tosses once still, so every halted beast stands
    grown = { look, size: 1, spread: 0.1, figure: null },
    ground = (x, z) => x * 0.01 + z * 0.005 + 2,
    herd = createHerdRunRenderer({ run, looks: [grown, grown, grown], material, ground, figures: 0 }),
    eye = { x: PLAN.centre[0], z: PLAN.centre[1] },
    stills = () => herd.group.children.filter(m => m.isInstancedMesh && m.userData.still && m.count),
    still = herdRunStill(run) + 2;
  herd.update(still, 1 / 60, eye);
  for (let i = 0; i < Math.ceil(run.count / 32); i++) herd.update(still, 1 / 60, eye); // drain the handover after this seek
  const meshes = stills();
  assert.equal(
    meshes.reduce((sum, m) => sum + m.count, 0),
    run.count,
  );
  // mark a place in each: an update that rewrote it would put the beast's own matrix back
  const versions = meshes.map(m => m.instanceMatrix.data.version);
  for (const m of meshes) m.instanceMatrix.array[12] = 12345;
  herd.update(still + 0.2, 1 / 60, eye);
  herd.update(still + 0.3, 1 / 60, eye);
  for (const [k, m] of meshes.entries()) {
    assert.equal(m.instanceMatrix.array[12], 12345, 'a halted beast is not written again');
    assert.equal(m.instanceMatrix.data.version, versions[k], 'nothing is sent up again');
  }
  // played back to the gallop, every beast leaves the still meshes for its paces and uses the contacts at its running spot
  herd.update(PLAN.haltAt - 6, 1 / 60, eye);
  assert.equal(stills().length, 0);
  const running = herd.group.children.filter(m => m.isInstancedMesh && !m.userData.still && m.count);
  assert.ok(running.length > 0);
  for (const m of running) {
    const a = m.instanceMatrix.array;
    for (let k = 0; k < m.count; k++) {
      const gx = a[k * 16 + 12],
        gy = a[k * 16 + 13],
        gz = a[k * 16 + 14];
      assert.ok(Math.abs(gy - ground(gx, gz)) < 0.01, 'running beast stands on the ground at its new spot');
    }
  }
  herd.dispose();
});

test('braking beasts share one moving draw per body level and join the still draw as they stop', () => {
  const arrays = runArrays({ ...INPUT, atlas: true }),
    look = bindRunLook(arrays),
    body = { look, size: 1, spread: 0, figure: null },
    run = planHerdRun(PLAN),
    herd = createHerdRunRenderer({
      run,
      looks: [body, body, body],
      figures: 0,
      material: new THREE.MeshStandardMaterial(),
      ground: () => 0,
      coarsestFrom: 90,
      shadowReach: 30,
    }),
    eye = { x: PLAN.centre[0], y: 230, z: PLAN.centre[1] },
    prepared = new Set(herd.group.children);
  for (const time of [PLAN.haltAt - 3, PLAN.haltAt, PLAN.haltAt + 0.15]) {
    herd.update(time, 1 / 60, eye);
    assert.ok(
      herd.group.children.every(m => prepared.has(m)),
      'the overhead view and the halt reuse the prepared buffers',
    );
    const moving = herd.group.children.filter(m => m.visible && !m.userData.still);
    assert.equal(moving.length, 1, 'one body draw from above, including when ranks brake at different speeds');
    const mesh = moving[0],
      frames = mesh.geometry.attributes.runFrame;
    assert.equal(mesh.geometry.index, look.levels.at(-1).stand.index);
    assert.equal(mesh.castShadow, false);
    assert.ok(new Set(frames.array.subarray(0, mesh.count)).size > 1, 'beasts in the same draw take different frames');
    const standing = herd.group.children.reduce((sum, m) => sum + (m.userData.still ? m.count : 0), 0);
    assert.equal(mesh.count + standing, run.count);
    if (time >= PLAN.haltAt) assert.ok(standing > 0 && mesh.count > 0);
  }
  herd.update(herdRunStill(run) + 1, 1 / 60, eye);
  assert.ok(
    herd.group.children.every(m => prepared.has(m)),
    'the standing ranks fit the original buffers',
  );
  herd.dispose();
});

test('each standing draw uploads at most one buffer span per frame, even when the handover is spread out', () => {
  const run = planHerdRun({ ...PLAN, toss: { halted: 0 } }),
    look = bindRunLook(runArrays(INPUT)),
    body = { look, size: 1, spread: 0 },
    tints = [new THREE.Color(0x123456), new THREE.Color(0xfedcba)],
    herd = createHerdRunRenderer({
      run,
      looks: [body, body, body],
      tints,
      figures: 0,
      material: new THREE.MeshStandardMaterial(),
      coarsestFrom: 1,
      maxStillJoins: 13,
      ground: () => 2,
    }),
    eye = { x: 0, y: 1000, z: 0 },
    matrix = new THREE.Matrix4(),
    colour = new THREE.Color(),
    poses = new Map();
  let uploads = 0,
    changedFrames = 0,
    partialFrames = 0;
  const gpu = WebGLAttributes({
    createBuffer: () => ({}),
    bindBuffer() {},
    bufferData() {
      uploads++;
    },
    bufferSubData() {
      uploads++;
    },
  });
  function checkUploads(mesh) {
    uploads = 0;
    gpu.update(mesh.instanceMatrix, 0);
    gpu.update(mesh.instanceColor, 0);
    assert.ok(uploads <= 1, 'matrix and tint share one physical upload');
    changedFrames += uploads;
  }
  function draw(t, view) {
    herd.update(t, 1 / 60, eye, view);
    let standing = 0,
      total = 0;
    const seen = new Set();
    for (const mesh of herd.group.children) {
      if (!mesh.visible) continue;
      total += mesh.count;
      if (mesh.userData.still) {
        checkUploads(mesh);
        standing += mesh.count;
      }
      for (let slot = 0; slot < mesh.count; slot++) {
        mesh.getMatrixAt(slot, matrix);
        mesh.getColorAt(slot, colour);
        const key = matrix.elements[12] + ',' + matrix.elements[14];
        assert.ok(!seen.has(key), 'each visible beast is drawn once');
        seen.add(key);
        const tint = colour.getHex();
        if (poses.has(key)) assert.equal(tint, poses.get(key));
        else poses.set(key, tint);
        assert.equal(matrix.elements[13], 2);
        if (!mesh.userData.still)
          assert.ok([0, -1].includes(mesh.geometry.attributes.runFrame.getX(slot)), 'waiting beasts use the standing pose');
      }
    }
    if (standing && standing < total) partialFrames++;
    return { standing, total };
  }
  const end = herdRunStill(run) + 1;
  let result = draw(end);
  assert.equal(result.standing, 13);
  assert.equal(result.total, run.count);
  const half = { intersectsSphere: sphere => sphere.center.x < PLAN.centre[0] };
  for (let i = 0; i < Math.ceil(run.count / 13) + 2; i++) result = draw(end, half);
  assert.ok(result.total > 0 && result.total < run.count);
  assert.equal(result.standing, result.total);
  for (let i = 0; i < Math.ceil(run.count / 13) + 2; i++) result = draw(end);
  assert.equal(result.standing, run.count);
  assert.equal(result.total, run.count);
  assert.ok(changedFrames > 2 && partialFrames > 2, 'both partial uploads and delayed joins were exercised');
  // Play the staggered halt continuously after the backward seek, with both shadowed and unshadowed batches.
  let previous = 0;
  for (let t = PLAN.haltAt - 2; t <= end; t += 1 / 60) {
    herd.update(t, 1 / 60, { x: PLAN.centre[0] + 70, z: PLAN.centre[1] });
    let standing = 0,
      total = 0;
    for (const mesh of herd.group.children) {
      if (!mesh.visible) continue;
      if (mesh.userData.still) {
        checkUploads(mesh);
        standing += mesh.count;
      }
      total += mesh.count;
    }
    assert.equal(total, run.count);
    assert.ok(standing - previous <= 13);
    previous = standing;
  }
  assert.equal(previous, run.count);
  herd.dispose();
});

test('gathered run atlas indices reproduce every posed corner and its coat', t => {
  t.mock.method(Math, 'random', () => 0.375);
  const input = { ...INPUT, levels: [{ skin: 1, from: 0, cell: 0.8 }], figure: false },
    [original] = runArrays(input).levels,
    [packed] = runArrays({ ...input, atlas: true }).levels,
    { index, atlas } = packed,
    poses = [original.stand, ...original.paces.flatMap(p => p.frames), ...original.cues.flatMap(c => c.frames)];
  assert.ok(atlas.vertices < index.length);
  for (let i = 0; i < index.length; i++) {
    const j = index[i];
    assert.equal(packed.aTag[j], original.aTag[i]);
    assert.deepEqual(packed.color.subarray(j * 3, j * 3 + 3), original.color.subarray(i * 3, i * 3 + 3));
    for (let f = 0; f < poses.length; f++) {
      const { position, normal } = poses[f],
        offset = 4 * (f * atlas.vertices + j);
      assert.deepEqual(atlas.data.subarray(offset, offset + 3), position.subarray(i * 3, i * 3 + 3));
      const n = i * 3;
      assert.equal(atlas.data[offset + 3], normal[n] + 128 + (normal[n + 1] + 128) * 256 + (normal[n + 2] + 128) * 65536);
    }
  }
});

test('planned heights and pitches follow each curved track and foal flank within one centimetre, including seeks and settle', () => {
  const run = planHerdRun({ ...PLAN, ring: { inner: 8, ranks: 2, spacing: 3 }, start: 70, wander: 6, foals: 0.8 }),
    state = herdRunState(run),
    looks = [
      { size: 1.1, spread: 0.2 },
      { size: 1.2, spread: 0.1 },
      { size: 0.65, spread: 0.15 },
    ],
    scale = new Float32Array(run.count),
    seed = 93;
  visitHerdRunLooks(run, looks, seed, (i, v) => {
    scale[i] = v;
  });
  const ground = (x, z) => 3 + 0.1 * x + 0.15 * z + 0.08 * Math.abs(x + z - 12) + 0.7 * Math.sin(x * 0.3) * Math.cos(z * 0.16);
  const table = bakeHerdRunGround(run, ground, looks, seed),
    reader = herdRunGroundReader(table, run.count);
  for (const t of [...Array.from({ length: 541 }, (_, i) => 16 + i / 30), 50, 22.12, 25.87, 51]) {
    herdRunAt(run, t, state);
    for (let i = 0; i < run.count; i++) {
      const x = state.x[i],
        z = state.z[i],
        reach = 1.6 * scale[i],
        sx = reach * Math.sin(state.yaw[i]),
        sz = reach * Math.cos(state.yaw[i]);
      reader.read(i, state.halted[i] ? Infinity : state.travel[i] - run.phase[i]);
      const pitch = 0.8 * Math.atan2(ground(x - sx, z - sz) - ground(x + sx, z + sz), 2 * reach);
      assert.ok(Math.abs(reader.y[i] - ground(x, z)) < 0.01);
      assert.ok(reach * Math.abs(reader.pitch[i] - pitch) < 0.01);
    }
  }
});
