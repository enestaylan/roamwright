/**
 * People of a crowd as they stand posed, worked out as the crowd's shader does: for tests of what a pose does to a body.
 * @module
 */
import * as THREE from 'three';
import { geometryOf } from '../geometry/meshes/geometry-view.js';
import { buildTodaysLook, todaysCrowd } from '../geometry/people/crowd-today.js';
import { handSizeOf } from '../geometry/people/figure-limbs.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { CROWD_DYE as DYE, CROWD_SECOND as LEGS } from '../geometry/people/crowd-weld.js';
import { TODAY_LOOKS, shoes, wear } from '../geometry/people/looks-today.js';
import { STAFF_LOOKS } from '../geometry/people/looks-staff.js';
import { STUDENT_LOOKS } from '../geometry/people/looks-students.js';
import { STREET_TRADES } from '../geometry/people/street-trades.js';
import { HABITS } from '../motion/people/crowd-idle.js';
import { armsOut, crowdBody, habitsClear } from '../motion/crowds/habits-clear.js';
import { holdsOf } from '../motion/crowds/held-things.js';
import { EYE_R } from '../geometry/bodies/figure-bones.js';
import { CrowdFigure } from '../motion/crowds/crowd-figure.js';
import { createCrowdPoser, crowdMotion } from '../motion/crowds/crowd-pose.js';
import { CROWD_POSE_WIDTH } from '../geometry/people/crowd-own.js';
import { crowdRig } from '../rendering/people/crowd-rig.js';
import { createFigureAssembler } from '../rendering/people/figure-skeleton.js';

// Keep testing long strides in the full range of hem lengths even when nobody in the street wears a dress.
const base = { fem: true, waist: 0.013, h: 0.93, garb: 'gown', does: ['walk'], hairStyle: 'ponytail', age: 0.08 },
  WHITE = 0xd9d8d2,
  BLACK = 0x1c1d21,
  SAND = 0x968669,
  DRAPED = { knees: 0.85, between: 0.6 };
const skirts = [
  { ...base, name: 'summer dress', wears: [shoes('sneaker', WHITE), wear('dress', DYE, { hem: 0.38, hips: 1.02, flare: 1.42, deep: 0.05, folds: 1.4, strides: DRAPED })] },
  { ...base, name: 'tee and skirt', wears: [shoes('sneaker', WHITE), wear('skirt', LEGS, { hem: 0.3, flare: 1.35, folds: 1.2, strides: DRAPED }), wear('crew tee', DYE, { hem: 0.98 })] },
  { ...base, name: 'blouse and skirt', wears: [shoes('flat', SAND), wear('skirt', DYE, { hem: 0.36, flare: 1.4, folds: 1.3, strides: DRAPED }), wear('buttoned shirt', WHITE, { hem: 0.98 })] },
  { ...base, name: 'plain dress', wears: [shoes('flat', BLACK), wear('dress', LEGS, { hem: 0.3, hips: 1.04, flare: 1.4, deep: 0.03, folds: 1, strides: DRAPED })] },
]; // prettier-ignore

const looks = new Map(todaysCrowd({ looks: [...TODAY_LOOKS, ...STREET_TRADES, ...STUDENT_LOOKS, ...STAFF_LOOKS, ...skirts] }).looks);

/**
 * Makes one of the people of today and what poses them.
 *
 * @param {Function} buildBody Makes the bodies (`todaysBodies`).
 * @param {string} name Which look.
 * @returns {{ near: object, variant: object, armsAt: number, pose: (o: object) => Float64Array, placed: (bone: number, at: number[]) => number[], held: () => ?object, figure: () => ?object }} `near`: the near body's arrays; `variant`: what the crowd
 *   keeps of the look; `armsAt`: how far out its arms hang; `pose` gives its points for a figure and
 *   what they are at: `ph`, `t`, `speed`, `phase`, `focus`, and the `footing` under them, a height at any place about them; `placed` where the last of those poses brings a point of a bone; `held` what lies in the hands in it (`layThing`), if anything does; `figure` who was posed.
 */
export function personToday(buildBody, name) {
  const look = looks.get(name),
    seed = 481 + TODAY_LOOKS.findIndex(one => one.name === name) * 29,
    {
      figures: [near],
      far,
    } = buildTodaysLook(buildBody, look, seed),
    { kit } = createFigureBuilder(),
    { assembleFigure } = createFigureAssembler({ material: () => new THREE.MeshBasicMaterial() }),
    figure = assembleFigure(look, 'human', { ...far, geo: geometryOf(far.parts) }, null),
    rig = crowdRig(figure),
    variant = {
      head: figure.head,
      lidA: figure.lidA,
      cloak: figure.cloak,
      rig,
      clear: figure.armClear,
      own: {
        laden: !!look.laden,
        out: look.beside ? armsOut(near, figure.sx) : null,
        habits: habitsClear(HABITS, crowdBody(near), figure.sx, handSizeOf(look)),
      },
      look,
      holds: holdsOf(look, figure.sx, rig.sockets[EYE_R]),
      carryBend: look.carryBend,
    },
    poser = createCrowdPoser(),
    motion = crowdMotion(),
    row = new Float32Array(CROWD_POSE_WIDTH * 4),
    { position, aJoints, aWeight, aMore } = near,
    count = aWeight.length;
  let lays = null,
    posed = null;
  return {
    near,
    variant,
    armsAt: figure.sx,
    held: () => lays,
    figure: () => posed,
    placed: (bone, [x, y, z]) =>
      [0, 4, 8].map(axis => bone * 12 + axis).map(at => row[at] * x + row[at + 1] * y + row[at + 2] * z + row[at + 3]),
    pose({ ph = 1, t = 0, speed = 0, phase = 0, focus, rain, footing = null, ...member }) {
      Object.assign(motion, { t, phase, speed, focus, rain, footing, kind: 'city' });
      posed = new CrowdFigure({ ph, s: 1, stride: 1.32, ...member });
      poser(posed, variant, 0, motion, row);
      lays = posed.lays?.kind || posed.lays?.also ? posed.lays : null;
      const out = new Float64Array(count * 3);
      for (let i = 0; i < count; i++) {
        const more = aMore && aMore[i * 4 + 2] ? [aMore[i * 4 + 2] / 255, aMore[i * 4 + 3] / 255] : [0, 0],
          first = aWeight[i] / 255,
          follows = [
            [aJoints[i * 2], first],
            [aJoints[i * 2 + 1], 1 - first - more[0] - more[1]],
            [aMore?.[i * 4] ?? 0, more[0]],
            [aMore?.[i * 4 + 1] ?? 0, more[1]],
          ];
        for (const [bone, share] of follows)
          if (share > 0)
            for (let axis = 0; axis < 3; axis++) {
              const at = bone * 12 + axis * 4;
              out[i * 3 + axis] +=
                share * (row[at] * position[i * 3] + row[at + 1] * position[i * 3 + 1] + row[at + 2] * position[i * 3 + 2] + row[at + 3]);
            }
      }
      return out;
    },
  };
}
