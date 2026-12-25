// Beasts of any number of limbs (geometry/limbed-*.js, geometry/props/limb*.js, rendering/animals/limbed-figure.js): one build gives the same skins in any order, lighter
// with distance and shut at their seams; feet stay where they are set down in a walk, a run and a turn, in the order of the gait; no pose opens the hide;
// a beast lies on the ground it falls to and seeks back to where it was.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { bindLimbChain, carried, turnedAfter } from '../motion/bodies/limb-chain.js';
import { createLimbedGait } from '../motion/animals/limbed-gait.js';
import {
  LIMBED_MANNERS,
  PROWLER,
  SIX_HANDED,
  createLimbedFigure,
  limbedAtOnce,
  limbedBones,
  limbedPose,
  posedSkinGeometry,
  rememberCastMotion,
} from '../index.js';
import { HIDE } from '../geometry/animals/hide-tags.js';

// one on three legs, of the prowler's numbers: a foreleg in the middle
const [FORE, HIND] = PROWLER.limbs,
  THREE_LEGGED = {
    ...PROWLER,
    limbs: [{ ...FORE, single: true, at: FORE.at.map(([, y, z]) => [0, y, z]), blade: [[0, 0.95, 0.36, 0.11]], phase: 0.5 }, HIND],
  },
  KINDS = { prowler: PROWLER, sixHanded: SIX_HANDED, threeLegged: THREE_LEGGED },
  manners = { ...LIMBED_MANNERS, threeLegged: LIMBED_MANNERS.prowler },
  material = new THREE.MeshBasicMaterial(),
  skins = Object.fromEntries(
    Object.entries(KINDS).map(([name, build]) => [name, [0, 1, 2, 3].map(level => limbedAtOnce(build, { level }))]),
  ),
  make = (name, level = 1) =>
    createLimbedFigure({ build: KINDS[name], manner: manners[name], material, prepared: [skins[name][level], skins[name][level]] }),
  play = (figure, act, seconds, at = { x: 0, y: 0, z: 0, yaw: 0, seed: 0.3 }, from = 0) => {
    for (let i = 0; i < seconds * 60; i++) limbedPose(figure.rig, at, act, { dt: 1 / 60, t: from + i / 60, ground: () => 0 });
    figure.group.updateMatrixWorld(true);
    return figure;
  };

test('a build gives the same skins in any order, each lighter than the last and bound to its own bones', () => {
  for (const level of [3, 0]) {
    const again = limbedAtOnce(structuredClone(PROWLER), { level });
    for (const name of ['position', 'color', 'normal', 'skinWeight']) assert.deepEqual(again[name], skins.prowler[level][name], name);
  }
  for (const [kind, levels] of Object.entries(skins)) {
    const bones = limbedBones(KINDS[kind]).length;
    for (const [level, { position, index, skinIndex }] of levels.entries()) {
      assert.ok(position.every(Number.isFinite), kind);
      assert.ok(skinIndex.every(bone => bone < bones));
      if (level) assert.ok(index.length > 1.5 * levels[level - 1].index.length, `${kind} ${level}`);
    }
  }
});

test('animals in proportion: feet on the ground, one side as the other, the shoulders about the height of the hip', () => {
  for (const [kind, build] of Object.entries(KINDS)) {
    const { position } = skins[kind][3],
      [x, y] = [0, 1].map(c => position.filter((_, i) => i % 3 === c));
    assert.ok(Math.abs(Math.min(...y)) < 0.01 * build.hip, kind);
    assert.ok(Math.max(...y) > 1.05 * build.hip && Math.max(...y) < 1.6 * build.hip, kind);
    assert.ok(Math.abs(Math.max(...x) + Math.min(...x)) < 2e-3, kind);
  }
});

test('a head can have more eyes than two: those in the middle look out over its nose, one as its mirror', () => {
  const { eye } = PROWLER.head,
    middle = { at: [0, 0.2, 0.42], look: [0, 0.6, 0.8] },
    made = limbedAtOnce({ ...PROWLER, head: { ...PROWLER.head, middleEyes: [middle] } }),
    // the balls' points alone, by their tag
    balls = ({ position, aHide }) => {
      const at = [];
      for (let i = 0; i < position.length / 3; i++)
        if (Math.round(aHide[i * 4 + 2]) === HIDE.eye) at.push([position[i * 3], position[i * 3 + 1], position[i * 3 + 2]]);
      return at;
    },
    size = eye.r * PROWLER.head.long,
    near = balls(made).filter(([x]) => Math.abs(x) < 1.1 * size);
  assert.equal(balls(skins.prowler[3]).filter(([x]) => Math.abs(x) < 1.1 * size).length, 0);
  assert.ok(near.length > 40);
  assert.equal(balls(made).length, 1.5 * balls(skins.prowler[3]).length);
  assert.ok(Math.abs(Math.max(...near.map(p => p[0])) + Math.min(...near.map(p => p[0]))) < 0.1 * size);
});

test('a limb brings its palm where it is told, however the body is turned, and a straight limb points at what is out of reach', () => {
  const at = [
      [0.1, 1, 0],
      [0.2, 0.6, -0.2],
      [0.15, 0.2, 0.05],
      [0.15, 0.05, 0.1],
    ],
    bones = Array.from({ length: 5 }, () => ({ quaternion: new THREE.Quaternion() })),
    limb = bindLimbChain(at, bones),
    body = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.4, -0.3, 0.2)).toArray(),
    hand = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 0, 0)).toArray(),
    root = [0, 1.1, 0.05],
    reached = palm => {
      limb.solve(root, body, palm, hand, [0, 0, 0, 1]);
      let q = body,
        p = root;
      for (let i = 0; i < 3; i++) {
        q = turnedAfter(q, bones[i].quaternion.toArray());
        const way = carried(
          q,
          at[i + 1].map((v, c) => v - at[i][c]),
        );
        p = p.map((v, c) => v + way[c]);
      }
      return p;
    };
  for (const palm of [
    [0.3, 0.3, 0.3],
    [-0.1, 0.45, -0.3],
    [0.1, 1.3, 0.5],
  ])
    reached(palm).forEach((v, c) => assert.ok(Math.abs(v - palm[c]) < 1e-3, `${palm}: ${v}`));
  const far = reached([0, 1, 9]);
  assert.ok(far[2] > 0.7 && far.every(Number.isFinite));
});

/** The height of a prowler's head as it stands. */
const figureHead = () => play(make('prowler'), {}, 0.5).bones.head.getWorldPosition(new THREE.Vector3()).y;

const PACES = { walk: [1.1, 0], turn: [1.1, 0.8], run: [7, 0] };
test('feet stay where they are set down at every pace, and a slow beast always has one down', () => {
  for (const name of Object.keys(KINDS))
    for (const [pace, [speed, turn]] of Object.entries(PACES)) {
      const figure = make(name),
        { rig } = figure,
        at = { x: 0, y: 0, z: 0, yaw: 0, seed: 0.3 },
        palms = rig.limbs.map((limb, i) => Object.values(figure.bones).filter(bone => /Palm/.test(bone.name))[i]),
        last = palms.map(() => null);
      let slid = 0,
        steps = 0,
        aloft = 0;
      for (let i = 0; i < 300; i++) {
        at.yaw += turn / 60;
        at.x += (Math.sin(at.yaw) * speed) / 60;
        at.z += (Math.cos(at.yaw) * speed) / 60;
        limbedPose(rig, at, {}, { dt: 1 / 60, t: i / 60, ground: () => 0 });
        figure.group.position.set(at.x, 0, at.z);
        figure.group.rotation.y = at.yaw;
        figure.group.updateMatrixWorld(true);
        const down = rig.gait.feet.filter(foot => foot.swing < 0).length;
        if (i > 60 && !down) aloft++;
        rig.limbs.forEach((limb, n) => {
          const e = palms[n].matrixWorld.elements,
            still = rig.gait.feet[limb.foot].swing < 0;
          if (i > 90 && still && last[n]) slid = Math.max(slid, Math.hypot(e[12] - last[n][0], e[14] - last[n][1]));
          if (last[n] && !still) steps++;
          last[n] = still ? [e[12], e[14]] : null;
        });
      }
      const allowed = pace === 'run' ? 0.09 : 0.012;
      assert.ok(slid < allowed, `${name} ${pace}: a foot that is down slid ${slid.toFixed(4)}`);
      assert.ok(steps > 6, `${name} ${pace}: ${steps} steps`);
      if (pace !== 'run') assert.equal(aloft, 0, `${name} ${pace}`);
    }
});

const ACTS = {
  guard: { guard: true },
  strike: { strike: true },
  reach: { reach: true },
  carry: { carry: true },
  held: { held: true },
  roar: { roar: true },
  low: { low: true },
  limp: { limp: true },
  leap: { air: 1 },
  climb: { climb: 1 },
  floored: { floored: true },
  dead: { dead: true },
};
test('no foot is left behind as a beast sets out', () => {
  const pairs = [
      { z: -0.45, walk: 0, run: 0 },
      { z: 0.45, walk: 0.25, run: 0.45 },
    ],
    feet = pairs.flatMap(({ z, walk, run }) => [1, -1].map(side => ({ rest: [0.1 * side, 0, z], walk: walk + (side < 0 ? 0.5 : 0), run }))),
    pace = 2,
    at = { x: 0, y: 0, z: 0 },
    gait = createLimbedGait(feet, { hip: 0.9 });
  let farthest = 0;
  for (let frame = 0; frame < 240; frame++) {
    if (frame > 60) at.z += pace / 60;
    gait.advance(at, 1 / 60, 1, null);
    for (const foot of gait.feet) farthest = Math.max(farthest, Math.hypot(foot.at[0] - foot.rest[0], foot.at[2] - foot.rest[2]));
  }
  assert.ok(farthest < 1, `a foot trails ${farthest.toFixed(2)} hip heights from its place`);
});

test('no act opens a crease or a hole in the hide, and none sinks a beast into the ground', () => {
  for (const [name, build] of Object.entries(KINDS)) {
    const figure = make(name, 3),
      rest = posedSkinGeometry(figure.mesh).attributes.position.array.slice(),
      { index } = skins[name][3],
      longest = array => {
        let most = 0;
        for (let i = 0; i < index.length; i += 3)
          for (let k = 0; k < 3; k++) {
            const a = 3 * index[i + k],
              b = 3 * index[i + ((k + 1) % 3)];
            most = Math.max(most, Math.hypot(array[a] - array[b], array[a + 1] - array[b + 1], array[a + 2] - array[b + 2]));
          }
        return most;
      },
      was = longest(rest);
    for (const [act, asked] of Object.entries(ACTS)) {
      const fresh = make(name, 3);
      play(fresh, asked, act === 'strike' ? 1.05 : 2.4);
      const { array } = posedSkinGeometry(fresh.mesh).attributes.position;
      assert.ok(array.every(Number.isFinite), `${name} ${act}`);
      const longer = longest(array);
      assert.ok(longer < was + 0.17 * build.hip, `${name} ${act}: an edge of ${longer.toFixed(3)} m, ${was.toFixed(3)} at rest`);
      let low = 0;
      for (let i = 1; i < array.length; i += 3) low = Math.min(low, array[i]);
      // one that climbs or hangs from another's jaws is off the ground
      if (act !== 'climb' && act !== 'limp') assert.ok(low > -0.16 * build.hip, `${name} ${act}: ${low.toFixed(3)} m under the ground`);
    }
  }
});

test('one that lies dead has every hand and foot down on the ground, and its head', () => {
  for (const name of Object.keys(KINDS)) {
    const figure = play(make(name), { dead: true }, 4),
      at = new THREE.Vector3(),
      high = bone => bone.getWorldPosition(at).y / KINDS[name].hip,
      palms = Object.values(figure.bones).filter(bone => /Palm/.test(bone.name));
    for (const palm of palms) assert.ok(high(palm) < 0.16, `${name} ${palm.name}: ${high(palm).toFixed(3)} of its height off the ground`);
    assert.ok(high(figure.bones.head) < 0.45, `${name}: its head at ${high(figure.bones.head).toFixed(3)}`);
  }
});

test('one that fell is put back as it stood when a scene is wound back', () => {
  const figure = make('prowler'),
    wind = rememberCastMotion(figure);
  play(figure, {}, 0.5);
  const stood = figure.bones.hips.position.y;
  play(figure, { dead: true }, 3);
  assert.ok(figure.bones.hips.position.y < 0.6 * stood);
  wind();
  play(figure, {}, 0.5);
  assert.ok(Math.abs(figure.bones.hips.position.y - stood) < 0.02);
});

test('it turns its head to what it watches, up or down to the height it is told', () => {
  const facing = y => {
    const figure = make('prowler');
    play(figure, { watch: { x: 2, y, z: 6 } }, 2);
    return new THREE.Vector3(0, 0, 1).applyQuaternion(figure.bones.head.getWorldQuaternion(new THREE.Quaternion()));
  };
  const [low, level, high] = [0, figureHead(), 5].map(facing);
  assert.ok(low.y < level.y - 0.05 && level.y < high.y - 0.2, `${low.y} ${level.y} ${high.y}`);
  assert.ok(Math.abs(level.y) < 0.12, `level: ${level.y}`);
  assert.ok(low.x > 0.15 && high.x > 0.15);
});
