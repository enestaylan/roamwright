/**
 * Domes as parts of a great building: a plain half sphere for a turret, a gatepost or a lantern, and one of leaded panes between broad ribs, seen
 * from outside or, where it is over a hall, from within; and one whose crown has fallen in. (A dome laid in gores on its ring, whole or still building, is `domeRoof` of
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
import { mulberry32 } from '../../math/numbers/random.js';
import { dim } from '../../math/numbers/color.js';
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

/**
 * A dome fallen in: its shell goes up from its foot to a ragged edge, broken lower on one side than on the other, and inside it is dark over the heap of
 * its own stones.
 */
export const fallenDome = placedPart(
  'fallenDome',
  {
    wide: [null, 0.5, 400, 'm'], // null, as wide as what it stands on, or 8 m
    high: [null, 0.2, 400, 'm'], // the whole dome's, before it fell; null, half its width
    left: [0.5, 0.05, 0.95], // about how much of its height still stands
    ragged: [0.5, 0, 1], // how much lower the edge goes than that, and how much higher
    thick: [0.5, 0.05, 10, 'm'],
    sides: [22, 6, 200],
    roof: [null],
    inside: [null], // the color of its broken shell within; null, the roof's in the dark
    vary: [0.12, 0, 1],
    stuff: ['wall'],
  },
  (into, own) => {
    const wide = own.wide ?? own.fits?.wide ?? 8,
      { left, ragged, sides, vary, thick } = own,
      high = own.high ?? wide / 2,
      chance = mulberry32(own.seed),
      roof = own.roof === null ? (into.house.rc ?? paint(into, PLAIN_METAL)) : paint(into, own.roof),
      inside = own.inside === null ? dim(roof, 0.4) : paint(into, own.inside),
      deepest = chance() * Math.PI * 2, // where its edge is lowest
      edges = Array.from({ length: sides }, (_, i) => {
        const dip = 0.5 + 0.5 * Math.cos((i / sides) * Math.PI * 2 - deepest);
        return Math.min(0.98, Math.max(0.08, left * (1 + ragged * (0.6 - 1.1 * dip + (chance() - 0.5) * 0.7))));
      }),
      tones = Array.from({ length: sides }, () => 1 + vary * (chance() - 0.5)),
      // the shell, from its foot up to its edge and down again within: how high each ring stands, a share of the edge's, and whether it is within
      rings = [[0], [0.4], [0.75], [1], [1, 1], [0.5, 1], [0.12, 1], [0.2, 2]];
    inFrame(into, own, () =>
      sampleSurface(
        into[own.stuff],
        sides,
        rings.length - 1,
        (u, v) => {
          const [share, within = 0] = rings[Math.round(v * (rings.length - 1))],
            side = Math.round(u * sides) % sides,
            up = share * edges[side],
            out = within === 2 ? 0 : (wide / 2) * Math.sqrt(1 - up * up) - (within ? thick : 0),
            around = (side / sides) * Math.PI * 2;
          return [Math.sin(around) * out, up * high, Math.cos(around) * out];
        },
        (u, v) => dim(v * (rings.length - 1) > 3 ? inside : roof, tones[Math.floor(u * sides) % sides]),
      ),
    );
    return { top: uprightJoint(own, [0, left * high, 0]) };
  },
);
