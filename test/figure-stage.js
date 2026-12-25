// A stage for the tests that pose people: figures in a look, and a cast played as a frame loop plays it.
import * as THREE from 'three';
import { createFigureAssembler, createFigureBuilder, createFigurePose, createLimbEase, figureActor, geometryOf } from '../index.js';

export const DT = 1 / 60;
export const LOOK = { garb: 'tunic', h: 1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, hairStyle: 'short' };
export const material = new THREE.MeshStandardMaterial();
export const { buildBody } = createFigureBuilder();
/** What the figures stand in, and a dead hand's weapon falls into. */
export const stage = new THREE.Scene();

/**
 * A maker of people: each in a look, built once a look and assembled afresh each time, stood on the stage at (x, z).
 * @param {Function} [assembleFigure] - The assembler, when the test needs one of its own (a rider's mount).
 */
export function people(assembleFigure = createFigureAssembler({ material }).assembleFigure) {
  const bodies = new Map();
  return function person(look = LOOK, at = {}) {
    const key = JSON.stringify(look),
      geo = body => ({ ...body, geo: geometryOf(body.parts) });
    if (!bodies.has(key)) bodies.set(key, [geo(buildBody(look, 7, 1)), geo(buildBody(look, 7, 0))]);
    const [far, near] = bodies.get(key),
      a = figureActor(assembleFigure(look, 'human', far, near), { look, ...at });
    a.group.position.set(a.x, 0, a.z);
    stage.add(a.group);
    return a;
  };
}

const eases = new WeakMap(); // the limb ease of each motion played
/** Plays a cast for some seconds as a frame loop does: each actor travels and is posed, the links are kept, hands are guided (`guide`) and the limbs eased. */
export function play(motion, cast, seconds, clock, frame = DT, guide = null) {
  if (!eases.has(motion)) eases.set(motion, createLimbEase());
  const limbs = eases.get(motion);
  for (let s = 0; s < Math.round(seconds / frame); s++) {
    clock.t += frame;
    limbs.begin(frame);
    cast.forEach((a, i) => {
      motion.travel(a, frame);
      motion.poseActor(a, i, frame, clock.t);
    });
    motion.applyActorLinks(frame);
    for (const a of cast) limbs.posed(a);
    guide?.(frame);
    for (const a of cast) {
      limbs.ease(a, frame);
      motion.keepClear(a, frame);
      limbs.leave(a);
    }
  }
}

/** Where an object stands in the world. */
export const world = (o, at = new THREE.Vector3()) => (o.updateWorldMatrix(true, false), at.setFromMatrixPosition(o.matrixWorld));

/** The figures' motion on a clock of its own. */
export function pipeline(options = {}) {
  const clock = { t: 0 },
    motion = createFigurePose({
      clock: () => clock.t,
      hash: (x, z) => (((Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1) + 1) % 1,
      random: () => 0.5,
      ...options,
    });
  return { clock, motion };
}
