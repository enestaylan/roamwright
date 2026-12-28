/**
 * Fronts that lean: a front that says `lean` (radians, outward; less than 0 is a batter, inward) keeps its foot where the plan has it and goes out as it rises, and
 * its neighbours go with it at the corner. What fills its holes stays upright, so its windows and doors lie the deeper in it the higher they are. Worker-safe.
 *
 * ```js
 * const building = readBuilding({
 *   name: 'Gallery',
 *   outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *   storeys: [{ height: 5, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
 *   front: { lean: 0.06 },
 * });
 * console.log(leansOf(building.fronts).size, buildOutside(building).faces.faces > 0); // 4 true: its walls stand out 0.3 m at the top
 * ```
 *
 * @level part
 * @need a wall that leans outward, a battered wall, an outside wider at its top than at its foot
 * @module
 */
const CORNERS = 4, // to a face of `CityFaces`
  LAYER = 1, // metres of height between two steps of what stops whoever flies there
  WALKS_UNDER = 2.6, // metres: lower it stops nobody, who would else stand off a wall that is there
  PARALLEL = 0.05,
  FARTHEST = 0.45; // radians: more is a roof

const outwardOf = ({ from, to, length }) => [-(to[1] - from[1]) / length, (to[0] - from[0]) / length],
  near = ([ax, az], [bx, bz]) => Math.hypot(ax - bx, az - bz) < 0.02,
  shares = (one, other) => one.storeys.some(storey => other.storeys.includes(storey));

// Where the corner of two fronts goes for each metre up, so that both lean as they say.
function atCorner(front, steep, other, otherSteep) {
  const [ax, az] = outwardOf(front);
  if (!other) return [ax * steep, az * steep];
  const [bx, bz] = outwardOf(other),
    turn = ax * bz - az * bx;
  if (Math.abs(turn) < PARALLEL) return [ax * steep, az * steep];
  return [(steep * bz - otherSteep * az) / turn, (otherSteep * ax - steep * bx) / turn];
}

/**
 * How each front of a building goes as it rises.
 *
 * @param {object[]} fronts Of `readBuilding`: `from`, `to`, `length`, `storeys`, `words`.
 * @returns {Map<object, { from: number[], to: number[] }>} For those that move, the way each of their ends goes in a metre of height, `[x, z]`.
 */
export function leansOf(fronts) {
  const leans = new Map(),
    steepOf = ({ words }) => {
      const { lean = 0 } = words;
      if (!(Math.abs(lean) <= FARTHEST)) throw new RangeError(`A front leans ${lean}: \`lean\` is in radians, no more than ${FARTHEST}`);
      return Math.tan(lean);
    };
  if (!fronts.some(({ words }) => words.lean)) return leans;
  for (const front of fronts) {
    const beside = (end, start) => fronts.find(each => each !== front && near(each[start], front[end]) && shares(each, front)),
      [before, after] = [beside('from', 'to'), beside('to', 'from')],
      steep = steepOf(front),
      ways = {
        from: atCorner(front, steep, before, before ? steepOf(before) : 0),
        to: atCorner(front, steep, after, after ? steepOf(after) : 0),
      };
    if ([...ways.from, ...ways.to].some(way => Math.abs(way) > 1e-6)) leans.set(front, ways);
  }
  return leans;
}

/**
 * Leans the faces a front was built of.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Its `position` is written over in place.
 * @param {number} first The number of its first face; it has all from there on.
 * @param {object} front
 * @param {{ from: number[], to: number[] }} ways Of {@link leansOf}.
 * @param {{ foot: number, thick: number }} o The height it leans from, metres, and how deep in the wall what stands upright begins.
 */
export function leanFaces(faces, first, front, ways, { foot, thick }) {
  const { from, to, length } = front,
    [nx, nz] = outwardOf(front),
    [ax, az] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length],
    { position } = faces;
  for (let at = first * CORNERS * 3; at < faces.faces * CORNERS * 3; at += 3) {
    const high = position[at + 1] - foot;
    if (high <= 0) continue;
    const [px, pz] = [position[at] - from[0], position[at + 2] - from[1]],
      out = px * nx + pz * nz,
      share = Math.min(1, Math.max(0, 1 + out / thick)),
      along = Math.min(1, Math.max(0, (px * ax + pz * az) / length));
    if (!share) continue;
    position[at] += high * share * (ways.from[0] + (ways.to[0] - ways.from[0]) * along);
    position[at + 2] += high * share * (ways.from[1] + (ways.to[1] - ways.from[1]) * along);
  }
}

/**
 * The strip between a front's line and where it stands at some height, from above.
 *
 * @param {object} front
 * @param {{ from: number[], to: number[] }} ways
 * @param {number} high Metres over the height it leans from.
 * @returns {number[][] | null} Counter-clockwise; null where it leans in.
 */
export function leanStrip(front, ways, high) {
  if (!(front.words.lean > 0)) return null;
  const { from, to } = front,
    moved = ([x, z], [wx, wz]) => [x + wx * high, z + wz * high];
  return [to, from, moved(from, ways.from), moved(to, ways.to)];
}

/**
 * What stops whoever flies against a leaning front, as prisms that step out with it. Lower than a man's height the wall behind it does.
 *
 * @param {object[]} fronts
 * @param {(solid: { points: number[][], y0: number, y1: number }) => void} add
 */
export function leaningSolids(fronts, add) {
  for (const [front, ways] of leansOf(fronts)) {
    const foot = front.levels[front.lowest ?? 0] ?? front.levels[0],
      top = front.levels.at(-1);
    for (let y0 = foot + WALKS_UNDER; y0 < top - 0.01; y0 += LAYER) {
      const y1 = Math.min(top, y0 + LAYER),
        points = leanStrip(front, ways, (y0 + y1) / 2 - foot);
      if (points) add({ points, y0, y1 });
    }
  }
}
