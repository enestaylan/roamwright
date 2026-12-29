/**
 * Hilltop ruin builder: tumbled stone blocks, leaning tower remnants, wall-stump building footprints,
 * exposed older masonry courses along slumped flanks, near-range scree, and draped standing pools
 * and sinkhole mouths. Pure geometry assembly, worker-safe.
 *
 * ```js
 * buildHillRuin(Object.assign(city, { orders: [] }), mulberry32(23), { hill: { u: 0, v: 40, r: 30 }, shape: { tumbled: 18, rooms: 2 } });
 * ```
 *
 * @level place
 * @need a hilltop with what is left of a fort: fallen blocks, a leaning tower, footings
 * @module
 */

import { pickR } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { GB } from '../builder/builder.js';
import { C as defaultColor, TRS as defaultTransform, defaultUnitShapes } from '../builder/primitives.js';
import { gravelStone } from '../stones/stones.js';

/**
 * Default palettes (sRGB hex), feature counts and drape geometry settings for {@link buildHillRuin}.
 * Distances and offsets are in metres.
 */
export const HILL_RUIN = Object.freeze({
  /** Weathered pale limestone and marble palette for top blocks, drums and wall stumps. */
  pale: Object.freeze([0xd9d2c0, 0xcfc6b0, 0xe2dccb, 0xbfb6a0, 0xd2c6ac]),
  /** Mud and fired brick tones for older buried walls and flank sherds. */
  oldBrick: Object.freeze([0xa8875f, 0x9a6a4a, 0xb39169, 0x8e5f42]),
  /** Share of the hill radius covered by the flat ruined summit. */
  top: 0.7,
  /** Count of tumbled blocks, beams, drums and leaning tower stumps across the summit. */
  tumbled: 320,
  /** Count of rectangular wall-stump room footprints traced across the summit. */
  rooms: 16,
  /** Count of boulders and blocks slid down the hill flanks. */
  flank: 520,
  /** Count of near-range small stones and brick sherds strewn over the flanks. */
  scree: 3400,
  /** Visibility range in metres beyond the hill radius for the near-range scree mesh. */
  screeSeen: 300,
  /** Count of older masonry courses protruding from the slumped flanks. */
  oldWalls: 240,
  /** Count of standing water pools draped in level hollows on the summit. */
  pools: 8,
  /** Count of dark sinkhole mouths ringed with broken stone on the summit. */
  sinkholes: 6,
  /** Vertical clearance in metres a draped surface sits above the underlying ground. */
  lift: 0.08,
  /** Angular segment count around each draped hollow. */
  segments: 20,
  /** Radial irregularity of a hollow edge as a share of its radius. */
  ragged: 0.16,
  /** Candidate positions sampled per pool; the levellest hollow is kept. */
  poolTries: 6,
  /** Water fill height as a share from lowest to highest rim elevation. */
  poolFill: 0.4,
  /** Metres the inner edge of a pool's silt bank stands above the water level. */
  bankOver: 0.03,
  /** Concentric `[radiusShare, hex]` rings of a sinkhole mouth from throat to rim. */
  mouth: Object.freeze([
    Object.freeze([0, 0x0b0908]),
    Object.freeze([0.45, 0x14100c]),
    Object.freeze([0.75, 0x3a2e22]),
    Object.freeze([1, 0x7a6449]),
    Object.freeze([1.35, 0xa08868]),
  ]),
  /** Concentric `[radiusShare, hex]` rings of standing pool water. */
  water: Object.freeze([Object.freeze([0, 0x1f3029]), Object.freeze([0.6, 0x2c4236]), Object.freeze([0.9, 0x4a5644])]),
  /** Concentric `[radiusShare, hex]` rings of wet-to-dry silt bank around a pool. */
  bank: Object.freeze([Object.freeze([0.82, 0x403829]), Object.freeze([1, 0x655844]), Object.freeze([1.45, 0xa48e70])]),
});

const STONE = gravelStone('broken', { seed: 41 }); // for dense near-range scree
// Sample a point inside `[from, share]` of the hill radius, returning null if inside any cleared circle.
function spot(hill, random, share, from = 0) {
  const angle = random() * TAU;
  const r = Math.sqrt(from * from + random() * (share * share - from * from)) * hill.r;
  const u = hill.u + Math.cos(angle) * r;
  const v = hill.v + Math.sin(angle) * r;
  return (hill.clear ?? []).some(([cu, cv, cr]) => Math.hypot(u - cu, v - cv) < cr) ? null : [u, v];
}

// Tumbled boulders, stone beams, fallen column drums, and occasional leaning tower remnants across the summit.
function tumbled(ctx, random, pale) {
  const { hill, Y, rock, stone, solid, shapes, transform, cfg } = ctx;
  for (let i = 0; i < cfg.tumbled; i++) {
    const at = spot(hill, random, cfg.top);
    const pick = random();
    if (!at) continue;
    const [u, v] = at;
    const y = Y(u, v);
    if (pick < 0.5)
      rock.add(
        shapes.rock,
        pale(),
        transform(u, y - 0.2, -v, 1 + random() * 3.4, 0.6 + random() * 1.6, 1 + random() * 2.6, random() * TAU, (random() - 0.5) * 0.5),
      );
    else if (pick < 0.78)
      stone.box(
        u,
        y - 0.6,
        -v,
        0.9 + random() * 0.5,
        1.2 + random() * 3.8,
        2.5 + random() * 7,
        pale(),
        random() * TAU,
        (random() - 0.5) * 0.14,
        (random() - 0.5) * 0.14,
      );
    else if (pick < 0.94)
      stone.add(
        shapes.cyl16,
        pale(),
        transform(u, y + 0.3, -v, 1.1, 0.9 + random() * 2.2, 1.1, random() * TAU, random() < 0.6 ? Math.PI / 2 : (random() - 0.5) * 0.3),
      );
    else {
      const h = 9 + random() * 12;
      const w = 4 + random() * 2.5;
      stone.box(u, y - 2, -v, w, h, w, pale(), random() * TAU, (random() - 0.5) * 0.3, (random() - 0.5) * 0.3);
      solid(u, v, w / 2, w / 2);
    }
  }
}

// Broken wall stumps tracing the rectangular footprints of collapsed summit buildings.
function rooms(ctx, random, pale) {
  const { hill, Y: groundAt, stone, solid, cfg } = ctx;
  for (let i = 0; i < cfg.rooms; i++) {
    const at = spot(hill, random, cfg.top * 0.85);
    if (!at) continue;
    const [middleU, middleV] = at;
    const width = 10 + random() * 16;
    const depth = 8 + random() * 14;
    const turn = random() * TAU;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const col = pale();
    for (const [x0, z0, x1, z1] of [
      [-width / 2, -depth / 2, width / 2, -depth / 2],
      [width / 2, -depth / 2, width / 2, depth / 2],
      [width / 2, depth / 2, -width / 2, depth / 2],
      [-width / 2, depth / 2, -width / 2, -depth / 2],
    ]) {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const runs = 2 + ((random() * 3) | 0);
      for (let k = 0; k < runs; k++) {
        if (random() < 0.3) continue; // breached gap
        const t0 = (k + random() * 0.25) / runs;
        const t1 = (k + 1 - random() * 0.3) / runs;
        const tm = (t0 + t1) / 2;
        const lx = x0 + (x1 - x0) * tm;
        const lz = z0 + (z1 - z0) * tm;
        const u = middleU + lx * cos - lz * sin;
        const v = middleV + lx * sin + lz * cos;
        const h = 0.6 + random() * random() * 4;
        const ry = turn + Math.atan2(z1 - z0, x1 - x0);
        if (Math.hypot(u - hill.u, v - hill.v) > cfg.top * hill.r) continue;
        stone.box(u, groundAt(u, v) - 0.6, -v, (t1 - t0) * len + 0.9, h + 0.6, 0.9, col, ry);
        if (h > 1.6) solid(u, v, ((t1 - t0) * len) / 2 + 0.45, 0.45, ry);
      }
    }
  }
}

// Short masonry and brick courses of older buried structures protruding along the slumped hill contours.
function oldWalls(ctx, random, pale) {
  const { hill, Y, stone, color, cfg } = ctx;
  for (let i = 0; i < cfg.oldWalls; i++) {
    const at = spot(hill, random, 0.98, 0.76);
    if (!at) continue;
    const [u, v] = at;
    const h = 0.8 + random() * 1.8;
    const along = Math.atan2(v - hill.v, u - hill.u) + Math.PI / 2;
    const col = random() < 0.35 ? color(pickR(random, cfg.oldBrick), 0.08, random) : pale();
    stone.box(u, Y(u, v) - h * 0.55, -v, 3 + random() * 8, h, 1.2 + random(), col, along, (random() - 0.5) * 0.1, (random() - 0.5) * 0.1);
  }
}

// Medium boulders and fallen blocks strewn down the flanks of the hill.
function flank(ctx, random, pale) {
  const { hill, Y, rock, stone, shapes, transform, cfg } = ctx;
  for (let i = 0; i < cfg.flank; i++) {
    const at = spot(hill, random, 1.06, 0.72);
    if (!at) continue;
    const [u, v] = at;
    const y = Y(u, v);
    const size = 0.5 + random() * random() * 2.8;
    if (random() < 0.75)
      rock.add(shapes.rock, pale(), transform(u, y - 0.15, -v, size * 1.3, size * 0.7, size, random() * TAU, (random() - 0.5) * 0.4));
    else
      stone.box(
        u,
        y - 0.4,
        -v,
        0.7 + random() * 0.4,
        0.6 + random() * 0.8,
        1.4 + random() * 2.6,
        pale(),
        random() * TAU,
        (random() - 0.5) * 0.4,
        (random() - 0.5) * 0.4,
      );
  }
}

// Fine near-range scree and brick sherds on the flanks, emitted as a range-culled shadowless order.
function scree(ctx, random, pale) {
  const { hill, Y, rock, orders, world, Builder, color, transform, cfg } = ctx;
  const small = new Builder();
  small.M = rock.M;
  for (let i = 0; i < cfg.scree; i++) {
    const at = spot(hill, random, 1.12, 0.74);
    if (!at) continue;
    const [u, v] = at;
    const y = Y(u, v);
    const size = 0.16 + random() * random() * 0.75;
    if (random() < 0.68)
      small.add(
        STONE,
        pale(),
        transform(
          u,
          y - size * 0.25,
          -v,
          size * (1 + random() * 0.6),
          size * (0.45 + random() * 0.4),
          size,
          random() * TAU,
          (random() - 0.5) * 0.6,
        ),
      );
    else
      small.box(
        u,
        y - size * 0.2,
        -v,
        size * 1.8,
        size * 0.45,
        size * 0.9,
        color(pickR(random, cfg.oldBrick), 0.1, random),
        random() * TAU,
        (random() - 0.5) * 0.5,
        (random() - 0.5) * 0.5,
      );
  }
  const [x, z] = world(hill.u, hill.v);
  orders.push({ mesh: small, mat: 'rock', shadow: false, seen: { x, z, range: hill.r + cfg.screeSeen } });
}

// Irregular radial factors around a draped hollow, shared across all of its rings.
function raggedEdge(random, segments, ragged) {
  const out = [];
  for (let k = 0; k < segments; k++) out.push(1 + (random() - 0.5) * 2 * ragged);
  return out;
}

// Drape concentric rings over the terrain around `(u, v)` using terrain surface normals so sloped ground does not clip.
function drape(builder, ctx, u, v, r, edge, rings, heightAt) {
  const { G, color, cfg } = ctx;
  const segments = cfg.segments;
  const tone = rings.map(([share, hex]) => [share, color(hex)]);
  const at = (ring, k) => {
    const a = (k / segments) * TAU;
    const rr = ring[0] * r * edge[k % segments];
    const pu = u + Math.cos(a) * rr;
    const pv = v + Math.sin(a) * rr;
    const dgu = G(pu + 0.5, pv) - G(pu - 0.5, pv);
    const dgv = G(pu, pv + 0.5) - G(pu, pv - 0.5);
    const n = Math.hypot(dgu, 1, dgv);
    return [pu, heightAt(pu, pv), -pv, -dgu / n, 1 / n, dgv / n, ...ring[1]];
  };
  for (let i = 0; i + 1 < tone.length; i++)
    for (let k = 0; k < segments; k++) {
      const a0 = at(tone[i], k);
      const a1 = at(tone[i], k + 1);
      const b0 = at(tone[i + 1], k);
      const b1 = at(tone[i + 1], k + 1);
      if (tone[i][0] > 0) {
        builder.raw(...a0);
        builder.raw(...b1);
        builder.raw(...a1);
      }
      builder.raw(...a0);
      builder.raw(...b0);
      builder.raw(...b1);
    }
}

// Minimum and maximum ground height sampled around a ring of radius `r`.
function groundSpan(G, u, v, r) {
  let lo = 1e9;
  let hi = -1e9;
  for (let k = 0; k < 8; k++) {
    const g = G(u + Math.cos((k / 8) * TAU) * r, v + Math.sin((k / 8) * TAU) * r);
    lo = Math.min(lo, g);
    hi = Math.max(hi, g);
  }
  return [lo, hi];
}

// Draped dark sinkhole mouth ringed with broken boulders and a blocking collider.
function sinkhole(ctx, random, pale, ground, u, v) {
  const { Y: groundAt, G: heightOf, rock, solid, shapes, transform, cfg } = ctx;
  const radius = 1.6 + random() * 1.6;
  drape(ground, ctx, u, v, radius, raggedEdge(random, cfg.segments, cfg.ragged), cfg.mouth, (pu, pv) => heightOf(pu, pv) + cfg.lift);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU + random() * 0.3;
    const su = u + Math.cos(a) * (radius + 0.4);
    const sv = v + Math.sin(a) * (radius + 0.4);
    rock.add(
      shapes.rock,
      pale(),
      transform(
        su,
        groundAt(su, sv) - 0.2,
        -sv,
        0.9 + random(),
        0.5 + random() * 0.6,
        0.8 + random(),
        random() * TAU,
        (random() - 0.5) * 0.6,
      ),
    );
  }
  solid(u, v, radius, radius);
}

// Standing water pool placed in the levellest candidate hollow, rimmed by a silt bank.
function pool(ctx, random, water, ground) {
  const { hill, G: heightOf, cfg } = ctx;
  const radius = 2 + random() * 3;
  let best = null;
  for (let t = 0; t < cfg.poolTries; t++) {
    const at = spot(hill, random, cfg.top * 0.9);
    if (!at) continue;
    const span = groundSpan(heightOf, at[0], at[1], radius);
    if (!best || span[1] - span[0] < best.span[1] - best.span[0]) best = { at, span };
  }
  if (!best) return;
  const [u, v] = best.at;
  const [lo, hi] = best.span;
  const level = lo + (hi - lo) * cfg.poolFill + cfg.lift;
  const edge = raggedEdge(random, cfg.segments, cfg.ragged);
  drape(water, ctx, u, v, radius, edge, cfg.water, () => level);
  drape(ground, ctx, u, v, radius, edge, cfg.bank, (pu, pv) => {
    const g = heightOf(pu, pv) + cfg.lift;
    return Math.hypot(pu - u, pv - v) < radius * 0.99 ? Math.max(g, level + cfg.bankOver) : g;
  });
}

// Standing pools and sinkholes across the summit, appended as shadowless rock and pool orders.
function hollows(ctx, random, pale) {
  const { hill, rock, orders, Builder, cfg } = ctx;
  const ground = new Builder();
  const water = new Builder();
  ground.M = water.M = rock.M;
  for (let i = 0; i < cfg.pools; i++) pool(ctx, random, water, ground);
  for (let i = 0; i < cfg.sinkholes; i++) {
    const at = spot(hill, random, cfg.top * 0.9);
    if (at) sinkhole(ctx, random, pale, ground, ...at);
  }
  orders.push({ mesh: ground, mat: 'rock', shadow: false }, { mesh: water, mat: 'pool', shadow: false });
}

/**
 * Populate a ruined hilltop fort, temple or collapsed quarter into a town-frame kit: tumbled masonry,
 * leaning tower remnants, wall-stump room outlines, exposed older flank walls, slid flank boulders,
 * near-range scree, standing pools and sinkholes.
 *
 * @param {object} kit - Town-frame build kit (e.g. from `createCityFortification().cityKit`) supplying
 *   `stone` and `rock` builders, `orders` array, `Y(u, v)` surface height, optional `G(u, v)` bare terrain height,
 *   optional `solid(u, v, hx, hz, rot?)` collider callback, `hill` (or `p.hill`), and `f.world(u, v)`.
 * @param {() => number} [random=Math.random] - Repeatable random stream in `[0, 1)`.
 * @param {object} [options] - Optional overrides and geometry bindings.
 * @param {{ u: number, v: number, r: number, clear?: number[][] }} [options.hill] - Hill footprint in local `(u, v)` metres (defaults to `kit.hill ?? kit.p.hill`).
 * @param {(u: number, v: number) => [number, number]} [options.world] - Converts local `(u, v)` to world `[x, z]` (defaults to `kit.f.world` or `(u, v) => [u, -v]`).
 * @param {{ rock: import('three').BufferGeometry, cyl16: import('three').BufferGeometry }} [options.shapes] - Unit shapes (`createUnitShapes`).
 * @param {typeof GB} [options.Builder] - Geometry builder constructor (defaults to `GB`).
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Matrix4 transform helper (`TRS`).
 * @param {Partial<typeof HILL_RUIN>} [options.shape] - Overrides to {@link HILL_RUIN}.
 */
export function buildHillRuin(kit, random = Math.random, options = {}) {
  const hill = options.hill ?? kit.hill ?? kit.p?.hill;
  if (!hill) return;
  const shapes = options.shapes ?? defaultUnitShapes();
  const Builder = options.Builder ?? GB;
  const color = options.color ?? defaultColor;
  const transform = options.transform ?? defaultTransform;
  const cfg = options.shape ? { ...HILL_RUIN, ...options.shape } : HILL_RUIN;
  const Y = kit.Y ?? (() => 0);
  const G = kit.G ?? Y;
  const solid = kit.solid ?? (() => {});
  const world = options.world ?? (kit.f ? (u, v) => kit.f.world(u, v) : (u, v) => [u, -v]);
  const ctx = { hill, Y, G, rock: kit.rock, stone: kit.stone, solid, orders: kit.orders, world, shapes, Builder, color, transform, cfg };
  const pale = () => color(pickR(random, cfg.pale), 0.08, random);
  tumbled(ctx, random, pale);
  rooms(ctx, random, pale);
  oldWalls(ctx, random, pale);
  flank(ctx, random, pale);
  scree(ctx, random, pale);
  hollows(ctx, random, pale);
}
