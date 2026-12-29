/**
 * People who get up from the ground, or lie down on it, by their own strength: a figure's bones over the ways of
 * motion/people/ground-change.js. While it lasts the pose pipeline poses the figure as it will stand (or lie), and the bones go from
 * where they were to there limb by limb, so that whatever the hands, the head and the clothes do in that pose is there at the end.
 *
 * ```js
 * const changes = createFigureGroundChange({ ground: groundAt, takePose() {} });
 * ```
 *
 * @level part
 * @need somebody who gets up from the ground by himself, or lies down on it
 * @module
 */
import * as THREE from 'three';
import { sstep } from '../../math/numbers/scalar.js';
import { FALLING_BONES, KeptPose, canFall, readHinges, readPoints, writeBones } from './figure-fall-bones.js';
import { CHEST_AT, HIPS } from '../../geometry/bodies/figure-bones.js';
import { FIGURE_POSES, LEGS_FREE, POSE_LIE } from '../bodies/figure-pose-table.js';
import { trunkAxes } from './body-joints.js';
import { JOINT, JOINTS } from './body-segments.js';
import { GroundChange } from './ground-change.js';
import { GROUND_WAYS } from './ground-ways.js';

/** Seconds in which the trunk goes from the end of the way to the pose it is given. */
export const ARRIVES = 0.45;
/** The share of the way up after which the legs have the body, and may walk off with it. */
export const UP = 0.9;
/** The share of its time for one who has somewhere to go, or a fight to stand up to. */
export const HASTE = 0.68;
/** The poses of somebody who has a fight to stand up to. */
export const FIGHTS = new Set(['guard', 'strike', 'aim', 'shoot']);
/** The postures a way ends in before it stands; the rest of the poses stand. */
export const POSTURES = Object.freeze({ kneel: 'kneel', crouch: 'crouch', cower: 'crouch', rest: 'rest', crawl: 'crawl' });
const TURNS = 5.2, // radians a second a joint turns at most as a body that lay comes under command,
  READY_TURNS = 10, // the same for one who was up,
  LIMBS_TURN = 10, // and any limb's joint at any time: near full stretch a hand's breadth is a wide bend, and what lagged while slack catches up,
  STIFF = [0.5, 1.1], // seconds until which it is slack from lying, and by which it is under command;
  READY = [0, 0.4], // the same for one who was up,
  LEAVES = 0.12, // seconds in which the trunk leaves the turn it had for the way, which begins where it is,
  LIMBS_ARRIVE = 0.22, // and the limbs
  TURNED_UP = 0.1, // how far up the breast faces from which a body lies on its back
  LIES = 0.7, // how far down a body is that lies, and how far one that does not
  STANDS = 0.1,
  SET_DOWN = 0.35; // seconds in which one who is set down somewhere and laid down there has been lying
const CLOTH = ['cloak', 'cloakLow', 'capeL', 'capeR', 'hairBone', 'worn'],
  TRUNK = ['root', 'pelvis', 'chest', 'head'],
  LIMBS = [...FALLING_BONES.filter(name => !CLOTH.includes(name) && !TRUNK.includes(name)), 'toesL', 'toesR'];

const _x = new Float64Array(3 * JOINTS);

/** One figure's change. It takes the place of a fall on the actor (`a.falls`): `phase` is 'rises' or 'lowers'. */
class FigureGroundChange {
  constructor(a, ground) {
    this.a = a;
    this.way = new GroundChange();
    this.body = { x: this.way.x, hinge: this.way.hinge, axesOf() {} };
    this.hips = this.way.hips;
    this.chest = this.way.chest;
    this.palms = this.way.palms;
    this.fingers = this.way.fingers;
    this.trunk = new KeptPose();
    this.turns = LIMBS.map(() => new THREE.Quaternion()); // each limb's own, as last seen
    this.cloth = new KeptPose();
    this.goalTrunk = new KeptPose();
    this.goalLimbs = new KeptPose();
    this.from = new Float64Array(3 * JOINTS);
    this.fromHips = new Float64Array(9);
    this.fromChest = new Float64Array(9);
    this.fromHinges = new Float64Array(12);
    this.groundAt = (x, z) => (a.fixY === null ? ground(x, z) : a.fixY);
    this.built = {
      hips: HIPS,
      waist: CHEST_AT,
      shoulders: a.armL.position.y,
      neck: a.head.position.y,
      halfHips: a.lx,
      halfShoulders: Math.abs(a.armL.position.x),
      thigh: -a.shinL.position.y,
      shank: -a.footL.position.y,
      upper: -a.foreL.position.y,
      fore: -a.handL.position.y,
    };
  }

  /**
   * @param {'rises'|'lowers'} phase
   * @param {boolean} free Whether nobody has said where it stands: after a fall it stands up where its feet come to be.
   * @param {function(object): void} takePose Puts it in its new pose at once.
   * @param {string} [stood] The pose it had, of one who lies down.
   */
  begin(phase, free, takePose, stood) {
    const { a } = this;
    this.stood = stood;
    this.phase = phase;
    this.free = free;
    this.t = 0;
    this.late = false; // whether a limb is still on its way to where it should be
    this.seconds = Infinity; // known once the pipeline has shown the pose it goes to
    readPoints(a, this.from);
    readHinges(a, this.fromHinges);
    trunkAxes(this.from, this.fromHips, this.fromChest);
    this.trunk.keep(a, TRUNK);
    for (let i = 0; i < LIMBS.length; i++) {
      if (!a[LIMBS[i]]) continue;
      this.turns[i].copy(a[LIMBS[i]].quaternion);
      if (LIMBS[i] === 'legL' || LIMBS[i] === 'legR') this.turns[i].premultiply(this.trunk.bent);
    }
    this.cloth.keep(a, CLOTH, false);
    this.built.shoulders = a.shoulders || a.armL.position.y;
    takePose(a);
    a.feet = null;
    a.settled = false;
    a.hip = NaN;
    if (phase === 'rises' && free) this.standHere();
    return this;
  }

  // The posture it is in off the ground, if it does not stand.
  posture() {
    return POSTURES[this.phase === 'rises' ? this.a.support || this.a.pose : this.stood] ?? '';
  }

  // Which of the ways: by how it lies, and by what it gets up into.
  choose(hips, chest, stays) {
    const lies = hips[7] + chest[7] > -TURNED_UP ? 'back' : stays ? 'heels' : 'face',
      name = `${lies} to ${this.posture()}`;
    return name in GROUND_WAYS ? name : lies;
  }

  // The place it stands up at after a fall is where its feet come to be under it.
  standHere() {
    const { a, from, fromHips: hips, fromChest: chest } = this,
      { stands } = GROUND_WAYS[this.choose(hips, chest, false)],
      l = 3 * JOINT.hipL,
      r = 3 * JOINT.hipR,
      far = stands * a.group.scale.y;
    a.x = a.px = (from[l] + from[r]) / 2 + far * Math.sin(a.yaw);
    a.z = a.pz = (from[l + 2] + from[r + 2]) / 2 + far * Math.cos(a.yaw);
  }

  /** Moves it on. The figure's place stays its own, so it answers false. */
  travel(dt) {
    const { a } = this;
    this.t += dt;
    if (a.link || a.mount || (this.t >= this.seconds && !this.late)) this.ends();
    return false;
  }

  /** The ground at its own place, into `out`: the figure itself is moved off it while its body leans and lies. */
  under(out) {
    const { x, z } = this.a;
    out.set(x, this.groundAt(x, z), z);
  }

  ends() {
    if (this.a.falls === this) this.a.falls = null;
  }

  // The pose the pipeline has just given it is the end it goes to.
  readGoal() {
    const { a, way } = this,
      rises = this.phase === 'rises';
    way.stand(a.x, a.z, a.yaw, this.groundAt);
    readPoints(a, _x);
    trunkAxes(_x, way.hips, way.chest);
    if (this.seconds === Infinity) {
      const { hips, chest } = rises ? { hips: this.fromHips, chest: this.fromChest } : way,
        x = rises ? this.from : _x,
        size = a.group.scale.y,
        name = this.choose(hips, chest, !this.free),
        lies = this.ahead(x) / size, // of its place
        first = this.firstFoot(rises ? _x : this.from);
      way.begin({
        way: name,
        built: this.built,
        size,
        first,
        sinks: !rises,
        steps: this.free ? 0 : -(lies + GROUND_WAYS[name].stands),
        haste: rises && (a.move || FIGHTS.has(a.pose)) ? HASTE : 1,
      });
      this.seconds = way.seconds;
      way.read(rises ? way.low : way.high, this.from, this.fromHips, this.fromChest);
    }
    way.read(rises ? way.high : way.low, _x, way.hips, way.chest);
    this.goalTrunk.keep(a, TRUNK);
    this.goalLimbs.keep(a, LIMBS, false);
  }

  // The side of the foot that goes first: the one a kneeling body stands on, and of one who stands their own.
  firstFoot(x) {
    const { a } = this,
      ahead = (x[3 * JOINT.toeR] - x[3 * JOINT.toeL]) * Math.sin(a.yaw) + (x[3 * JOINT.toeR + 2] - x[3 * JOINT.toeL + 2]) * Math.cos(a.yaw);
    if (Math.abs(ahead) > 0.2) return Math.sign(ahead);
    return a.seed < 0.5 ? 1 : -1;
  }

  // How far ahead of its place its hips are, metres.
  ahead(x) {
    const { a } = this,
      l = 3 * JOINT.hipL,
      r = 3 * JOINT.hipR;
    return ((x[l] + x[r]) / 2 - a.x) * Math.sin(a.yaw) + ((x[l + 2] + x[r + 2]) / 2 - a.z) * Math.cos(a.yaw);
  }

  /** Lays it over the pose the figure was just given. */
  pose(dt) {
    const { a, way, t } = this,
      rises = this.phase === 'rises';
    this.readGoal();
    const { seconds } = this,
      done = Math.min(1, t / seconds);
    way.at(rises ? t : seconds - t, dt);
    writeBones(a, this, this.built);
    toes(a, way);
    this.goalTrunk.blend(a, 1 - sstep(seconds - ARRIVES, seconds, t));
    this.goalLimbs.blend(a, 1 - sstep(seconds - LIMBS_ARRIVE, seconds, t));
    this.trunk.blend(a, sstep(0, LEAVES, t));
    // at first no joint turns faster than a body's own strength turns it from where it was, whatever the way asks
    const [slack, ready] = rises ? STIFF : READY,
      left = (ready - t) / (ready - slack),
      most = left > 0 ? ((rises ? TURNS : READY_TURNS) * dt) / Math.min(1, left) : Infinity;
    this.late = false;
    for (let i = 0; i < LIMBS.length; i++) {
      const bone = a[LIMBS[i]];
      if (!bone) continue;
      const turns = Math.min(most, LIMBS_TURN * dt);
      if (this.turns[i].angleTo(bone.quaternion) > turns) this.late = true;
      bone.quaternion.copy(this.turns[i].rotateTowards(bone.quaternion, turns));
    }
    this.cloth.blend(a, sstep(0.1, 0.9, done));
    a.group.updateMatrixWorld(true);
    a.rising = rises && done < UP;
  }
}

// The toes stay on the ground under a heel that is up; behind somebody who lies on their face they trail.
function toes(a, way) {
  if (!a.toesL) return;
  const left = a.rightHanded ? a.toesR : a.toesL,
    right = a.rightHanded ? a.toesL : a.toesR;
  left.rotation.x = -toeBend(way.x, JOINT.ankleL, JOINT.toeL);
  right.rotation.x = -toeBend(way.x, JOINT.ankleR, JOINT.toeR);
}
function toeBend(x, ankle, toe) {
  const down = x[3 * ankle + 1] - x[3 * toe + 1],
    on = Math.hypot(x[3 * toe] - x[3 * ankle], x[3 * toe + 2] - x[3 * ankle + 2]),
    angle = Math.atan2(down, on) - 0.6;
  return Math.min(1.05, Math.max(0, angle)) * (1 - sstep(0.85, 0.98, angle));
}

/**
 * The changes of a world's people between lying and any posture off their back or face.
 * @param {object} options
 * @param {function(number, number): number} options.ground The ground's height.
 * @param {function(object): void} options.takePose Puts a figure in its pose at once.
 * @returns {{rise: function(object, boolean): boolean, watch: function(object, number): void}} `rise(a, free)` gets a lying figure up
 *   into the pose it was given, and answers whether it can; `watch(a, dt)`, told of every figure that is in no fall, before it is
 *   posed, sees by itself who was given a lying pose or a standing one.
 */
export function createFigureGroundChange({ ground, takePose }) {
  const changes = new WeakMap(),
    stood = new WeakMap(), // the last pose each had off the ground
    placed = new WeakMap(); // seconds left in which whoever was set down somewhere is taken to have lain there
  // Lying, on its back or its face as its pose has it
  const lay = a => {
    a.fall = a.forward || a.pose === 'prone' ? -1 : 1;
    a.fallSided = false;
    takePose(a);
  };
  const layDown = a => {
    lay(a);
    placed.delete(a); // from now on it gets up as anybody does
  };
  const start = (a, phase, free) => {
    let one = changes.get(a);
    if (!one || one.group !== a.group) {
      one = new FigureGroundChange(a, ground);
      one.group = a.group;
      changes.set(a, one);
    }
    a.falls = one.begin(phase, free, phase === 'lowers' ? lay : takePose, stood.get(a));
    return true;
  };
  // Whether its new pose is one a body gets into from the ground by itself
  const ownLegs = a => {
    const pose = a.support || a.pose;
    return !!FIGURE_POSES[pose] && (!LEGS_FREE[pose] || pose === 'crawl') && !FLIES.has(pose) && !(SEATED.has(pose) && a.seat);
  };
  const able = a => a.kind === 'human' && !a.mount && !a.mounting && !a.link && canFall(a);
  return {
    rise: (a, free) => able(a) && ownLegs(a) && start(a, 'rises', free),
    watch(a, dt) {
      if (!a.cur) return;
      if (a.low === null) placed.set(a, SET_DOWN);
      else if (placed.has(a) && !(placed.get(a) > dt)) placed.delete(a);
      else if (placed.has(a)) placed.set(a, placed.get(a) - dt);
      const stance = FIGURE_POSES[a.support || a.pose],
        lies = stance?.[POSE_LIE] > 0,
        down = a.cur[POSE_LIE];
      if (!lies && down < STANDS) stood.set(a, a.support || a.pose);
      if (lies ? down > STANDS : down < LIES) return;
      if (!able(a)) return;
      if (!lies) {
        if (a.low === null || placed.has(a))
          takePose(a); // nor does one who is set down on their feet get up first
        else if (ownLegs(a)) start(a, 'rises', false);
      } else if (a.low === null || (placed.has(a) && a.pose !== 'dead'))
        layDown(a); // set down there lying: nobody lies down before one's eyes
      else if (
        a.pose !== 'dead' &&
        (a.low === 'up' || a.low === 'kneel' || a.low === 'rest' || a.low === 'crouch' || stood.get(a) === 'crawl')
      )
        start(a, 'lowers', false);
    },
  };
}
const FLIES = new Set(['fly', 'perch', 'prowl']),
  SEATED = new Set(['sit', 'sittalk']);
