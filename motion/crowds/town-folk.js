/**
 * The people of a town as plain data, where they walk and stand: walkers up and down its streets and lanes, knots of talkers at the corners, in the squares
 * and in the market, porters and fishermen on the quay, some who wait at a door or sit against a wall; and the garrison at drill on its parade ground. A
 * page makes its crowd of them, and a worker can work them out.
 *
 * ```js
 * import { layTown } from 'roamwright/geometry/towns/town-plan.js';
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 * import { paradeFolk, townFolk } from 'roamwright/motion/crowds/town-folk.js';
 *
 * const plan = layTown({ half: 160, depth: 220, town: { margin: 6, kept: [], squares: [], streets: [{ pts: [[-80, 0], [80, 0]], w: 8 }], districts: [] } }, mulberry32(3)), // a town's ways and squares
 *   folk = townFolk(kit, mulberry32(4), plan), // `kit`, the town's, with its frame `f` and its layout `p`
 *   garrison = paradeFolk(kit, mulberry32(5)); // { drill, ranks }, or null
 * ```
 *
 * The town's `kit` holds its frame `f` (`world(u, v)` gives a place's x and z) and its layout `p`: `half`, `depth`, `quayHalf`, `streets` (`along` and
 * `across`), a `hill` and a `keep` none walk over, a `harbour`, its `parade` ground, and whether it is `abandoned`; and `workers`, people who keep to their
 * posts. A `plan` holds its ways (`lines`: `pts`, `w`, `kind`, `souk`), its `squares` and its `town` (`quayFolk`).
 *
 * @level part
 * @need the people of a whole town, out in its streets, market, squares and harbour, and a garrison at drill
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';
import { gatherCompanions } from './crowd-companions.js';
import { gatherKnots, haltPacers, seatWaiters, seedAt } from './crowd-gather.js';
import { pacer, stander as makeStander } from './crowd-stander.js';

/**
 * Whether a place lies in the ground a town keeps for a great palace, where no street runs on.
 *
 * @param {object} kit The town's.
 * @param {object} kit.p Its layout, whose `keep` is read.
 * @param {number} u Metres in the town's frame.
 * @param {number} v
 * @returns {boolean}
 */
export const inKeep = ({ p: { keep } }, u, v) =>
  keep.form === 'grand' && Math.abs(u - keep.u) < keep.w / 2 + 12 && Math.abs(v - keep.v) < keep.d / 2 + 16;

/**
 * The people of the town; most go in at night (`home`).
 *
 * @param {object} kit The town's.
 * @param {() => number} rng
 * @param {object} [plan] A town laid out to a plan; its two main streets are filled, if none is given.
 * @param {object} [ways]
 * @param {(folk: object[]) => void} [ways.errands] Sends some of them on errands, before they gather in knots.
 * @param {(folk: object[]) => void} [ways.clearWay] Keeps them off the way of the carts.
 * @param {(x: number, z: number) => boolean} [ways.isBlocked] Whether something solid stands there: who waits sits down against it.
 * @returns {object[]} Rows of a crowd (motion/crowds/crowd-stander.js).
 */
export function townFolk(kit, rng, plan, { errands, clearWay, isBlocked = () => false } = {}) {
  const layout = kit.p,
    folk = [],
    walker = (u0, v0, u1, v1) => {
      const [ax, az] = kit.f.world(u0, v0),
        [bx, bz] = kit.f.world(u1, v1),
        one = pacer([ax, az], [bx, bz], {
          pace: 0.8 + rng() * 0.7,
          random: rng,
          phase: 100,
          size: { min: 0.9, spread: 0.14 },
          steady: false,
        });
      one.home = rng() * 0.9;
      folk.push(one);
    },
    // one standing in a street, given its way (du, dv) and which side of it they stand (`side`), faces that side's house
    // fronts, a little askew: whoever is left alone once the knots are made waits there at a door or a shop
    stander = (u, v, du, dv, side) => {
      const [ax, az] = kit.f.world(u, v),
        one = makeStander(ax, az, rng() * TAU, rng, {
          phase: 100,
          size: { min: 0.9, spread: 0.14 },
          steady: false,
          role: rng() < 0.6 ? 'talk' : 'wait',
        });
      if (side) {
        const [fx, fz] = kit.f.world(u - dv * Math.sign(side), v + du * Math.sign(side));
        one.yaw = Math.atan2(fx - ax, fz - az) + (((one.ph * 7.3) % 1) - 0.5) * 1.1;
      }
      one.home = rng() * 0.7;
      folk.push(one);
    };
  if (kit.p.abandoned) return folk;
  if (plan) planFolk(rng, plan, walker, stander);
  else streetFolk(kit, rng, walker, stander);
  for (let i = 0; i < (plan?.town.quayFolk ?? 0); i++) {
    // porters and fishermen on a small port's quay, up and down it or standing by the boats and the goods
    // on the main quay of a waterfront laid out in runs (`harbour`), or along the whole front
    const q = layout.harbour?.quays[0],
      mid = q ? (q.u0 + q.u1) / 2 : 0,
      edge = q?.v ?? 0,
      u = mid + (rng() * 2 - 1) * (q ? (q.u1 - q.u0) / 2 - 6 : layout.quayHalf - 8),
      v = edge + 6 + rng() * 20;
    if (rng() < 0.55) walker(u, v, u + (rng() - 0.5) * 70, edge + 6 + rng() * 20);
    else stander(u, v, 1, 0, -1); // facing the water
  }
  if (plan) errands?.(folk);
  // those standing about meet in knots of two to four and talk; some walkers stop a while at each end of their way, and about half
  // go in twos and families; some of those left waiting sit down against a wall. Each pass draws from a stream of its own, from where the city stands, so the plan's own draws are as
  // they were.
  const [ox, oz] = kit.f.world(0, 0);
  gatherKnots(folk, seedAt(ox, oz, 4));
  haltPacers(folk, seedAt(ox, oz, 5));
  clearWay?.(folk);
  seatWaiters(folk, seedAt(ox, oz, 8), { isBlocked });
  gatherCompanions(folk, seedAt(ox, oz, 6));
  if (kit.workers) folk.push(...kit.workers); // stay at their posts on the piers and upper spans
  return folk;
}
// Folk on a city's two main streets.
function streetFolk(kit, rng, walker, stander) {
  const layout = kit.p;
  for (const sv of layout.streets.along)
    for (let i = 0; i < 26; i++) {
      const u = (rng() * 2 - 1) * (layout.half - 20);
      if (layout.hill && Math.hypot(u - layout.hill.u, sv - layout.hill.v) < layout.hill.r + 30) continue;
      if (rng() < 0.6) walker(u, sv + (rng() - 0.5) * 6, u + (rng() - 0.5) * 90, sv + (rng() - 0.5) * 6);
      else {
        const off = (rng() - 0.5) * 7;
        stander(u, sv + off, 1, 0, off);
      }
    }
  for (const su of layout.streets.across)
    for (let i = 0; i < 20; i++) {
      const v = 60 + rng() * (layout.depth - 90);
      if (layout.hill && Math.hypot(su - layout.hill.u, v - layout.hill.v) < layout.hill.r + 30) continue;
      if (inKeep(kit, su, v)) continue;
      if (rng() < 0.6) walker(su + (rng() - 0.5) * 5, v, su + (rng() - 0.5) * 5, v + (rng() - 0.5) * 80);
      else {
        const off = (rng() - 0.5) * 6;
        stander(su + off, v, 0, 1, -off);
      }
    }
}
// Folk along every way of a city's plan: one to so many metres of street, fewer in the lanes, a crowd in the market lane,
// and people standing about its squares.
function planFolk(rng, plan, walker, stander) {
  for (const line of plan.lines) {
    const every = line.souk ? 6 : line.kind === 'street' ? 13 : 70;
    for (let i = 0; i + 1 < line.pts.length; i++) {
      const [u0, v0] = line.pts[i],
        [u1, v1] = line.pts[i + 1],
        len = Math.hypot(u1 - u0, v1 - v0),
        du = (u1 - u0) / len,
        dv = (v1 - v0) / len;
      for (let n = Math.round((len / every) * (0.6 + rng() * 0.8)); n > 0; n--) {
        const t = rng() * len,
          side = (rng() - 0.5) * (line.w - 2.4),
          u = u0 + du * t - dv * side,
          v = v0 + dv * t + du * side;
        if (rng() < (line.souk ? 0.4 : 0.7)) {
          const t2 = Math.max(0, Math.min(len, t + (rng() - 0.5) * 70)) - t;
          walker(u, v, u + du * t2, v + dv * t2);
        } else stander(u, v, du, dv, side);
      }
    }
  }
  for (const s of plan.squares) {
    const n = s.r ? 24 : 8; // a round is a market: a crowd stands about in it
    for (let k = 0; k < n; k++)
      stander(s.u + (rng() - 0.5) * (s.w - 6) * (s.r ? 0.7 : 1), s.v + (rng() - 0.5) * (s.d - 6) * (s.r ? 0.7 : 1));
  }
}

// The garrison at drill, by day only.
const FILE = 1.4, // metres between files, side by side
  RANK = 1.7, // metres between ranks, front to back
  MARCH_SPEED = 1.25, // metres a second, every soldier of the company alike so they keep in step
  INDOORS = 0.03; // a share of night: gone in by dusk
/**
 * The garrison of a town that has a parade ground: a company marching in step up and down the worn march from the reviewing stand to the barracks and
 * turning about at each end, a company standing in its ranks before an officer, and soldiers cutting at the practice posts along its west side.
 *
 * @param {object} kit The town's.
 * @param {() => number} rng
 * @returns {{ drill: object[], ranks: object[] } | null} Those under arms, swords drawn, and those who stand; null without such a ground.
 */
export function paradeFolk(kit, rng) {
  const parade = kit.p.parade;
  if (!parade) return null;
  const halfDepth = parade.d / 2,
    drill = [],
    ranks = [],
    facing = (u, v, du, dv) => {
      const [ax, az] = kit.f.world(u, v),
        [bx, bz] = kit.f.world(u + du, v + dv);
      return Math.atan2(bx - ax, bz - az);
    },
    soldier = (u, v, extra) => {
      const [ax, az] = kit.f.world(u, v);
      return { ...makeStander(ax, az, undefined, rng, { phase: 100, size: { min: 0.93, spread: 0.1 }, home: INDOORS }), ...extra };
    };
  // the marching company: eight files of six ranks, all on one path's clock, so they step and turn as one
  const v0 = parade.v - halfDepth + 22,
    v1 = parade.v + halfDepth - 40;
  for (let f = 0; f < 8; f++)
    for (let r = 0; r < 6; r++) {
      const u = parade.u + (f - 3.5) * FILE,
        v = v0 + r * RANK,
        [ax, az] = kit.f.world(u, v),
        [bx, bz] = kit.f.world(u, v1 - (5 - r) * RANK);
      drill.push({ ax, az, bx, bz, sp: MARCH_SPEED, ph: 0, s: 0.93 + rng() * 0.1, home: INDOORS, steady: true });
    }
  // a company standing in five ranks of twelve on the ground's east side, facing the stand, and its officer before it
  const su = parade.u + 30,
    sv = parade.v + 4;
  for (let f = 0; f < 12; f++)
    for (let r = 0; r < 5; r++)
      ranks.push(
        soldier(su + (f - 5.5) * FILE + (rng() - 0.5) * 0.12, sv + r * RANK + (rng() - 0.5) * 0.12, {
          yaw: facing(0, 0, 0, -1) + (rng() - 0.5) * 0.06,
        }),
      );
  ranks.push(soldier(su, sv - 4.5, { yaw: facing(0, 0, 0, 1), role: 'talk' }));
  // soldiers at the practice posts of the west side, cutting at them
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < 9; i++) {
      if (rng() < 0.4) continue;
      const u = parade.u - parade.w / 2 + 14 + row * 7 + 1.15,
        v = parade.v - 30 + i * 6.5;
      drill.push(soldier(u, v, { yaw: facing(0, 0, -1, 0), role: 'fight' }));
    }
  return { drill, ranks };
}
