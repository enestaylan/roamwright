/**
 * Domes as parts of a great building: a plain half sphere for a turret, a gatepost or a lantern, and one of leaded panes between broad ribs, seen
 * from outside or, where it is over a hall, from within. (A dome laid in gores on its ring, whole or still building, is `domeRoof` of
 * house-parts.js.) Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { capDome, paneDome } from 'roamwright/geometry/towns/dome-parts.js';
 * import { drumMass, pillar } from 'roamwright/geometry/towns/stonework-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 2 });
 * const { top } = drumMass(into, { wide: 12, high: 5 });
 * paneDome(into, { at: top.at, wide: 11.6, high: 5.4, panes: [0x884a44, 0x426666, 0xa07839] });
 * const posts = pillar(into, { aside: 9, pair: true, square: true, high: 2 });
 * for (const post of posts) capDome(into, { at: post.top.at, fits: post.top, over: 0.05 });
 * ```
 *
 * @level part
 * @need a dome on a tower, a gatepost or a rotunda; a dome of stained glass, from outside or within
 * @module
 */
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { paint } from '../builder/stuff.js';
import { uprightJoint } from './house-parts.js';

const PLAIN_METAL = 0x676e66;

/** A half sphere on a post, a turret or a drum, as wide as that and a little over. Its joint: `top`. */
export const capDome = placedPart(
  'capDome',
  {
    wide: [null, 0.02, 400, 'm'], // null, as wide as what it stands on, or 2 m
    over: [0.05, -20, 20, 'm'], // how far it stands out beyond that, where it takes its width from it
    high: [null, 0.02, 400, 'm'], // null, half its width
    fine: [false], // sixteen sides in place of ten
    roof: [null], // its color; null, the house's roof
    stuff: ['wall'],
  },
  (into, own) => {
    const wide = own.wide ?? (own.fits?.wide ? own.fits.wide + 2 * own.over : 2),
      high = own.high ?? wide / 2,
      color = own.roof === null ? (into.house.rc ?? paint(into, PLAIN_METAL)) : paint(into, own.roof),
      { dome, dome16 } = into.shapes;
    inFrame(into, own, () => into[own.stuff].add(own.fine ? dome16 : dome, color, TRS(0, 0, 0, wide, high * 2, wide)));
    return { top: uprightJoint(own, [0, high, 0]) };
  },
);

/**
 * A dome of leaded panes: upright ribs every so many columns, level rails at the courses told, and between them panes that take their colors by
 * turns, so that no pane has its own beside or over it. Below the first rail and above the last it is roofed. It may go into a single builder
 * as well as into a house's site. Its joint: `top`.
 */
export const paneDome = placedPart(
  'paneDome',
  {
    wide: [22, 0.5, 400, 'm'],
    high: [null, 0.2, 400, 'm'], // null, half its width
    columns: [64, 6, 720], // how many flat strips it is round, and how many courses it is high
    courses: [12, 3, 200],
    rib: [4, 2, 90], // every so many columns one is a rib
    rails: [[1, 4, 7]], // the courses that are lead
    panes: [[0x884a44, 0x426666, 0xa07839, 0x465d74]],
    lead: [PLAIN_METAL],
    roof: [0xad7861],
    inside: [false], // seen from within, not from without
    stuff: ['wall'],
  },
  (into, own) => {
    const { wide, columns, courses, rib, rails } = own,
      radius = wide / 2,
      high = own.high ?? radius,
      panes = own.panes.map(color => paint(into, color)),
      lead = paint(into, own.lead),
      roof = paint(into, own.roof),
      first = Math.min(...rails),
      last = Math.max(...rails);
    inFrame(into, own, () =>
      sampleSurface(
        into[own.stuff] ?? into,
        columns,
        courses,
        (u, v) => {
          const around = (1 - u) * 2 * Math.PI,
            up = (v * Math.PI) / 2,
            out = radius * Math.cos(up);
          return [Math.sin(around) * out, Math.sin(up) * high, Math.cos(around) * out];
        },
        (u, v) => {
          const column = Math.floor(u * columns),
            course = Math.floor(v * courses);
          if (column % rib === 0 || rails.includes(course)) return lead;
          if (course < first || course > last) return roof;
          return panes[(Math.floor(column / rib) + rails.filter(rail => rail < course).length - 1) % panes.length];
        },
        { flip: own.inside },
      ),
    );
    return { top: uprightJoint(own, [0, high, 0]) };
  },
);
