/**
 * People and carts on one street: the carriageway a road's convoys follow through a town is kept free of the town's walkers and
 * standers, and people of the town walk along its two footways, out through a gate and back. Plain data in metres, worked out once
 * when a crowd is planned: nobody is watched for on the way.
 *
 * ```js
 * const street = cartway([[-200, 0], [0, 0], [200, 0]]);
 * const folk = [stander(50, -0.4, 0, mulberry32(2))];
 * const gone = keepOffCartway(folk, street, (x, z) => Math.abs(z) < 5.7); // set aside; who found no room is given back
 * ```
 *
 * @level place
 * @need people who keep to the footway when carts go down the street
 * @module
 */
import { spacedCurve } from '../../math/plane/curve.js';
import { along, wayThrough } from '../../math/plane/ways.js';
import { walkRound } from '../crowds/crowd-routine.js';

/**
 * A street's carriageway and footways, in metres from the road's middle: the `half` width convoys and their drovers take; how far
 * out (`reach`) somebody standing in it may be set aside, tried every `step`; the least walk worth keeping (`least`) of a way
 * that crosses it; a body's half width (`body`); the two files of a footway (`files`: homeward, outward), the pace all on it keep
 * (`pace`), how far they go each side of the gate (`within` the town, `beyond` it), how many keep one footway (`people`; more where more stood on it), and the
 * metres between the points their way is laid through (`stride`).
 */
export const CARTWAY = Object.freeze({
  half: 2.5,
  reach: 5.6,
  step: 0.3,
  least: 4,
  body: 0.3,
  files: [2.5, 3],
  pace: 1.15,
  within: 66,
  beyond: 84,
  people: 9,
  stride: 3,
});
const SAMPLE = 1.5, // metres between the points a carriageway is felt at, as road-traffic.js samples its roads
  WALK_SAMPLE = 0.5; // metres between the points tested along a walk

/**
 * The carriageway along a road's points, as its convoys follow it (`road-traffic.js` draws the same line).
 *
 * @param {number[][]} pts - The road's `[x, z]` points, metres.
 * @param {number} [reach=CARTWAY.reach] - Metres: nothing farther than this from the road's middle is asked about.
 * @returns {{ way: object, nearest: (x: number, z: number) => { d: number, side: number, nx: number, nz: number } | null }} The
 *   way (`ways.js`), and what `nearest` tells of a place: its distance `d` from the road's middle, that distance signed
 *   (`side`, positive to the right of someone going along the points) and the unit vector (nx, nz) to that right; null beyond
 *   `reach`. The answer is a shared scratch, to be read before the next call.
 */
export function cartway(pts, reach = CARTWAY.reach) {
  const way = wayThrough(spacedCurve(pts, SAMPLE)),
    line = way.pts,
    cell = reach + SAMPLE,
    cells = new Map(),
    key = (i, j) => i + ',' + j,
    found = { d: 0, side: 0, nx: 0, nz: 0 };
  // Each piece of the line is filed by its middle; where the curve's points lie farther apart than a cell, once for each part of it.
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, az] = line[i],
      [bx, bz] = line[i + 1],
      parts = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / cell));
    for (let k = 0; k < parts; k++) {
      const t = (k + 0.5) / parts,
        id = key(Math.floor((ax + (bx - ax) * t) / cell), Math.floor((az + (bz - az) * t) / cell));
      const list = cells.get(id);
      if (!list) cells.set(id, [i]);
      else if (list[list.length - 1] !== i) list.push(i);
    }
  }
  function nearest(x, z) {
    const column = Math.floor(x / cell),
      row = Math.floor(z / cell);
    let best = reach * reach,
      at = -1;
    for (let a = column - 1; a <= column + 1; a++)
      for (let b = row - 1; b <= row + 1; b++)
        for (const i of cells.get(key(a, b)) ?? []) {
          const [ax, az] = line[i],
            dx = line[i + 1][0] - ax,
            dz = line[i + 1][1] - az,
            t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))),
            d2 = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2;
          if (d2 > best) continue;
          best = d2;
          at = i;
        }
    if (at < 0) return null;
    const dx = line[at + 1][0] - line[at][0],
      dz = line[at + 1][1] - line[at][1],
      length = Math.hypot(dx, dz) || 1;
    found.d = Math.sqrt(best);
    found.nx = -dz / length;
    found.nz = dx / length;
    found.side = (x - line[at][0]) * found.nx + (z - line[at][1]) * found.nz < 0 ? -found.d : found.d;
    return found;
  }
  return { way, nearest };
}

// The places of a walk (or the one spot of a stander), every WALK_SAMPLE metres of it.
function walkPoints(g) {
  const n = Math.max(1, Math.ceil(Math.hypot(g.bx - g.ax, g.bz - g.az) / WALK_SAMPLE));
  return Array.from({ length: n + 1 }, (_, i) => [g.ax + ((g.bx - g.ax) * i) / n, g.az + ((g.bz - g.az) * i) / n]);
}

/**
 * Keeps a town's people off a carriageway. A walk that crosses it ends short of it, on the side with the longer way left; one
 * that runs along it, and whoever stands in it, is set aside onto the footway, where that is free. People on routines (`legs`)
 * and circles keep them.
 *
 * @param {object[]} folk - Crowd member descriptors, changed in place.
 * @param {ReturnType<typeof cartway>} road - The carriageway.
 * @param {(x: number, z: number) => boolean} clearAt - Whether a body can stand at a place.
 * @param {Partial<typeof CARTWAY>} [options]
 * @returns {object[]} Those with no room beside the carriageway, left as they were: the caller sends them elsewhere.
 */
export function keepOffCartway(folk, road, clearAt, options = {}) {
  const settings = { ...CARTWAY, ...options },
    off = (x, z) => !((road.nearest(x, z)?.d ?? Infinity) < settings.half),
    // the longest stretch of a walk that is off the carriageway, as shares of it
    clearRun = g => {
      const spots = walkPoints(g);
      let from = 0,
        best = [0, 0];
      for (let i = 0; i <= spots.length; i++) {
        if (i < spots.length && off(...spots[i])) continue;
        if (i - 1 - from > best[1] - best[0]) best = [from, i - 1];
        from = i + 1;
      }
      return best.map(i => i / (spots.length - 1));
    },
    // the walk moved aside by (x, z) stays off the carriageway and free of walls
    free = (g, x, z) => walkPoints(g).every(([px, pz]) => off(px + x, pz + z) && clearAt(px + x, pz + z)),
    setAside = walker => {
      const beside = road.nearest((walker.ax + walker.bx) / 2, (walker.az + walker.bz) / 2);
      if (!beside) return false;
      const { side, nx, nz } = beside,
        own = side < 0 ? -1 : 1;
      for (let distance = settings.half + settings.step; distance <= settings.reach; distance += settings.step)
        for (const s of [own, -own]) {
          const x = nx * (s * distance - side),
            z = nz * (s * distance - side);
          if (!free(walker, x, z)) continue;
          walker.ax += x;
          walker.az += z;
          walker.bx += x;
          walker.bz += z;
          if (walker.role === 'talk') walker.role = 'wait'; // taken out of the knot they stood in
          delete walker.talk;
          return true;
        }
      return false;
    },
    crowded = [];
  for (const walker of folk) {
    if (walker.legs || walker.r || walker.bx === undefined) continue;
    const [from, to] = clearRun(walker),
      len = Math.hypot(walker.bx - walker.ax, walker.bz - walker.az);
    if (from === 0 && to === 1) continue;
    if (walker.sp > 0 && (to - from) * len >= settings.least) {
      const { ax, az, bx, bz } = walker;
      walker.ax = ax + (bx - ax) * from;
      walker.az = az + (bz - az) * from;
      walker.bx = ax + (bx - ax) * to;
      walker.bz = az + (bz - az) * to;
    } else if (!setAside(walker)) crowded.push(walker);
  }
  return crowded;
}

// Metres along a way to where it first comes to a place, its nearest point there (within `reach`).
function metresTo({ pts, at }, [x, z], reach) {
  let best = reach * reach,
    mark = -1;
  for (let i = 0; i < pts.length; i++) {
    const squared = (pts[i][0] - x) ** 2 + (pts[i][1] - z) ** 2;
    if (squared < best) {
      best = squared;
      mark = at[i];
    } else if (mark >= 0 && squared > reach * reach) break; // gone on past it: a way that comes back does so later
  }
  return Math.max(0, mark);
}

/**
 * Sends people of a town along both footways of a road through its gate, out on one file and home on the other, evenly spread and
 * all at one pace, so that nobody on the footway overtakes or meets another face to face. `first` go, then whoever stands or
 * walks on that stretch of the footways, then those who walk nearest to the gate, until each footway has its `people`.
 *
 * @param {object[]} folk - The town's crowd member descriptors; those sent are changed in place.
 * @param {ReturnType<typeof cartway>} road - The carriageway.
 * @param {object} options
 * @param {number[]} options.gate - The gate's `[x, z]`, where the road comes to it first, the town's side after it.
 * @param {(x: number, z: number) => boolean} options.clearAt - Whether a body can stand at a place.
 * @param {object[]} [options.first=[]] - Those among `folk` to send before any other.
 *   The rest are measures of its own in place of {@link CARTWAY}'s.
 * @returns {number} How many were sent.
 */
export function walkFootways(folk, road, { gate, clearAt, first = [], ...options }) {
  const settings = { ...CARTWAY, ...options },
    at = { x: 0, z: 0, dx: 0, dz: 0, i: 0, t: 0 },
    n = Math.max(1, Math.ceil((settings.within + settings.beyond) / settings.stride)),
    mark = metresTo(road.way, gate, settings.reach),
    middle = Array.from({ length: n + 1 }, (_, k) => {
      const { x, z, dx, dz } = along(road.way, mark + settings.within - ((settings.within + settings.beyond) * k) / n, at),
        l = Math.hypot(dx, dz) || 1;
      return { x, z, nx: -dz / l, nz: dx / l };
    }),
    file = (side, out) => middle.map(p => ({ x: p.x + p.nx * side * out, z: p.z + p.nz * side * out })),
    rounds = [1, -1]
      .map(side => walkRound([...file(side, settings.files[1]), ...file(side, settings.files[0]).reverse()], settings.pace, { clearAt }))
      .filter(Boolean),
    free = g => !g.legs && !g.r && g.bx !== undefined,
    going = new Set(first.filter(free));
  if (!rounds.length) return 0;
  const stretch = cartway(middle.map(p => [p.x, p.z])),
    onFootway = g => walkPoints(g).some(([x, z]) => stretch.nearest(x, z)?.d < settings.files[1] + 2 * settings.body);
  for (const g of folk) if (free(g) && onFootway(g)) going.add(g);
  if (going.size < rounds.length * settings.people) {
    const away = g => (g.ax - gate[0]) ** 2 + (g.az - gate[1]) ** 2;
    for (const g of folk.filter(f => free(f) && f.sp > 0 && !going.has(f)).sort((a, b) => away(a) - away(b))) {
      if (going.size >= rounds.length * settings.people) break;
      going.add(g);
    }
  }
  const each = Math.ceil(going.size / rounds.length);
  let i = 0;
  for (const walker of going) {
    const round = rounds[i % rounds.length];
    Object.assign(walker, round, { role: 'walk', s: walker.s, ph: (Math.floor(i / rounds.length) / each) * round.T });
    delete walker.halt;
    delete walker.yaw;
    delete walker.talk;
    i++;
  }
  return i;
}
