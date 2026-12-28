/**
 * What hangs on a front to be seen from the street: a round of rings, a boss, a board hung out on its arm, and strips of cloth. Each lies on a
 * wall's face, its front to +z, and is built into a house's site (`houseKit.site`). Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { hangingSign } from 'roamwright/geometry/towns/sign-parts.js';
 * import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 2 });
 * hangingSign(into, { at: wallMass(into, { wide: 6, deep: 8, high: 6 }).front.at, up: 3 });
 * ```
 *
 * @level part
 * @need a sign over a door, a round of rings on a wall, or cloth hung down a front
 * @module
 */
import { IcosahedronGeometry } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS, stick } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { uprightJoint } from './house-parts.js';
import { shaded, stoneOf } from './stonework-parts.js';
import { woodOf } from './front-parts.js';

/**
 * Rings one in another, flat on a wall: a sign, a shield, a clock's face, a sun with its rays. `rings` are `[how wide, how far out, color]`; `ray`
 * is `[where it begins, how long, how wide]`, metres from the middle.
 */
export const wallRoundel = placedPart(
  'wallRoundel',
  {
    rings: [
      [
        [2, 0, 0x4f7268],
        [1.5, 0.1, 0xb68f4c],
      ],
    ],
    thick: [0.12, 0.01, 4, 'm'],
    fine: [true],
    rays: [0, 0, 200],
    ray: [[0.24, 0.59, 0.16]],
    stone: [null], // the rays' color
    stuff: ['trim'],
  },
  (into, own) => {
    const shape = own.fine ? into.shapes.cyl16 : into.shapes.cyl6,
      [begins, long, wide] = own.ray,
      highest = Math.max(...own.rings.map(([, out]) => out)) + own.thick;
    inFrame(into, own, () => {
      for (const [wide, out, color] of own.rings)
        into[own.stuff].add(shape, paint(into, color), TRS(0, 0, out, wide, own.thick, wide, 0, Math.PI / 2));
      for (let i = 0; i < own.rays; i++) {
        const turn = (i * Math.PI * 2) / own.rays;
        const at = TRS(-Math.sin(turn) * begins, Math.cos(turn) * begins, highest + 0.03, wide, long, 0.11, 0, 0, turn);
        into.stone.add(into.shapes.box, stoneOf(into, own.stone), at);
      }
    });
    return { face: uprightJoint(own, [0, 0, own.thick]) };
  },
);

let roundest = null;
const smoothSphere = () => (roundest ??= new IcosahedronGeometry(0.5, 4));

/** A rounded boss: a knob, a finial, the body of a carved beast. Its joint: `top`. */
export const boss = placedPart(
  'boss',
  {
    wide: [0.4, 0.01, 60, 'm'],
    high: [null, 0.01, 60, 'm'], // null, as `wide`; `deep` likewise
    deep: [null, 0.01, 60, 'm'],
    stone: [null],
    vary: [0, 0, 1],
    smooth: [false], // for a large one that is seen from near
    stuff: ['trim'],
  },
  (into, own) => {
    const { wide } = own,
      high = own.high ?? wide,
      color = shaded(stoneOf(into, own.stone), own.vary, mulberry32(own.seed));
    inFrame(into, own, () =>
      into[own.stuff].add(own.smooth ? smoothSphere() : into.shapes.sph, color, TRS(0, 0, 0, wide, high, own.deep ?? wide)),
    );
    return { top: uprightJoint(own, [0, high / 2, 0]) };
  },
);

/**
 * A board that hangs from an arm out of the wall, seen by who comes along it. Its joints: `faces`, the board's two sides, for a drawing
 * (`wallDrawing`) or letters.
 */
export const hangingSign = placedPart(
  'hangingSign',
  {
    wide: [0.85, 0.1, 10, 'm'], // the board, along its arm
    high: [0.64, 0.1, 10, 'm'],
    thick: [0.11, 0.01, 1, 'm'],
    drop: [0.32, 0.02, 10, 'm'], // from its arm to its upper edge
    reach: [1.58, 0.2, 20, 'm'], // the arm
    beam: [0.13, 0.02, 2, 'm'],
    color: [0x446058], // the board's
    wood: [null], // the arm's
    iron: [0x534e49],
  },
  (into, own) => {
    const { wide, high, thick, drop, reach, beam } = own,
      wood = woodOf(into, own.wood),
      iron = paint(into, own.iron),
      { box } = into.shapes,
      middle = reach - wide / 2 - 0.05;
    inFrame(into, own, () => {
      into.wood.box(0, 0, reach / 2, beam, beam, reach, wood);
      stick(into.wood, [0, -reach * 0.28, 0], [0, 0.02, reach * 0.46], beam * 0.7, wood, box);
      for (const side of [-1, 1]) {
        const z = middle + side * wide * 0.34;
        stick(into.trim, [0, 0.05, z], [0, -drop, z], 0.032, iron, box);
      }
      into.wood.box(0, -drop - high, middle, thick, high, wide, paint(into, own.color));
    });
    return {
      faces: [1, -1].map(side => uprightJoint(own, [(side * thick) / 2, -drop - high, middle], { wide, deep: high }, (side * Math.PI) / 2)),
    };
  },
);

/**
 * Strips of hide or cloth that hang from an arch or a lintel, some with a bead at the end: before a door, on a trophy, round a stall. Its joint is the
 * foot of the opening it hangs in.
 */
export const hungStrips = placedPart(
  'hungStrips',
  {
    wide: [2.9, 0.1, 60, 'm'], // the opening
    high: [2.35, 0, 60, 'm'], // to where its arch springs, or its lintel lies
    rise: [0.78, 0, 30, 'm'], // the arch over that, 0 for a lintel
    count: [25, 1, 400],
    long: [0.55, 0.02, 20, 'm'],
    uneven: [0.47, 0, 1], // how much shorter or longer one may be, a share of that
    broad: [0.13, 0.005, 2, 'm'],
    out: [0.15, 0, 10, 'm'], // how far their ends stand before their heads
    beads: [0.66, 0, 1], // the share that end in one
    bead: [0.1, 0.005, 1, 'm'],
    hides: [[0x6d4534, 0x6d4534, 0x9d805d]], // taken in turn
    shell: [0xd7c8ae],
    vary: [0.22, 0, 1],
    stuff: ['wood'],
  },
  (into, own) => {
    const { wide, high, rise, count, long, uneven, broad, out, bead, hides, vary, stuff } = own,
      chance = mulberry32(own.seed),
      shell = paint(into, own.shell);
    inFrame(into, own, () => {
      for (let i = 0; i < count; i++) {
        const a = Math.PI * (count > 1 ? i / (count - 1) : 0.5),
          x = rise ? (Math.cos(a) * wide) / 2 : ((i + 0.5) / count - 0.5) * wide,
          up = high + rise * Math.sin(a),
          foot = up - long * (1 + (chance() - 0.5) * 2 * uneven),
          ahead = out * (0.7 + 0.6 * chance()),
          hide = shaded(paint(into, hides[i % hides.length]), vary, chance);
        stick(into[stuff], [x, up, 0], [x, foot, ahead], broad * (0.7 + 0.6 * chance()), hide, into.shapes.taper);
        if (chance() < own.beads) into[stuff].add(into.shapes.cyl6, shell, TRS(x, foot - bead * 0.45, ahead, bead, bead, bead));
      }
    });
    return {};
  },
);
