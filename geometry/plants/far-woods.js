/**
 * The trees of a wide land seen from its middle: close together where one makes out each of them, and farther off one crown for ever more trees, so that a wood is a wood at a hundred metres as at
 * eight thousand. Woods stand where the land's cover has them; on open slopes young trees stand in rows, as they were planted, in patches. Worker-safe.
 *
 * ```js
 * const planted = { ages: [1.6, 6.5], broken: 0.3 };
 * const [trees] = planFarWoods({ kindAt: x => (x > 900 ? 'wood' : null), heightAt: x => 0.12 * x, from: 400, to: 6000, planted });
 * trees.places; // x, y, z and the breadth of each crown
 * ```
 *
 * @level place
 * @need the woods and planted slopes round a place, out to the horizon
 * @module
 */
import { createNoise } from '../../math/numbers/noise.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { sstep } from '../../math/numbers/scalar.js';

/** How thick the trees of each kind of ground stand, 0 to 1. */
export const FAR_GROWTH = Object.freeze({ wood: 1, scrub: 0.1, homes: 0.34, green: 0.2, paved: 0.05 });

/**
 * Young trees in rows on slopes: on what `share` of the open ones, `from` how many metres from the middle (where the woods begin unless given), `to` how many, `every` so many metres in a row,
 * `row` metres between two rows, and `on` which kinds of ground they stand nearly everywhere. Each planting of `ageSpan` metres across came up in the same years, from `ages` metres high for
 * the youngest to the oldest; survivors keep together in `clump` metres (`clumps`, 0 to 1, how much), a `broken` share of each row died in stretches, and `hollows` (0 to 1) draws them into
 * the folds of the ground, where there is water.
 */
export const FAR_PLANTED = Object.freeze({
  ...{ share: 0.5, to: 2400, every: 5.5, row: 9, on: Object.freeze(['scrub']) },
  ...{ ageSpan: 170, ages: Object.freeze([2.2, 8]), clump: 26, clumps: 0.7, broken: 0.25, hollows: 0.5 },
});

/**
 * @param {object} o
 * @param {(x: number, z: number) => string | null} o.kindAt What covers a place (`landCoverPicture`).
 * @param {(x: number, z: number) => number} o.heightAt Metres.
 * @param {number} o.from How far from the middle they begin, metres. @param {number} o.to And where they end.
 * @param {number[]} [o.middle=[0, 0]] @param {(x: number, z: number, kind: string | null) => boolean} [o.isFree] Whether one may stand there, on ground of that kind: these are trees for the distance, so keep them off where one can walk up to them.
 * @param {(x: number, z: number) => string} [o.fileOf] In which file a tree is kept; those of one are drawn together.
 * @param {typeof FAR_GROWTH} [o.growth=FAR_GROWTH]
 * @param {Partial<typeof FAR_PLANTED> & {from?: number}} [o.planted=FAR_PLANTED] Rows may begin nearer than the woods. Both end within `to`.
 * @param {number} [o.near=0] How far from the middle one may come, metres.
 * @param {number} [o.fine=0.0155] The distance between two trees, as a share of how far off one sees them from there. @param {number} [o.least=7.5] And the least, metres.
 * @param {(x: number, z: number) => boolean} [o.keep] Whether to keep a finished tree at its stored coordinates. Unlike `isFree`, this preserves all later trees when a nearer planting takes precedence.
 * @param {number} [o.seed=0]
 * @returns {{ file: string, places: Float32Array, looks: Uint8Array }[]} File by file, for each tree x, y, z and the breadth of its crown, metres; and its height as a share of 24 m, its shade and its turn, 0 to 255 each, and 0 for a conifer or 255 for a tree with leaves.
 */
export function planFarWoods({
  kindAt,
  heightAt,
  from,
  to,
  middle: [mx, mz] = [0, 0],
  isFree = () => true,
  keep,
  fileOf = () => 'all',
  growth = FAR_GROWTH,
  planted = FAR_PLANTED,
  near = 0,
  fine = 0.0155,
  least = 7.5,
  seed = 0,
}) {
  const random = mulberry32(seed + 3),
    { vnoise } = createNoise(seed),
    files = new Map(),
    stand = (x, z, wide, high, isLeafy) => {
      // Take the same draws even where a local trunk replaces this tree.
      const shade = random() * 255,
        turn = random() * 255;
      if (keep && !keep(Math.fround(x), Math.fround(z))) return;
      const file = fileOf(x, z),
        { places, looks } = files.get(file) ?? files.set(file, { places: [], looks: [] }).get(file);
      places.push(x, heightAt(x, z) - 0.3, z, wide);
      looks.push(Math.min(255, (high / 24) * 255), shade, turn, isLeafy ? 255 : 0);
    };
  for (let far = from; far < to; ) {
    const apart = Math.max(least, (far - near) * fine),
      many = Math.floor((2 * Math.PI * far) / apart),
      lead = random();
    for (let k = 0; k < many; k++) {
      const a = ((k + lead + (random() - 0.5) * 0.8) / many) * Math.PI * 2,
        r = far + (random() - 0.5) * apart * 0.9,
        [x, z] = [mx + Math.cos(a) * r, mz + Math.sin(a) * r],
        kind = kindAt(x, z),
        thick = growth[kind] ?? 0;
      if (
        r < from ||
        r > to ||
        !thick ||
        random() > thick * (kind === 'wood' ? 0.72 + 0.5 * vnoise(x / 60, z / 60, seed + 5) : 1) ||
        !isFree(x, z, kind)
      )
        continue;
      const isLeafy = kind === 'wood' ? vnoise(x / 130, z / 130, seed + 6) > 0.74 : random() < 0.6,
        grown = 0.75 + 0.5 * vnoise(x / 210, z / 210, seed + 7);
      // where trees stand alone each is no larger than it is, until one crown has to do for several
      const wide = kind === 'wood' ? apart * (0.95 + random() * 0.45) : Math.max(2.4 + random() * 3.4, apart * (0.3 + random() * 0.25));
      stand(x, z, wide, kind === 'wood' ? (8 + random() * 5) * grown : Math.min(9, wide * (1 + random() * 0.4)), isLeafy);
    }
    far += apart * 0.92;
  }
  // rows of young pines, set along the slope
  const {
      share,
      from: begin = from,
      to: last,
      every,
      row,
      on,
      ageSpan,
      ages: [young, grown],
      clump,
      clumps,
      broken,
      hollows,
    } = { ...FAR_PLANTED, ...planted },
    end = Math.min(to, last),
    side = 90,
    sample = 40, // metres from the centre to either bank
    grade = 0.03; // minimum rise per metre on a planted slope
  if (!(every > 0 && row > 0 && clump > 0)) throw new RangeError('Planting distances must be positive');
  for (let i = Math.floor((mx - end) / side); i * side < mx + end; i++)
    for (let j = Math.floor((mz - end) / side); j * side < mz + end; j++) {
      const [cx, cz] = [(i + 0.5) * side, (j + 0.5) * side],
        [east, west, south, north] = [
          heightAt(cx + sample, cz),
          heightAt(cx - sample, cz),
          heightAt(cx, cz + sample),
          heightAt(cx, cz - sample),
        ],
        [gx, gz] = [east - west, south - north],
        steep = Math.hypot(gx, gz) / (2 * sample),
        middle = heightAt(cx, cz),
        across = (east + west) / 2 - middle,
        along = (north + south) / 2 - middle;
      // Equal banks cancel in the gradient. Follow the valley floor between them.
      if (steep < grade && Math.max(across, along) < sample * grade) continue;
      const turn = steep >= grade ? Math.atan2(gx, -gz) : across > along ? Math.PI / 2 : 0,
        [cos, sin] = [Math.cos(turn), Math.sin(turn)],
        fold = sstep(0, 3, (across + along) / 2),
        // so many more stand in a fold, and so many fewer on the open slopes
        hollow = 1 + hollows * (2 * fold - 1);
      for (let u = -side * 0.7; u < side * 0.7; u += every)
        for (let v = -side * 0.7, line = 0; v < side * 0.7; v += row, line++) {
          const [pu, pv] = [u + (random() - 0.5) * 2.4, v + (random() - 0.5) * 2],
            [x, z] = [cx + pu * cos - pv * sin, cz + pu * sin + pv * cos];
          if (Math.floor(x / side) !== i || Math.floor(z / side) !== j) continue;
          const far = Math.hypot(x - mx, z - mz);
          if (far < begin || far > end) continue;
          const kind = kindAt(x, z);
          if (kind && kind !== 'open' && !on.includes(kind)) continue;
          // the farther off, the fewer and the larger, for one crown then has to do for its neighbours
          const patch =
              vnoise(x / 230, z / 230, seed + 8) * 0.7 +
              vnoise(x / 60, z / 60, seed + 9) * 0.3 +
              (on.includes(kind) ? 0.3 : 0) +
              fold * hollows * 0.3,
            stout = 1 + 1.3 * sstep(near + 700, Math.max(near + 701, end), far),
            together = 1 + clumps * (2 * sstep(0.2, 0.8, vnoise(x / (clump * stout), z / (clump * stout), seed + 11)) - 1),
            isDead = broken > 0 && vnoise(u / 16 + i * 7.1, line * 1.37 + j * 3.3, seed + 12) < broken;
          if (
            isDead ||
            random() >
              (hollow * together * sstep(1 - share, 1.1 - share, patch) * 0.92 * sstep(begin - 30, begin + 90, far)) / stout ** 2 ||
            !isFree(x, z, kind)
          )
            continue;
          const age = ageSpan > 0 ? 0.75 * sstep(0.2, 0.8, vnoise(x / ageSpan, z / ageSpan, seed + 10)) + 0.25 * random() : random(),
            high = young + (grown - young) * age;
          stand(x, z, high * (0.45 + random() * 0.2) * stout, high * stout ** 0.5, random() < 0.05 + 0.3 * fold * hollows);
        }
    }
  return [...files].map(([file, { places, looks }]) => ({ file, places: Float32Array.from(places), looks: Uint8Array.from(looks) }));
}

const PROFILE = [
  [0, 0.04],
  [0.07, 0.17],
  [0.2, 0.5],
  [0.45, 0.42],
  [0.75, 0.24],
  [1, 0],
]; // how broad a crown is at each height

const breadthAt = y => {
  const i = Math.max(
      1,
      PROFILE.findIndex(([h]) => h >= y),
    ),
    [[h0, r0], [h1, r1]] = [PROFILE[i - 1], PROFILE[i]];
  return r0 + ((r1 - r0) * (y - h0)) / (h1 - h0);
};

/**
 * A crown a metre broad and high, on its ground: narrower toward its top, uneven all round.
 *
 * @param {number} [sides=7] @param {number} [rings=4] The more of both, the nearer it may stand.
 * @returns {{ positions: Float32Array, normals: Float32Array, index: Uint16Array }}
 */
export function farCrownBody(sides = 7, rings = 4) {
  const random = mulberry32(sides * 31 + rings),
    positions = [],
    normals = [],
    index = [];
  for (let j = 0; j < rings; j++) {
    const y = j ? 0.17 + (0.83 * (j - 1)) / (rings - 1) : 0,
      r = breadthAt(y),
      lean = j < 2 ? j * 0.5 - 0.4 : 0.55;
    for (let k = 0; k < sides; k++) {
      const a = ((k + (j % 2) * 0.5) / sides) * Math.PI * 2,
        far = r * (0.78 + random() * 0.44),
        long = Math.hypot(1, lean);
      positions.push(Math.cos(a) * far, j ? y + ((random() - 0.5) * 0.3) / rings : 0, Math.sin(a) * far);
      normals.push(Math.cos(a) / long, lean / long, Math.sin(a) / long);
    }
  }
  positions.push(0, 1, 0);
  normals.push(0, 1, 0);
  const at = (j, k) => j * sides + ((k + sides) % sides);
  for (let j = 0; j + 1 < rings; j++)
    for (let k = 0; k < sides; k++)
      // each second ring is turned half a side about
      if (j % 2) index.push(at(j, k), at(j + 1, k + 1), at(j, k + 1), at(j, k), at(j + 1, k), at(j + 1, k + 1));
      else index.push(at(j, k), at(j + 1, k), at(j, k + 1), at(j, k), at(j + 1, k - 1), at(j + 1, k));
  for (let k = 0; k < sides; k++) index.push(at(rings - 1, k), rings * sides, at(rings - 1, k + 1));
  return { positions: Float32Array.from(positions), normals: Float32Array.from(normals), index: Uint16Array.from(index) };
}
