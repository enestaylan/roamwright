/**
 * A land's inland waters, cut into its ground: rivers in valleys of their own, and lakes in basins.
 *
 * A river's channel is cut along a smoothed line whose level falls steeply where it leaves the hills and slackly across
 * the plain. Where the land lies lower than its bank the river runs on a levee of its own silt; at its ford the channel
 * shallows; a river into the sea is cut on past its mouth through any beach or bar that stands across it, but no deeper than the
 * sea's own floor beside it, so its channel ends at the shore and leaves no trench in the shallows; and it keeps its floor over
 * the sea until near its mouth, so the sea does not stand in it in pools. Where rivers join or cross (a branch leaving a river,
 * as a delta's arm does), the bank or levee of one never fills the bed of another, whichever is cut first. A lake lies in a shallow basin
 * with a ragged shore; a lake in a quarried pit has a short beach round it and never raises the ground beside it. A river with
 * a `gorge` runs deep in a chasm of its own: the land beside it is raised to a tableland whose rim stands high over the water,
 * its walls fall sheer to the stream, and the tableland falls back to the land over a broad shoulder. A terrain's cells are too
 * coarse for a sheer face, so a world stands a rock face over each wall ({@link riverWalls} gives their feet).
 *
 * A land calls {@link LandWaters.carve} for each point of its bake, after its hills and before its towns; what the waters
 * made of the place (how wet, whose water, silt, mud) is written into the site record the land passes in. Plain
 * arithmetic over seeded noise, the same on a page and in a worker.
 * @module
 */

import { spacedCurve } from '../math/curve.js';
import { lerp, sstep } from '../math/scalar.js';
import { nearestPathPoint, pathBox, pathSections } from './path-field.js';

/**
 * @typedef {object} River
 * @property {number} [inletRise] - Metres above the receiving lake over which raised riverbanks taper into its bed.
 * @property {[number, number][]} pts - Its line from source to mouth, as X/Z points.
 * @property {[number, number]} level - The water's level at its source and at its mouth.
 * @property {{ side: -1 | 1, t: [number, number] }} [dryBank] - A stretch of it (fractions of its length, from source to mouth) whose
 * one bank nobody waters: `side` the side of its line, from source to mouth, as {@link onDryBank} reads it (1 on its right
 * looking downstream in X/Z, -1 on its left), where an open plain's grass runs down to the water.
 * @property {[number, number][]} [marks] - Intermediate [fraction of channel length, water elevation] pairs in increasing fraction order, strictly between the source and mouth. Levels interpolate linearly between marks.
 * @property {number} width - Metres across at its full width.
 * @property {number} depth - Metres its channel is cut under the water.
 * @property {string} [into] - The id of the lake it runs into; the sea when omitted.
 * @property {Gorge} [gorge] - It runs in a chasm: no ford shallows it, no levee or broad valley is shaped beside it.
 * @property {number} [valley] - Metres from its line its valley is shaped over, for a stream in a narrow channel between
 *   cliffs that must not be cut back: {@link LAND_WATERS_SHAPE}'s `reach` when omitted. Not with `gorge`.
 * @property {boolean} [stepEase] - It steps down steeply (over a falls, or down a mountain's flank between bends): its valley's
 *   floor takes the level of all its water round a place, the nearer the more, and not only of the water nearest it. The lip
 *   of a step stands sheer at the water and the valley's side falls over a slope that broadens away from it, broken by rock
 *   where it is steep, so no wall stands straight across the valley, nor where its reaches above and below a bend meet. That
 *   side, and the slope by which a floor held over the land beside it falls to that land, are ledges of rock with level
 *   benches between them ({@link LAND_WATERS_SHAPE}'s `stepLedge`). The bank never stands lower than the water. Not with `gorge`.
 */

/**
 * @typedef {object} Gorge
 * @property {number} rim - Metres the chasm's rim stands over the water; the land lower than that beside it is raised to it.
 * @property {number} walls - Metres from the water's edge to the rim's top: how sheer its walls are.
 * @property {number} shoulder - Metres over which the tableland falls back to the land's own height past the rim.
 * @property {number} [steep] - Metres the walls climb for each metre further out where the land stands higher than the rim
 *   (a gorge through hills): {@link LAND_WATERS_SHAPE}'s `gorgeSteep` when omitted.
 * @property {[number, number]} [shore] - Metres the land must stand over the sea before the tableland begins to raise it, and
 *   is wholly raised: how wide a strand is left at the foot of its sea cliff. {@link LAND_WATERS_SHAPE}'s `gorgeShore` when omitted.
 */

/** @typedef {{ x: number, z: number }} Ford - Where a river is waded: its channel shallows within about 100 m of it. */

/**
 * @typedef {object} Lake
 * @property {string} id - Its name in the land's data.
 * @property {number} x - World X of its middle.
 * @property {number} z - World Z of its middle.
 * @property {number} rx - Radius along X in metres.
 * @property {number} rz - Radius along Z in metres.
 * @property {number} level - The level of its water.
 * @property {number} depth - Metres deep at its middle.
 * @property {number} [ragged] - How far its shore wanders in and out, as a share of its radii, with finer bays on the broad ones.
 * @property {boolean} [bare] - Nothing grows on its shore.
 * @property {boolean} [pit] - It lies in a quarried pit: a beach on the floor, and the wall standing at the water.
 * @property {{ x: number, z: number, r: number, y: number }[]} [shelves] - Raised shelves in a lake bed, including exposed islands.
 * @property {boolean} [reeds] - A pit lake with reed beds: the land's `mudAt` says where their mud lies.
 * @property {boolean} [silt] - A pit lake whose beach is silted.
 */

/** The shape of a land's waters, in metres unless said. */
export const LAND_WATERS_SHAPE = {
  /** How far from a river its valley is shaped. */
  reach: 190,
  /** From a river's bank, how far the rise it runs on stays level where the land lies lower than the bank. */
  levee: 30,
  /** Metres of water over a river's bed at its ford, and at the least anywhere along it. */
  fordDepth: 0.45,
  /** A river into the sea keeps the floor of its channel this far over the sea's level (but never less than `fordDepth` under its
   *  water, where its level has come down nearly to the sea's before its mouth), */
  overSea: 0.4,
  /** until within this far of its mouth (opening from the second, wholly open by the first). */
  mouth: [180, 420],
  /** A river's channel is cut on this far past its mouth into the sea: through ground standing out of the sea there (a beach or
   *  bar across its mouth) down to `fordDepth` under the sea, and never below the sea's floor, */
  pastMouth: 320,
  /** over this far past its mouth rising from its bed to that, so its channel ends at the shore. */
  mouthEase: 60,
  /** Where a river's water, coming down to its mouth, is handed over to the sea's: from where its channel begins to open to the sea
   *  to where the sea's water is wholly its own (`mouth`), as its level comes down to the sea's (metres over it: the sea's by the
   *  first, the river's own by the second) and as its water grows deep (metres: the river's own by the first, the sea's by the
   *  second). The river's ribbon runs on whole over it to its mouth and fades out past it (`rendering/still-water.js`), so the
   *  sea's sheet comes in under the ribbon and its bed shows as the sea's shallows, with no dry ground between them. */
  atSea: { level: [0.1, 0.6], deep: [0.05, 0.4] },
  /** A lake in a pit: metres its beach rises over the water, to where it meets the floor (in its radii), */
  pitBeach: [2.2, 1.3],
  /** and past that, metres it rises a metre out, */
  pitWall: 2,
  /** and over how many metres of the ground's rise past the beach's top the wall is left standing at the water. */
  pitCliff: 2,
  /** How far up its beach a lake's silt is washed. */
  siltUp: 1.3,
  /** Over which a lake's shelf falls to its bed. */
  shelfEdge: 3,
  /** How far a lake's shore wanders in and out, as a share of its radii, unless the lake says. */
  lakeRagged: 0.2,
  /** Of a lake's own raggedness, how far its finer bays reach. */
  fineRagged: 0.6,
  /** A gorge's walls, where the land stands higher than its rim, climb this many metres for each metre further out. */
  gorgeSteep: 1.6,
  /** Metres the land must stand over the sea before a gorge's tableland raises it: the shore itself is never raised, so the
   *  tableland meets the sea in a cliff. */
  gorgeShore: [0.3, 1.5],
  /** Metres past a gorge's rim over which the site's `chasm` falls from 1 to 0 (the rock of the rim's lip). */
  chasmEdge: 3,
  /** Where a river's `stepEase` eases a step, or holds its floor over the land beside it: the metres its floor stands over the
   *  water there, or over the land, from which rock breaks it and at which it is wholly broken; the metres the rock rises and
   *  falls; and the rock's grain, per metre. */
  stepRock: [4, 30, 9, 0.045],
  /** Metres added to every distance where a river's `stepEase` weighs its water round a place, so its nearest points do not
   *  outweigh all the others at its bank. */
  stepNear: 12,
  /** Where a river's `stepEase` holds its floor high over the land beside it, the slope down is broken into ledges: the metres
   *  each ledge drops, the share of each that is a level bench (the rest a scarp of rock), the metres the ledges' lines wander,
   *  the shares of that slope (0 at its top, 1 at its foot) over which the ledges come in and over which they go out again,
   *  and the metres under the bank of the highest water round about over which they come in, so the floor's own meadow keeps a
   *  grassed edge. */
  stepLedge: [10, 0.55, 7, [0.1, 0.3], 0.3, [4, 16]],
  /** Where rivers join or cross, so no levee or bank of one fills another's bed: metres past a river's half-width (the top of
   *  its bank) within which the ground the others leave is held no higher than it left it, and the metres that ground may stand
   *  higher for each metre further out, so where another river's ground stands high over it, it is cut back in a slope. */
  joinBank: [7, 1],
};

/**
 * @typedef {object} LandWaters
 * @property {(land: { rivers: River[], lakes: Lake[], sea: number, fordOf: (river: River) => Ford | Ford[] | undefined }) => void} layOut -
 * Takes a land's rivers and lakes, the sea's level, and where each river is forded: at one place, at several (a river two roads
 * cross), or nowhere.
 * @property {(x: number, z: number, h: number) => number} carve - The ground at a place with the land's lakes and rivers cut
 * into it, `h` the ground without them. Writes into the site record: `wet` (how near water the place is, 0 to 1), `silt`
 * and `mud` (a pit lake's, 0 to 1), `water` (the level of the water that lies there: the sea's unless a lake's or a river's),
 * `toSea` (how far a river's water there is handed over to the sea's, 0 to 1: see `atSea`) and `chasm` (how far the place is
 * inside a gorge, 0 to 1: 1 from the water's edge to the top of its walls, falling to 0 just past the rim, where a world
 * colours bare rock and grows nothing).
 * @property {{ lake: number }} found - Of the place last carved: the level of the lake it lies in, or -Infinity.
 * @property {(x: number, z: number, reach: number) => number} bankDistance - Metres from a place to the nearest river's bank within `reach` of its middle; Infinity beyond.
 * @property {(x: number, z: number, reach: number) => boolean} onDryBank - Whether the nearest river within `reach` of a place has it on a stretch's bank nobody waters (its `dryBank`).
 * @property {(x: number, z: number) => number} watersideAt - How near water a place is, 0 to 1: the banks of the rivers and the shores of the lakes (not of a bare one).
 * @property {(channel: object, x: number, z: number) => number} levelAt - The level of a river's water at the point of its line nearest (x, z).
 * @property {object[]} channels - The rivers laid out, each with its smoothed `line`, its `level(t)` along it (0 source, 1 mouth), its `mouth`, and `mouthT`, how far along its `line` (which runs on past the mouth into a sea) the mouth lies.
 */

/**
 * Make a land's waters.
 * @param {object} options
 * @param {(x: number, z: number, channel: number) => number} options.vnoise - Seeded value noise, 0 to 1.
 * @param {{ wet: number, silt: number, mud: number, water: number, toSea: number, chasm: number }} options.site - The record of the place the land is working out, which the waters write into.
 * @param {(lake: Lake, x: number, z: number, h: number) => number} [options.mudAt] - How far a place by a lake with `reeds` is their mud, 0 to 1.
 * @param {Partial<typeof LAND_WATERS_SHAPE>} [options.shape] - Changes to {@link LAND_WATERS_SHAPE}.
 * @returns {LandWaters}
 */
export function createLandWaters({ vnoise, site, mudAt = () => 0, shape = {} }) {
  const {
    reach: REACH,
    levee: LEVEE,
    fordDepth: FORD_DEPTH,
    overSea: OVER_SEA,
    mouth: MOUTH,
    pastMouth: PAST_MOUTH,
    mouthEase: MOUTH_EASE,
    atSea: AT_SEA,
    pitBeach: PIT_BEACH,
    pitWall: PIT_WALL,
    pitCliff: PIT_CLIFF,
    siltUp: SILT_UP,
    shelfEdge: SHELF_EDGE,
    lakeRagged: LAKE_RAGGED,
    fineRagged: FINE_RAGGED,
    gorgeSteep: GORGE_STEEP,
    gorgeShore: GORGE_SHORE,
    chasmEdge: CHASM_EDGE,
    stepRock: STEP_ROCK,
    stepNear: STEP_NEAR,
    stepLedge: STEP_LEDGE,
    joinBank: JOIN_BANK,
  } = { ...LAND_WATERS_SHAPE, ...shape };
  const near = { d: 0, t: 0, side: 1 }, // the nearest point of the path last asked about
    weighed = { top: 0 }, // the highest water round the place easedLevel last weighed
    cutting = { hw: 0 }, // the half-width of the river cutBy last cut, where it cut
    channels = [], // the rivers laid out
    found = { lake: -Infinity };
  let lakes = [], // the land's inland waters
    madeBy = new Float64Array(0), // of the rivers that reached the place being carved, in turn, the ground each left there,
    pastBank = new Float64Array(0), //  and the metres the place lies past the top of its bank (JOIN_BANK), 0 within it
    SEA = 0,
    fordOf = null;

  // A river as the ground reads it: the channel is cut along a smoothed line.
  function channel(r) {
    const line = spacedCurve(r.pts, r.marks?.length ? 8 : 40),
      mouth = line[line.length - 1],
      upstream = line.length; // the points of the river itself, before its cut past the mouth
    // a river into the sea is cut on past its mouth, through the beach, so none stands across it
    let pastStep = 0; // metres between the points of the cut past its mouth
    if (!r.into) {
      const [ax, az] = line[line.length - 2];
      pastStep = Math.hypot(mouth[0] - ax, mouth[1] - az);
      for (let k = 1; k * pastStep <= PAST_MOUTH; k++) line.push([mouth[0] + (mouth[0] - ax) * k, mouth[1] + (mouth[1] - az) * k]);
    }
    const levels = r.marks?.length ? [[0, r.level[0]], ...r.marks, [1, r.level[1]]] : null;
    const n = line.length,
      level = levels
        ? t => {
            for (let i = 1; i < levels.length; i++) {
              const [end, low] = levels[i];
              if (t > end) continue;
              const [start, high] = levels[i - 1];
              return lerp(high, low, (t - start) / (end - start));
            }
            return r.level[1];
          }
        : t => lerp(r.level[0], r.level[1], 1 - (1 - t) ** 2), // steep where it leaves the hills, slack across the plain
      fords = r.gorge ? [] : [fordOf(r) ?? []].flat(), // a chasm is bridged, never waded
      // how far from its line the river shapes the land: a gorge's tableland reaches out past its walls over its shoulder
      reach = r.gorge ? Math.max(REACH, r.width * 0.5 + r.gorge.walls + r.gorge.shoulder) : (r.valley ?? REACH);
    // where along the line (0 source, 1 the end of the cut) the mouth lies, and its metres from source to mouth
    const mouthT = (upstream - 1) / (n - 1);
    // a river that steps down keeps the level of each point of its line (`pointLevels`), past its mouth the mouth's
    const pointLevels = r.stepEase ? Float64Array.from(line, (_, i) => level(Math.min(1, i / (upstream - 1)))) : null;
    return { ...r, line, n, box: pathBox(line), sections: pathSections(line), level, pointLevels, fords, mouth, mouthT, pastStep, reach };
  }
  // The lowest a river into the sea leaves the ground `h` at the place `near` last found, past its mouth: from its bed at the
  // mouth rising over MOUTH_EASE metres to FORD_DEPTH under the sea where the ground stands out of it, and to the sea's own floor
  // where that lies lower, so its channel ends at the shore. Short of its mouth, or for a river into a lake, no least.
  function leastPastMouth(c, h) {
    if (c.into || near.t <= c.mouthT) return -Infinity;
    const past = (near.t - c.mouthT) * (c.n - 1) * c.pastStep,
      floor = Math.min(h, SEA - FORD_DEPTH);
    return Math.min(h, lerp(c.level(1) - c.depth, floor, sstep(0, MOUTH_EASE, past)));
  }
  // How far a river is forded at (x, z): 1 within 30 m of one of its fords, falling to 0 at 120 m.
  function fordedAt(c, x, z) {
    let most = 0;
    for (let i = 0; i < c.fords.length; i++) most = Math.max(most, sstep(120, 30, Math.hypot(x - c.fords[i].x, z - c.fords[i].z)));
    return most;
  }
  // How far a river into the sea has opened to it at (x, z), whose nearest point of the line is `t` along it: 0 upstream, 1
  // within MOUTH[0] metres of its mouth and anywhere along the cut past it (else the far end of the cut, more than MOUTH[1]
  // from the mouth, would raise its banks out of the sea's floor as a bar).
  function openToSea(c, x, z, t) {
    if (c.into) return 0;
    return t > c.mouthT ? 1 : sstep(MOUTH[1], MOUTH[0], Math.hypot(x - c.mouth[0], z - c.mouth[1]));
  }

  // The level a river with `stepEase` gives its valley's floor at (x, z): the level of its water within its reach, each point
  // of its line weighed by the inverse fourth power of its distance (and `STEP_NEAR` metres more), so a step in it, or its
  // reaches either side of a bend, are eased over a slope that broadens away from the water. `weighed.top` is left at the highest
  // of those levels.
  function easedLevel(c, x, z) {
    const far2 = c.reach * c.reach;
    let sum = 0,
      weight = 0;
    weighed.top = -Infinity;
    for (let i = 0; i < c.n; i++) {
      const dx = c.line[i][0] - x,
        dz = c.line[i][1] - z,
        d2 = dx * dx + dz * dz;
      if (d2 > far2) continue;
      const w = 1 / (d2 + STEP_NEAR * STEP_NEAR) ** 2;
      sum += w * c.pointLevels[i];
      weight += w;
      weighed.top = Math.max(weighed.top, c.pointLevels[i]);
    }
    return sum / weight;
  }

  function layOut(land) {
    SEA = land.sea;
    fordOf = land.fordOf;
    lakes = land.lakes;
    channels.length = 0;
    channels.push(...land.rivers.map(channel));
    madeBy = new Float64Array(channels.length);
    pastBank = new Float64Array(channels.length);
  }
  function carve(x, z, h) {
    let lakeLevel = -Infinity; // the level of the lake the place lies in, if it lies in one
    site.wet = site.silt = site.mud = site.chasm = 0;
    site.water = SEA;
    site.toSea = 0;
    for (let i = 0; i < lakes.length; i++) {
      // a lake lies in a shallow basin
      const K = lakes[i],
        kFar = Math.hypot((x - K.x) / K.rx, (z - K.z) / K.rz),
        ragged = K.ragged ?? LAKE_RAGGED,
        // its ragged shore, worked out only near it: broad bays and points, and for a lake that names its own (`ragged`) finer ones on them
        kr =
          kFar < 2.2
            ? kFar *
              (1 -
                ragged / 2 +
                ragged * vnoise(x * 0.008, z * 0.008, 306) +
                (K.ragged ?? 0) * FINE_RAGGED * (vnoise(x * 0.03, z * 0.03, 307) - 0.5))
            : kFar;
      if (K.pit) {
        // a lake in a quarried pit: a basin sunk into the floor with a short beach of silt round it, where it meets the wall lapping
        // at its foot as a cliff, and never raising the ground round it
        if (kr < PIT_BEACH[1] + 1) {
          let basin =
            K.level -
            K.depth * sstep(1, 0.45, kr) +
            PIT_BEACH[0] * sstep(1, PIT_BEACH[1], kr) +
            Math.max(0, kr - PIT_BEACH[1]) * K.rz * PIT_WALL;
          for (const s of K.shelves ?? [])
            basin = lerp(basin, Math.max(basin, s.y), sstep(s.r + SHELF_EDGE, s.r, Math.hypot(x - s.x, z - s.z)));
          const lapped = Math.min(h, basin);
          h = kr < 1 ? lapped : lerp(lapped, h, sstep(K.level + PIT_BEACH[0], K.level + PIT_BEACH[0] + PIT_CLIFF, h)); // a beach only on the floor
        }
        if (K.reeds && kr < PIT_BEACH[1] + 0.1) site.mud = mudAt(K, x, z, h);
        if (K.silt)
          site.silt = Math.max(site.silt, sstep(K.level + SILT_UP, K.level - 0.3, h) * sstep(PIT_BEACH[1] + 0.3, PIT_BEACH[1], kr));
        if (kr < 1.25) site.water = K.level;
      } else if (kr < 1.9) {
        h = lerp(K.level - K.depth * sstep(1, 0.45, kr), Math.max(h, K.level + 1.2), sstep(0.96, 1.9, kr));
        for (const shelf of K.shelves ?? []) {
          const d = Math.hypot(x - shelf.x, z - shelf.z);
          h = lerp(h, Math.max(h, shelf.y), sstep(shelf.r + SHELF_EDGE, shelf.r * 0.45, d));
        }
        if (!K.bare) site.wet = Math.max(site.wet, sstep(1.7, 1.05, kr));
        if (kr < 1.25) site.water = K.level;
      }
      if (kr < 1) lakeLevel = K.level;
    }
    // each channel cuts in turn; where several reach the place, what each left there is kept to hold the others to it after
    let reached = 0;
    for (const c of channels) {
      if (!nearestPathPoint(c, x, z, c.reach, near)) continue;
      h = cutBy(c, x, z, h, lakeLevel);
      madeBy[reached] = h;
      pastBank[reached] = Math.max(0, near.d - cutting.hw - JOIN_BANK[0]);
      reached++;
    }
    // where channels join or cross, the bank or levee of one never fills the bed of another, whichever cut first: in each one's
    // bed the ground stands no higher than that one left it (a branch leaving a river's line, or a river crossing another), and
    // past its bank no higher than a slope rising from what it left
    if (reached > 1) for (let i = 0; i < reached; i++) h = Math.min(h, madeBy[i] + JOIN_BANK[1] * pastBank[i]);
    found.lake = lakeLevel;
    return h;
  }
  // The ground a river leaves at (x, z), where `near` has found the nearest point of its line, given the ground `h` before it
  // and the level of the lake the place lies in; writes what its water makes of the place into the site record, and its
  // half-width there into `cutting`.
  function cutBy(c, x, z, h, lakeLevel) {
    const least = leastPastMouth(c, h);
    // its level and width are the river's own, from its source (0) to its mouth (1), as its water's ribbon reads them; along the cut
    // past its mouth its level is the mouth's
    const along = Math.min(1, near.t / c.mouthT),
      L = c.level(along),
      hw = c.width * 0.5 * (0.35 + 0.65 * sstep(0, 0.4, along)),
      ford = fordedAt(c, x, z),
      open = openToSea(c, x, z, near.t),
      bed = Math.max(
        L - lerp(c.depth, FORD_DEPTH, ford),
        c.into ? -Infinity : Math.min(L - FORD_DEPTH, c.level(1) + OVER_SEA - (OVER_SEA + c.depth) * open),
      ),
      bank = L + 0.9;
    cutting.hw = hw;
    if (c.gorge) return Math.max(gorgeAt(c, h, L, hw, bed, bank, open, lakeLevel), least);
    // a step in a river with `stepEase` is eased over its valley's side, which is broken by rock where the step is steep
    let side = bank,
      top = bank,
      stepped = 0; // how far the place lies beside a step of the river rather than beside its water's own level
    if (c.stepEase) {
      // at the water never lower than the water itself, so the lip holds it; further out lower above a step as well as below it
      const mean = easedLevel(c, x, z);
      top = weighed.top + 0.9;
      const eased = lerp(Math.max(L, mean), mean, sstep(hw + 7, hw + 40, near.d)),
        rock = sstep(STEP_ROCK[0], STEP_ROCK[1], Math.abs(eased - L)) * sstep(hw, hw + 7, near.d);
      side = eased + 0.9 + rock * STEP_ROCK[2] * (vnoise(x * STEP_ROCK[3], z * STEP_ROCK[3], 309) - 0.5);
      stepped = sstep(STEP_ROCK[0], STEP_ROCK[1], Math.abs(eased - L)) * sstep(hw + 4, hw + 12, near.d);
    }
    // where the land lies lower than a river's bank (below the hills it comes out of), the river runs on a rise of its own
    // silt, which falls away to the land on either side
    const cut = lerp(bed, side, sstep(hw * 0.7, hw + 7, near.d)),
      falls = sstep(hw + LEVEE, c.reach - 20, near.d) * sstep(SEA + 0.5, SEA + 2.5, h); // not where the land is the sea's floor: there its bank is the shore
    const beside = h < side ? lerp(side, h, falls) : h;
    let carved = lerp(cut, beside, sstep(hw + 7, c.reach - 20, near.d));
    // a river that steps down eases the step over its valley's side, and holds its floor high over the land beside it, on
    // slopes of broken rock, not smooth banks: ledges of rock with benches between them, their lines wandering, and the rock
    // rough on them
    if (c.stepEase) {
      const high = sstep(STEP_ROCK[0], STEP_ROCK[1], carved - h),
        [drop, bench, wander, inAt, outAt, under] = STEP_LEDGE,
        ledged =
          Math.max(stepped, high * sstep(inAt[0], inAt[1], falls)) * sstep(1, 1 - outAt, falls) * sstep(under[0], under[1], top - carved),
        warp = wander * (vnoise(x * STEP_ROCK[3] * 0.5, z * STEP_ROCK[3] * 0.5, 312) - 0.5),
        q = (carved + warp) / drop,
        ledge = (Math.floor(q) + sstep(bench, 1, q - Math.floor(q))) * drop - warp;
      carved +=
        ledged * (ledge - carved) +
        high *
          4 *
          falls *
          (1 - falls) *
          STEP_ROCK[2] *
          (vnoise(x * STEP_ROCK[3], z * STEP_ROCK[3], 310) + 0.5 * vnoise(x * STEP_ROCK[3] * 2.3, z * STEP_ROCK[3] * 2.3, 311) - 0.75);
    }
    // in the lake or the sea its channel runs on into the floor, under the water, so no sill of the shore stands across its mouth
    if (L <= lakeLevel + 0.5 || open > 0.5) return Math.min(h, Math.max(carved, least));
    // An alluvial inlet loses its raised banks as the current spreads into the lake.
    h = c.inletRise && c.into ? lerp(Math.min(h, carved), carved, sstep(0.5, c.inletRise, L - c.level(1))) : carved;
    site.wet = Math.max(site.wet, sstep(hw + Math.min(120, c.reach - 4), hw + 12, near.d)); // no further than its valley
    if (near.d < hw + 10) {
      site.water = L;
      // a river into the sea, come down nearly to its level, is handed over to the sea's water
      site.toSea =
        Math.min(1, open * 2) * sstep(SEA + AT_SEA.level[1], SEA + AT_SEA.level[0], L) * sstep(AT_SEA.deep[0], AT_SEA.deep[1], L - h);
    }
    return h;
  }
  // The ground at the place `near` last found by a gorge's river: the tableland raised to the rim beside it, its walls falling
  // sheer from the rim to the water's edge (and on up as steep rock where the land stands higher), the channel's bed under its
  // water. `h` is the ground without the river; L, hw, bed and bank are the river's level, half-width, bed and bank there.
  function gorgeAt(c, h, L, hw, bed, bank, open, lakeLevel) {
    const G = c.gorge,
      rim = L + G.rim,
      top = hw + G.walls, // metres from the line to the rim's top
      shore = G.shore ?? GORGE_SHORE,
      raised = h + Math.max(0, rim - h) * sstep(SEA + shore[0], SEA + shore[1], h) * sstep(top + G.shoulder, top, near.d),
      wall =
        near.d < hw
          ? lerp(bed, bank, sstep(hw * 0.75, hw, near.d))
          : bank + (rim - bank) * sstep(hw, top, near.d) + Math.max(0, near.d - top) * (G.steep ?? GORGE_STEEP),
      carved = Math.min(raised, wall);
    // its walls are the chasm to its mouth, on the strand at their foot too; past the mouth its cut runs on under the sea
    if (near.t <= c.mouthT) site.chasm = Math.max(site.chasm, sstep(top + CHASM_EDGE, top, near.d));
    // in the lake or the sea its channel runs on into the floor; near its mouth its walls and rim run on to the shore, the
    // tableland falling to the sea only where the ground itself does (so a chasm meets the sea in cliffs, not a valley)
    if (L <= lakeLevel + 0.5 || (open > 0.5 && h < SEA + shore[0])) return Math.min(h, carved);
    site.wet = Math.max(site.wet, sstep(top, hw, near.d)); // only its own walls are damp: the rim's land is as dry as any
    if (near.d < hw + 10) {
      site.water = L;
      site.toSea =
        Math.min(1, open * 2) * sstep(SEA + AT_SEA.level[1], SEA + AT_SEA.level[0], L) * sstep(AT_SEA.deep[0], AT_SEA.deep[1], L - carved);
    }
    return carved;
  }
  // Metres from (x, z) to the nearest river's bank, of those within `reach` of their middles.
  function bankDistance(x, z, reach) {
    let d = Infinity;
    for (const c of channels) if (nearestPathPoint(c, x, z, reach, near)) d = Math.min(d, near.d - c.width * 0.5);
    return d;
  }
  function onDryBank(x, z, reach) {
    if (!channels.some(c => c.dryBank)) return false;
    let best = Infinity,
      dry = false;
    for (const c of channels)
      if (nearestPathPoint(c, x, z, reach, near) && near.d < best) {
        best = near.d;
        const D = c.dryBank;
        dry = !!D && near.side === D.side && near.t >= D.t[0] && near.t <= D.t[1];
      }
    return dry;
  }
  // How near water a place is, 0..1: the banks of the rivers and the shores of the lakes (not of a bare one, where nothing grows).
  function watersideAt(x, z) {
    let wet = 0;
    for (const K of lakes) if (!K.bare) wet = Math.max(wet, sstep(1.7, 1.05, Math.hypot((x - K.x) / K.rx, (z - K.z) / K.rz)));
    for (const c of channels)
      if (nearestPathPoint(c, x, z, REACH, near)) {
        const hw = c.width * 0.5;
        // a gorge's rim is dry land: only the water's foot is waterside
        wet = Math.max(wet, c.gorge ? sstep(hw + c.gorge.walls, hw, near.d) : sstep(hw + Math.min(120, c.reach - 4), hw + 12, near.d));
      }
    return wet;
  }
  // The level of a river's water at the point of its line nearest (x, z), wherever that is.
  function levelAt(c, x, z) {
    nearestPathPoint(c, x, z, Infinity, near);
    return c.level(Math.min(1, near.t / c.mouthT));
  }
  return { layOut, carve, found, bankDistance, onDryBank, watersideAt, levelAt, channels };
}

/**
 * The feet of a river's two walls, `off` metres either side of its line from its source to its mouth, each running with the
 * river's water on its left (as {@link module:geometry/shore-cliff}'s `buildShoreCliff` takes a shore: the sea on the line's
 * left looking down with x east and z south). A world stands a rock face on each, reading the river's level along it
 * ({@link LandWaters}'s `levelAt`).
 * @param {{ line: [number, number][], mouthT: number }} channel - A river laid out ({@link LandWaters}'s `channels`).
 * @param {number} off - Metres from the river's line to each wall's foot.
 * @returns {[number, number][][]} The two walls' feet.
 */
export function riverWalls(channel, off) {
  const { line } = channel,
    last = Math.round(channel.mouthT * (line.length - 1)), // the mouth: the cut on past it into the sea has no walls
    side = [],
    across = [];
  for (let i = 0; i <= last; i++) {
    const [ax, az] = line[Math.max(0, i - 1)],
      [bx, bz] = line[Math.min(last, i + 1)],
      len = Math.hypot(bx - ax, bz - az) || 1;
    across.push([-(bz - az) / len, (bx - ax) / len]); // the way to the wall on the line's right, whose water lies on its left
  }
  for (const sign of [1, -1]) {
    const wall = [];
    for (let i = 0; i <= last; i++) wall.push([line[i][0] + across[i][0] * off * sign, line[i][1] + across[i][1] * off * sign]);
    side.push(sign > 0 ? wall : wall.reverse()); // the far wall runs back upstream, so its water too is on its left
  }
  return side;
}
