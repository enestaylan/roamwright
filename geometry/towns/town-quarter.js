/**
 * Generic walled-port quarter, keep, street-sand drift, avenue palm, waterfront and distant-roof
 * builders for town passes. Worker-safe (no DOM or WebGL).
 *
 * ```js
 * const plan = { yaw: 0, half: 100, depth: 200, wall: 0xb0a088, gates: [] },
 *   town = createCityFortification().cityKit({ id: 'town', decks: [], grid: new Map(), ground: groundAt }, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }));
 * const orders = [{ mesh: into, mat: 'stone', shadow: true }, { mesh: new GB(), mat: 'stone', seen: { x: 0, z: 0, range: 60 } }];
 * const { far, close } = ordersOf(orders, true, false); // what is always drawn, and what only from near
 * ```
 *
 * @level place
 * @need a whole quarter of a walled port, with only its roofs drawn from afar
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { GB } from '../builder/builder.js';
import { indexParts } from '../meshes/index-parts.js';
import { C, TRS, defaultUnitShapes } from '../builder/primitives.js';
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
 * Merges a small town's distant house/roof silhouettes into a single indexed draw. A block may be told another shape for it (`afar`), or none.
 *
 * @param {{ items: Record<string, Array<object>> }} town
 * @param {object} [options]
 * @param {object} [options.shapes] Unit shapes (`boxFootless`, `cyl6`, `cyl16`, `dome`, `eaves`, `gable`, `pyr`).
 * @param {Function} [options.transform] Matrix helper (defaults to `TRS`).
 * @param {typeof GB} [options.Builder] GeometryBuilder constructor.
 * @returns {object} The arrays, for `geometryOf`.
 */
export function distantRoofs(town, { shapes = defaultUnitShapes(), transform = TRS, Builder = GB } = {}) {
  const roofs = new Builder();
  const drawn = {
    box: shapes.boxFootless,
    cyl: shapes.cyl6,
    cyl16: shapes.cyl16,
    dome: shapes.dome,
    eaves: shapes.eaves,
    gable: shapes.gable,
    pyr: shapes.pyr,
  };
  for (const kind in drawn)
    for (const { x, y, z, sx, sy, sz, ry, col, afar = kind } of town.items[kind] ?? [])
      if (afar) roofs.add(drawn[afar], col, transform(x, y, z, sx, sy, sz, ry));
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
 * @param {Record<string, (K: object, R: () => number) => void>} [options.forms] The world's own keeps by the name a plan
 *   gives in `K.p.keep.form`, before the two built here (`'keep'`, and a palace for any other).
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
  forms = {},
  palmGrove,
  skipPalm = () => false,
  waterfront,
}) {
  const { quayside, quayDeck, pier, harbourGear, seawall, navalYard, moleRun, propBoat } = waterfront;
  const MOLE_STREAM = 6131;

  // Rows of flat-roofed and domed houses back to back in pairs with lanes between pairs:
  // instanced blocks from afar, full kit houses queued into `quarter` for close range.
  function cityHouses(kit, random, town, quarter) {
    const layout = kit.p,
      space = kit.sp,
      twist = layout.hill ? 0.13 : 0.05;
    let row = 0;
    for (let v = 66; v < layout.depth - 20; row++) {
      const depth = 10.5 + random() * 3.5;
      for (let u = -layout.half + 11; u < layout.half - 19; ) {
        const width = 8 + random() * 7,
          middleU = u + width / 2 + (random() - 0.5) * twist * 12,
          middleV = v + depth / 2 + (random() - 0.5) * twist * 14;
        u += width + (random() < 0.2 ? 3.4 : 0.3);
        if (random() < 0.04 || plotTaken(kit, middleU, middleV, width, depth)) continue;
        const [x, z] = kit.f.world(middleU, middleV),
          y = Math.min(kit.Y(middleU - width / 2, middleV), kit.Y(middleU + width / 2, middleV), kit.Y(middleU, middleV)),
          floors = 1 + ((random() * random() * 3.2) | 0),
          height = 3.4 + floors * 2.7 + random() * 0.6,
          dome = random() < layout.domed,
          rot = kit.f.yaw + (row % 2 ? Math.PI : 0) + (random() - 0.5) * twist * 2,
          col = color(pickR(random, layout.plaster), 0.05, random),
          roofColour = dome ? color(pickR(random, layout.domes), 0.08, random) : dim(col, 0.8),
          spec = {
            x,
            y,
            z,
            w: width,
            d: depth,
            h: height,
            rot,
            col,
            rc: roofColour,
            form: dome ? 'dome' : 'flat',
            style: 'adobe',
            seed: (random() * 1e9) | 0,
            n: floors + 1,
            found: 1.6,
            shop: layout.streets.along.some(sv => Math.abs(middleV - sv) < 22) && random() < 0.6,
          },
          ids = [town.add('box', x, y - 1.6, z, width, height + 1.6, depth, rot, col, 0, 0, 0, dressOf(spec, 0, 1.6))];
        if (dome)
          ids.push(
            town.add(
              'dome',
              x,
              y + height,
              z,
              Math.min(width, depth) * 0.9,
              Math.min(width, depth) * 0.8,
              Math.min(width, depth) * 0.9,
              rot,
              roofColour,
            ),
          );
        else ids.push(town.add('box', x, y + height, z, width * 0.42, 2.1, depth * 0.4, rot, col));
        quarter.add(spec, ids);
        addBox(space, x, z, width / 2, depth / 2, rot);
      }
      v += depth + (row % 2 ? 6 : 0.4);
    }
  }

  // Walled keep: either a dark cluster of unequal towers (`form: 'keep'`) or a domed palace hall with side wings and a tower.
  function cityKeep(kit, random) {
    const k = kit.p.keep;
    if (forms[k.form]) return forms[k.form](kit, random);
    const towers = k.form === 'keep',
      col = color(k.col),
      house = (du, dv, width, depth, height, form, options = {}) => {
        const [x, z] = kit.f.world(k.u + du, k.v + dv);
        genHouse(kit.kit, {
          x,
          y: kit.Y(k.u + du, k.v + dv),
          z,
          w: width,
          d: depth,
          h: height,
          rot: kit.f.yaw + (options.rot || 0),
          style: towers ? 'estate' : 'adobe',
          form,
          col: color(k.col, 0.05, random),
          rc: color(k.dome ?? 0x3a3430, 0.06, random),
          seed: 7100 + ((du * 13 + dv * 7) | 0),
          rise: 4 + random() * 2,
          found: 2,
          ...options,
        });
        kit.solid(k.u + du, k.v + dv, width / 2, depth / 2);
      };
    courtWall(kit, k.u, k.v, k.w, k.d, towers ? 7 : 9.5, col);
    if (towers) {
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
  function sandDrifts(kit, plan) {
    const { drifts, colour } = kit.p.sand,
      rng = mulberry32(seed * 13 + Math.round(kit.f.x)),
      shape = sandDriftShape(),
      heaps = new Builder();
    heaps.M = kit.stone.M;
    for (const d of streetDrifts(plan, kit.fronts, rng, drifts)) {
      const y = kit.G(d.u + d.nu * d.reach * 0.4, d.v + d.nv * d.reach * 0.4);
      heaps.add(shape, color(colour, 0.04, rng), transform(d.u, y, -d.v, d.length, d.height, d.reach, Math.atan2(d.nu, -d.nv)));
    }
    kit.orders.push({ mesh: heaps, mat: 'sand', shadow: true });
  }

  // Date palms along main avenues and inside the keep court.
  function streetPalms(kit, random) {
    const layout = kit.p,
      spots = [];
    for (const sv of layout.streets.along)
      for (let u = -layout.half + 16; u < layout.half - 10; u += 15 + random() * 4)
        for (const s of [-1, 1]) {
          if (layout.hill && Math.hypot(u - layout.hill.u, sv - layout.hill.v) < layout.hill.r + 12) continue;
          if (layout.streets.across.some(su => Math.abs(u - su) < 7)) continue;
          if (skipPalm(kit, u, sv)) continue;
          spots.push([u, sv + s * 5.2]);
        }
    for (let i = 0; i < 9; i++)
      spots.push([layout.keep.u + (random() - 0.5) * (layout.keep.w - 16), layout.keep.v - layout.keep.d / 2 + 5 + random() * 9]);
    palmGrove(kit, random, spots);
  }

  // Custom-laid harbour waterfront with explicit quay runs, timber piers, apron gear and drawn-up boats.
  function laidWaterfront(kit, random, sea, end) {
    const layout = kit.p,
      harbour = layout.harbour,
      stone = layout.quayStone ?? 0xd9d2c0,
      piers = harbour.piers ?? [];
    for (const q of harbour.quays) {
      const half = (q.u1 - q.u0) / 2,
        at = [(q.u0 + q.u1) / 2, q.v ?? 0];
      quayside(kit.stone, random, half, layout.quay, stone, q.stair ?? null, { at, apron: q.apron, ends: q.ends });
      kit.sp.decks.push(quayDeck(kit.f, half, layout.quay, q.apron, at));
    }
    for (const r of piers) kit.sp.decks.push(pier(kit.wood, random, kit.f, r.u, r.len, layout.quay, { v: r.v ?? 0, angle: r.angle ?? 0 }));
    kit.apronGoods = [];
    const laid = harbour.quays.filter(q => Math.min(q.u1, end) - q.u0 >= 24),
      span = laid.reduce((sum, q) => sum + Math.min(q.u1, end) - q.u0, 0),
      riders = harbour.gear?.riders ?? 6;
    for (const q of laid) {
      const to = Math.min(q.u1, end);
      const goods = harbourGear(kit.kit, random, kit.f, q.u0, to, layout.quay, sea, {
        half: (q.u1 - q.u0) / 2,
        spare: x => piers.some(r => Math.abs(x - r.u) < 7),
        stairX: (q.u0 + q.u1) / 2 + (q.stair ?? 1e3),
        edge: q.v ?? 0,
        ...layout.boats,
        ...harbour.gear,
        riders: Math.round((riders * (to - q.u0)) / span),
      });
      kit.apronGoods.push(...goods);
    }
    for (const [u, v, turn, len] of harbour.drawnUp ?? []) {
      const [x, z] = kit.f.world(u, v);
      kitAt(kit.kit, x, kit.Y(u, v) - 0.25, z, kit.f.yaw + turn, false, (B, r) => propBoat(B, r, len, true), random);
      kit.solid(u, v, 1.2, len / 2, turn);
    }
    if (layout.seawall) seawall(kit, random, sea);
  }

  // Standard port waterfront: stone quay, three timber piers, harbour gear, seawall, naval yard and waterside stores.
  function cityWaterfront(kit, random) {
    const layout = kit.p,
      sea = kit.f.water,
      end = layout.yard ? layout.yard.from - 8 : (layout.quayEnd ?? layout.quayHalf);
    if (layout.harbour) return laidWaterfront(kit, random, sea, end);
    const mid = (end - layout.quayHalf) / 2,
      piers = [-0.6, 0, 0.6].map(k => mid + k * (end + layout.quayHalf) * 0.5),
      stairX = -layout.quayHalf * 0.55;
    quayside(kit.stone, random, layout.quayHalf, layout.quay, layout.quayStone ?? 0xd9d2c0, stairX);
    kit.sp.decks.push(quayDeck(kit.f, layout.quayHalf, layout.quay));
    for (const x of piers) kit.sp.decks.push(pier(kit.wood, random, kit.f, x, 34 + random() * 14, layout.quay));
    kit.apronGoods = harbourGear(kit.kit, random, kit.f, -layout.quayHalf, end, layout.quay, sea, {
      half: layout.quayHalf,
      spare: x => piers.some(px => Math.abs(x - px) < 7),
      stairX,
      anchorage: layout.seawall ? [38, 60] : undefined,
      ...layout.boats,
    });
    if (layout.seawall) seawall(kit, random, sea);
    if (layout.yard) navalYard(kit, random, sea);
    if (layout.town?.stores) return;
    for (let u = -layout.quayHalf + 14; u < end - 10; ) {
      const width = 16 + random() * 12,
        [x, z] = kit.f.world(u + width / 2, 47);
      genHouse(kit.kit, {
        x,
        y: layout.quay,
        z,
        w: width,
        d: 13,
        h: 6.5 + random() * 3,
        rot: kit.f.yaw,
        style: 'adobe',
        form: 'flat',
        col: color(pickR(random, layout.plaster), 0.05, random),
        rc: color(0xb5a88c),
        seed: (random() * 1e9) | 0,
        n: 3,
        shop: true,
        found: 1.5,
      });
      kit.solid(u + width / 2, 47, width / 2, 6.5);
      u += width + (random() < 0.4 ? 5 : 0.4);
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
