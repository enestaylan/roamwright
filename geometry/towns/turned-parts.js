/**
 * What is round and of no one breadth, and rock that stands up in splinters: the shaft of a lighthouse with its foot, waist and gallery, a well head,
 * a chimney, a stack of basalt, the jagged ribs of a tower that was never dressed. Built into a house's site (`houseKit.site`). Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { shards, turnedMass } from 'roamwright/geometry/towns/turned-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const site = houses.site(houses.kitNew(), { seed: 5 });
 * const { top } = turnedMass(site, { shape: [[9, 0], [8, 1], [5.4, 18], [7.4, 19], [7.4, 19.6]], sides: 20 });
 * shards(site, { count: 40, wide: 26, inner: 9, high: 6, falls: 0.7 });
 * ```
 *
 * @level part
 * @need a lighthouse, a round tower that swells and narrows, or splintered rock about its foot
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { inFrame } from '../builder/assemble.js';
import { revolveProfile } from '../shapes/lathed-vessel.js';
import { placedPart } from '../builder/placed-part.js';
import { paint } from '../builder/stuff.js';
import { uprightJoint } from './house-parts.js';
import { shaded, wallOf } from './stonework-parts.js';

// One splinter from its foot to where it broke: flat faces, no two as broad, and a torn end that slopes.
function splinter(builder, foot, end, { thick, tip, sides, chance }, color) {
  const round = Array.from({ length: sides }, (_, i) => ((i + (chance() - 0.5) * 0.6) / sides) * TAU),
    broad = round.map(() => (thick / 2) * (0.75 + 0.5 * chance())),
    slope = (chance() - 0.5) * 0.9,
    corner = ([x, y, z], i, share, torn) => {
      const [a, r] = [round[i], broad[i] * share];
      return [x + Math.sin(a) * r, y + torn * (Math.sin(a) * slope + (chance() - 0.5) * 0.4) * thick, z + Math.cos(a) * r];
    },
    low = round.map((_, i) => corner(foot, i, 1, 0)),
    high = round.map((_, i) => corner(end, i, tip, 1));
  const face = (a, b, c, tone) => {
    const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]],
      [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx],
      long = Math.hypot(nx, ny, nz) || 1;
    for (const [x, y, z] of [a, b, c])
      builder.raw(x, y, z, nx / long, ny / long, nz / long, color[0] * tone, color[1] * tone, color[2] * tone);
  };
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides,
      tone = 0.86 + 0.28 * chance();
    face(low[i], low[j], high[j], tone);
    face(low[i], high[j], high[i], tone);
    if (i > 1) face(high[0], high[i - 1], high[i], 1.12); // freshly broken, a little paler
  }
}

/** A round mass turned to an outline, closed at its top. Its joints: `top`, `foot` and `front`. */
export const turnedMass = placedPart(
  'turnedMass',
  {
    shape: [
      [
        [8, 0],
        [7, 6],
      ],
    ], // `[across, up]` in metres, from its foot to its head; one that begins at 0 across has an underside
    sides: [20, 5, 240],
    faceted: [false], // each side flat, as cut stone or a joint of basalt is
    wall: [null], // a colour, or a list of them: one to each stretch of the outline, the last for all that are left
    vary: [0, 0, 1],
    stuff: ['wall'],
    solid: [false],
  },
  (into, own) => {
    const { shape, sides, vary, stuff } = own,
      chance = mulberry32(own.seed),
      tones = [own.wall].flat().map(tone => wallOf(into, tone)),
      closed = shape.at(-1)[0] > 0 ? [...shape, [0, shape.at(-1)[1]]] : shape,
      spans = closed.length - 1,
      [foot, head] = [shape[0], shape.findLast(([across]) => across > 0)],
      widest = Math.max(...shape.map(([across]) => across));
    inFrame(into, own, () =>
      revolveProfile(
        into[stuff],
        closed.map(([across, up]) => [across / 2, up]),
        {
          segments: sides,
          staves: own.faceted,
          color: along => shaded(tones[Math.min(tones.length - 1, Math.floor(along * spans))], vary, chance),
        },
      ),
    );
    return {
      top: uprightJoint(own, [0, shape.at(-1)[1], 0], { wide: head[0], deep: head[0], round: true }),
      foot: uprightJoint(own, [0, foot[1], 0], { wide: foot[0], deep: foot[0], round: true }),
      front: uprightJoint(own, [0, 0, foot[0] / 2], { wide: foot[0] / 2, deep: head[1] }),
      solids: own.solid ? [uprightJoint(own, [0, 0, 0], { wide: widest, deep: widest, round: true })] : [],
    };
  },
);

/** Splinters of rock that stand in a ring or a heap, each broken off at a height of its own. */
export const shards = placedPart(
  'shards',
  {
    count: [40, 1, 2000],
    wide: [12, 0.1, 400, 'm'], // how far across they stand
    inner: [0, 0, 400, 'm'], // and how far across it is clear of them; as `wide`, and they stand in one ring
    high: [5, 0.1, 100, 'm'], // the innermost
    falls: [0.5, 0, 1], // how much lower the outermost are, a share of that
    uneven: [0.4, 0, 1], // how far one may be higher or lower than its neighbour
    thick: [2, 0.05, 40, 'm'],
    end: [0.72, 0, 1], // how thick they are where they broke
    leans: [0.25, -1.4, 1.4, 'rad'], // outwards
    sunk: [1, 0, 60, 'm'],
    sides: [6, 3, 12],
    stone: [0x47474a],
    vary: [0.34, 0, 1],
    stuff: ['stone'],
  },
  (into, own) => {
    const { count, wide, inner, high, falls, uneven, thick, end, leans, sunk, sides, vary, stuff } = own,
      chance = mulberry32(own.seed),
      tone = paint(into, own.stone);
    inFrame(into, own, () => {
      for (let i = 0; i < count; i++) {
        const share = inner >= wide ? 0 : Math.sqrt((i + chance()) / count),
          angle = inner >= wide ? ((i + (chance() - 0.5) * 0.7) / count) * TAU : i * 2.39996,
          out = lerp(Math.min(inner, wide), wide, share) / 2,
          tall = high * (1 - falls * share) * (1 + (chance() - 0.5) * 2 * uneven),
          lean = leans * (0.4 + 1.2 * chance()),
          aside = (chance() - 0.5) * 0.3,
          at = up => {
            const reach = out + Math.sin(lean) * up,
              turn = angle + (aside * up) / Math.max(out, thick);
            return [Math.sin(turn) * reach, up, Math.cos(turn) * reach];
          };
        splinter(
          into[stuff],
          at(-sunk),
          at(tall),
          { thick: thick * (0.6 + 0.8 * chance()), tip: end, sides, chance },
          shaded(tone, vary, chance),
        );
      }
    });
    return { top: uprightJoint(own, [0, high, 0], { wide: inner || wide, deep: inner || wide, round: true }) };
  },
);
