/**
 * What is laid through places: a strap, as of a harness over a chest, a sling, reins, a belt that lies where it was dropped, flat on what it goes round, broad
 * side outwards, worn paler at its edges, sound or torn at its ends; and a rod, as of a crook, a hook, a rail or a stay.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { rodThrough, strapThrough } from 'roamwright/geometry/props/strap-part.js';
 *
 * // over a shoulder and down to the hip, its broad side away from the middle of the chest
 * const through = [[-0.1, 0, 0.09], [0.05, 0.26, 0.11], [0.1, 0.4, 0], [0.05, 0.24, -0.1]];
 * strapThrough(new GeometryBuilder(), { through, about: [[-0.09, 0.2, 0], [0.09, 0.2, 0]], broad: 0.034 });
 * rodThrough(new GeometryBuilder(), { through: [[0, 0, 0], [0, 1.8, 0], [0.05, 1.94, 0], [0.22, 1.9, 0]], thick: 0.016 }); // a crook
 * ```
 *
 * @level part
 * @need a harness, a sling, reins or a belt laid where I say; an iron crook, a hook, a stay or a rail
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { cross, dot, minus, unit } from '../../math/numbers/vectors.js';
import { uniformSpline } from '../../math/plane/curve.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { writeShared } from './shared-corners.js';
import { bentRod } from './turned.js';

const back = v => v.map(value => -value);

// The way from the nearest place of a line between two ends to `point`.
function awayFrom(point, [from, to]) {
  const line = minus(to, from),
    share = Math.min(1, Math.max(0, dot(minus(point, from), line) / dot(line, line)));
  return minus(
    point,
    from.map((value, k) => value + line[k] * share),
  );
}

// A line through all the places, bent between them as leather bends.
function bentThrough(places, steps) {
  const last = places.length - 1,
    at = i => places[Math.min(last, Math.max(0, i))],
    line = [places[0]];
  for (let i = 0; i < last; i++)
    for (let step = 1; step <= steps; step++)
      line.push([0, 1, 2].map(k => uniformSpline(at(i - 1)[k], at(i)[k], at(i + 1)[k], at(i + 2)[k], step / steps)));
  return line;
}

/** The strap. Joints: `ends`, its first and its last place. */
export const strapThrough = definePart(
  'strapThrough',
  {
    through: [
      [
        [0, 0, 0],
        [0.3, 0, 0],
      ],
    ], // prettier-ignore the places it lies along, `[x, y, z]` metres
    out: [null], // `[x, y, z]`, the way its broad side looks; away from the upright through its joint, if not said
    about: [null], // or the middle of what it goes round, for one that goes over the top of it, from which its broad side looks away: the two ends of a line, as from one side of a chest to the other
    broad: [0.03, 0.002, 2, 'm'],
    thick: [0.004, 0.0005, 0.2, 'm'],
    torn: [0, 0, 1], // how far its ends are frayed
    leather: [0x3b2b24],
    wear: [0.4, 0, 1],
  },
  (into, own) => {
    const { through, out, about, broad, thick, torn, leather, wear, detail, seed } = own;
    if (through.length < 2) throw new Error('A strap lies along two places or more: `through: [[x, y, z], [x, y, z]]`');
    const chance = mulberry32(seed),
      line = bentThrough(through, [5, 3, 1][detail]),
      last = line.length - 1,
      corners = [],
      triangles = [];
    line.forEach((point, i) => {
      const way = unit(minus(line[Math.min(last, i + 1)], line[Math.max(0, i - 1)])),
        away = out ?? (about ? awayFrom(point, about) : [point[0], 0, point[2]]),
        flat = minus(
          away,
          way.map(value => value * dot(away, way)),
        ),
        face = unit(Math.hypot(...flat) > 1e-6 ? flat : cross(way, Math.abs(way[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])),
        aside = cross(face, way),
        end = i === 0 || i === last,
        half = (broad / 2) * (end ? 1 - 0.5 * torn : 0.97 + 0.06 * chance()),
        edge = 1 + 0.22 * wear,
        at = (side, up) =>
          point.map((value, k) => value + aside[k] * side * half * (end ? 1 - torn * 0.3 * chance() : 1) + face[k] * up * thick);
      // over it, down its one side, under it and up the other: each face with corners of its own
      for (const [side, up, n, tone] of [
        [-1, 1, face, edge], [0, 1, face, 1], [1, 1, face, edge],
        [1, 1, aside, edge], [1, 0, aside, 0.8],
        [1, 0, back(face), 0.7], [-1, 0, back(face), 0.7],
        [-1, 0, back(aside), 0.8], [-1, 1, back(aside), edge],
      ]) corners.push([...at(side, up), ...n, tone * (0.95 + 0.1 * chance())]); // prettier-ignore
      if (!i) return;
      for (const [a, b] of [[0, 1], [1, 2], [3, 4], [5, 6], [7, 8]]) {
        const p = (i - 1) * 9;
        triangles.push(p + a, p + b, p + b + 9, p + a, p + b + 9, p + a + 9);
      } // prettier-ignore
    });
    within(into, 'cloth', own, builder => writeShared(builder, corners, triangles, C(leather)));
    return { ends: [standAt(own, line[0], broad), standAt(own, line[last], broad)] };
  },
);

/** A rod bent through places, of iron or of wood. Joints: `ends`, its first and its last place. */
export const rodThrough = definePart(
  'rodThrough',
  {
    through: [
      [
        [0, 0, 0],
        [0, 1, 0],
      ],
    ], // prettier-ignore the places it runs through, `[x, y, z]` metres
    bent: [false], // it turns from one to the next in a curve; else straight from each to each
    thick: [0.016, 0.001, 1, 'm'],
    wide: [null, 0.001, 1, 'm'], // the other way; as thick as it is, if not said
    sides: [6, 3, 24],
    of: ['iron'],
    iron: [0x2c2a27],
  },
  (into, own) => {
    const { through, bent, thick, wide, sides, of, iron, detail } = own,
      line = bent ? bentThrough(through, [5, 3, 1][detail]) : through,
      way = minus(line.at(-1), line[0]),
      across = unit(cross(way, Math.abs(way[1]) > Math.abs(way[0]) + Math.abs(way[2]) ? [0, 0, 1] : [0, 1, 0]));
    within(into, of, own, builder =>
      bentRod(builder, line, { thick, wide: wide ?? thick, across, sides: detail > 1 ? 4 : sides }, C(iron)),
    );
    return { ends: [standAt(own, line[0], thick), standAt(own, line.at(-1), thick)] };
  },
);
