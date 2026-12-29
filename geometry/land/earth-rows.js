/**
 * Where earth is heaped on a land, as rows of points across the form, laid one after another along it: a ramp from a height down onto a
 * plain, a slope at the foot of a wall, a bank a road is carried on, a ridge along a line, a drift and a mound. `layEarthRows`
 * (earth-forms.js) lays the ground over them. Pure arithmetic, worker-safe.
 *
 * ```js
 * const rows = rampRows({ from: [0, 0], to: [40, 0], wide: [8, 14], level: [8.5, 0.2], ground: groundAt });
 * layEarthRows(into, rows, () => [0.22, 0.16, 0.1]);
 * ```
 *
 * @level part
 * @need a siege ramp, a rampart, a barrow or a dune laid out on a land
 * @module
 */
import { clamp, lerp } from '../../math/numbers/scalar.js';

/** The shape of the earth forms, in metres unless said. */
export const EARTH_FORM = Object.freeze({
  /** How far under the ground a form's outer edge is laid, so its flank meets the land without a seam. */
  sink: 0.45,
  /** A bank's or a ridge's samples along its line. */
  spacing: 4,
  /** Metres of line over which a bank's crown evens out the ground's rise and fall. */
  smooth: 60,
  /** The least a bank's crown stands over the ground under it. */
  least: 0.3,
  /** Rows across a ramp, and pieces along it. */
  rampAcross: 7,
  rampAlong: 14,
  /**
   * A raised water taking a form ({@link geometry/land/earth-drowning!drowning | drowning}): metres of ground over the water's level over which the form settles into
   * the land (`reach`), and below which a corner is taken whatever its height (`shore`); the height a corner is held up to at the
   * shore's edge (`clear`: the ground is drawn on a grid, coarser far off, and a skin laid within a hand's depth of it shows
   * through in patches); how far under the ground a taken corner lies (`deep`); the metres over the water at which the form
   * begins to dive (`cut`) and the metres of the ground's run over which it dives (`dive`); the height under which what is left standing is taken
   * under the ground (`skin`); and the least slope, in metres of
   * rise per metre of run, the ground is taken to have, so a dive on flat ground is still short (`flat`).
   */
  drown: Object.freeze({ reach: 2.5, shore: 0.3, clear: 0.4, deep: 1.5, cut: 0.9, dive: 3, skin: 0.3, flat: 0.02 }),
});

const unit = (dx, dz) => {
  const len = Math.hypot(dx, dz) || 1;
  return [dx / len, dz / len];
};

/**
 * The rows of a ramp from a height down to a plain: along the line `from` to `to`, `wide` metres across at each end, its
 * surface falling from `level[0]` to `level[1]` (steepest at its head, as a slump settles), never under the ground; each side
 * a flank `flank` metres wide down to the ground.
 * @param {object} o
 * @param {[number, number]} o.from - The ramp's head, `[x, z]`.
 * @param {[number, number]} o.to - Its foot.
 * @param {[number, number]} o.wide - Its width at the head and at the foot.
 * @param {[number, number]} o.level - Its surface's height at the head and at the foot.
 * @param {(x: number, z: number) => number} o.ground - The ground's height at a place.
 * @param {number} [o.flank=5] - Width of each side's flank.
 * @param {number} [o.settle=1.25] - How the fall is shared along it: 1 evenly, more steeper at the head.
 * @param {number} [o.along] - Pieces along it, one row more than that (the form's `rampAlong`), and
 * @param {number} [o.across] - points across its surface (`rampAcross`), the flanks' two edge points beside them: more lay it in
 *   closer rows and columns, so a water that drowns it ({@link geometry/land/earth-drowning!drowning | drowning}) leaves an edge that follows the ground's contour closely.
 * @returns {number[][][]} Rows from head to foot, each of points `[x, y, z]` from one flank's edge to the other's.
 */
export function rampRows({
  from,
  to,
  wide,
  level,
  ground,
  flank = 5,
  settle = 1.25,
  along = EARTH_FORM.rampAlong,
  across = EARTH_FORM.rampAcross,
}) {
  const [ux, uz] = unit(to[0] - from[0], to[1] - from[1]),
    rows = [];
  for (let i = 0; i <= along; i++) {
    const t = i / along,
      cx = lerp(from[0], to[0], t),
      cz = lerp(from[1], to[1], t),
      half = lerp(wide[0], wide[1], t) / 2,
      top = lerp(level[0], level[1], t ** (1 / settle)),
      row = [];
    for (let j = -1; j <= across; j++) {
      // j = -1 and j = across are the flanks' outer edges; between, the surface
      const edge = j === -1 || j === across,
        s = edge ? (j < 0 ? -1 : 1) * (half + flank) : lerp(-half, half, j / (across - 1)),
        x = cx - uz * s,
        z = cz + ux * s,
        g = ground(x, z);
      row.push([x, edge ? g - EARTH_FORM.sink : Math.max(top, g + 0.05), z]);
    }
    rows.push(row);
  }
  return rows;
}

// Points every `spacing` metres along a line of `[x, z]` points, each with its unit heading.
function alongLine(line, spacing) {
  const out = [];
  for (let k = 0; k < line.length - 1; k++) {
    const [ax, az] = line[k],
      [bx, bz] = line[k + 1],
      len = Math.hypot(bx - ax, bz - az),
      [ux, uz] = unit(bx - ax, bz - az),
      n = Math.max(1, Math.round(len / spacing));
    for (let i = k ? 1 : 0; i <= n; i++) out.push({ x: ax + (ux * (len * i)) / n, z: az + (uz * (len * i)) / n, ux, uz });
  }
  return out;
}

/**
 * The rows of the slope of fallen rock a cliff, a butte or a tower of rock stands on all round: steep against its foot, and dying into the
 * plain with spurs and gullies down it. What lies or stands on it is lifted by `up`.
 *
 * @param {object} o Metres, the middle at `x`, `z`.
 * @param {number} o.x
 * @param {number} o.z
 * @param {(bearing: number) => number} o.radius How far out the cliff's foot is on a bearing, radians from +x towards +z.
 * @param {number} o.height How high it reaches up the cliff.
 * @param {(x: number, z: number) => number} o.ground The ground's height at a place.
 * @param {number} [o.out=2] How far out it goes, times the cliff's own radius there.
 * @param {(x: number, z: number) => number} [o.noise] 0 to 1, smooth: its spurs. None, and it is even.
 * @param {number} [o.round=72] Rows round it.
 * @param {number} [o.across=9] Points from its foot in to the cliff.
 * @returns {{ rows: number[][][], up: (x: number, z: number) => number }} Its rows for `layEarthRows`, and how far it lies over the ground at a place.
 */
export function apronRows({ x, z, radius, height, ground, out = 2, noise = () => 0.5, round = 72, across = 9 }) {
  const up = (px, pz) => {
      const bearing = Math.atan2(pz - z, px - x),
        share = Math.hypot(px - x, pz - z) / radius(bearing),
        near = Math.min(1, Math.max(0, (out - share) / (out - 0.98)));
      return height * (0.75 + 0.5 * noise(Math.cos(bearing) * 2.2 + 9, Math.sin(bearing) * 2.2)) * near ** 1.7;
    },
    rows = Array.from({ length: round + 1 }, (_, k) => {
      const bearing = (k / round) * Math.PI * 2,
        reach = radius(bearing);
      return Array.from({ length: across }, (__, j) => {
        const far = reach * lerp(out, 0.96, j / (across - 1)),
          [px, pz] = [x + Math.cos(bearing) * far, z + Math.sin(bearing) * far];
        return [px, ground(px, pz) + (j ? up(px, pz) : -EARTH_FORM.sink), pz];
      });
    });
  return { rows, up };
}

/**
 * The rows of a bank carrying a road along a line: its crown `crown` metres wide at `height` over the ground evened out along
 * the line (so it runs level over small rises and hollows), never less than `least` over the ground, its sides `flank` metres
 * wide down to the ground.
 * @param {object} o
 * @param {[number, number][]} o.line - Its line, `[x, z]` points.
 * @param {(x: number, z: number) => number} o.ground - The ground's height at a place.
 * @param {number} o.crown - Width of its level top.
 * @param {number} o.height - Its crown's height over the ground evened out.
 * @param {number} [o.flank=4] - Width of each side.
 * @returns {number[][][]} Rows along the line, each of four points `[x, y, z]`: flank's foot, crown's edge, crown's edge, foot.
 */
export function bankRows({ line, ground, crown, height, flank = 4 }) {
  const points = alongLine(line, EARTH_FORM.spacing),
    lows = points.map(p => ground(p.x, p.z)),
    reach = Math.max(1, Math.round(EARTH_FORM.smooth / EARTH_FORM.spacing / 2));
  return points.map((p, i) => {
    let sum = 0,
      count = 0;
    for (let k = Math.max(0, i - reach); k <= Math.min(points.length - 1, i + reach); k++) {
      sum += lows[k];
      count++;
    }
    const top = Math.max(sum / count + height, lows[i] + EARTH_FORM.least),
      at = s => [p.x - p.uz * s, p.z + p.ux * s],
      half = crown / 2;
    return [-half - flank, -half, half, half + flank].map((s, j) => {
      const [x, z] = at(s);
      return [x, j === 0 || j === 3 ? ground(x, z) - EARTH_FORM.sink : Math.max(top, ground(x, z) + EARTH_FORM.least), z];
    });
  });
}

/**
 * The rows of a ridge of heaped earth along a line: its crest `height` metres over the ground, rising and falling with
 * `rough` of itself as `noise` runs along it, its foot `base` metres either side.
 * @param {object} o
 * @param {[number, number][]} o.line - Its line, `[x, z]` points.
 * @param {(x: number, z: number) => number} o.ground - The ground's height at a place.
 * @param {number} o.height - Its crest's height.
 * @param {number} o.base - Its half width at the foot.
 * @param {(x: number, z: number) => number} [o.noise] - Value noise in `[0, 1)`.
 * @param {number} [o.rough=0.4] - How much of its height the noise moves.
 * @param {number} [o.across=3] - Points across each row, odd: three lays two flat faces from foot to crest; more lay a rounded
 *   swell whose every point stands its share of the crest over the ground under it, so a broad ridge follows the land it
 *   rises from and dies into it at its feet, rather than spanning it.
 * @returns {number[][][]} Rows along the line, each of `across` points `[x, y, z]` from one foot over the crest to the other.
 */
export function ridgeRows({ line, ground, height, base, noise = () => 0.5, rough = 0.4, across = 3 }) {
  return alongLine(line, EARTH_FORM.spacing).map(p => {
    const crest = height * (1 - rough + 2 * rough * noise(p.x * 0.05, p.z * 0.05)),
      lean = (noise(p.x * 0.11 + 7, p.z * 0.11) - 0.5) * base * 0.5,
      top = clamp(crest, 0, height * 2),
      at = s => [p.x - p.uz * s, p.z + p.ux * s];
    if (across <= 3)
      return [-base, lean, base].map((s, j) => {
        const [x, z] = at(s);
        return [x, j === 1 ? ground(x, z) + top : ground(x, z) - EARTH_FORM.sink, z];
      });
    const half = (across - 1) / 2;
    return Array.from({ length: across }, (_, j) => {
      const t = (j - half) / half, // -1 at one foot, 0 at the crest, 1 at the other
        s = t <= 0 ? lean + (lean + base) * t : lean + (base - lean) * t,
        [x, z] = at(s),
        rise = Math.cos((Math.PI / 2) * t) ** 2; // a swell rounded at its crest and easing into the ground at its feet
      return [x, j === 0 || j === across - 1 ? ground(x, z) - EARTH_FORM.sink : ground(x, z) + top * rise, z];
    });
  });
}

/**
 * The rows of a small drift: sand blown against a step, a low heap of earth. It rises from the ground all round and is highest in its middle.
 * @param {object} o
 * @param {number} o.x - Its middle.
 * @param {number} o.z
 * @param {number} o.wide - Its breadth and
 * @param {number} o.deep - its depth, metres.
 * @param {number} o.height - How high its middle stands over the ground.
 * @param {(x: number, z: number) => number} o.ground - The ground's height at a place.
 * @param {number} [o.turn=0] - Radians about the upright.
 * @param {number} [o.lean=0] - How much higher one end of its breadth is than the other, from -1 to 1.
 * @param {number} [o.across=8] - Points across each row, and
 * @param {number} [o.along=9] - how many rows.
 * @returns {number[][][]} Rows along its depth, each of points `[x, y, z]` across its breadth.
 */
export function driftRows({ x, z, wide, deep, height, ground, turn = 0, lean = 0, across = 8, along = 9 }) {
  const cos = Math.cos(turn),
    sin = Math.sin(turn);
  return Array.from({ length: along }, (_, i) =>
    Array.from({ length: across }, (_, j) => {
      const u = j / (across - 1),
        v = i / (along - 1),
        aside = (u - 0.5) * wide,
        ahead = (v - 0.5) * deep,
        px = x + aside * cos + ahead * sin,
        pz = z - aside * sin + ahead * cos,
        swell = (Math.sin(Math.PI * u) * Math.sin(Math.PI * v)) ** 2;
      return [px, ground(px, pz) - 0.02 + height * (1 + lean * (2 * u - 1)) * swell, pz];
    }),
  );
}

/**
 * The rows of a mound heaped round something that stands in it, as earth is banked against the walls of a barrow or a cellar: level
 * round its middle, falling to the ground all round, with a way in left open where one is told. Lay it with `smooth`.
 * @param {object} o
 * @param {number} o.x - Its middle.
 * @param {number} o.z
 * @param {number} o.wide - Its breadth and
 * @param {number} o.deep - its depth at the foot, metres.
 * @param {number} o.height - How high its level middle stands over the ground.
 * @param {(x: number, z: number) => number} o.ground - The ground's height at a place.
 * @param {number} [o.steep=1.35] - How soon it reaches its height from the foot: 1, only at its very middle; more, a broader top.
 * @param {{ wide: number, from: number }} [o.open] - A way in on its far side along z: how wide, and from how far beyond its middle it is clear.
 * @param {number} [o.across=21] - Points across each row, and
 * @param {number} [o.along=17] - how many rows.
 * @param {number} [o.sink=0.14] - How far it is laid under its own height, so that its foot goes into the ground.
 * @returns {number[][][]} Rows along its depth, each of points `[x, y, z]` across its breadth.
 * @example
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { layEarthRows } from 'roamwright/geometry/land/earth-forms.js';
 * import { moundRows } from 'roamwright/geometry/land/earth-rows.js';
 *
 * const earth = new GeometryBuilder(),
 *   rows = moundRows({ x: 0, z: 0, wide: 21, deep: 16, height: 2.1, ground: () => 0, open: { wide: 5, from: 0 } });
 * layEarthRows(earth, rows, () => [0.45, 0.33, 0.2], { smooth: true });
 * ```
 */
export function moundRows({ x, z, wide, deep, height, ground, steep = 1.35, open, across = 21, along = 17, sink = 0.14 }) {
  return Array.from({ length: along }, (_, i) =>
    Array.from({ length: across }, (_, j) => {
      const aside = (j / (across - 1) - 0.5) * wide,
        ahead = (i / (along - 1) - 0.5) * deep,
        within = Math.max(0, 1 - ((2 * aside) / wide) ** 2 - ((2 * ahead) / deep) ** 2), // 1 in its middle, 0 at its foot
        clear = open && ahead > open.from && Math.abs(aside) < open.wide / 2,
        rise = clear ? 0 : height * Math.min(1, steep * within ** 1.1);
      return [x + aside, ground(x + aside, z + ahead) + rise - sink, z + ahead];
    }),
  );
}
