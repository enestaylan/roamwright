/**
 * Coursed ruined stone walls laid in running bond with weathered open joints, stepped broken tops,
 * tumbled fallen blocks at the foot, and optional surrounding rubble heaps and box colliders.
 * Pure geometry assembly into a `GB` builder; worker-safe.
 *
 * ```js
 * buildRuinWall(into, mulberry32(4), { ax: 6, az: -4, bx: 10, bz: 4, tall: 2.4, ground: groundAt });
 * ```
 *
 * @level part
 * @need a broken stone wall with its fallen blocks at its foot
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';
import { defaultFractalNoise } from '../builder/defaults.js';
import { C as defaultColor, TRS as defaultTransform, defaultUnitShapes } from '../builder/primitives.js';
import { buildRubbleHeap } from './ruins-rubble.js';

/**
 * Default masonry course height, block lengths, weathering and wear parameters (metres) for
 * {@link coursedWall}, {@link tumbleBlock} and {@link buildRuinWall}.
 */
export const RUIN_WALL = Object.freeze({
  /** Height of one masonry course in metres. */
  course: 0.42,
  /** Shortest and longest stone block lengths in metres. */
  block: Object.freeze([0.7, 1.35]),
  /** Open weathered joint width in metres. */
  joint: 0.03,
  /** Footing depth sunk below ground in metres. */
  footing: 0.3,
  /** Number of lowest courses darkened by rising damp. */
  dampCourses: 2,
  /** Share of blocks darkened by lichen and run-off staining. */
  stained: 0.12,
  /** Spatial frequency per metre of the ruined crest wear profile. */
  wearGrain: 0.2,
  /** End-zone length in metres where wall corners stand higher. */
  corner: 4,
  /** Default stone colour in sRGB hex. */
  hue: 0xb39c76,
  /** Default share of fallen courses and strewn foot rubble. */
  fallen: 0.6,
  /** Default share of crest blocks shifted loose. */
  loose: 0.35,
});

function blockColour(hue, rng, course, top, cfg, color) {
  const col = color(hue, 0.1, rng);
  const k = (course < cfg.dampCourses ? 0.8 + 0.08 * course : 1) * (top ? 1.07 : 1) * (rng() < cfg.stained ? 0.78 : 1);
  return [col[0] * k, col[1] * k, col[2] * k];
}

/**
 * Emit one (or occasionally two broken halves of a) masonry block tumbled off course `course` onto
 * the ground beside a wall.
 *
 * @param {Pick<import('../builder/builder.js').GB, 'box'>} builder - Destination stone geometry builder.
 * @param {() => number} [random=Math.random] - Repeatable PRNG in `[0, 1)`.
 * @param {object} options
 * @param {number} options.x - Wall-axis position X in local metres.
 * @param {number} options.z - Wall-axis position Z in local metres.
 * @param {[number, number]} options.across - Unit vector perpendicular to the wall `[ax, az]`.
 * @param {number} options.length - Fallen block length along the wall in metres.
 * @param {number} options.thickness - Wall thickness in metres.
 * @param {number} options.course - Zero-based course index from which the block fell.
 * @param {number} [options.hue=RUIN_WALL.hue] - Stone sRGB hex colour.
 * @param {number} [options.turn=0] - Wall yaw bearing in radians.
 * @param {(x: number, z: number) => number} [options.ground] - Surface height sampler `(x, z) => y`.
 * @param {Function} [options.color] - Linear RGB colour helper.
 * @param {Partial<typeof RUIN_WALL>} [options.shape] - Overrides to {@link RUIN_WALL}.
 */
export function tumbleBlock(builder, random = Math.random, options) {
  const { x, z, across, length, thickness, course, hue = RUIN_WALL.hue, turn = 0, ground = () => 0, color = defaultColor } = options;
  const cfg = options.shape ? { ...RUIN_WALL, ...options.shape } : RUIN_WALL;
  const pieces = random() < 0.3 ? 2 : 1;
  for (let i = 0; i < pieces; i++) {
    const side = random() < 0.5 ? -1 : 1;
    const out = thickness * 0.6 + 0.3 + random() * (0.4 + course * cfg.course * 0.6);
    const px = x + across[0] * side * out + (random() - 0.5) * 0.8;
    const pz = z + across[1] * side * out + (random() - 0.5) * 0.8;
    const size = length / pieces;
    builder.box(
      px,
      ground(px, pz) - 0.12,
      pz,
      thickness * (0.9 + random() * 0.15),
      cfg.course * 0.95,
      size * (0.85 + random() * 0.15),
      blockColour(hue, random, 1 + (random() < 0.5), false, cfg, color),
      turn + (random() - 0.5) * 1.4,
      (random() - 0.5) * 0.5,
      (random() - 0.5) * 0.4,
    );
  }
}

/**
 * Build a running-bond coursed stone wall from `(ax, az)` to `(bx, bz)` following `ground(x, z)`,
 * stepping its courses to `heightAt(u)` (`u` in `[0, 1]`), shifting loose crest blocks and tumbling
 * missing upper blocks beside the wall.
 *
 * @param {Pick<import('../builder/builder.js').GB, 'box'>} builder - Destination stone geometry builder.
 * @param {() => number} [random=Math.random] - Repeatable PRNG in `[0, 1)`.
 * @param {object} options
 * @param {number} options.ax - Start X in local metres.
 * @param {number} options.az - Start Z in local metres.
 * @param {number} options.bx - End X in local metres.
 * @param {number} options.bz - End Z in local metres.
 * @param {number} [options.thickness=0.6] - Wall thickness in metres.
 * @param {(u: number) => number} [options.heightAt] - Standing height above ground at normalized position `u`.
 * @param {number} [options.hue=RUIN_WALL.hue] - Stone sRGB hex colour.
 * @param {number} [options.fallen=0.36] - Probability a missing upper block lies tumbled nearby.
 * @param {number} [options.loose=RUIN_WALL.loose] - Probability a crest block sits shifted half off the wall.
 * @param {(x: number, z: number) => number} [options.ground] - Surface height sampler `(x, z) => y`.
 * @param {Function} [options.color] - Linear RGB colour helper.
 * @param {Partial<typeof RUIN_WALL>} [options.shape] - Overrides to {@link RUIN_WALL}.
 */
export function coursedWall(builder, random = Math.random, options) {
  const {
    ax,
    az,
    bx,
    bz,
    thickness = 0.6,
    heightAt = () => 2,
    hue = RUIN_WALL.hue,
    fallen = 0.36,
    loose = RUIN_WALL.loose,
    ground = () => 0,
    color = defaultColor,
  } = options;
  const cfg = options.shape ? { ...RUIN_WALL, ...options.shape } : RUIN_WALL;
  const len = Math.hypot(bx - ax, bz - az);
  const turn = Math.atan2(bx - ax, bz - az);
  const along = [(bx - ax) / len, (bz - az) / len];
  const across = [along[1], -along[0]];
  const courses = Math.ceil((Math.max(heightAt(0), heightAt(0.5), heightAt(1)) + cfg.footing) / cfg.course) + 2;
  for (let k = 0; k < courses; k++) {
    let s = k % 2 ? -random() * cfg.block[0] : 0;
    while (s < len) {
      const end = Math.min(len, s + cfg.block[0] + random() * (cfg.block[1] - cfg.block[0]));
      const from = Math.max(0, s);
      s = end;
      if (end - from < 0.25) continue;
      const mid = (from + end) / 2;
      const x = ax + along[0] * mid;
      const z = az + along[1] * mid;
      const stands = heightAt(mid / len) + cfg.footing + (random() - 0.5) * 0.3;
      const base = ground(x, z) - cfg.footing;
      if (k > 0 && (k + 1) * cfg.course > stands) {
        if (random() < fallen) {
          tumbleBlock(builder, random, {
            x,
            z,
            across,
            length: end - from,
            thickness,
            course: k,
            hue,
            turn,
            ground,
            color,
            shape: cfg,
          });
        }
        continue;
      }
      const top = (k + 2) * cfg.course > stands;
      const shifted = top && random() < loose;
      const depth = (shifted ? 0.55 : 1) * thickness * (0.94 + random() * 0.08);
      const off = (shifted ? (random() < 0.5 ? -1 : 1) * thickness * 0.22 : 0) + (random() - 0.5) * 0.04;
      builder.box(
        x + across[0] * off,
        base + k * cfg.course,
        z + across[1] * off,
        depth,
        cfg.course - cfg.joint * (0.6 + random() * 0.8),
        end - from - cfg.joint,
        blockColour(hue, random, k, top, cfg, color),
        turn + (random() - 0.5) * (shifted ? 0.2 : 0.025),
      );
    }
  }
}

/**
 * Build a breached, unevenly weathered coursed stone ruin wall from `(ax, az)` to `(bx, bz)`,
 * tallest near its corners, strewn with foot rubble via {@link geometry/towns/ruins-rubble!buildRubbleHeap | buildRubbleHeap}, and optionally
 * appending standing-stretch box colliders into `solid`.
 *
 * @param {Pick<import('../builder/builder.js').GB, 'box' | 'add'>} builder - Destination stone geometry builder.
 * @param {() => number} [random=Math.random] - Repeatable PRNG in `[0, 1)`.
 * @param {object} options
 * @param {number} options.ax - Start X in local metres.
 * @param {number} options.az - Start Z in local metres.
 * @param {number} options.bx - End X in local metres.
 * @param {number} options.bz - End Z in local metres.
 * @param {number} [options.tall=2.5] - Peak wall height in metres.
 * @param {(x: number, z: number) => number} [options.ground] - Surface height sampler `(x, z) => y`.
 * @param {number} [options.originX=0] - World X offset added when pushing `solid` box colliders.
 * @param {number} [options.originZ=0] - World Z offset added when pushing `solid` box colliders.
 * @param {Array<object> | null} [options.solid=null] - Optional array receiving `{ x, z, hx, hz, rot }` colliders.
 * @param {number} [options.hue=RUIN_WALL.hue] - Stone sRGB hex colour.
 * @param {number} [options.fallen=RUIN_WALL.fallen] - Fallen-block and foot-rubble density share.
 * @param {(x: number, z: number, octaves: number, salt: number) => number} [options.fbm] - Fractal noise for crest wear.
 * @param {import('three').BufferGeometry} [options.rock] - Unit broken stone geometry for foot rubble.
 * @param {Function} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {Partial<typeof RUIN_WALL>} [options.shape] - Overrides to {@link RUIN_WALL}.
 */
export function buildRuinWall(builder, random = Math.random, options) {
  const {
    ax,
    az,
    bx,
    bz,
    tall = 2.5,
    ground = () => 0,
    originX = 0,
    originZ = 0,
    solid = null,
    hue = RUIN_WALL.hue,
    fallen = RUIN_WALL.fallen,
    fbm = defaultFractalNoise(),
    rock = defaultUnitShapes().rock,
    color = defaultColor,
    transform = defaultTransform,
  } = options;
  const cfg = options.shape ? { ...RUIN_WALL, ...options.shape } : RUIN_WALL;
  const len = Math.hypot(bx - ax, bz - az);
  const turn = Math.atan2(bx - ax, bz - az);
  const thick = 0.55 + random() * 0.2;
  const seed = Math.floor(random() * 1e4);
  const heightAt = u => {
    const end = Math.max(0, 1 - (Math.min(u, 1 - u) * len) / cfg.corner);
    const wear = fbm(u * len * cfg.wearGrain, seed * 0.37, 3, seed);
    return tall * clamp(1.5 * (wear - 0.28) + 0.55 * end, 0.04, 1);
  };
  coursedWall(builder, random, {
    ax,
    az,
    bx,
    bz,
    thickness: thick,
    heightAt,
    hue,
    fallen: fallen * 0.6,
    ground,
    color,
    shape: cfg,
  });
  const n = Math.max(2, Math.round(len / 1.5));
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const x = ax + (bx - ax) * u;
    const z = az + (bz - az) * u;
    if (heightAt(u) > 0.9 && solid) solid.push({ x: originX + x, z: originZ + z, hx: thick / 2, hz: len / n / 2, rot: turn });
    if (random() < fallen * 0.6) {
      buildRubbleHeap(builder, random, {
        x: x + (random() - 0.5) * 2.4,
        z: z + (random() - 0.5) * 2.4,
        radius: 0.9,
        count: 3,
        ground,
        hue,
        rock,
        color,
        transform,
      });
    }
  }
}
