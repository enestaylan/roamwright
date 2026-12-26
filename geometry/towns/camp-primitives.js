/**
 * Low-level encampment geometry primitives: local camp transforms, open-ground clearance, footprint strips,
 * look routing, pitched tent grids, wagon lines, and fortified earthen ramparts with stakes.
 * Worker-safe (no Three.js imports).
 *
 * ```js
 * import { campWalker, inCamp } from 'roamwright/geometry/towns/camp-primitives.js';
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 *
 * const [x, z] = inCamp({ x: 40, z: -20, turn: 0.4 }, 6, -2), // 6 m to the camp's right and 2 m back from its middle
 *   sentry = campWalker(mulberry32(3), x, z, { dx: 12, pace: 0.8 });
 * ```
 *
 * @level part
 * @need somebody who stands or paces about a camp
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { pacer } from '../../motion/crowds/crowd-stander.js';
import { C as defaultColor, stick } from '../builder/primitives.js';
import { indexRoads } from './road-index.js';
import { sampleSurface } from '../shapes/sampled-surface.js';

/** Default spacing, gap probabilities and sun-bleached sailcloth palette for camp layouts. */
export const CAMP_DEFAULTS = Object.freeze({
  canvasPalette: Object.freeze([0xb8a988, 0xa89878, 0xc4b494, 0x9a8a6c]),
  tentSkip: 0.12,
  fileSpacing: 6.2,
  rowSpacing: 8.4,
  tentCollider: Object.freeze({ hx: 1.7, hz: 2.3 }),
  wagonCollider: Object.freeze({ hx: 1.4, hz: 2.6 }),
  coveredChance: 0.7,
  wagonsPerBreath: 2,
});

/** Default shape of a fortified camp's rampart, in metres: its bank, sharpened stakes and gates. */
export const RAMPART_DEFAULTS = Object.freeze({
  bankHeight: 1.2,
  bankWidth: 3.4,
  stakeStep: 0.85,
  stakeLength: 2.1,
  stakeLean: 0.55,
  stakeThickness: 0.14,
  stakeSkip: 0.08,
  gate: 9,
  postHeight: 3.2,
  earth: Object.freeze([0x6e5f48, 0x7a6a50, 0x655843]),
  timber: 0x5a4834,
});

/**
 * Converts a camp-local `(across, along)` offset in metres into the parent spot frame using `camp.turn` (radians).
 * @param {{ x: number, z: number, turn?: number }} camp
 * @param {number} across - Rightward offset across the camp's width, in metres.
 * @param {number} along - Forward offset along the camp's bearing `(sin turn, cos turn)`, in metres.
 * @returns {[number, number]}
 */
export function inCamp(camp, across, along) {
  const turn = camp.turn ?? 0,
    c = Math.cos(turn),
    s = Math.sin(turn);
  return [camp.x + across * c + along * s, camp.z - across * s + along * c];
}

/**
 * Routes `buildTentLines` or `buildWagonLine` placements into a staged camp part's instanced looks (`part.manyAt`),
 * cycling through `looks` variants and sending `cookfire` placements to `'cookfire'` with no far form.
 * @param {Function | null} cookfire - Cookfire builder reference to route separately.
 * @param {number} looks - Number of distinct instanced look variants.
 * @param {string} [name='tent'] - Prefix for each instanced look's name.
 * @param {string | null} [form='ridge'] - Far-form shape name, or `null` for none.
 * @returns {(part: object, x: number, y: number, z: number, yaw: number, plain: boolean, prop: Function) => void}
 */
export function routeCampLooks(cookfire, looks, name = 'tent', form = 'ridge') {
  let made = 0;
  return (part, x, y, z, yaw, _plain, prop) =>
    prop === cookfire
      ? part.manyAt('cookfire', prop, x, y, z, yaw, null)
      : part.manyAt(`${name}${made++ % looks}`, prop, x, y, z, yaw, form);
}

/**
 * Creates a standing or pacing camp dweller descriptor in local offsets from `(x, z)` to `(x + dx, z + dz)`.
 * @param {() => number} rng - Deterministic PRNG in `[0, 1)`.
 * @param {number} x
 * @param {number} z
 * @param {object} [options]
 * @param {number} [options.dx=0]
 * @param {number} [options.dz=0]
 * @param {number} [options.pace=0] - Walking speed in m/s (`0` stands in place).
 * @param {boolean} [options.steady=false] - Keeps fixed position without collider refit.
 * @returns {object}
 */
export function campWalker(rng, x, z, { dx = 0, dz = 0, pace = 0, steady = false } = {}) {
  return pacer([x, z], [x + dx, z + dz], { pace, yaw: rng() * TAU, random: rng, size: { min: 0.93, spread: 0.12 }, steady });
}

/**
 * Builds a bare-ground strip `{ pts, w }` covering a rotated rectangular camp footprint for grass suppression.
 * @param {{ x: number, z: number }} origin - Reference world origin.
 * @param {{ x: number, z: number, turn?: number }} camp - Camp centre offset and bearing in radians.
 * @param {number} width - Footprint width across the camp, in metres.
 * @param {number} depth - Footprint depth along the camp bearing, in metres.
 * @returns {{ pts: number[][], w: number }}
 */
export function campFootprintStrip(origin, { x, z, turn = 0 }, width, depth) {
  const long = Math.max(width, depth),
    short = Math.min(width, depth),
    reach = (long - short) / 2,
    [dx, dz] = width > depth ? [Math.cos(turn), -Math.sin(turn)] : [Math.sin(turn), Math.cos(turn)];
  return {
    pts: [
      [origin.x + x - dx * reach, origin.z + z - dz * reach],
      [origin.x + x + dx * reach, origin.z + z + dz * reach],
    ],
    w: short,
  };
}

/**
 * Creates a camp ground-clearance predicate `open(x, z, r, onFields, nearTown)` in local offsets from `origin`:
 * rejects wet ground, settlements above `nearTown`, worked fields (unless `onFields`), roads within `roadKeep + r`,
 * and existing spatial colliders.
 * @param {object} o
 * @param {{ x0: number, z0: number }} o.origin - Spot frame origin in world metres.
 * @param {(wx: number, wz: number) => number} o.waterDepth - Water depth sampler (metres; negative is dry).
 * @param {number} [o.dryDepth=-0.8] - Maximum depth considered dry.
 * @param {(wx: number, wz: number) => number} [o.townMask] - Settlement mask in `[0, 1]`.
 * @param {(wx: number, wz: number) => { k: number }} [o.fieldAt] - Worked-field intensity sampler.
 * @param {number} [o.fieldMax=0.3] - Maximum worked-field share allowed when `onFields` is false.
 * @param {Array<object>} [o.roads=[]] - Road polylines indexed via `indexRoads`.
 * @param {number} [o.roadKeep=7] - Clearance from a road's edge in metres.
 * @param {(x0: number, z0: number, x1: number, z1: number) => Iterable<object>} [o.collidersOver] - Spatial collider query.
 * @param {number} [o.solidCell=16] - Extra search radius around `r` for collider lookups, in metres.
 * @returns {(x: number, z: number, r: number, onFields?: boolean, nearTown?: number) => boolean}
 */
export function createCampGround({
  origin,
  waterDepth,
  dryDepth = -0.8,
  townMask,
  fieldAt,
  fieldMax = 0.3,
  roads = [],
  roadKeep = 7,
  collidersOver,
  solidCell = 16,
}) {
  const nearRoad = indexRoads(roads);
  return function open(x, z, radius, onFields = false, nearTown = 0) {
    const wx = origin.x0 + x,
      wz = origin.z0 + z;
    if (
      waterDepth(wx, wz) > dryDepth ||
      (townMask && townMask(wx, wz) > nearTown) ||
      (!onFields && fieldAt && fieldAt(wx, wz).k > fieldMax)
    )
      return false;
    if (nearRoad(wx, wz, roadKeep + radius)) return false;
    if (collidersOver) {
      const reach = radius + solidCell;
      for (const o of collidersOver(wx - reach, wz - reach, wx + reach, wz + reach))
        if (Math.hypot(o.x - wx, o.z - wz) < radius + (o.r ?? Math.hypot(o.hx, o.hz))) return false;
    }
    return true;
  };
}

/**
 * Lays out a rotated `rows` × `files` grid of pitched tents around `(x, z)` in a local spot frame,
 * skipping occasional gaps, pushing box colliders into `solid`, and placing a cookfire beside every fourth tent.
 * @param {object} options
 * @param {object} options.kit - Destination kit builders passed to `placeKit`.
 * @param {{ x0: number, z0: number, Y: (x: number, z: number) => number }} options.spot - Local spot frame.
 * @param {() => number} options.random - Deterministic PRNG in `[0, 1)`.
 * @param {number} [options.x=0] - Grid centre local X in metres.
 * @param {number} [options.z=0] - Grid centre local Z in metres.
 * @param {number} [options.turn=0] - Grid yaw bearing in radians.
 * @param {number} options.rows - Number of tent rows.
 * @param {number} options.files - Number of tent files per row.
 * @param {Array<object> | null} [options.solid=null] - Optional collider output list.
 * @param {Function} options.placeKit - Prop placement helper `(kit, x, y, z, yaw, plain, prop, rng)`.
 * @param {(B: object, rng: () => number, canvas: number[]) => void} options.buildTent - Single tent geometry builder.
 * @param {(B: object, rng: () => number) => void} [options.buildCookfire=null] - Optional cookfire geometry builder.
 * @param {((x: number, y: number, z: number, size: number, smoke: number) => void) | null} [options.onFire=null] - Fire site callback.
 * @param {readonly number[]} [options.canvasPalette=CAMP_DEFAULTS.canvasPalette] - Tent canvas sRGB hex tones.
 * @param {Function} [options.color] - Linear RGB colour helper (`C`).
 */
export function buildTentLines({
  kit,
  spot,
  random,
  x = 0,
  z = 0,
  turn = 0,
  rows,
  files,
  solid = null,
  placeKit,
  buildTent,
  buildCookfire = null,
  onFire = null,
  canvasPalette = CAMP_DEFAULTS.canvasPalette,
  color = defaultColor,
}) {
  const cos = Math.cos(turn),
    sin = Math.sin(turn);
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < files; j++) {
      if (random() < CAMP_DEFAULTS.tentSkip) continue;
      const dx = (j - (files - 1) / 2) * CAMP_DEFAULTS.fileSpacing + (random() - 0.5),
        dz = (i - (rows - 1) / 2) * CAMP_DEFAULTS.rowSpacing + (random() - 0.5),
        px = x + dx * cos + dz * sin,
        pz = z - dx * sin + dz * cos;
      placeKit(
        kit,
        spot.x0 + px,
        spot.Y(px, pz),
        spot.z0 + pz,
        turn + (random() - 0.5) * 0.12,
        false,
        (B, r) => buildTent(B, r, color(canvasPalette[(random() * canvasPalette.length) | 0], 0.06, random)),
        random,
      );
      if (solid)
        solid.push({ x: spot.x0 + px, z: spot.z0 + pz, hx: CAMP_DEFAULTS.tentCollider.hx, hz: CAMP_DEFAULTS.tentCollider.hz, rot: turn });
      if ((i * files + j) % 4 === 1) {
        const qx = px + 3.1 * cos + 0.4 * sin,
          qz = pz - 3.1 * sin + 0.4 * cos;
        if (buildCookfire) placeKit(kit, spot.x0 + qx, spot.Y(qx, qz), spot.z0 + qz, random() * TAU, false, buildCookfire, random);
        if (onFire) onFire(spot.x0 + qx, spot.Y(qx, qz), spot.z0 + qz, 0.3, 0.6);
      }
    }
}

/**
 * Draws up a line of `count` wagons starting at `(x, z)` spaced `gap` metres apart along bearing `turn`,
 * optionally yielding via `breathe` between batches.
 * @param {object} options
 * @param {object} options.kit - Destination kit passed to `placeKit`.
 * @param {{ x0: number, z0: number, Y: (x: number, z: number) => number }} options.spot - Local spot frame.
 * @param {() => number} options.random - Deterministic PRNG in `[0, 1)`.
 * @param {number} [options.x=0] - Start local X in metres.
 * @param {number} [options.z=0] - Start local Z in metres.
 * @param {number} [options.turn=0] - Line heading in radians.
 * @param {number} options.count - Number of wagons to place.
 * @param {number} options.gap - Spacing between wagons in metres.
 * @param {Array<object> | null} [options.solid=null] - Optional collider output list.
 * @param {Function} options.placeKit - Prop placement helper.
 * @param {(B: object, rng: () => number, options: { covered: boolean }) => void} options.buildWagon - Builds one wagon, as `propWagon`.
 * @param {(() => Promise<void>) | null} [options.breathe=null] - Optional async frame-yield callback.
 * @param {number} [options.batchSize=CAMP_DEFAULTS.wagonsPerBreath] - Wagons built before calling `breathe`.
 * @returns {Promise<void>}
 */
export async function buildWagonLine({
  kit,
  spot,
  random,
  x = 0,
  z = 0,
  turn = 0,
  count,
  gap,
  solid = null,
  placeKit,
  buildWagon,
  breathe = null,
  batchSize = CAMP_DEFAULTS.wagonsPerBreath,
}) {
  for (let first = 0; first < count; first += batchSize) {
    const past = Math.min(first + batchSize, count);
    for (let i = first; i < past; i++) {
      const px = x + Math.sin(turn) * i * gap + (random() - 0.5) * 0.8,
        pz = z + Math.cos(turn) * i * gap + (random() - 0.5) * 0.8,
        yaw = turn + (random() - 0.5) * 0.25;
      placeKit(
        kit,
        spot.x0 + px,
        spot.Y(px, pz),
        spot.z0 + pz,
        yaw,
        false,
        (B, r) => buildWagon(B, r, { covered: random() < CAMP_DEFAULTS.coveredChance }),
        random,
      );
      if (solid)
        solid.push({ x: spot.x0 + px, z: spot.z0 + pz, hx: CAMP_DEFAULTS.wagonCollider.hx, hz: CAMP_DEFAULTS.wagonCollider.hz, rot: yaw });
    }
    if (breathe) await breathe();
  }
}

/**
 * Raises the rampart round a rectangular fortified camp: a low earthen bank along each side, sharpened stakes along
 * its crest leaning outward, and a gap with two posts where a gate opens.
 * @param {object} options
 * @param {{ raw: Function }} options.bank - Builder for the earthen bank (`sampleSurface`).
 * @param {{ add: Function }} options.wood - Builder for stakes (unless `stakes` callback is given) and gate posts.
 * @param {{ x0: number, z0: number, Y: (x: number, z: number) => number }} options.spot - Local spot frame.
 * @param {() => number} options.random - Deterministic PRNG in `[0, 1)`.
 * @param {number} [options.x=0] - Camp centre local X in metres.
 * @param {number} [options.z=0] - Camp centre local Z in metres.
 * @param {number} [options.turn=0] - Camp yaw bearing in radians.
 * @param {number} options.width - Across the camp, metres.
 * @param {number} options.depth - Along the camp, metres.
 * @param {Array<'front' | 'back' | 'left' | 'right'>} [options.gates=['front']] - Gated sides.
 * @param {Partial<typeof RAMPART_DEFAULTS>} [options.shape] - Overrides to {@link RAMPART_DEFAULTS}.
 * @param {(x: number, z: number) => boolean} [options.keep] - World-space predicate to omit bank/stakes on roads or water.
 * @param {Function} [options.color] - Linear RGB colour helper (`C`).
 * @param {((foot: number[], tip: number[], thickness: number, colour: number[]) => void) | null} [options.stakes=null]
 * @returns {Array<[number, number]>} Each gate's middle in world `(x, z)`, in the order of `gates`.
 */
export function buildCampRampart({
  bank,
  wood,
  spot,
  random,
  x = 0,
  z = 0,
  turn = 0,
  width,
  depth,
  gates = ['front'],
  shape = {},
  keep = () => true,
  color = defaultColor,
  stakes = null,
}) {
  const settings = { ...RAMPART_DEFAULTS, ...shape },
    c = Math.cos(turn),
    s = Math.sin(turn),
    hw = width / 2,
    hd = depth / 2,
    local = (u, w) => [x + u * c + w * s, z - u * s + w * c],
    earth = settings.earth.map(hex => color(hex, 0.05, random)),
    sides = {
      front: { a: [-hw, hd], b: [hw, hd], out: [0, 1] },
      back: { a: [hw, -hd], b: [-hw, -hd], out: [0, -1] },
      left: { a: [-hw, -hd], b: [-hw, hd], out: [-1, 0] },
      right: { a: [hw, hd], b: [hw, -hd], out: [1, 0] },
    },
    middles = [];
  for (const [name, { a, b, out }] of Object.entries(sides)) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]),
      along = [(b[0] - a[0]) / length, (b[1] - a[1]) / length],
      gated = gates.includes(name),
      runs = gated
        ? [
            [-settings.bankWidth / 2, length / 2 - settings.gate / 2],
            [length / 2 + settings.gate / 2, length + settings.bankWidth / 2],
          ]
        : [[-settings.bankWidth / 2, length + settings.bankWidth / 2]],
      at = (t, across) => local(a[0] + along[0] * t + out[0] * across, a[1] + along[1] * t + out[1] * across);
    for (const [t0, t1] of runs) {
      const cells = Math.max(2, Math.round((t1 - t0) / 3)),
        [mx, mz] = at((t0 + t1) / 2, 0);
      if (keep(spot.x0 + mx, spot.z0 + mz))
        sampleSurface(
          bank,
          cells,
          4,
          (u, v) => {
            const t = t0 + (t1 - t0) * u,
              [px, pz] = at(t, (v - 0.5) * settings.bankWidth),
              rise = v === 0 || v === 1 ? -0.2 : settings.bankHeight * Math.sin(v * Math.PI) ** 0.8;
            return [spot.x0 + px, spot.Y(px, pz) + rise, spot.z0 + pz];
          },
          (u, v) => earth[Math.floor((u * 7 + v * 3) % earth.length)],
          { blend: true },
        );
      for (let t = t0 + settings.stakeStep / 2; t < t1; t += settings.stakeStep) {
        if (random() < settings.stakeSkip) continue;
        const across = settings.bankWidth * 0.12 + (random() - 0.5) * 0.25,
          [px, pz] = at(t + (random() - 0.5) * 0.2, across);
        if (!keep(spot.x0 + px, spot.z0 + pz)) continue;
        const foot = spot.Y(px, pz) + settings.bankHeight * 0.85,
          len = settings.stakeLength * (0.85 + random() * 0.3),
          lean = settings.stakeLean * (0.8 + random() * 0.4),
          [ox, oz] = local(out[0], out[1]),
          [cx, cz] = local(0, 0),
          base = [spot.x0 + px, foot - 0.35, spot.z0 + pz],
          tip = [spot.x0 + px + (ox - cx) * lean * len, foot + len * 0.8, spot.z0 + pz + (oz - cz) * lean * len],
          tone = color(settings.timber, 0.15, random);
        if (stakes) stakes(base, tip, settings.stakeThickness, tone);
        else stick(wood, base, tip, settings.stakeThickness, tone);
      }
    }
    if (gated) {
      const [gx, gz] = at(length / 2, 0);
      middles.push([spot.x0 + gx, spot.z0 + gz]);
      for (const side of [-1, 1]) {
        const [px, pz] = at(length / 2 + side * (settings.gate / 2 + 0.3), 0);
        stick(
          wood,
          [spot.x0 + px, spot.Y(px, pz) - 0.3, spot.z0 + pz],
          [spot.x0 + px, spot.Y(px, pz) + settings.postHeight, spot.z0 + pz],
          0.32,
          color(settings.timber, 0.1, random),
        );
      }
    }
  }
  return gates.map(
    name =>
      middles[
        Object.keys(sides)
          .filter(n => gates.includes(n))
          .indexOf(name)
      ],
  );
}
