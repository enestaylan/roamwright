import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildPassage, createPassageTravel, createPassageSurface, createPassageRoute, createFigurePose } from '../index.js';
import { DT, LOOK, people } from './figure-stage.js';
import { FORE_L, FORE_R, HAND_L, HAND_R, SHIN_L, SHIN_R, SHOULDERS, TOE_L, TOE_R } from '../geometry/bodies/figure-bones.js';
const person = people();
const world = bone => bone.getWorldPosition(new THREE.Vector3());
const ground = (x, z) => 0.11 * x + 0.17 * z + 0.023 * Math.sin(z * 6);
function crossing(look, back = false) {
  const a = person(look, { yaw: 0.28 });
  const pose = createFigurePose({ ground, random: () => 0.5 });
  a.pose = 'crawl';
  pose.takePose(a);
  const length = back ? -2.3 : 2.3;
  a.move = pose.newMove(a, length * Math.sin(a.yaw), length * Math.cos(a.yaw), 5, undefined, { back });
  function tick(dt) {
    pose.travel(a, dt);
    pose.poseActor(a, 0, dt, a.move?.t ?? 5);
  }
  return { a, pose, tick };
}

test('a move carries the weight on the actual hands, knees and toes on a bank', () => {
  for (const look of [
    LOOK,
    { ...LOOK, child: true, h: 0.61, slim: 0.91, grip: true, leftGrip: true },
    { ...LOOK, h: 1.18, w: 1.12, handless: true },
  ]) {
    const { a, tick } = crossing(look, !!look.child);
    const maxima = { hand: 0, knee: 0, toe: 0, skate: 0 };
    const count = [0, 0, 0, 0],
      last = [null, null, null, null];
    for (let i = 1; i < 280; i++) {
      tick(DT);
      if (i < 19) continue;
      // A planted hand bends back at the wrist. Leaving pronation here too
      // twists the skin between the cuff and the palm down to a point.
      for (const { quaternion: q } of [a.handL, a.handR]) assert.ok(Math.abs(q.y) < 0.3 * Math.abs(q.w), 'wrist twist');
      const { hands, knees } = a.move.crawl;
      const points = [...hands, ...knees],
        bones = [a.handL, a.handR, a.shinL, a.shinR];
      for (let j = 0; j < 4; j++) {
        const p = points[j],
          bone = bones[j],
          v = world(bone);
        const aim = new THREE.Vector3(p.x, ground(p.x, p.z) + look.h * (p.lift + (j < 2 ? 0.026 * Math.max(1, bone.scale.x) : 0.061)), p.z);
        const name = j < 2 ? 'hand' : 'knee';
        maxima[name] = Math.max(maxima[name], v.distanceTo(aim));
        if (j >= 2) {
          const toe = world(j === 2 ? a.toesL : a.toesR);
          maxima.toe = Math.max(maxima.toe, Math.abs(toe.y - ground(toe.x, toe.z) - p.lift * look.h));
        }
        if (p.weight === 1) {
          if (last[j]) maxima.skate = Math.max(maxima.skate, v.distanceTo(last[j]));
          else count[j]++;
          last[j] = v;
        } else last[j] = null;
      }
    }
    assert.ok(
      count.every(n => n >= 6),
      'each hand and knee repeatedly accepts the load',
    );
    assert.ok(maxima.hand < 1e-7 && maxima.knee < 1e-7 && maxima.skate < 1e-7);
    assert.ok(maxima.toe < 0.001);
    if (look.handless) assert.equal(a.handR.scale.x, 0.001);
    assert.equal(a.head.scale.y, look.child ? 1.22 : 1);
  }
});

test('the skin of a loaded hand is whole over the wrist at both details, and bends there with the forearm', () => {
  const { a, tick } = crossing({ ...LOOK, child: true, h: 0.61, slim: 0.91 });
  tick(1.5);
  const meshes = a.group.children.filter(m => m.isSkinnedMesh);
  assert.equal(meshes.length, 2);
  for (const { geometry } of meshes) {
    const { position, skinIndex } = geometry.attributes,
      corners = geometry.index.array,
      place = i => [position.getX(i), position.getY(i), position.getZ(i)].map(v => v.toFixed(5)).join();
    for (const [fore, hand] of [
      [FORE_L, HAND_L],
      [FORE_R, HAND_R],
    ]) {
      const sides = new Map(),
        bent = new Set();
      for (let i = 0; i < corners.length; i++) {
        const [from, to] = [corners[i], corners[i % 3 === 2 ? i - 2 : i + 1]],
          bones = [skinIndex.getX(from), skinIndex.getY(from)];
        if (bones.includes(hand) && bones.includes(fore)) bent.add(from);
        if (![fore, hand].includes(bones[0]) || ![fore, hand].includes(skinIndex.getX(to))) continue;
        const key = [place(from), place(to)].sort().join(' ');
        sides.set(key, { count: (sides.get(key)?.count ?? 0) + 1, down: SHOULDERS - position.getY(from) });
      }
      assert.ok(bent.size >= 5, 'the wrist is stiff');
      for (const { count, down } of sides.values()) assert.ok(count > 1 || down < 0.632 || down > 0.66, `open ${down} m down the arm`);
    }
  }
});

const joints = a =>
  [a.legL, a.legR, a.shinL, a.shinR, a.toesL, a.toesR, a.pelvis, a.chest, a.armL, a.armR, a.foreL, a.foreR, a.handL, a.handR, a.head].map(
    world,
  );
function sameJoints(a, reference) {
  joints(a).forEach((v, i) => assert.ok(v.distanceTo(reference[i]) < 1e-7, `joint ${i} drifted ${v.distanceTo(reference[i])}`));
}

test('a direct seek, a pause and a rewind land on the same loaded limbs', () => {
  const { a, tick } = crossing(LOOK);
  for (let i = 0; i < 125; i++) tick(DT);
  const reference = joints(a);
  for (let i = 0; i < 15; i++) tick(0);
  sameJoints(a, reference);
  const fresh = crossing(LOOK);
  fresh.tick(125 * DT);
  sameJoints(fresh.a, reference);
  tick(1.7);
  a.move.t = 125 * DT;
  tick(0);
  sameJoints(a, reference);
});

test('contact axes are returned to the pose pipeline, including on interruption', () => {
  const { a, tick, pose } = crossing(LOOK);
  tick(1.5);
  assert.ok(a.chest.position.z > 0.16);
  a.move = null;
  a.pose = 'kneel';
  pose.takePose(a);
  tick(DT);
  assert.equal(a.chest.position.z, 0);
  assert.equal(a.shinL.rotation.y, 0);
  assert.equal(a.shinR.rotation.z, 0);
  assert.equal(a.foreL.rotation.y, 0);
  assert.equal(a.foreR.rotation.z, 0);
  assert.equal(a.handL.rotation.x, 0);
  assert.equal(a.handR.rotation.z, 0);
  a.pose = 'crawl';
  a.fixY = 2;
  a.move = pose.newMove(a, 0, 2, 2);
  assert.equal(a.move.crawl, null);
  tick(1);
  assert.equal(a.chest.position.z, 0);
  a.move = null;
  a.fixY = null;
  tick(0);
  assert.equal(a.chest.position.z, 0);
});

test('the rendered fingers, knees and boot toes bear on the slope without digging in', () => {
  for (const look of [LOOK, { ...LOOK, grip: true, leftGrip: true }]) {
    const { a, tick } = crossing(look);
    const mesh = a.group.children.find(m => m.isSkinnedMesh && m.visible);
    const v = new THREE.Vector3();
    const { position, skinIndex } = mesh.geometry.attributes;
    const nearest = new Map();
    // A full hand cycle. Check the actual skinned vertices because
    // the ball joint can touch while the toe beyond it goes underground.
    for (let i = 0; i < 12; i++) {
      tick(i === 0 ? 1.2 : 4 * DT);
      a.group.updateMatrixWorld(true);
      mesh.skeleton.update();
      for (let j = 0; j < position.count; j++) {
        v.fromBufferAttribute(position, j);
        mesh.applyBoneTransform(j, v).applyMatrix4(mesh.matrixWorld);
        const gap = v.y - ground(v.x, v.z);
        const bone = skinIndex.getX(j);
        nearest.set(bone, Math.min(gap, nearest.get(bone) ?? Infinity));
      }
    }
    assert.ok(Math.min(...nearest.values()) > -0.007); // the ball of a hand is flesh, and gives under the weight on it
    for (const bone of [HAND_L, HAND_R, SHIN_L, SHIN_R, TOE_L, TOE_R]) assert.ok(nearest.get(bone) < 0.009);
  }
});

function drift(sills = [], half = 1.3) {
  return createPassageRoute([
    createPassageSurface(
      buildPassage({
        stations: [
          { x: 0, z: 0, floor: 0, tilt: 0.08, half },
          { x: 0, z: 10, floor: 1.2, tilt: 0.08, half },
        ],
        sills,
      }),
    ),
  ]);
}

test('both balls stay put through the squat, the palms arrive before a foot leaves and release returns at the hips', () => {
  const route = drift();
  for (const look of [LOOK, { ...LOOK, child: true, h: 0.6, slim: 0.93 }]) {
    const a = person(look);
    const trip = createPassageTravel(
      route,
      [{ actor: a, from: 3 }],
      [
        { upright: false, seconds: 2 },
        { advance: 1, seconds: 3 },
        { upright: true, seconds: 2 },
      ],
      { upright: true },
    );
    trip.seek(0);
    const left = world(a.toesL),
      right = world(a.toesR);
    const above = bone => {
      const p = world(bone);
      return (p.y - route.groundAt(p.x, p.z)) / look.h;
    };
    assert.ok(above(a.head) > 1.5);
    for (let i = 0; i <= 120; i++) {
      trip.seek(i / 60);
      assert.ok(world(a.toesL).distanceTo(left) < 1e-6 && world(a.toesR).distanceTo(right) < 1e-6);
      assert.ok(above(a.handR) > 0.02 && above(a.handL) > 0.02 && above(a.shinL) > 0.055);
      if (i >= 108) assert.ok(above(a.handR) < 0.04 && above(a.handL) < 0.04);
    }
    assert.ok(above(a.shinR) < 0.062 && above(a.head) < 0.62);
    const reference = joints(a);
    trip.seek(1.999999);
    sameJoints(a, reference);
    trip.seek(trip.duration);
    assert.ok(above(a.head) > 1.5);
    const hip = world(a.pelvis);
    trip.release();
    assert.equal(a.chest.position.z, 0);
    assert.equal(a.handR.rotation.x, 0);
    assert.equal(a.x, hip.x);
    assert.equal(a.z, hip.z);
  }
});

test('a loaded turn, retreat, pause and reset keep the passenger clasped to the shoulders', () => {
  const route = drift();
  for (const look of [{ ...LOOK, h: 0.65, child: true }, LOOK]) {
    const a = person(),
      b = person(look);
    const trip = createPassageTravel(
      route,
      [{ actor: a, from: 3, passenger: b, fatigue: 0.65 }],
      [
        { advance: 1, seconds: 3 },
        { seconds: 1 },
        { advance: -1, seconds: 3 },
        { turn: Math.PI, seconds: 5 },
        { upright: true, seconds: 2 },
      ],
    );
    assert.ok(trip.beats.every(beat => !beat.blocked));
    const references = [];
    for (let i = 0; i <= 420; i++) {
      trip.seek(i / 30);
      for (const side of [-1, 1]) {
        const target = a.chest.localToWorld(new THREE.Vector3(0.155 * side, 0.35, 0.078));
        const grip = (side < 0 ? b.handL : b.handR).localToWorld(new THREE.Vector3(0, -0.055, 0));
        assert.ok(target.distanceTo(grip) < 1e-6);
      }
      for (const point of [...joints(a), ...joints(b)]) {
        assert.ok(point.y > route.groundAt(point.x, point.z) - 0.001 && point.y < route.ceilingAt(point.x, point.z));
      }
      if (i % 7 === 0) references.push([joints(a), joints(b)]);
      if (i >= 91 && i <= 120) sameJoints(a, references[13][0]);
    }
    assert.ok(Math.abs(a.yaw - Math.PI) < 1e-6);
    for (let i = references.length - 1; i >= 0; i--) {
      trip.seek((7 * i) / 30);
      trip.seek((7 * i) / 30);
      sameJoints(a, references[i][0]);
      sameJoints(b, references[i][1]);
    }
  }
});

test('the line stalls for its load even on direct seek, backs off and cannot unfold under a lintel', () => {
  const route = drift([{ at: 6, rise: 0.04, run: 0.3, opening: 1.02, width: 1.2 }]);
  const a = person(),
    b = person({ ...LOOK, child: true, h: 0.66 }),
    c = person();
  const file = [
    { actor: a, from: 3.6, passenger: b },
    { actor: c, from: 1.3 },
  ];
  const trip = createPassageTravel(route, file, [{ advance: 4 }, { advance: -1 }]);
  const stop = trip.beats[0];
  assert.ok(stop.blocked && stop.advance > 1 && stop.advance < 1.5);
  trip.seek(stop.end);
  assert.ok(Math.abs((a.z - c.z) * Math.hypot(1, 0.12) - 2.3) < 1e-6);
  const z = a.z;
  trip.seek(trip.duration);
  assert.ok(a.z < z - 0.98);
  const alone = createPassageTravel(
    route,
    [{ actor: a, from: 3.6 }],
    [{ advance: 2.4 }, { upright: true }, { advance: 1.7 }, { upright: true }],
  );
  assert.deepEqual(
    alone.beats.map(beat => beat.blocked),
    [false, true, false, false],
  );
  assert.throws(
    () =>
      createPassageTravel(
        route,
        [
          { actor: a, from: 2 },
          { actor: b, from: 1.5 },
        ],
        [{ advance: 1 }],
      ),
    RangeError,
  );
  const narrow = createPassageTravel(drift([], 0.61), [{ actor: a, from: 3 }], [{ turn: Math.PI }]);
  assert.ok(narrow.beats[0].blocked && narrow.beats[0].turn < Math.PI / 2);
});

test('the skin clears both faces of a raised threshold during hand and knee transfer', () => {
  const route = drift([{ at: 4, rise: 0.08, run: 0.26, width: 1.22, opening: 1.32 }]);
  const a = person(),
    passenger = person({ ...LOOK, h: 0.65, child: true });
  const trip = createPassageTravel(route, [{ actor: a, from: 3, passenger }], [{ advance: 2, seconds: 4 }]);
  assert.equal(trip.beats[0].blocked, false);
  const v = new THREE.Vector3();
  for (const t of [0.75, 0.7625, 0.9, 1.1, 1.15, 1.875, 2.1, 2.15, 2.25, 2.8]) {
    trip.seek(t);
    for (const actor of [a, passenger]) {
      const mesh = actor.group.children.find(m => m.isSkinnedMesh && m.visible);
      actor.group.updateMatrixWorld(true);
      mesh.skeleton.update();
      const { position } = mesh.geometry.attributes;
      for (let j = 0; j < position.count; j++) {
        v.fromBufferAttribute(position, j);
        mesh.applyBoneTransform(j, v).applyMatrix4(mesh.matrixWorld);
        assert.ok(v.y > route.groundAt(v.x, v.z) - 0.009 && v.y < route.ceilingAt(v.x, v.z));
      }
    }
  }
});

test('short and tall figures keep their backs, shoulders and crowns inside a bending drift both ways', () => {
  const route = createPassageRoute([
    createPassageSurface(
      buildPassage({
        stations: [
          { x: 0, z: 0, floor: 0 },
          { x: 0, z: 3, floor: -0.3, height: 1.15, tilt: -0.06 },
          { x: 1.5, z: 6, floor: -0.7, height: 1.12, tilt: 0.08 },
          { x: 4, z: 9, floor: -0.3 },
        ],
      }),
    ),
  ]);
  for (const look of [
    { ...LOOK, h: 1.13 },
    { ...LOOK, h: 0.63, child: true },
  ]) {
    const actor = person(look);
    const trip = createPassageTravel(route, [{ actor, from: 1.35 }], [{ advance: 6.8 }, { advance: -6.8 }]);
    assert.ok(trip.beats.every(b => !b.blocked));
    const crown = new THREE.Vector3();
    for (let i = 0; i <= 300; i++) {
      trip.seek((trip.duration * i) / 300);
      actor.head.localToWorld(crown.set(0, 0.27, 0));
      for (const p of [crown, world(actor.chest), world(actor.armL), world(actor.armR)]) {
        assert.ok(p.y > route.groundAt(p.x, p.z) + 0.15 && p.y < route.ceilingAt(p.x, p.z) - 0.04);
      }
    }
  }
});

test('a back carry transfers between the thighs, the near brace and crawling hands in either direction', () => {
  const route = drift();
  for (const look of [LOOK, { ...LOOK, h: 0.62, child: true }]) {
    const actor = person(),
      passenger = person(look);
    const file = [{ actor, passenger, from: 4 }];
    const script = [
      { upright: false, seconds: 2.5 },
      { upright: true, seconds: 2.5 },
    ];
    const travel = createPassageTravel(route, file, script, { upright: true });
    travel.seek(0);
    const soles = [world(actor.toesL), world(actor.toesR)];
    travel.seek(1.7);
    const brace = world(actor.handR);
    assert.ok(Math.abs(brace.y - route.groundAt(brace.x, brace.z) - 0.026) < 0.002);
    for (let frame = 0; frame <= 150; frame++) {
      const t = frame / 60;
      travel.seek(t);
      if (t >= 1.55 && t <= 1.93) assert.ok(world(actor.handR).distanceTo(brace) < 1e-6);
      for (const [i, side] of ['L', 'R'].entries()) {
        assert.ok(world(actor['toes' + side]).distanceTo(soles[i]) < 1e-6);
        const thigh = new THREE.Line3(world(passenger['leg' + side]), world(passenger['shin' + side]));
        const calf = new THREE.Line3(thigh.end, world(passenger['foot' + side]));
        const hand = actor['hand' + side];
        const palm = hand.localToWorld(new THREE.Vector3(0, -0.09, 0));
        const forearm = new THREE.Line3(world(actor['fore' + side]), world(hand));
        const gap = (line, p) => line.closestPointToPoint(p, true, new THREE.Vector3()).distanceTo(p);
        if (t <= 0.4) {
          assert.ok(world(actor.head).z > world(actor.pelvis).z + 0.18);
          const above = thigh.closestPointToPoint(palm, true, new THREE.Vector3());
          assert.ok(above.y > palm.y + 0.05 && above.distanceTo(palm) < 0.11);
        }
        // The forearm withdraws around the knee, never through the shin.
        for (let j = 0; j <= 6; j++) {
          const p = forearm.at(j / 6, new THREE.Vector3());
          assert.ok(gap(calf, p) > 0.085 && gap(thigh, p) > 0.099);
        }
        const leg = new THREE.Line3(world(actor['leg' + side]), world(actor['shin' + side]));
        assert.ok(gap(leg, calf.end) > 0.128 && gap(leg, world(passenger['toes' + side])) > 0.125);
      }
      const a = joints(actor),
        b = joints(passenger);
      travel.seek(travel.duration - t);
      sameJoints(actor, a);
      sameJoints(passenger, b);
    }
    const narrow = createPassageTravel(drift([], 0.62), file, [{ upright: true }]);
    assert.equal(narrow.beats[0].blocked, true);
  }
});

test('a loaded file recoils against planted hands on a cambered grade and tires during the retreat', () => {
  const route = drift();
  const actor = person(),
    passenger = person({ ...LOOK, h: 0.82 }),
    rear = person();
  const file = [
    { actor, passenger, from: 4 },
    { actor: rear, from: 1.75, fatigue: 0.3 },
  ];
  const trip = createPassageTravel(route, file, [
    { advance: 2, seconds: 5 },
    { recoil: 1, seconds: 1 },
    { advance: -2, seconds: 5, fatigue: 1 },
    { seconds: 1 },
    { seconds: 2, fatigue: 0 },
  ]);
  assert.ok(trip.beats.every(b => !b.blocked));
  trip.seek(5);
  const plants = [actor.handL, actor.handR, actor.shinL, actor.shinR, rear.handL, rear.handR, rear.shinL, rear.shinR];
  const fixed = plants.map(world);
  const start = world(actor.pelvis);
  for (let i = 0; i <= 60; i++) {
    trip.seek(5 + i / 60);
    plants.forEach((b, j) => assert.ok(world(b).distanceTo(fixed[j]) < 0.001, 'plant ' + j + ' moved by ' + world(b).distanceTo(fixed[j])));
  }
  trip.seek(5.25);
  assert.ok(world(actor.pelvis).z < start.z - 0.07);
  const sample = [actor, passenger, rear].map(joints);
  trip.seek(11.9);
  const low = world(actor.head).y;
  trip.seek(14);
  assert.ok(world(actor.head).y > low + 0.05);
  trip.seek(0);
  trip.seek(5.25);
  [actor, passenger, rear].forEach((a, i) => sameJoints(a, sample[i]));
  for (const cue of [{ recoil: 1, advance: 1 }, { recoil: 1, upright: true }, { recoil: -1 }, { fatigue: 1.1 }, { fatigue: NaN }])
    assert.throws(() => createPassageTravel(route, file, [cue]), RangeError);
  const tight = createPassageTravel(route, [{ actor, passenger, from: 1.05 }], [{ recoil: 1 }]);
  assert.equal(tight.beats[0].blocked, true);
  assert.equal(tight.beats[0].recoil, 0);
});

test('on a steep slope nobody is somewhere else from one frame to the next as they leave hands and knees, or come onto them', () => {
  for (const slope of [0.5, -0.5])
    for (const [from, to] of [
      ['crawl', 'kneel'],
      ['crawl', 'idle'],
      ['crawl', 'crouch'],
      ['idle', 'crawl'],
      ['kneel', 'crawl'],
      ['crouch', 'kneel'],
    ]) {
      const a = person(LOOK, {}),
        pose = createFigurePose({ ground: (x, z) => slope * z, random: () => 0.5 });
      a.pose = from;
      pose.takePose(a);
      let was = null,
        most = 0,
        t = 0;
      const play = seconds => {
        for (const end = t + seconds; t < end; t += DT) {
          pose.travel(a, DT);
          pose.poseActor(a, 0, DT, t);
          const now = world(a.pelvis);
          if (was) most = Math.max(most, now.distanceTo(was));
          was = now;
        }
      };
      play(2);
      most = 0;
      a.pose = to;
      play(1.5);
      assert.ok(most < 0.12, `${from} to ${to}, slope ${slope}: ${most.toFixed(2)} m in a frame`);
    }
});
