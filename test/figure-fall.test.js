import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  FALL_STARTS,
  createFigureAssembler,
  createFigureBuilder,
  createFigurePose,
  fallSeconds,
  fallSpeed,
  figureActor,
  geometryOf,
} from '../index.js';
import { BodyFall, standingPoints } from '../motion/people/body-fall.js';
import { JOINT, JOINTS, LIMITS } from '../motion/people/body-segments.js';
import { readPoints } from '../motion/people/figure-fall-bones.js';
import { createSceneCombat } from '../motion/fights/melee-combat.js';
import { fightFx } from '../motion/fights/melee-state.js';
import { PersonFall } from '../motion/people/person-fall.js';

const DT = 1 / 60,
  LOOK = { garb: 'tunic', cloak: 0x222222, h: 1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, hairStyle: 'short' };
const { buildBody } = createFigureBuilder(),
  { assembleFigure } = createFigureAssembler({ material: new THREE.MeshStandardMaterial() }),
  bodiesOf = look =>
    [1, 0].map(near => {
      const body = buildBody(look, 7, near);
      return { ...body, geo: geometryOf(body.parts) };
    }),
  bodies = bodiesOf(LOOK);

const still = new Array(3 * JOINTS).fill(0);
function standing(height) {
  const places = standingPoints();
  for (let j = 1; j < places.length; j += 3) places[j] += height;
  return places;
}
// One person's fall from standing at a height, stepped to rest; `each` sees it after every frame.
function fallen(height, how, each = () => {}, nudge = 0) {
  const one = new PersonFall(),
    places = standing(height);
  for (let j = 0; j < places.length; j += 3) places[j] += nudge;
  one.begin(places, still, { ground: () => 0, way: [0, 1], ...how });
  let frames = 0;
  while (frames++ < 600 && one.step(DT)) each(one, frames * DT);
  return one;
}
const point = (body, joint) => new THREE.Vector3().fromArray(body.x, 3 * joint);
const between = (a, b, c) => b.clone().sub(a).angleTo(c.clone().sub(b));

const gap = (p, q) => {
  let most = 0;
  for (let j = 0; j < p.length; j += 3) most = Math.max(most, Math.hypot(p[j] - q[j], p[j + 1] - q[j + 1], p[j + 2] - q[j + 2]));
  return most;
};

test('the height gives the time and the speed, with air and without', () => {
  assert.ok(Math.abs(fallSeconds(4.905, Infinity) - 1) < 1e-9);
  assert.ok(Math.abs(fallSpeed(4.905, Infinity) - 9.81) < 1e-9);
  assert.ok(Math.abs(fallSeconds(20) - 2.043) < 0.02 && fallSeconds(20) > fallSeconds(20, Infinity));
  assert.ok(fallSpeed(2000) > 52.9 && fallSpeed(2000) < 53);
  assert.ok(Math.abs(fallSeconds(0, Infinity, 4.905) - 1) < 1e-9, 'up and down again');
  assert.ok(Number.isNaN(fallSeconds(-10, Infinity, 1)));
});

test('a body falls as its height has it, and turns as it left', () => {
  for (const height of [3, 8, 24]) {
    const body = new BodyFall();
    body.start(standing(height), still, { ground: () => 0 });
    body.life = 0;
    body.push([1, 0, 0], [0.6, 0, 0]);
    const from = body.middle([0, 0, 0])[1];
    while (Number.isNaN(body.landed)) body.step(DT);
    const middle = body.middle([0, 0, 0]),
      expected = fallSeconds(from - middle[1]);
    assert.ok(Math.abs(body.landed - expected) < 0.05 + 0.02 * expected, `${height} m: ${body.landed} for ${expected} s`);
    assert.ok(Math.abs(middle[0] - body.landed) < 0.12, 'and goes on across at the pace it had');
  }
});

for (const start of Object.keys(FALL_STARTS))
  test(`${start}: joints keep their limits, nothing goes under the ground, and it comes to rest`, () => {
    for (const [height, way] of [
      [0, [0, 1]],
      [2.5, [0.4, -1]],
      [9, [1, 0.2]],
    ]) {
      let knee = 0,
        elbow = 0,
        low = 0,
        stretch = 0;
      const one = fallen(height, { start, way, seed: 0.37 }, ({ body }) => {
        for (let i = 0; i < 2; i++) {
          knee = Math.max(knee, between(point(body, JOINT.hipL + i), point(body, JOINT.kneeL + i), point(body, JOINT.ankleL + i)));
          elbow = Math.max(elbow, between(point(body, JOINT.shoulderL + i), point(body, JOINT.elbowL + i), point(body, JOINT.handL + i)));
          stretch = Math.max(
            stretch,
            Math.abs(point(body, JOINT.hipL + i).distanceTo(point(body, JOINT.kneeL + i)) / body.length[14 + i] - 1),
          );
        }
        for (let j = 1; j < body.x.length; j += 3) low = Math.min(low, body.x[j]);
      });
      const { body } = one;
      assert.ok(body.resting, `${height} m: at rest`);
      assert.ok(low > -0.02, `${height} m: ${low}`);
      assert.ok(knee < LIMITS.knee + 0.15 && elbow < LIMITS.elbow + 0.15, `${height} m: knee ${knee}, elbow ${elbow}`);
      assert.ok(stretch < 0.12, `${height} m: a thigh stretched by ${stretch}`);
      const middle = body.middle([0, 0, 0]);
      assert.ok(middle[1] < 0.3, `${height} m: it lies, its middle ${middle[1]} m up`);
      const fast = body.v.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
      assert.ok(fast < 0.6, `${height} m: still, not stopped short at ${fast} m/s`);
    }
  });

test('the same start ends in the same place, and one a hair away beside it', () => {
  const first = fallen(8, { start: 'push' }).body.x,
    again = fallen(8, { start: 'push' }).body.x;
  assert.deepEqual([...first], [...again]);
  const near = fallen(8, { start: 'push' }, () => {}, 0.001).body;
  assert.ok(new THREE.Vector3().fromArray(first).distanceTo(point(near, JOINT.waist)) < 0.4);
});

test('it comes down where it is sent, if it can leave with the speed for it', () => {
  const one = new PersonFall();
  one.begin(standing(8), still, { ground: () => 0, start: 'push', to: [0, 2] });
  while (one.now.phase !== 'down') one.step(DT);
  assert.ok(Math.hypot(one.middle[0], one.middle[2] - 2) < 0.35, one.middle.join(' '));
});

test('a throw a few paces off goes in an arc, no faster than it must', () => {
  for (const far of [3, 3.6, 5]) {
    let most = 0,
      lands = null;
    fallen(0, { start: 'thrown', to: [far, 0] }, person => {
      most = Math.max(most, Math.hypot(person.speed[0], person.speed[2]));
      if (person.now.phase === 'down') lands ??= person.middle[0];
    });
    assert.ok(most < 1.25 * Math.sqrt(9.81 * far) + 0.5, `${far} m: ${most.toFixed(1)} m/s along the ground`);
    assert.ok(Math.abs(lands - far) < 1.3, `${far} m: down at ${lands?.toFixed(1)} m`);
  }
});

test('on the level knees and hands come down first, or the seat, then the shoulder, and never the head', () => {
  for (const start of ['struck', 'faint', 'push', 'step'])
    for (const [way, first] of [
      [
        [0, 1],
        ['kneeL', 'kneeR'],
      ],
      [
        [0, -1],
        ['hipL', 'hipR', 'waist', 'handL', 'handR'],
      ],
    ])
      for (const seed of [0.1, 0.4, 0.7]) {
        const met = {};
        fallen(0, { start, way, seed, dies: true }, ({ body }, t) => {
          for (const [name, joint] of Object.entries(JOINT)) if (body.touch[joint]) met[name] ??= t;
        });
        const named = `${start} ${way} ${seed}: ${JSON.stringify(met)}`,
          earliest = Math.min(...first.map(name => met[name] ?? 99));
        assert.ok(earliest > 0.3 && earliest < 1, named);
        assert.ok(earliest < Math.min(met.shoulderL ?? 99, met.shoulderR ?? 99), named);
        assert.ok(met.head > earliest + 0.25, named);
      }
});

test('water takes the speed out of a fall and carries most of the weight', () => {
  const one = new PersonFall();
  one.begin(standing(6), still, { ground: () => -20, water: 0, start: 'crumble', way: [0, 1] });
  for (let t = 0; t < 4; t += DT) one.step(DT);
  assert.ok(one.middle[1] < -0.2 && one.middle[1] > -5, `${one.middle[1]} m`);
  assert.ok(Math.abs(one.speed[1]) < 1);
});

function world(options = {}, look = LOOK, built = bodies) {
  const pose = createFigurePose({ ground: () => 0, random: () => 0.5, ...options }),
    a = figureActor(assembleFigure(look, 'human', built[0], built[1]), { look, seed: 0.3 });
  new THREE.Scene().add(a.group);
  pose.takePose(a);
  let t = 0;
  const run = (seconds, each = () => {}) => {
    for (const end = t + seconds; t < end - 1e-9; ) {
      t += DT;
      pose.travel(a, DT);
      pose.poseActor(a, 0, DT, t);
      each(t);
    }
  };
  return { pose, a, run };
}
test('whatever way it leans and is sent, no fall flings a part or the body: joints only move parts against each other', () => {
  for (const start of Object.keys(FALL_STARTS))
    for (const height of [0, 2, 8])
      for (const way of [
        [0, 1],
        [1, 0],
        [0, -1],
        [-0.7, 0.7],
      ])
        for (const lean of [0, 0.25, -0.3]) {
          const one = new PersonFall(),
            places = standing(height),
            named = `${start} from ${height} m, sent ${way}, leaning ${lean}`;
          for (let j = 0; j < places.length; j += 3) places[j + 2] += lean * (places[j + 1] - height);
          one.begin(places, still, { start, way, ground: () => 0, seed: 0.6 });
          const from = one.body.middle([0, 0, 0]),
            was = Float64Array.from(one.body.x);
          let frames = 0,
            fastest = 0;
          while (frames++ < 480 && one.step(DT)) {
            fastest = Math.max(fastest, gap(was, one.body.x) / DT + Math.min(0, one.speed[1]));
            was.set(one.body.x);
            assert.ok(one.body.middle([0, 0, 0])[1] < from[1] + 0.2, `${named}: it rises`);
          }
          const to = one.body.middle([0, 0, 0]);
          assert.ok(fastest < 13, `${named}: a part goes at ${fastest} m/s past the body's fall`);
          assert.ok(Math.hypot(to[0] - from[0], to[2] - from[2]) < 6, `${named}: it ends ${to} from ${from}`);
        }
});

test('a throw lifts one who kneels on the ground as high as its speed has it', () => {
  const one = fallen(0, { start: 'thrown', up: 6 }),
    other = new PersonFall();
  other.begin(standing(0), still, { start: 'thrown', up: 6, way: [0, 1], ground: () => 0 });
  let high = 0;
  for (let i = 0; i < 90; i++) {
    other.step(DT);
    high = Math.max(high, other.body.middle([0, 0, 0])[1]);
  }
  assert.ok(Math.abs(high - 1 - (6 * 6) / 19.62) < 0.25, `${high} m`);
  assert.ok(one.body.resting);
});

test('a figure falls from a wall without a jump, is shown where its weights are, and lies in the pose the ground gave it', () => {
  const { pose, a, run } = world(),
    landings = [];
  a.fixY = 6;
  run(0.5);
  let was = readPoints(a, new Float64Array(3 * JOINTS)),
    fastest = 0;
  assert.ok(pose.fall(a, { start: 'push', to: [0, 1.5], y: 0, outcome: 'dead', landed: (who, where) => landings.push(where) }));
  run(7, () => {
    const now = readPoints(a, new Float64Array(3 * JOINTS));
    fastest = Math.max(fastest, gap(was, now) / DT);
    was = now;
    if (a.falls.t > 0.13) assert.ok(gap(now, a.falls.person.body.x) < 0.1, `${gap(now, a.falls.person.body.x)} m off`);
  });
  assert.ok(fastest < 19, `${fastest} m/s`);
  assert.equal(landings.length, 1);
  assert.ok(landings[0].speed > 7 && landings[0].speed < 13 && !landings[0].wet);
  assert.equal(a.pose, 'dead');
  assert.ok(Math.abs(a.y) < 0.01 && a.falls.person.body.resting);
  const before = [...was];
  run(1);
  assert.ok(gap(before, readPoints(a, was)) < 1e-6, 'the dead lie still');
});

test('a fall tells once that nothing holds it, with the seconds it has to the ground; a fall on the spot tells nothing', () => {
  const told = way => {
    const { pose, a, run } = world(),
      left = [];
    let t = 0,
      down = NaN;
    if (way.y === 0) a.fixY = 9;
    run(0.5);
    pose.fall(a, { ...way, outcome: 'lie', left: (who, at) => left.push({ ...at, t }), landed: () => (down = t) });
    run(5, () => (t += DT));
    return { left, down };
  };
  const { left, down } = told({ start: 'push', to: [0, 1.5], y: 0 });
  assert.equal(left.length, 1);
  assert.ok(left[0].awake && Math.abs(left[0].t + left[0].seconds - down) < 0.2, `${left[0].t} + ${left[0].seconds} s, down at ${down}`);
  assert.equal(told({ start: 'faint', way: [0, 1] }).left.filter(at => at.seconds > 0.45).length, 0);
});

test('one let go by what carries it falls from where it hung', () => {
  const { pose, a, run } = world(),
    socket = new THREE.Object3D(),
    host = { group: new THREE.Group(), carrySocket: socket, active: true, built: true, space: a.space, x: 0, y: 0, z: 0, yaw: 0 };
  host.group.add(socket);
  socket.position.set(1, 6, 2);
  socket.rotation.x = 1.4;
  host.group.updateMatrixWorld(true);
  a.active = a.built = true;
  pose.linkActors(a, host, 'carry', 0);
  run(0.5, () => pose.applyActorLinks(DT));
  let was = readPoints(a, new Float64Array(3 * JOINTS)),
    furthest = 0;
  assert.ok(was[1] > 4, `hangs at ${was[1]} m`);
  assert.ok(pose.fall(a, { start: 'thrown', to: [3, 3], outcome: 'lie' }));
  assert.ok(!a.link && !host.hosting);
  run(4, () => {
    pose.applyActorLinks(DT);
    const now = readPoints(a, new Float64Array(3 * JOINTS));
    furthest = Math.max(furthest, gap(was, now));
    was = now;
  });
  assert.ok(furthest < 0.4, `${furthest} m in one frame`);
  assert.equal(a.pose, 'lie');
});

test('who lives breathes where they lie after a fall, and the dead do not', () => {
  const stirred = outcome => {
    const { pose, a, run } = world();
    run(0.5);
    pose.fall(a, { start: 'struck', way: [0, -1], outcome });
    run(5);
    const first = readPoints(a, new Float64Array(3 * JOINTS)),
      now = new Float64Array(3 * JOINTS);
    let most = 0,
      fastest = 0,
      was = [...first];
    run(5, () => {
      readPoints(a, now);
      most = Math.max(most, gap(first, now));
      fastest = Math.max(fastest, gap(was, now) / DT);
      was = [...now];
    });
    return { most, fastest };
  };
  const { most, fastest } = stirred('lie');
  assert.ok(most > 0.008 && most < 0.04, `${most} m`);
  assert.ok(fastest < 0.05, `${fastest} m/s`);
  assert.ok(stirred('dead').most < 1e-6);
});

test('who lives gets up out of the pose they lie in', () => {
  const { pose, a, run } = world();
  a.fixY = 2;
  run(0.3);
  pose.fall(a, { start: 'step', y: 0, outcome: 'lie' });
  run(4);
  a.pose = 'idle';
  let was = readPoints(a, new Float64Array(3 * JOINTS)),
    most = 0;
  run(4, () => {
    const now = readPoints(a, new Float64Array(3 * JOINTS));
    most = Math.max(most, gap(was, now) / DT);
    was = now;
  });
  assert.ok(most < 6, `no part jumps: ${most} m/s`);
  assert.equal(a.falls, null);
  assert.ok(was[3 * JOINT.head + 1] > 1.5, 'on their feet');
});

test('a leap takes the time its height has, and lands on the feet', () => {
  const { pose, a, run } = world();
  a.fixY = 3;
  run(0.3);
  const landings = [];
  let t = 0,
    low = 9;
  pose.fall(a, { start: 'leap', to: [0, 1.4], y: 0, landed: (who, where) => landings.push({ ...where, t }) });
  run(3, now => {
    t = now;
    const p = readPoints(a, new Float64Array(3 * JOINTS));
    low = Math.min(low, p[3 * JOINT.toeL + 1], p[3 * JOINT.toeR + 1]);
  });
  assert.ok(Math.abs(landings[0].t - 0.3 - 0.26 - fallSeconds(3, undefined, 1.1)) < 0.06, `${landings[0].t}`);
  assert.ok(low > -0.05, `${low}`);
  assert.equal(a.falls, null);
  assert.ok(Math.abs(a.z - 1.4) < 0.01 && a.pose === 'idle');
});

test('a wide gap is leapt higher, not faster', () => {
  const { pose, a, run } = world();
  run(0.3);
  pose.fall(a, { start: 'leap', to: [0, 4.2], y: 0 });
  let t = 0,
    left = 0,
    lands = 0;
  run(2, now => {
    t = now;
    if (a.falls?.phase === 'air') left ||= t;
    if (a.falls?.phase === 'lands') lands ||= t;
  });
  assert.ok(Math.abs(lands - left - 0.6) < 0.04, `${lands - left} s in the air`);
  assert.ok(Math.abs(a.z - 4.2) < 0.01);
});

test('who fell to their death is down already: no fight kneels them first', () => {
  const { pose, a, run } = world();
  Object.assign(a, { inScene: true, active: true, kind: 'human', space: 'field' });
  const { updateCombat } = createSceneCombat({ actorList: [a], getSpaceId: () => 'field', getElapsed: () => 0 });
  a.fixY = 3;
  run(0.3);
  pose.fall(a, { start: 'struck', way: [0, 1], y: 0, outcome: 'dead' });
  run(3, () => {
    updateCombat(DT);
    assert.notEqual(a.pose, 'kneel');
  });
  assert.equal(a.pose, 'dead');
});

test('one killed on their feet goes down by their weight, dead at once and at rest where they fell', () => {
  const { pose, a, run } = world();
  Object.assign(a, { inScene: true, active: true, kind: 'human', space: 'field' });
  let landings = 0;
  const { updateCombat } = createSceneCombat({
    actorList: [a],
    getSpaceId: () => 'field',
    getElapsed: () => 0,
    fall: pose.fall,
    onBodyLand: () => landings++,
  });
  run(0.3, () => updateCombat(DT));
  a.pose = 'dead';
  let was = readPoints(a, new Float64Array(3 * JOINTS)),
    fastest = 0;
  run(6, () => {
    updateCombat(DT);
    assert.equal(a.pose, 'dead');
    const now = readPoints(a, new Float64Array(3 * JOINTS));
    fastest = Math.max(fastest, gap(was, now) / DT);
    was = now;
  });
  assert.ok(fastest < 9, `${fastest} m/s`);
  assert.equal(landings, 1);
  assert.ok(a.falls.person.body.resting && was[3 * JOINT.waist + 1] < 0.25);
});

test('what the dead held falls out of the hand and lies on the ground, from any height', () => {
  const armed = { ...LOOK, item: 'spear' },
    built = bodiesOf(armed);
  for (const seed of [0.2, 0.5, 0.8]) {
    const { pose, a, run } = world({}, armed, built);
    a.seed = seed;
    a.fixY = 8;
    run(0.3);
    const at = new THREE.Vector3(),
      was = new THREE.Vector3();
    a.itemR.getWorldPosition(was);
    pose.fall(a, { start: 'struck', way: [0, 1], y: 0, outcome: 'dead' });
    let fastest = 0;
    run(6, () => {
      a.itemR.getWorldPosition(at);
      fastest = Math.max(fastest, at.distanceTo(was) / DT);
      was.copy(at);
    });
    assert.ok(a.drop, 'the hand let go');
    assert.ok(at.y > 0 && at.y < 0.12, `it lies ${at.y} m over the ground`);
    assert.ok(
      Math.hypot(at.x - a.falls.person.middle[0], at.z - a.falls.person.middle[2]) < 2,
      `beside the body: ${Math.hypot(at.x - a.falls.person.middle[0], at.z - a.falls.person.middle[2])}`,
    );
    assert.ok(fastest < 22, `it goes at ${fastest} m/s`);
  }
});

test('down stairs a body tumbles from step to step, and no edge throws it', () => {
  for (const [rise, run] of [
    [0.18, 0.3],
    [0.25, 0.25],
  ])
    for (const start of ['push', 'faint']) {
      const stairs = (x, z) => -rise * Math.max(0, Math.min(16, Math.floor(z / run + 0.5)));
      let fastest = 0,
        was = null;
      const one = fallen(0, { start, ground: stairs, dies: true, seed: 0.2 }, ({ body }) => {
        if (was) fastest = Math.max(fastest, gap(was, body.x) / DT);
        was = Float64Array.from(body.x);
      });
      const [x, y, z] = one.body.middle([0, 0, 0]),
        named = `${start} on steps of ${rise} m: to ${z} m, ${y - stairs(x, z)} m over them, up to ${fastest} m/s`;
      assert.ok(one.body.resting && z > 0.9, named);
      assert.ok(fastest < 10.5, named);
      assert.ok(y - stairs(x, z) > 0 && y - stairs(x, z) < 0.4, named);
    }
});

// One person pushed over another who lies there: how high the highest of them comes to rest, and how near the other's trunk any of theirs comes.
function fallenOver(chance) {
  const [lying, falling] = [0, 0.75].map((z, i) => {
      const a = figureActor(assembleFigure(LOOK, 'human', bodies[0], bodies[1]), { look: LOOK, seed: (chance + 0.2 * i) % 1 });
      new THREE.Scene().add(a.group);
      return Object.assign(a, { z: -z, pz: -z, active: true, kind: 'human' });
    }),
    cast = [lying, falling],
    pose = createFigurePose({ ground: () => 0, random: () => 0.5, others: () => cast });
  cast.forEach(pose.takePose);
  let t = 0;
  const run = seconds => {
    for (const end = t + seconds; t < end; ) {
      t += DT;
      for (const a of cast) {
        pose.travel(a, DT);
        pose.poseActor(a, 0, DT, t);
        a.group.updateMatrixWorld(true);
      }
    }
  };
  pose.fall(lying, { start: 'struck', way: [1, 0], outcome: 'dead' });
  run(6);
  const under = lying.chest.getWorldPosition(new THREE.Vector3());
  falling.x = falling.px = under.x;
  falling.z = falling.pz = under.z - 0.9;
  run(0.1);
  pose.fall(falling, { start: 'push', way: [0, 1], outcome: 'dead' });
  run(6);
  const { body } = falling.falls.person,
    line = new THREE.Line3(under, lying.head.getWorldPosition(new THREE.Vector3())),
    near = new THREE.Vector3();
  return {
    highest: Math.max(...Array.from({ length: JOINTS }, (_, i) => body.x[3 * i + 1])),
    apart: Math.min(
      ...[JOINT.waist, JOINT.shoulderL, JOINT.shoulderR, JOINT.neck].map(joint => {
        const at = point(body, joint);
        return line.closestPointToPoint(at, true, near).distanceTo(at);
      }),
    ),
  };
}

test('who is struck down with an arm raised lowers it as they fall, and not in the frame it begins', () => {
  const pose = createFigurePose({ ground: () => 0, random: () => 0.5 }),
    a = figureActor(assembleFigure(LOOK, 'human', bodies[0], bodies[1]), { look: LOOK, seed: 0.3 }),
    limbs = ['armL', 'foreL', 'armR', 'foreR'];
  new THREE.Scene().add(a.group);
  let t = 0;
  const step = () => {
    t += DT;
    pose.travel(a, DT);
    pose.poseActor(a, 0, DT, t);
    return limbs.map(name => a[name].getWorldQuaternion(new THREE.Quaternion()));
  };
  Object.assign(fightFx(a), { w: 1, ra: -2, la: -1.6, foreR: -0.8, foreL: -1 }); // a guard held up
  let last;
  for (let i = 0; i < 90; i++) last = step();
  pose.fall(a, { outcome: 'dead' });
  a.fx_.w = 0; // and dropped at once
  let most = 0;
  for (let i = 0; i < 20; i++) {
    const now = step();
    now.forEach((turn, k) => (most = Math.max(most, turn.angleTo(last[k]))));
    last = now;
  }
  assert.ok(most < 0.45, `an arm turns ${most.toFixed(2)} radians in one frame`);
});

// (a fall goes another way for the least difference in how somebody stood, and some roll off again: the middle of several is judged)
test('who falls over one who lies there comes to rest on them, and in nobody', () => {
  const falls = Array.from({ length: 21 }, (_, i) => fallenOver((0.3 + 0.137 * i) % 1)),
    highest = falls.map(fall => fall.highest).sort((a, b) => a - b);
  assert.ok(highest[10] > 0.24, `they lie up on them: ${highest[10]} m`);
  assert.ok(highest[20] < 0.8, `${highest[20]} m`);
  for (const { apart } of falls) assert.ok(apart > 0.15, `a trunk ${apart} m from the one under it`);
});

test('cloak, capes and what is at the belt follow a fall from its first frame to its last, and are nowhere else at once', () => {
  for (const [start, back] of [
    ['push', 1],
    ['struck', 1],
    ['slip', -1],
  ]) {
    const yaw = 0.7,
      pose = createFigurePose({ ground: () => 0, random: () => 0.5 }),
      a = figureActor(assembleFigure(LOOK, 'human', bodies[0], bodies[1]), { look: LOOK, seed: 0.05 });
    new THREE.Scene().add(a.group);
    a.yaw = yaw;
    let t = 0;
    const step = () => {
      t += DT;
      pose.travel(a, DT);
      pose.poseActor(a, 0, DT, t);
    };
    for (let i = 0; i < 60; i++) step();
    pose.fall(a, { start, way: [back * Math.sin(yaw), back * Math.cos(yaw)], outcome: 'lie' });
    const hangs = () => ['cloak', 'cloakLow', 'capeL', 'capeR', 'worn'].map(name => a[name]?.rotation.x ?? 0);
    let last = hangs(),
      most = 0;
    for (let i = 0; i < 150; i++) {
      step();
      const now = hangs();
      now.forEach((turn, k) => (most = Math.max(most, Math.abs(turn - last[k]))));
      last = now;
    }
    assert.ok(most < 0.2, `${start}: ${most.toFixed(2)} radians in one frame`);
  }
});
