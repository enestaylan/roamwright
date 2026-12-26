/**
 * Earth heaped by hand or by water on a land, raised over its ground as meshes of their own: a ramp from a height down onto a
 * plain (a slump fanning off a mound, a siege ramp, a causeway's approach), a bank a road is carried on along a line (an old
 * causeway, a dyke), and a ridge along a line (a riverbank, a spoil heap, a gully's side). Each is given as rows of points
 * across it, laid one after another along it, and turned into lit, coloured triangles by {@link layEarthRows}; the rows reach a
 * little under the ground at their edges, so the form rises out of the land with no seam. {@link geometry/land/earth-drowning!drowning | drowning} (earth-drowning.js) is a raised water
 * taking one as its level rises and falls. Pure arithmetic, worker-safe.
 *
 * @level part
 * @module
 */

import { clamp, lerp } from '../../math/numbers/scalar.js';
import { sampleSurface } from '../shapes/sampled-surface.js';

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

const UP = [0, 1, 0];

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
 * import { layEarthRows, moundRows } from 'roamwright/geometry/land/earth-forms.js';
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

/**
 * How high the surface of laid rows stands at a place, for what lies on a bank's side or crown.
 *
 * @param {number[][][]} rows - Rows of points, as `bankRows` and its kin give them.
 * @param {number} x - Metres, in the rows' own frame; `z` likewise.
 * @param {number} z
 * @returns {number | null} The height there, or null beside them.
 */
export function rowsHeight(rows, x, z) {
  for (let i = 1; i < rows.length; i++)
    for (let j = 1; j < rows[i].length; j++) {
      const [a, b, c, d] = [rows[i - 1][j - 1], rows[i - 1][j], rows[i][j], rows[i][j - 1]];
      const height = overTriangle(a, b, c, x, z) ?? overTriangle(a, c, d, x, z);
      if (height !== null) return height;
    }
  return null;
}

function overTriangle([ax, ay, az], [bx, by, bz], [cx, cy, cz], x, z) {
  const all = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
  if (!all) return null;
  const v = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / all,
    w = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / all;
  return v < 0 || w < 0 || v + w > 1 ? null : ay + v * (by - ay) + w * (cy - ay);
}

/**
 * Lay rows of points (from {@link rampRows}, {@link bankRows}, {@link ridgeRows}, {@link driftRows} or {@link moundRows}) into a
 * geometry builder as triangles lit by their faces, or as one rounded surface, each corner coloured by `tone`.
 * @param {{ raw: Function, ox?: number, oy?: number, oz?: number }} builder - A `GeometryBuilder`, whose own frame begins at `ox`, `oy`, `oz`.
 * @param {number[][][]} rows - Rows of equal length.
 * @param {(x: number, y: number, z: number, across: number) => number[]} tone - Linear RGB at a corner, `across` its index in its row.
 * @param {object} [how]
 * @param {boolean} [how.smooth=false] - Light it as one rounded surface, its rows in order along it, instead of face by face.
 * @returns {number} Triangles laid.
 */
export function layEarthRows(builder, rows, tone, { smooth = false } = {}) {
  const { ox = 0, oy = 0, oz = 0 } = builder; // where the builder's own frame begins, as all it is given goes by
  if (smooth) return laySmoothRows(builder, rows, tone, [ox, oy, oz]);
  let laid = 0;
  const n = [0, 0, 0],
    corner = (p, j) => builder.raw(p[0] + ox, p[1] + oy, p[2] + oz, n[0], n[1], n[2], ...tone(p[0], p[1], p[2], j)),
    triangle = (first, second, third, firstIndex, secondIndex, thirdIndex) => {
      const winding = earthFace(first, second, third, n);
      if (!winding) return;
      if (winding > 0) {
        corner(first, firstIndex);
        corner(second, secondIndex);
        corner(third, thirdIndex);
      } else {
        corner(first, firstIndex);
        corner(third, thirdIndex);
        corner(second, secondIndex);
      }
      laid++;
    };
  for (let i = 0; i < rows.length - 1; i++)
    for (let j = 0; j < rows[i].length - 1; j++) {
      const a = rows[i][j],
        b = rows[i][j + 1],
        c = rows[i + 1][j + 1],
        d = rows[i + 1][j];
      triangle(a, b, c, j, j + 1, j + 1);
      triangle(a, c, d, j, j + 1, j);
    }
  return laid;
}

// The same rows as one surface, each corner lit by the slope round it.
function laySmoothRows(builder, rows, tone, [ox, oy, oz]) {
  const columns = rows[0].length - 1,
    lines = rows.length - 1,
    at = (u, v) => rows[Math.round(v * lines)][Math.round(u * columns)],
    [a, b, d] = [rows[0][0], rows[0][columns], rows[lines][0]],
    // seen from above, rows that run the other way round would turn the surface's face down
    flip = (d[2] - a[2]) * (b[0] - a[0]) - (d[0] - a[0]) * (b[2] - a[2]) < 0,
    point = (u, v) => {
      const [x, y, z] = at(u, v);
      return [x + ox, y + oy, z + oz];
    };
  sampleSurface(builder, columns, lines, point, (u, v) => tone(...at(u, v), Math.round(u * columns)), { blend: true, flip });
  return columns * lines * 2;
}

// The face three points of heaped earth make: its unit normal in `n`, turned to look up. Returns 0 where the points lie on a
// line (no face), else 1 where they wind as given and -1 where they wind the other way round.
function earthFace(a, b, c, n) {
  const ux = b[0] - a[0],
    uy = b[1] - a[1],
    uz = b[2] - a[2],
    vx = c[0] - a[0],
    vy = c[1] - a[1],
    vz = c[2] - a[2];
  const nx = uy * vz - uz * vy,
    ny = uz * vx - ux * vz,
    nz = ux * vy - uy * vx,
    len = Math.hypot(nx, ny, nz);
  if (len < 1e-9) return 0;
  const k = (ny < 0 ? -1 : 1) / len; // every face of heaped earth looks up
  n[0] = nx * k;
  n[1] = ny * k;
  n[2] = nz * k;
  return ny < 0 ? -1 : 1;
}

// Whether a corner lies at the depth a form's edge is laid under the ground, or deeper.
const taken = (p, ground) => ground - p[1] >= EARTH_FORM.sink - 1e-4;

/**
 * Rows of earth laid once into the arrays a mesh is made of, to be posed again from the rows themselves (their heights moved by
 * {@link geometry/land/earth-drowning!drowning | drowning} as a water rises): the triangles {@link layEarthRows} lays of them, each corner coloured by `tone` as the rows
 * were laid, in the builder's compact arrays (byte normals and colours); and `pose()`, which sets every corner's height from its
 * row and the faces' normals with them. A quad whose four corners all lie `EARTH_FORM.sink` or deeper under the ground
 * `ground` gives them is posed collapsed on one point and draws nothing: the part of a form a water took.
 * @param {number[][][][]} rowsList - Row strips, each of equal-length rows of `[x, y, z]` points, as {@link earthRowArrays} takes them.
 * @param {(x: number, y: number, z: number, across: number) => number[]} tone - Linear RGB at a corner, `across` its index in its row.
 * @param {(x: number, z: number) => number} [ground] - The land's ground, to know a quad a water took.
 * @returns {{ parts: { position: Float32Array, normal: Int8Array, color: Uint8Array }, pose: () => void }}
 */
export function layPosedRows(rowsList, tone, ground) {
  const strips = rowsList.filter(rows => rows && rows.length > 1 && rows[0].length > 1);
  let quads = 0;
  for (const rows of strips) quads += (rows.length - 1) * (rows[0].length - 1);
  const count = quads * 6,
    position = new Float32Array(count * 3),
    normal = new Int8Array(count * 3),
    color = new Uint8Array(count * 3),
    winding = new Uint8Array(quads), // 1 where a quad's faces wind as its corners are laid, 0 where they wind the other way
    lows = ground ? strips.map(rows => rows.flat().map(p => ground(p[0], p[2]))) : null,
    n = [0, 0, 0];
  // One vertex: where its corner stands and the normal its face has, as the bytes a compact geometry keeps them.
  const put = (v, p, nx, ny, nz) => {
    position[v * 3] = p[0];
    position[v * 3 + 1] = p[1];
    position[v * 3 + 2] = p[2];
    normal[v * 3] = Math.round(nx * 127);
    normal[v * 3 + 1] = Math.round(ny * 127);
    normal[v * 3 + 2] = Math.round(nz * 127);
  };
  // A face of three corners at three vertices: its normal, or straight up where the corners lie on a line.
  const face = (v, a, b, c) => {
    const up = earthFace(a, b, c, n) ? n : UP;
    put(v, a, up[0], up[1], up[2]);
    put(v + 1, b, up[0], up[1], up[2]);
    put(v + 2, c, up[0], up[1], up[2]);
  };
  const pose = () => {
    let cell = 0;
    for (let s = 0; s < strips.length; s++) {
      const rows = strips[s],
        low = lows && lows[s],
        cols = rows[0].length;
      for (let i = 0; i < rows.length - 1; i++) {
        const r0 = rows[i],
          r1 = rows[i + 1];
        for (let j = 0; j < cols - 1; j++, cell++) {
          const nearLeft = r0[j],
            nearRight = r0[j + 1],
            farRight = r1[j + 1],
            farLeft = r1[j],
            v = cell * 6,
            k = i * cols + j;
          // a quad a water took whole lies on one point, under the ground
          if (
            low &&
            taken(nearLeft, low[k]) &&
            taken(nearRight, low[k + 1]) &&
            taken(farRight, low[k + cols + 1]) &&
            taken(farLeft, low[k + cols])
          ) {
            for (let m = 0; m < 6; m++) put(v + m, nearLeft, UP[0], UP[1], UP[2]);
            continue;
          }
          const w = winding[cell]; // the two faces in the order a quad's corners are laid, or wound the other way round
          face(v, nearLeft, w ? nearRight : farRight, w ? farRight : nearRight);
          face(v + 3, nearLeft, w ? farRight : farLeft, w ? farLeft : farRight);
        }
      }
    }
  };
  // Laid once: each corner's colour, and the way each quad winds (the same at every pose, for corners only move up and down).
  let cell = 0;
  for (const rows of strips)
    for (let i = 0; i < rows.length - 1; i++)
      for (let j = 0; j < rows[0].length - 1; j++, cell++) {
        const a = rows[i][j],
          b = rows[i][j + 1],
          c = rows[i + 1][j + 1],
          d = rows[i + 1][j],
          w = earthFace(a, b, c, n) < 0 ? 0 : 1,
          corners = w ? [a, b, c, a, c, d] : [a, c, b, a, d, c],
          across = w ? [j, j + 1, j + 1, j, j + 1, j] : [j, j + 1, j + 1, j, j, j + 1];
        winding[cell] = w;
        for (let k = 0; k < 6; k++) {
          const p = corners[k],
            col = tone(p[0], p[1], p[2], across[k]);
          color[cell * 18 + k * 3] = Math.min(255, Math.round(col[0] * 255));
          color[cell * 18 + k * 3 + 1] = Math.min(255, Math.round(col[1] * 255));
          color[cell * 18 + k * 3 + 2] = Math.min(255, Math.round(col[2] * 255));
        }
      }
  pose();
  return { parts: { position, normal, color }, pose };
}

/**
 * Turns one or more row strips (from {@link rampRows}, {@link bankRows}, {@link ridgeRows} or custom strips) into indexed
 * mesh arrays with smooth area-weighted normals (wound upward) and world-space UVs scaled by `grain`, ready for a ground
 * shader that paints laid earth with the terrain's own colour, cover and grain.
 * @param {number[][][][]} rowsList - List of row strips, each strip an array of equal-length rows of `[x, y, z]` points.
 * @param {{ grain?: number }} [options] - `grain`: metres per UV repeat (matches `GROUND_CHUNKS.textureMetres`).
 * @returns {{ position: Float32Array, normal: Float32Array, uv: Float32Array, index: Uint32Array }}
 */
export function earthRowArrays(rowsList, { grain = 9 } = {}) {
  let vertCount = 0,
    triCount = 0;
  for (const rows of rowsList) {
    if (!rows || rows.length < 2 || rows[0].length < 2) continue;
    const cols = rows[0].length;
    vertCount += rows.length * cols;
    triCount += (rows.length - 1) * (cols - 1) * 2;
  }
  const position = new Float32Array(vertCount * 3),
    normal = new Float32Array(vertCount * 3),
    uv = new Float32Array(vertCount * 2),
    index = new Uint32Array(triCount * 3),
    invGrain = 1 / grain;
  let vOff = 0,
    iOff = 0;
  const addTri = (first, second, third) => {
    const ax = position[first * 3],
      ay = position[first * 3 + 1],
      az = position[first * 3 + 2],
      ux = position[second * 3] - ax,
      uy = position[second * 3 + 1] - ay,
      uz = position[second * 3 + 2] - az,
      vx = position[third * 3] - ax,
      vy = position[third * 3 + 1] - ay,
      vz = position[third * 3 + 2] - az;
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    if (nx * nx + ny * ny + nz * nz < 1e-18) return;
    if (ny < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
      const t = second;
      second = third;
      third = t;
    }
    index[iOff++] = first;
    index[iOff++] = second;
    index[iOff++] = third;
    for (const k of [first, second, third]) {
      normal[k * 3] += nx;
      normal[k * 3 + 1] += ny;
      normal[k * 3 + 2] += nz;
    }
  };
  for (const rows of rowsList) {
    if (!rows || rows.length < 2 || rows[0].length < 2) continue;
    const cols = rows[0].length,
      base = vOff;
    for (let i = 0; i < rows.length; i++)
      for (let j = 0; j < cols; j++) {
        const p = rows[i][j],
          v = vOff++;
        position[v * 3] = p[0];
        position[v * 3 + 1] = p[1];
        position[v * 3 + 2] = p[2];
        uv[v * 2] = p[0] * invGrain;
        uv[v * 2 + 1] = p[2] * invGrain;
      }
    for (let i = 0; i < rows.length - 1; i++)
      for (let j = 0; j < cols - 1; j++) {
        const a = base + i * cols + j,
          b = a + 1,
          c = a + cols + 1,
          d = a + cols;
        addTri(a, b, c);
        addTri(a, c, d);
      }
  }
  for (let v = 0; v < vertCount; v++) {
    const k = v * 3,
      len = Math.hypot(normal[k], normal[k + 1], normal[k + 2]);
    if (len > 1e-9) {
      normal[k] /= len;
      normal[k + 1] /= len;
      normal[k + 2] /= len;
    } else {
      normal[k] = 0;
      normal[k + 1] = 1;
      normal[k + 2] = 0;
    }
  }
  return { position, normal, uv, index: iOff === index.length ? index : index.subarray(0, iOff) };
}
