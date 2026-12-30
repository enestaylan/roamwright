/**
 * A deck of slatted tiles laid over a court, a terrace or a wet floor: square ones in basket weave, or all one way, in a frame of stone, with places left open
 * for a tree or a drain.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
 * import { deckTiles } from 'roamwright/geometry/props/deck-tiles.js';
 *
 * deckTiles(new GeometryBuilder(), { wide: 9, deep: 7, open: [[1.2, 0, 1.4, 1.4]] }); // round a tree
 * deckTiles(new GeometryBuilder(), { wide: 4, deep: 2, woven: false, slats: 3, wood: 0xa98a63, frame: 0 }); // boards before a door
 * deckTiles(new GeometryBuilder(), { wide: 6, deep: 2, side: 1, slats: 4, open: [[-2, 0, 0.4, 0.4], [2, 0, 0.4, 0.4]] }); // two drains
 *
 * buildThing(new GeometryBuilder(), 'courtTree', { high: 7 }); // a courtyard
 * buildThing(new GeometryBuilder(), 'courtTree', { high: 3, boughs: 9, limbs: { forks: 2, rise: 0.32 } }); // an orchard
 * buildThing(new GeometryBuilder(), 'courtTree', { high: 11, boughs: 34, bark: 0xc2bba8, limbs: { rise: 1.2 } }); // a birch avenue
 * ```
 *
 * @level part
 * @need a terrace of slatted tiles or a duckboard, with a square left open for a tree
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { UNDER, standAt, within } from './craft.js';
import { addSheet, writeShared } from './shared-corners.js';
import { metalBench } from './sheet-metal.js';

const ROUNDED = 0.12; // of a slat's breadth, each long edge

// What is left of a rectangle `[x0, z0, x1, z1]` round another.
function around([x0, z0, x1, z1], [a0, b0, a1, b1]) {
  if (a0 >= x1 || a1 <= x0 || b0 >= z1 || b1 <= z0) return [[x0, z0, x1, z1]];
  const [low, top] = [Math.max(z0, b0), Math.min(z1, b1)];
  return [
    [x0, z0, x1, low],
    [x0, top, x1, z1],
    [x0, low, Math.max(x0, a0), top],
    [Math.min(x1, a1), low, x1, top],
  ].filter(([p, q, r, s]) => r - p > 1e-4 && s - q > 1e-4);
}

/** Its foot on the ground, its middle at the joint. Joints: `top`, and `open`, the middle of each place left open with its breadth and depth. */
export const deckTiles = definePart(
  'deckTiles',
  {
    wide: [3, 0.1, 60, 'm'],
    deep: [3, 0.1, 60, 'm'],
    high: [0.025, 0.005, 1, 'm'],
    side: [0.45, 0.1, 6, 'm'], // of a tile; it is made to come out even
    slats: [6, 1, 40], // to a tile
    gap: [0.012, 0, 0.2, 'm'], // between two
    woven: [true], // every other tile turned
    frame: [0.18, 0, 1, 'm'], // the breadth of the stone round it and round what is left open; 0 for none
    open: [[]], // places left open within it, `[x, z, wide, deep]` from its middle, the frame round them not counted
    wood: [[0x4d382c, 0x5a4334, 0x44322a]], // a colour, or a list of them
    stone: [0xb9b1a2],
    under: [0x17130f], // what is seen between the slats
  },
  (into, own) => {
    const { wide, deep, high, side, slats, gap, woven, frame, open, wood, stone, under, detail, seed } = own,
      chance = mulberry32(seed),
      tones = [wood].flat(),
      [halfX, halfZ] = [wide / 2 - frame, deep / 2 - frame],
      [across, down] = [halfX, halfZ].map(half => Math.max(1, Math.round((half * 2) / side))),
      [stepX, stepZ] = [(halfX * 2) / across, (halfZ * 2) / down],
      few = detail === 2 ? 1 : slats,
      apart = detail === 2 ? 0 : gap,
      holes = open.map(([x, z, w, d]) => [x - w / 2, z - d / 2, x + w / 2, z + d / 2]),
      framed = holes.map(([x0, z0, x1, z1]) => [x0 - frame, z0 - frame, x1 + frame, z1 + frame]),
      leftOf = (field, cuts) => cuts.reduce((rest, cut) => rest.flatMap(each => around(each, cut)), [field]);
    if (halfX <= 0 || halfZ <= 0 || !Number.isInteger(slats) || gap >= Math.min(stepX, stepZ) / slats || !tones.length)
      throw new RangeError('A deck needs room for its frame, slats and gaps, and at least one wood colour');
    for (const [i, [x0, z0, x1, z1]] of framed.entries()) {
      if (!(x0 >= -halfX && x1 <= halfX && z0 >= -halfZ && z1 <= halfZ && open[i][2] > 0 && open[i][3] > 0))
        throw new RangeError('Each opening and its stone surround must fit within the deck');
      if (framed.slice(0, i).some(([a, b, c, d]) => a < x1 && c > x0 && b < z1 && d > z0))
        throw new RangeError('Deck openings and their stone surrounds may not overlap');
    }
    within(into, 'wood', own, builder => {
      const bySheet = tones.map(() => ({ corners: [], triangles: [] })),
        dark = { corners: [], triangles: [] };
      if (apart) for (const [x0, z0, x1, z1] of leftOf([-halfX, -halfZ, halfX, halfZ], framed))
        addSheet(dark.corners, dark.triangles, [[x0, high * 0.3, z1], [x1, high * 0.3, z1], [x1, high * 0.3, z0], [x0, high * 0.3, z0]], [0, 1, 0]); // prettier-ignore
      if (dark.triangles.length) writeShared(builder, dark.corners, dark.triangles, C(under));
      const slat = ([x0, z0, x1, z1], turned) => {
        const { corners, triangles } = bySheet[Math.floor(chance() * tones.length)],
          tone = 0.82 + 0.34 * chance(),
          // told along a slat and across it
          at = (u, v, y) => (turned ? [v, y, u] : [u, y, v]),
          [u0, u1, v0, v1] = turned ? [z0, z1, x0, x1] : [x0, x1, z0, z1],
          ease = detail ? 0 : Math.min((v1 - v0) * ROUNDED, high * 0.5),
          lay = (a, b, normal, light) => {
            const points = [at(u0, a[0], a[1]), at(u1, a[0], a[1]), at(u1, b[0], b[1]), at(u0, b[0], b[1])];
            addSheet(corners, triangles, turned ? points : points.toReversed(), at(0, ...normal), tone * light);
          };
        lay([v0 + ease, high], [v1 - ease, high], [0, 1], 1);
        if (!ease) return;
        lay([v0, high - ease], [v0 + ease, high], [-0.6, 0.8], 0.8);
        lay([v1 - ease, high], [v1, high - ease], [0.6, 0.8], 0.8);
      };
      for (let i = 0; i < across; i++)
        for (let j = 0; j < down; j++) {
          const turned = woven && (i + j) % 2 === 1,
            [x, z] = [i * stepX - halfX, j * stepZ - halfZ],
            broad = (turned ? stepX : stepZ) / few;
          for (let k = 0; k < few; k++) {
            const [from, to] = [k * broad + apart / 2, (k + 1) * broad - apart / 2],
              whole = turned
                ? [x + from, z + apart / 2, x + to, z + stepZ - apart / 2]
                : [x + apart / 2, z + from, x + stepX - apart / 2, z + to];
            if (!framed.length) slat(whole, turned);
            else for (const piece of leftOf(whole, framed)) slat(piece, turned);
          }
        }
      bySheet.forEach(({ corners, triangles }, i) => triangles.length && writeShared(builder, corners, triangles, C(tones[i])));
    });
    if (frame)
      within(into, 'stone', own, builder => {
        const { casing } = metalBench(builder, own, stone);
        for (const [[a0, b0, a1, b1], [x0, z0, x1, z1]] of [
          [
            [-wide / 2, -deep / 2, wide / 2, deep / 2],
            [-halfX, -halfZ, halfX, halfZ],
          ],
          ...framed.map((outer, i) => [outer, holes[i]]),
        ])
          for (const [p, q, r, s] of around([a0, b0, a1, b1], [x0, z0, x1, z1]))
            casing([p, 0, q], [r, high, s], { ease: 0, against: UNDER });
      });
    return {
      top: standAt(own, [0, high, 0], wide, deep),
      open: open.map(([x, z, w, d]) => standAt(own, [x, 0, z], w, d)),
    };
  },
);
