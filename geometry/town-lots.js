/**
 * Walled-town building-lot subdivision: places shoulder-to-shoulder lots along arterial streets, covered market lanes,
 * and secondary lanes, fills interior pockets with courtyard or small back lots turned toward the nearest way, optionally
 * opens the outermost ordinary lots in compact towns, and probes each lot's four neighbours for party-wall coverage.
 * Worker-safe.
 * @module
 */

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

function stampLot(plan, { u, v, w, d, du, dv }, index) {
  stampRect(plan, u, v, w / 2 - 0.1, d / 2 - 0.1, -dv, du, HOUSE, index);
}

function addLot(plan, lots, lot, reserved = false) {
  const { u, v, w, d, du, dv } = lot;
  // Local frontage axis (au, av) runs perpendicular to the door-facing unit vector (du, dv).
  const au = -dv;
  const av = du;
  if (!reserved && !rectFree(plan, u, v, w / 2 - 0.35, d / 2 - 0.35, au, av)) return false;
  stampLot(plan, lot, lots.length);
  lots.push(lot);
  return true;
}

function rowAlong(plan, rng, line, lots) {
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
      let s = rng() * 2;
      while (s < len - 2) {
        const w = Math.min(w0 + rng() * (w1 - w0), len - s);
        const d = d0 + rng() * (d1 - d0);
        const out = line.w / 2 + GAP + d / 2;
        const nu = -tv * side;
        const nv = tu * side;
        const u = u0 + tu * (s + w / 2) + nu * out;
        const v = v0 + tv * (s + w / 2) + nv * out;
        if (
          w > 4.2 &&
          addLot(plan, lots, {
            u,
            v,
            w,
            d,
            du: -nu,
            dv: -nv,
            faces: line.souk ? 'souk' : kind,
            district: districtAt(plan, u, v).id,
            street: line.id,
          })
        )
          s += w;
        else s += 1.5;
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

function fillBehind(plan, rng, lots, styles) {
  const p = plan.p;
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
        let best = null;
        for (const [du, dv] of [
          [0, -1],
          [1, 0],
          [-1, 0],
          [0, 1],
        ]) {
          const lot = { u: cu, v: cv, w: du ? dd : ww, d: du ? ww : dd, du, dv, faces: 'court', district: district.id };
          const front = frontOf(plan, lot);
          if (ways.includes(front)) {
            best = lot;
            break;
          }
          if (!best && front === FREE) best = lot;
        }
        if (best && addLot(plan, lots, best)) {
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

// Where a lot stands, hashed to [0, 1): which lots a town leaves open is chosen from their places, never from its random stream.
const lotHash = lot => {
  const h = Math.sin(lot.u * 12.9898 + lot.v * 78.233) * 43758.5453;
  return h - Math.floor(h);
};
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
 * @param {object} plan - Populated town plan from `layTown`.
 * @param {() => number} rng - Seeded random generator.
 * @param {object} [options] - District styles and frontage overrides.
 * @param {object} [options.frontages] - Optional `{ streets?, blocks?, districts? }` frontage rules.
 * @param {Record<string, { court: number }>} [options.styles] - Per-district courtyard probability table.
 * @param {number} [options.keep] - How many lots to build at most: the rest are left open as yards and gardens, the back
 *   lots first and a street's frontage last, chosen by where they stand so the town's random stream is unchanged.
 * @returns {Array<object>} Placed lots `{ u, v, w, d, du, dv, faces, district, street?, court?, open?, around, frontage }`.
 */
export function townLots(plan, rng, { frontages = null, styles = null, keep = Infinity } = {}) {
  const lots = [];
  const ground = plan.town.compactHousing || keep < Infinity ? plan.cells.slice() : null;
  for (const line of plan.lines) if (line.kind === 'street' && !line.souk) rowAlong(plan, rng, line, lots);
  for (const line of plan.lines) if (line.souk) rowAlong(plan, rng, { ...line, kind: 'lane' }, lots);
  for (const line of plan.lines) if (line.kind === 'lane') rowAlong(plan, rng, line, lots);
  fillBehind(plan, rng, lots, styles);
  // A compound's own circle is reserved first, so only its inward-facing lots may build there.
  for (const lot of compoundLots(plan, rng)) addLot(plan, lots, lot, true);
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
