/**
 * A court in the open, as a school, a park or a quarter has it: one or more side by side, each a floor of its own colour in a surround of another, with its game's lines, a net where the game has
 * one, a mesh fence with its gate about them all, floodlight masts at the corners and benches along the side. {@link playCourt} says what lies on the land, {@link buildPlayCourt} what
 * stands on it. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildPlayCourt, NET_WEAVE, playCourt } from 'roamwright/geometry/towns/play-court.js';
 * import { createWireMesh } from 'roamwright/rendering/towns/wire-mesh.js';
 *
 * const faces = new CityFaces(),
 *   court = playCourt({ game: 'tennis', at: [144, -642], turn: 1.51, count: 2 });
 * // the land: grades: [court.grade], areas: [...court.areas]
 * const { panels, nets, solids } = buildPlayCourt(faces, court, { y: land.groundAt(...court.at) });
 * scene.add(createWireMesh(panels), createWireMesh(nets, NET_WEAVE));
 * ```
 *
 * @level place
 * @need a tennis court, a basketball court or a pitch out of doors, with its fence, net and floodlights
 * @module
 */
import { checkOptions } from '../../runtime/kinds/check-options.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { courtPlan } from '../props/court-lines.js';
import { buildMeshFence } from './mesh-fence.js';
import { buildFitting } from './street-fittings.js';

/** What a court is without being told otherwise; metres and sRGB. */
export const PLAY_COURT = Object.freeze({
  game: 'tennis', // one of `COURTS` (geometry/props/court-lines.js), or one told in the same words
  at: Object.freeze([0, 0]), // the middle of them all
  turn: 0, // radians from x towards z that its long way runs
  count: 1, // courts side by side
  between: 4.6, // from the side line of one to the next's
  ends: 5.6, // from a short edge to the fence
  sides: 3.2, // from a long edge to it
  floor: 0xa05a48,
  surround: 0x7d8f72,
  line: 0xe9e5da,
  wear: 0.6,
  net: Object.freeze({ high: 1.07, sag: 0.155, out: 0.91 }), // its posts stand so far out of the side lines; null for a game without
  postColour: 0x3b4a42, // of the net's posts
  bandColour: 0xe6e2d6, // of the strap that holds it down
  fence: Object.freeze({ high: 3.5, gates: Object.freeze([Object.freeze({ at: 2, open: 0 })]) }), // as `buildMeshFence` takes it, but for its line, which begins at the corner before and goes along x; null for none
  masts: 4, // floodlight masts: 0, 2 at the middles of the long sides, 4 at the corners, or 6 at both
  mast: 11, // how high
  benches: 2,
});

/** How a court's net is woven, for `createWireMesh`. */
export const NET_WEAVE = Object.freeze({
  weave: 'square',
  cell: Object.freeze([0.045, 0.045]),
  wire: 0.004,
  colour: 0x1d211f,
  metalness: 0,
  roughness: 0.9,
});

const LEVEL = 2.2; // metres past the fence that are level too: more than a square of the land, or its last posts would stand on a slope
const box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; // prettier-ignore

/**
 * @param {Partial<typeof PLAY_COURT>} [options]
 * @returns {{ at: number[], points: number[][], grade: object, areas: object[], own: object }} `points` its outline at the fence, `grade` the level it needs and `areas` its floors and lines, as
 *   `createLaidLand` takes them; `own`, what {@link buildPlayCourt} reads.
 */
export function playCourt(options = {}) {
  checkOptions('playCourt', options, Object.keys(PLAY_COURT));
  const own = { ...PLAY_COURT, ...options },
    { game, at, turn, count, between, ends, sides, floor, surround, line, wear } = own;
  if (![0, 2, 4, 6].includes(own.masts)) throw new RangeError(`playCourt: masts is 0, 2, 4 or 6 (it is ${own.masts})`);
  if (!(Number.isInteger(count) && count > 0)) throw new RangeError(`playCourt: count is a whole number over 0 (it is ${count})`);
  const plan = courtPlan(game),
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    put = ([x, z]) => [at[0] + x * cos - z * sin, at[1] + z * cos + x * sin],
    wide = count * plan.wide + (count - 1) * between,
    middles = Array.from({ length: count }, (_, i) => -wide / 2 + plan.wide / 2 + i * (plan.wide + between)),
    [halfLong, halfWide] = [plan.long / 2 + ends, wide / 2 + sides],
    points = box(-halfLong, -halfWide, halfLong, halfWide).map(put),
    paint = { surface: 'paint', wear, edge: false },
    lineOf = (from, to, z) => ({ surface: 'marking', colour: line, wear: wear * 0.6, width: plan.line, line: [put([from[0], from[1] + z]), put([to[0], to[1] + z])] }); // prettier-ignore
  return {
    ...{ at, points },
    grade: { points: box(-halfLong - LEVEL, -halfWide - LEVEL, halfLong + LEVEL, halfWide + LEVEL).map(put), blend: 4, firm: true },
    areas: [
      { ...paint, points, colour: surround, seed: 3 },
      ...middles.map((z, i) => ({
        ...paint,
        points: box(-plan.long / 2, z - plan.wide / 2, plan.long / 2, z + plan.wide / 2).map(put),
        colour: floor,
        seed: 5 + i,
      })),
      ...middles.flatMap(z =>
        plan.paths.flatMap(({ points: path, closed }) =>
          (closed ? [...path, path[0]] : path).slice(1).map((to, i) => lineOf(path[i], to, z)),
        ),
      ),
    ],
    own: { ...own, plan, middles, halfLong, halfWide, put },
  };
}

/**
 * Builds what stands on it.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame is changed.
 * @param {ReturnType<typeof playCourt>} court
 * @param {{ y?: number }} [where] How high the land lies there, metres.
 * @returns {{ panels: object[], nets: object[], solids: object[], glows: object[] }} `panels` of the fence and `nets`, as `createWireMesh` takes them; `solids`, as `addHouses` does; `glows`
 *   of its masts, as `lightStreets` takes them in `more`.
 */
export function buildPlayCourt(faces, { own }, { y = 0 } = {}) {
  const { plan, middles, halfLong, halfWide, put, turn, net, fence, masts, mast, benches, postColour, bandColour } = own,
    fenced = fence ? buildMeshFence(faces, { ...fence, line: box(-halfLong, -halfWide, halfLong, halfWide).map(put), closed: true, heightAt: () => y }) : { panels: [], solids: [] }, // prettier-ignore
    solids = [...fenced.solids],
    frame = (x, z, way = turn) => {
      const [px, pz] = put([x, z]);
      return { x: px, y, z: pz, ax: Math.cos(way), az: Math.sin(way) };
    },
    post = (x, z, half, high) => {
      const [px, pz] = put([x, z]);
      solids.push({ points: box(px - half, pz - half, px + half, pz + half), y0: y - 0.5, y1: y + high });
    };
  const nets = net ? middles.flatMap(z => netAcross(z)) : [];
  // a net between its posts, lower in the middle where a strap holds it down, its upper edge bound in white
  function netAcross(middle) {
    const reach = plan.wide / 2 + net.out,
      pieces = 12,
      topAt = share => net.high - net.sag * (1 - Math.abs(2 * share - 1) ** 1.4),
      { x, z, ax, az } = frame(0, middle - reach, turn + Math.PI / 2);
    faces.place({ x, y, z, ax, az, nx: -az, nz: ax });
    faces.use(SURFACE.metal, C(postColour), 0.5);
    for (const u of [0, reach * 2]) faces.drum([u, 0, 0], net.high + 0.03, [0.045, 0.045], 10);
    post(0, middle - reach, 0.06, net.high);
    post(0, middle + reach, 0.06, net.high);
    faces.use(SURFACE.cloth, C(bandColour), 0.5);
    faces.slab([reach - 0.025, reach + 0.025], [0, topAt(0.5)], [-0.012, 0.012], SIDE.all);
    return Array.from({ length: pieces }, (_, i) => {
      const [from, to] = [i, i + 1].map(n => n / pieces),
        ends = [from, to].map(share => share * reach * 2),
        tops = [topAt(from), topAt(to)],
        world = (u, up) => [x + ax * u, y + up, z + az * u];
      faces.bar([ends[0], tops[0] - 0.02, 0], [ends[1], tops[1] - 0.02, 0], 0.025);
      return { foot: ends.map(u => world(u, 0.02)), top: ends.map((u, k) => world(u, tops[k] - 0.03)) };
    });
  }
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]], // prettier-ignore
    middlesOfSides = [[0, -1], [0, 1]], // prettier-ignore
    at = [...(masts >= 4 ? corners : []), ...(masts === 2 || masts === 6 ? middlesOfSides : [])];
  const glows = at.map(([along, across]) => {
    const [x, z] = [along * (halfLong - 0.5) * 0.98, across * (halfWide + 0.45)],
      [px, pz] = put([x, z]),
      [mx, mz] = put([along * plan.long * 0.2, 0]),
      far = Math.hypot(mx - px, mz - pz);
    buildFitting(faces, { kind: 'floodMast', up: mast, x: px, y, z: pz, ax: (mx - px) / far, az: (mz - pz) / far, pick: 0.5 });
    post(x, z, 0.12, mast);
    return { x: px + (mx - px) * 0.45, z: pz + (mz - pz) * 0.45, height: mast * 0.8, reach: mast * 2.2, strength: 1.5 };
  });
  for (let i = 0; i < benches; i++) {
    const where = frame(((i + 0.5) / benches - 0.5) * plan.long * 0.6, -halfWide + 0.55, turn + Math.PI); // its back to the fence
    buildFitting(faces, { kind: 'bench', ...where, pick: 0.4 });
  }
  return { panels: fenced.panels, nets, solids, glows };
}
