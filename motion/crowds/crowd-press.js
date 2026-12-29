/**
 * Press-depth classification for dense, packed crowds (gatherings around a ring, spectators in an arena,
 * or deep army ranks). Marks each member's `press` depth (`0` open/front, `1` front gathering rank,
 * `2` deep packed press) and `pressShadow` flag so figures standing deep inside a crowd draw in the
 * lightweight baked `'press'` silhouette regardless of camera distance, while outer/front ranks keep
 * close detail and cast shadows onto the surrounding ground. Worker-safe.
 *
 * ```js
 * const folk = Array.from({ length: 200 }, (_, i) => ({ ax: Math.cos(i) * i * 0.15, az: Math.sin(i) * i * 0.15 }));
 * markCrowdPress(folk, { center: [0, 0], frontRadius: 8, deepRadius: 15 }); // who stands in front, and who deep within
 * ```
 *
 * @level place
 * @need a dense crowd round a stage or in deep ranks that is cheap where nobody looks
 * @module
 */

/**
 * Default press-depth constants.
 * - `front`: press tier 1 (full detail within close range, `'press'` silhouette beyond it).
 * - `deep`: press tier 2 (`'press'` silhouette even at near/medium distance, `'remote'` up close).
 * - `shadowStep`: keep shadow casting on every Nth inner-press member when `shadowOuter` is omitted.
 */
export const CROWD_PRESS_DEFAULTS = Object.freeze({
  open: 0,
  front: 1,
  deep: 2,
  shadowStep: 0,
});

/**
 * Classifies crowd member descriptors in place with `press` depth and `pressShadow` flags.
 *
 * Supports three modes:
 * 1. **Radial gathering** (`center: [x, z]`): depth increases outward from `center`. Members within
 *    `frontRadius` stay open (`0`), up to `deepRadius` get tier `1`, and beyond `deepRadius` get tier `2`.
 *    When `shadowFromRadius` is set, deep-press members outside `shadowFromRadius` still cast shadows
 *    so the crowd's outer perimeter casts crisp shadows onto the surrounding ground.
 * 2. **Linear ranks** (`origin: [x, z]`, `axis: [dx, dz]`): depth is signed projection along unit `axis`
 *    from `origin`. Members up to `frontDepth` stay `0`, up to `deepDepth` get `1`, beyond get `2`.
 * 3. **Flat tier** (`tier: 0 | 1 | 2`): assigns every member the same `press` tier and `shadow` flag.
 *
 * @param {object[]} list Crowd member descriptors (`{ ax, az, ... }`) or `CrowdFigure` instances.
 * @param {object} [options={}]
 * @param {[number, number]} [options.center] Gathering centre `[x, z]` in world metres (radial mode).
 * @param {number} [options.frontRadius=0] Radius within which members stay at `press = 0` (radial mode).
 * @param {number} [options.deepRadius=0] Radius beyond which members take `press = 2` (radial mode).
 * @param {number} [options.shadowFromRadius=Infinity] Outer radius beyond which deep-press members still cast shadows.
 * @param {number} [options.shadowToRadius=-Infinity] Inner radius within which deep-press members still cast shadows.
 * @param {[number, number]} [options.origin] Rank front origin `[x, z]` in world metres (linear mode).
 * @param {[number, number]} [options.axis] Unit direction `[dx, dz]` into deeper ranks (linear mode).
 * @param {number} [options.frontDepth=0] Depth within which members stay at `press = 0` (linear mode).
 * @param {number} [options.deepDepth=0] Depth beyond which members take `press = 2` (linear mode).
 * @param {number} [options.shadowFromDepth=Infinity] Depth beyond which back-edge members still cast shadows.
 * @param {number} [options.tier] Explicit flat press tier (`0`, `1`, or `2`) for every member.
 * @param {boolean} [options.shadow=true] Whether marked deep-press members cast shadows in flat mode, or default for non-deep tiers.
 * @returns {object[]} The mutated `list`.
 */
export function markCrowdPress(list, options = {}) {
  const {
    center = null,
    frontRadius = 0,
    deepRadius = 0,
    shadowFromRadius = Infinity,
    shadowToRadius = -Infinity,
    origin = null,
    axis = null,
    frontDepth = 0,
    deepDepth = 0,
    shadowFromDepth = Infinity,
    tier = undefined,
    shadow = true,
  } = options;

  let ax = 0,
    az = 1;
  if (axis) {
    const len = Math.hypot(axis[0], axis[1]) || 1;
    ax = axis[0] / len;
    az = axis[1] / len;
  }

  for (let i = 0; i < list.length; i++) {
    const member = list[i];
    if (tier !== undefined) {
      member.press = tier;
      member.pressShadow = shadow;
      continue;
    }
    if (center) {
      const distance = Math.hypot((member.ax ?? 0) - center[0], (member.az ?? 0) - center[1]);
      if (distance <= frontRadius) {
        member.press = CROWD_PRESS_DEFAULTS.open;
        member.pressShadow = true;
      } else if (distance <= deepRadius) {
        member.press = CROWD_PRESS_DEFAULTS.front;
        member.pressShadow = true;
      } else {
        member.press = CROWD_PRESS_DEFAULTS.deep;
        member.pressShadow = shadow || distance >= shadowFromRadius || distance <= shadowToRadius;
      }
    } else if (origin && axis) {
      const depth = ((member.ax ?? 0) - origin[0]) * ax + ((member.az ?? 0) - origin[1]) * az;
      if (depth <= frontDepth) {
        member.press = CROWD_PRESS_DEFAULTS.open;
        member.pressShadow = true;
      } else if (depth <= deepDepth) {
        member.press = CROWD_PRESS_DEFAULTS.front;
        member.pressShadow = true;
      } else {
        member.press = CROWD_PRESS_DEFAULTS.deep;
        member.pressShadow = shadow || depth >= shadowFromDepth;
      }
    }
  }
  return list;
}
