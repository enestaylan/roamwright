/**
 * What is written with a point and not a pen: a tablet of clay pressed full of signs while it was wet, and a bundle of scribers, or of any other
 * thin rods, bound with cord.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { clayTablet, rodBundle } from 'roamwright/geometry/props/writing-parts.js';
 *
 * const into = new GeometryBuilder();
 * const { top } = clayTablet(into, { wide: 0.12, deep: 0.16 });
 * rodBundle(into, { at: top.at, count: 6 }); // the scribers lie on it
 * ```
 *
 * @level part
 * @need a clay tablet covered in signs, or a bundle of scribers, arrows or roots bound with cord
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { rod } from '../shapes/rod.js';
import { standAt, within } from './craft.js';
import { writeShared } from './shared-corners.js';
import { flatPiece } from './timber.js';
import { bentRod } from './turned.js';

const PRESSED = 0.5, // how bright the shadow in a sign is
  OVER = 0.0004; // metres a sign's shadow lies over the clay, so that it is not lost in it

// The outline of a slab of clay patted square: straight sides between corners that are round.
function pattedOutline(wide, deep, corner, steps) {
  const outline = [];
  for (const [sx, sz, from] of [
    [1, 1, 0],
    [1, -1, 1],
    [-1, -1, 2],
    [-1, 1, 3],
  ])
    for (let i = 0; i <= steps; i++) {
      const angle = (from + i / steps) * (Math.PI / 2);
      outline.push([sx * (wide / 2 - corner) + Math.sin(angle) * corner, sz * (deep / 2 - corner) + Math.cos(angle) * corner]);
    }
  return outline;
}

/** A tablet of clay, lying: rows of signs pressed into its upper face, and with `both` into the lower one too. Joint: `top`. */
export const clayTablet = definePart(
  'clayTablet',
  {
    wide: [0.15, 0.02, 3, 'm'],
    deep: [0.19, 0.02, 3, 'm'],
    thick: [0.026, 0.004, 0.4, 'm'],
    rows: [9, 0, 40], // of signs; 0 for one that is blank
    signs: [8, 1, 40], // in a row
    both: [true],
    clay: [0xb79973],
  },
  (into, own) => {
    const { wide, deep, thick, rows, signs, both, clay, seed, detail } = own,
      chance = mulberry32(seed),
      color = C(clay),
      margin = Math.min(wide, deep) * 0.09,
      line = (deep - 2 * margin) / Math.max(1, rows),
      each = (wide - 2 * margin) / signs;
    within(into, 'stone', own, builder => {
      const corner = Math.min(wide, deep) * 0.12,
        outline = pattedOutline(wide, deep, corner, detail ? 1 : 3);
      flatPiece(builder, outline, { low: 0, high: thick, ease: thick * 0.28, round: 1 }, color);
      if (!rows || detail) return;
      const corners = [],
        triangles = [];
      for (const up of both ? [1, -1] : [1])
        for (let i = 0; i < rows; i++)
          for (let k = 0; k < signs; k++) {
            if (chance() < 0.12) continue; // a space between two words
            const wedges = 1 + Math.floor(chance() * 2.6),
              left = -wide / 2 + margin + k * each,
              middle = -deep / 2 + margin + (i + 0.5) * line;
            for (let w = 0; w < wedges; w++) {
              // a wedge: the reed's corner went in at its head, and its edge drew out into the tail
              const x = left + ((w + 0.4) / wedges) * each * 0.86,
                lies = chance() < 0.4,
                long = (lies ? each : line) * (0.5 + 0.3 * chance()),
                head = Math.min(each, line) * (0.13 + 0.05 * chance()),
                slant = (chance() - 0.5) * 0.5,
                [c, s] = lies ? [Math.sin(slant), Math.cos(slant)] : [Math.cos(slant), Math.sin(slant)],
                put = (across, along) => {
                  corners.push([
                    x + across * c + along * s,
                    up > 0 ? thick + OVER : -OVER,
                    middle + along * c - across * s,
                    0,
                    up,
                    0,
                    PRESSED,
                  ]);
                },
                at = corners.length;
              put(-head, -long / 2);
              put(head, -long / 2);
              put(0, long / 2);
              const [first, second, third] = [0, 1, 2].map(n => corners[at + n]),
                turns = (second[0] - first[0]) * (third[2] - first[2]) - (second[2] - first[2]) * (third[0] - first[0]);
              if (turns * up < 0) triangles.push(at, at + 1, at + 2);
              else triangles.push(at, at + 2, at + 1);
            }
          }
      writeShared(builder, corners, triangles, color);
    });
    return { top: standAt(own, [0, thick, 0], wide, deep) };
  },
);

/** Thin rods lying along x in a bundle, bound with cord: scribers of bone, arrows, kindling, a bunch of roots. Joint: `top`. */
export const rodBundle = definePart(
  'rodBundle',
  {
    count: [6, 1, 60],
    long: [0.17, 0.02, 6, 'm'],
    thick: [0.009, 0.001, 0.3, 'm'], // each
    pointed: [true], // at the end towards +x
    uneven: [0.06, 0, 0.6, 'times'], // how much shorter than the longest one may be
    cords: [1, 0, 6], // how many times it is bound
    color: [0xe2d7bd],
    cord: [0x8a7650],
  },
  (into, own) => {
    const { count, long, thick, pointed, uneven, cords, color, cord, seed, detail } = own,
      chance = mulberry32(seed),
      tint = C(color),
      half = thick / 2,
      places = [];
    // the wider courses are below: they lie in each other's hollows
    let course = Math.ceil((Math.sqrt(8 * count + 1) - 1) / 2),
      high = 0;
    while (places.length < count) {
      const here = Math.min(Math.max(1, course), count - places.length);
      for (let i = 0; i < here; i++) places.push([half + high * thick * 0.87, (i - (here - 1) / 2) * thick]);
      course--;
      high++;
    }
    const broad = Math.max(...places.map(([, z]) => Math.abs(z))) + half,
      tall = Math.max(...places.map(([y]) => y)) + half;
    within(into, 'wood', own, builder => {
      const before = builder.M;
      for (const [y, z] of places) {
        const reach = long * (1 - uneven * chance()),
          tone = tint.map(value => value * (0.86 + 0.24 * chance())),
          lie = standAt({ at: before }, [-long / 2 + (long - reach) * chance(), y, z], undefined, undefined, { turn: Math.PI / 2 });
        rod(
          builder,
          { at: lie.at, detail },
          [
            [0, half * 0.8, half * 0.8, tone],
            [reach * 0.04, half, half, tone],
            [reach * 0.78, half * 0.94, half * 0.94, tone],
            [reach, pointed ? half * 0.12 : half * 0.8, pointed ? half * 0.12 : half * 0.8, tone],
          ],
          6,
        );
      }
      builder.M = before;
    });
    if (cords && detail < 2)
      within(into, 'cloth', own, builder => {
        for (let i = 0; i < cords; i++) {
          const x = cords === 1 ? -long * 0.12 : (i / (cords - 1) - 0.5) * long * 0.6,
            round = Array.from({ length: detail ? 6 : 12 }, (_, k, all = detail ? 6 : 12) => {
              const angle = (k / all) * Math.PI * 2;
              return [
                x + 0.02 * thick * Math.sin(angle * 2),
                tall / 2 + (tall / 2 + half * 0.2) * Math.cos(angle),
                broad * 1.04 * Math.sin(angle),
              ];
            });
          bentRod(
            builder,
            round,
            { thick: thick * 0.28, wide: thick * 0.9, across: [1, 0, 0], sides: 5, twist: 0.3, closed: true },
            C(cord),
          );
        }
      });
    return { top: standAt(own, [0, tall, 0], long, broad * 2) };
  },
);
