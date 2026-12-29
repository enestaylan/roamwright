/**
 * Walled-town street and district grid planner: allocates a 1-metre occupancy grid over a town frame (`u` from `-half`
 * to `+half`, `v` from `0` to `depth`), stamps reserved grounds, wall margins, squares and arterial streets, and lays
 * wandering district lanes and cross-alleys that never run parallel inside a main street's frontage; a port's cleft
 * harbour (cleft-plan.js) is kept clear along its rims. Worker-safe.
 *
 * ```js
 * const plan = layTown({
 *   ...{ half: 70, depth: 120, inland: true },
 *   town: {
 *     ...{ margin: 6, kept: [], squares: [{ id: 'market', u: -20, v: 60, w: 20, d: 18 }], streets: [{ id: 'high', w: 8, pts: [[0, 6], [0, 114]] }] },
 *     districts: [{ id: 'home', u0: -64, u1: 64, v0: 6, v1: 114, lanes: 8, alleys: 6, lane: 4 }],
 *   },
 * }, mulberry32(4));
 * const isStreet = plan.at(0, 40) === STREET;
 * ```
 *
 * @level part
 * @need a town's streets, lanes and squares laid out inside its walls
 * @module
 */

import { canalHalfWidth } from './canal-plan.js';
import { createCleft } from './cleft-plan.js';
import { paintInterior } from './town-interior.js';

/** Cell occupancy code: unbuilt free ground. */
export const FREE = 0;
/** Cell occupancy code: paved main street or cobbled lane. */
export const STREET = 1;
/** Cell occupancy code: beaten-earth lane or secondary street. */
export const LANE = 2;
/** Cell occupancy code: open paved square. */
export const SQUARE = 3;
/** Cell occupancy code: occupied by a house lot. */
export const HOUSE = 4;
/** Cell occupancy code: reserved ground or perimeter wall margin. */
export const KEPT = 5;

/** Named table of all town-grid occupancy codes. */
export const TOWN_CELL = { FREE, STREET, LANE, SQUARE, HOUSE, KEPT };

const LANE_STEP = 11; // metres between bends of a wandering lane
const FRONTAGE = 13.5; // metres a main street's frontage reaches beyond its edge (deepest lot + gap)
const ALONG = 0.8; // cosine threshold (~37 deg) above which a lane leg is considered parallel to a street
const LEAST_LANE = 16; // minimum retained length of a cut lane segment, metres

/**
 * Whether a point lies inside a town's optional outline, given as ordered legs `{ a: [u,v], b: [u,v] }`.
 * Without an outline every point in the ordinary rectangular frame is inside.
 * @param {object} p - Town plan descriptor with an optional `outline` array.
 * @param {number} u - Town-frame U in metres.
 * @param {number} v - Town-frame V in metres.
 * @returns {boolean} True inside the wall.
 */
export function insideOutline(p, u, v) {
  if (!p.outline) return true;
  let inside = false;
  for (const leg of p.outline) {
    const [ax, av] = leg.a,
      [bx, bv] = leg.b;
    if (av > v !== bv > v && u < ((bx - ax) * (v - av)) / (bv - av) + ax) inside = !inside;
  }
  return inside;
}

/**
 * How far a point lies outside a town's outline, in metres: 0 inside it (or for a town without one), else the distance to
 * its nearest leg.
 * @param {object} p - Town plan descriptor with an optional `outline` array.
 * @param {number} u - Town-frame U in metres.
 * @param {number} v - Town-frame V in metres.
 * @param {number} [limit=Infinity] - Cap the result when farther legs have no influence.
 * @returns {number} Metres outside the wall.
 */
export function outsideOutline(p, u, v, limit = Infinity) {
  if (!p.outline || insideOutline(p, u, v)) return 0;
  let nearest = limit;
  for (const leg of p.outline) {
    const [fromU, fromV] = leg.a,
      [toU, toV] = leg.b;
    if (
      (fromU - u >= nearest && toU - u >= nearest) ||
      (u - fromU >= nearest && u - toU >= nearest) ||
      (fromV - v >= nearest && toV - v >= nearest) ||
      (v - fromV >= nearest && v - toV >= nearest)
    )
      continue;
    const du = toU - fromU,
      dv = toV - fromV,
      t = Math.max(0, Math.min(1, ((u - fromU) * du + (v - fromV) * dv) / (du * du + dv * dv || 1)));
    nearest = Math.min(nearest, Math.hypot(u - fromU - du * t, v - fromV - dv * t));
  }
  return nearest;
}

// Reusable row-span scratch bounds for turned-rectangle rasterisation.
const span = { from: 0, to: -1 };
const SPAN_MARGIN = 1;
const STEEP = 1e-6;

/**
 * Allocates an empty 1-metre town occupancy grid for city plan `layout`.
 * @param {{ half: number, depth: number, town: object }} layout - City plan with half-width, inland depth, and `town` data.
 * @returns {{
 *   p: object,
 *   town: object,
 *   nu: number,
 *   nv: number,
 *   cells: Uint8Array,
 *   owner: Int32Array,
 *   lines: Array<object>,
 *   kept: Array<object>,
 *   squares: Array<object>,
 *   at: (u: number, v: number) => number,
 *   houseAt: (u: number, v: number) => number,
 *   index: (u: number, v: number) => number,
 * }}
 */
export function townPlan(layout) {
  const columns = Math.ceil(layout.half * 2);
  const rows = Math.ceil(layout.depth);
  const cells = new Uint8Array(columns * rows);
  const owner = new Int32Array(columns * rows).fill(-1);
  const index = (u, v) => {
    const i = Math.floor(u + layout.half);
    const j = Math.floor(v);
    return i < 0 || j < 0 || i >= columns || j >= rows ? -1 : j * columns + i;
  };
  const result = {
    p: layout,
    town: layout.town,
    nu: columns,
    nv: rows,
    cells,
    owner,
    lines: [],
    kept: [],
    squares: [],
    at: (u, v) => {
      const i = index(u, v);
      return i < 0 ? KEPT : cells[i];
    },
    houseAt: (u, v) => {
      const i = index(u, v);
      return i < 0 ? -1 : owner[i];
    },
    index,
  };
  if (layout.outline) paintInterior(result, cells, KEPT, FREE);
  return result;
}

function rowSpan(middleU, middleV, halfAlong, halfAcross, du, dv, v) {
  const reach = Math.hypot(halfAlong, halfAcross) + 1;
  const y = v + 0.5 - middleV;
  let lowest = -Infinity;
  let highest = Infinity;
  // |x du + y dv| <= halfAlong and |y du - x dv| <= halfAcross for x = u + 0.5 - middleU
  if (Math.abs(du) > STEEP) {
    const a = (-halfAlong - y * dv) / du;
    const b = (halfAlong - y * dv) / du;
    lowest = Math.max(lowest, Math.min(a, b));
    highest = Math.min(highest, Math.max(a, b));
  }
  if (Math.abs(dv) > STEEP) {
    const a = (y * du - halfAcross) / dv;
    const b = (y * du + halfAcross) / dv;
    lowest = Math.max(lowest, Math.min(a, b));
    highest = Math.min(highest, Math.max(a, b));
  }
  span.from = Math.max(Math.floor(middleU - reach), Math.floor(middleU + lowest - 0.5 - SPAN_MARGIN));
  span.to = Math.min(middleU + reach, middleU + highest - 0.5 + SPAN_MARGIN);
  return span;
}

/**
 * Stamps every grid cell whose centre falls inside an oriented rectangle with occupancy `code` and optional house owner.
 * @param {object} plan - Town plan from `townPlan`.
 * @param {number} middleU - Rectangle centre U in metres.
 * @param {number} middleV - Rectangle centre V in metres.
 * @param {number} halfAlong - Half-extent along local U axis in metres.
 * @param {number} halfAcross - Half-extent along local V axis in metres.
 * @param {number} du - Unit vector U component of rectangle's local U axis.
 * @param {number} dv - Unit vector V component of rectangle's local U axis.
 * @param {number} code - Occupancy code to write.
 * @param {number} [owner=-1] - Optional house index written into `plan.owner` when `>= 0`.
 * @param {boolean} [onlyFree=false] - When true, only overwrites cells currently equal to `FREE`.
 * @returns {number} Number of cells stamped.
 */
export function stampRect(plan, middleU, middleV, halfAlong, halfAcross, du, dv, code, owner = -1, onlyFree = false) {
  const reach = Math.hypot(halfAlong, halfAcross) + 1;
  let n = 0;
  for (let v = Math.floor(middleV - reach); v <= middleV + reach; v++) {
    const { from, to } = rowSpan(middleU, middleV, halfAlong, halfAcross, du, dv, v);
    for (let u = from; u <= to; u++) {
      const x = u + 0.5 - middleU;
      const y = v + 0.5 - middleV;
      const a = x * du + y * dv;
      const b = -x * dv + y * du;
      if (Math.abs(a) > halfAlong || Math.abs(b) > halfAcross) continue;
      const i = plan.index(u + 0.5, v + 0.5);
      if (i < 0 || (onlyFree && plan.cells[i] !== FREE)) continue;
      plan.cells[i] = code;
      if (owner >= 0) plan.owner[i] = owner;
      n++;
    }
  }
  return n;
}

/**
 * Stamps every grid cell whose centre falls within radius `r` of `(cu, cv)` as `code`.
 * @param {object} plan - Town plan from `townPlan`.
 * @param {number} cu - Disc centre U in metres.
 * @param {number} cv - Disc centre V in metres.
 * @param {number} r - Disc radius in metres.
 * @param {number} code - Occupancy code to write.
 * @returns {void}
 */
export function stampDisc(plan, cu, cv, r, code) {
  for (let v = Math.floor(cv - r); v <= cv + r; v++) {
    for (let u = Math.floor(cu - r); u <= cu + r; u++) {
      const i = plan.index(u + 0.5, v + 0.5);
      if (i >= 0 && Math.hypot(u + 0.5 - cu, v + 0.5 - cv) <= r) plan.cells[i] = code;
    }
  }
}

/**
 * Stamps a reserved ground or square descriptor (a disc when `area.r` is set, otherwise an axis-aligned rectangle).
 * @param {object} plan - Town plan from `townPlan`.
 * @param {{ u: number, v: number, r?: number, w?: number, d?: number }} area - Area descriptor in metres.
 * @param {number} code - Occupancy code to write.
 * @returns {void}
 */
export function stampArea(plan, area, code) {
  if (area.r) stampDisc(plan, area.u, area.v, area.r, code);
  else stampRect(plan, area.u, area.v, area.w / 2, area.d / 2, 1, 0, code);
}

/**
 * Returns true if every cell whose centre falls inside an oriented rectangle is `FREE` (out-of-bounds cells count as taken).
 * @param {object} plan - Town plan from `townPlan`.
 * @param {number} cu - Rectangle centre U in metres.
 * @param {number} cv - Rectangle centre V in metres.
 * @param {number} hu - Half-extent along local U axis in metres.
 * @param {number} hv - Half-extent along local V axis in metres.
 * @param {number} du - Unit vector U component of local U axis.
 * @param {number} dv - Unit vector V component of local U axis.
 * @returns {boolean}
 */
export function rectFree(plan, cu, cv, hu, hv, du, dv) {
  return rectClear(plan, cu, cv, hu, hv, du, dv, false);
}

// Lots need empty land. A lane may cross other ways but must clear reserved ground.
function rectClear(plan, cu, cv, hu, hv, du, dv, lane) {
  const r = Math.hypot(hu, hv) + 1;
  for (let v = Math.floor(cv - r); v <= cv + r; v++) {
    const { from, to } = rowSpan(cu, cv, hu, hv, du, dv, v);
    for (let u = from; u <= to; u++) {
      const x = u + 0.5 - cu;
      const y = v + 0.5 - cv;
      const a = x * du + y * dv;
      const b = -x * dv + y * du;
      if (Math.abs(a) > hu || Math.abs(b) > hv) continue;
      const i = plan.index(u + 0.5, v + 0.5);
      if (i < 0 || (lane ? plan.cells[i] === KEPT : plan.cells[i] !== FREE)) return false;
    }
  }
  return true;
}

/**
 * Stamps a polyline of points as a way of width `w` with overlapping caps at bends so corners have no gaps.
 * @param {object} plan - Town plan from `townPlan`.
 * @param {Array<[number, number]>} pts - Polyline vertices `[u, v]` in metres.
 * @param {number} w - Way width in metres.
 * @param {number} code - Occupancy code to write.
 * @returns {void}
 */
export function stampLine(plan, pts, w, code) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [u0, v0] = pts[i];
    const [u1, v1] = pts[i + 1];
    const len = Math.hypot(u1 - u0, v1 - v0);
    if (len < 0.01) continue;
    stampRect(plan, (u0 + u1) / 2, (v0 + v1) / 2, len / 2 + w / 2, w / 2, (u1 - u0) / len, (v1 - v0) / len, code);
  }
}

function wander(rng, from, to, crook) {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const n = Math.max(1, Math.round(len / LANE_STEP));
  const nu = -(to[1] - from[1]) / len;
  const nv = (to[0] - from[0]) / len;
  const pts = [from];
  let off = 0;
  for (let k = 1; k < n; k++) {
    off = Math.max(-crook, Math.min(crook, off + (rng() - 0.5) * crook * 1.6));
    const t = k / n;
    pts.push([from[0] + (to[0] - from[0]) * t + nu * off, from[1] + (to[1] - from[1]) * t + nv * off]);
  }
  pts.push(to);
  return pts;
}

function districtLanes(plan, rng, district) {
  const out = [];
  if (district.lanes > 0) {
    for (let u = district.u0 + district.lanes * (0.5 + rng() * 0.3); u < district.u1 - 8; u += district.lanes * (0.75 + rng() * 0.5)) {
      const v0 = district.v0 - 4;
      const v1 = rng() < 0.25 ? district.v0 + (district.v1 - district.v0) * (0.5 + rng() * 0.3) : district.v1 + 4;
      out.push(wander(rng, [u + (rng() - 0.5) * 6, v0], [u + (rng() - 0.5) * 10, v1], district.crook));
    }
  }
  if (district.alleys > 0) {
    for (let v = district.v0 + district.alleys * (0.45 + rng() * 0.3); v < district.v1 - 8; v += district.alleys * (0.7 + rng() * 0.6)) {
      let u = district.u0 - 4;
      while (u < district.u1) {
        const run = 40 + rng() * 90;
        const end = Math.min(district.u1 + 4, u + run);
        if (rng() < 0.82) out.push(wander(rng, [u, v + (rng() - 0.5) * 8], [end, v + (rng() - 0.5) * 8], district.crook));
        u = end + (rng() < 0.5 ? 0 : 10 + rng() * 20);
      }
    }
  }
  return out;
}

// Prevents a lane leg from running parallel inside a main street's house frontage and starving it of street-facing lots.
function alongStreet(streets, from, to, width) {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const alongU = (to[0] - from[0]) / len;
  const alongV = (to[1] - from[1]) / len;
  const samples = Math.max(1, Math.ceil(len / 3));
  for (const s of streets) {
    const reach = s.w / 2 + FRONTAGE + width / 2;
    for (let i = 0; i + 1 < s.pts.length; i++) {
      const [su0, sv0] = s.pts[i];
      const [su1, sv1] = s.pts[i + 1];
      const sl = Math.hypot(su1 - su0, sv1 - sv0);
      const su = (su1 - su0) / sl;
      const sv = (sv1 - sv0) / sl;
      if (Math.abs(alongU * su + alongV * sv) < ALONG) continue;
      for (let k = 0; k <= samples; k++) {
        const u = from[0] + (to[0] - from[0]) * (k / samples) - su0;
        const v = from[1] + (to[1] - from[1]) * (k / samples) - sv0;
        const t = Math.max(0, Math.min(sl, u * su + v * sv));
        if (Math.hypot(u - su * t, v - sv * t) < reach) return true;
      }
    }
  }
  return false;
}

function lanePieces(streets, pts, width, skip) {
  const pieces = [];
  let piece = [pts[0]];
  let len = 0;
  const close = () => {
    if (piece.length > 1 && len >= LEAST_LANE) pieces.push(piece);
  };
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (alongStreet(streets, a, b, width) || skip?.(a, b)) {
      close();
      piece = [b];
      len = 0;
    } else {
      piece.push(b);
      len += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
  }
  close();
  return pieces;
}

/**
 * Keeps a cleft harbour's cut and the room along its rims (`keep` beyond them) free of houses and lanes.
 * @param {object} plan - Town plan from `townPlan`.
 * @param {import('./cleft-plan.js').Cleft} cleft - The cleft (cleft-plan.js).
 * @returns {void}
 */
export function keepCleft(plan, cleft) {
  const { line, lengths } = cleft;
  for (let i = 0; i + 1 < line.length / 2; i++) {
    const [u0, v0, u1, v1] = line.subarray(2 * i, 2 * i + 4),
      len = Math.hypot(u1 - u0, v1 - v0);
    if (len < 0.01) continue;
    const reach = cleft.halfAt((lengths[i] + lengths[i + 1]) / 2) + cleft.ledge + cleft.keep;
    // each leg runs on past its ends by its reach, so the cut's bends and its apex are kept whole
    stampRect(plan, (u0 + u1) / 2, (v0 + v1) / 2, len / 2 + reach, reach, (u1 - u0) / len, (v1 - v0) / len, KEPT);
  }
}

/**
 * Keeps a navigable canal network's water and embankments free of houses, lanes and street paving.
 * @param {object} plan - Town plan from `townPlan`.
 * @param {Array<{ pts: Array<[number, number]>, width?: number, wallWidth?: number, margin?: number, halfWidth?: number }>} canals - Canal reaches in town coordinates.
 * @returns {void}
 */
export function keepCanals(plan, canals) {
  for (const canal of canals ?? []) {
    const pts = canal.pts ?? [];
    const reach = canalHalfWidth(canal);
    for (let i = 0; i + 1 < pts.length; i++) {
      const [u0, v0] = pts[i];
      const [u1, v1] = pts[i + 1];
      const len = Math.hypot(u1 - u0, v1 - v0);
      if (len < 0.01) continue;
      stampRect(plan, (u0 + u1) / 2, (v0 + v1) / 2, len / 2 + reach, reach, (u1 - u0) / len, (v1 - v0) / len, KEPT);
    }
  }
}

// The grid includes square end caps, tower sites and landings. Testing the full footprint
// here keeps walkers on the stamped path even where a canal turns away from a bank.
function crossesReserve(plan, [u0, v0], [u1, v1], w) {
  const len = Math.hypot(u1 - u0, v1 - v0);
  return len === 0 || !rectClear(plan, (u0 + u1) / 2, (v0 + v1) / 2, (len + w) / 2, w / 2, (u1 - u0) / len, (v1 - v0) / len, true);
}

/**
 * Lays out a walled town's occupancy grid: reserved areas, perimeter wall margins, paved squares, arterial streets, and
 * wandering district lanes clipped clear of street frontages (and optional navigable canals in `layout.canals`).
 * @param {object} layout - City plan descriptor (`{ half, depth, inland?, canals?, town: { margin, kept, squares, streets, districts } }`).
 * @param {() => number} rng - Seeded random generator.
 * @param {Array<object>} [open=[]] - Additional open/reserved rectangles `{ u, v, w, d, paved? }` kept clear of houses.
 * @returns {object} Populated town plan.
 */
export function layTown(layout, rng, open = []) {
  const plan = townPlan(layout);
  const t = layout.town;
  const m = t.margin;
  plan.kept = [...t.kept, ...open];
  for (const k of plan.kept) stampArea(plan, k, KEPT);
  for (const camp of t.camps ?? []) stampDisc(plan, camp.u, camp.v, camp.r, KEPT);
  if (layout.cleft) keepCleft(plan, createCleft(layout.cleft));
  stampRect(plan, -layout.half + m / 2, layout.depth / 2, m / 2, layout.depth / 2, 1, 0, KEPT);
  stampRect(plan, layout.half - m / 2, layout.depth / 2, m / 2, layout.depth / 2, 1, 0, KEPT);
  stampRect(plan, 0, layout.depth - m / 2, layout.half, m / 2, 1, 0, KEPT);
  if (layout.inland) stampRect(plan, 0, m / 2, layout.half, m / 2, 1, 0, KEPT);
  for (const s of t.squares) {
    stampArea(plan, s, SQUARE);
    plan.squares.push(s);
  }
  for (const s of t.streets) {
    stampLine(plan, s.pts, s.w, s.earth ? LANE : STREET);
    plan.lines.push({ ...s, kind: 'street' });
  }
  if (layout.canals?.length) keepCanals(plan, layout.canals);
  for (const district of t.districts) {
    for (const lane of districtLanes(plan, rng, district)) {
      const width = district.lane * (0.85 + rng() * 0.3);
      const skip = layout.canals?.length ? (a, b) => crossesReserve(plan, a, b, width) : null;
      for (const pts of lanePieces(t.streets, lane, width, skip)) {
        for (let i = 0; i + 1 < pts.length; i++) {
          const [u0, v0] = pts[i];
          const [u1, v1] = pts[i + 1];
          const len = Math.hypot(u1 - u0, v1 - v0);
          stampRect(
            plan,
            (u0 + u1) / 2,
            (v0 + v1) / 2,
            len / 2 + width / 2,
            width / 2,
            (u1 - u0) / len,
            (v1 - v0) / len,
            district.cobbled ? STREET : LANE,
            -1,
            true,
          );
        }
        plan.lines.push({ pts, w: width, kind: 'lane', district: district.id });
      }
    }
  }
  return plan;
}

/**
 * Returns the first district rectangle holding `(u, v)`, or the town's first district as fallback.
 * @param {object} plan - Town plan from `layTown`.
 * @param {number} u - Town-frame U in metres.
 * @param {number} v - Town-frame V in metres.
 * @returns {object} District descriptor.
 */
export function districtAt(plan, u, v) {
  const ds = plan.town.districts;
  return ds.find(d => u >= d.u0 && u <= d.u1 && v >= d.v0 && v <= d.v1) ?? ds[0];
}
