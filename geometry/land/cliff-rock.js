/**
 * How weather leaves the rock of a cliff. Along its rim the wall is broken at joints into panels that stand out and step back;
 * gullies cut down through it and bays are eaten into it. From the top down it stands in storeys, each a sheer face over a
 * sloping ledge, of beds of uneven thickness; stretches have fallen out of it, and in places the bed that caps it has gone. Read
 * along a rim and down a face by `geometry/land/cliff-columns.js`. Plain arithmetic, the same on a page and in a worker.
 *
 * @level part
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

/** What the weather has done to the rock, in metres unless said: the figures are a wall's of `whole` metres, and less on a lower. */
export const CLIFF_ROCK_SHAPE = Object.freeze({
  /** The height from which a wall is worked in full. */
  whole: 130,
  /** The wall leans: the shares of the land's own wall at which the brow stands in from the mapped line and the foot out from it. */
  lean: [0.35, 0.72],
  /** Storeys: how high one is, least and most, the share of it that is its sloping ledge, and how much of the lean they take. */
  storey: [27, 74],
  ledge: [0.16, 0.36],
  stepped: 0.8,
  /** Buttresses and the panels on them: how long one is, and how far it stands out or back. */
  buttress: [74, 8.5],
  panel: [23, 3.6],
  /** How far the rim is eaten back in bays, and how long they are. */
  bay: [15, 150],
  /** Gullies: one may lie in so many metres, the share that do, their half width, how far each cuts back the rim, and how far
   *  down it lowers it. */
  gullyEvery: 88,
  gullyShare: 0.62,
  gullyWide: [7, 17],
  gullyBack: [7, 21],
  gullyDrop: [8, 34],
  /** Stretches whose capping bed has gone: how long, the share of the rim, how thick the bed was and how wide a ledge is left. */
  cap: [41, 0.45],
  capThick: [3, 12],
  capWide: [4, 15],
  /** The thickness of a bed, least and most, and how far a hard one stands out from a soft one. */
  bed: [2.5, 21],
  stands: 2.8,
  /** Joints: one in about so many metres, how wide it has opened, least and most, and how deep. */
  joint: 12,
  opened: [1.9, 4.4],
  deep: [0.8, 5.5],
  /** Stretches that have fallen out: one may lie in so many metres, the share that do, their half width and their depth. */
  fallEvery: 62,
  fallShare: 0.6,
  fallWide: [7, 19],
  fallDeep: [2, 5.5],
});

const BEDS = 811, // the channels of the noise, one to each thing it shapes
  WARP = 812,
  SAG = 813,
  STANDS = 814,
  JOINTS = 815,
  STRAY = 816,
  FALLEN = 817,
  ARCH = 818,
  ROUGH = 821,
  STOREYS = 826,
  BUTTRESSES = 827,
  PANELS = 828,
  GULLIES = 829,
  CAPS = 830,
  BAYS = 831,
  TREADS = 832,
  BLOCK = 40; // metres of rock whose first bed is numbered by its height, so a land's beds do not hang on its lowest point

/**
 * @typedef {object} CliffRock
 * @property {(low: number, high: number) => void} layBeds - Works out the beds and the storeys from one height to another.
 * @property {(x: number, z: number) => number} warpAt - Metres the beds lie higher at a place: rock is not laid quite level.
 * @property {(low: number, high: number, row: number) => number[]} partings - The heights, on beds that lie level, at which the rows
 *   of a face belong, from the top down: close under and over each parting, and no two further apart than `row`.
 * @property {(place: CliffPlace, y: number) => number} standsOut - Metres the rock stands out from the mapped line at height `y`.
 * @property {(along: number, down: number) => number} jointAt - How deep a joint has cut the rock back `along` the line, `down` of the
 *   way to its foot (0 to 1).
 * @property {(along: number, down: number) => number} fallenAt - And how deep a stretch has fallen out.
 * @property {(along: number) => { back: number, drop: number, wide: number }} gullyAt - How far the gully there cuts back the rim, how
 *   far down it lowers it and how wide it is; noughts where there is none.
 * @property {(along: number) => { thick: number, wide: number }} capAt - The capping bed that has gone there: how thick it was and how
 *   wide the ledge it left is; noughts where it stands.
 */

/**
 * @typedef {object} CliffPlace
 * @property {number} along - Metres round the rim.
 * @property {number} inner - Metres in from the mapped line to where the land's top is level.
 * @property {number} outer - And out to where its wall ends.
 * @property {number} brow - The height of the wall's brow there.
 * @property {number} foot - And of its foot.
 * @property {number} warp - Metres the beds lie higher there ({@link CliffRock.warpAt}).
 * @property {number} worked - How far the wall is worked, for its height, 0 to 1.
 */

/**
 * @param {object} options
 * @param {(x: number, z: number, channel: number) => number} options.vnoise - Seeded value noise, 0 to 1.
 * @param {(i: number, j: number, channel: number) => number} options.hash2 - Seeded hash of two integers, 0 to 1.
 * @param {Partial<typeof CLIFF_ROCK_SHAPE>} [options.shape] - Changes to {@link CLIFF_ROCK_SHAPE}.
 * @returns {CliffRock}
 */
export function createCliffRock({ vnoise, hash2, shape = {} }) {
  const form = { ...CLIFF_ROCK_SHAPE, ...shape },
    beds = [],
    storeys = [];
  const between = ([least, most], share) => lerp(least, most, share);

  // Lays a pile of beds from `low` to `high`, each as `make` has it by its number and foot; what is laid does not hang on `low`.
  function lay(pile, low, high, make) {
    pile.length = 0;
    const first = Math.floor(low / BLOCK / 4) - 1;
    let foot = first * BLOCK * 4;
    for (let k = first * 97; foot < high; k++) {
      const bed = make(k, foot);
      pile.push(bed);
      foot = bed.top;
    }
  }
  function layBeds(low, high) {
    lay(beds, low, high, (k, foot) => {
      const thick = between(form.bed, hash2(k, 0, BEDS) ** 2.2);
      return { foot, top: foot + thick, hard: clamp(hash2(k, 1, BEDS) * 0.7 + 0.3 * sstep(4, 14, thick), 0, 1) }; // thick beds are the harder ones
    });
    let set = 0; // how far all the ledges below step out, from the pile's foot
    lay(storeys, low, high, (k, foot) => {
      const thick = between(form.storey, hash2(k, 0, STOREYS)),
        steps = 0.35 + hash2(k, 1, STOREYS),
        ledge = thick * between(form.ledge, hash2(k, 2, STOREYS));
      set += steps;
      return { foot, top: foot + thick, ledge, steps, set, number: k };
    });
  }
  const warpAt = (x, z) => 9 * (vnoise(x * 0.0035, z * 0.0035, WARP) - 0.5) + 1.6 * (vnoise(x * 0.021, z * 0.021, SAG) - 0.5);
  function partings(low, high, row) {
    const levels = [];
    for (const bed of beds) {
      if (bed.top < low || bed.foot > high) continue;
      const thick = bed.top - bed.foot;
      if (thick < row * 0.55 && levels.length && bed.foot - levels.at(-1) < row * 0.55) continue; // too thin to draw at this size
      const parts = Math.max(1, Math.ceil(thick / row));
      levels.push(bed.foot + Math.min(0.12, thick * 0.1));
      for (let k = 1; k < parts; k++) levels.push(bed.foot + (thick * k) / parts);
      levels.push(bed.top - Math.min(0.3, thick * 0.1));
    }
    return levels.reverse();
  }
  // The number in a pile of the bed at a height.
  function bedAt(pile, level) {
    let low = 0,
      high = pile.length - 1;
    while (low < high) {
      const half = (low + high + 1) >> 1;
      if (pile[half].foot <= level) low = half;
      else high = half - 1;
    }
    return low;
  }
  // How far the bed at `level` stands out: a hard one squarely, a soft one hollowed under the bed over it.
  function bedStands(level, along) {
    const low = bedAt(beds, level),
      bed = beds[low],
      up = clamp((level - bed.foot) / (bed.top - bed.foot), 0, 1),
      own = 0.6 + 0.8 * vnoise(along * 0.045, low * 3.7, STANDS); // no bed stands out as far all the way along
    return form.stands * (bed.hard - 0.5) * own - (1 - bed.hard) * 1.3 * up * up;
  }
  // How far in the wall stands at `level` by its storeys, counted from the pile's foot: sheer up a face, back over a ledge.
  function setBack(level) {
    const storey = storeys[bedAt(storeys, level)];
    return storey.set - storey.steps * (1 - sstep(0, storey.ledge, level - storey.foot));
  }
  // A value of its own, 0 to 1, to each length of about `long` metres along the rim, one giving way to the next over `seam` metres.
  function lengthAt(along, long, seam, row, channel) {
    const ends = k => (k + 0.8 * hash2(k, 7, channel)) * long,
      own = k => hash2(k, row, channel);
    let k = Math.floor(along / long);
    if (along < ends(k)) k--;
    else if (along >= ends(k + 1)) k++;
    const from = ends(k),
      to = ends(k + 1),
      half = Math.min(seam, 0.8 * (to - from)) / 2;
    if (along < from + half) return lerp(own(k - 1), own(k), 0.5 + 0.5 * sstep(0, 1, (along - from) / half));
    if (along > to - half) return lerp(own(k + 1), own(k), 0.5 + 0.5 * sstep(0, 1, (to - along) / half));
    return own(k);
  }
  function jointAt(along, down) {
    const cell = Math.floor(along / form.joint);
    let cut = 0;
    for (let k = cell - 1; k <= cell + 1; k++) {
      const middle = (k + 0.1 + 0.8 * hash2(k, 0, JOINTS)) * form.joint + 3 * (vnoise(k * 1.7, down * 2.6, STRAY) - 0.5),
        wide = between(form.opened, hash2(k, 1, JOINTS) ** 2),
        deep = between(form.deep, hash2(k, 2, JOINTS) ** 2.4),
        reach = 0.12 + 1.1 * hash2(k, 3, JOINTS), // how far down it has opened
        aside = (along - middle) / wide;
      if (Math.abs(aside) < 2.4) cut = Math.max(cut, deep * Math.exp(-aside * aside) * sstep(reach + 0.12, reach - 0.12, down));
    }
    return cut;
  }
  // A hollow under a broken arch.
  function fallenAt(along, down) {
    const cell = Math.floor(along / form.fallEvery);
    let cut = 0;
    for (let k = cell - 1; k <= cell + 1; k++) {
      if (hash2(k, 0, FALLEN) > form.fallShare) continue;
      const middle = (k + 0.2 + 0.6 * hash2(k, 1, FALLEN)) * form.fallEvery,
        half = between(form.fallWide, hash2(k, 2, FALLEN)),
        aside = (along - middle) / half;
      if (Math.abs(aside) >= 1) continue;
      const roof = 0.12 + 0.5 * hash2(k, 3, FALLEN) + 0.16 * aside * aside + 0.05 * (vnoise(along * 0.3, k, ARCH) - 0.5);
      cut +=
        between(form.fallDeep, hash2(k, 4, FALLEN)) *
        sstep(1, 0.72, Math.abs(aside)) *
        sstep(roof, roof + 0.035, down) *
        sstep(1.25, 0.5, down);
    }
    return cut;
  }
  function gullyAt(along) {
    const cell = Math.floor(along / form.gullyEvery),
      found = { back: 0, drop: 0, wide: 0 };
    for (let k = cell - 1; k <= cell + 1; k++) {
      if (hash2(k, 0, GULLIES) > form.gullyShare) continue;
      const middle = (k + 0.15 + 0.7 * hash2(k, 1, GULLIES)) * form.gullyEvery,
        size = hash2(k, 2, GULLIES), // a wide one is the deeper
        wide = between(form.gullyWide, size),
        aside = Math.abs(along - middle) / wide;
      if (aside >= 1) continue;
      const cut = (1 - aside) ** 1.3 * (0.85 + 0.15 * vnoise(along * 0.21, k, STRAY)),
        back = cut * between(form.gullyBack, size);
      if (back > found.back)
        Object.assign(found, { back, drop: cut * between(form.gullyDrop, 0.6 * size + 0.4 * hash2(k, 3, GULLIES)), wide });
    }
    return found;
  }
  function capAt(along) {
    const [long, share] = form.cap,
      gone = sstep(share + 0.02, share - 0.02, lengthAt(along, long, 5, 0, CAPS));
    return {
      thick: gone * between(form.capThick, lengthAt(along, long, 5, 1, CAPS)),
      wide: between(form.capWide, lengthAt(along, long, 5, 2, CAPS)) * (0.7 + 0.6 * vnoise(along * 0.11, 3, CAPS)),
    };
  }
  function standsOut({ along, inner, outer, brow, foot, warp, worked }, y) {
    const down = clamp((brow - y) / Math.max(1, brow - foot), 0, 1),
      level = y - warp,
      [low, high] = [foot, brow].map(end => setBack(end - warp)),
      treads = form.stepped * (0.55 + 0.45 * vnoise(along * 0.017, level * 0.02, TREADS)),
      stepped = high - low > 0.05 ? clamp((high - setBack(level)) / (high - low), 0, 1) : down,
      leans = lerp(-form.lean[0] * inner, form.lean[1] * outer, lerp(down ** 1.4, stepped, treads)),
      storey = storeys[bedAt(storeys, level)].number,
      stood = ([long, reach], seam, channel) =>
        reach * (1.3 * lengthAt(along, long, seam, 0, channel) + 0.7 * lengthAt(along, long, seam, 1 + (storey & 15), channel) - 1),
      gully = gullyAt(along),
      bay = form.bay[0] * sstep(0.35, 0.8, vnoise(along / form.bay[1], 5, BAYS)),
      eaten = (bay + gully.back) * (1 - 0.75 * down),
      rough = 1.3 * (vnoise(along * 0.19, y * 0.11, ROUGH) - 0.5),
      weathered =
        stood(form.buttress, 9, BUTTRESSES) +
        stood(form.panel, 3.5, PANELS) * (1 - 0.4 * down) -
        eaten -
        jointAt(along, down) -
        fallenAt(along, down) +
        bedStands(level, along);
    return leans + rough + worked * weathered;
  }
  return { layBeds, warpAt, partings, standsOut, jointAt, fallenAt, gullyAt, capAt };
}
