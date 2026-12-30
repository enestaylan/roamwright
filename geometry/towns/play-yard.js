/**
 * A children's park: floors of slabs and of sand, each level at its own height, a path in from the street, low walls of painted plaster, a mesh fence with its gate, and in it whatever a row names:
 * frames to climb on, toy houses, benches, a bin, a board. {@link playYardLand} says what it asks of the land, {@link buildPlayYard} builds what stands there. Worker-safe.
 *
 * ```js
 * const yard = {
 *     y: 2,
 *     floors: [{ points: [[0, 0], [12, 0], [12, 9], [0, 9]], surface: 'unpaved', colour: 0xc3b394 }],
 *     fence: { line: [[-1, -1], [13, -1], [13, 10], [-1, 10]], gates: [{ at: 4, width: 1.5, open: 1.4 }] },
 *     frames: [{ at: [4, 4] }],
 *     houses: [{ at: [10, 6], turn: 0.5 }],
 *     things: [{ kind: 'bench', at: [6, 8], turn: 0 }],
 *   },
 *   { grades, areas } = playYardLand(yard), // for `createLaidLand`
 *   { panels, solids } = buildPlayYard(new CityFaces(), yard, { groundAt: () => 2 });
 * ```
 *
 * @level place
 * @need a playground or a children's park in a quarter, a park or a school's yard
 * @module
 */
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { buildMeshFence } from './mesh-fence.js';
import { buildPlayFrame, buildToyHouse } from './play-frame.js';
import { standFitting } from './feet-on-ground.js';

const THICK = 0.11, // half of a wall
  STEP = 1.1, // metres after which a wall that falls has a step
  SUNK = 0.4;

/**
 * @typedef {object} PlayYard
 * @property {number} y How high its first floor lies, metres.
 * @property {{ points: number[][], fall?: number, blend?: number, surface: string, colour: number, wear?: number, seed?: number }[]} floors Outlines `[x, z]` with their stuff, as an area of
 *   `layGround` has it; `fall`, metres under `y`; `blend`, how far round it the land goes over to it.
 * @property {{ line: number[][], width: number, surface: string, colour: number }[]} [paths] Ways to its gate, as areas.
 * @property {object} [fence] As `buildMeshFence` takes it. @property {{ line: number[][], colour: number, high: number[] }[]} [walls] Each from one point to another, `high` over the ground at both ends.
 * @property {object[]} [frames] As `buildPlayFrame` takes them. @property {object[]} [houses] As `buildToyHouse` does.
 * @property {({ kind: string, at: number[], turn?: number } & object)[]} [things] Fittings by their kind, with what `standFitting` takes for it.
 */

/**
 * @param {PlayYard} yard
 * @returns {{ grades: object[], areas: object[] }} What it asks of the land and lays on it.
 */
export const playYardLand = ({ y, floors, paths = [] }) => ({
  grades: floors.map(({ points, fall = 0, blend = 1.2 }) => ({ points, y: y - fall, blend })),
  areas: [...floors.map(({ fall: _, blend: __, ...area }) => area), ...paths],
});

function buildWall(faces, { line: [from, to], colour, high }, groundAt) {
  const far = Math.hypot(to[0] - from[0], to[1] - from[1]),
    [ax, az] = [(to[0] - from[0]) / far, (to[1] - from[1]) / far],
    foot = Math.min(groundAt(...from), groundAt(...to)),
    [begins, ends] = [groundAt(...from) + high[0] - foot, groundAt(...to) + high[1] - foot],
    count = Math.max(1, Math.round(far / STEP)),
    [sx, sz] = [-az * THICK, ax * THICK];
  faces.use(SURFACE.render, C(colour), 0.5);
  faces.place({ x: from[0], y: foot, z: from[1], ax, az, nx: -az, nz: ax });
  for (let i = 0; i < count; i++)
    faces.slab(
      [(far * i) / count, (far * (i + 1)) / count],
      [-SUNK, begins + ((ends - begins) * (i + 0.5)) / count],
      [-THICK, THICK],
      SIDE.all - SIDE.bottom,
    );
  return {
    points: [[from[0] - sx, from[1] - sz], [to[0] - sx, to[1] - sz], [to[0] + sx, to[1] + sz], [from[0] + sx, from[1] + sz]], // prettier-ignore
    y0: foot - SUNK,
    y1: foot + Math.max(begins, ends),
  };
}

/**
 * Builds it.
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame is changed. @param {PlayYard} yard
 * @param {{ groundAt: (x: number, z: number) => number }} o The ground as it was laid, metres.
 * @returns {{ panels: import('./mesh-fence.js').MeshPanel[], solids: object[] }} The mesh of its fence and its frames for `createWireMesh`, and what bars the way, for `addHouses`.
 */
export function buildPlayYard(faces, { fence, walls = [], frames = [], houses = [], things = [] }, { groundAt }) {
  const fenced = fence
      ? buildMeshFence(faces, { high: 1.05, post: 2.2, ...fence, closed: true, heightAt: groundAt })
      : { panels: [], solids: [] },
    climbed = frames.map(form => buildPlayFrame(faces, { y: groundAt(...form.at), ...form })),
    lived = houses.map(form => buildToyHouse(faces, { y: groundAt(...form.at), ...form }));
  things.forEach(({ at: [x, z], turn = 0, ...thing }, i) =>
    standFitting(faces, { pick: ((i + 1) * 0.618) % 1, ...thing, x, z, ax: Math.cos(turn), az: Math.sin(turn) }, { heightAt: groundAt }),
  );
  return {
    panels: [fenced, ...climbed].flatMap(({ panels }) => panels),
    solids: [...[fenced, ...climbed, ...lived].flatMap(({ solids }) => solids), ...walls.map(wall => buildWall(faces, wall, groundAt))],
  };
}
