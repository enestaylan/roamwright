/**
 * Walled-town building-lot subdivision: places shoulder-to-shoulder lots along arterial streets, canal quays, covered
 * market lanes and secondary lanes, fills interior pockets with courtyard or small back lots squared to the nearest way and
 * turned toward it, optionally opens the outermost ordinary lots in compact towns, and probes each lot's four neighbours for
 * party-wall coverage. No lot presses into another lot, a way, a canal's reserve, a square or kept ground by more than a
 * party wall's touch: each is checked exactly against its neighbours as well as on the occupancy grid. Worker-safe.
 * @module
 */

import { rectanglePenetration } from '../math/rectangles.js';
import { canalHalfWidth } from './canal-plan.js';
import { FREE, HOUSE, LANE, SQUARE, STREET, districtAt, rectFree, stampRect } from './town-plan.js';
import { compoundLots } from './town-compound.js';

const LOT_W = { street: [6, 11], lane: [5, 9.5] }; // lot frontage range by way kind, metres
const LOT_D = { street: [8, 13], lane: [7, 11] }; // lot depth range by way kind, metres
const GAP = 0.15; // setback from way edge to house front, metres
const COURT_SIZES = [
  [18, 16],
  [16, 14],
  [14, 12],
  [12, 11],
];
const BACK_LOT = [7, 9];
const DEFAULT_STYLE = { court: 0.25 };
// The grid is tested at its 1-metre cells' centres, which lets a turned lot's corner reach most of a metre into the lot or
// the way beside it: every lot is also checked exactly, and may press no further than this into anything (metres). Lots in a
// row share their party walls exactly, so they touch and pass.
const PRESS = 0.1;
const BUCKET = 24; // metres a side of the buckets lots and ways are filed in for the exact check
const WAY_REACH = 40; // metres a back lot looks for the way it is squared to; past it, it is squared to the town's frame

// Lots and ways as turned rectangles `{ u, v, au, av, hw, hd }`, each filed in the buckets it covers (a long canal leg in the
// few along it, not in every bucket of the square round it), so a query meets every rectangle that reaches its circle.
function createBuckets() {
  const cells = new Map();
  const keyOf = (i, j) => (i + 32768) * 65536 + (j + 32768);
  const span = (x, r) => [Math.floor((x - r) / BUCKET), Math.floor((x + r) / BUCKET)];
  const cellRect = { u: 0, v: 0, au: 1, av: 0, hw: BUCKET / 2, hd: BUCKET / 2 };
  return {
    add(rect) {
      const [i0, i1] = span(rect.u, rect.hw * Math.abs(rect.au) + rect.hd * Math.abs(rect.av)),
        [j0, j1] = span(rect.v, rect.hw * Math.abs(rect.av) + rect.hd * Math.abs(rect.au));
      for (let i = i0; i <= i1; i++)
        for (let j = j0; j <= j1; j++) {
          cellRect.u = (i + 0.5) * BUCKET;
          cellRect.v = (j + 0.5) * BUCKET;
          if (rectanglePenetration(rect, cellRect) < -1e-6) continue;
          const key = keyOf(i, j),
            cell = cells.get(key);
          if (cell) cell.push(rect);
          else cells.set(key, [rect]);
        }
    },
    // Whether `test` holds for any rectangle filed within `r` of (u, v).
    some(u, v, r, test) {
      const [i0, i1] = span(u, r),
        [j0, j1] = span(v, r);
      for (let i = i0; i <= i1; i++)
        for (let j = j0; j <= j1; j++) {
          const cell = cells.get(keyOf(i, j));
          if (cell) for (const rect of cell) if (test(rect)) return true;
        }
      return false;
    },
  };
}

// A leg of a way from a to b, `half` wide either side, run on past both ends by `cap` (as the grid stamps it).
function legRect([u0, v0], [u1, v1], half, cap) {
  const len = Math.hypot(u1 - u0, v1 - v0);
  if (len < 0.01) return null;
  return { u: (u0 + u1) / 2, v: (v0 + v1) / 2, au: (u1 - u0) / len, av: (v1 - v0) / len, hw: len / 2 + cap, hd: half };
}

// An axis-square area of the plan (a square or kept ground); a round one is left to the grid.
const areaRect = ({ u, v, w, d, r }) => (r ? null : { u, v, au: 1, av: 0, hw: w / 2, hd: d / 2 });

// What every lot is checked against and squared to: the plan's streets, lanes and canal reserves (`ways`, which back lots
// look to), its squares and kept grounds (`blocks`), and the lots placed so far (`placed`).
function lotContext(plan, lots) {
  const ways = [];
  for (const line of plan.lines)
    for (let i = 0; i + 1 < line.pts.length; i++) ways.push(legRect(line.pts[i], line.pts[i + 1], line.w / 2, line.w / 2));
  for (const canal of plan.p.canals ?? []) {
    const reach = canalHalfWidth(canal);
    for (let i = 0; i + 1 < canal.pts.length; i++) ways.push(legRect(canal.pts[i], canal.pts[i + 1], reach, reach));
  }
  const ctx = { plan, lots, ways: createBuckets(), blocks: createBuckets(), placed: createBuckets() };
  ways.forEach((rect, k) => rect && ctx.ways.add(Object.assign(rect, { k })));
  for (const area of [...plan.squares, ...plan.kept]) {
    const rect = areaRect(area);
    if (rect) ctx.blocks.add(rect);
  }
  return ctx;
}

// A lot as a turned rectangle: its width runs across its door-facing unit vector (du, dv).
const lotRect = ({ u, v, w, d, du, dv }) => ({ u, v, au: -dv, av: du, hw: w / 2, hd: d / 2 });

// Whether a lot presses into a way, a square, kept ground or a lot already placed by more than a party wall's touch.
function presses(ctx, rect) {
  const r = Math.hypot(rect.hw, rect.hd),
    hit = other => rectanglePenetration(rect, other) > PRESS;
  return ctx.ways.some(rect.u, rect.v, r, hit) || ctx.blocks.some(rect.u, rect.v, r, hit) || ctx.placed.some(rect.u, rect.v, r, hit);
}

// Where a lot stands, hashed to [0, 1): which lots a town leaves open is chosen from their places, never from its random stream.
const lotHash = lot => {
  const h = Math.sin(lot.u * 12.9898 + lot.v * 78.233) * 43758.5453;
  return h - Math.floor(h);
};
// The same, drawn otherwise: which back lots keep a town's older grid (`town.oldGrid`).
const gridHash = (u, v) => {
  const h = Math.sin(u * 39.3468 + v * 11.1351) * 24634.6345;
  return h - Math.floor(h);
};

// The nearest way to (u, v) within WAY_REACH: the unit vector from there toward it and how far it is, or null. Of ways
// equally near (a grid town's corners), the first laid, whatever order the buckets give them in. Most back lots stand by a
// way, so the near buckets are searched first: a way found within NEAR_REACH is the nearest.
const NEAR_REACH = 12;
function towardWay(ctx, u, v) {
  let best = WAY_REACH,
    first = -1,
    toward = null;
  const look = way => {
    const x = u - way.u,
      y = v - way.v,
      along = x * way.au + y * way.av,
      across = y * way.au - x * way.av,
      gu = Math.abs(along) - way.hw,
      gv = Math.abs(across) - way.hd;
    if (gu > best || gv > best) return false;
    const gap = Math.hypot(Math.max(gu, 0), Math.max(gv, 0));
    if (gap < best || (gap === best && first >= 0 && way.k < first)) {
      best = gap;
      first = way.k;
      // the way's normal (-av, au), pointing from the lot's side across to the way
      const side = across < 0 ? 1 : -1;
      toward = [-way.av * side, way.au * side];
    }
    return false;
  };
  ctx.ways.some(u, v, NEAR_REACH, look);
  if (!(toward && best <= NEAR_REACH)) ctx.ways.some(u, v, WAY_REACH, look);
  return toward && { toward, gap: best };
}

function stampLot(plan, { u, v, w, d, du, dv }, index) {
  stampRect(plan, u, v, w / 2 - 0.1, d / 2 - 0.1, -dv, du, HOUSE, index);
}

// Whether the grid has taken a cell that `rectFree` would test, looked at first where a lot is most often turned away: its
// middle and a metre in from each corner (each such cell's centre stands inside the rectangle it scans).
function cornerTaken(plan, { u, v, au, av, hw, hd }) {
  const a = hw - 1.35,
    b = hd - 1.35;
  if (a < 0 || b < 0) return false;
  if (plan.at(u, v) !== FREE) return true;
  for (const [x, y] of [
    [a, b],
    [-a, b],
    [a, -b],
    [-a, -b],
  ])
    if (plan.at(u + x * au - y * av, v + x * av + y * au) !== FREE) return true;
  return false;
}

function addLot(ctx, lot, reserved = false) {
  const { plan, lots } = ctx,
    rect = lotRect(lot);
  if (
    !reserved &&
    (cornerTaken(plan, rect) || presses(ctx, rect) || !rectFree(plan, lot.u, lot.v, rect.hw - 0.35, rect.hd - 0.35, rect.au, rect.av))
  )
    return false;
  stampLot(plan, lot, lots.length);
  lots.push(lot);
  ctx.placed.add(rect);
  return true;
}

// A back lot's place is found on a coarse scan: where it presses on what stands by, it is tried again moved a little along its
// frontage or back from its front (metres, in the lot's own frame), and stands at the first place that is clear.
const NUDGES = [
  [0, 0],
  [0.7, 0],
  [-0.7, 0],
  [0, -0.7],
  [0.7, -0.7],
  [-0.7, -0.7],
  [1.4, 0],
  [-1.4, 0],
  [0, -1.4],
];
function addNudged(ctx, lot) {
  const { u, v, du, dv } = lot;
  for (const [a, b] of NUDGES) {
    lot.u = u - dv * a + du * b;
    lot.v = v + du * a + dv * b;
    if (addLot(ctx, lot)) return true;
  }
  lot.u = u;
  lot.v = v;
  return false;
}

function rowAlong(ctx, rng, line) {
  const plan = ctx.plan;
  const kind = line.kind;
  const [w0, w1] = LOT_W[kind];
  const [d0, d1] = LOT_D[kind];
  for (let i = 0; i + 1 < line.pts.length; i++) {
    const [u0, v0] = line.pts[i];
    const [u1, v1] = line.pts[i + 1];
    const len = Math.hypot(u1 - u0, v1 - v0);
    const tu = (u1 - u0) / len;
    const tv = (v1 - v0) / len;
    for (const side of [-1, 1]) {
      const nu = -tv * side;
      const nv = tu * side;
      let s = rng() * 2;
      while (s < len - 2) {
        const w = Math.min(w0 + rng() * (w1 - w0), len - s);
        const d = d0 + rng() * (d1 - d0);
        // Where the full lot presses on a bend's next leg or a lot already standing, a shallower or narrower one may still fit.
        let placed = 0;
        for (const [lw, ld] of [
          [w, d],
          [w, d0],
          [w * 0.6, d],
          [w * 0.6, d0],
        ]) {
          const out = line.w / 2 + GAP + ld / 2;
          const u = u0 + tu * (s + lw / 2) + nu * out;
          const v = v0 + tv * (s + lw / 2) + nv * out;
          const lot = {
            u,
            v,
            w: lw,
            d: ld,
            du: -nu,
            dv: -nv,
            faces: line.souk ? 'souk' : kind,
            district: districtAt(plan, u, v).id,
            street: line.id,
          };
          if (lw > 4.2 && addLot(ctx, lot)) {
            placed = lw;
            break;
          }
        }
        s += placed || 1.5;
      }
    }
  }
}

function lotProbe(plan, lot, a, b, house = false) {
  const { u, v, du, dv } = lot;
  const au = -dv;
  const av = du;
  const pu = u + au * a + du * b;
  const pv = v + av * a + dv * b;
  return house ? plan.houseAt(pu, pv) : plan.at(pu, pv);
}

const frontOf = (plan, lot) => lotProbe(plan, lot, 0, lot.d / 2 + 0.8);

function aroundLot(plan, lot) {
  const { w, d } = lot;
  const probe = (a, b) => [lotProbe(plan, lot, a, b), lotProbe(plan, lot, a, b, true)];
  return [probe(0, d / 2 + 0.8), probe(0, -d / 2 - 0.8), probe(w / 2 + 0.8, 0), probe(-w / 2 - 0.8, 0)];
}

// A terrace's lot shares its side walls with the built lots beside it in the ring, which touch it only at their fronts, where
// the probes beside its middle would find the gap between their backs: its +x side is the lot before it round the ring, its
// -x side the lot after.
function terraceSides(lots, lot) {
  lot.ring.forEach((other, k) => {
    if (other !== null && !lots[other].open) lot.around[2 + k] = [HOUSE, other];
  });
}

function fillBehind(ctx, rng, styles) {
  const plan = ctx.plan,
    p = plan.p,
    older = plan.town.oldGrid,
    // its facing in the town's frame, where yaw 0 is the frame's own (-v)
    grid = older && { ...older, toward: [-Math.sin(older.yaw), -Math.cos(older.yaw)] };
  const ways = [STREET, LANE, SQUARE];
  for (let v = 8; v < p.depth - 8; v += 3) {
    for (let u = -p.half + 8; u < p.half - 8; u += 3) {
      if (plan.at(u, v) !== FREE) continue;
      const district = districtAt(plan, u, v);
      const style = styles?.[district.id] ?? DEFAULT_STYLE;
      const sizes = rng() < style.court + 0.25 ? COURT_SIZES : [BACK_LOT];
      for (const [w, d] of sizes) {
        const ww = w * (0.9 + rng() * 0.2);
        const dd = d * (0.9 + rng() * 0.2);
        const cu = u + ww / 2 - 1;
        const cv = v + dd / 2 - 1;
        // Squared to the nearest way and turned toward it first, then along it either way, then away; with none near, to
        // the town's frame. Here and there a lot standing back from its way keeps the town's older grid (`oldGrid`).
        const way = towardWay(ctx, cu, cv),
          old = grid && (!way || way.gap > grid.back) && gridHash(cu, cv) < grid.share;
        const [nu, nv] = old ? grid.toward : (way?.toward ?? [0, -1]);
        let best = null;
        for (const [du, dv, across] of [
          [nu, nv, true],
          [-nv, nu, false],
          [nv, -nu, false],
          [-nu, -nv, true],
        ]) {
          const lot = { u: cu, v: cv, w: across ? ww : dd, d: across ? dd : ww, du, dv, faces: 'court', district: district.id };
          if (old) lot.older = true;
          const front = frontOf(plan, lot);
          if (ways.includes(front)) {
            best = lot;
            break;
          }
          if (!best && front === FREE) best = lot;
        }
        if (best && addNudged(ctx, best)) {
          best.court = w > BACK_LOT[0] + 1 && rng() < style.court * 1.6;
          break;
        }
      }
    }
  }
}

// In compact towns, leaves 15% of outermost ordinary lots unbuilt before building walls, lanterns or party-wall checks.
function openOuterLots(plan, lots, ground) {
  const depth = lot => Math.min(plan.p.half - Math.abs(lot.u), lot.v, plan.p.depth - lot.v);
  const outer = lots.filter(lot => !lot.street && !lot.court && !lot.compound && lot.faces !== 'souk').sort((a, b) => depth(a) - depth(b));
  for (const lot of outer.slice(0, Math.round(lots.length * 0.15))) lot.open = true;
  // Rebuild occupancy from pre-house ground and the lots that remain built so edges stay exact.
  plan.cells.set(ground);
  plan.owner.fill(-1);
  lots.forEach((lot, i) => {
    if (!lot.open) stampLot(plan, lot, i);
  });
}

// Leaves all but `keep` of the built lots open (yards and gardens): the back lots first, then those of a compound's ring, a
// street's frontage last, each rank in an order hashed from where the lots stand; then rebuilds the occupancy as openOuterLots does.
function keepLots(plan, lots, keep, ground) {
  const rank = lot => (lot.street ? 2 : lot.compound ? 1 : 0) + lotHash(lot);
  const built = lots.filter(lot => !lot.open).sort((a, b) => rank(a) - rank(b));
  for (const lot of built.slice(0, Math.max(0, built.length - keep))) lot.open = true;
  plan.cells.set(ground);
  plan.owner.fill(-1);
  lots.forEach((lot, i) => {
    if (!lot.open) stampLot(plan, lot, i);
  });
}

/**
 * Subdivides a laid-out town plan into building lots along its streets, market lanes, secondary lanes, and interior
 * pockets, probing each lot's four neighbours and tagging its frontage type.
 * @param {object} plan - Populated town plan from `layTown`. Its `town.oldGrid` `{ yaw, share, back }`, where given, keeps a
 *   hashed `share` of the back lots standing more than `back` metres from their way squared to an older street grid turned
 *   `yaw` radians from the town's frame (the buildings of an older town standing among the new).
 * @param {() => number} rng - Seeded random generator.
 * @param {object} [options] - District styles and frontage overrides.
 * @param {object} [options.frontages] - Optional `{ streets?, blocks?, districts? }` frontage rules.
 * @param {Record<string, { court: number }>} [options.styles] - Per-district courtyard probability table.
 * @param {number} [options.keep] - How many lots to build at most: the rest are left open as yards and gardens, the back
 *   lots first and a street's frontage last, chosen by where they stand so the town's random stream is unchanged.
 * @returns {Array<object>} Placed lots `{ u, v, w, d, du, dv, faces, district, street?, court?, older?, open?, around, frontage }`.
 */
export function townLots(plan, rng, { frontages = null, styles = null, keep = Infinity } = {}) {
  const lots = [];
  const ctx = lotContext(plan, lots);
  const ground = plan.town.compactHousing || keep < Infinity ? plan.cells.slice() : null;
  // Houses front the canals first: a street's row along each bank, out at the canal's reserve.
  for (const canal of plan.p.canals ?? [])
    rowAlong(ctx, rng, { id: canal.id, pts: canal.pts, w: canalHalfWidth(canal) * 2, kind: 'street' });
  for (const line of plan.lines) if (line.kind === 'street' && !line.souk) rowAlong(ctx, rng, line);
  for (const line of plan.lines) if (line.souk) rowAlong(ctx, rng, { ...line, kind: 'lane' });
  for (const line of plan.lines) if (line.kind === 'lane') rowAlong(ctx, rng, line);
  fillBehind(ctx, rng, styles);
  // A compound's own circle is reserved first, so only its inward-facing lots may build there.
  for (const lot of compoundLots(plan, rng)) addLot(ctx, lot, true);
  if (plan.town.compactHousing) openOuterLots(plan, lots, ground);
  if (keep < Infinity) keepLots(plan, lots, keep, ground);
  lots.forEach((lot, i) => {
    // a terrace's lots are offsets in the ring: make them the lots' places in the town's list
    if (lot.ring) lot.ring = lot.ring.map(step => (step === null ? null : i + step));
  });
  for (const lot of lots) {
    lot.around = aroundLot(plan, lot);
    if (lot.ring) terraceSides(lots, lot);
    const block = frontages?.blocks?.find(b => lot.u >= b.u0 && lot.u <= b.u1 && lot.v >= b.v0 && lot.v <= b.v1);
    lot.frontage =
      frontages?.streets[lot.street] ?? (lot.faces === 'souk' ? 'bazaar' : (block?.frontage ?? frontages?.districts?.[lot.district]));
  }
  return lots;
}
