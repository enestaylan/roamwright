// Great reptiles on two legs (geometry/saurian-*.js, motion/animals/saurian-pose.js, rendering/animals/saurian-figure.js): one build gives the same skins in any order,
// lighter with distance and shut at its seams; its feet stay where they are set down, its tail answers each step; no pose opens or folds its hide; it
// lies on the ground it falls to, and seeks back to where it was.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import * as THREE from 'three';
import {
  SAURIAN_BONES,
  SAURIAN_MANNERS,
  THEROPOD,
  WINGED_SAURIAN,
  createSaurianFigure,
  posedSkinGeometry,
  rememberCastMotion,
  saurianAtOnce,
  saurianMoment,
  saurianPose,
} from '../index.js';

const material = new THREE.MeshBasicMaterial(),
  KINDS = { theropod: THEROPOD, winged: WINGED_SAURIAN },
  skins = Object.fromEntries(
    Object.entries(KINDS).map(([name, build]) => [name, [0, 1, 2, 3].map(level => saurianAtOnce(build, { level }))]),
  ),
  hashOf = array =>
    createHash('sha256')
      .update(new Uint8Array(array.buffer, array.byteOffset, array.byteLength))
      .digest('hex'),
  make = (name, level = 1) =>
    createSaurianFigure({
      build: KINDS[name],
      manner: SAURIAN_MANNERS[name],
      material,
      prepared: [skins[name][level], skins[name][level]],
    }),
  /** Plays an act for some seconds and leaves the matrices fresh. */
  play = (figure, act, seconds, at = { x: 0, y: 0, z: 0, yaw: 0, seed: 0.3 }, ground = () => 0, from = 0) => {
    for (let i = 0; i < seconds * 60; i++) saurianPose(figure.rig, at, act, { dt: 1 / 60, t: from + i / 60, ground });
    figure.group.updateMatrixWorld(true);
    return figure;
  };

test('a build gives the same skins in any order, each lighter than the last and bound to its own bones', () => {
  const again = [3, 0, 2, 1].map(level => [level, saurianAtOnce(structuredClone(THEROPOD), { level })]);
  for (const [level, parts] of again)
    for (const name of ['position', 'color', 'normal', 'skinWeight'])
      assert.equal(hashOf(parts[name]), hashOf(skins.theropod[level][name]), `${name} at ${level}`);
  for (const [kind, levels] of Object.entries(skins)) {
    for (const [level, { position, index, skinIndex, skinWeight }] of levels.entries()) {
      assert.ok(position.every(Number.isFinite), kind);
      assert.ok(skinIndex.every(bone => bone < SAURIAN_BONES.length));
      for (let i = 0; i < skinWeight.length; i += 4)
        assert.ok(
          Math.abs(skinWeight[i] + skinWeight[i + 1] + skinWeight[i + 2] + skinWeight[i + 3] - 255) <= 2,
          `${kind} ${level}: weights at ${i}`,
        );
      if (level)
        assert.ok((index ?? position).length > 1.8 * (levels[level - 1].index ?? levels[level - 1].position).length, `${kind} ${level}`);
    }
  }
});

test('an animal in proportion: the head over the hips, the tail as long as the rest, the feet under its weight', () => {
  const { position } = skins.theropod[2],
    of = c => position.filter((_, i) => i % 3 === c),
    [x, y, z] = [0, 1, 2].map(of),
    hip = THEROPOD.hip;
  assert.ok(Math.abs(Math.min(...y)) < 0.03 * hip, 'its feet are on the ground');
  assert.ok(Math.max(...y) > 1.35 * hip && Math.max(...y) < 1.9 * hip);
  assert.ok(-Math.min(...z) > Math.max(...z), 'the tail outweighs the head');
  assert.ok(Math.max(...x) < 0.45 * hip, 'its arms are held in');
  assert.ok(Math.abs(Math.max(...x) + Math.min(...x)) < 1e-3 * hip, 'one side as the other, but for what thinning the skin leaves');
});

test('feet stay where they are set down, one is always down, and the tail swings against the step', () => {
  for (const name of Object.keys(KINDS)) {
    const figure = make(name),
      { rig: state } = figure,
      stride = SAURIAN_MANNERS[name].stride * KINDS[name].hip,
      speed = 1.1 * stride, // a full stride is a second or less
      at = { x: 0, y: 0, z: 0, yaw: 0, seed: 0.3 },
      feet = [figure.bones.footL, figure.bones.footR],
      last = [null, null],
      slid = [0, 0],
      up = [false, false],
      tail = [];
    play(figure, {}, 1.5, at); // until it has settled into its stance, both feet down
    const low = feet[0].matrixWorld.elements[13];
    let steps = 0;
    for (let i = 0; i < 400; i++) {
      at.z += speed / 60;
      saurianPose(state, at, {}, { dt: 1 / 60, t: 1 + i / 60, ground: () => 0 });
      figure.group.position.z = at.z;
      figure.group.updateMatrixWorld(true);
      const down = feet.map(foot => foot.matrixWorld.elements[13] < low + 0.002);
      if (i > 60) assert.ok(down[0] || down[1], `${name}: in the air at ${i}`);
      feet.forEach((foot, n) => {
        const z = foot.matrixWorld.elements[14];
        if (i > 60 && down[n] && last[n] !== null) slid[n] = Math.max(slid[n], Math.abs(z - last[n]));
        const high = foot.matrixWorld.elements[13] - low;
        if (!up[n] && high > 0.08 && i > 60) steps++;
        up[n] = high > (up[n] ? 0.03 : 0.08);
        last[n] = down[n] ? z : null;
      });
      tail.push(figure.bones.tail3.rotation.y);
    }
    assert.ok(Math.max(...slid) < 0.012, `${name}: a planted foot slid ${slid}`);
    const expected = (2 * speed * 340) / 60 / stride;
    assert.ok(Math.abs(steps - expected) <= 2, `${name}: ${steps} steps, ${expected} by its stride`);
    assert.ok(Math.max(...tail) > 0.05 && Math.min(...tail) < -0.05, `${name}: the tail balances`);
  }
});

const POSES = {
  guard: { guard: true },
  strike: { strike: true },
  reach: { reach: true },
  carry: { carry: true },
  held: { held: true },
  roar: { roar: true },
  dead: { dead: true },
  floored: { floored: true },
  flying: { air: 1, climb: 1 },
};
test('no pose opens a seam, folds the hide through itself or sinks it in the ground', () => {
  for (const name of Object.keys(KINDS)) {
    const rest = skins[name][2],
      n = rest.position.length / 3,
      index = rest.index ?? Uint32Array.from({ length: n }, (_, i) => i),
      // points at one place are one point of the hide
      at = new Map(),
      twin = Int32Array.from({ length: n }, (_, i) => {
        const key = [0, 1, 2].map(c => Math.round(rest.position[i * 3 + c] * 1e5)).join();
        if (!at.has(key)) at.set(key, i);
        return at.get(key);
      });
    for (const [pose, act] of Object.entries(POSES)) {
      if (act.air && name !== 'winged') continue;
      const figure = make(name, 2);
      play(figure, {}, 0.3);
      play(figure, act, 2.3);
      const { position } = posedSkinGeometry(figure.mesh).attributes,
        P = position.array,
        far = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]),
        was = (a, b) => {
          const R = rest.position;
          return Math.hypot(R[a * 3] - R[b * 3], R[a * 3 + 1] - R[b * 3 + 1], R[a * 3 + 2] - R[b * 3 + 2]);
        };
      let open = 0,
        torn = 0,
        low = 9;
      for (let i = 0; i < n; i++) {
        open = Math.max(open, far(i, twin[i]));
        low = Math.min(low, P[i * 3 + 1]);
      }
      for (let i = 0; i < index.length; i += 3)
        for (const [a, b] of [
          [index[i], index[i + 1]],
          [index[i + 1], index[i + 2]],
          [index[i + 2], index[i]],
        ])
          torn = Math.max(torn, far(a, b) - was(a, b));
      if (process.env.SHOW) console.log(name, pose, 'open', open.toFixed(4), 'torn', torn.toFixed(3), 'low', low.toFixed(3));
      assert.ok(open < 0.005, `${name} ${pose}: a seam stands ${open} m open`);
      assert.ok(torn < (name === 'winged' ? 0.3 : 0.12), `${name} ${pose}: an edge is drawn out by ${torn} m`);
      assert.ok(low > -0.08, `${name} ${pose}: ${low} m under the ground`);
    }
  }
});

test('seeking back gives the same step, blow, seizing and fall', () => {
  for (const name of Object.keys(KINDS)) {
    const figure = make(name),
      at = { x: 0, y: 0, z: 0, yaw: 0, seed: 0.6 };
    saurianPose(figure.rig, at, {}, { dt: 1 / 60, t: 0 });
    const rewind = rememberCastMotion(figure);
    const run = () => {
      const frames = [];
      Object.assign(at, { x: 0, z: 0, yaw: 0 });
      for (let i = 1; i < 120; i++) {
        at.x += 0.01;
        at.z += 0.02;
        at.yaw += 0.01;
        saurianPose(figure.rig, at, i < 30 ? { reach: true } : i < 60 ? { carry: true } : i < 90 ? { strike: true } : { dead: true }, {
          dt: 1 / 60,
          t: i / 60,
        });
        figure.group.updateMatrixWorld(true);
        for (const bone of Object.values(figure.bones)) frames.push(...bone.matrixWorld.elements);
      }
      return hashOf(Float32Array.from(frames));
    };
    const first = run();
    rewind();
    assert.equal(run(), first, name);
  }
});

test('the moments a host is cast from stand on the ground and stride by the build', () => {
  const figure = make('theropod');
  saurianMoment(figure.rig, 0, false);
  figure.group.updateMatrixWorld(true);
  const rest = figure.bones.footL.matrixWorld.elements[13];
  for (let i = 0; i < 16; i++) {
    saurianMoment(figure.rig, i / 16, true);
    figure.group.updateMatrixWorld(true);
    const low = Math.min(...['footL', 'footR'].map(foot => figure.bones[foot].matrixWorld.elements[13]));
    assert.ok(Math.abs(low - rest) < 0.002, `moment ${i}: ${low}`);
  }
});

test('at rest it stands with one foot ahead, gives its weight from leg to leg, and its feet stay where they are', () => {
  for (const name of Object.keys(KINDS)) {
    const figure = make(name),
      at = { x: 0, y: 0, z: 0, yaw: 0, seed: 0.3 },
      { hip } = KINDS[name];
    play(figure, {}, 1.5, at);
    const feet = [figure.bones.footL, figure.bones.footR],
      where = () => feet.map(foot => [12, 13, 14].map(i => foot.matrixWorld.elements[i])),
      first = where(),
      aside = [];
    assert.ok(Math.abs(first[0][2] - first[1][2]) > 0.1 * hip, `${name}: square on both feet`);
    for (let i = 0; i < 1800; i++) {
      saurianPose(figure.rig, at, {}, { dt: 1 / 60, t: 1.5 + i / 60, ground: () => 0 });
      figure.group.updateMatrixWorld(true);
      aside.push(figure.bones.hips.position.x);
      where().forEach((foot, n) =>
        foot.forEach((v, k) => assert.ok(Math.abs(v - first[n][k]) < 0.012 * hip, `${name}: foot ${n} slid ${v - first[n][k]} at ${i}`)),
      );
    }
    assert.ok(Math.max(...aside) - Math.min(...aside) > 0.08 * hip, `${name}: never shifts its weight`);
  }
});

test('it looks at the height it is told, and a metre over the ground it stands on where it is told none', () => {
  const nod = watch => {
      const figure = make('theropod');
      play(figure, { watch: { x: 0, z: 9, ...watch } }, 2);
      return figure.rig.lookPitch;
    },
    high = 1.5 * THEROPOD.hip;
  assert.ok(Math.abs(nod({ y: high })) < 0.005, `${nod({ y: high })}`);
  assert.ok(Math.abs(nod({}) - nod({ y: 1 })) < 1e-6);
});
