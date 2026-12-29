/**
 * Siege and collapse rubble geometry: smouldering rubble mounds and wall-breach talus fans with
 * optional cleared passageways. Pure geometry assembly into `GB` builders; worker-safe.
 *
 * ```js
 * const builders = { rock: into, stone: into, wood: into };
 * buildBreachFan({ builders, random: mulberry32(4), centre: { x: 0, z: 0 }, wallRadius: 60, deg: 25, half: 8, heightMax: 4 });
 * ```
 *
 * @level part
 * @need a heap of smoking rubble, or a wall that has come down in a breach
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { TAU, angleDiff, lerp, sstep } from '../../math/numbers/scalar.js';
import { defaultFractalNoise, defaultValueNoise } from '../builder/defaults.js';
import { C as defaultColor, TRS as defaultTransform, box as defaultBox, defaultUnitShapes, stick } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';

const DEG = Math.PI / 180;
const EMBER_LIFT = 0.05;

/** Default sRGB hex smoke-blackened stone palette for collapse heaps and breach fans. */
export const DEFAULT_SCORCH_PALETTE = Object.freeze([0x4a443e, 0x5c544b, 0x3a3531, 0x6a5f52, 0x514a44]);

/**
 * Append a smouldering ember skin lifted slightly over a sampled mound grid (`nu + 1` points per row).
 *
 * @param {{ pos: number[], dat: number[] }} embers - Mutable ember position/data buffers.
 * @param {number[][]} grid - Sampled mound points `[x, y, z]`.
 * @param {number} nu - Column segments per row.
 * @param {number} heat - Smoulder heat in `[0, 1]`.
 * @param {number} phase - Flicker phase in `[0, 1)`.
 */
export function addEmberSkin(embers, grid, nu, heat, phase) {
  const pointsPerRow = nu + 1;
  const rows = grid.length / pointsPerRow - 1;
  const emit = k => {
    const p = grid[k];
    embers.pos.push(p[0], p[1] + EMBER_LIFT, p[2]);
    embers.dat.push(phase, heat, 0);
  };
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * pointsPerRow + i;
      emit(a);
      emit(a + 1);
      emit(a + pointsPerRow);
      emit(a + 1);
      emit(a + pointsPerRow + 1);
      emit(a + pointsPerRow);
    }
  }
}

/**
 * Build a low debris or earth mound at `(x, z)` with optional broken masonry blocks, angular stones,
 * charred timber beams and a smouldering ember skin.
 *
 * @param {object} options
 * @param {{ rock: import('../builder/builder.js').GB, stone?: import('../builder/builder.js').GB, wood?: import('../builder/builder.js').GB, wall?: import('../builder/builder.js').GB }} options.builders - Destination builders (`wall` used when `earth` is true).
 * @param {() => number} [options.random=Math.random] - Repeatable PRNG in `[0, 1)`.
 * @param {(x: number, z: number) => number} [options.ground] - Surface height sampler `(x, z) => y`.
 * @param {number} [options.x=0] - Mound centre X in metres.
 * @param {number} [options.z=0] - Mound centre Z in metres.
 * @param {number} [options.radius=3] - Mound radius in metres.
 * @param {number} [options.height=1] - Peak height above ground in metres.
 * @param {boolean} [options.earth=false] - When true, emits only the smooth earth mound into `builders.wall`.
 * @param {number[]} [options.col] - Optional linear RGB base colour override.
 * @param {number} [options.count] - Debris piece count (defaults to `Math.round(2 + radius * 1.9)`).
 * @param {number} [options.emberHeat=0] - Non-zero heat emits a smouldering skin into `embers`.
 * @param {{ pos: number[], dat: number[] } | null} [options.embers=null] - Ember skin target buffers.
 * @param {readonly number[]} [options.scorchPalette=DEFAULT_SCORCH_PALETTE] - sRGB hex rubble tones.
 * @param {import('three').BufferGeometry} [options.stoneShape] - Angular stone geometry.
 * @param {import('three').BufferGeometry} [options.boxShape] - Unit box geometry for timber sticks.
 * @param {(x: number, z: number, salt: number) => number} [options.vnoise] - Value noise in `[0, 1)`.
 * @param {Function} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {() => number[]} [options.charcoalColor] - Returns linear RGB charred timber colour.
 */
export function buildRubbleMound(options) {
  const {
    builders,
    random = Math.random,
    ground = () => 0,
    x = 0,
    z = 0,
    radius = 3,
    height = 1,
    earth = false,
    col = null,
    count = undefined,
    emberHeat = 0,
    embers = null,
    scorchPalette = DEFAULT_SCORCH_PALETTE,
    stoneShape = defaultUnitShapes().rock,
    boxShape = defaultBox,
    vnoise = defaultValueNoise(),
    color = defaultColor,
    transform = defaultTransform,
    charcoalColor = () => color(0x1a1512, 0.3, random),
  } = options;
  const pick = a => a[(random() * a.length) | 0];
  const between = (a, b) => a + random() * (b - a);
  const stoneColour = col || dim(color(pick(scorchPalette), 0.1, random), 0.82);
  const seed = random() * 50;
  const n = count ?? Math.round(2 + radius * 1.9);
  const skin = emberHeat ? [] : null;
  const rubbleHeight = (dx, dz) => {
    const q = Math.hypot(dx, dz) / radius;
    return q >= 1 ? 0 : height * (1 - q * q) * (0.55 + 0.9 * vnoise((x + dx) * 1.1 + seed, (z + dz) * 1.1, 31));
  };
  const columns = earth ? 7 : 8;
  sampleSurface(
    earth ? builders.wall : builders.rock,
    columns,
    3,
    (u, v) => {
      const a = u * TAU;
      const q = 0.07 + 0.93 * v;
      const wob = 0.78 + 0.44 * vnoise(Math.cos(a) * 1.7 + seed, Math.sin(a) * 1.7, 32);
      const dx = Math.cos(a) * radius * q * wob;
      const dz = Math.sin(a) * radius * q * wob;
      const p = [x + dx, ground(x + dx, z + dz) + (v > 0.99 ? -0.2 : rubbleHeight(dx, dz)), z + dz];
      if (skin) skin.push(p);
      return p;
    },
    () => dim(stoneColour, 0.92 + 0.16 * random()),
    { flip: true },
  );
  if (skin && embers) addEmberSkin(embers, skin, columns, emberHeat, seed / 50);
  if (earth) return;
  for (let i = 0; i < n; i++) {
    const a = random() * TAU;
    const q = Math.sqrt(random()) * 1.15;
    const dx = Math.cos(a) * radius * q;
    const dz = Math.sin(a) * radius * q;
    const py = ground(x + dx, z + dz) + rubbleHeight(dx, dz);
    const t = random();
    const size = between(0.35, 0.95);
    if (t < 0.5) {
      builders.stone.box(
        x + dx,
        py - size * 0.25,
        z + dz,
        size * between(0.9, 1.7),
        size * between(0.5, 0.8),
        size * between(0.7, 1.1),
        dim(stoneColour, between(1.0, 1.5)),
        random() * 6,
        between(-0.5, 0.5),
        between(-0.5, 0.5),
      );
    } else if (t < 0.9) {
      builders.rock.add(
        stoneShape,
        dim(stoneColour, between(0.8, 1.3)),
        transform(x + dx, py - size * 0.3, z + dz, size * 1.4, size, size * 1.2, random() * 6, random(), random()),
      );
    } else {
      stick(
        builders.wood,
        [x + dx, py - 0.1, z + dz],
        [x + dx + between(-1.6, 1.6), py + between(0.2, 1.3), z + dz + between(-1.6, 1.6)],
        between(0.14, 0.22),
        charcoalColor(),
        boxShape,
      );
    }
  }
}

/**
 * Build a fan of collapsed masonry spilling inward and outward through a breach in a circular
 * curtain wall, with optional cleared passageway through the middle, colliders and ground scar.
 *
 * @param {object} options
 * @param {{ rock: import('../builder/builder.js').GB, stone: import('../builder/builder.js').GB, wood: import('../builder/builder.js').GB }} options.builders - Destination builders.
 * @param {() => number} [options.random=Math.random] - Repeatable PRNG in `[0, 1)`.
 * @param {(x: number, z: number) => number} [options.ground] - Surface height sampler `(x, z) => y`.
 * @param {{ x: number, z: number }} options.centre - Ring curtain centre `(x, z)` in metres.
 * @param {number} options.wallRadius - Ring curtain radius in metres.
 * @param {number} options.deg - Breach bearing in degrees.
 * @param {number} options.half - Half-width of the breach in degrees.
 * @param {number} options.heightMax - Peak rubble fan height in metres.
 * @param {number} [options.cutHalf=0] - Optional half-width in degrees of a cleared path through the breach.
 * @param {readonly number[]} [options.scorchPalette=DEFAULT_SCORCH_PALETTE] - sRGB hex rubble tones.
 * @param {number} [options.dustHex=0x4f4841] - Base dust mound sRGB hex tone.
 * @param {import('three').BufferGeometry} [options.stoneShape] - Angular rubble stone shape.
 * @param {import('three').BufferGeometry} [options.boxShape] - Unit box geometry for charred timbers.
 * @param {(x: number, z: number, salt: number) => number} [options.vnoise] - Value noise in `[0, 1)`.
 * @param {(x: number, z: number, octaves: number, salt: number) => number} [options.fbm] - Fractal noise in `[0, 1)`.
 * @param {Function} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {() => number[]} [options.charcoalColor] - Returns linear RGB charred timber colour.
 * @param {((x: number, z: number, radius: number) => void) | null} [options.onCollider=null] - Circle collider callback.
 * @param {((x: number, z: number, radius: number, weight: number) => void) | null} [options.onScar=null] - Ground scar callback.
 */
export function buildBreachFan(options) {
  const {
    builders,
    random = Math.random,
    ground = () => 0,
    centre,
    wallRadius,
    deg,
    half,
    heightMax: hMax,
    cutHalf = 0,
    scorchPalette = DEFAULT_SCORCH_PALETTE,
    dustHex = 0x4f4841,
    stoneShape = defaultUnitShapes().rock,
    boxShape = defaultBox,
    vnoise = defaultValueNoise(),
    fbm = defaultFractalNoise(),
    color = defaultColor,
    transform = defaultTransform,
    charcoalColor = () => color(0x1a1512, 0.3, random),
    onCollider = null,
    onScar = null,
  } = options;
  const pick = a => a[(random() * a.length) | 0];
  const between = (a, b) => a + random() * (b - a);
  const fromA = (deg - half * 1.7) * DEG;
  const toA = (deg + half * 1.7) * DEG;
  const innerRadius = wallRadius - 17;
  const outerRadius = wallRadius + 21;
  const dust = dim(color(dustHex), 0.8);
  const rubbleHeight = (x, z) => {
    const dx = x - centre.x;
    const dz = z - centre.z;
    const rad = Math.hypot(dx, dz);
    const da = Math.abs(angleDiff(Math.atan2(dz, dx), deg * DEG)) / DEG;
    const n = 0.6 + 0.8 * fbm(x * 0.19, z * 0.19, 2, 83);
    const prof = Math.max(0, 1 - (rad > wallRadius ? (rad - wallRadius) / 19 : (wallRadius - rad) / 15) / n);
    return (
      hMax *
      sstep(half * 1.7, half * 1.05, da) *
      (cutHalf ? sstep(cutHalf, cutHalf * 2.6, da) : 1) *
      prof *
      (0.45 + 0.55 * prof) *
      (0.75 + 0.5 * vnoise(x * 0.8, z * 0.8, 84))
    );
  };
  sampleSurface(
    builders.rock,
    Math.round(half * 4.8),
    24,
    (u, v) => {
      const a = lerp(fromA, toA, u);
      const rad = lerp(innerRadius, outerRadius, v);
      const x = centre.x + Math.cos(a) * rad;
      const z = centre.z + Math.sin(a) * rad;
      const hh = rubbleHeight(x, z);
      return [x, ground(x, z) + (hh > 0.03 ? hh + (vnoise(x * 1.7, z * 1.7, 85) - 0.5) * 0.5 : -0.3), z];
    },
    () => dim(dust, between(0.85, 1.15)),
    { flip: true },
  );
  for (let i = 0, n = Math.round(half * 44); i < n; i++) {
    const a = lerp(fromA, toA, random());
    const rad = lerp(innerRadius - 4, outerRadius + 6, random());
    const x = centre.x + Math.cos(a) * rad;
    const z = centre.z + Math.sin(a) * rad;
    const heaped = rubbleHeight(x, z);
    if (heaped < 0.12 && (random() < 0.8 || (cutHalf && Math.abs(angleDiff(a, deg * DEG)) / DEG < cutHalf * 1.3))) continue;
    const y = ground(x, z) + heaped;
    const t = random();
    const size = between(0.35, 1.05);
    const stoneColour = dim(color(pick(scorchPalette), 0.12, random), between(0.85, 1.35));
    if (t < 0.5) {
      builders.stone.box(
        x,
        y - size * 0.3,
        z,
        size * between(1.0, 1.8),
        size * between(0.5, 0.8),
        size * between(0.7, 1.1),
        stoneColour,
        random() * 6,
        between(-0.6, 0.6),
        between(-0.6, 0.6),
      );
    } else if (t < 0.83) {
      builders.rock.add(
        stoneShape,
        stoneColour,
        transform(x, y - size * 0.35, z, size * 1.5, size * 1.1, size * 1.3, random() * 6, random(), random()),
      );
    } else if (t < 0.86 && heaped > 0.5) {
      builders.stone.box(
        x,
        y - 0.9,
        z,
        between(2.0, 3.6),
        between(1.2, 2.0),
        between(2.0, 2.8),
        stoneColour,
        random() * 6,
        between(-0.5, 0.5),
        between(-0.5, 0.5),
      );
    } else if (t > 0.94) {
      stick(
        builders.wood,
        [x, y - 0.2, z],
        [x + between(-2, 2), y + between(0.3, 1.8), z + between(-2, 2)],
        between(0.14, 0.24),
        charcoalColor(),
        boxShape,
      );
    } else {
      builders.rock.add(
        stoneShape,
        stoneColour,
        transform(x, y - size * 0.2, z, size * 0.8, size * 0.6, size * 0.7, random() * 6, random(), random()),
      );
    }
  }
  if (onCollider) {
    for (let a = fromA; a <= toA; a += 3.2 / wallRadius) {
      for (let rad = innerRadius; rad <= outerRadius; rad += 3.2) {
        const x = centre.x + Math.cos(a) * rad;
        const z = centre.z + Math.sin(a) * rad;
        if (rubbleHeight(x, z) > 1.25) onCollider(x, z, 2.0);
      }
    }
  }
  onScar?.(
    centre.x + Math.cos(deg * DEG) * (wallRadius + 1),
    centre.z + Math.sin(deg * DEG) * (wallRadius + 1),
    half * DEG * wallRadius * 1.75,
    1,
  );
}
