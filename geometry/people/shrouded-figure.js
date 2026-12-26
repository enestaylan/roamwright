/**
 * One of the risen dead, a mourner, a leper or a ghost in a torn shroud: stooped under its hood, its bare skull lifted, its arms held out for what
 * goes by. It stands still, so that a crowd of hundreds is a few of them drawn as copies.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { shroudedFigure } from 'roamwright/geometry/people/shrouded-figure.js';
 *
 * shroudedFigure(new GeometryBuilder(), { high: 1.7, reach: 0.9, stoop: 0.5, cloth: 0x5b544c });
 * ```
 *
 * @level part
 * @need a crowd of the undead, mourners or pilgrims in shrouds that reach out for one
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { skull } from '../props/bone-parts.js';
import { standAt, within } from '../props/craft.js';
import { limb, ringed } from '../props/limb.js';
import { arm as armPart } from './arm-part.js';
import { hand as handPart } from './hand-part.js';

// The shroud from its hem to the neck: how far up, how wide and deep, all shares of the figure's height.
const SHROUD = [
    [0.01, 0.2, 0.17],
    [0.2, 0.155, 0.13],
    [0.45, 0.115, 0.095],
    [0.6, 0.105, 0.085],
    [0.74, 0.125, 0.085],
    [0.815, 0.11, 0.075],
    [0.855, 0.045, 0.045],
  ],
  ARM = 0.4, // how long an arm is, a share of its height
  SHOULDER = [0.11, 0.79],
  HEAD = 0.13; // how high a skull is

/** It stands on its joint, its face to the joint's front. Joints: `head`, and `hands`, the left one first. */
export const shroudedFigure = definePart(
  'shroudedFigure',
  {
    high: [1.7, 0.3, 30, 'm'], // as it would stand upright
    broad: [1, 0.5, 2],
    stoop: [0.4, 0, 1], // how far it bends forward
    reach: [0.8, 0, 1], // how far its arms are lifted: 0, they hang; 1, over its head
    uneven: [0.25, 0, 1], // how much higher one is than the other
    ragged: [0.6, 0, 1], // how torn the hem is
    hood: [true],
    cloth: [0x5b544c],
    under: [null], // its lower half; a darker shade of the same, if not said
    bones: [0x9e9585],
    skin: [null], // of its arms and hands; its bones' colour, if not said
  },
  (into, own) => {
    const { at, high, broad, stoop, reach, uneven, ragged, hood, cloth, detail, seed } = own,
      chance = mulberry32(seed),
      sides = [14, 9, 6][detail],
      shroud = C(cloth),
      bent = share => stoop * 0.34 * high * clamp((share - 0.35) / 0.65, 0, 1) ** 1.6, // how far forward it is there
      lower = share => share * high * (1 - 0.09 * stoop * share),
      place = (x, share, z) => [x * high * broad, lower(share), z * high + bent(share)],
      turn = chance() * TAU,
      folds = [3 + Math.floor(chance() * 3), 0.05 + 0.05 * chance()];
    within(into, 'cloth', own, builder => {
      const rings = SHROUD.filter((_, i) => detail < 2 || i % 2 === 0).map(([share, wide, deep], r) =>
        Array.from({ length: sides }, (__, i) => {
          const a = (i / sides) * TAU,
            fold = 1 + folds[1] * Math.sin(folds[0] * a + turn) * (1 - share),
            [x, y, z] = place(Math.sin(a) * wide * fold, share, Math.cos(a) * deep * fold);
          return [x, y + (r ? 0 : ragged * 0.14 * high * chance()), z, r ? lerp(0.86, 1.1, ((i * 5) % 3) / 2) : 0.7];
        }),
      );
      ringed(builder, rings, shroud);
      if (hood) {
        const [x0, y0, z0] = place(0, 0.955, -0.004),
          half = (HEAD / 2) * high * 1.32,
          cowl = [-1, -0.45, 0.15, 0.7, 1].map(up =>
            Array.from({ length: sides }, (_, i) => {
              const a = (i / sides) * TAU,
                round = Math.sqrt(Math.max(0, 1 - up * up)) + (up < -0.9 ? 0.75 : 0.02),
                front = Math.max(0, Math.cos(a)) ** 0.7 * (up < 0.6 && up > -0.9 ? 0.95 : 0.25); // it is open before the face
              return [x0 + Math.sin(a) * round * half * 0.94, y0 + up * half * 1.12, z0 + (Math.cos(a) * round - front) * half * 0.94, 0.9];
            }),
          );
        ringed(builder, cowl, shroud);
      }
    });
    const face = place(0, 0.955, 0.012),
      tilt = new Matrix4().makeRotationX(-0.35).setPosition(face[0], face[1] - HEAD * high * 0.5, face[2]),
      hands = [-1, 1].map(side => {
        const shoulder = place(side * SHOULDER[0], SHOULDER[1], 0),
          lift = lerp(-1.35, 0.85, clamp(reach + side * uneven * 0.5, 0, 1)) + 0.2 * (chance() - 0.5),
          out = side * lerp(0.1, 0.35, chance()),
          way = new Vector3(Math.sin(out) * Math.cos(lift), Math.sin(lift), Math.cos(out) * Math.cos(lift));
        return { side, shoulder, way, tip: shoulder.map((value, k) => value + way.getComponent(k) * ARM * high) };
      }),
      frames = hands.map(({ side, shoulder, way }) => {
        const across = new Vector3(0, 1, 0).cross(way).normalize(),
          scale = (ARM * high) / 0.66;
        return {
          side,
          frame: new Matrix4()
            .makeBasis(across, way.clone().cross(across), way)
            .scale(new Vector3(scale, scale, scale))
            .setPosition(...shoulder),
        };
      }),
      placed = matrix => (at ? at.clone().multiply(matrix) : matrix),
      skin = own.skin ?? own.bones;
    if (detail > 1)
      within(into, 'cloth', own, builder => {
        const pale = C(skin);
        for (const { shoulder, tip } of hands) limb(builder, [shoulder, tip], { thick: 0.05 * high, tip: 0.5, sides: 3, chance }, pale);
        const [x, y, z] = face,
          half = (HEAD / 2) * high;
        ringed(builder, [-1, -0.2, 0.6, 1].map(up => Array.from({ length: 5 }, (_, i) => [x + Math.sin((i / 5) * TAU) * half * Math.sqrt(1.02 - up * up) * 0.7, y + up * half, z + Math.cos((i / 5) * TAU) * half * Math.sqrt(1.02 - up * up) * 0.8])), pale); // prettier-ignore
      });
    else {
      skull(into, { at: placed(tilt), high: HEAD * high, bones: own.bones, seed, detail: 1 });
      for (const { side, frame } of frames) {
        const told = { side: side < 0 ? 'left' : 'right', skin, seed, detail: detail + 1 },
          { wrist } = armPart(into, { ...told, at: placed(frame), bend: 0.25, gaunt: 1 });
        handPart(into, { ...told, at: wrist.at, fits: wrist, grip: 'spread' });
      }
      within(into, 'cloth', own, builder => {
        // what is left of the sleeves, hanging from the forearms
        for (const { side, shoulder, way } of hands)
          for (let i = 0; i < 3; i++) {
            const along = shoulder.map((value, k) => value + way.getComponent(k) * ARM * high * (0.1 + 0.17 * i)),
              foot = [along[0] + side * 0.01 * high, along[1] - high * lerp(0.08, 0.2, chance()) * (1 - i * 0.2), along[2] - 0.01 * high];
            limb(builder, [along, foot], { thick: 0.085 * high * (1 - i * 0.2), tip: 0.25, sides: 4, chance }, shroud);
          }
      });
    }
    return { head: standAt(own, face), hands: hands.map(({ tip }) => standAt(own, tip)) };
  },
);
