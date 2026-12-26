/**
 * A dried sea's basin as a desert: inside a round arc the plain steps down over the sea's old shorelines (level terraces,
 * each ending in a scarp) to the bed. On the bed lie salt pans and gravel round its edge, then streaks of sand, then dunes
 * that grow towards its heart (`land-dunes.js`), with mesas standing out of them: each with sand banked against the side
 * the wind strikes and the ground swept bare behind it. Dry wadis cut through the terraces to the bed.
 *
 * The basin is a disc that runs on as a broad valley towards -X, past the land's edge there (`west`), so a land may draw
 * it on beyond its own sheet. A wall may stand on its arc (a storm, a scarp, a rampart): the ground under and outside the
 * wall's foot is left as the land made it.
 *
 * A land asks {@link DryBasin.within} and {@link DryBasin.shoreAt} to know where a place lies, then
 * {@link DryBasin.groundAt} for its height; what lies on the ground there is left in {@link DryBasin.ground} for the
 * land's colours. Plain arithmetic over seeded noise, the same on a page and in a worker.
 *
 * ```js
 * const { fbm, vnoise } = createNoise(7),
 *   dunes = createDuneField({ vnoise, hash2: createHash(7) }),
 *   basin = createDryBasin({ fbm, vnoise, dunes });
 * ```
 *
 * @level part
 * @need the bed of a dried sea, its old shorelines, salt pans and dunes
 * @module
 */

import { spacedCurve } from '../../math/plane/curve.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { nearestPathPoint, pathBox } from '../ground/path-field.js';

/**
 * A basin's place and shape.
 * @typedef {object} BasinPlan
 * @property {number} x - World X of the arc's centre.
 * @property {number} z - World Z of the arc's centre.
 * @property {number} radius - The arc's radius in metres.
 * @property {number} wallWidth - Width in metres of the wall that stands on the arc; the basin's own ground begins at its inner foot.
 * @property {[number, number]} wind - The wind's heading (any length).
 * @property {number} west - World X of the land's edge the basin runs on past.
 * @property {number} beyond - Metres past that edge the basin is still drawn: it levels out before that.
 * @property {number} rim - Metres inside the arc at which the highest shoreline lies.
 * @property {number} bed - Metres inside the arc at which the bed begins.
 * @property {number} floor - Height of the bed.
 * @property {number[]} shores - The old shorelines from the highest inward: the height of each terrace above the bed.
 * @property {[number, number][][]} wadis - Each wadi's line, from the plain down to the bed.
 * @property {{ x: number, z: number, r: number, h: number, stretch: number, bearing: number }[]} mesas - Each mesa's middle,
 * radius, height, how far it is drawn out along its `bearing` (radians).
 */

/** The shape of a basin's terraces, wadis and rock. */
export const DRY_BASIN_SHAPE = {
  /** Metres the shorelines stray from a circle. */
  wander: 85,
  /** The part of each terrace that is level; the rest is its scarp. */
  bench: 0.76,
  /** The least a wadi's bed falls, in metres a metre, so that it cuts a notch through every scarp. */
  wadiGrade: 0.07,
  /** Metres a wadi is cut under the terrace it crosses. */
  wadiDepth: 3.2,
  /** Metres from a wadi's line within which it shapes the ground. */
  wadiReach: 50,
  /** Of a mesa's outline: where its cliff stands on the plinth, */
  cliffFoot: 0.9,
  /** and where the cap begins. */
  cliffBrow: 0.8,
};

/**
 * @typedef {object} DryBasin
 * @property {(plan: BasinPlan) => void} layOut - Takes a basin, and lays out the dunes passed in with its wind and centre.
 * @property {(x: number, z: number) => number} within - 1 inside the arc, falling to 0 across the wall.
 * @property {(x: number, z: number) => number} insideWall - 1 where the basin's own ground is made, falling to 0 at the wall's inner foot.
 * @property {(x: number, z: number) => number} pastEdge - 1 where the basin carries on over the land's edge, so the ground there is not levelled as other edges are.
 * @property {(x: number, z: number) => number} shoreAt - Where a place lies on the old shore: 0 on the highest shoreline, 1 where the bed begins, more further in.
 * @property {(x: number, z: number, shore: number, plain: number, fringe: number) => number} groundAt - The basin's ground at a
 * place `shore` of the way down the old shore, made from the plain it lies in (of height `plain` there, with dunes
 * `fringe` high on it, which die out before the highest shoreline). Fills `ground`.
 * @property {{ sand: number, gravel: number, scrub: number, salt: number, rock: number, silt: number, shade: number }} ground - What
 * lies on the ground at the place last asked about, each 0 to 1; `shade` lightens the sand's colour on crests and darkens it in hollows.
 * @property {object[]} mapMesas - The mesas that stand on the land itself, for what builds their cliffs.
 * @property {(mesa: object, angle: number, level: number) => number} mesaEdge - Metres from a mesa's middle, along a bearing, at which its ragged outline reaches `level` (see `cliffFoot`, `cliffBrow`).
 * @property {number} cliffFoot - {@link DRY_BASIN_SHAPE}'s, as made.
 * @property {number} cliffBrow - {@link DRY_BASIN_SHAPE}'s, as made.
 */

/**
 * Make a dried sea's basin.
 * @param {object} options
 * @param {(x: number, z: number, octaves: number, channel: number) => number} options.fbm - Seeded fractal noise, 0 to 1.
 * @param {(x: number, z: number, channel: number) => number} options.vnoise - Seeded value noise, 0 to 1.
 * @param {import('./land-dunes.js').DuneField} options.dunes - The dunes of its bed.
 * @param {Partial<typeof DRY_BASIN_SHAPE>} [options.shape] - Changes to {@link DRY_BASIN_SHAPE}.
 * @returns {DryBasin}
 */
export function createDryBasin({ fbm, vnoise, dunes, shape = {} }) {
  const {
    wander: WANDER,
    bench: BENCH,
    wadiGrade: WADI_GRADE,
    wadiDepth: WADI_DEPTH,
    wadiReach: WADI_REACH,
    cliffFoot: CLIFF_FOOT,
    cliffBrow: CLIFF_BROW,
  } = { ...DRY_BASIN_SHAPE, ...shape };
  const { dune } = dunes,
    near = { d: 0, t: 0, side: 1 }; // the nearest point of the path last asked about
  let basin = null, // the basin laid out,
    arc = null, // its arc: { x, z, r }
    WEST = 0, // the land's edge it runs on past
    windX = 0, // the wind's heading
    windZ = 0,
    FOOT = 0, // where the wall's inner foot stands: the ground under it and outside it is left as it was
    RIM = 0, // the highest shoreline
    BED = 0; // where the bed begins

  // How far (x, z) is from the desert's middle: a disc on the map, running on as a broad valley to the west of it.
  function fromHeart(x, z) {
    const dx = x - arc.x,
      dz = z - arc.z;
    return dx < 0 ? Math.abs(dz) : Math.hypot(dx, dz);
  }
  // 1 inside the basin (within its arc), falling to 0 across the wall round it.
  const within = (x, z) => sstep(arc.r + 40, arc.r - 220, fromHeart(x, z));
  // 1 where the desert's own ground is made, falling to 0 at the foot of the wall.
  const insideWall = (x, z) => sstep(FOOT - 5, FOOT - 50, fromHeart(x, z));
  // 1 where the desert carries on over the map's western edge, so the ground there is not levelled as other edges are.
  const pastEdge = (x, z) => sstep(FOOT - 2, FOOT - 250, fromHeart(x, z));
  // Where (x, z) lies on the old shore: 0 on the highest shoreline, 1 where the bed begins, more further in.
  const shoreAt = (x, z) => (RIM - fromHeart(x, z) - WANDER * (2 * fbm(x * 0.0038, z * 0.0038, 4, 871) - 1)) / (RIM - BED);

  let scarp = 0; // how far down a terrace's scarp the place last asked about lies, 0 on the level
  // The height of the old shore at t (0 to 1): terraces that dip a little towards the sea and end in a scarp. `notch` moves the
  // scarp's edge; where `worn` is 1 the scarp has slumped into a long slope.
  function shoreLevel(t, notch, worn) {
    const u = t * basin.shores.length,
      k = Math.min(Math.floor(u), basin.shores.length - 1),
      f = u - k;
    scarp = sstep(BENCH - 0.35 * worn, 0.98, f + notch);
    return basin.floor + lerp(basin.shores[k] - 0.6 * Math.min(f / BENCH, 1), basin.shores[k + 1] ?? 0, scarp);
  }

  // ── Wadis: each has a bed that never climbs on its way down, graded so that it cuts a notch through every scarp ──
  const wadis = [];
  function wadiAlong(points) {
    const line = spacedCurve(points, 12),
      n = line.length,
      step = Math.hypot(line[1][0] - line[0][0], line[1][1] - line[0][1]),
      bed = new Float32Array(n);
    let low = Infinity;
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1),
        level = shoreLevel(clamp(shoreAt(line[i][0], line[i][1]), 0, 1), 0, 0);
      low = Math.max(Math.min(low, level - WADI_DEPTH * sstep(0, 0.1, s)), basin.floor - 1.8);
      bed[i] = lerp(low, basin.floor, sstep(0.8, 1, s)); // it dies out on the sea's bed
    }
    for (let i = n - 2; i >= 0; i--) bed[i] = Math.min(bed[i], bed[i + 1] + WADI_GRADE * step);
    return { line, n, box: pathBox(line), bed, length: step * (n - 1) };
  }
  // What a wadi made of the place last cut: how much of it is the bed, a gravel bar in the bed, the raw face of a bank, and scrub
  // where water last ran.
  const wadi = { bed: 0, bar: 0, bank: 0, scrub: 0 };
  // The ground of height h at (x, z) after the wadis have cut it. The low-water channel swings from bank to bank: the bank it
  // runs against is cut steep, the other slopes; bars of gravel lie between the threads of the bed.
  function cutWadis(x, z, height) {
    wadi.bed = wadi.bar = wadi.bank = wadi.scrub = 0;
    for (const channel of wadis) {
      if (!nearestPathPoint(channel, x, z, WADI_REACH, near)) continue;
      const at = near.t * (channel.n - 1),
        i = Math.min(Math.floor(at), channel.n - 2),
        along = near.t * channel.length,
        half = lerp(9, 24, near.t),
        swing = Math.sin(along / 48 + 1.6 * Math.sin(along / 131 + channel.length)),
        off = near.d * near.side - 0.4 * half * swing,
        out = Math.abs(off),
        undercut = sstep(-0.4, 0.4, swing * Math.sign(off)),
        bank = sstep(half, half + lerp(22, 4, undercut), out),
        braid = Math.sin(off * 0.34 + 2.3 * Math.sin(along * 0.033)) * Math.cos(along * 0.026 + off * 0.05),
        bar = sstep(0.05, 0.5, braid) * sstep(half * 0.95, half * 0.55, out),
        cut = lerp(lerp(channel.bed[i], channel.bed[i + 1], at - i) + bar, height, bank);
      if (cut >= height) continue;
      height = cut;
      wadi.bed = 1 - sstep(0, 0.5, bank);
      wadi.bar = bar;
      wadi.bank = 4 * bank * (1 - bank) * (0.35 + 0.65 * undercut);
      const patchy = sstep(0.25, 0.45, vnoise(x * 0.03, z * 0.03, 874)),
        barEdge = sstep(0.3, 0.04, Math.abs(braid - 0.05)),
        bankFoot = sstep(half * 0.55, half * 0.9, out);
      wadi.scrub = wadi.bed * patchy * Math.max(barEdge, bankFoot);
    }
    return height;
  }

  // ── Rock: mesas and outcrops, each with sand banked against the side the wind strikes and the ground swept bare behind it ──
  const mesas = [];
  // Where (lx, lz) from the middle of mesa m lies in its ragged outline: under 1 on the rock, more outside it.
  function mesaShape(m, lx, lz) {
    const across = Math.hypot(lx * m.cos + lz * m.sin, (lz * m.cos - lx * m.sin) * m.stretch) / m.r;
    if (across > 2.5) return across;
    return across * (0.7 + 0.42 * vnoise(lx * 0.016 + m.h, lz * 0.016, 872) + 0.2 * vnoise(lx * 0.05, lz * 0.05 + m.h, 879));
  }
  // How far from the middle of mesa m, along the bearing `angle`, its outline reaches `level`.
  function mesaEdge(m, angle, level) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    let near = 0,
      far = m.r * 2.6;
    for (let k = 0; k < 14; k++) {
      const mid = (near + far) / 2;
      if (mesaShape(m, c * mid, s * mid) < level) near = mid;
      else far = mid;
    }
    return (near + far) / 2;
  }
  // What outcrops found: the height of rock, of the sand banked against it, and how bare the wind has swept the place.
  const rock = { rise: 0, ramp: 0, swept: 0 };
  function outcrops(x, z, far) {
    rock.rise = rock.ramp = rock.swept = 0;
    for (const mesa of mesas) {
      const lx = x - mesa.x,
        lz = z - mesa.z;
      if (Math.abs(lx) > mesa.reach || Math.abs(lz) > mesa.reach) continue;
      const down = lx * windX + lz * windZ,
        cross = lz * windX - lx * windZ,
        q = mesaShape(mesa, lx, lz),
        stands = mesa.h * far;
      if (q < 1.7) {
        // from the outside in: a skirt of fallen rock, a plinth of softer stone, the cliff, and a cap whose beds dip a little
        const plinth = 0.3 * sstep(1.3, 1.02, q),
          cliff =
            sstep(CLIFF_FOOT, CLIFF_BROW, q) * (0.6 + 0.1 * sstep(0.6, 0.48, q)) * (1 + (0.08 * (lx * mesa.cos + lz * mesa.sin)) / mesa.r),
          scree = 0.12 * sstep(1.7, 1.2, q) ** 2;
        rock.rise = Math.max(rock.rise, stands * (plinth + cliff + scree));
      }
      rock.ramp = Math.max(
        rock.ramp,
        0.62 * stands * sstep(1, 0.15, Math.hypot((down + 0.9 * mesa.r) / (1.9 * mesa.r), cross / (1.05 * mesa.r))),
      );
      rock.swept = Math.max(rock.swept, sstep(1, 0.5, Math.hypot((down - 1.7 * mesa.r) / (2.3 * mesa.r), cross / mesa.r)));
    }
  }

  // What lies on the desert's ground at the place last asked about, each 0 to 1: loose sand, gravel and stone pavement, scrub,
  // salt crust, bare rock, a wadi's silt; and `shade`, by which the sand's colour is lightened (crests) or darkened (hollows).
  const ground = { sand: 1, gravel: 0, scrub: 0, salt: 0, rock: 0, silt: 0, shade: 1 };

  // The old shore at (x, z), t of the way down it, meeting the plain (of height `plain`) at its top.
  function shoreGround(x, z, t, plain) {
    const worn = vnoise(x * 0.008, z * 0.008, 878),
      level = shoreLevel(t, 0.2 * (vnoise(x * 0.03, z * 0.03, 876) - 0.5), worn * worn),
      face = 4 * scarp * (1 - scarp),
      meet = sstep(0, 0.16, t),
      strand = Math.sin(t * basin.shores.length * 6.3 + 3 * worn) ** 4; // pale lines the falling water left along each terrace
    ground.sand = 1 - meet * (0.85 - 0.5 * sstep(0.4, 0.7, vnoise(x * 0.012, z * 0.012, 877)));
    ground.rock = meet * face * 0.6;
    ground.salt = meet * (1 - face) * (0.08 + 0.45 * strand);
    ground.gravel = meet * (1 - ground.salt);
    return lerp(plain, Math.min(level, plain), meet);
  }
  // What the wadi last cut leaves on the ground, where sand and rock have not buried it (open 1): pale silt and sand in the bed,
  // darker bars of gravel, and banks cut back to the raw earth.
  function wadiGround(open) {
    const bed = wadi.bed * open,
      bank = wadi.bank * open;
    if (bed <= 0 && bank <= 0) return;
    ground.silt = bed * (1 - wadi.bar);
    ground.gravel = lerp(ground.gravel, wadi.bar, bed);
    ground.sand = lerp(ground.sand, 0.75 * (1 - wadi.bar), bed) * (1 - bank);
    ground.salt *= 1 - bed;
    ground.rock = Math.max(ground.rock * (1 - bed), bank);
    ground.scrub = wadi.scrub * open;
    ground.shade = lerp(ground.shade, 1.05, bed) - 0.12 * bank;
  }
  // The sea's bed at (x, z), `shore` of the way in (1 at its edge): a level floor the wadis run out onto, and on it sand and rock.
  function seaBed(x, z, shore) {
    const far = sstep(WEST - basin.beyond, WEST - basin.beyond + 600, x), // the desert is drawn only so far west: it levels out before that
      inward = sstep(1.05, 2.2, shore),
      heart = inward * far,
      lie = fbm(x * 0.0052, z * 0.0052, 2, 875),
      pan = sstep(0.44, 0.6, lie) * sstep(0.6, 0.15, inward), // salt pans lie in the hollows round the bed's edge, not along the west sheet border
      floor = cutWadis(x, z, basin.floor + 1.6 * (0.6 - lie) * (1 - pan));
    outcrops(x, z, far);
    dunes.at(x, z, heart);
    const sandRise = Math.max(dune.rise * (1 - rock.swept), rock.ramp),
      bare = sstep(0, 1.2, rock.rise - sandRise),
      sand = Math.max(lerp(inward, dune.sand, far) * (1 - rock.swept), sstep(0.2, 1.5, rock.ramp)) * (1 - bare),
      rise = Math.max(sandRise, rock.rise);
    ground.sand = sand;
    ground.rock = bare;
    ground.salt = pan * (1 - sand) * (1 - bare);
    ground.gravel = (1 - sand) * (1 - ground.salt);
    ground.shade = lerp(0.9, 1.08, sstep(0, 22, sandRise)) - 0.1 * dune.slip;
    wadiGround(sstep(1.5, 0.2, rise));
    return floor + rise;
  }
  // The desert's ground at (x, z), t of the way down the old shore (shoreAt), made from the plain it lies in (of height
  // `plain` there, with dunes `fringe` high on it, which die out before the highest shoreline; neither is asked for on the
  // sea's bed); what lies on it goes into `ground`.
  function groundAt(x, z, t, plain, fringe) {
    ground.sand = 1;
    ground.gravel = ground.scrub = ground.salt = ground.rock = ground.silt = 0;
    ground.shade = 1;
    if (t <= 0) return plain + fringe * sstep(0, -0.6, t);
    if (t >= 1) return seaBed(x, z, t);
    const h = cutWadis(x, z, shoreGround(x, z, t, plain));
    wadiGround(1);
    return h;
  }

  // The mesas that stand on the land itself (not past its edge), for what builds their cliffs: none until a basin is laid out.
  const mapMesas = [];

  // Takes a basin: its arc, its wind, its wadis and its rock.
  function layOut(plan) {
    basin = plan;
    arc = { x: plan.x, z: plan.z, r: plan.radius };
    WEST = plan.west;
    const wind = Math.hypot(...plan.wind);
    windX = plan.wind[0] / wind;
    windZ = plan.wind[1] / wind;
    FOOT = arc.r - plan.wallWidth / 2;
    RIM = arc.r - plan.rim;
    BED = arc.r - plan.bed;
    dunes.layOut(plan);
    wadis.length = mesas.length = mapMesas.length = 0; // a worker that let go of the land lays it out afresh
    wadis.push(...plan.wadis.map(wadiAlong));
    mesas.push(...plan.mesas.map(m => ({ ...m, cos: Math.cos(m.bearing), sin: Math.sin(m.bearing), reach: m.r * 4.2 })));
    mapMesas.push(...mesas.filter(m => m.x - 2 * m.r > WEST));
  }
  return {
    layOut,
    within,
    insideWall,
    pastEdge,
    shoreAt,
    groundAt,
    ground,
    mapMesas,
    mesaEdge,
    cliffFoot: CLIFF_FOOT,
    cliffBrow: CLIFF_BROW,
  };
}
