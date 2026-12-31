/**
 * What the Odeon's files build with: blocks, walls and columns of the engine's, laid into one set of faces, and beside each what bars the way there.
 * @module
 */
import { CityFaces, OPEN_SKY, SURFACE, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
import { C } from 'roamwright/geometry/builder/primitives.js';
import { blockFlight } from 'roamwright/geometry/premises/block-flight.js';
import { layHandRail } from 'roamwright/geometry/premises/hand-rail.js';
import { WORN, buildBlock } from 'roamwright/geometry/premises/level-faces.js';
import { thickWall } from 'roamwright/geometry/premises/thick-wall.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
import { polygonArea } from 'roamwright/math/plane/polygon.js';
import { COLUMN, METAL, PLASTER, STONE } from './figures.js';

const OVERHEAD = 1.5, // metres over the round's floor, from which on an underside is seen from below
  STONES = new Set(['travertine', 'flags']),
  FLUTES = 24,
  DRUM = 1.2, // metres of a column's drums, a dark joint between two
  RING = 0.035;

/** An outline counter-clockwise from above, whichever way it was told. @param {number[][]} points `[x, z]`. @returns {number[][]} */
export const turned = points => (polygonArea(points) < 0 ? [...points].reverse() : points);
/** An oblong between two corners. @param {number} x0 @param {number} z0 One. @param {number} x1 @param {number} z1 The other. @returns {number[][]} */
export const rect = (x0, z0, x1, z1) => turned([[x0, z0], [x0, z1], [x1, z1], [x1, z0]]); // prettier-ignore

const NOTHING = new Proxy({}, { get: () => () => {} }); // faces that take all and keep none

/** @param {{ isBare?: boolean }} [o] `isBare`: only what bears and bars one is told, in a few milliseconds, and nothing drawn. @returns {object} Faces and panes to build into, and `solids` that fill as one builds. */
export function createMason({ isBare = false } = {}) {
  const [faces, panes, slender] = Array.from({ length: 3 }, () => (isBare ? NOTHING : new CityFaces())),
    lay = isBare ? () => {} : buildBlock,
    solids = [];
  function use({ surface, colour, wear = 0.4, seed = 5 } = STONE, into = faces) {
    into.place(wallFrame([0, 0], [1, 0], 0).frame, OPEN_SKY);
    into.use(SURFACE[surface], C(colour), wear, seed);
  }
  // a block over any outline, `[x, z]`
  function block(points, up, { stuff = STONE, worn = WORN, isFree = false, ...more } = {}) {
    use(stuff);
    const outline = turned(points);
    const isSeen = up[0] > OVERHEAD && STONES.has(stuff.surface);
    lay(faces, outline, up, { worn, under: isSeen ? () => use(PLASTER) : null, ...more });
    if (!isFree) solids.push({ points: outline, y0: up[0], y1: typeof up[1] === 'function' ? Math.max(...outline.map(([x, z]) => up[1](x, z))) : up[1], floor: true }); // prettier-ignore
  }
  return {
    ...{ faces, panes, slender, solids, use, block },
    box: (x0, x1, z0, z1, y0, y1, more) => block(rect(x0, Math.min(z0, z1), x1, Math.max(z0, z1)), [y0, y1], more),
    wall(o, stuff = STONE) {
      use(stuff);
      solids.push(...thickWall(faces, o));
    },
    // a straight flight up, and what tells where its rail goes
    flight(o, more) {
      const stair = blockFlight(o);
      for (const { points, up } of stair.blocks) block(points, up, { worn: 0.015, ...more });
      return stair;
    },
    // a hand rail beside a wall or on posts, as the engine's takes it
    rail(o) {
      solids.push(...layHandRail(isBare ? new CityFaces() : faces, { colour: METAL.rails, ...o }).solids);
    },
    // a thing of the engine's that stands about, which looks to `yaw` (0: south); `room`, how broad and deep it bars the way, and `high`
    stand({ x, y, z, yaw = 0, room = null, high = 1, ...thing }) {
      const [ax, az] = [Math.cos(yaw), -Math.sin(yaw)];
      if (!isBare) buildFitting(faces, { x, y, z, ax, az, pick: (Math.abs(x * 0.37 + z * 0.61) % 1), view: OPEN_SKY, ...thing }); // prettier-ignore
      if (!room) return;
      const [wide, deep] = room.map(value => value / 2),
        at = (u, out) => [x + ax * u - az * out, z + az * u + ax * out];
      solids.push({ points: turned([at(-wide, -deep), at(wide, -deep), at(wide, deep), at(-wide, deep)]), y0: y, y1: y + high });
    },
    // a fluted column in drums, with the ring of its joints
    column(x, z, radius, [low, high], stuff = COLUMN) {
      const count = Math.max(1, Math.round((high - low) / DRUM)),
        // `each` points to a flute: two with its hollow, one for a plain round
        around = (shrink, each = 2) =>
          Array.from({ length: FLUTES * each }, (_, i) => {
            const angle = (i / FLUTES / each) * Math.PI * 2,
              r = (i % each ? radius * 0.92 : radius) * shrink;
            return [x + Math.sin(angle) * r, z + Math.cos(angle) * r];
          });
      for (let i = 0; i < count; i++) {
        const [y0, y1] = [i, i + 1].map(k => low + ((high - low) * k) / count);
        use({ ...stuff, seed: 5 + i });
        lay(faces, turned(around(1 - 0.012 * i)), [y0, y1 - RING], { worn: 0.012 });
        use({ surface: 'stone', colour: 0x5d5447, wear: 0.8 });
        lay(faces, turned(around(0.95 - 0.012 * i, 1)), [y1 - RING, y1], { worn: 0 });
      }
      solids.push({ points: turned(around(1, 1).filter((_, i) => i % 3 === 0)), y0: low, y1: high });
    },
    // a sheet one walks on, with what bears it; `along` as the setts' panels are counted
    floor(points, y, stuff = STONE, along = null) {
      use(stuff);
      const outline = turned(points),
        [a, b, c, d] = outline,
        corners = [a, b, d, c];
      faces.ground(corners.map(([x, z]) => [x, y, z]), along ? corners.map(along) : corners); // prettier-ignore
      solids.push({ points: outline, y0: y - 1, y1: y, floor: true });
    },
  };
}
