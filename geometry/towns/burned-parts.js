/**
 * What a fire leaves standing of a house, as parts of a kind of building: a corner where two of its walls still hold each other up, and the charred
 * rafters of a roof that burned through. The rest is made of other parts: a chimney of `wallMass`, fallen beams of `strut`, rubble of `rubbleHeap`. A
 * house of the kit that burned is house-kit-charred.js.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { charredRafters, wallCorner } from 'roamwright/geometry/towns/burned-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 2 });
 * wallCorner(into, { high: 4, places: [[-4, 0, -3], { aside: 4, ahead: 3, turn: Math.PI, high: 5.5 }] }); // two that face each other
 * charredRafters(into, { up: 3.6, wide: 7.4, deep: 5, rise: 2.2 });
 * ```
 *
 * @level part
 * @need the ruins of a burned house: corners of its walls and the rafters of its roof
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS, stick } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { woodOf } from './front-parts.js';
import { uprightJoint } from './house-parts.js';
import { shaded, wallOf } from './stonework-parts.js';

/**
 * Two walls that meet, its joint the outer corner: one runs from there to its right, the other to its front. Each is sound to some height and then gives
 * way course by course, back towards the corner that holds it. Joints: `top`, on the corner; `solids`.
 */
export const wallCorner = placedPart(
  'wallCorner',
  {
    wide: [1.8, 0.2, 100, 'm'], // the wall to the right, from the corner to its broken end
    deep: [1.6, 0.2, 100, 'm'], // the wall to the front
    high: [4.5, 0.3, 100, 'm'], // at the corner
    lower: [0.2, 0, 0.9], // how much of that less the wall to the front stands
    thick: [0.6, 0.05, 10, 'm'],
    sound: [0.62, 0, 1], // the share of its height up to which a wall stands as long as it ever was
    course: [0.42, 0.05, 6, 'm'],
    sunk: [0.3, 0, 40, 'm'],
    wall: [null],
    vary: [0.08, 0, 1],
    stuff: ['wall'],
    solid: [false],
  },
  (into, own) => {
    const { wide, deep, high, thick, sound, course, sunk, vary } = own,
      chance = mulberry32(own.seed),
      color = wallOf(into, own.wall),
      builder = into[own.stuff];
    inFrame(into, own, () => {
      for (const [long, tall, forward] of [
        [wide, high, false],
        [deep, high * (1 - own.lower), true],
      ]) {
        const piece = (reach, up, rise, tone) =>
            forward
              ? builder.box(thick / 2, up, reach / 2, thick, rise, reach, tone)
              : builder.box(reach / 2, up, thick / 2, reach, rise, thick, tone),
          foot = tall * sound,
          count = Math.max(1, Math.round((tall - foot) / course)),
          each = (tall - foot) / count;
        piece(long, -sunk, foot + sunk, shaded(color, vary, chance));
        for (let i = 0; i < count; i++) {
          const left = lerp(long, thick, (i + 0.4 + 0.6 * chance()) / count);
          piece(Math.max(thick, left), foot + i * each, each + 0.01, shaded(color, vary * 1.6, chance));
        }
      }
    });
    const solid = (x, z, across, along) => uprightJoint(own, [x, 0, z], { wide: across, deep: along });
    return {
      top: uprightJoint(own, [thick / 2, high, thick / 2], { wide: thick, deep: thick }),
      solids: own.solid ? [solid(wide / 2, thick / 2, wide, thick), solid(thick / 2, deep / 2, thick, deep)] : [],
    };
  },
);

/**
 * The rafters of a pitched roof that burned through, on wall heads at its joint, its ridge along z: the ridge beam, sagging to its front, pairs of rafters,
 * some burned short and some gone, a few battens, and one corner of its tiles left.
 */
export const charredRafters = placedPart(
  'charredRafters',
  {
    wide: [7, 0.5, 100, 'm'], // from wall head to wall head
    deep: [6, 0.5, 200, 'm'], // along the ridge
    rise: [2.2, 0.1, 40, 'm'], // from the wall heads to the ridge
    apart: [0.6, 0.1, 10, 'm'], // from one pair to the next
    thick: [0.12, 0.01, 2, 'm'], // a rafter; the ridge beam is half as thick again
    sag: [0.2, 0, 10, 'm'], // how much lower the ridge has come at its front
    gone: [0.15, 0, 1], // the share of the pairs that is
    short: [0.25, 0, 1], // the share of the other rafters that burned off short of the ridge
    battens: [3, 0, 60],
    patch: [1.8, 0, 100, 'm'], // how long the last corner of the roof is, 0 for none
    char: [0x221b16],
    roof: [null], // the tiles of that corner; null, the house's own
    wood: [0x3a2e24], // the battens'
    vary: [0.3, 0, 1],
  },
  (into, own) => {
    const { wide, deep, rise, apart, thick, sag, gone, short, battens, patch, vary } = own,
      half = wide / 2,
      chance = mulberry32(own.seed),
      char = woodOf(into, own.char),
      ridgeAt = z => rise - sag * (z / deep + 0.5),
      // a place on a slope, `share` of the way up it
      upSlope = (side, share, z) => [side * half * (1 - share), ridgeAt(z) * share, z],
      beam = (from, to, across, tone) => stick(into.wood, from, to, across, shaded(tone, vary, chance), into.shapes.box),
      side = chance() < 0.5 ? -1 : 1;
    inFrame(into, own, () => {
      beam([0, ridgeAt(-deep / 2), -deep / 2 - 0.25], [0, ridgeAt(deep / 2), deep / 2 + 0.25], thick * 1.6, char);
      const pairs = Math.max(1, Math.round(deep / apart));
      for (let i = 0; i <= pairs; i++) {
        const z = (i / pairs - 0.5) * deep;
        if (chance() < gone) continue;
        for (const each of [-1, 1]) {
          const share = chance() < short ? 0.3 + chance() * 0.4 : 1,
            to = upSlope(each, share, z);
          if (share < 1) to[2] += (chance() - 0.5) * 0.3;
          beam([each * half, 0, z], to, thick, char);
        }
      }
      for (let i = 0; i < battens; i++) {
        const from = -deep / 2 + deep * 0.4 * chance(),
          to = Math.min(deep / 2, from + deep * (0.3 + 0.5 * chance())),
          share = 0.18 + (0.64 * i) / Math.max(1, battens - 1);
        const laid = z => upSlope(-side, share, z).map((value, axis) => (axis === 1 ? value + thick * 0.8 : value));
        beam(laid(from), laid(to), 0.05, woodOf(into, own.wood));
      }
      if (patch > 0) {
        const z = deep / 2 - patch / 2,
          up = ridgeAt(z),
          tiles = own.roof === null ? (into.house?.rc ?? char) : paint(into, own.roof);
        into.roof.add(
          into.shapes.box,
          tiles,
          TRS((side * half) / 2, up / 2 + 0.06, z, Math.hypot(half, up) + 0.4, 0.12, patch, 0, 0, -side * Math.atan2(up, half)),
        );
      }
    });
    return { ridge: uprightJoint(own, [0, rise, 0], { wide: thick, deep }) };
  },
);
