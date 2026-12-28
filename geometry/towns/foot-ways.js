/**
 * Where one goes on foot in a real town, worked out from the kerbs on its map: a way round every block, along its pavement, and the crossings that join
 * them over the roadways. `createOpenWalkers` (motion/towns/open-walkers.js) sets people on them; a world adds lines of its own over its squares.
 * Worker-safe.
 *
 * ```js
 * import { planStreets } from 'roamwright/geometry/towns/street-plan.js';
 * import { footWays, mapCrossings } from 'roamwright/geometry/towns/foot-ways.js';
 *
 * const crossings = [[[6, -4], [6, 4]]]; // from kerb to kerb
 * const plan = planStreets({ lines: [{ kind: 'street', points: [[-60, 0], [60, 0]] }, { kind: 'street', points: [[0, -60], [0, 60]] }] });
 * const ids = mapCrossings(plan, crossings); // the traffic stops where the map says that people cross
 * const ways = footWays({ blocks: [[[5, 5], [5, 40], [40, 40], [40, 5]], [[5, -40], [5, -5], [40, -5], [40, -40]]], crossings, ids });
 * ways.filter(({ crosses }) => crosses !== undefined).length; // 1
 * ```
 *
 * @level place
 * @need people to walk along the pavements of a real map and to cross where it says so
 * @module
 */

import { lineCrossing, polygonArea, polygonSides } from '../../math/plane/polygon.js';

const INSET = 2.2, // metres from the kerb to the middle of the way along a pavement
  WIDTH = 3.4, // of that way
  CROSSED = 3.4, // metres across the bars of a crossing
  NEAR_END = 22, // metres from a junction within which a crossing belongs to it
  LANDS = 6, // metres past its end within which a crossing meets the way along the pavement
  LED = 14, // and within which the end of a way over a square does
  PASSES = 12; // times sides that turn about are left out

// An outline moved in by some metres; sides shorter than a rounded kerb's are left out where they would turn about.
function ringWithin(outline, inset) {
  let sides = polygonSides(polygonArea(outline) > 0 ? outline : [...outline].reverse()).filter(({ length }) => length > 0.05);
  for (let pass = 0; pass < PASSES && sides.length > 2; pass++) {
    const lines = sides,
      corners = lines.map(({ from, way, out }, i) => {
        const before = lines[(i + lines.length - 1) % lines.length],
          here = [from[0] - out[0] * inset, from[1] - out[1] * inset];
        return (
          lineCrossing([before.from[0] - before.out[0] * inset, before.from[1] - before.out[1] * inset], before.way, here, way) ?? here
        );
      }),
      kept = lines.filter(({ way }, i) => {
        const [here, next] = [corners[i], corners[(i + 1) % corners.length]];
        return (next[0] - here[0]) * way[0] + (next[1] - here[1]) * way[1] > 0;
      });
    if (kept.length === lines.length) return corners;
    sides = kept;
  }
  return null;
}

// The place on a ring nearest to a point: `[side, share of it, x, z, metres off]`.
function nearestOn(ring, [x, z]) {
  let best = null;
  ring.forEach(([x0, z0], side) => {
    const [x1, z1] = ring[(side + 1) % ring.length],
      [dx, dz] = [x1 - x0, z1 - z0],
      share = Math.min(1, Math.max(0, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1))),
      [px, pz] = [x0 + dx * share, z0 + dz * share],
      off = Math.hypot(px - x, pz - z);
    if (!best || off < best.off) best = { side, share, x: px, z: pz, off };
  });
  return best;
}

/**
 * Works out the ways on foot.
 *
 * @param {object} o
 * @param {number[][][]} o.blocks The pavements between the streets, each its outline along the kerb, `[x, z]`, metres.
 * @param {number[][][]} [o.crossings=[]] Where one crosses: `[from, to]`, from kerb to kerb.
 * @param {{ line: number[][], width?: number, crowded?: number }[]} [o.over=[]] Ways of the world's own, over a square or through a passage: their ends are led to the way
 *   round the block they lie on.
 * @param {(number | null)[]} [o.ids] What the traffic knows each crossing by ({@link mapCrossings}): the way over it then says `crosses`.
 * @param {number} [o.inset=2.2] Metres from the kerb to the middle of a way. @param {number} [o.width=3.4] How broad people go on it.
 * @param {{ x: number, z: number, r: number }} [o.within] Only what lies within so many metres of a place.
 * @param {number | ((block: number) => number)} [o.crowded=1] How busy the way round a block is against others.
 * @returns {{ line: number[][], width: number, crowded: number, crosses?: number }[]} For `createOpenWalkers`.
 */
export function footWays({ blocks, crossings = [], ids = [], over: across = [], inset = INSET, width = WIDTH, within, crowded = 1 }) {
  const rings = blocks.map(outline => ringWithin(outline, inset)),
    landings = rings.map(() => []),
    over = [],
    busy = block => (typeof crowded === 'function' ? crowded(block) : crowded),
    isNear = ([x, z]) => !within || Math.hypot(x - within.x, z - within.z) < within.r;
  // where a line that ends somewhere meets the ways round the blocks
  function landing(end, most) {
    let best = null;
    rings.forEach((ring, block) => {
      const at = ring && nearestOn(ring, end);
      if (at && at.off < most && (!best || at.off < best.at.off)) best = { at, block };
    });
    return best;
  }
  crossings.forEach((ends, i) => {
    const met = ends.map(end => landing(end, inset + LANDS));
    if (met.some(one => !one) || met[0].block === met[1].block || !ends.every(isNear)) return;
    for (const { at, block } of met) landings[block].push(at);
    const line = [[met[0].at.x, met[0].at.z], ...ends, [met[1].at.x, met[1].at.z]];
    over.push({ line, width: CROSSED, crowded: 1, ...(ids[i] !== undefined && ids[i] !== null && { crosses: ids[i] }) });
  });
  for (const { line, ...own } of across) {
    const led = [line[0], line.at(-1)].map(end => {
      const met = landing(end, LED);
      if (met) landings[met.block].push(met.at);
      return met ? [[met.at.x, met.at.z]] : [];
    });
    over.push({ width, crowded: 1, ...own, line: [...led[0], ...line, ...led[1]] });
  }
  const round = rings.flatMap((ring, block) => {
    if (!ring) return [];
    const points = ring.flatMap((corner, side) => [
        corner,
        ...landings[block]
          .filter(landing => landing.side === side)
          .sort((a, b) => a.share - b.share)
          .map(({ x, z }) => [x, z]),
      ]),
      pieces = [];
    // the ring in stretches that lie near enough
    let piece = [],
      last = points[0];
    for (const point of [...points, points[0]]) {
      if (isNear(point)) {
        if (!isNear(last)) piece.push(reachOut(point, last, isNear));
        piece.push(point);
      } else {
        if (piece.length) pieces.push([...piece, reachOut(piece.at(-1), point, isNear)]);
        piece = [];
      }
      last = point;
    }
    if (piece.length > 1) pieces.push(piece);
    return pieces.filter(line => line.length > 1).map(line => ({ line, width, crowded: busy(block) }));
  });
  return [...round, ...over];
}
// The farthest point on the way from one that is near to one that is not, that still is.
function reachOut(from, to, isNear) {
  let [near, far] = [0, 1];
  const at = share => [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
  for (let i = 0; i < 8; i++) {
    const half = (near + far) / 2;
    if (isNear(at(half))) near = half;
    else far = half;
  }
  return at(near);
}

/**
 * Moves the crossings of a street plan to where a map has them: the lines to stop at, the lights and who waits at the kerb then go by the map's.
 *
 * @param {ReturnType<typeof import('./street-plan.js').planStreets>} plan The plan; its streets' `crossings` are changed.
 * @param {number[][][]} crossings From kerb to kerb, `[[x, z], [x, z]]`.
 * @param {object} [o]
 * @param {number} [o.width=3.4] How broad each is, metres. @param {number} [o.reach=22] How far from a junction, metres, one still belongs to it.
 * @returns {(number | null)[]} What the traffic knows each by (`streetLanes`, `createOpenWalkers`), or null for one over no street of the plan.
 */
export function mapCrossings(plan, crossings, { width = CROSSED, reach = NEAR_END } = {}) {
  for (const leg of plan.legs) leg.crossings = [null, null];
  return crossings.map(([from, to]) => {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]),
      over = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
    let found = null;
    plan.legs.forEach(({ way, lanes }, number) => {
      if (!lanes) return;
      way.pts.slice(1).forEach((next, i) => {
        const start = way.pts[i],
          length = way.at[i + 1] - way.at[i],
          along = [(next[0] - start[0]) / length, (next[1] - start[1]) / length],
          at = lineCrossing(start, along, from, over);
        if (!at) return;
        const gone = (at[0] - start[0]) * along[0] + (at[1] - start[1]) * along[1],
          aside = (at[0] - from[0]) * over[0] + (at[1] - from[1]) * over[1];
        if (gone < 0 || gone > length || aside < 0 || aside > long) return;
        const metres = way.at[i] + gone,
          end = metres < way.length / 2 ? 0 : 1,
          off = end ? way.length - metres : metres;
        if (off <= reach && (!found || off < found.off)) found = { number, end, metres, off };
      });
    });
    if (!found || plan.legs[found.number].crossings[found.end]) return null;
    plan.legs[found.number].crossings[found.end] = [found.metres - width / 2, found.metres + width / 2];
    return found.number * 2 + found.end;
  });
}
