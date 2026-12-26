/**
 * Dunes, shaped by one wind. Two models, for two kinds of ground:
 *
 * - {@link createDuneField}: a sand sea. Rows of crescents across the wind, each climbing gently into it and falling away
 *   down a slip face; long ridges lying along the wind whose sharp crests weave from side to side; small dunes riding both;
 *   and streaks of loose sand between. It thins towards its edge, where single crescents cross a bare floor.
 * - {@link createSandRidges}: the low dunes of a sand sheet on a plain. Long ridges across the wind with a gentle windward
 *   slope and a short slip face, and smaller ones riding them.
 *
 * Plain arithmetic over seeded noise, the same on a page and in a worker.
 *
 * ```js
 * const dunes = createDuneField({ vnoise: createNoise(7).vnoise, hash2: createHash(7) });
 * ```
 *
 * @level part
 * @need dunes laid by one wind, in a sand sea or thinly over a plain
 * @module
 */

import { lerp, sstep } from '../../math/numbers/scalar.js';

/** The spacing and steepness of a sand sea's dunes, in metres unless said. */
export const DUNE_FIELD_SHAPE = {
  /** From one row of crescent dunes to the next, along the wind. */
  row: 180,
  /** The slope loose sand comes to rest at, as rise over run. */
  repose: 0.6,
  /** From one long ridge to the next. */
  ridge: 170,
  /** From one small dune to the next. */
  rider: 46,
};

/**
 * @typedef {object} DuneField
 * @property {(place: { wind: [number, number], x: number, z: number }) => void} layOut - Takes the wind's heading (any length) and the sand sea's centre.
 * @property {(x: number, z: number, heart: number) => void} at - The dunes at a place, into `dune`. `heart` is 1 deep in the
 * sand sea and falls to 0 at its edge, where only streaks of sand lie on the floor.
 * @property {{ rise: number, sand: number, slip: number }} dune - What `at` found: metres the sand stands over the floor, how
 * much of the floor it covers (0 to 1), and whether the place is a slip face (0 to 1).
 */

/**
 * Make a sand sea's dunes.
 * @param {object} options
 * @param {(x: number, z: number, channel: number) => number} options.vnoise - Seeded value noise, 0 to 1.
 * @param {(i: number, j: number, channel: number) => number} options.hash2 - Seeded hash of two integers, 0 to 1.
 * @param {Partial<typeof DUNE_FIELD_SHAPE>} [options.shape] - Changes to {@link DUNE_FIELD_SHAPE}.
 * @returns {DuneField}
 */
export function createDuneField({ vnoise, hash2, shape = {} }) {
  const { row: ROW, repose: REPOSE, ridge: RIDGE, rider: RIDER } = { ...DUNE_FIELD_SHAPE, ...shape };
  let windX = 0, // the wind's heading, and the sand sea's centre: set by layOut
    windZ = 0,
    centreX = 0,
    centreZ = 0;
  let slipFace = 0; // whether the dune last worked out shows its slip face here

  // Crescent dunes in rows across the wind, each climbing gently into it and falling away down a slip face, its horns running
  // ahead. Deep in the sand sea (heart 1) the crescents of a row join horn to horn into one winding ridge; towards the edge
  // (heart falling to 0) fewer stand, and lower, until single crescents cross a bare floor.
  function crescents(down, cross, heart, drift) {
    const u = down / ROW + 0.25 * drift,
      row = Math.floor(u),
      share = u - row,
      v = cross / (150 + 110 * hash2(row, 3, 862)) + 7.3 * hash2(row, 5, 863),
      arc = Math.floor(v),
      s = 2 * (v - arc) - 1, // -1 and 1 at this crescent's horns
      own = hash2(row, arc, 861),
      k = lerp(own, hash2(row, arc + (s > 0 ? 1 : -1), 861), 0.5 * sstep(0.4, 1, Math.abs(s))), // neighbours agree where their horns meet
      stand = sstep(0, 0.3, k - 0.85 * (1 - heart));
    slipFace = 0;
    if (stand <= 0) return 0;
    const height = (17 + 13 * k) * stand * lerp(0.55, 1, heart) * (1 - 0.45 * s * s),
      crest = 0.56 + 0.2 * s * s;
    if (share < crest) {
      const climb = share / crest;
      return height * climb * climb * (3 - 2 * climb);
    }
    slipFace = 1;
    return Math.max(0, height - (share - crest) * ROW * REPOSE);
  }
  // Long ridges along the wind. Each crest weaves, so the steep side changes from one flank to the other, and rises and sinks along its length.
  function ridges(down, cross, heart, drift) {
    const u = (cross + 0.2 * down + 150 * drift) / RIDGE,
      i = Math.floor(u),
      f = u - i,
      crest = 0.5 + 0.17 * Math.sin(down * 0.017 + i * 2.4),
      swell = 0.6 + 0.4 * Math.sin(down * 0.0085 + i * 1.7) ** 2,
      height = (13 + 9 * hash2(i, 7, 866)) * heart * swell;
    slipFace = f > crest === crest > 0.5 ? 1 : 0;
    return height * (f < crest ? f / crest : (1 - f) / (1 - crest)) ** 1.35;
  }
  // A small dune's profile across one wavelength: a long back and a short face.
  function rider(t) {
    const f = t - Math.floor(t);
    return f < 0.72 ? sstep(0, 0.72, f) : 1 - sstep(0.72, 1, f);
  }

  // What `at` found: how high the sand stands above the floor, how much of the floor it covers, and whether this is a slip face.
  const dune = { rise: 0, sand: 0, slip: 0 };
  // The dunes at (x, z), into `dune`. heart is 1 deep in the sand sea and falls to 0 at its edge, where only streaks of sand lie on the floor.
  function at(x, z, heart) {
    const dx = x - centreX,
      dz = z - centreZ,
      down = dx * windX + dz * windZ,
      cross = dz * windX - dx * windZ,
      drift = vnoise(x * 0.0035, z * 0.0035, 860),
      long = sstep(0.25, 0.6, cross / 900 + 0.5 * drift); // crescents to one side of the sand sea's middle, long ridges to the other
    let rise = 0,
      slip = 0;
    if (heart > 0 && long < 1) {
      rise = crescents(down, cross, heart, drift) * (1 - long);
      slip = slipFace;
    }
    if (heart > 0 && long > 0) {
      const ridge = ridges(down, cross, heart, drift) * long;
      if (ridge > rise) slip = slipFace;
      rise += ridge;
    }
    const streak = sstep(0.42, 0.7, vnoise(down * 0.0035 + 40, cross * 0.011, 867)) * (0.3 + 0.7 * sstep(0, 0.3, heart)),
      sand = Math.max(sstep(0.2, 2.2, rise), streak, 0.6 * sstep(0.5, 1, heart));
    dune.rise = rise + 1.1 * streak * sstep(3, 0, rise) + 1.6 * sand * (1 - slip) * rider((down + 0.3 * cross) / RIDER + 5 * drift);
    dune.sand = sand;
    dune.slip = slip * sstep(0.5, 3, rise);
  }

  // Takes the wind and the sand sea's centre. `down` runs with the wind and `cross` across it, in metres from that centre.
  function layOut({ wind, x, z }) {
    const length = Math.hypot(...wind);
    windX = wind[0] / length;
    windZ = wind[1] / length;
    centreX = x;
    centreZ = z;
  }
  return { layOut, at, dune };
}

/**
 * Make the low dunes of a sand sheet on a plain.
 * @param {object} options
 * @param {(x: number, z: number, octaves: number, channel: number) => number} options.fbm - Seeded fractal noise, 0 to 1.
 * @returns {(x: number, z: number, big: number) => number} Metres the dunes raise a place; `big` (0 to 1) is how much sand lies there.
 */
export function createSandRidges({ fbm }) {
  return function sandRidgesAt(x, z, big) {
    const bend = fbm(x * 0.0013, z * 0.0013, 2, 351),
      p = (x * 0.88 + z * 0.47) / 175 + 2.4 * bend,
      s = p - Math.floor(p),
      crest = s < 0.74 ? sstep(0, 0.74, s) : 1 - sstep(0.74, 1, s),
      q = (x * 0.8 + z * 0.6) / 52 + 3 * fbm(x * 0.004, z * 0.004, 2, 352),
      t = q - Math.floor(q),
      small = t < 0.7 ? sstep(0, 0.7, t) : 1 - sstep(0.7, 1, t);
    return big * (13 * crest * (0.45 + 0.9 * bend) + 2.2 * small);
  };
}
