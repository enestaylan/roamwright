/**
 * Somebody too far off for a face: what is left of a soldier, a pilgrim or a herdsman at eighty metres and more, in some two hundred triangles.
 * Thousands of them, each a copy of one of a few, stand for the host behind the ranks one can see.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { distantFigure } from 'roamwright/geometry/props/distant-figure.js';
 *
 * distantFigure(new GeometryBuilder(), { high: 1.8, cloth: 0x57554b, helm: 0x4e5148, spear: 3.4 });
 * ```
 *
 * @level part
 * @need thousands of soldiers or people on the horizon, far too many to draw as people
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { limb } from './limb.js';
import { turned } from './turned.js';

const DARKER = 0.68; // how dark the legs are beside the coat

/**
 * A standing figure, its face to +z: two legs a little apart, a coat, arms and a head. Joints: `top`, over its head; `hand`, its right one, which
 * holds the spear if it has one.
 */
export const distantFigure = definePart(
  'distantFigure',
  {
    high: [1.78, 0.3, 30, 'm'], // to the top of its head
    broad: [1, 0.4, 2.5], // beside what is usual at its height
    flung: [0, 0, 1], // how far its arms and legs are thrown out from it: the dead, once `tip` has laid them down
    skirt: [0, 0, 1], // how far down its legs the coat reaches: 1 to the ground
    skin: [0x8d8674],
    cloth: [0x57554b],
    legs: [null], // darker than its coat, if not said
    helm: [false], // its colour
    spear: [0, 0, 12, 'm'], // how long, 0 for none
    shield: [0, 0, 3, 'm'], // how high the shield on its left arm is, 0 for none
    gear: [0x2b2823], // the shaft and the shield
    iron: [0x5b4332], // the spear's point
  },
  (into, own) => {
    const { high, broad, flung, skirt, helm, spear, shield, gear, iron, detail } = own,
      chance = mulberry32(own.seed),
      up = share => share * high,
      out = share => share * high * broad,
      coat = C(own.cloth),
      hose = own.legs === null ? coat.map(value => value * DARKER) : C(own.legs),
      sides = detail > 1 ? 3 : detail ? 4 : 5,
      hand = [out(-0.2), up(0.6), out(0.09)];
    within(into, 'cloth', own, builder => {
      for (const side of [-1, 1]) {
        const stride = side * chance() * out(0.05),
          thrown = flung && flung * (0.4 + 0.6 * chance()),
          foot = side * out(0.085 + thrown * 0.24);
        if (skirt < 0.9)
          limb(builder, [[foot, 0, stride], [side * out(0.06), up(0.5), 0]], { thick: out(0.1), tip: 1.15, sides, chance }, hose); // prettier-ignore
        const elbow = [side * out(0.2 + thrown * 0.08), up(0.62 + thrown * 0.18), -out(0.01)],
          held = side < 0 ? hand : [side * out(0.17), up(0.52), out(shield ? 0.12 : 0.05)],
          palm = [held[0] + side * out(thrown * 0.24), held[1] + up(thrown * 0.42), held[2]];
        limb(builder, [[side * out(0.125), up(0.8), 0], elbow, palm], { thick: out(0.075), tip: 0.7, sides, chance }, coat);
      }
      turned(
        builder,
        [
          [out(0.13), up(0.5 * (1 - skirt)) + up(0.02)],
          [out(0.105), up(0.58)],
          [out(0.14), up(0.78)],
          [out(0.05), up(0.86)],
        ],
        { sides: sides + 2, flat: 0.62 },
        coat,
      );
      turned(builder, [[up(0.028), up(0.85)], [up(0.058), up(0.905)], [up(0.056), up(0.96)], [up(0.02), up(0.995)]], { sides: sides + 1, flat: 1.1 }, C(own.skin)); // prettier-ignore
    });
    if (helm !== false || spear)
      within(into, 'iron', own, builder => {
        if (helm !== false)
          turned(builder, [[up(0.072), up(0.925)], [up(0.066), up(0.97)], [up(0.006), up(1.035)]], { sides: sides + 1, flat: 1.1 }, C(helm)); // prettier-ignore
        if (spear)
          limb(builder, [[hand[0], spear - 0.3, hand[2]], [hand[0], spear, hand[2]]], { thick: 0.09, sides: 3 + (detail < 1), chance }, C(iron)); // prettier-ignore
      });
    if (spear || shield)
      within(into, 'wood', own, builder => {
        if (spear) limb(builder, [[hand[0], 0, hand[2]], [hand[0], spear - 0.26, hand[2]]], { thick: 0.045, tip: 0.8, sides: 3 + (detail < 1), chance }, C(gear)); // prettier-ignore
        if (shield) {
          const wide = shield * 0.72,
            y = up(0.52),
            z = out(0.12) + 0.05;
          builder.box(out(0.17), y, z, wide, shield, 0.05, C(gear), 0.25);
        }
      });
    return { top: standAt(own, [0, helm === false ? high : up(1.035), 0], out(0.2), out(0.2)), hand: standAt(own, hand, 0.05, 0.05) };
  },
);
