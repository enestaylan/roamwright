/**
 * A herd's canine (a street dog, a cat: a breed on the four-legged skeleton, geometry/animals/canine-body.js) cast as still poses for the
 * crowds (animal-herd-cast.js), as the rats of a swarm are: its walk at the herd's pace caught at even moments, and its rests at a
 * halt, each a series from standing to the full of it: nosing at the ground, sitting, lying upright, asleep on its side or curled up.
 * Arithmetic only, so a pool's workers can cast it. Cast at the skeleton's own size (a canine's withers WITHERS model units high); the crowd draws it at its own.
 *
 * @level whole
 * @module
 */

import * as THREE from 'three';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { NO_ANIMAL_OPTIONS } from '../../geometry/animals/animal-options.js';
import { canineRig, canineWork } from '../../geometry/animals/canine-body.js';
import { caninePose } from '../../motion/animals/animal-canine-bearing.js';
import { markLegs } from '../../motion/animals/leg-weights.js';
import { castBeast, closeRound, feetOf, strideTo } from '../../motion/animals/animal-bearing.js';
import { BONE, bindRig } from '../../motion/animals/quadruped-rig.js';

const STEP = 1 / 240, // seconds a step of the cast
  TURN = 32, // steps between two yields
  SETTLE = 720, // steps to settle into a gait or a stand
  STEPS = 4, // poses after standing in each rest's series
  SIT_FULL = 0.97, // the share of its sit (or lie) at which a canine counts as down: its bearing eases there and never quite arrives
  // the bearing (animal-canine-bearing.js) each rest is cast from, and which of its channels says how far it is in it
  BEARING = { sit: ['sit', 1], lie: ['kneel', 2], side: ['side', 15], curl: ['curl', 16] },
  ASLEEP = new Set(['side', 'curl']), // the rests with its eyes shut,
  AWAKE = new Set(['sit', 'lie']), // and those in which it listens about it:
  HEARS = { head: 0.42, ears: 0.45, pricks: -0.3 }, // how far its head and its ears then turn, and how far those go forward, radians
  MIDDLE = 1, // the detail of a herd canine's middle skin (canineBodies): finer rings than its far skin
  FINEST = 2, // the full near skin for the closest beasts within their near distance
  // nosing at the ground: how far the neck's two joints and the head bow at the full of it, radians
  SNIFF = { neck: 0.95, neck2: 0.55, head: 0.35 };

// The canine's skins [far, middle, optional finest] on its skeleton, standing at the origin on level ground, with what moves it.
function* rigged(look, needFinest, options) {
  const bodies = (yield* canineWork(look, MIDDLE, options)).map(arrays => geometryOf(arrays)),
    finest = needFinest ? geometryOf((yield* canineWork(look, FINEST, options))[1]) : null,
    { rig } = canineRig(look, options),
    mesh = new THREE.SkinnedMesh(bodies[1]),
    group = new THREE.Group();
  bindRig(mesh, rig);
  group.add(mesh);
  return {
    H: { mesh, near: bodies[1], far: bodies[0], finest },
    a: { rig, pose: 'idle', seed: 0.41, x: 0, y: 0, z: 0, yaw: 0, group, fixY: 0, cur: null, hs: null },
  };
}

/**
 * Bows a canine's neck on its bearing, its nose to the ground.
 *
 * @param {object[]} bones The bones of its rig, posed for this frame.
 * @param {number} share How far down it is, 0 to 1.
 */
function noseDown(bones, share) {
  for (const name in SNIFF) bones[BONE[name]].rotation.x += SNIFF[name] * share;
}

// One step of the cast: the canine moved on `ahead` metres and posed.
function step(canine, ahead, t) {
  canine.a.z += ahead;
  canine.a.group.position.z = canine.a.z;
  caninePose(canine.a, STEP, t, null);
  canine.a.group.updateMatrixWorld(true);
}

function* settle(advance) {
  for (let i = 0; i < SETTLE; i++) {
    if (i % TURN === 0) yield;
    advance(i);
  }
}

// Its walk at `speed` (metres a second at the skeleton's size) caught at n even moments of its stride, and the metres one stride covers.
function* walkOf(canine, speed, n, cast) {
  const rig = canine.a.rig,
    frames = [],
    places = [];
  let t = 0,
    turned = 0;
  const advance = () => {
    const ph = rig.ph;
    step(canine, speed * STEP, (t += STEP));
    turned += (rig.ph - ph + 1) % 1;
  };
  yield* settle(advance);
  turned = 0;
  yield* settle(advance);
  const stride = (speed * SETTLE * STEP) / turned;
  for (let k = 0; k < n; k++) {
    strideTo(rig, k / n, advance);
    frames.push(cast());
    places.push(rig.legs.map(leg => leg.z));
    yield;
  }
  strideTo(rig, 0, advance);
  closeRound(frames, cast());
  return { frames, stride, feet: feetOf(rig, places) };
}

// It stands still: settled on its feet with its bearing at rest.
function* stand(canine) {
  canine.a.pose = 'idle';
  canine.a.hs = null;
  yield* settle(i => step(canine, 0, i * STEP));
}

// It hears something: its head and its ears turned to it, as `cast` takes it; and back.
function listening({ a }, cast) {
  const { bones } = a.rig,
    turned = [
      [BONE.head, 0, HEARS.head],
      [BONE.earL, HEARS.pricks, HEARS.ears],
      [BONE.earR, HEARS.pricks, HEARS.ears],
    ].map(([bone, x, y]) => ({ at: bones[bone].rotation, x, y }));
  for (const { at, x, y } of turned) at.set(at.x + x, at.y + y, at.z);
  a.group.updateMatrixWorld(true);
  const pose = cast();
  for (const { at, x, y } of turned) at.set(at.x - x, at.y - y, at.z);
  a.group.updateMatrixWorld(true);
  return pose;
}

// A rest's series: standing, then STEPS poses on to the full of it.
function* restOf(canine, rest, cast) {
  yield* stand(canine);
  const series = [cast()],
    shut = cast.shut ? new Map([[0, cast.shut()]]) : null,
    hears = cast.finest && AWAKE.has(rest) ? new Map() : null,
    ended = () => {
      if (!ASLEEP.has(rest)) shut?.set(STEPS, cast.shut());
      hears?.set(STEPS, listening(canine, cast.finest));
      return Object.assign(series, { shut, hears });
    },
    bones = canine.a.rig.bones;
  if (rest === 'sniff') {
    const base = Object.keys(SNIFF).map(name => [bones[BONE[name]], bones[BONE[name]].rotation.x]);
    for (let k = 1; k <= STEPS; k++) {
      for (const [bone, x] of base) bone.rotation.x = x;
      noseDown(bones, k / STEPS);
      canine.a.group.updateMatrixWorld(true);
      series.push(cast());
      yield;
    }
    return ended();
  }
  // sitting or lying down: its bearing eases into it, caught as it passes each step of the way
  if (ASLEEP.has(rest) && canine.a.rig.breed.kin !== 'canine')
    throw new RangeError(`Only a canine rests "${rest}"; a ${canine.a.rig.breed.kin} can sit, lie`);
  const [pose, channel] = BEARING[rest];
  canine.a.pose = pose;
  let t = 0;
  for (let k = 1; k <= STEPS; k++)
    for (let guard = 0; guard < 2400; guard++) {
      step(canine, 0, (t += STEP));
      if (canine.a.hs[channel] >= (SIT_FULL * k) / STEPS) {
        series.push(cast(ASLEEP.has(rest) && k > STEPS / 2 ? 'asleep' : ''));
        yield;
        break;
      }
    }
  return ended();
}

/**
 * A canine of `look` for a herd (rendering/animals/animal-herd-cast.js): its skins [middle, far, and the near one where a level
 * asks for it], a skin cast as it stands now, and its rests and walk cast as `cast` says; made and cast in steps (runtime/frames/in-steps.js).
 *
 * @param {{ look: object, size: number, speed: number, moments: number, rests: string[], levels?: Array<{ skin: number }> }} input look: its look (`canineBodies`);
 *   size: the crowd's size of it (its withers against WITHERS model units); speed: the herd's pace, metres a second at that size;
 *   moments: how many moments of its walk are cast; rests: what it does at a halt ('sniff', 'sit', 'lie' upright, or, of a canine alone, asleep on its 'side' or in a 'curl'); levels: requested LOD levels (if any asks for `skin: 2`, the full near skin is cast too).
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options]
 * @returns {Generator<void, object>} Its value at the end: `skins`, `skin`, and the rests and the walk.
 */
function* canineHerd({ look, size, speed, moments, rests, levels }, options = NO_ANIMAL_OPTIONS) {
  const canine = yield* rigged(look, Boolean(levels?.some(l => l.skin === FINEST)), options),
    skins = [canine.H.near, canine.H.far];
  if (canine.H.finest) skins[FINEST] = canine.H.finest;
  for (const skin of new Set(skins)) {
    yield;
    markLegs(skin);
  }
  return {
    skins,
    rig: canine.a.rig,
    skin: k => castBeast(canine.H, skins[k]),
    // the pace at the skeleton's size that is the same gait as `speed` at the crowd's (a gait goes by speed over the root of size)
    *frames(cast) {
      const walk = yield* walkOf(canine, speed / Math.sqrt(size), moments, cast),
        series = [];
      for (const rest of rests) series.push(yield* restOf(canine, rest, cast));
      return { rests: series, stands: rests.map(rest => rest === 'sniff'), walk };
    },
  };
}

export { canineHerd, noseDown };
