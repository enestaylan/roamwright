/**
 * Walled-town building-lot subdivision: places shoulder-to-shoulder lots along arterial streets, canal quays, covered
 * market lanes and secondary lanes, fills interior pockets with courtyard or small back lots, optionally opens the outermost ordinary lots in compact towns, and probes each lot's four neighbours for
 * party-wall coverage. Each block (`town-blocks.js`) takes one or two alignments from its longest frontages: a row lot on a
 * frontage within a few degrees of one is squared to it, a back lot to the row it backs onto, a block's core to its longest
 * frontage. No lot presses into another lot, a way, a canal's reserve, a square or kept ground by more than a
 * party wall's touch: each is checked exactly against its neighbours as well as on the occupancy grid. Worker-safe.
 *
 * ```js
 * const districts = [{ id: 'home', u0: -64, u1: 64, v0: 6, v1: 114, lanes: 8, alleys: 6, lane: 4 }];
 * const plan = layTown({ half: 70, depth: 120, inland: true, town: { margin: 6, kept: [], squares: [], streets: [{ id: 'high', w: 8, pts: [[0, 6], [0, 114]] }], districts } }, mulberry32(4));
 * const lots = townLots(plan, mulberry32(5)); // each its place, its width and depth, and the street it faces
 * ```
 *
 * @level place
 * @need building plots along the streets and lanes of a town
 * @module
 */

import { rectanglePenetration } from '../../math/plane/rectangles.js';
import { canalHalfWidth } from './canal-plan.js';
import { alignmentOf, townBlocks } from './town-blocks.js';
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
const QUARTER = Math.PI / 2;
const BUCKET = 24; // metres a side of the buckets lots and ways are filed in for the exact check
const WAY_REACH = 40; // metres a back lot looks for the way it turns toward; in a block with no frontage, it is squared to it
const LANE_TURN = Math.PI / 4; // a winding lane's row stands square to its block, however the lane turns between its houses
const OLD_BLOCK = 25000; // square metres: the most of a block that may keep a town's older grid
const BACKS_ON = 10; // metres from a back lot's middle to the row it backs onto and takes its alignment from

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
  const bounds = [
    ...plan.lines.filter(line => line.kind === 'street'),
    ...(plan.p.canals ?? []).map(canal => ({ pts: canal.pts, w: canalHalfWidth(canal) * 2 })),
  ];
  const ctx = { plan, lots, ways: createBuckets(), blocks: createBuckets(), placed: createBuckets(), rows: createBuckets() };
  ctx.blockMap = townBlocks(plan, bounds);
  // a hashed few small blocks keep the town's older grid (`town.oldGrid`), their back lots and lane rows together
  const older = plan.town.oldGrid;
  ctx.oldAlignment = older ? alignmentOf(-Math.sin(older.yaw), -Math.cos(older.yaw)) : null;
  ctx.oldBlock = block =>
    !!older &&
    block >= 0 &&
    ctx.blockMap.main(block) !== null &&
    ctx.blockMap.size(block) <= OLD_BLOCK &&
    gridHash(...ctx.blockMap.seedOf(block)) < older.share;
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
// The same, drawn otherwise: which blocks' cores keep a town's older grid (`town.oldGrid`).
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
function cornerTaken(plan, { u, v, au: alongU, av: alongV, hw, hd }) {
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
    if (plan.at(u + x * alongU - y * alongV, v + x * alongV + y * alongU) !== FREE) return true;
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
  const [leastWidth, mostWidth] = LOT_W[kind];
  const [leastDepth, mostDepth] = LOT_D[kind];
  for (let i = 0; i + 1 < line.pts.length; i++) {
    const [u0, v0] = line.pts[i];
    const [u1, v1] = line.pts[i + 1];
    const len = Math.hypot(u1 - u0, v1 - v0);
    const alongU = (u1 - u0) / len;
    const alongV = (v1 - v0) / len;
    for (const side of [-1, 1]) {
      const outU = -alongV * side;
      const outV = alongU * side;
      let travelled = rng() * 2;
      while (travelled < len - 2) {
        const width = Math.min(leastWidth + rng() * (mostWidth - leastWidth), len - travelled);
        const depth = leastDepth + rng() * (mostDepth - leastDepth);
        // Where the full lot presses on a bend's next leg or a lot already standing, a shallower or narrower one may still fit.
        let placed = 0;
        // squared to its block's alignment where its leg runs within a few degrees of it: turned by delta off the leg
        const block = ctx.blockMap.sideBlock(line.pts, i, side, line.w, travelled + width / 2),
          along = alignmentOf(alongU, alongV),
          old = kind === 'lane' && ctx.oldBlock(block),
          squared = old
            ? ctx.oldAlignment
            : block < 0
              ? along
              : ctx.blockMap.alignment(block, along, kind === 'lane' ? LANE_TURN : undefined),
          delta = ((((squared - along + Math.PI / 4) % QUARTER) + QUARTER) % QUARTER) - Math.PI / 4,
          cos = Math.cos(delta),
          sin = Math.sin(delta);
        for (const [lotWidth, lotDepth] of [
          [width, depth],
          [width, leastDepth],
          [width * 0.6, depth],
          [width * 0.6, leastDepth],
        ]) {
          // its reach across the leg and along it, turned
          const out = line.w / 2 + GAP + (lotWidth / 2) * Math.abs(sin) + (lotDepth / 2) * cos,
            run = (lotWidth / 2) * cos + (lotDepth / 2) * Math.abs(sin);
          const u = u0 + alongU * (travelled + run) + outU * out;
          const v = v0 + alongV * (travelled + run) + outV * out;
          const lot = {
            u,
            v,
            w: lotWidth,
            d: lotDepth,
            du: -outU * cos + outV * sin,
            dv: -outV * cos - outU * sin,
            faces: line.souk ? 'souk' : kind,
            district: districtAt(plan, u, v).id,
            street: line.id,
          };
          if (old) lot.older = true;
          if (lotWidth > 4.2 && addLot(ctx, lot)) {
            ctx.rows.add({ ...lotRect(lot), block: ctx.blockMap.blockAt(u, v), facing: [lot.du, lot.dv] });
            placed = run * 2;
            break;
          }
        }
        travelled += placed || 1.5;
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

// The row a back lot at (u, v) backs onto: the nearest row lot of its block within BACKS_ON, or null.
function backsOnto(ctx, block, u, v) {
  let best = BACKS_ON,
    row = null;
  ctx.rows.some(u, v, BACKS_ON, lot => {
    if (lot.block !== block) return false;
    const x = u - lot.u,
      y = v - lot.v,
      gap = Math.hypot(Math.max(Math.abs(x * lot.au + y * lot.av) - lot.hw, 0), Math.max(Math.abs(y * lot.au - x * lot.av) - lot.hd, 0));
    if (gap < best) [best, row] = [gap, lot];
    return false;
  });
  return row;
}

function fillBehind(ctx, rng, styles) {
  const plan = ctx.plan,
    p = plan.p,
    blocks = ctx.blockMap,
    grid = ctx.oldAlignment === null ? null : [Math.cos(ctx.oldAlignment), Math.sin(ctx.oldAlignment)];
  const ways = [STREET, LANE, SQUARE];
  for (let v = 8; v < p.depth - 8; v += 3) {
    for (let u = -p.half + 8; u < p.half - 8; u += 3) {
      if (plan.at(u, v) !== FREE) continue;
      const district = districtAt(plan, u, v);
      const style = styles?.[district.id] ?? DEFAULT_STYLE;
      const sizes = rng() < style.court + 0.25 ? COURT_SIZES : [BACK_LOT];
      // Squared to the row it backs onto, else to its block's longest frontage, else (a block with no frontage) to the
      // nearest way; a hashed few small blocks keep the town's older grid (`oldGrid`). Turned toward the nearest way first,
      // then along it either way, then away. Read once at a small lot's middle, whatever size is tried.
      const block = blocks.blockAt(u, v),
        row = backsOnto(ctx, block, u + 3, v + 3),
        main = blocks.main(block),
        old = ctx.oldBlock(block),
        toward = towardWay(ctx, u + 3, v + 3)?.toward ?? [0, -1],
        square = old ? grid : row ? row.facing : main !== null ? [Math.cos(main), Math.sin(main)] : toward;
      for (const [width, depth] of sizes) {
        const lotWidth = width * (0.9 + rng() * 0.2);
        const lotDepth = depth * (0.9 + rng() * 0.2);
        const middleU = u + lotWidth / 2 - 1;
        const middleV = v + lotDepth / 2 - 1;
        // of the square's four facings, the one nearest toward the way
        let [nu, nv] = square;
        for (let k = 0; k < 4 && nu * toward[0] + nv * toward[1] < Math.SQRT1_2 - 1e-9; k++) [nu, nv] = [-nv, nu];
        let best = null;
        for (const [du, dv, across] of [
          [nu, nv, true],
          [-nv, nu, false],
          [nv, -nu, false],
          [-nu, -nv, true],
        ]) {
          const lot = {
            u: middleU,
            v: middleV,
            w: across ? lotWidth : lotDepth,
            d: across ? lotDepth : lotWidth,
            du,
            dv,
            faces: 'court',
            district: district.id,
          };
          if (old) lot.older = true;
          const front = frontOf(plan, lot);
          if (ways.includes(front)) {
            best = lot;
            break;
          }
          if (!best && front === FREE) best = lot;
        }
        if (best && addNudged(ctx, best)) {
          best.court = width > BACK_LOT[0] + 1 && rng() < style.court * 1.6;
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
 * @param {object} plan - Populated town plan from `layTown`. Its `town.oldGrid` `{ yaw, share }`, where given, squares the
 *   back lots of a hashed `share` of its blocks' cores (those behind their rows) to an older street grid turned `yaw` radians
 *   from the town's frame: the buildings of an older town standing among the new, a court or small block together.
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
