import { sstep } from '../math/scalar.js';

/**
 * The irrigated fields round a walled city or along a river, in metres and radians: where they begin outside the walls and are
 * whole, where they thin out and are gone, and the wander on that; the strip a river carries and the land's own grid it is laid
 * by; the seeds of a city's fields; a block of parcels (split into one to three strips along the wall); a canal and its verge;
 * how far into the fading edge a parcel must lie to be worked; the wander that bends the parcels' lines; what lies between the
 * parcels (the dry bund, a canal's water, its dug bank and its weedy verge); a date grove's palms; a garden's beds; and the uses
 * of a parcel with their shares and how far the season's work has got across each.
 */
export const IRRIGATED_FIELDS = Object.freeze({
  from: [150, 220],
  reach: [650, 950],
  wanderReach: 160,
  wanderSpan: 250,
  wanderSeed: 951,
  river: [140, 420],
  riverYaw: 0.42,
  riverSeed: 990,
  citySeed: [960, 7],
  cell: [44, 118],
  canal: [7, 2.5],
  canalRun: 5,
  keep: [0.08, 0.84, 0.04],
  bend: [7, 60],
  edge: 0.35,
  net: [0.2, 0.45],
  bund: 0.34,
  water: 0.85,
  bank: 1.7,
  verge: 4.2,
  palmPitch: 8.5,
  palmRoom: 2.2,
  bed: 1.5,
  bedRun: 9,
  furrow: 0.11,
  bedBare: 0.2,
  bedSeed: [7, 8],
  frameReach: 1600,
  /** What a parcel is put to, each as likely as its share. */
  uses: [
    ['crop', 0.3], //   barley or wheat, green
    ['ripe', 0.14], //  grain gone gold
    ['tilled', 0.2], // ploughed and watered, dark
    ['garden', 0.16], // beans, onions, melons in beds
    ['grove', 0.12], // the ground of a date grove, shaded and littered
    ['stubble', 0.08], // reaped
  ],
  /** How far the season's work has got across a parcel, by its use, as [share of such parcels left whole, least, most of the rest
   *  done]: reaping in ripe grain, ploughing on tilled ground (the rest of which lies under last year's stubble). */
  progress: { ripe: [0.55, 0.2, 0.75], tilled: [0.7, 0.3, 0.8] },
  /** Metres inside (or, negative, short of) the season's work where the whole parcel is done (or none of it). */
  done: 99,
});

/**
 * The worked ground of an irrigated plain: parcels in long strips square to a city's walls (or, by a river, to the land's own
 * grid), bent by a slow wander so their edges never run ruler-straight, told apart by what each is put to, with a canal at the end
 * of each row. Plain arithmetic over the caller's noise and hash, for the bake on the page or on a worker; what the ground's
 * shader draws is worked out again per pixel by `irrigated-field-surface.js` from the same numbers.
 *
 * @param {object} readers
 * @param {(x: number, z: number, seed: number) => number} readers.noise - Seeded value noise (`createNoise`), the wander.
 * @param {(ix: number, iz: number, seed: number) => number} readers.hash - Seeded coordinate hash (`createHash`), the parcels' draws.
 * @param {Partial<typeof IRRIGATED_FIELDS>} [readers.shape] - Changes to {@link IRRIGATED_FIELDS}; the shader must be given the same.
 * @returns {{ field: object, fieldsAt: Function, workOn: Function, gardenBed: Function, planToLand: Function, palmSquares: Function,
 *   useAt: [string, number][] }} `field`: what `fieldsAt` found at the point it was last asked about (its reach, use, tone, canals,
 *   the season's work and the plan's axes); `useAt`: each use with the cumulative share up to and including it.
 */
export function createIrrigatedFields({ noise: vnoise, hash: hash2, shape = {} }) {
  const {
    from: FROM,
    reach: REACH,
    wanderReach: WANDER_REACH,
    wanderSpan: WANDER_SPAN,
    wanderSeed: WANDER_SEED,
    river: RIVER,
    riverYaw: RIVER_YAW,
    riverSeed: RIVER_SEED,
    citySeed: CITY_SEED,
    cell: CELL,
    canal: CANAL,
    canalRun: CANAL_RUN,
    keep: KEEP,
    bend: BEND,
    edge: EDGE,
    net: NET,
    palmPitch: PALM_PITCH,
    palmRoom: PALM_ROOM,
    bed: BED,
    bedRun: BED_RUN,
    furrow: FURROW,
    bedSeed: BED_SEED,
    frameReach: FRAME_REACH,
    verge: VERGE,
    uses: USES,
    progress: PROGRESS,
    done: DONE,
  } = { ...IRRIGATED_FIELDS, ...shape };
  const USE_AT = [];
  {
    let sum = 0;
    for (const [name, share] of USES) USE_AT.push([name, (sum += share)]);
  }

  // What `fieldsAt` found at the point it was last asked about.
  const field = {
    best: 0, // how far the place lies within reach of a city's or a river's fields, 0..1, whatever its parcel
    k: 0, // how far the place is worked ground, 0..1: its parcel's, where the fields fade out a parcel at a time
    net: 0, // how far the bunds and canals between the parcels run here, 0..1, worked or fallow
    use: 'crop', // the parcel's use (uses)
    tone: 0, // 0..1, the parcel's own cast within its use
    canal: 0, // 0..1, in a canal and on its verge
    keep: 0,
    seed: 0, // the seed of the frame the parcel is laid out in, and the parcel's own two numbers in it
    id: 0,
    row: 0,
    a: 0, // the point on the bent plan, in metres: along the wall, and out from it (the parcel's rows run out)
    b: 0,
    frameA: 0, // the same point in its frame, before the plan's bend
    frameB: 0,
    width: 0, // metres across the parcel, and how far across it the point lies
    across: 0,
    edge: 0, // metres to the parcel's nearer side, to its nearer end, and to the middle of the nearest canal (Infinity where none is near)
    end: 0,
    water: 0,
    lateral: false, // whether a canal runs along the parcel's nearer end
    work: 0, // metres inside the part of the parcel the season's work has reached (negative: not reached)
    axes: [1, 0, 0, 1], // the plan's two axes on the land: metres of x and z to a metre along the wall, and to a metre out
  };

  // How far the plan lies from the point (a, b) of the frame seeded `seed`, along either axis: the slow wander that bends every line.
  const bend = (a, b, seed) => (vnoise(a / BEND[1], b / BEND[1], seed) - 0.5) * 2 * BEND[0];
  // The parcel under the point (a, b) of a frame (a along the wall or grid, b out from it), with its sides, ends and canals.
  function parcel(a, b, seed) {
    const wa = a + bend(a, b, seed),
      wb = b + bend(a, b, seed + 1),
      ci = Math.floor(wa / CELL[0]),
      cj = Math.floor(wb / CELL[1]),
      fa = wa / CELL[0] - ci,
      fb = wb / CELL[1] - cj,
      strips = 1 + Math.min(2, Math.floor(hash2(ci, cj, seed + 2) * 3)),
      si = Math.min(strips - 1, Math.floor(fa * strips)),
      id = ci * 3 + si,
      pick = hash2(id, cj, seed + 3),
      width = CELL[0] / strips,
      fs = fa * strips - si;
    let use = USE_AT[USE_AT.length - 1][0];
    for (const [name, at] of USE_AT)
      if (pick < at) {
        use = name;
        break;
      }
    field.use = use;
    field.tone = hash2(id, cj, seed + 4);
    field.keep = KEEP[0] + KEEP[1] * hash2(id, cj, seed + 5);
    field.seed = seed;
    field.id = id;
    field.row = cj;
    field.a = wa;
    field.b = wb;
    field.frameA = a;
    field.frameB = b;
    field.width = width;
    field.across = fs * width;
    field.edge = Math.min(fs, 1 - fs) * width;
    field.end = Math.min(fb, 1 - fb) * CELL[1];
    // water comes down a feeder canal between two runs of blocks, and from it along every other row's end, a run's rows turn
    // about with the next run's: every parcel has a canal at one end, and no canal runs the breadth of the fields
    const run = Math.floor(ci / CANAL_RUN),
      inRun = ci - run * CANAL_RUN,
      feeder = inRun === 0 ? fa * CELL[0] : inRun === CANAL_RUN - 1 ? (1 - fa) * CELL[0] : Infinity;
    field.lateral = ((run + (fb < 0.5 ? cj : cj + 1)) & 1) === 0;
    field.water = Math.min(field.lateral ? field.end : Infinity, feeder);
    field.canal = sstep(CANAL[0], CANAL[1], field.water);
    const progress = PROGRESS[use],
      done = hash2(id, cj, seed + 6);
    if (!progress) field.work = use === 'stubble' ? DONE : -DONE;
    else if (done < progress[0]) field.work = use === 'tilled' ? DONE : -DONE;
    else field.work = (progress[1] + ((progress[2] - progress[1]) * (done - progress[0])) / (1 - progress[0])) * width - field.across;
  }

  function setAxes(ax, az, bx, bz) {
    const axes = field.axes;
    axes[0] = ax;
    axes[1] = az;
    axes[2] = bx;
    axes[3] = bz;
  }
  /**
   * The worked ground at (x, z), into `field`. A frame is a city's: `{ x, z, yaw, plan: { half, depth, fieldsFrom?, fieldsReach? },
   * u(x, z), v(x, z) }`, its middle, facing and its plan's half width and depth, and the metres along its wall and out from it at a
   * point. A plan's optional `fieldsFrom` ([metres, metres] out from its walls) is where its fields begin and are whole, in place
   * of the shape's `from`: a town with gardens up to its walls. Its optional `fieldsReach` ([metres, metres] out from its walls)
   * is where its fields begin to thin and end, in place of the shape's `reach`, scaling the edge wander in step: an inland town on
   * an arid plain whose fields do not reach as far out as a great port's.
   *
   * @param {number} x - Metres.
   * @param {number} z - Metres.
   * @param {object[]} frames - The cities' frames.
   * @param {number} riverD - Metres from the nearest river's bank, Infinity where none is near.
   * @param {boolean} [grid=false] - Whether the land lays fields of its own where no city's or river's reach: there they run on the
   *   rivers' grid, wholly in reach, and the land says how far each place is worked (`workOn`'s `could`), as about its farms.
   * @returns {object} `field`.
   */
  function fieldsAt(x, z, frames, riverD, grid = false) {
    field.k = field.best = field.net = 0;
    let best = 0,
      a = 0,
      b = 0,
      seed = 0;
    const wander = (vnoise(x / WANDER_SPAN, z / WANDER_SPAN, WANDER_SEED) - 0.5) * 2 * WANDER_REACH;
    for (let i = 0; i < frames.length; i++) {
      const f = frames[i],
        p = f.plan,
        reach = p.fieldsReach ?? REACH, // a town on an arid plain says how far its fields reach out from its walls
        reachScale = reach[1] / REACH[1],
        far = p.half + p.depth + Math.max(FRAME_REACH, reach[1] + WANDER_REACH * reachScale);
      if (Math.abs(x - f.x) > far || Math.abs(z - f.z) > far) continue;
      const u = f.u(x, z),
        v = f.v(x, z),
        out = Math.max(Math.abs(u) - p.half, v - p.depth, -v), // metres outside its walls
        from = p.fieldsFrom ?? FROM, // a town whose gardens come closer to its walls says how close
        w = wander * reachScale,
        k = sstep(from[0], from[1], out) * sstep(reach[1] + w, reach[0] + w, out);
      if (k > best) {
        best = k;
        // square to the nearest wall: along it, and out from it
        const side = Math.abs(u) - p.half > v - p.depth,
          c = Math.cos(f.yaw),
          s = Math.sin(f.yaw),
          su = Math.sign(u);
        a = side ? v : u;
        b = side ? Math.abs(u) : v;
        seed = CITY_SEED[0] + i * CITY_SEED[1];
        // a metre of u is (c, -s) on the land, and a metre of v (-s, -c)
        if (side) setAxes(-s, -c, su * c, -su * s);
        else setAxes(c, -s, -s, -c);
      }
    }
    const river = riverD < RIVER[1] + WANDER_REACH ? sstep(RIVER[1] + wander * 0.5, RIVER[0], riverD) : 0;
    if (river > best || (grid && best <= 0)) {
      best = Math.max(river, grid && best <= 0 ? 1 : 0);
      const c = Math.cos(RIVER_YAW),
        s = Math.sin(RIVER_YAW);
      a = x * c - z * s;
      b = x * s + z * c;
      seed = RIVER_SEED;
      setAxes(c, -s, s, c);
    }
    if (best <= 0) return field;
    parcel(a, b, seed);
    field.best = best;
    workOn(1);
    return field;
  }
  /**
   * How far the parcel `fieldsAt` found is worked, where the land says the place could be worked `could` of the way (0..1): into
   * `field.k`, and `field.net` for the bunds and canals. A parcel far enough within the fields' reach is worked, one too far out is
   * not, so the fields' edge is ragged by parcels; and what the land takes of a place (a shore, a town's ground, a scene's) takes
   * the parcels there one at a time too, before the last thin away.
   */
  function workOn(could) {
    const reach = field.best * could,
      whole = sstep(0, EDGE, could);
    field.k = sstep(field.keep - KEEP[2], field.keep + KEEP[2], reach) * whole;
    field.net = Math.max(field.k, sstep(NET[0], NET[1], reach) * whole);
    return field.k;
  }
  /**
   * The garden bed under the point `fieldsAt` was last asked about, in a garden: what its run there is sown with, 0..1 (under
   * `bedBare`: left bare), or -1 in the furrow between two beds. The ground's shader has the same beds.
   */
  function gardenBed() {
    const at = -field.a / BED + field.tone * 7,
      bed = Math.floor(at),
      inBed = at - bed;
    if (Math.min(inBed, 1 - inBed) < FURROW) return -1;
    return hash2(bed, Math.floor(field.b / BED_RUN + hash2(bed, 0, field.seed + BED_SEED[0]) * 7), field.seed + BED_SEED[1]);
  }
  /**
   * The point of the land under the point (a, b) of the bent plan, for a point in the same city's (or river's) fields and on the
   * same side of it as the one `fieldsAt` was last asked about, (x, z): the bend undone by a few fixed-point steps, then along the
   * plan's axes.
   */
  function planToLand(a, b, x, z, out) {
    let fa = a,
      fb = b;
    for (let step = 0; step < 5; step++) {
      const da = bend(fa, fb, field.seed),
        db = bend(fa, fb, field.seed + 1);
      fa = a - da;
      fb = b - db;
    }
    const [ax, az, bx, bz] = field.axes;
    out[0] = x + (fa - field.frameA) * ax + (fb - field.frameB) * bx;
    out[1] = z + (fa - field.frameA) * az + (fb - field.frameB) * bz;
    return out;
  }
  /**
   * The squares of a grove's rows that lie in the parcel `fieldsAt` was last asked about, as the whole numbers of the first and the
   * one past the last along each axis of the plan: [a from, a to, b from, b to]. A square's middle, where its palm stands, is
   * (its number + 0.5) * `palmPitch`; only squares whose palm keeps `palmRoom` from the parcel's sides and the verge at its ends.
   */
  function palmSquares(out) {
    const a0 = field.a - field.across,
      b0 = field.row * CELL[1],
      first = from => Math.ceil(from / PALM_PITCH - 0.5),
      past = to => Math.floor(to / PALM_PITCH - 0.5) + 1;
    out[0] = first(a0 + PALM_ROOM);
    out[1] = past(a0 + field.width - PALM_ROOM);
    out[2] = first(b0 + VERGE + PALM_ROOM);
    out[3] = past(b0 + CELL[1] - VERGE - PALM_ROOM);
    return out;
  }

  return { field, fieldsAt, workOn, gardenBed, planToLand, palmSquares, useAt: USE_AT };
}
