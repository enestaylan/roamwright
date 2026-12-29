/**
 * Segmented brick beehive storage chambers arranged in an elongated row ({@link buildBeehiveStoreRow})
 * or singly ({@link buildBeehiveStore}): parabolic corbelled masonry domes seated on a stepped stone
 * plinth, joined by recessed masonry dividers, with low arched brick doorways, recessed timber doors,
 * and crown vent collars. Worker-safe.
 *
 * ```js
 * const { chambers } = buildBeehiveStoreRow(into, { x: 12, z: 8, yaw: 0.35, count: 6, groundAt });
 * ```
 *
 * @level whole
 * @need a row of domed brick stores for grain or for the dead
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { lerp, TAU } from '../../math/numbers/scalar.js';
import { C, TRS, defaultUnitShapes } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';

/** Default proportions (metres) and weathered muted brick/plinth sRGB hex colours. */
export const BEEHIVE_STORE = Object.freeze({
  radius: 2.35,
  height: 4.1,
  count: 5,
  pitchShare: 1.56,
  plinthHeight: 0.42,
  plinthSink: 0.85,
  doorWidth: 0.95,
  doorHeight: 1.48,
  brickColor: 0x8e5943,
  mortarColor: 0x7b6d5e,
  plinthColor: 0x837b6c,
  doorColor: 0x3b2c1f,
});

// Parabolic corbelled dome profile radius share at normalized height t in [0, 1].
function beehiveProfile(t) {
  const baseBulge = 1 + 0.04 * Math.sin(t * Math.PI);
  return Math.max(0.16, Math.pow(1 - t * 0.92, 0.56) * baseBulge);
}

/**
 * Builds a single corbelled brick beehive chamber centred at `(x, z)` seated on `groundAt(x, z)`.
 * @param {object} target - A `GeometryBuilder` or `{ brick, stone?, wood? }` builder map.
 * @param {object} [options]
 * @param {number} [options.x=0] - Centre X in metres.
 * @param {number} [options.z=0] - Centre Z in metres.
 * @param {number} [options.yaw=0] - Yaw angle in radians (door faces local `+z`).
 * @param {(x: number, z: number) => number} [options.groundAt] - Terrain height sampler `(x, z) => y`.
 * @param {number} [options.radius=BEEHIVE_STORE.radius] - Base radius in metres.
 * @param {number} [options.height=BEEHIVE_STORE.height] - Dome height above plinth in metres.
 * @param {boolean} [options.door=true] - Whether to include a projecting arched brick entry tunnel on `+z`.
 * @param {number} [options.brickColor=BEEHIVE_STORE.brickColor] - Base brick sRGB hex.
 * @param {number} [options.plinthColor=BEEHIVE_STORE.plinthColor] - Stone plinth sRGB hex.
 * @param {number} [options.doorColor=BEEHIVE_STORE.doorColor] - Timber door sRGB hex.
 * @param {() => number} [options.random] - Seeded PRNG.
 * @param {object} [options.shapes] - Unit shapes (`defaultUnitShapes()`).
 * @returns {{ x: number, y: number, z: number, radius: number, topY: number }}
 */
export function buildBeehiveStore(target, options = {}) {
  const {
    x = 0,
    z = 0,
    yaw = 0,
    groundAt = () => 0,
    radius = BEEHIVE_STORE.radius,
    height = BEEHIVE_STORE.height,
    door = true,
    brickColor = BEEHIVE_STORE.brickColor,
    plinthColor = BEEHIVE_STORE.plinthColor,
    doorColor = BEEHIVE_STORE.doorColor,
    random = mulberry32(21),
    shapes = defaultUnitShapes(),
  } = options;
  const brick = target.brick ?? target.wall ?? target,
    stone = target.stone ?? target.brick ?? target,
    wood = target.wood ?? brick,
    gy = groundAt(x, z),
    baseY = gy + BEEHIVE_STORE.plinthHeight,
    bCol = C(brickColor, 0.08, random),
    pCol = C(plinthColor, 0.08, random),
    dCol = C(doorColor, 0.1, random),
    cosYaw = Math.cos(yaw),
    sinYaw = Math.sin(yaw),
    toWorld = (lx, ly, lz) => [x + lx * cosYaw + lz * sinYaw, baseY + ly, z - lx * sinYaw + lz * cosYaw];

  // Circular stone plinth sunk into ground so sloped sites show no floating edge
  stone.add(
    shapes.cyl16 ?? shapes.cyl6,
    pCol,
    TRS(x, gy - BEEHIVE_STORE.plinthSink, z, radius * 2.12, BEEHIVE_STORE.plinthSink + BEEHIVE_STORE.plinthHeight + 0.08, radius * 2.12),
  );

  // Lofted parabolic brick shell with subtle horizontal brick-course tone striping
  const rings = 9,
    radial = 16;
  sampleSurface(
    brick,
    radial,
    rings,
    (u, v) => {
      const a = u * TAU,
        r = radius * beehiveProfile(v),
        ly = v * height;
      return toWorld(Math.sin(a) * r, ly, Math.cos(a) * r);
    },
    (u, v) => {
      const course = Math.floor(v * 14),
        band = 0.92 + 0.09 * (course % 2) - 0.08 * (1 - v) + 0.05 * Math.sin(u * TAU * 3 + course);
      return dim(bCol, band);
    },
    // The rings run from +Z toward +X as the courses rise. Keep the
    // brick face outside when drawn with a single-sided material.
    { flip: true },
  );

  // Masonry vent collar and weathered stone cap at the beehive crown
  const capR = radius * beehiveProfile(1);
  stone.add(shapes.cyl16 ?? shapes.cyl6, dim(pCol, 0.94), TRS(x, baseY + height - 0.08, z, capR * 2.35, 0.24, capR * 2.35));
  stone.add(shapes.cyl16 ?? shapes.cyl6, dim(bCol, 0.55), TRS(x, baseY + height + 0.14, z, capR * 1.4, 0.12, capR * 1.4));

  // Optional projecting low arched brick entrance tunnel facing local +z
  if (door) {
    const doorWidth = Math.min(BEEHIVE_STORE.doorWidth, radius * 0.52),
      doorHeight = Math.min(BEEHIVE_STORE.doorHeight, height * 0.44),
      proj = radius * 0.34,
      pz = radius * 0.9 + proj * 0.5,
      [wx, wy, wz] = toWorld(0, 0, pz),
      [dx, dy, dz] = toWorld(0, 0, radius * 0.9 + proj - 0.08);
    // Cheek walls + arched lintel hood
    for (const sg of [-1, 1]) {
      const [cx, cy, cz] = toWorld(sg * (doorWidth * 0.5 + 0.14), 0, pz);
      brick.box(cx, cy - 0.15, cz, 0.28, doorHeight + 0.15, proj + 0.35, dim(bCol, 0.92), yaw);
    }
    brick.box(wx, wy + doorHeight - 0.08, wz, doorWidth + 0.62, 0.34, proj + 0.42, dim(bCol, 0.98), yaw);
    stone.box(wx, wy + doorHeight + 0.24, wz, doorWidth + 0.72, 0.12, proj + 0.48, dim(pCol, 1.04), yaw);
    // Recessed plank door + threshold stone
    wood.box(dx, dy, dz, doorWidth, doorHeight - 0.08, 0.14, dCol, yaw);
    stone.box(dx, dy - 0.08, dz + sinYaw * 0.05, doorWidth + 0.24, 0.12, 0.42, pCol, yaw);
  }

  return { x, y: gy, z, radius, topY: baseY + height + 0.26 };
}

/**
 * Builds an elongated row of joined segmented brick beehive storage chambers along `yaw`.
 * Adjacent domes overlap smoothly into a segmented hall with masonry dividing piers and a shared plinth.
 *
 * @param {object} target - A `GeometryBuilder` or `{ brick, stone?, wood? }` builder map.
 * @param {object} [options]
 * @param {number} [options.x=0] - Row centre X in metres.
 * @param {number} [options.z=0] - Row centre Z in metres.
 * @param {number} [options.yaw=0] - Row direction angle in radians (row runs along local X; doors face local `+z`).
 * @param {number} [options.count=BEEHIVE_STORE.count] - Number of beehive chambers in the row.
 * @param {number} [options.radius=BEEHIVE_STORE.radius] - Radius of each chamber in metres.
 * @param {number} [options.height=BEEHIVE_STORE.height] - Height of each dome in metres.
 * @param {number} [options.pitch] - Centre-to-centre chamber spacing in metres (defaults to `radius * 1.56`).
 * @param {(x: number, z: number) => number} [options.groundAt] - Terrain elevation sampler `(x, z) => y`.
 * @param {number} [options.brickColor=BEEHIVE_STORE.brickColor] - Base brick sRGB hex.
 * @param {number} [options.plinthColor=BEEHIVE_STORE.plinthColor] - Stone plinth sRGB hex.
 * @param {number} [options.doorColor=BEEHIVE_STORE.doorColor] - Door timber sRGB hex.
 * @param {number} [options.seed=23] - Seed for subtle chamber height/tone variation.
 * @param {object} [options.shapes] - Unit shapes (`defaultUnitShapes()`).
 * @returns {{ chambers: object[], length: number, width: number }}
 */
export function buildBeehiveStoreRow(target, options = {}) {
  const {
    x = 0,
    z = 0,
    yaw = 0,
    count = BEEHIVE_STORE.count,
    radius = BEEHIVE_STORE.radius,
    height = BEEHIVE_STORE.height,
    pitch = radius * BEEHIVE_STORE.pitchShare,
    groundAt = () => 0,
    brickColor = BEEHIVE_STORE.brickColor,
    plinthColor = BEEHIVE_STORE.plinthColor,
    doorColor = BEEHIVE_STORE.doorColor,
    seed = 23,
    shapes = defaultUnitShapes(),
  } = options;
  const rng = mulberry32(seed),
    brick = target.brick ?? target.wall ?? target,
    stone = target.stone ?? target.brick ?? target,
    cosYaw = Math.cos(yaw),
    sinYaw = Math.sin(yaw),
    totalSpan = Math.max(0, count - 1) * pitch,
    length = totalSpan + radius * 2.15,
    width = radius * 2.25,
    pCol = C(plinthColor, 0.06, rng),
    bCol = C(brickColor, 0.06, rng),
    chambers = [];

  // Shared plinth slab running under the whole row
  let lowG = Infinity,
    highG = -Infinity;
  for (let i = 0; i < count; i++) {
    const along = -totalSpan * 0.5 + i * pitch,
      gy = groundAt(x + along * cosYaw, z - along * sinYaw);
    if (gy < lowG) lowG = gy;
    if (gy > highG) highG = gy;
  }
  const plinthBottom = lowG - BEEHIVE_STORE.plinthSink,
    plinthTop = highG + BEEHIVE_STORE.plinthHeight * 0.85;
  stone.box(x, plinthBottom, z, length + 0.4, plinthTop - plinthBottom, width, pCol, yaw);

  // Build each segmented chamber and recessed brick dividing buttresses between adjacent domes
  for (let i = 0; i < count; i++) {
    const along = -totalSpan * 0.5 + i * pitch,
      cx = x + along * cosYaw,
      cz = z - along * sinYaw,
      chHeight = height * lerp(0.95, 1.06, rng()),
      hasDoor = i === 0 || i === count - 1 || i % 2 === 0;
    chambers.push(
      buildBeehiveStore(target, {
        x: cx,
        z: cz,
        yaw,
        groundAt,
        radius,
        height: chHeight,
        door: hasDoor,
        brickColor,
        plinthColor,
        doorColor,
        random: rng,
        shapes,
      }),
    );
    if (i + 1 < count) {
      const midAlong = along + pitch * 0.5,
        mx = x + midAlong * cosYaw,
        mz = z - midAlong * sinYaw,
        my = groundAt(mx, mz) + BEEHIVE_STORE.plinthHeight * 0.8;
      // Masonry saddle buttress knitting adjacent beehive shells together
      brick.box(mx, my - 0.1, mz, 0.65, height * 0.52, radius * 1.48, dim(bCol, 0.86), yaw);
    }
  }

  return { chambers, length, width };
}
