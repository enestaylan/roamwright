/**
 * Military and caravan camp layout builders: pitched tent grids with interspersed cookfires,
 * frame-budgeted wagon lines with box colliders, and the earthen bank and stakes round a fortified
 * camp. Pure layout calling caller-supplied prop kits; worker-safe (no Three.js imports).
 * @module
 */

import { TAU } from '../math/scalar.js';
import { C as defaultColor, stick } from './primitives.js';
import { sampleSurface } from './sampled-surface.js';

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

/**
 * Lay out a rotated `rows` × `files` grid of pitched tents around `(x, z)` in a local spot frame,
 * skipping occasional gaps, pushing box colliders into `solid`, and placing a cookfire beside every
 * fourth tent.
 *
 * @param {object} options
 * @param {object} options.kit - Destination kit builders passed to `placeKit`.
 * @param {{ x0: number, z0: number, Y: (x: number, z: number) => number }} options.spot - Local spot frame (`createSpotFrame`).
 * @param {() => number} options.random - Deterministic PRNG in `[0, 1)`.
 * @param {number} [options.x=0] - Grid centre local X in metres.
 * @param {number} [options.z=0] - Grid centre local Z in metres.
 * @param {number} [options.turn=0] - Grid yaw bearing in radians.
 * @param {number} options.rows - Number of tent rows.
 * @param {number} options.files - Number of tent files per row.
 * @param {Array<object> | null} [options.solid=null] - Optional collider output list.
 * @param {(kit: object, x: number, y: number, z: number, yaw: number, plain: boolean, prop: Function, rng: () => number) => void} options.placeKit - Prop placement helper (`kitAt`).
 * @param {(B: object, rng: () => number, canvas: number[]) => void} options.buildTent - Single tent geometry builder.
 * @param {(B: object, rng: () => number) => void} [options.buildCookfire] - Optional cookfire geometry builder.
 * @param {((x: number, y: number, z: number, size: number, smoke: number) => void) | null} [options.onFire=null] - Callback invoked for each placed cookfire in world coordinates.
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
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < files; j++) {
      if (random() < CAMP_DEFAULTS.tentSkip) continue;
      const dx = (j - (files - 1) / 2) * CAMP_DEFAULTS.fileSpacing + (random() - 0.5);
      const dz = (i - (rows - 1) / 2) * CAMP_DEFAULTS.rowSpacing + (random() - 0.5);
      const px = x + dx * c + dz * s;
      const pz = z - dx * s + dz * c;
      const py = spot.Y(px, pz);
      placeKit(
        kit,
        spot.x0 + px,
        py,
        spot.z0 + pz,
        turn + (random() - 0.5) * 0.12,
        false,
        (B, r) => buildTent(B, r, color(canvasPalette[(random() * canvasPalette.length) | 0], 0.06, random)),
        random,
      );
      if (solid)
        solid.push({ x: spot.x0 + px, z: spot.z0 + pz, hx: CAMP_DEFAULTS.tentCollider.hx, hz: CAMP_DEFAULTS.tentCollider.hz, rot: turn });
      if ((i * files + j) % 4 === 1) {
        const qx = px + 3.1 * c + 0.4 * s;
        const qz = pz - 3.1 * s + 0.4 * c;
        if (buildCookfire) placeKit(kit, spot.x0 + qx, spot.Y(qx, qz), spot.z0 + qz, random() * TAU, false, buildCookfire, random);
        if (onFire) onFire(spot.x0 + qx, spot.Y(qx, qz), spot.z0 + qz, 0.3, 0.6);
      }
    }
}

/**
 * Draw up a line of `count` wagons starting at `(x, z)` spaced `gap` metres apart along bearing
 * `turn`, pushing box colliders into `solid` and optionally yielding between small batches via
 * `breathe` so streaming frames stay smooth.
 *
 * @param {object} options
 * @param {object} options.kit - Destination kit builders passed to `placeKit`.
 * @param {{ x0: number, z0: number, Y: (x: number, z: number) => number }} options.spot - Local spot frame (`createSpotFrame`).
 * @param {() => number} options.random - Deterministic PRNG in `[0, 1)`.
 * @param {number} [options.x=0] - Start local X in metres.
 * @param {number} [options.z=0] - Start local Z in metres.
 * @param {number} [options.turn=0] - Line heading in radians.
 * @param {number} options.count - Number of wagons to place.
 * @param {number} options.gap - Spacing between wagons in metres.
 * @param {Array<object> | null} [options.solid=null] - Optional collider output list.
 * @param {(kit: object, x: number, y: number, z: number, yaw: number, plain: boolean, prop: Function, rng: () => number) => void} options.placeKit - Prop placement helper (`kitAt`).
 * @param {(B: object, rng: () => number, covered: boolean) => void} options.buildWagon - Single wagon geometry builder.
 * @param {(() => Promise<void>) | null} [options.breathe=null] - Optional async frame-yield callback between batches.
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
      const px = x + Math.sin(turn) * i * gap + (random() - 0.5) * 0.8;
      const pz = z + Math.cos(turn) * i * gap + (random() - 0.5) * 0.8;
      const yaw = turn + (random() - 0.5) * 0.25;
      placeKit(
        kit,
        spot.x0 + px,
        spot.Y(px, pz),
        spot.z0 + pz,
        yaw,
        false,
        (B, r) => buildWagon(B, r, random() < CAMP_DEFAULTS.coveredChance),
        random,
      );
      if (solid)
        solid.push({ x: spot.x0 + px, z: spot.z0 + pz, hx: CAMP_DEFAULTS.wagonCollider.hx, hz: CAMP_DEFAULTS.wagonCollider.hz, rot: yaw });
    }
    if (breathe) await breathe();
  }
}

/** Default shape of a fortified camp's rampart, in metres: its bank, the sharpened stakes along it and its gates. */
export const RAMPART_DEFAULTS = Object.freeze({
  bankHeight: 1.2,
  bankWidth: 3.4,
  stakeStep: 0.85, // between stakes along the bank
  stakeLength: 2.1,
  stakeLean: 0.55, // how far a stake leans out of the camp, as a share of its length
  stakeThickness: 0.14,
  stakeSkip: 0.08, // the share of stakes fallen or pulled out
  gate: 9, // the gap a gate leaves in the bank
  postHeight: 3.2, // the posts either side of a gate
  earth: Object.freeze([0x6e5f48, 0x7a6a50, 0x655843]),
  timber: 0x5a4834,
});

/**
 * Raise the rampart round a rectangular fortified camp in a local spot frame: a low earthen bank along each side, sharpened
 * stakes along its crest leaning outward, and a gap with two posts where a gate opens. The corners close; a bank's foot is
 * tucked a little under the ground so no seam shows on a slope.
 *
 * @param {object} options
 * @param {{ raw: Function }} options.bank - Builder the earthen bank is written into (`sampleSurface`).
 * @param {{ add: Function }} options.wood - Builder the stakes and gate posts are written into.
 * @param {{ x0: number, z0: number, Y: (x: number, z: number) => number }} options.spot - Local spot frame (`createSpotFrame`).
 * @param {() => number} options.random - Deterministic PRNG in `[0, 1)`.
 * @param {number} [options.x=0] - Camp centre local X in metres.
 * @param {number} [options.z=0] - Camp centre local Z in metres.
 * @param {number} [options.turn=0] - Camp yaw in radians: its depth runs along the bearing (sin turn, cos turn).
 * @param {number} options.width - Across the camp, metres, bank to bank.
 * @param {number} options.depth - Along the camp, metres.
 * @param {Array<'front' | 'back' | 'left' | 'right'>} [options.gates=['front']] - Sides with a gate at their middle; front faces the bearing.
 * @param {Partial<typeof RAMPART_DEFAULTS>} [options.shape] - Overrides to {@link RAMPART_DEFAULTS}.
 * @param {(x: number, z: number) => boolean} [options.keep] - Called with world (x, z); a stake or bank cell where it is false is left out (a road, water).
 * @param {Function} [options.color] - Linear RGB colour helper (`C`).
 * @param {((foot: number[], tip: number[], thickness: number, colour: number[]) => void) | null} [options.stakes] - Given, each
 *   stake is handed to it (its foot and tip in world space, its thickness and colour) instead of written into `wood`, to be
 *   drawn as instances of one stake (and only near the eye: rendering/instance-window.js); the gate posts stay in `wood`.
 * @returns {Array<[number, number]>} Each gate's middle in world (x, z), in the order of `gates`.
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
  const K = { ...RAMPART_DEFAULTS, ...shape },
    c = Math.cos(turn),
    s = Math.sin(turn),
    hw = width / 2,
    hd = depth / 2,
    // a point (u across, w along) of the camp in the spot's frame
    local = (u, w) => [x + u * c + w * s, z - u * s + w * c],
    earth = K.earth.map(hex => color(hex, 0.05, random)),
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
      // a gated side is two runs either side of its gap; every run reaches past the corners by half a bank
      runs = gated
        ? [
            [-K.bankWidth / 2, length / 2 - K.gate / 2],
            [length / 2 + K.gate / 2, length + K.bankWidth / 2],
          ]
        : [[-K.bankWidth / 2, length + K.bankWidth / 2]];
    const at = (t, across) => local(a[0] + along[0] * t + out[0] * across, a[1] + along[1] * t + out[1] * across);
    for (const [t0, t1] of runs) {
      const cells = Math.max(2, Math.round((t1 - t0) / 3));
      const [mx, mz] = at((t0 + t1) / 2, 0);
      if (keep(spot.x0 + mx, spot.z0 + mz))
        sampleSurface(
          bank,
          cells,
          4,
          (u, v) => {
            const t = t0 + (t1 - t0) * u,
              across = (v - 0.5) * K.bankWidth,
              [px, pz] = at(t, across),
              rise = v === 0 || v === 1 ? -0.2 : K.bankHeight * Math.sin(v * Math.PI) ** 0.8;
            return [spot.x0 + px, spot.Y(px, pz) + rise, spot.z0 + pz];
          },
          (u, v) => earth[Math.floor((u * 7 + v * 3) % earth.length)],
          { blend: true }, // every side's u runs along it and v outward, a turn of the plain sheet: its faces stay up
        );
      // the stakes along the crest's outer side, leaning out of the camp
      for (let t = t0 + K.stakeStep / 2; t < t1; t += K.stakeStep) {
        if (random() < K.stakeSkip) continue;
        const across = K.bankWidth * 0.12 + (random() - 0.5) * 0.25,
          [px, pz] = at(t + (random() - 0.5) * 0.2, across);
        if (!keep(spot.x0 + px, spot.z0 + pz)) continue;
        const foot = spot.Y(px, pz) + K.bankHeight * 0.85,
          length = K.stakeLength * (0.85 + random() * 0.3),
          lean = K.stakeLean * (0.8 + random() * 0.4),
          [ox, oz] = local(out[0], out[1]),
          [cx, cz] = local(0, 0),
          dx = ox - cx,
          dz = oz - cz;
        const base = [spot.x0 + px, foot - 0.35, spot.z0 + pz],
          tip = [spot.x0 + px + dx * lean * length, foot + length * 0.8, spot.z0 + pz + dz * lean * length],
          tone = color(K.timber, 0.15, random);
        if (stakes) stakes(base, tip, K.stakeThickness, tone);
        else stick(wood, base, tip, K.stakeThickness, tone);
      }
    }
    if (gated) {
      const [gx, gz] = at(length / 2, 0);
      middles.push([spot.x0 + gx, spot.z0 + gz]);
      for (const side of [-1, 1]) {
        const [px, pz] = at(length / 2 + side * (K.gate / 2 + 0.3), 0);
        stick(
          wood,
          [spot.x0 + px, spot.Y(px, pz) - 0.3, spot.z0 + pz],
          [spot.x0 + px, spot.Y(px, pz) + K.postHeight, spot.z0 + pz],
          0.32,
          color(K.timber, 0.1, random),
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
