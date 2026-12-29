/**
 * A long bridge of many segmental arches on cutwatered piers across a broad river ({@link buildArcadeBridge}), beside the
 * shorter arched bridges of `bridge-masonry.js` and on the same planned frames. Ground-height tags (`builder.tg` / `builder.tv`)
 * are populated at the piers' footings so moss-aware stone shaders darken damp bases.
 *
 * ```js
 * const frame = { x: 0, z: 0, y: 6, len: 120, w: 4, rot: 0, dx: 1, dz: 0, px: 0, pz: 1 }; // its middle, its deck's height, and the way it runs
 * buildArcadeBridge(into, frame, { ground: x => Math.min(5, -3 + Math.abs(x) * 0.12), spans: 7, random: mulberry32(5) });
 * ```
 *
 * @level part
 * @need a long stone bridge of many arches over a broad river
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { bridgeAxes } from './bridge-masonry.js';
import { GB } from '../builder/builder.js';
import { C as defaultColor, TRS as defaultTransform, box as defaultBox } from '../builder/primitives.js';
import { LAP } from './fort-parts.js';

/**
 * Default proportions (metres) and dressed-stone colour for a long many-arched river bridge ({@link buildArcadeBridge}).
 */
export const ARCADE_BRIDGE_DEFAULTS = Object.freeze({
  /** Width of each pier along the span in metres. */
  pierWidth: 4.2,
  /** Reach of each pier's pointed cutwater beyond the bridge's faces, upstream and down, in metres. */
  cutwater: 3.2,
  /** Rise of each segmental arch from its springing to its crown in metres. */
  rise: 5.5,
  /** Roadway deck slab thickness below `frame.y` in metres. */
  deckThickness: 0.8,
  /** Extra roadway slab overhang beyond each parapet face in metres. */
  deckOverhang: 0.35,
  /** Spandrel masonry depth between each arch crown and the roadway soffit in metres. */
  crownClearance: 0.7,
  /** Step along the span for masonry columns in metres. */
  columnStep: 0.9,
  /** Bank and river-bed footing depth below the ground in metres. */
  footDepth: 1.6,
  /** Intervals across each arch ring (`voussoirSegments + 1` voussoirs a face). */
  voussoirSegments: 9,
  /** Parapet wall height above the roadway in metres. */
  parapetHeight: 1.05,
  /** Parapet wall thickness in metres. */
  parapetThickness: 0.5,
  /** Parapet coping height in metres. */
  copingHeight: 0.18,
  /** Parapet coping width in metres. */
  copingWidth: 0.68,
  /** Parapet collider half-thickness in metres. */
  colliderHalfThickness: 0.35,
  /** Base dressed-stone sRGB hex colour. */
  stoneColor: 0xb8a684,
  /** Colour jitter amplitude. */
  stoneJitter: 0.07,
});

/**
 * Builds a long stone bridge of many equal segmental arches on piers across a broad river: masonry columns stepping round
 * each arch, piers carried below the bed with pointed cutwaters both ways, a continuous roadway slab, voussoir rings on both
 * faces, a string course and coped parapets the whole length. The arches share `frame.len` less the piers between them, so a
 * wider river takes more of them (`spans`) rather than flatter ones.
 *
 * @param {GB} [builder] Geometry builder to append stone parts into (defaults to a new `GB`).
 * @param {{ x: number, z: number, y: number, len: number, w?: number, rot?: number, dx?: number, dz?: number, px?: number, pz?: number }} frame
 *   The bridge's middle (`x`, `z`), roadway height `y`, length `len` along its axis and roadway half-width `w` (default 3).
 * @param {object} [options]
 * @param {(x: number, z: number) => number} [options.ground] Terrain (or river-bed) height sampler in metres (defaults to flat `0`).
 * @param {() => number} [options.random] Repeatable PRNG stream for stone shade variation.
 * @param {number} [options.spans=5] Number of arches.
 * @param {number} [options.pierWidth=ARCADE_BRIDGE_DEFAULTS.pierWidth] Width of each pier along the span in metres.
 * @param {number} [options.cutwater=ARCADE_BRIDGE_DEFAULTS.cutwater] Cutwater reach beyond each face in metres (0: none).
 * @param {number} [options.rise=ARCADE_BRIDGE_DEFAULTS.rise] Segmental arch rise in metres.
 * @param {number} [options.deckThickness=ARCADE_BRIDGE_DEFAULTS.deckThickness] Deck slab thickness in metres.
 * @param {number} [options.deckOverhang=ARCADE_BRIDGE_DEFAULTS.deckOverhang] Extra deck overhang on each side in metres.
 * @param {number} [options.crownClearance=ARCADE_BRIDGE_DEFAULTS.crownClearance] Spandrel thickness above each crown in metres.
 * @param {number} [options.columnStep=ARCADE_BRIDGE_DEFAULTS.columnStep] Column spacing along the span in metres.
 * @param {number} [options.footDepth=ARCADE_BRIDGE_DEFAULTS.footDepth] Footing depth below the ground in metres.
 * @param {number} [options.voussoirSegments=ARCADE_BRIDGE_DEFAULTS.voussoirSegments] Intervals across each arch ring.
 * @param {number} [options.parapetHeight=ARCADE_BRIDGE_DEFAULTS.parapetHeight] Parapet height above the roadway in metres.
 * @param {number} [options.parapetThickness=ARCADE_BRIDGE_DEFAULTS.parapetThickness] Parapet thickness in metres.
 * @param {number} [options.copingHeight=ARCADE_BRIDGE_DEFAULTS.copingHeight] Parapet coping height in metres.
 * @param {number} [options.copingWidth=ARCADE_BRIDGE_DEFAULTS.copingWidth] Parapet coping width in metres.
 * @param {number} [options.colliderHalfThickness=ARCADE_BRIDGE_DEFAULTS.colliderHalfThickness] Parapet collider half-thickness in metres.
 * @param {number} [options.stoneColor=ARCADE_BRIDGE_DEFAULTS.stoneColor] Base dressed-stone sRGB hex colour.
 * @param {number} [options.stoneJitter=ARCADE_BRIDGE_DEFAULTS.stoneJitter] Colour jitter amplitude.
 * @param {boolean} [options.tagGround=true] Populate `builder.tg` / `builder.tv` with ground heights for base-moss shaders.
 * @param {((x: number, z: number, hx: number, hz: number, rot: number) => void) | null} [options.addCollider=null] Parapet box collider callback.
 * @param {import('three').BufferGeometry} [options.boxShape] Unit box geometry for rotated voussoirs.
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] Linear RGB colour helper.
 * @param {Function} [options.transform] Transform matrix helper (`TRS`).
 * @returns {{ builder: GB, arches: Array<{ u: number, span: number, springing: number }> }} The builder, and each arch's middle
 *   along the axis, clear span and springing height (for boats, lights or wear laid under it).
 */
export function buildArcadeBridge(builder = new GB(), frame, options = {}) {
  const settings = ARCADE_BRIDGE_DEFAULTS,
    {
      ground = () => 0,
      random = mulberry32(29),
      spans = 5,
      pierWidth = settings.pierWidth,
      cutwater = settings.cutwater,
      rise = settings.rise,
      deckThickness = settings.deckThickness,
      deckOverhang = settings.deckOverhang,
      crownClearance = settings.crownClearance,
      columnStep = settings.columnStep,
      footDepth = settings.footDepth,
      voussoirSegments = settings.voussoirSegments,
      parapetHeight = settings.parapetHeight,
      parapetThickness = settings.parapetThickness,
      copingHeight = settings.copingHeight,
      copingWidth = settings.copingWidth,
      colliderHalfThickness = settings.colliderHalfThickness,
      stoneColor = settings.stoneColor,
      stoneJitter = settings.stoneJitter,
      tagGround = true,
      addCollider = null,
      boxShape = defaultBox,
      color = defaultColor,
      transform = defaultTransform,
    } = options;
  const shade = k => dim(color(stoneColor, stoneJitter, random), k),
    halfLen = frame.len / 2,
    halfWidth = frame.w ?? 3,
    span = (frame.len - pierWidth * (spans + 1)) / spans,
    radius = ((span * span) / 4 + rise * rise) / (2 * rise),
    top = frame.y,
    soffit = top - deckThickness,
    crown = soffit - crownClearance,
    springing = crown - rise,
    cy = crown - radius,
    { rot, at } = bridgeAxes(frame),
    arches = [];
  if (!(span > 0)) throw new RangeError(`buildArcadeBridge: ${spans} arches and their piers do not fit in ${frame.len} m`);
  for (let k = 0; k < spans; k++) arches.push({ u: -halfLen + pierWidth * (k + 1) + span * (k + 0.5), span, springing });
  if (tagGround) builder.tg ??= [];
  // the body in columns: under an arch its soffit, elsewhere (piers, abutments) down into the ground
  const steps = Math.ceil(frame.len / columnStep),
    step = frame.len / steps;
  for (let i = 0; i < steps; i++) {
    const c = -halfLen + (i + 0.5) * step,
      [x, z] = at(c, 0),
      arch = arches.find(a => Math.abs(c - a.u) < span / 2),
      bed = ground(x, z),
      y0 = arch ? cy + Math.sqrt(radius * radius - (c - arch.u) ** 2) : Math.min(bed, springing) - footDepth;
    if (tagGround) builder.tv = bed;
    builder.box(x, y0, z, step + LAP, soffit - y0, halfWidth * 2, shade(0.88 + random() * 0.18), rot);
  }
  // each pier's cutwaters, pointed both ways, from below the bed to the springing
  if (cutwater > 0)
    for (let k = 1; k < spans; k++) {
      const u = -halfLen + pierWidth * k + span * k + pierWidth / 2;
      for (const side of [-1, 1]) {
        const [x, z] = at(u, side * (halfWidth + cutwater * 0.3)),
          bed = ground(x, z),
          y0 = Math.min(bed, springing) - footDepth,
          d = pierWidth / Math.SQRT2;
        if (tagGround) builder.tv = bed;
        builder.box(x, y0, z, d, springing + 0.6 - y0, d, shade(0.9), rot + Math.PI / 4);
        builder.box(x, springing + 0.6, z, d * 0.92, 0.3, d * 0.92, shade(1.05), rot + Math.PI / 4); // its capping
      }
    }
  {
    const [x, z] = at(0, 0);
    builder.box(x, soffit, z, frame.len, deckThickness, halfWidth * 2 + deckOverhang * 2, shade(0.8), rot);
  }
  const a0 = Math.asin(Math.min(1, span / 2 / radius));
  for (const side of [-1, 1]) {
    for (const arch of arches)
      for (let k = 0; k <= voussoirSegments; k++) {
        const an = -a0 + (2 * a0 * k) / voussoirSegments,
          u = arch.u + Math.sin(an) * (radius + 0.3),
          y = cy + Math.cos(an) * (radius + 0.3),
          [x, z] = at(u, side * (halfWidth + 0.04));
        builder.add(boxShape, shade(k % 2 ? 1.1 : 0.97), transform(x, y - 0.36, z, 1, 0.72, k % 2 ? 0.36 : 0.32, rot, 0, -an));
      }
    const [x, z] = at(0, side * (halfWidth + 0.05));
    builder.box(x, soffit - 0.22, z, frame.len, 0.22, parapetThickness + 0.16, shade(1.08), rot); // the string course
    builder.box(x, top, z, frame.len, parapetHeight, parapetThickness, shade(0.95), rot);
    builder.box(x, top + parapetHeight, z, frame.len + 0.2, copingHeight, copingWidth, shade(1.12), rot);
    if (addCollider) addCollider(x, z, halfLen, colliderHalfThickness, rot);
  }
  return { builder, arches };
}
