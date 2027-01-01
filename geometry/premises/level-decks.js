/**
 * Level slabs in the open beside a house: a porch, which is a roof on piers one walks under, and a deck, which is a way one walks over with a rail or a parapet round it. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { layDeck, layPorch } from 'roamwright/geometry/premises/level-decks.js';
 *
 * const faces = new CityFaces();
 * const porch = layPorch({ outline: [[0, 0], [0, 4], [8, 4], [8, 0]], under: 3.2, piers: { places: [[0.5, 3.5], [7.5, 3.5]] } }),
 *   deck = layDeck({ outline: [[0, 4], [0, 9], [8, 9], [8, 4]], y: 1.2, rail: {}, open: [[4, 9]] });
 * for (const made of [porch, deck]) made.build(faces);
 * ```
 *
 * @level part
 * @need a porch on piers over a door, or a terrace that stands free of the ground
 * @module
 */
import { SURFACE } from '../builder/city-surface.js';
import { stuffSeed } from '../builder/stuff-seeds.js';
import { C } from '../builder/primitives.js';
import { cleanOutline, convexParts } from '../../math/plane/polygon-cut.js';
import { insetPolygon } from '../../math/plane/polygon.js';
import { WORN, buildBlock, buildRail, joinRails, nearestSide } from './level-faces.js';
import { layFascia, layFlushLamps } from './porch-fittings.js';

const LOOK = Object.freeze({ surface: 'concrete', colour: 0xb0aa9d, wear: 0.35 }),
  RAIL = Object.freeze({ high: 1.05, colour: 0x55585c, hand: 0x7a5534 }),
  PARAPET = Object.freeze({ high: 0.95, thick: 0.18 }),
  ROUND = 20; // sides of a round pier

const use = (faces, { surface = LOOK.surface, colour = LOOK.colour, wear = LOOK.wear, slab, tile, seed = 17 }) =>
  faces.use(SURFACE[surface], C(colour), wear, stuffSeed({ surface, slab, tile }, seed));

function pierOutline([x, z], { size: [wide, deep] = [0.5, 0.5], round = false }) {
  const corners = round
    ? Array.from({ length: ROUND }, (_, i) => [
        (Math.sin((i / ROUND) * Math.PI * 2) * wide) / 2,
        (Math.cos((i / ROUND) * Math.PI * 2) * deep) / 2,
      ])
    : wornSquare(wide, deep);
  return cleanOutline(corners.map(([u, v]) => [x + u, z + v]));
}

/**
 * The outline of a pier square to its frame, its corners worn.
 * @param {number} wide @param {number} deep Metres.
 * @returns {number[][]} Eight corners round its middle.
 */
export function wornSquare(wide, deep) {
  const [w, d] = [wide / 2, deep / 2],
    cut = Math.min(WORN, w / 3, d / 3);
  return [[-w, -d + cut], [-w, d - cut], [-w + cut, d], [w - cut, d], [w, d - cut], [w, -d + cut], [w - cut, -d], [-w + cut, -d]]; // prettier-ignore
}

const LINING = 0.03; // metres the lining of a porch's underside is thick

// The sides of a piece of a round that are no part of its brims.
const cutsBetween = (outline, [x, z]) =>
  new Set(
    outline.flatMap((from, i) => {
      const [near, far] = [from, outline[(i + 1) % outline.length]].map(point => Math.hypot(point[0] - x, point[1] - z));
      return Math.abs(near - far) < 0.01 ? [] : [i];
    }),
  );

// The height of a top that climbs from one place to another, and goes on so beside them.
function climbing({ from: [ax, az], to: [bx, bz], high }, foot) {
  const [dx, dz] = [bx - ax, bz - az],
    long = dx * dx + dz * dz || 1;
  return (x, z) => foot + (high * ((x - ax) * dx + (z - az) * dz)) / long;
}

/**
 * A roof on piers, level unless it is told to climb.
 *
 * @param {object} porch
 * @param {number[][]} porch.outline `[[x, z], ...]`, metres.
 * @param {number} [porch.y=0] The level its piers stand on. @param {number} [porch.under=3] How high its underside is over that. @param {number} [porch.thick=0.4]
 * @param {{ places: number[][], size?: number[], round?: boolean, surface?: string, colour?: number, wear?: number }} [porch.piers] Where they stand and how broad, `[wide, deep]` in metres.
 * @param {{ from: number[], to: number[], high: number }} [porch.climb] Its top climbs `high` metres from the place `from` to the place `to`, over its `thick`; its underside stays level.
 * @param {{ surface: string, colour?: number, wear?: number }} [porch.ceiling] What its underside is lined with: boards under tiles.
 * @param {number[]} [porch.about] The middle of the round it is one piece of, `[x, z]`: its brims are lit as one bend.
 * @param {{ near: number[], lines?: string[], letter?: number, middle?: number, ink?: number, surface?: string, colour?: number, wear?: number, over?: number }} [porch.fascia] A board with
 *   raised letters along the side nearest to the point `near`, as `layFascia` has it; `over`, metres it goes on over and under that brim (0.02).
 * @param {{ places: number[][], size?: number, deep?: number, colour?: number }} [porch.lamps] Round lamps flush under it, as `layFlushLamps` has them.
 * @param {string} [porch.surface='concrete'] A name of `SURFACE`. @param {number} [porch.tile=0.1] Side of a tile, metres. @param {number} [porch.colour] sRGB. @param {number} [porch.wear=0.35]
 * @returns {{ solids: { points: number[][], y0: number, y1: number, floor?: boolean }[], build: (faces: import('../builder/city-surface.js').CityFaces) => void }}
 */
export function layPorch(porch) {
  const { y = 0, under = 3, thick = 0.4, piers = null, climb = null, ceiling = null, about = null, fascia = null, lamps = null } = porch,
    outline = cleanOutline(porch.outline),
    low = y + under,
    top = climb ? climbing(climb, low + thick) : low + thick,
    // of a piece of a round only its brims are edges: at its cuts it goes on
    edge = { worn: WORN, about, cuts: about ? cutsBetween(outline, about) : new Set() },
    stands = piers ? piers.places.map(place => pierOutline(place, piers)) : [];
  return {
    solids: [
      ...convexParts(outline).map(points => ({ points, y0: low, y1: low + thick, floor: true })),
      ...stands.map(points => ({ points, y0: y, y1: low })),
    ],
    build(faces) {
      use(faces, porch);
      if (!ceiling) buildBlock(faces, outline, [low, top], edge);
      else {
        buildBlock(faces, outline, [low + LINING, top], edge);
        use(faces, { ...ceiling });
        buildBlock(faces, outline, [low, low + LINING]);
      }
      if (piers) use(faces, { surface: porch.surface, colour: porch.colour, wear: porch.wear, tile: porch.tile, ...piers });
      for (const points of stands) buildBlock(faces, points, [y, low]);
      if (fascia) {
        const { near, over = 0.02, ...board } = fascia,
          { side } = nearestSide(outline, near);
        layFascia(faces, {
          ...board,
          from: outline[side],
          to: outline[(side + 1) % outline.length],
          low: low - over,
          high: low + thick + over,
        });
      }
      if (lamps) layFlushLamps(faces, { ...lamps, y: low });
    },
  };
}

// The outline as far in as its curb or its rail is thick, but not at the sides where it goes on. A piece too narrow for that has a thinner one.
function brimOf(outline, free, thick) {
  for (let wide = thick; wide > thick / 50; wide /= 2) {
    const inner = insetPolygon(outline, outline.map((_, i) => (free.has(i) ? 0 : wide))); // prettier-ignore
    if (inner) return inner;
  }
  return outline;
}

/**
 * A level way free of the ground.
 *
 * @param {object} deck
 * @param {number[][]} deck.outline `[[x, z], ...]`, metres.
 * @param {number} [deck.y=0] The height one walks at. @param {number} [deck.thick=0.3]
 * @param {{ high?: number, colour?: number, hand?: number, upright?: boolean, glass?: boolean }} [deck.rail] A rail of steel along its edges; `hand` is the colour of its top, `upright` stands its bars on end.
 *   Use `glass: true` for panes between its posts in place of bars.
 * @param {{ high?: number, thick?: number, surface?: string, colour?: number, wear?: number }} [deck.parapet] A low wall there, with the rail on it if there is one too.
 * @param {boolean} [deck.foundation=false] A solid terrace set into the bank. Pass the holes of `groundAround` to `layGround`.
 * @param {number[][]} [deck.open=[]] Points: the edge nearest to each has neither.
 * @param {number[]} [deck.about] The middle of the round it is one piece of, `[x, z]`.
 * @param {string} [deck.surface='concrete'] A name of `SURFACE`. @param {number} [deck.tile=0.1] Side of a tile, metres. @param {number} [deck.colour] sRGB. @param {number} [deck.wear=0.35]
 * @returns {ReturnType<typeof layPorch>}
 */
export function layDeck(deck) {
  const { y = 0, thick = 0.3, rail = null, parapet = null, open = [], about = null } = deck,
    outline = cleanOutline(deck.outline),
    wall = parapet && { ...PARAPET, ...parapet },
    free = new Set(open.map(point => nearestSide(outline, point).side)),
    inner = brimOf(outline, free, wall?.thick ?? 0.1),
    edges = outline.flatMap((from, i) => {
      const next = (i + 1) % outline.length;
      return free.has(i) || !(rail || wall)
        ? []
        : [{ from, to: outline[next], strip: cleanOutline([from, outline[next], inner[next], inner[i]]) }];
    }),
    lift = wall ? wall.high : 0,
    hand = { ...RAIL, ...rail },
    tall = lift + (rail ? (wall ? 0.25 : hand.high) : 0);
  return {
    solids: [
      ...convexParts(outline).map(points => ({ points, y0: y - thick, y1: y, floor: true })),
      ...edges.map(({ strip }) => ({ points: strip, y0: y, y1: y + tall })),
    ],
    build(faces, panes) {
      use(faces, deck);
      buildBlock(faces, outline, [y - thick, y], { worn: WORN, cuts: free, about });
      if (wall) use(faces, { surface: deck.surface, colour: deck.colour, wear: deck.wear, tile: deck.tile, ...parapet });
      if (wall) for (const { strip } of edges) buildBlock(faces, strip, [y, y + lift], { about });
      if (rail)
        for (const each of joinRails(edges.map(({ from, to }) => ({ from, to, y: y + lift }))))
          buildRail(faces, each, { ...hand, high: tall - lift }, { panes });
    },
  };
}
