/**
 * Falling water: where along a river it leaves its bed, and the shape it takes from the lip to the pool. The water is let go at
 * the lip and followed down as a thrown thing is: free where the rock drops away faster than it falls, held to the rock where
 * the wall leans, thrown out again by every ledge. Each part of it knows how long ago it left the lip, so a material can run its
 * marks down at the speed the water has there, close together at the top and drawn out below.
 * Plain arrays, worker-safe.
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { defaultValueNoise } from '../builder/defaults.js';
import { fallBed } from './waterfall-bed.js';
import { fallStones, mistPuffs } from './waterfall-foot.js';

const GRAVITY = 9.81; // metres a second, each second

/** The shape of a fall, in metres unless said. */
export const WATERFALL_SHAPE = Object.freeze({
  /** Metres it falls to a metre of its way from which a river has left its bed, how far it falls at the least to be a fall, and
   *  the length of gentler water between two steep reaches that is one fall with them. */
  steep: 0.7,
  least: 3,
  join: 10,
  /** Widths of the river the fall comes on over above its lip, and runs out over past its foot. */
  above: 1,
  past: 0.75,
  /** Metres a second the water has at the lip, and at the most sliding on rock and falling free. */
  lipSpeed: 2.4,
  slideSpeed: 11,
  freeSpeed: 32,
  /** The least and the most between two rows down it, and how many rows a fall has; the metres between two columns. */
  row: [0.7, 5],
  rows: 110,
  column: 0.8,
  columns: [6, 34],
  /** How thick the water lies on the rock, the most a ledge throws it out, and how long a ledge is. */
  lift: 0.55,
  ledge: 0.85,
  ledgeLength: [3.5, 9],
  /** The share of the river's width the lip gathers it to, and how much wider it is for each of its widths it has fallen, up to a most. */
  gathers: 0.8,
  spreads: 0.22,
  widest: 1.9,
  /** How full it runs, 0 to 1: a river's fall is whole, a spring's over a wall comes down in broken strands. */
  full: 1,
  /** The metres it falls until it is wholly broken into white water. */
  breaks: 2.6,
  /** Metres its bank may stand over the middle of it before no water climbs there; down a cliff, metres the rock may stand out,
   *  counted square to the fall. */
  climbs: [1.2, 2.8],
  standsOut: [2.2, 4.5],
  /** How much the edges wander, as a share of its half width, and over how many metres of its way. */
  frays: 0.7,
  fraysOver: 9,
  /** On rock it runs to one side and the other, by this share of its half width, and is thrown wide under a ledge and
   *  drawn in to between these shares before the next. */
  sways: 0.35,
  steps: [0.4, 0.95],
  /** Metres of rock over which water that slides runs clear again after it has struck, and how white it stays. */
  settles: 5,
  slides: 0.44,
  /** Knobs of rock that part the water on a wall: one to so many metres of its way, their size, and how long the gap under each
   *  is, in its own sizes. */
  knobs: 7,
  knob: [0.5, 1.5],
  gap: 7,
  /** How sharply its sheet may bend across before the water is torn there: metres it stands out from its neighbours to a metre
   *  between them. */
  tears: [0.45, 1.3],
  /** From how high a fall a veil of spray hangs off it, and how far out. */
  veil: 9,
  veilOut: [0.5, 1.6],
  /** How far off the rock the skin of wet rock lies, square to it, how far past the water's edges the rock is wet, and the most the
   *  skin is raised over a corner of the rock. */
  skin: 0.24,
  wet: 0.75,
  corner: 1.4,
});

/**
 * @typedef {object} FallReach
 * @property {number} from - Metres along the river of its lip.
 * @property {number} to - And of its foot.
 * @property {number} top - The water's level at the lip.
 * @property {number} foot - And at the foot.
 * @property {number} [until] - Metres along the river to the lip of the next, where there is one.
 */

/**
 * Where a river falls.
 * @param {ArrayLike<number>[]} points - Its line from source to mouth, `[x, z]`.
 * @param {ArrayLike<number>} levels - Its water's level at each.
 * @param {Partial<typeof WATERFALL_SHAPE>} [shape] - Changes to {@link WATERFALL_SHAPE} (`steep`, `least`, `join`).
 * @returns {FallReach[]} Its falls, from the source down.
 */
export function fallReaches(points, levels, shape = {}) {
  const { steep, least, join } = { ...WATERFALL_SHAPE, ...shape },
    found = [];
  let run = 0,
    open = null;
  for (let i = 1; i < points.length; i++) {
    const step = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]),
      from = run;
    run += step;
    if (step < 1e-6 || levels[i - 1] - levels[i] < steep * step) continue;
    if (open && from - open.to <= join) [open.to, open.foot] = [run, levels[i]];
    else found.push((open = { from, to: run, top: levels[i - 1], foot: levels[i] }));
  }
  const falls = found.filter(reach => reach.top - reach.foot >= least);
  falls.slice(1).forEach((next, i) => (falls[i].until = next.from));
  return falls;
}

/** A river's line, read by metres along it: `at(run)` leaves the point, the way downstream and the level in `here`. */
function lineReader(points, levels) {
  const runs = new Float64Array(points.length),
    here = { x: 0, z: 0, dx: 1, dz: 0, level: 0 };
  for (let i = 1; i < points.length; i++)
    runs[i] = runs[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  const heading = i => {
    const a = points[Math.max(0, i - 1)],
      b = points[Math.min(points.length - 1, i + 1)];
    return [b[0] - a[0], b[1] - a[1]];
  };
  let k = 0;
  const at = run => {
    while (k > 0 && runs[k] > run) k--;
    while (k < points.length - 2 && runs[k + 1] <= run) k++;
    const t = clamp((run - runs[k]) / (runs[k + 1] - runs[k] || 1), 0, 1),
      [ax, az] = heading(k),
      [bx, bz] = heading(k + 1),
      dx = lerp(ax, bx, t),
      dz = lerp(az, bz, t),
      long = Math.hypot(dx, dz) || 1;
    here.x = lerp(points[k][0], points[k + 1][0], t);
    here.z = lerp(points[k][1], points[k + 1][1], t);
    here.dx = dx / long;
    here.dz = dz / long;
    here.level = lerp(levels[k], levels[k + 1], t);
    return here;
  };
  return { at, here, length: runs[points.length - 1] };
}

// How wide the water lies across its bed `run` metres along it: to where the ground stands out of it on either side, but no
// less than 0.6 and no more than 2 of its named width.
function lyingWidth(line, run, width, ground) {
  const { x, z, dx, dz, level } = line.at(run);
  let wide = 0;
  for (const hand of [-1, 1]) {
    let side = 0.3 * width;
    while (side < width && ground(x - dz * side * hand, z + dx * side * hand) < level - 0.1) side += 0.25;
    wide += side;
  }
  return wide;
}

// How wide it lies to each side when it has fallen so far, gathered to a share of its width.
const halfWidth = (form, width, fallen, gathered = form.gathers) =>
  0.5 * width * Math.min(form.widest, gathered + (form.spreads * fallen) / width);

/** Water let go at a height, followed over a step of level way at a time: `{ y, out, down, age, free, held }`. */
function letGo(y, speed) {
  return { y, out: speed, down: 0, age: 0, landed: 0 };
}
// Takes the water `w` on by `step` metres of level way, over rock or a pool at `floor`.
function fallOn(water, step, floor, form) {
  const time = step / water.out,
    free = water.y - water.down * time - 0.5 * GRAVITY * time * time;
  water.age += time;
  water.landed = 0;
  if (free > floor) {
    water.down = Math.min(form.freeSpeed, water.down + GRAVITY * time);
    water.y = free;
    return;
  }
  // it runs down the rock: what it has fallen has gone into its speed, less what the rock takes
  const slope = (water.y - floor) / step,
    fallen = Math.max(0, water.y - floor),
    before = Math.hypot(water.out, water.down),
    drag = fallen < 0.02 * step ? 0.3 : 0.05, // a pool stops it far sooner than rock does
    speed = clamp(Math.sqrt(before * before + 2 * GRAVITY * fallen) * (1 - drag * step), form.lipSpeed * 0.7, form.slideSpeed),
    along = Math.hypot(1, slope);
  water.landed = Math.max(0, water.down - (speed * Math.max(0, slope)) / along); // the speed it lost to the rock: what turns white and flies
  water.out = Math.max(speed / along, 1.2);
  water.down = (speed * Math.max(0, slope)) / along;
  water.y = floor;
}

// Where the rows of the fall's grid lie: the middle of it first, in small steps, to lay them at even lengths of its way down.
function rowsOfFall({ start, drop, end, form, line, reach, floorAt, steepAt }) {
  const rows = [start],
    long = Math.hypot(drop, end - start),
    row = clamp(long / form.rows, form.row[0], form.row[1]);
  const step = Math.min(0.25, row / 4),
    w = letGo(line.at(start).level, form.lipSpeed);
  let since = 0;
  for (let run = start + step; run < end; run += step) {
    const before = w.y;
    if (run < reach.from) w.y = line.at(run).level;
    else fallOn(w, step, floorAt(run, 0, steepAt(run)), form);
    since += Math.hypot(step, before - w.y);
    if (since >= row) {
      rows.push(run);
      since = 0;
    }
  }
  rows.push(end);
  return rows;
}

/**
 * @typedef {object} FallMesh
 * @property {Float32Array} position - Of each corner, metres.
 * @property {Float32Array} fall - Of each corner: metres across the water as it lay at the lip, seconds since it left it, how far
 *   it is broken into white water (0 to 1; 1 more on the veil of spray) and how whole it is there (0 to 1).
 * @property {Uint32Array | Uint16Array} index - Its triangles.
 */

/**
 * The shape of one fall.
 *
 * @param {object} options
 * @param {ArrayLike<number>[]} options.points - The river's line from source to mouth, `[x, z]`.
 * @param {ArrayLike<number>} options.levels - Its water's level at each.
 * @param {FallReach} options.reach - The fall ({@link fallReaches}).
 * @param {number} options.width - The river's width: the fall takes the width its water lies at above the lip, from the ground.
 * @param {(x: number, z: number) => number} options.ground - The rock's height at a place.
 * @param {number} [options.seed=0] - Another for each fall, or two are alike.
 * @param {(x: number, z: number, channel: number) => number} [options.noise] - Seeded value noise, 0 to 1.
 * @param {Partial<typeof WATERFALL_SHAPE>} [options.shape] - Changes to {@link WATERFALL_SHAPE}.
 * @returns {{ water: FallMesh, wet: { position: Float32Array, damp: Float32Array, place: Float32Array, index: Uint32Array | Uint16Array },
 *   mist: { at: Float32Array, puff: Float32Array }, stones: number[] }} `water` the sheet and its veil of spray; `wet` the rock
 *   under and beside it, `damp` 0 to 1 and `place` the metres across it and down it; `mist` puffs that rise where it lands, `at` each one's place and `puff` its size, the
 *   share of the fall's force it has and its own two numbers from 0 to 1; `stones` the boulders beside and under it, as rows of
 *   `geometry/land/stream-banks.js`.
 */
export function waterfallArrays({ points, levels, reach, width: named, ground, seed = 0, noise = defaultValueNoise(), shape = {} }) {
  const form = { ...WATERFALL_SHAPE, ...shape },
    line = lineReader(points, levels),
    // at the brow itself no bank holds it, so its width is taken where one does
    width = Math.min(...[2, 0.6 * named, 1.2 * named].map(above => lyingWidth(line, Math.max(0, reach.from - above), named, ground))),
    drop = reach.top - reach.foot,
    channel = 7100 + (seed % 500) * 7,
    start = Math.max(0, reach.from - form.above * width),
    lip = Math.max(reach.from, start + 0.01),
    end = Math.min(line.length, reach.until ?? Infinity, reach.to + (form.past + Math.min(1, 0.02 * drop)) * width),
    pool = reach.foot + 0.04;

  const { floorAt, steepAt, slides, sway, reaches, knobs, parted } = fallBed({ form, line, reach, drop, ground, noise, channel, pool });

  const rows = rowsOfFall({ start, drop, end, form, line, reach, floorAt, steepAt });

  const columns = Math.round(clamp(width / form.column, form.columns[0], form.columns[1])),
    across = columns + 1,
    count = rows.length * across,
    veiled = drop >= form.veil,
    position = new Float32Array(count * (veiled ? 2 : 1) * 3),
    fall = new Float32Array(count * (veiled ? 2 : 1) * 4),
    rises = new Float32Array(count), // metres the rock stands there over the middle of its bed
    landings = []; // where it strikes: x, y, z, and with what speed
  const middle = new Float64Array(rows.length), // the height of the water's middle at each row
    bed = new Float64Array(rows.length); // and of the rock under it
  // from the middle column out, so each knows whether it would climb the bank
  const order = Array.from({ length: across }, (_, j) => j).sort((a, b) => Math.abs(a - columns / 2) - Math.abs(b - columns / 2));
  for (const j of order) {
    const edge = (2 * j) / columns - 1, // -1 on one edge, 1 on the other
      own = noise(j * 0.61, 3.3, channel + 2), // no two threads leave the lip alike
      stream = { left: 1, thrown: 0 }, // what the knobs of rock make of it
      thread = letGo(line.at(start).level, form.lipSpeed * lerp(0.8, 1.35, own)),
      isMiddle = j === order[0];
    let broken = 0;
    for (let i = 0; i < rows.length; i++) {
      const run = rows[i],
        fallen = Math.max(0, reach.top - thread.y),
        gathered = lerp(1, form.gathers, sstep(start, lip, run)),
        half = halfWidth(form, width, fallen, gathered),
        // each edge wanders in and out on its own, and the water inside it less and less
        down = (run + fallen) / form.fraysOver,
        wanders =
          0.65 * noise(down, edge < 0 ? 1.5 : 9.5, channel + 3) + 0.35 * noise(down * 2.7, edge < 0 ? 4.5 : 12.5, channel + 3) - 0.6,
        frayed = form.frays * wanders * Math.abs(edge) ** 3,
        side = (edge * (1 + frayed) + sway(run)) * half,
        steps = i ? Math.max(1, Math.ceil((run - rows[i - 1]) / 0.25)) : 0;
      let struck = 0;
      for (let s = 1; s <= steps; s++) {
        const to = lerp(rows[i - 1], run, s / steps);
        if (to < reach.from) {
          thread.y = line.at(to).level + 0.03;
          thread.age += (run - rows[i - 1]) / steps / thread.out;
        } else fallOn(thread, (run - rows[i - 1]) / steps, floorAt(to, side, steepAt(to) * (1 - edge * edge)), form);
        struck = Math.max(struck, thread.landed);
      }
      const place = line.at(run),
        x = place.x - place.dz * side,
        z = place.z + place.dx * side,
        speed = Math.hypot(thread.out, thread.down);
      const rock = ground(x, z);
      if (isMiddle) {
        middle[i] = thread.y;
        bed[i] = rock;
      }
      // white from the first metres of its fall, whiter where it strikes; in the air it stays so, and on rock it lies down again and
      // runs in threads the rock shows through, until the next ledge
      const way = i ? (run - rows[i - 1]) * Math.hypot(1, thread.down / thread.out) : 0,
        held = 1 - sstep(0.4, 1.6, thread.y - rock - form.lift);
      if (run > reach.from && run < reach.to && struck < 1.2)
        broken = lerp(broken, Math.min(broken, lerp(form.slides, 0.7, own)), slides * held * (1 - Math.exp(-way / form.settles)));
      parted(run, half, side - sway(run) * half, stream);
      broken = Math.max(
        broken,
        0.9 * stream.thrown,
        // it comes to the lip already ruffled, one thread more than the next
        sstep(start - 0.1, reach.from, run) * lerp(0.2, 0.5, own),
        (1 - Math.exp(-Math.max(0, fallen - 0.4 * own) / form.breaks)) * lerp(1, 1 - 0.75 * held, slides),
        Math.min(1, struck / 5),
      );
      const swims = 1 - sstep(reach.to + 0.1 * width, end, run + 0.2 * width * (noise(edge * 3 + 4, run * 0.2, channel + 12) - 0.5)), // it is lost in the pool's own foam past the foot
        whole =
          (1 - Math.abs(edge) ** 3) *
          sstep(start, lerp(start, lip, 0.8), run) *
          sstep(0, 0.6 * width, run) * // at a river's very source it wells up
          swims *
          stream.left *
          (1 - sstep(-0.16, 0.06, Math.abs(edge) - reaches(run, edge))) *
          lerp(1, 0.74, sstep(5, 24, speed)) *
          lerp(1, form.full, sstep(0, 6, fallen));
      const v = i * across + j;
      rises[v] = rock - bed[i];
      position.set([x, thread.y, z], v * 3);
      fall.set([edge * 0.5 * width, thread.age, broken, whole], v * 4);
      if (struck > 2.5 && whole > 0.25) landings.push(x, thread.y, z, struck);
      if (!veiled) continue;
      // the veil: drops thrown clear of the water, further the longer it has fallen
      const out =
          lerp(form.veilOut[0], form.veilOut[1], sstep(3, 40, fallen)) *
          lerp(0.4, 1.5, noise((run + fallen) * 0.17, edge * 2.2 + 5, channel + 4)),
        far = side * 1.35,
        veilRock = ground(place.x - place.dz * far, place.z + place.dx * far);
      position.set(
        [
          place.x - place.dz * far + place.dx * out,
          Math.max(thread.y + 0.35 * out, veilRock + 0.2),
          place.z + place.dx * far + place.dz * out,
        ],
        (count + v) * 3,
      );
      // only where it falls more than it runs: over gentler rock the drops would lie in it
      const drops = sstep(0.8, 1.8, thread.down / thread.out) * (1 - sstep(0, 3, veilRock + 0.2 - thread.y - 0.35 * out)); // nor on rock beside it
      fall.set([edge * 0.68 * width, thread.age, 1 + broken, whole * drops * sstep(2, 9, fallen)], (count + v) * 4);
    }
  }
  const grid = (into, first, rowCount, wide) => {
    for (let i = 1; i < rowCount; i++)
      for (let j = 1; j < wide; j++) {
        const b = first + i * wide + j,
          a = b - wide;
        into.push(a - 1, a, b - 1, a, b, b - 1); // its outer side up
      }
    return into;
  };
  const over = { rowCount: rows.length, across, ground, form, rises, steep: rows.map(steepAt) };
  settleThreads(position, fall, 0, over);
  if (veiled) settleThreads(position, fall, count, over);
  const indices = grid([], 0, rows.length, across);
  if (veiled) grid(indices, count, rows.length, across);
  const parting = knobs.map(({ run, edge, size }) => {
    const row = Math.max(
        0,
        rows.findIndex(at => at >= run),
      ),
      side = (edge + sway(run)) * halfWidth(form, width, Math.max(0, reach.top - middle[row])),
      { x, z, dx, dz } = line.at(run);
    return { x: x - dz * side, z: z + dx * side, size };
  });
  const typed = (list, corners) => (corners > 65535 ? new Uint32Array(list) : new Uint16Array(list));

  return {
    water: { position, fall, index: typed(indices, position.length / 3) },
    wet: wetRock({ form, line, reach, rows, middle, width, ground, noise, channel, drop, grid, typed }),
    mist: mistPuffs({ landings, reach, line, drop, width, noise, channel, pool, slides }),
    stones: fallStones({ line, reach, drop, width, ground, noise, channel, pool, parting }),
  };
}

// Rough rock leaves threads that run side by side at heights far apart, and the sheet between them would stand out as splinters:
// it is drawn even across, no lower than half its thickness over the rock, and where it still bends hard the water is torn there.
// Nor does it lie on a bank that rises beside it, or on rock that stands out from a wall. Both are measured square to the water,
// since down a cliff a metre of height is next to nothing; and past where it ends there is none, or splinters of it would hang by
// themselves. The sheet's corners begin at `first`; `rises` is how far the rock stands over the middle of its bed at each, and
// `steep` how far each row is on a wall.
function settleThreads(position, fall, first, { rowCount, across, ground, form, rises, steep }) {
  const corner = (i, j) => (first + clamp(i, 0, rowCount - 1) * across + clamp(j, 0, across - 1)) * 3,
    height = (i, j) => position[corner(i, j) + 1],
    apart = (a, b) => Math.hypot(position[a] - position[b], position[a + 2] - position[b + 2]),
    level = new Float64Array(across);
  for (let i = 0; i < rowCount; i++) {
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < across; j++) level[j] = (height(i, j - 1) + 2 * height(i, j) + height(i, j + 1)) / 4;
      for (let j = 1; j < across - 1; j++) position[corner(i, j) + 1] = level[j];
    }
    for (let j = 1; j < across - 1; j++) {
      const at = corner(i, j);
      position[at + 1] = Math.max(position[at + 1], ground(position[at], position[at + 2]) + 0.5 * form.lift);
    }
  }
  // metres the rock stands over the sheet half way in to the last column: water beyond it would hang by itself
  const buried = (i, j, step) => {
    if (j === middle) return 0;
    const here = corner(i, j),
      inner = corner(i, j - step);
    return (
      ground((position[here] + position[inner]) / 2, (position[here + 2] + position[inner + 2]) / 2) -
      (position[here + 1] + position[inner + 1]) / 2
    );
  };
  const middle = across >> 1,
    ends = new Float32Array(rowCount * across).fill(1); // how much of the sheet is left at each, of what lay there
  for (let i = 0; i < rowCount; i++) {
    const above = corner(i - 1, middle),
      below = corner(i + 1, middle),
      slant = Math.hypot(1, Math.abs(position[above + 1] - position[below + 1]) / Math.max(0.05, apart(above, below))),
      column = apart(corner(i, 0), corner(i, across - 1)) / (across - 1);
    for (const step of [-1, 1])
      for (let j = middle, left = 1; j >= 0 && j < across; j += step) {
        const bends = Math.abs(height(i, j - 1) - 2 * height(i, j) + height(i, j + 1)) / slant,
          rise = rises[i * across + j],
          lies = lerp(
            1 - sstep(form.climbs[0], form.climbs[1], rise),
            1 - sstep(form.standsOut[0], form.standsOut[1], rise / slant),
            steep[i],
          );
        left = Math.min(
          left,
          lies * (1 - sstep(form.tears[0], form.tears[1], bends / column)) * (1 - sstep(0.05, 0.6, buried(i, j, step) / slant)),
        );
        ends[i * across + j] = left;
      }
  }
  // its ends come and go over a few rows, not from one to the next
  for (let i = 0; i < rowCount; i++)
    for (let j = 0; j < across; j++) {
      const at = k => ends[clamp(i + k, 0, rowCount - 1) * across + j];
      fall[(corner(i, j) / 3) * 4 + 3] *= Math.min(at(0), (at(-2) + at(-1) + at(0) + at(1) + at(2)) / 5);
    }
}

// The rock the fall wets: a skin of the ground under and beside it, darkest at the water, ragged where the spray stops.
function wetRock({ form, line, reach, rows, middle, width, ground, noise, channel, drop, grid, typed }) {
  const wide = 25,
    corners = rows.length * wide,
    position = new Float32Array(corners * 3),
    damp = new Float32Array(corners),
    place = new Float32Array(corners * 2),
    raised = new Float32Array(corners); // metres each is raised for the rock to stand nowhere through the skin beside it
  for (let i = 0; i < rows.length; i++) {
    const p = line.at(rows[i]),
      fallen = Math.max(0, reach.top - middle[i]),
      half = halfWidth(form, width, fallen),
      spray = Math.min(0.5 * width + 2, 1 + 0.12 * drop) * lerp(0.45, 1, sstep(0, drop, fallen)),
      reached = half + spray + form.wet * half,
      apart = (2 * reached) / (wide - 1);
    for (let j = 0; j < wide; j++) {
      const side = j * apart - reached,
        x = p.x - p.dz * side,
        z = p.z + p.dx * side;
      position.set([x, ground(x, z), z], (i * wide + j) * 3);
      place.set([side, rows[i] + fallen], (i * wide + j) * 2);
    }
    // metres over the rock itself from the water's edge to each: up the side of a gully the wet goes no further than on the flat
    const over = new Float64Array(wide),
      height = j => position[(i * wide + j) * 3 + 1];
    for (const step of [-1, 1])
      for (let j = (wide >> 1) + step; j >= 0 && j < wide; j += step) {
        const dry = clamp((Math.abs(j - (wide >> 1)) * apart - half) / apart, 0, 1);
        over[j] = over[j - step] + dry * Math.hypot(apart, height(j) - height(j - step));
      }
    for (let j = 0; j < wide; j++) {
      const v = i * wide + j,
        past = over[j] / (spray + form.wet * half),
        ragged = noise(position[v * 3] * 0.31, position[v * 3 + 2] * 0.31 + middle[i] * 0.2, channel + 5) - 0.5;
      damp[v] =
        (1 - sstep(0.1, 0.95, past + 0.9 * ragged * (0.2 + past))) *
        (1 - sstep(0.72, 1, Math.abs((2 * j) / (wide - 1) - 1))) *
        sstep(reach.from, reach.from + 0.3 * width, rows[i]) *
        (1 - sstep(reach.to + 0.1 * width, rows.at(-1), rows[i]));
      for (const beside of [j ? v - 1 : v, i ? v - wide : v]) {
        const [ax, ay, az] = position.subarray(v * 3, v * 3 + 3),
          [bx, by, bz] = position.subarray(beside * 3, beside * 3 + 3),
          stands = Math.min(form.corner, ground((ax + bx) / 2, (az + bz) / 2) - (ay + by) / 2);
        raised[v] = Math.max(raised[v], stands);
        raised[beside] = Math.max(raised[beside], stands);
      }
    }
  }
  for (let v = 0; v < corners; v++) {
    // off the rock along its normal: a skin on a wall that were only lifted would lie in it
    const [x, y, z] = position.subarray(v * 3, v * 3 + 3),
      nx = (ground(x - 0.8, z) - ground(x + 0.8, z)) / 1.6,
      nz = (ground(x, z - 0.8) - ground(x, z + 0.8)) / 1.6,
      off = form.skin / Math.hypot(nx, 1, nz);
    position.set([x + nx * off, y + raised[v] + off, z + nz * off], v * 3);
  }
  return { position, damp, place, index: typed(grid([], 0, rows.length, wide), corners) };
}
