/**
 * Generic walled-port quarter, keep, street-sand drift, avenue palm, waterfront and distant-roof
 * builders for town passes. Worker-safe (no DOM or WebGL).
 * @module
 */
import { dim } from '../math/color.js';
import { mulberry32, pickR } from '../math/random.js';
import { GB } from './builder.js';
import { indexParts } from './index-parts.js';
import { C, TRS, defaultUnitShapes } from './primitives.js';
import { sandDriftShape, streetDrifts } from './street-sand.js';

/**
 * Indexes a GeometryBuilder's packed parts so shared vertices deduplicate before transfer and upload.
 * @param {GB} gb
 */
export const partsOf = gb => indexParts(gb.parts(!gb.wide));

/**
 * Splits a town pass's mesh/plant orders into always-visible (`far`) and near-only (`close`) lists,
 * converting GeometryBuilder meshes to indexed typed-array parts.
 * @param {Array<object>} orders
 * @param {boolean} near
 * @param {boolean} detailOnly
 * @returns {{ far: Array<object>, close: Array<object> }}
 */
export function ordersOf(orders, near, detailOnly) {
  const far = [],
    close = [];
  for (const order of orders) {
    if (order.seen ? !near : detailOnly) continue;
    const destination = order.seen ? close : far;
    destination.push(order.mesh ? { ...order, mesh: partsOf(order.mesh) } : order);
  }
  return { far, close };
}

/**
 * Merges a small town's distant house/roof silhouettes into a single indexed draw.
 * @param {{ items: Record<string, Array<object>> }} town
 * @param {object} [options]
 * @param {object} [options.shapes] Unit shapes (`boxFootless`, `cyl6`, `cyl16`, `dome`, `eaves`, `gable`, `pyr`).
 * @param {Function} [options.transform] Matrix helper (defaults to `TRS`).
 * @param {typeof GB} [options.Builder] GeometryBuilder constructor.
 */
export function distantRoofs(town, { shapes = defaultUnitShapes(), transform = TRS, Builder = GB } = {}) {
  const roofs = new Builder();
  for (const [kind, shape] of [
    ['box', shapes.boxFootless],
    ['cyl', shapes.cyl6],
    ['cyl16', shapes.cyl16],
    ['dome', shapes.dome],
    ['eaves', shapes.eaves],
    ['gable', shapes.gable],
    ['pyr', shapes.pyr],
  ]) {
    for (const b of town.items[kind] ?? []) {
      roofs.add(shape, b.col, transform(b.x, b.y, b.z, b.sx, b.sy, b.sz, b.ry));
    }
  }
  return indexParts(roofs.parts(true));
}

/**
 * Tests whether a house footprint `w` by `d` at `(u, v)` overlaps a street, the keep ground, a hill,
 * an open civic ground, or ground too steep to build on.
 * @param {object} K Town pass kit.
 * @param {number} u
 * @param {number} v
 * @param {number} w
 * @param {number} d
 */
export function plotTaken(K, u, v, w, d) {
  const p = K.p,
    s = p.streets;
  if (s.along.some(sv => Math.abs(v - sv) < 6.5 + d / 2) || s.across.some(su => Math.abs(u - su) < 5 + w / 2)) return true;
  if (Math.abs(u - p.keep.u) < p.keep.w / 2 + 9 + w / 2 && Math.abs(v - p.keep.v) < p.keep.d / 2 + 9 + d / 2) return true;
  if (p.hill && Math.hypot(u - p.hill.u, v - p.hill.v) < p.hill.r + 10) return true;
  if (K.open.some(r => Math.abs(u - r.u) < (r.w + w) / 2 + 1.5 && Math.abs(v - r.v) < (r.d + d) / 2 + 1.5)) return true;
  const y = [K.Y(u - w / 2, v - d / 2), K.Y(u + w / 2, v - d / 2), K.Y(u - w / 2, v + d / 2), K.Y(u + w / 2, v + d / 2)];
  return Math.max(...y) - Math.min(...y) > 2.6;
}

/**
 * Creates walled-port quarter, keep, sand-drift, street-palm and waterfront builders bound to a
 * world's house kit, fortifications, waterfront kit and collision helper.
 * @param {object} options
 * @param {object} [options.shapes] Unit shapes.
 * @param {Function} [options.color] sRGB hex -> linear RGB helper (defaults to `C`).
 * @param {Function} [options.transform] Matrix helper (defaults to `TRS`).
 * @param {typeof GB} [options.Builder] GeometryBuilder constructor.
 * @param {number} [options.seed] World seed for sand-drift stream (defaults to `1`).
 * @param {Function} options.addBox Collision box registrar `(sp, x, z, hx, hz, rot)`.
 * @param {Function} options.genHouse House-kit builder.
 * @param {(spec: object, part: number, floor: number) => number[] | null} [options.dressOf] A far house wall's window dressing (the
 * house kit's `farDress`), so it shows the windows its near build lays; none, the facade's own grid.
 * @param {Function} options.kitAt House-kit frame placement helper.
 * @param {Function} options.courtWall Court-wall builder.
 * @param {Function} [options.palace] Terraced palace builder invoked when `K.p.keep.palace` is set.
 * @param {Function} options.palmGrove Palm-grove placer.
 * @param {Function} [options.skipPalm] Optional predicate `(K, u, v) => boolean` skipping avenue palms.
 * @param {object} options.waterfront `{ quayside, quayDeck, pier, harbourGear, seawall, navalYard, propBoat }`.
 */
export function createTownQuarter({
  shapes = defaultUnitShapes(),
  color = C,
  transform = TRS,
  Builder = GB,
  seed = 1,
  addBox,
  genHouse,
  dressOf = () => null,
  kitAt,
  courtWall,
  palace = () => {},
  palmGrove,
  skipPalm = () => false,
  waterfront,
}) {
  const { quayside, quayDeck, pier, harbourGear, seawall, navalYard, moleRun, propBoat } = waterfront;
  const MOLE_STREAM = 6131;

  // Rows of flat-roofed and domed houses back to back in pairs with lanes between pairs:
  // instanced blocks from afar, full kit houses queued into `quarter` for close range.
  function cityHouses(K, R, town, quarter) {
    const p = K.p,
      sp = K.sp,
      twist = p.hill ? 0.13 : 0.05;
    let row = 0;
    for (let v = 66; v < p.depth - 20; row++) {
      const d = 10.5 + R() * 3.5;
      for (let u = -p.half + 11; u < p.half - 19; ) {
        const w = 8 + R() * 7,
          cu = u + w / 2 + (R() - 0.5) * twist * 12,
          cv = v + d / 2 + (R() - 0.5) * twist * 14;
        u += w + (R() < 0.2 ? 3.4 : 0.3);
        if (R() < 0.04 || plotTaken(K, cu, cv, w, d)) continue;
        const [x, z] = K.f.world(cu, cv),
          y = Math.min(K.Y(cu - w / 2, cv), K.Y(cu + w / 2, cv), K.Y(cu, cv)),
          floors = 1 + ((R() * R() * 3.2) | 0),
          h = 3.4 + floors * 2.7 + R() * 0.6,
          dome = R() < p.domed,
          rot = K.f.yaw + (row % 2 ? Math.PI : 0) + (R() - 0.5) * twist * 2,
          col = color(pickR(R, p.plaster), 0.05, R),
          rc = dome ? color(pickR(R, p.domes), 0.08, R) : dim(col, 0.8),
          spec = {
            x,
            y,
            z,
            w,
            d,
            h,
            rot,
            col,
            rc,
            form: dome ? 'dome' : 'flat',
            style: 'adobe',
            seed: (R() * 1e9) | 0,
            n: floors + 1,
            found: 1.6,
            shop: p.streets.along.some(sv => Math.abs(cv - sv) < 22) && R() < 0.6,
          },
          ids = [town.add('box', x, y - 1.6, z, w, h + 1.6, d, rot, col, 0, 0, 0, dressOf(spec, 0, 1.6))];
        if (dome) ids.push(town.add('dome', x, y + h, z, Math.min(w, d) * 0.9, Math.min(w, d) * 0.8, Math.min(w, d) * 0.9, rot, rc));
        else ids.push(town.add('box', x, y + h, z, w * 0.42, 2.1, d * 0.4, rot, col));
        quarter.add(spec, ids);
        addBox(sp, x, z, w / 2, d / 2, rot);
      }
      v += d + (row % 2 ? 6 : 0.4);
    }
  }

  // Walled keep: either a dark cluster of unequal towers (`k.dark`) or a domed palace hall with side wings and a tower.
  function cityKeep(K, R) {
    if (K.p.keep.palace) return palace(K, R);
    const k = K.p.keep,
      col = color(k.col),
      house = (du, dv, w, d, h, form, o = {}) => {
        const [x, z] = K.f.world(k.u + du, k.v + dv);
        genHouse(K.kit, {
          x,
          y: K.Y(k.u + du, k.v + dv),
          z,
          w,
          d,
          h,
          rot: K.f.yaw + (o.rot || 0),
          style: k.dark ? 'estate' : 'adobe',
          form,
          col: color(k.col, 0.05, R),
          rc: color(k.dome ?? 0x3a3430, 0.06, R),
          seed: 7100 + ((du * 13 + dv * 7) | 0),
          rise: 4 + R() * 2,
          found: 2,
          ...o,
        });
        K.solid(k.u + du, k.v + dv, w / 2, d / 2);
      };
    courtWall(K, k.u, k.v, k.w, k.d, k.dark ? 7 : 9.5, col);
    if (k.dark) {
      house(0, 4, 22, 20, k.h, 'tower', { n: 5 });
      house(-17, -10, 12, 12, k.h * 0.7, 'tower', { n: 4, rot: 0.2 });
      house(15, 12, 11, 13, k.h * 1.25, 'tower', { n: 6, rot: -0.12 });
      house(14, -14, 16, 12, k.h * 0.5, 'flat', { n: 3 });
    } else {
      house(0, 8, 34, 28, k.h, 'dome', { n: 3 });
      house(-30, 12, 16, 30, k.h * 0.62, 'flat', { n: 2 });
      house(30, 12, 16, 30, k.h * 0.62, 'flat', { n: 2 });
      house(0, -24, 12, 10, k.h * 1.5, 'tower', { n: 5 });
    }
  }

  // Blown sand drifts banked against house fronts and heaped on doorsteps, drawn on their own random stream.
  function sandDrifts(K, plan) {
    const { drifts, colour } = K.p.sand,
      rng = mulberry32(seed * 13 + Math.round(K.f.x)),
      shape = sandDriftShape(),
      heaps = new Builder();
    heaps.M = K.stone.M;
    for (const d of streetDrifts(plan, K.fronts, rng, drifts)) {
      const y = K.G(d.u + d.nu * d.reach * 0.4, d.v + d.nv * d.reach * 0.4);
      heaps.add(shape, color(colour, 0.04, rng), transform(d.u, y, -d.v, d.length, d.height, d.reach, Math.atan2(d.nu, -d.nv)));
    }
    K.orders.push({ mesh: heaps, mat: 'sand', shadow: true });
  }

  // Date palms along main avenues and inside the keep court.
  function streetPalms(K, R) {
    const p = K.p,
      spots = [];
    for (const sv of p.streets.along)
      for (let u = -p.half + 16; u < p.half - 10; u += 15 + R() * 4)
        for (const s of [-1, 1]) {
          if (p.hill && Math.hypot(u - p.hill.u, sv - p.hill.v) < p.hill.r + 12) continue;
          if (p.streets.across.some(su => Math.abs(u - su) < 7)) continue;
          if (skipPalm(K, u, sv)) continue;
          spots.push([u, sv + s * 5.2]);
        }
    for (let i = 0; i < 9; i++) spots.push([p.keep.u + (R() - 0.5) * (p.keep.w - 16), p.keep.v - p.keep.d / 2 + 5 + R() * 9]);
    palmGrove(K, R, spots);
  }

  // Custom-laid harbour waterfront with explicit quay runs, timber piers, apron gear and drawn-up boats.
  function laidWaterfront(K, R, sea, end) {
    const p = K.p,
      h = p.harbour,
      stone = p.quayStone ?? 0xd9d2c0,
      piers = h.piers ?? [];
    for (const q of h.quays) {
      const half = (q.u1 - q.u0) / 2,
        at = [(q.u0 + q.u1) / 2, q.v ?? 0];
      quayside(K.stone, R, half, p.quay, stone, q.stair ?? null, { at, apron: q.apron, ends: q.ends });
      K.sp.decks.push(quayDeck(K.f, half, p.quay, q.apron, at));
    }
    for (const r of piers) K.sp.decks.push(pier(K.wood, R, K.f, r.u, r.len, p.quay, { v: r.v ?? 0, angle: r.angle ?? 0 }));
    K.apronGoods = [];
    const laid = h.quays.filter(q => Math.min(q.u1, end) - q.u0 >= 24),
      span = laid.reduce((sum, q) => sum + Math.min(q.u1, end) - q.u0, 0),
      riders = h.gear?.riders ?? 6;
    for (const q of laid) {
      const to = Math.min(q.u1, end);
      const goods = harbourGear(K.kit, R, K.f, q.u0, to, p.quay, sea, {
        half: (q.u1 - q.u0) / 2,
        spare: x => piers.some(r => Math.abs(x - r.u) < 7),
        stairX: (q.u0 + q.u1) / 2 + (q.stair ?? 1e3),
        edge: q.v ?? 0,
        ...p.boats,
        ...h.gear,
        riders: Math.round((riders * (to - q.u0)) / span),
      });
      K.apronGoods.push(...goods);
    }
    for (const [u, v, turn, len] of h.drawnUp ?? []) {
      const [x, z] = K.f.world(u, v);
      kitAt(K.kit, x, K.Y(u, v) - 0.25, z, K.f.yaw + turn, false, (B, r) => propBoat(B, r, len, true), R);
      K.solid(u, v, 1.2, len / 2, turn);
    }
    if (p.seawall) seawall(K, R, sea);
  }

  // Standard port waterfront: stone quay, three timber piers, harbour gear, seawall, naval yard and waterside stores.
  function cityWaterfront(K, R) {
    const p = K.p,
      sea = K.f.water,
      end = p.yard ? p.yard.from - 8 : (p.quayEnd ?? p.quayHalf);
    if (p.harbour) return laidWaterfront(K, R, sea, end);
    const mid = (end - p.quayHalf) / 2,
      piers = [-0.6, 0, 0.6].map(k => mid + k * (end + p.quayHalf) * 0.5),
      stairX = -p.quayHalf * 0.55;
    quayside(K.stone, R, p.quayHalf, p.quay, p.quayStone ?? 0xd9d2c0, stairX);
    K.sp.decks.push(quayDeck(K.f, p.quayHalf, p.quay));
    for (const x of piers) K.sp.decks.push(pier(K.wood, R, K.f, x, 34 + R() * 14, p.quay));
    K.apronGoods = harbourGear(K.kit, R, K.f, -p.quayHalf, end, p.quay, sea, {
      half: p.quayHalf,
      spare: x => piers.some(px => Math.abs(x - px) < 7),
      stairX,
      anchorage: p.seawall ? [38, 60] : undefined,
      ...p.boats,
    });
    if (p.seawall) seawall(K, R, sea);
    if (p.yard) navalYard(K, R, sea);
    if (p.town?.stores) return;
    for (let u = -p.quayHalf + 14; u < end - 10; ) {
      const w = 16 + R() * 12,
        [x, z] = K.f.world(u + w / 2, 47);
      genHouse(K.kit, {
        x,
        y: p.quay,
        z,
        w,
        d: 13,
        h: 6.5 + R() * 3,
        rot: K.f.yaw,
        style: 'adobe',
        form: 'flat',
        col: color(pickR(R, p.plaster), 0.05, R),
        rc: color(0xb5a88c),
        seed: (R() * 1e9) | 0,
        n: 3,
        shop: true,
        found: 1.5,
      });
      K.solid(u + w / 2, 47, w / 2, 6.5);
      u += w + (R() < 0.4 ? 5 : 0.4);
    }
  }

  // Straight harbour moles (`moleRuns`) with beacon towers, built on an independent random stream in the city's wall stone.
  function harbourMoles(K) {
    if (!K.p.moleRuns || !moleRun) return;
    const R = mulberry32(seed * MOLE_STREAM + Math.round(K.f.x)),
      col = color(K.p.wall);
    for (const run of K.p.moleRuns) moleRun(K, R, K.f.water, run, col);
  }

  return {
    plotTaken,
    cityHouses,
    cityKeep,
    sandDrifts,
    streetPalms,
    laidWaterfront,
    cityWaterfront,
    harbourMoles,
    ordersOf,
    distantRoofs: town => distantRoofs(town, { shapes, transform, Builder }),
    partsOf,
  };
}
