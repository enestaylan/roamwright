import * as THREE from 'three';
import { geometryOf } from '../geometry/builder.js';
import { NO_ANIMAL_OPTIONS } from '../geometry/animal-options.js';
import { canineBodies, canineRig } from '../geometry/animal-canine-body.js';
import { caninePose } from './animal-canine-bearing.js';
import { castBeast } from './animal-bearing.js';
import { BONE, bindRig } from './quadruped.js';

// ════════════════════════════════════════════════════════════════════════
//  A herd's canine (a street dog, a cat: a breed on the four-legged skeleton, geometry/animal-canine-body.js) cast as still poses for
//  the crowds (animal-herd-cast.js), as the rats of a swarm are: its walk at the herd's pace caught at even moments, and its rests at a halt, each a
//  series from standing to the full of it: nosing at the ground, sitting, lying down. Arithmetic only, so a pool's workers can cast it.
//  Cast at the skeleton's own size (a canine's withers WITHERS model units high); the crowd draws it at its own.
// ════════════════════════════════════════════════════════════════════════
const STEP = 1 / 240, // seconds a step of the cast
  SETTLE = 720, // steps to settle into a gait or a stand
  STEPS = 4, // poses after standing in each rest's series
  SIT_FULL = 0.97, // the share of its sit (or lie) at which a canine counts as down: its bearing eases there and never quite arrives
  BEARING = { sit: 'sit', lie: 'kneel' }, // the bearing (animal-canine-bearing.js) each rest is cast from
  MIDDLE = 1, // the detail of a herd canine's near skin (canineBodies): finer rings than its far skin, without a figure's locks and teeth
  // nosing at the ground: how far the neck's two joints and the head bow at the full of it, radians
  SNIFF = { neck: 0.95, neck2: 0.55, head: 0.35 };

// The canine's skins [far, middle] on its skeleton, standing at the origin on level ground, with what moves it.
function rigged(look, options) {
  const bodies = canineBodies(look, MIDDLE, true, options).map(arrays => geometryOf(arrays)), // ears on both faces: a herd's material shows one
    { rig } = canineRig(look, options),
    mesh = new THREE.SkinnedMesh(bodies[1]),
    group = new THREE.Group();
  bindRig(mesh, rig);
  group.add(mesh);
  return {
    H: { mesh, near: bodies[1], far: bodies[0] },
    a: { rig, pose: 'idle', seed: 0.41, x: 0, y: 0, z: 0, yaw: 0, group, fixY: 0, cur: null, hs: null },
  };
}

// One step of the cast: the canine moved on `ahead` metres and posed.
function step(c, ahead, t) {
  c.a.z += ahead;
  c.a.group.position.z = c.a.z;
  caninePose(c.a, STEP, t, null);
  c.a.group.updateMatrixWorld(true);
}

// Its walk at `speed` (metres a second at the skeleton's size) caught at n even moments of its stride, and the metres one stride covers.
function walkOf(c, speed, n, cast) {
  const Q = c.a.rig,
    frames = [];
  let t = 0,
    turned = 0;
  const advance = () => {
    const ph = Q.ph;
    step(c, speed * STEP, (t += STEP));
    turned += (Q.ph - ph + 1) % 1;
  };
  for (let i = 0; i < SETTLE; i++) advance();
  turned = 0;
  for (let i = 0; i < SETTLE; i++) advance();
  const stride = (speed * SETTLE * STEP) / turned;
  for (let k = 0; k < n; k++) {
    // on to the moment the stride's phase reaches k / n (the phase wraps at 1)
    const ahead = () => (Q.ph - k / n + 1.5) % 1 >= 0.5;
    for (let guard = 0; guard < 2400 && ahead(); guard++) advance();
    for (let guard = 0; guard < 2400 && !ahead(); guard++) advance();
    frames.push(cast());
  }
  return { frames, stride };
}

// It stands still: settled on its feet with its bearing at rest.
function stand(c) {
  c.a.pose = 'idle';
  c.a.hs = null;
  for (let i = 0; i < SETTLE; i++) step(c, 0, i * STEP);
}

// A rest's series: standing, then STEPS poses on to the full of it.
function restOf(c, rest, cast) {
  stand(c);
  const series = [cast()],
    B = c.a.rig.bones;
  if (rest === 'sniff') {
    const base = [B[BONE.neck].rotation.x, B[BONE.neck2].rotation.x, B[BONE.head].rotation.x];
    for (let k = 1; k <= STEPS; k++) {
      const f = k / STEPS;
      B[BONE.neck].rotation.x = base[0] + SNIFF.neck * f;
      B[BONE.neck2].rotation.x = base[1] + SNIFF.neck2 * f;
      B[BONE.head].rotation.x = base[2] + SNIFF.head * f;
      c.a.group.updateMatrixWorld(true);
      series.push(cast());
    }
    return series;
  }
  // sitting or lying down: its bearing eases into it, caught as it passes each step of the way
  const channel = rest === 'sit' ? 1 : 2;
  c.a.pose = BEARING[rest];
  let t = 0;
  for (let k = 1; k <= STEPS; k++)
    for (let guard = 0; guard < 2400; guard++) {
      step(c, 0, (t += STEP));
      if (c.a.hs[channel] >= (SIT_FULL * k) / STEPS) {
        series.push(cast());
        break;
      }
    }
  return series;
}

/**
 * A canine of `look` for a herd (motion/animal-herd-cast.js): its skins [middle, far], a skin cast as it stands now, and its rests
 * and walk cast as `cast` says.
 * @param {{ look: object, size: number, speed: number, moments: number, rests: string[] }} input look: its look (`canineBodies`);
 *   size: the crowd's size of it (its withers against WITHERS model units); speed: the herd's pace, metres a second at that size;
 *   moments: how many moments of its walk are cast; rests: what it does at a halt ('sniff', 'sit' or 'lie').
 * @param {import('../geometry/animal-options.js').AnimalKitOptions} [options]
 */
function canineHerd({ look, size, speed, moments, rests }, options = NO_ANIMAL_OPTIONS) {
  const c = rigged(look, options);
  return {
    skins: [c.H.near, c.H.far],
    skin: k => castBeast(c.H, k ? c.H.far : c.H.near),
    // the pace at the skeleton's size that is the same gait as `speed` at the crowd's (a gait goes by speed over the root of size)
    frames: cast => {
      const walk = walkOf(c, speed / Math.sqrt(size), moments, cast);
      return { rests: rests.map(rest => restOf(c, rest, cast)), walk };
    },
  };
}

export { canineHerd };
