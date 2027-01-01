/**
 * What stands along roads and paths, set out by rule: lamps every so many metres, bins, benches, signs that whoever drives by can read, twin lamps on the island between two carriageways.
 * Each road names what it has; every thing stands behind the kerb, off crossings, junctions and whatever else a world keeps clear. The rows are told to `buildFitting`
 * (street-fittings.js) or built by squares with {@link buildInSquares}. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildInSquares, furnishWays } from 'roamwright/geometry/towns/furnished-ways.js';
 *
 * const rows = furnishWays({
 *   ways: [{ line: [[0, 0], [200, 0]], width: 7, things: [
 *     { kind: 'roadLamp', every: 30, side: 1, back: 0.5 },
 *     { kind: 'roadSign', face: 'noParking', every: 70, side: 1, back: 0.5, looks: 'traffic' },
 *     { kind: 'bench', every: 45, side: -1, back: 2.4 },
 *   ] }],
 *   seed: 4,
 * });
 * const squares = buildInSquares(rows, { heightAt: () => 0 }); // each a `CityFaces`, for `cityMesh`
 * ```
 *
 * @level place
 * @need lamps, signs, bins and benches along a road, a path, an avenue or a campus
 * @module
 */
import { atOnce } from '../../runtime/frames/in-steps.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { CityFaces, shadeCityCorners } from '../builder/city-surface.js';
import { chainRoads } from '../ground/smooth-roads.js';
import { feetOnGround, groundBearing } from './feet-on-ground.js';
import { boxesOf } from './fitting-room.js';
import { bollardSize } from './square-fittings.js';
import { PLAIN_KINDS, buildFitting } from './street-fittings.js';
import { STOP_FORM } from './street-stop.js';

/**
 * One kind of thing along a way.
 * @typedef {object} WayThing
 * @property {string} kind A kind of `buildFitting`; whatever else the row says of it (its colour, how many arms) goes to it.
 * @property {number} every Metres from one to the next, on the whole.
 * @property {1 | -1 | 0 | 'median'} [side=1] Right or left of the way as its line runs, by turns, or in the middle of the island to its left.
 * @property {number} [back=0.5] Metres from the kerb, or from a path's edge, to its middle.
 * @property {'road' | 'traffic' | 'away'} [looks='road'] What it looks at: the way, whoever comes along on its side, or the other way.
 * @property {number} [loose=0.12] How far from an even row it may stand, in shares of `every`. @property {number} [chance=1] How likely each is there.
 * @property {number} [apart] Metres to the next of its kind at the least, whichever way that stands by. On an island 0.6 of `every`: both carriageways have it to their left, and one row lights both.
 * @property {object[]} [forms] Rows of its own, one of which each takes: another face, another colour.
 */

const FLARE = 3.6, // metres past its own edge within which a road's kerb is looked for, where it widens to a junction
  STEP = 0.1, // metres by which it is looked for
  ISLAND = [0.7, 9], // metres: an island narrower or broader than that has no lamps in its middle
  APART = 2.4, // metres between any two things
  SHARED = 0.6, // of `every`: how far two of a kind stay apart on an island that two carriageways share
  FOOT = 0.35; // half of what a thing needs of the ground, metres

const lengthOf = ([ax, az], [bx, bz]) => Math.hypot(bx - ax, bz - az);

/**
 * Ways that go on in one another and have the same things, as one, so that a row of lamps runs on where a map cuts a road.
 *
 * @template {{ line: number[][], width?: number, things?: WayThing[] }} Way
 * @param {Way[]} ways
 * @returns {Way[]} Each as its first part, with the whole line.
 */
export function joinedWays(ways) {
  const joined = [];
  for (const { rows } of chainRoads(ways)) {
    let last = null;
    for (const { road, isBack } of rows) {
      const way = ways[road];
      if (last?.isBack === isBack && last.way.things === way.things && last.way.width === way.width) {
        last.way.line = isBack ? [...way.line, ...last.way.line.slice(1)] : [...last.way.line, ...way.line.slice(1)];
        continue;
      }
      last = { isBack, way: { ...way } };
      joined.push(last.way);
    }
  }
  return joined;
}

// The places along a line, and which way it runs there.
function* along(line, every, loose, random) {
  let left = every * (0.35 + 0.3 * random()),
    gone = 0,
    index = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]],
      long = lengthOf(a, b);
    for (; left <= gone + long && long; left += every * (1 + loose * (2 * random() - 1))) {
      const share = (left - gone) / long;
      yield { at: [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share], way: [(b[0] - a[0]) / long, (b[1] - a[1]) / long], index: index++ }; // prettier-ignore
    }
    gone += long;
  }
}

/**
 * Sets them out.
 *
 * @param {object} o
 * @param {{ line: number[][], width?: number, isOneWay?: boolean, things?: WayThing[] }[]} o.ways Roads and paths with what each has.
 * @param {((x: number, z: number) => boolean) | null} [o.isOnRoad] Whether a place is driven on (`coveredBy`): the kerb is then looked for; without it a way is as broad as it says.
 * @param {(x: number, z: number) => boolean} [o.isFree] Whether something may stand there: not in a house, on a path or on steps. The islands between two carriageways are not asked for.
 * @param {{ x: number, z: number, r: number }[]} [o.clear=[]] What nothing stands nearer to than `r` metres: crossings, doors, views.
 * @param {{ x: number, z: number }[]} [o.standing=[]] What stands there already.
 * @param {((x: number, z: number) => number) | null} [o.heightAt] The ground's height, metres: a thing whose feet would reach over a terrace's edge or a step then stands a little way off, or is left out ({@link geometry/towns/feet-on-ground!groundBearing}); level ground if not given.
 * @param {number} [o.seed=0] The same seed gives the same.
 * @returns {object[]} Rows for `buildFitting`, without `y`.
 */
export function furnishWays({ ways, isOnRoad = null, isFree = () => true, clear = [], standing = [], heightAt = null, seed = 0 }) {
  const bearing = heightAt ? groundBearing({ heightAt }) : row => row,
    random = mulberry32(seed + 9173),
    rows = [],
    taken = new Map(), // what stands in each square of four metres
    keyOf = (x, z) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`,
    hold = (x, z) => {
      const key = keyOf(x, z);
      if (taken.has(key)) taken.get(key).push([x, z]);
      else taken.set(key, [[x, z]]);
    },
    isAlone = (x, z) => {
      for (const dx of [-4, 0, 4])
        for (const dz of [-4, 0, 4]) if (taken.get(keyOf(x + dx, z + dz))?.some(other => lengthOf(other, [x, z]) < APART)) return false;
      return !clear.some(place => Math.abs(place.x - x) < place.r && Math.hypot(place.x - x, place.z - z) < place.r);
    };
  for (const { x, z } of standing) hold(x, z);
  // how far from the middle of the way its edge is, on one side; and the far edge of what lies beyond it
  const edgeAt = ([x, z], [nx, nz], half) => {
      if (!isOnRoad) return half;
      for (let off = Math.max(0, half - 0.6); off < half + FLARE; off += STEP) if (!isOnRoad(x + nx * off, z + nz * off)) return off;
      return null;
    },
    islandAt = ([x, z], [nx, nz], from) => {
      for (let off = from + ISLAND[0]; off < from + ISLAND[1]; off += STEP * 2)
        if (isOnRoad?.(x + nx * off, z + nz * off)) return (from + off) / 2;
      return null;
    },
    isRoom = (x, z) =>
      [
        [0, 0],
        [FOOT, 0],
        [-FOOT, 0],
        [0, FOOT],
        [0, -FOOT],
      ].every(([dx, dz]) => !isOnRoad?.(x + dx, z + dz) && isFree(x + dx, z + dz));
  for (const { line, width = 6, isOneWay = false, things = [] } of joinedWays(ways))
    for (const {
      every,
      side = 1,
      back = 0.5,
      looks = 'road',
      loose = 0.12,
      chance = 1,
      apart = side === 'median' ? every * SHARED : 0,
      forms,
      ...thing
    } of things)
      for (const { at, way, index } of along(line, every, loose, random)) {
        const [isThere, pick] = [random() < chance, random()];
        if (!isThere) continue;
        const isMedian = side === 'median',
          hand = isMedian ? -1 : side || (index % 2 ? -1 : 1),
          out = [-way[1] * hand, way[0] * hand],
          edge = edgeAt(at, out, width / 2);
        if (edge === null) continue;
        const off = isMedian ? islandAt(at, out, edge) : edge + back;
        if (off === null) continue;
        const [x, z] = [at[0] + out[0] * off, at[1] + out[1] * off],
          isOnlyOne = (px, pz) => !apart || !rows.some(row => row.kind === thing.kind && Math.hypot(row.x - px, row.z - pz) < apart),
          mayStand = (px, pz) => isAlone(px, pz) && (isMedian || isRoom(px, pz)) && isOnlyOne(px, pz);
        if (!mayStand(x, z)) continue;
        // who comes along on its side drives with the way on the right, and against it on the left of a road that is driven both ways
        const comes = isOneWay || hand > 0 ? -1 : 1,
          [nx, nz] = looks === 'traffic' ? [way[0] * comes, way[1] * comes] : looks === 'away' ? out : [-out[0], -out[1]];
        const row = bearing(
          { ...thing, ...(forms && forms[Math.floor(pick * forms.length)]), x, z, ax: nz, az: -nx, pick },
          (px, pz) => mayStand(px, pz) && !isOnRoad?.(px, pz),
        );
        if (!row) continue;
        hold(row.x, row.z);
        rows.push(row);
      }
  return rows;
}

// The rows of each square, with the height of the ground at their feet.
function bySquares(rows, { heightAt, square = 130 }) {
  const squares = new Map();
  for (const row of rows) {
    const key = `${Math.floor(row.x / square)},${Math.floor(row.z / square)}`;
    if (!squares.has(key)) squares.set(key, []);
    squares.get(key).push({ row: { ...row, y: row.y ?? heightAt(row.x, row.z) }, isOnGround: row.y === undefined });
  }
  return [...squares.values()];
}

function* standEach(faces, list, heightAt, more) {
  for (const { row, isOnGround, open } of list) {
    const from = faces.faces;
    buildFitting(faces, { ...row, ...more });
    if (isOnGround) feetOnGround(faces, from, row, { heightAt });
    if (open < 1) shadeCityCorners(faces, () => open, from * 4);
    yield;
  }
  return faces;
}
const standAll = (...of) => atOnce(standEach(...of));

/**
 * Builds things by squares, so that those behind one are not drawn. On a slope each stands on the ground under its feet.
 *
 * @param {object[]} rows As `buildFitting` takes them; `y` is the ground's unless given.
 * @param {object} o
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres.
 * @param {number} [o.square=130] The side of one, metres.
 * @returns {CityFaces[]}
 */
export function buildInSquares(rows, { heightAt, square = 130 }) {
  return bySquares(rows, { heightAt, square }).map(list => {
    const faces = new CityFaces();
    standAll(faces, list, heightAt);
    return faces;
  });
}

// The fine form outlives the canopy. Keep the page's tree index out of its closure.
function detailedFittings(two, heightAt) {
  return () => standEach(new CityFaces(), two, heightAt);
}

/**
 * The same, with those that have a plain form ({@link geometry/towns/street-fittings!PLAIN_KINDS}) in both: the faces hold first the plain ones, then what has one form, and those in full are built by `inFull`, a thing
 * at a time (`overFrames`), for whoever comes near (`nearFarMesh`, rendering/towns/near-far-mesh.js).
 *
 * @param {object[]} rows As {@link buildInSquares} takes them.
 * @param {object} o
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres.
 * @param {number} [o.square=130] The side of one, metres.
 * @param {Function} [o.skyAt] Open sky by point and normal, as returned by `shadeUnderTrees`. Both forms of small fittings share the reading at their feet.
 * @returns {{ inFull: () => Generator<void, CityFaces>, faces: CityFaces, plain: number, shared: number, fine: { x: number, y: number, z: number }[] }[]} How many of the faces are plain and how many of one form, and where what has two stands.
 */
export function buildNearAndFar(rows, { heightAt, square = 130, skyAt }) {
  return bySquares(rows, { heightAt, square }).map(list => {
    const faces = new CityFaces(),
      hasTwo = ({ row: { kind, plain } }) => PLAIN_KINDS.has(kind) && !plain,
      two = list.filter(hasTwo);
    // The fine form comes and goes. Keep just one number for it so the canopy can be released.
    if (skyAt)
      for (const item of two) {
        const { x, y, z } = item.row;
        item.open = skyAt(x, y, z, 0, 1, 0);
      }
    standAll(faces, two, heightAt, { plain: true });
    const plain = faces.faces;
    standAll(
      faces,
      list.filter(one => !hasTwo(one)),
      heightAt,
    );
    if (skyAt) shadeCityCorners(faces, skyAt, plain * 4);
    return {
      ...{ faces, plain, shared: faces.faces - plain },
      fine: two.map(({ row: { x, y, z } }) => ({ x, y, z })),
      inFull: detailedFittings(two, heightAt),
    };
  });
}

// What nobody walks through, where it is broader than a post: its breadth along its front, its depth and its height, metres, and how far behind its middle that lies.
const BULKS = {
  bollard: row => {
    const { wide, high } = bollardSize(row);
    return wide > 0.2 ? { wide, deep: wide, high, behind: 0 } : null;
  },
  stop: ({ long = STOP_FORM.long, deep = STOP_FORM.deep }) =>
    long > 0 ? { wide: long, deep: 0.5, high: 2.3, behind: deep / 2 - 0.2 } : null,
  binNiche: ({ wide = 2.3, deep = 1.15, high = 1.35 }) => ({ wide, deep, high, behind: 0 }),
  kiosk: ({ wide = 2.5, deep = 1.7, high = 2.2 }) => ({ wide, deep, high, behind: 0 }),
  wayBoard: ({ wide = 1.7 }) => ({ wide: wide + 0.12, deep: 0.12, high: 1.8, behind: 0 }),
  wordPanel: ({ wide = 1, posts = 2 }) => (posts > 1 ? { wide, deep: 0.12, high: 1.8, behind: 0 } : null),
};

/**
 * What of these rows bars the way of whoever walks: shelters, bollards wider than 20 cm, boards on two posts, and what `boxesOf` (fitting-room.js) knows. A post is no wall.
 *
 * @param {object[]} rows As {@link buildInSquares} takes them.
 * @param {object} o
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres.
 * @returns {{ points: number[][], y0: number, y1: number }[]} For `addHouses` (house-solids.js).
 */
export const solidsOfRows = (rows, { heightAt }) =>
  rows.flatMap(row => {
    const bulk = BULKS[row.kind]?.(row),
      { x, z, ax, az, y = heightAt(x, z) } = row;
    if (!bulk) return boxesOf(row).map(({ points, high }) => ({ points, y0: y - 0.5, y1: y + high }));
    const { wide, deep, high, behind } = bulk,
      at = (u, v) => [x + ax * u - az * v, z + az * u + ax * v],
      [near, far] = [deep / 2 - behind, -deep / 2 - behind];
    return [{ points: [at(-wide / 2, far), at(wide / 2, far), at(wide / 2, near), at(-wide / 2, near)], y0: y - 0.5, y1: y + high }]; // prettier-ignore
  });
