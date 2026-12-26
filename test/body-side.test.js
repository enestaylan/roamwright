// A right-handed person is the mirror image of a left-handed one, whatever they do and wherever they stand. Each scene is
// played twice, once by left-handed people and once by right-handed ones in the same place seen in a mirror, and every joint
// must come out mirrored: a side measured in the world and carried to a bone without its sign shows here at once.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { arraysOf } from '../geometry/people/crowd-geometry.js';
import { LEFT_HANDED, isRightHanded } from '../geometry/people/handedness.js';
import { createFigureAssembler, geometryOf, posedFigureGeometry, rigHorseAtOnce } from '../index.js';
import { createMeleeExchanges } from '../motion/fights/melee-exchange.js';
import { createWeightless } from '../motion/people/weightless.js';
import { armOn } from '../motion/bodies/body-side.js';
import { FIGURE_ACTS } from '../motion/people/figure-acts.js';
import { FIGURE_POSES } from '../motion/bodies/figure-pose-table.js';
import { CrowdFigure } from '../motion/crowds/crowd-figure.js';
import { crowdHold } from '../motion/crowds/crowd-hold.js';
import { createCrowdPoser, crowdMotion } from '../motion/crowds/crowd-pose.js';
import { HAND_R, HEAD } from '../geometry/bodies/figure-bones.js';
import { TOOLS } from '../geometry/props/tool-kinds.js';
import { MARKS } from '../geometry/people/face-marks.js';
import { crowdArrays } from '../geometry/people/crowd-weld.js';
import { CROWD_POSE_WIDTH } from '../geometry/people/crowd-own.js';
import { crowdRig } from '../rendering/people/crowd-rig.js';
import { DT, LOOK, buildBody, material, people, pipeline, play, stage, world } from './figure-stage.js';

const { assembleFigure } = createFigureAssembler({
    material,
    mount: () => rigHorseAtOnce(material, { hex: 0x6a4a30, cloth: 0x6a2a26, tack: true, build: 'horse', marked: true, detail: [2, 0] }),
  }),
  person = { left: people(byHand('left')), right: people(byHand('right')) };
function byHand(hand) {
  return (look, ...rest) => assembleFigure({ ...look, hand }, ...rest);
}
const bodies = () => [1, 0].map(lod => {
  const body = buildBody(LOOK, 7, lod);
  return { ...body, geo: geometryOf(body.parts) };
}); // prettier-ignore
const JOINTS = [
  'pelvis', 'chest', 'head', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR',
  'legL', 'legR', 'shinL', 'shinR', 'footL', 'footR', 'toesL', 'toesR', 'itemL', 'itemR', 'sheath',
]; // prettier-ignore

/**
 * Plays a scene by left-handed people and, mirrored, by right-handed ones, and gives the farthest any joint of the second is from
 * the mirror image of the first's, in metres.
 * @param {(world: object) => object[]} setUp - Puts the scene's people in place and starts them: `side` is the sign every
 *   sideways measure takes, `person(look, x, z, yaw, seed)` one of them (x and yaw as for the right-handed).
 * @param {number} seconds
 * @param {(cast: object[], t: number, side: number, motion: object) => void} [each] - Called before each frame.
 */
function apart(setUp, seconds, each) {
  const slope = (x, z) => 0.13 * x + 0.07 * z,
    played = ['left', 'right'].map(hand => {
      const side = hand === 'right' ? 1 : -1,
        lie = setUp.level ? () => 0 : (x, z) => slope(side * x, z),
        { motion, clock } = pipeline({ ground: lie }),
        cast = setUp({
          side,
          motion,
          person: (look, x = 0, z = 0, yaw = 0, seed = 0.3) => {
            const a = person[hand]({ ...LOOK, ...look }, { x: side * x, z, yaw: side * yaw, seed });
            assert.equal(a.rightHanded, hand === 'right');
            motion.takePose(a);
            return a;
          },
        }),
        frames = [];
      for (let t = 0; t < seconds; t += DT) {
        each?.(cast, t, side, motion);
        play(motion, cast, DT, clock);
        frames.push(cast.map(a => JOINTS.map(name => (a[name] ? world(a[name], new Vector3()) : null))));
      }
      stage.clear();
      return frames;
    });
  let most = 0,
    where = '';
  played[0].forEach((cast, f) =>
    cast.forEach((joints, i) =>
      joints.forEach((at, j) => {
        if (!at) return;
        at.x *= -1;
        const far = at.distanceTo(played[1][f][i][j]);
        if (far > most) [most, where] = [far, `${JOINTS[j]} of ${i} at ${(f * DT).toFixed(2)} s`];
      }),
    ),
  );
  return { most, where };
}
const mirrored = (name, setUp, seconds = 1.2, each) =>
  test(`mirrored: ${name}`, () => {
    const { most, where } = apart(setUp, seconds, each);
    assert.ok(most < 1e-6, `${most.toFixed(4)} m apart: ${where}`);
  });

const posed = (pose, look, more) => w => {
  const a = w.person(look);
  a.pose = pose;
  if (more) Object.assign(a, more);
  return [a];
};
for (const pose of Object.keys(FIGURE_POSES)) mirrored(`pose ${pose}`, posed(pose, {}));
for (const act of Object.keys(FIGURE_ACTS))
  mirrored(`act ${act}`, w => {
    const a = w.person({ item: 'sword' });
    a.armed = !/^draw/.test(act);
    w.motion.startAct(a, act);
    return [a];
  }, 2.4); // prettier-ignore
for (const item of Object.keys(TOOLS))
  mirrored(`holding ${item}, walking a curve`, w => {
    const a = w.person({ item });
    a.move = w.motion.newMove(a, w.side * 1.6, 1.8, 2.2);
    return [a];
  }, 2.6); // prettier-ignore
for (const [name, look] of Object.entries({ robe: { garb: 'robe' }, cloak: { cloak: 0x222222 }, woman: { woman: true, garb: 'gown', hairStyle: 'long' } }))
  mirrored(`a ${name}, turning and running`, w => {
    const a = w.person(look, 0, 0, 2);
    a.move = w.motion.newMove(a, w.side * 3, -5, 1.6);
    return [a];
  }, 2); // prettier-ignore
mirrored('a step aside and back', w => {
  const a = w.person({});
  a.move = w.motion.newMove(a, w.side * 0.9, -0.3, 1.2, undefined, { back: true });
  return [a];
}, 1.6); // prettier-ignore
mirrored('looking at another, and at a threat', w => {
  const a = w.person({}),
    b = w.person({}, 1.1, 1.3, -2, 0.7);
  a.lookAt = b;
  b.watch = a;
  return [a, b];
}, 1.5); // prettier-ignore
mirrored('people of a scene who start at a burst, look to it and turn round to one who speaks', w => {
  const cast = [w.person({}, 0, 0, 0.2, 0.2), w.person({}, 1.4, 0.3, -1.1, 0.8), w.person({}, 2.6, 1.8, -2.4, 0.5)];
  for (const a of cast) Object.assign(a, { inScene: true, active: true, space: 'land' });
  w.motion.setGaze(cast);
  w.motion.heed(cast[2]);
  cast[2].pose = 'talk';
  return cast;
}, 6, (cast, t, side, motion) => {
  if (Math.abs(t - 1) < DT / 2) motion.blast(side * -2.5, 0, 2, 12);
}); // prettier-ignore
mirrored('a crawl round a bank', w => {
  const a = w.person({}, 0, 0, 0.4);
  a.pose = 'crawl';
  w.motion.takePose(a);
  a.move = w.motion.newMove(a, w.side * 1.1, 1.9, 4);
  return [a];
}, 4.6); // prettier-ignore
for (const pose of ['talk', 'argue', 'sittalk', 'speak', 'preach'].filter(p => FIGURE_POSES[p]))
  mirrored(`speaking: ${pose}`, posed(pose, {}, { gesturing: true, speaking: true, talking: true }), 6);

for (const kind of ['carry', 'shoulderCarry', 'drag', 'ankleDrag', 'armDrag', 'wristsDrag', 'travois', 'holdBack', 'holdWrists', 'hoist'])
  mirrored(`linked: ${kind}`, w => {
    const host = w.person({}, 0.4, 0.2, 0.5),
      subject = w.person({}, 0.7, -0.6, 0.5, 0.8);
    w.motion.linkActors(subject, host, kind);
    host.move = w.motion.newMove(host, w.side * 1.4, 2.2, 3, undefined, { back: kind === 'drag' });
    return [host, subject];
  }, 3.4); // prettier-ignore
mirrored('both hands on a hilt', w => {
  const a = w.person({}, 0, 0, 0.3);
  w.motion.gripAt(a, w.side * 0.2, 1, 0.5, 0.4);
  return [a];
}); // prettier-ignore

mirrored('blows struck and met', w => {
  const a = w.person({ item: 'sword' }),
    b = w.person({ item: 'sword', shield: 0x884422 }, 0.1, 1.5, Math.PI, 0.6),
    actors = { a, b },
    melee = createMeleeExchanges({ actors, hash: () => 0.7, collide: () => false });
  for (const one of [a, b]) one.armed = true;
  melee.startAttack(a, b, 'parry', 1.1).side = w.side;
  a.blows = melee;
  return [a, b];
}, 1.5, ([a]) => a.blows.updateExchanges(DT)); // prettier-ignore

test('one who is weightless is thrown about as the room has it, whichever their hand', () => {
  const at = ['left', 'right'].map(hand => {
    const side = hand === 'right' ? 1 : -1,
      { motion, clock } = pipeline(),
      a = person[hand](LOOK, { seed: 0.3 }),
      afloat = createWeightless({ reachArm: motion.reachArm });
    a.seed = 0; // (the limbs' own stir goes by the seed and by the arm's name, alike in both)
    afloat.float(
      a,
      (t, out) => Object.assign(out, { x: side * Math.sin(2 * t), y: 2, z: t * t, yaw: side * t, pitch: 0.4 * t, roll: side * 0.3 * t }),
      { ease: 0 },
    );
    for (let i = 0; i < 90; i++) {
      play(motion, [a], DT, clock);
      afloat.tick(DT);
    }
    a.group.updateMatrixWorld(true);
    return JOINTS.map(name => new Vector3().setFromMatrixPosition(a[name].matrixWorld));
  });
  at[0].forEach((p, j) => assert.ok(p.setX(-p.x).distanceTo(at[1][j]) < 1e-6, JOINTS[j]));
});

test('a rider leans into a bend with the horse, to either side and with either hand', () => {
  for (const hand of ['left', 'right'])
    for (const side of [-1, 1]) {
      const { motion, clock } = pipeline(),
        a = person[hand]({ ...LOOK, horse: 0x6a4a30 });
      a.move = motion.newMove(a, side * 6, 4, 1.4);
      let leant = 0,
        frames = 0;
      for (let i = 0; i < 60; i++) {
        play(motion, [a], DT, clock);
        if (Math.abs(a.mount.H.Q?.bank ?? a.group.rotation.z) < 0.01 && i < 20) continue;
        const head = world(a.head),
          across = (head.x - a.group.position.x) * Math.cos(a.yaw) - (head.z - a.group.position.z) * Math.sin(a.yaw);
        leant += across * side;
        frames++;
      }
      assert.ok(leant / frames > 0.005, `${hand}-handed, a bend to ${side}: the head ${(leant / frames).toFixed(3)} m into it`);
    }
});

test('a rider sets the left foot in the stirrup, whichever their own hand', () => {
  for (const hand of ['left', 'right']) {
    const { motion, clock } = pipeline(),
      a = person[hand]({ ...LOOK, horse: 0x6a4a30 }),
      left = hand === 'right' ? 'L' : 'R', // as the bones are named (motion/bodies/body-side.js)
      right = hand === 'right' ? 'R' : 'L';
    play(motion, [a], 0.3, clock);
    motion.getDown(a);
    play(motion, [a], 3, clock);
    assert.ok(!a.mount && a.beside, 'down, the horse beside');
    motion.getUp(a);
    let set = 0,
      over = 0;
    for (let i = 0; i < 180 && !(a.mount && !a.mounting); i++) {
      play(motion, [a], 1 / 60, clock);
      const near = world(a['foot' + left]),
        far = world(a['foot' + right]);
      if (a.mounting?.u < 0.4) set = Math.max(set, near.y - far.y);
      if (a.mounting?.u > 0.6 && a.mounting.u < 0.75) over = Math.max(over, far.y - near.y);
    }
    assert.ok(a.mount, 'up again');
    assert.ok(set > 0.2, `the left foot is the one in the stirrup: ${set}`);
    assert.ok(over > 0.1, `the right leg goes over the croup: ${over}`);
  }
});

test('a figure baked in an attitude faces outward still, its own arm on its own side', () => {
  for (const hand of ['left', 'right']) {
    const g = posedFigureGeometry(byHand(hand)(LOOK, 'human', ...bodies()), { arms: [0, -1.5] }),
      { position, normal } = g.attributes,
      [a, b, c, n] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    let outward = 0,
      ahead = 0;
    for (let i = 0; i < position.count; i += 3) {
      a.fromBufferAttribute(position, i);
      b.fromBufferAttribute(position, i + 1).sub(a);
      c.fromBufferAttribute(position, i + 2).sub(a);
      if (b.cross(c).dot(n.fromBufferAttribute(normal, i)) > 0) outward++;
      if (a.z > 0.45) ahead += a.x;
    }
    assert.ok(outward / (position.count / 3) > 0.9, `${outward / (position.count / 3)} of its triangles face outward`);
    assert.ok(ahead * (hand === 'right' ? -1 : 1) > 0, 'the arm held out is the strong one');
  }
});

test('a crowd is right-handed: its skin faces outward, posed as drawn, and a pole stands in the fist on its right', () => {
  const figure = byHand('left')(LOOK, 'human', ...bodies()),
    arrays = crowdArrays(arraysOf(figure.hi.geometry)),
    rig = crowdRig(figure),
    variant = { rig, head: rig.bones[HEAD], lidA: 0.5, clear: 0.05, grip: [0, -0.08, 0] },
    g = new CrowdFigure({ ph: 0.7, s: 1, stride: 1.1, held: crowdHold() }),
    motion = crowdMotion(),
    rows = new Float32Array(CROWD_POSE_WIDTH * 4),
    skin = v => {
      const o = arrays.aJoints[v * 2] * 12,
        p = arrays.position.subarray(v * 3, v * 3 + 3);
      return [0, 1, 2].map(k => rows[o + k * 4] * p[0] + rows[o + k * 4 + 1] * p[1] + rows[o + k * 4 + 2] * p[2] + rows[o + k * 4 + 3]);
    };
  createCrowdPoser()(g, variant, 0, motion, rows);
  let fist = Infinity,
    outward = 0;
  for (let v = 0; v < arrays.position.length / 3; v++)
    if (arrays.aJoints[v * 2] === HAND_R) {
      const [x, y, z] = skin(v);
      fist = Math.min(fist, Math.hypot(x - g.held.fx, y - g.held.fy, z - g.held.fz));
      assert.ok(x < 0, 'the right hand is at -x of one who faces +z');
    }
  assert.ok(fist < 0.08, `the pole is in it: ${fist}`);
  const at = v => new Vector3().fromArray(arrays.position, v * 3),
    { index } = arrays;
  for (let i = 0; i < index.length; i += 3) {
    const a = at(index[i]),
      across = at(index[i + 1])
        .sub(a)
        .cross(at(index[i + 2]).sub(a));
    if (across.dot(new Vector3().fromArray(arrays.normal, index[i] * 3)) >= 0) outward++;
  }
  assert.ok(outward / (index.length / 3) > 0.95, `${outward / (index.length / 3)} of its triangles face outward`);
});

test('the arm on a side of the body is the one that stands there', () => {
  for (const hand of ['left', 'right']) {
    const a = person[hand](LOOK);
    for (const side of [-1, 1]) {
      const { hand: palm, left } = armOn(a, side);
      assert.ok(world(palm).x * side > 0.1);
      assert.equal(palm, left ? a.handL : a.handR);
    }
  }
});

test('about one in ten is left-handed, by the seed, and a look or a known name decides', () => {
  let left = 0;
  const N = 20000;
  for (let i = 0; i < N; i++) if (!isRightHanded({}, i * 7 + 3)) left++;
  assert.ok(Math.abs(left / N - LEFT_HANDED) < 0.02, `${left / N}`);
  left = 0;
  for (let i = 0; i < N; i++) if (!isRightHanded({}, (i + 0.5) / N)) left++;
  assert.ok(Math.abs(left / N - LEFT_HANDED) < 0.03, `${left / N} of seeds under one`);
  assert.equal(isRightHanded({ hand: 'left' }, 5), false);
  for (let i = 0; i < 200; i++) assert.equal(isRightHanded({ faceSeed: 77 }, i), isRightHanded({}, 77), 'the same in every guise');
  assert.equal(isRightHanded({}, 77), isRightHanded({}, 77));
});

test("the strong hand is on the body's right, and the figure is no longer inside out for it", () => {
  const a = person.right(LOOK),
    b = person.left(LOOK);
  // facing +z with y up, a body's right is toward -x
  assert.ok(world(a.handR).x < -0.1 && world(a.handL).x > 0.1);
  assert.ok(world(b.handR).x > 0.1);
  assert.ok(new Matrix4().copy(a.hi.matrixWorld).determinant() < 0, 'the renderer turns the faces round by this sign');
});

test('a scar and a wound lie on the side of the face they are written on, whichever hand is the own one', () => {
  const baked = look => {
    const [far, near] = [1, 0].map(lod => {
      const body = buildBody(look, 7, lod);
      return { ...body, geo: geometryOf(body.parts) };
    });
    return posedFigureGeometry(assembleFigure(look, 'human', far, near, 7), {}, { fine: true }).attributes;
  };
  // a known person's near head has its scars in an image that goes round it from its -x to its +x
  const known = { ...LOOK, person: { skin: 0xb98f6e, scars: [[35, 40, 45, -20, 3]] } };
  for (const hand of ['left', 'right']) {
    const { data } = buildBody({ ...known, hand }, 7, 0).head.marks,
      scarred = [0, 0];
    for (let i = 1; i < data.length; i += 2) scarred[((i >> 1) % MARKS.across) * 2 < MARKS.across ? 0 : 1] += data[i];
    const mine = hand === 'right' ? 0 : 1; // a right-handed one is drawn mirrored
    assert.ok(scarred[mine] > 0 && scarred[1 - mine] === 0, `${hand}-handed: ${scarred}`);
  }
  for (const hand of ['left', 'right'])
    for (const [name, marked, side] of [
      ['a wound over the left cheek', { wound: [47, 19, 31, -26, 6, 3] }, 1],
      ['a wound over the right temple', { wound: [-58, 24, -63, -8, 4, 1] }, -1],
      ['a scar where the look does not say where', { scar: true }, 1],
    ]) {
      const point = ({ position: p, color: c }, i) => [p.getX(i), p.getY(i), p.getZ(i), c.getX(i), c.getY(i)].map(v => v.toFixed(4)).join(),
        plain = baked({ ...LOOK, hand }),
        had = new Set(Array.from({ length: plain.position.count }, (_, i) => point(plain, i))),
        its = baked({ ...LOOK, hand, ...marked }),
        changed = Array.from({ length: its.position.count }, (_, i) => i).filter(i => !had.has(point(its, i))),
        mean = changed.reduce((sum, i) => sum + its.position.getX(i), 0) / changed.length;
      assert.ok(changed.length > 20, `${name} is seen`);
      assert.ok(side * mean > 0.015, `${name}, ${hand}-handed: ${(mean * 1000).toFixed(0)} mm to the left`);
    }
});
