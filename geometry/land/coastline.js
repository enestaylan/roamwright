/**
 * A coast from a few hand-placed points. A land's outline drawn by hand is a polygon: straight for a kilometre, then a corner.
 * {@link createCoast} answers the signed distance to the shore that nature would have made of it: corners worn round, headlands
 * where the rock is hard and curved bays between them, small coves in rocky shores and long gentle lines on low sandy ones,
 * skerries off the points, sand spits along the beaches, and a widened mouth with its bars where a river comes out.
 *
 * It is a field, not a line, so the ground, the water, the foam, a map and a walker that all read it agree at every scale, and it
 * is the same for the same outline and noise. Within the area it is laid out for, the slow parts are kept on a grid; past it the
 * outline itself is asked, so a shore runs on out of a land's window as it ran within it.
 *
 * What stands by a shore must not wake up in the water. A `hold` keeps the outline as it was drawn about a place, to the metre;
 * a `keep` only says which side of the shore a spot is on, and the coast is pushed back there by no more than it needs.
 *
 * ```js
 * const coast = createCoast({
 *   noise: createNoise(7),
 *   outlines: [
 *     [
 *       [-900, -900],
 *       [900, -900],
 *       [900, 900],
 *       [-900, 900],
 *     ],
 *   ],
 *   area: { x0: -1500, z0: -1500, size: 3000 },
 * });
 * coast.distanceAt(0, 0); // metres from the shore, more than nought on land
 * ```
 *
 * @level place
 * @need the coast of a land from a few points set down by hand
 * @module
 */

import { lerp, sstep } from '../../math/numbers/scalar.js';
import { createHash } from '../../math/numbers/random.js';
import { COAST_WANDER, createCoastWander } from './coast-wander.js';
import { outlineDistance, outlineEdges } from '../ground/shore-grid.js';

/** How far a coast strays from its outline, in metres unless said. */
export const COAST_SHAPE = {
  /** Over how many metres the corners of the outline are worn round. */
  wear: 120,
  ...COAST_WANDER,
  /** Off the shore the outline's own distances are kept from the second of these on, the coast's from the first in. */
  reach: [420, 1050],
  /** No more of a neck of land or water than this share of its half width is given to the other, looking this many metres about. */
  neck: [0.38, 420],
  /** How far past the area the corners stay worn. */
  margin: 1500,
  /** Past the area, where the wider country's outlines begin to take over from the land's own, and have. */
  join: [40, 640],
  /** Skerries: the spacing of the places where one may stand, the share of them that hold one, and the radii of a rock. */
  skerry: [430, 0.5, 22, 58],
  /** Sand spits: the spacing of the places one may grow from, the share that do, their length and the half width at the root. */
  spit: [700, 0.6, 420, 34],
  /** How far inside its side of the shore a `keep` is held. */
  berth: 25,
};

const HOLD_NEAR = 75, // metres from a hold within which the outline is as drawn, unless the hold says,
  HOLD_FAR = 240, //     and from which on the coast is free
  KEEP_NEAR = 70, //     the same of the push that keeps a spot on its side
  KEEP_FAR = 260;

/**
 * The natural coast of one land.
 * @param {object} options
 * @param {{ vnoise: (x: number, z: number, seed: number) => number, fbm: (x: number, z: number, octaves: number, seed: number) => number }} options.noise - Smooth noise, 0 to 1.
 * @param {[number, number][][]} options.outlines - The land's outline and its islands', closed polygons of [x, z] in metres.
 * @param {{ x0: number, z0: number, size: number }} options.area - The square the coast is kept for.
 * @param {[number, number][][]} [options.country] - The outlines of the wider country the area is a window on. Past the area they take over
 * from `outlines`, which need then be true only within it, however they were closed outside.
 * @param {number} [options.cells=128] - The cells of the kept grid along the area's side.
 * @param {number | ((x: number, z: number) => number)} [options.hard=0.45] - How hard the coast's rock is, 0 (sand) to 1 (cliffs), before chance varies it along the shore.
 * @param {[number, number, number?, number?][]} [options.holds] - Places the outline is kept as drawn: x, z, and the radii within which it is wholly kept and from which on it is free.
 * @param {[number, number][]} [options.keeps] - Spots that only stay on their own side of the shore.
 * @param {{ x: number, z: number, width: number, out: [number, number], fan?: number }[]} [options.mouths] - Rivers' mouths: where the river meets the sea, its width there, the way it runs out, and how many metres of low land its silt has built into the sea about it (a delta).
 * @param {(x: number, z: number) => number} [options.wander] - Metres the caller adds to the distance afterwards, so that the keeps hold with it.
 * @param {number} [options.seed=0] - Another coast from the same outline.
 * @param {Partial<typeof COAST_SHAPE>} [options.shape] - Changes to {@link COAST_SHAPE}.
 * @returns {{ distanceAt: (x: number, z: number) => number, rockAt: (x: number, z: number) => number, drawnAt: (x: number, z: number) => number, skerries: number[][], spits: number[][][] }}
 * `distanceAt`: metres inland of the shore (negative out to sea); `rockAt`: how rocky the shore is there, 0 to 1; `drawnAt`: the
 * distance to the outline as it was drawn.
 */
export function createCoast({
  noise: { vnoise, fbm },
  outlines,
  area,
  country = null,
  cells = 128,
  hard = 0.45,
  holds = [],
  keeps = [],
  mouths = [],
  wander = () => 0,
  seed = 0,
  shape = {},
}) {
  const settings = { ...COAST_SHAPE, ...shape },
    step = area.size / cells,
    edge = Math.ceil(settings.margin / step), // the grid's cells past the area on each side
    side = cells + 2 * edge + 1,
    gx = area.x0 - edge * step,
    gz = area.z0 - edge * step,
    edges = outlines.map(outlineEdges),
    wider = country?.map(outlineEdges),
    draw = createHash(seed + 911),
    hash = (a, b) => draw(a, b, 0);
  const pastArea = (x, z) => Math.max(area.x0 - x, x - area.x0 - area.size, area.z0 - z, z - area.z0 - area.size),
    // The greatest of the distances to some outlines. None can have changed by more than the metres from where it was last asked,
    // so one that cannot be the greatest is left out, and the search for its nearest edge begins from there.
    farthest = (among, x, z) => {
      let inland = -Infinity;
      for (const edges of among) {
        const last = (edges.last ??= { x, z, d: Infinity }),
          moved = Math.hypot(x - last.x, z - last.z);
        if (last.d + moved <= inland) continue;
        last.d = outlineDistance(edges, x, z, Math.abs(last.d) + moved);
        last.x = x;
        last.z = z;
        inland = Math.max(inland, last.d);
      }
      return inland;
    };
  function drawnDirect(x, z) {
    const past = wider ? pastArea(x, z) : 0,
      // sooner in one place and later in the next, so that where the two outlines disagree no shore runs along the area's edge
      joined =
        past > settings.join[0]
          ? sstep(settings.join[0], settings.join[1], past * (0.75 + 0.9 * vnoise(x / 1900, z / 1900, seed + 81)))
          : 0;
    if (joined === 0) return farthest(edges, x, z);
    const d = farthest(wider, x, z);
    return joined === 1 ? d : lerp(farthest(edges, x, z), d, joined);
  }
  const drawn = new Float32Array(side * side), // the distance to the outline as drawn, at each point of the grid
    rock = new Float32Array(side * side),
    swing = new Float32Array(side * side), // how far the headlands and wide bays move the shore
    room = new Float32Array(side * side), // how much of its bays and coves the shore has room for
    held = new Float32Array(side * side),
    push = new Float32Array(side * side);
  for (let j = 0, k = 0; j < side; j++) for (let i = 0; i < side; i++, k++) drawn[k] = drawnDirect(gx + i * step, gz + j * step);
  // a neck of land is not washed through, nor a strait or a creek filled: how deep the land and the water are about each point
  const wide = widest(drawn, side, settings.neck[1] / step, 1),
    deep = widest(drawn, side, settings.neck[1] / step, -1),
    spared = (k, by) => Math.max(-settings.neck[0] * Math.max(0, wide[k]), Math.min(settings.neck[0] * Math.max(0, deep[k]), by));
  const worn = blurred(drawn, side, settings.wear / step);
  for (let k = 0; k < worn.length; k++) worn[k] = drawn[k] + spared(k, worn[k] - drawn[k]);

  // where the grid's point nearest (x, z) lies, and a reading between the four about it
  let at = 0,
    shareU = 0,
    shareV = 0;
  function locate(x, z) {
    const u = (x - gx) / step,
      v = (z - gz) / step;
    if (!(u >= 0 && v >= 0 && u < side - 1 && v < side - 1)) return false;
    const i = Math.floor(u),
      j = Math.floor(v);
    at = j * side + i;
    shareU = u - i;
    shareV = v - j;
    return true;
  }
  const read = grid => lerp(lerp(grid[at], grid[at + 1], shareU), lerp(grid[at + side], grid[at + side + 1], shareU), shareV);

  const { swingAt, rockAt: rockThere, detailAt: detail } = createCoastWander({ noise: { vnoise, fbm }, hard, seed, shape: settings });
  for (let j = 0, k = 0; j < side; j++)
    for (let i = 0; i < side; i++, k++) {
      if (Math.abs(worn[k]) > settings.reach[1] + 2 * step) continue;
      const x = gx + i * step,
        z = gz + j * step;
      const turn = swingAt(x, z);
      rock[k] = rockThere(x, z, turn);
      swing[k] = spared(k, worn[k] - drawn[k] + settings.headland[1] * turn) - (worn[k] - drawn[k]);
      // the bays and coves are cut to the same measure
      room[k] = sstep(90, 380, Math.min(Math.max(0, wide[k]), Math.max(0, deep[k])));
    }
  /** Raise `grid` about (x, z) to `value`, whole within `near` and gone by `far`. */
  function mark(grid, x, z, near, far, value, join) {
    const i0 = Math.max(0, Math.floor((x - far - gx) / step)),
      i1 = Math.min(side - 1, Math.ceil((x + far - gx) / step)),
      j0 = Math.max(0, Math.floor((z - far - gz) / step)),
      j1 = Math.min(side - 1, Math.ceil((z + far - gz) / step));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const k = j * side + i,
          part = value * sstep(far, near, Math.hypot(gx + i * step - x, gz + j * step - z));
        grid[k] = join ? join(grid[k], part) : grid[k] + part;
      }
  }
  // a spot at the very waterline can only stay there if the shore about it does
  const kept = [...holds],
    pushed = [];
  for (const [x, z] of keeps)
    if (locate(x, z) && Math.abs(read(drawn) + wander(x, z)) < settings.berth) kept.push([x, z, 25, 170]);
    else pushed.push([x, z]);
  for (const [x, z, near = HOLD_NEAR, far = HOLD_FAR] of kept) mark(held, x, z, near + step, far + step, 1, Math.max);

  // The shore without its skerries, spits and bars.
  function mainland(x, z) {
    if (!locate(x, z)) {
      const d = drawnDirect(x, z),
        near = 1 - sstep(settings.reach[0], settings.reach[1], Math.abs(d));
      if (near <= 0) return d;
      const turn = swingAt(x, z);
      return d + near * (settings.headland[1] * turn + detail(x, z, rockThere(x, z, turn)));
    }
    const exact = read(drawn),
      hold = read(held);
    if (hold >= 1) return exact;
    const outer = sstep(settings.margin * 0.6, settings.margin * 0.95, pastArea(x, z)), // the outline's own way of asking takes over before the grid ends
      base = lerp(read(worn), exact, outer),
      near = 1 - sstep(settings.reach[0], settings.reach[1], Math.abs(base));
    if (near <= 0) return lerp(base, exact, hold);
    const turn = outer > 0 ? lerp(read(swing), settings.headland[1] * swingAt(x, z), outer) : read(swing),
      moved = near * (turn + lerp(read(room), 1, outer) * detail(x, z, read(rock)));
    return lerp(base + moved + read(push), exact, hold);
  }

  // ── What stands off the shore ──
  const free = (x, z, reach) => {
    for (const [hx, hz, , far = HOLD_FAR] of kept) if ((hx - x) ** 2 + (hz - z) ** 2 < (far + reach) ** 2) return false;
    return true;
  };
  const clear = (x, z, reach) => {
    if (!free(x, z, reach)) return false;
    for (const [kx, kz] of pushed) if ((kx - x) ** 2 + (kz - z) ** 2 < (60 + reach) ** 2) return false;
    for (const m of mouths) if ((m.x - x) ** 2 + (m.z - z) ** 2 < (4 * m.width + reach) ** 2) return false;
    return true;
  };
  for (const m of mouths) {
    // the river widens as it comes out: the shore turns in on both sides of it
    mark(push, m.x, m.z, m.width * 0.6, m.width * 2.6 + 60, -m.width * 0.9, null);
    if (m.fan) mark(push, m.x + m.out[0] * m.fan * 0.4, m.z + m.out[1] * m.fan * 0.4, m.fan * 0.3, m.fan * 2.2, m.fan, null);
  }
  for (let pass = 0; pass < 6; pass++) {
    let moved = 0;
    for (const [x, z] of pushed) {
      if (!locate(x, z)) continue;
      const w = wander(x, z),
        want = read(drawn) + w,
        sign = want > 0 ? 1 : -1,
        short = Math.min(Math.abs(want), settings.berth) - sign * (mainland(x, z) + w);
      if (short <= 0.5) continue;
      moved++;
      mark(push, x, z, KEEP_NEAR, KEEP_FAR, sign * (short + 2), null);
    }
    if (!moved) break;
  }
  const skerries = [], // x, z, radius, how much longer than wide, the cosine and sine of its long axis
    spits = [], // [x, z, half width] along each
    bars = [];
  const candidates = (every, share, place) => {
    const n = Math.ceil((area.size + 2 * settings.margin * 0.6) / every);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const cell = i + 131 * j + every;
        if (hash(cell, 1) > share) continue;
        place(
          area.x0 - settings.margin * 0.6 + (i + hash(cell, 2)) * every,
          area.z0 - settings.margin * 0.6 + (j + hash(cell, 3)) * every,
          cell,
        );
      }
  };
  candidates(settings.skerry[0], settings.skerry[1], (x, z, cell) => {
    const d = mainland(x, z);
    if (d > -45 || d < -330 || !locate(x, z) || read(rock) < 0.5 || !clear(x, z, 140)) return;
    const rocks = 1 + Math.floor(hash(cell, 4) * 3.6),
      turn = hash(cell, 5) * Math.PI;
    for (let r = 0; r < rocks; r++) {
      const off = r ? 50 + 90 * hash(cell, 10 + r) : 0,
        way = turn + (r % 2 ? Math.PI : 0) + (hash(cell, 20 + r) - 0.5);
      skerries.push([
        x + Math.cos(way) * off,
        z + Math.sin(way) * off,
        lerp(settings.skerry[2], settings.skerry[3], hash(cell, 30 + r) ** 2) * (r ? 0.8 : 1),
        1 + 0.9 * hash(cell, 40 + r),
        Math.cos(turn),
        Math.sin(turn),
      ]);
    }
  });
  // The way inland at a place, from the shore's own slope.
  const inland = (x, z) => {
    const dx = mainland(x + 40, z) - mainland(x - 40, z),
      dz = mainland(x, z + 40) - mainland(x, z - 40),
      l = Math.hypot(dx, dz) || 1;
    return [dx / l, dz / l];
  };
  candidates(settings.spit[0], settings.spit[1], (x0, z0, cell) => {
    let x = x0,
      z = z0;
    for (let i = 0; i < 6; i++) {
      const d = mainland(x, z);
      if (Math.abs(d) < 8) break;
      if (Math.abs(d) > 420) return;
      const [nx, nz] = inland(x, z);
      x -= nx * d * 0.9;
      z -= nz * d * 0.9;
    }
    if (Math.abs(mainland(x, z)) > 20 || !locate(x, z) || read(rock) > 0.45 || !clear(x, z, settings.spit[2] * 0.6)) return;
    const [nx, nz] = inland(x, z),
      hand = hash(cell, 6) < 0.5 ? 1 : -1,
      length = settings.spit[2] * lerp(0.6, 1.2, hash(cell, 7)),
      line = [];
    // it leaves the beach at a slant, runs along it with the drift, and hooks back at its end
    let heading = Math.atan2(-nz, -nx) + hand * 0.95,
      px = x + nx * 40,
      pz = z + nz * 40;
    const joints = 8;
    for (let i = 0; i <= joints; i++) {
      const t = i / joints;
      line.push([px, pz, settings.spit[3] * lerp(1, 0.5, t) * (0.85 + 0.3 * hash(cell, 50 + i))]);
      heading += hand * (i < 2 ? 0.1 : i > 5 ? 0.42 : 0.12);
      px += (Math.cos(heading) * length) / joints;
      pz += (Math.sin(heading) * length) / joints;
      if (i > 2 && mainland(px, pz) > -25) break; // it has come back to the beach
    }
    if (line.length > 4) spits.push(line);
  });
  for (const { x, z, width, out } of mouths) {
    if (!free(x + out[0] * width * 3, z + out[1] * width * 3, width)) continue;
    // bars either side of the channel the river keeps open, curved about its mouth
    for (const hand of [-1, 1]) {
      const line = [];
      for (let i = 0; i <= 4; i++) {
        const a = hand * lerp(0.42, 1.1, i / 4),
          r = width * (2.5 + 0.35 * vnoise(x / 90 + i, z / 90 + hand, seed + 78));
        line.push([
          x + (out[0] * Math.cos(a) - out[1] * Math.sin(a)) * r,
          z + (out[1] * Math.cos(a) + out[0] * Math.sin(a)) * r,
          Math.min(26, width * 0.32) * Math.sin(((i + 0.6) / 5.2) * Math.PI),
        ]);
      }
      bars.push(line);
    }
  }
  // Every rock, spit and bar by the square of the shore it can reach, so a reading asks only those beside it.
  const BUCKET = 256,
    buckets = new Map(),
    file = (x, z, reach, thing) => {
      for (let j = Math.floor((z - reach) / BUCKET); j <= Math.floor((z + reach) / BUCKET); j++)
        for (let i = Math.floor((x - reach) / BUCKET); i <= Math.floor((x + reach) / BUCKET); i++) {
          const key = i * 65536 + j;
          if (!buckets.has(key)) buckets.set(key, new Set());
          buckets.get(key).add(thing);
        }
    };
  const SHOAL = 150; // metres round each within which the sea's floor rises to it
  for (const s of skerries) file(s[0], s[1], s[2] * s[3] + SHOAL, s);
  for (const line of [...spits, ...bars]) for (const [x, z, w] of line) file(x, z, w + SHOAL + 60, line);
  function standing(x, z) {
    const near = buckets.get(Math.floor(x / BUCKET) * 65536 + Math.floor(z / BUCKET));
    let inland = -Infinity;
    if (!near) return inland;
    for (const piece of near) {
      if (typeof piece[0] === 'number') {
        const dx = x - piece[0],
          dz = z - piece[1],
          a = (dx * piece[4] + dz * piece[5]) / piece[3],
          b = dz * piece[4] - dx * piece[5];
        inland = Math.max(inland, piece[2] * (0.62 + 0.76 * vnoise(x / 44, z / 44, seed + 79)) - Math.hypot(a, b));
      } else
        for (let i = 0; i + 1 < piece.length; i++) {
          const [ax, az, aw] = piece[i],
            [bx, bz, bw] = piece[i + 1],
            ex = bx - ax,
            ez = bz - az,
            t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
          inland = Math.max(inland, lerp(aw, bw, t) - Math.hypot(x - ax - ex * t, z - az - ez * t));
        }
    }
    return inland;
  }

  return {
    distanceAt: (x, z) => {
      const d = mainland(x, z);
      if (d > 60 || d < -700) return d;
      const s = standing(x, z);
      return s > d ? lerp(d, s, sstep(-SHOAL, -40, s)) : d; // the sea's floor slopes up to it, with no rim where that begins
    },
    rockAt(x, z) {
      if (!locate(x, z)) return Math.abs(drawnDirect(x, z)) > settings.reach[1] ? 0 : rockThere(x, z, swingAt(x, z));
      return read(rock) * (1 - read(held));
    },
    drawnAt: (x, z) => (locate(x, z) ? read(drawn) : drawnDirect(x, z)),
    skerries,
    spits,
  };
}

// The greatest of a grid's values (of their negatives, for a `sign` of -1) within `radius` cells of each point, over a square.
function widest(grid, side, radius, sign) {
  const reach = Math.max(1, Math.round(radius)),
    rows = new Float32Array(grid.length),
    out = new Float32Array(grid.length);
  for (let j = 0, k = 0; j < side; j++)
    for (let i = 0; i < side; i++, k++) {
      let best = -Infinity;
      for (let n = Math.max(0, i - reach); n <= Math.min(side - 1, i + reach); n++) best = Math.max(best, sign * grid[j * side + n]);
      rows[k] = best;
    }
  for (let j = 0, k = 0; j < side; j++)
    for (let i = 0; i < side; i++, k++) {
      let best = -Infinity;
      for (let n = Math.max(0, j - reach); n <= Math.min(side - 1, j + reach); n++) best = Math.max(best, rows[n * side + i]);
      out[k] = best;
    }
  return out;
}

// A grid smoothed over `radius` cells (three passes of a running mean, which is close to a bell).
function blurred(grid, side, radius) {
  const reach = Math.max(1, Math.round(radius * 0.6));
  let from = grid,
    to = new Float32Array(grid.length);
  for (let pass = 0; pass < 3; pass++)
    for (const [along, across] of [
      [1, side],
      [side, 1],
    ]) {
      for (let line = 0; line < side; line++) {
        const start = line * across;
        let sum = 0;
        for (let i = -reach; i <= reach; i++) sum += from[start + Math.max(0, Math.min(side - 1, i)) * along];
        for (let i = 0; i < side; i++) {
          to[start + i * along] = sum / (2 * reach + 1);
          sum += from[start + Math.min(side - 1, i + reach + 1) * along] - from[start + Math.max(0, i - reach) * along];
        }
      }
      const next = from === grid ? new Float32Array(grid.length) : from;
      from = to;
      to = next;
    }
  return from;
}
