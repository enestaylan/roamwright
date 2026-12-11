/**
 * Arched stone bridge masonry builders paired with `planRoadBridges`: a full semicircular-arch bridge with dressed
 * voussoirs, string course, coped parapets, parapet piers and splayed wing walls ({@link buildArchBridge}), a lower
 * segmental-arch stream bridge with splayed wings, end posts and optional parapet colliders ({@link buildSegmentalBridge}), and
 * a long bridge of many segmental arches on cutwatered piers across a broad river ({@link buildArcadeBridge}).
 * Ground-height tags (`builder.tg` / `builder.tv`) are populated at footings so moss-aware stone shaders darken damp bases.
 * @module
 */

import { dim } from '../math/color.js';
import { mulberry32 } from '../math/random.js';
import { GB } from './builder.js';
import { C as defaultColor, TRS as defaultTransform, box as defaultBox } from './primitives.js';

/**
 * Default proportions (metres) and weathered stone colour for a semicircular-arch masonry bridge ({@link buildArchBridge}).
 */
export const ARCH_BRIDGE_DEFAULTS = Object.freeze({
  /** Roadway half-width inside the parapets in metres. */
  halfWidth: 3.4,
  /** Roadway deck slab thickness below `frame.y` in metres. */
  deckThickness: 0.9,
  /** Extra roadway slab overhang beyond each parapet face in metres. */
  deckOverhang: 0.3,
  /** Semicircular arch radius in metres. */
  archRadius: 11.6,
  /** Spandrel masonry depth between the arch crown and the roadway soffit in metres. */
  crownClearance: 0.75,
  /** Step along the span for masonry pier columns in metres. */
  columnStep: 0.65,
  /** Width of each masonry column slice along the span in metres. */
  columnWidth: 0.66,
  /** Trim inset from the negative span end before the first masonry column in metres. */
  startInset: 0.3,
  /** Bank footing depth below local ground or soffit in metres. */
  footDepth: 1.2,
  /** Number of wedge voussoirs around the semicircular arch ring. */
  voussoirs: 23,
  /** Ground clearance below which arch-ring voussoirs buried in the bank are skipped, in metres. */
  voussoirBankMargin: 0.4,
  /** Parapet wall height above the roadway in metres. */
  parapetHeight: 0.95,
  /** Parapet wall thickness in metres. */
  parapetThickness: 0.46,
  /** Parapet coping stone height in metres. */
  copingHeight: 0.16,
  /** Parapet coping stone width in metres. */
  copingWidth: 0.62,
  /** Wing-wall outward reach beyond the abutment end along the span in metres. */
  wingReach: 2.4,
  /** Wing-wall lateral offset outside the parapet in metres. */
  wingOffset: 1.5,
  /** Wing-wall length in metres. */
  wingLength: 5.6,
  /** Wing-wall thickness in metres. */
  wingThickness: 0.6,
  /** Wing-wall splay angle in radians. */
  wingSplay: 0.5,
  /** Base dressed-stone sRGB hex colour. */
  stoneColor: 0x8f8776,
  /** Per-stone brightness jitter passed to the colour helper. */
  stoneJitter: 0.1,
});

/**
 * Default proportions (metres) and rubble-stone colour for a segmental-arch stream bridge ({@link buildSegmentalBridge}).
 */
export const SEGMENTAL_BRIDGE_DEFAULTS = Object.freeze({
  /** Extra arch clear span beyond `frame.river` width in metres. */
  archMargin: 3,
  /** Vertical rise of the segmental arch from springing to crown in metres. */
  rise: 2.3,
  /** Roadway deck slab thickness below `frame.y` in metres. */
  deckThickness: 0.75,
  /** Extra roadway slab overhang beyond each parapet face in metres. */
  deckOverhang: 0.25,
  /** Spandrel masonry depth between the arch crown and the roadway soffit in metres. */
  crownClearance: 0.45,
  /** Step along the span for masonry columns in metres. */
  columnStep: 0.5,
  /** Width of each masonry column slice along the span in metres. */
  columnWidth: 0.51,
  /** Bank footing depth below ground or springing in metres. */
  footDepth: 1,
  /** Number of intervals across the voussoir ring (`voussoirSegments + 1` stones). */
  voussoirSegments: 12,
  /** Parapet wall height above the roadway in metres. */
  parapetHeight: 0.8,
  /** Parapet wall thickness in metres. */
  parapetThickness: 0.42,
  /** Parapet coping stone height in metres. */
  copingHeight: 0.14,
  /** Parapet coping stone width in metres. */
  copingWidth: 0.56,
  /** Parapet collider half-thickness in metres. */
  colliderHalfThickness: 0.22,
  /** Wing-wall outward centre offset past the span end in metres. */
  wingReach: 1.6,
  /** Wing-wall lateral offset outside the parapet in metres. */
  wingOffset: 0.9,
  /** Wing-wall length in metres. */
  wingLength: 3.6,
  /** Wing-wall splay angle in radians. */
  wingSplay: 0.45,
  /** End post centre offset past the span end in metres. */
  postReach: 3.3,
  /** End post lateral offset outside the parapet in metres. */
  postOffset: 1.7,
  /** End post width and depth in metres. */
  postSize: 0.7,
  /** End post height in metres. */
  postHeight: 1.9,
  /** Base rubble-stone sRGB hex colour. */
  stoneColor: 0x8a8170,
  /** Per-stone brightness jitter passed to the colour helper. */
  stoneJitter: 0.12,
});

function bridgeAxes(frame) {
  const rot = frame.rot ?? 0,
    dx = frame.dx ?? Math.cos(rot),
    dz = frame.dz ?? -Math.sin(rot),
    px = frame.px ?? -dz,
    pz = frame.pz ?? dx;
  return {
    rot,
    at: (u, v) => [frame.x + dx * u + px * v, frame.z + dz * u + pz * v],
  };
}

/**
 * Builds a single great semicircular-arch stone bridge across a gorge or wide river: pier columns stepping around the
 * arch opening, roadway slab, flanking voussoir rings, string courses, coped parapets, parapet pillars and splayed wing walls.
 *
 * @param {GB} [builder] Geometry builder to append stone parts into (defaults to a new `GB`).
 * @param {{ x: number, z: number, y: number, len: number, rot?: number, dx?: number, dz?: number, px?: number, pz?: number }} frame Planned bridge frame from `planBridgeFrame` or `planRoadBridges`.
 * @param {object} [options]
 * @param {(x: number, z: number) => number} [options.ground] Terrain height sampler in metres (defaults to flat `0`).
 * @param {() => number} [options.random] Repeatable PRNG stream for stone shade variation.
 * @param {number} [options.halfWidth=ARCH_BRIDGE_DEFAULTS.halfWidth] Roadway half-width in metres.
 * @param {number} [options.deckThickness=ARCH_BRIDGE_DEFAULTS.deckThickness] Deck slab thickness in metres.
 * @param {number} [options.deckOverhang=ARCH_BRIDGE_DEFAULTS.deckOverhang] Extra deck overhang on each side in metres.
 * @param {number} [options.archRadius=ARCH_BRIDGE_DEFAULTS.archRadius] Semicircular arch radius in metres.
 * @param {number} [options.crownClearance=ARCH_BRIDGE_DEFAULTS.crownClearance] Spandrel thickness above the arch crown in metres.
 * @param {number} [options.columnStep=ARCH_BRIDGE_DEFAULTS.columnStep] Column spacing along the span in metres.
 * @param {number} [options.columnWidth=ARCH_BRIDGE_DEFAULTS.columnWidth] Column width along the span in metres.
 * @param {number} [options.startInset=ARCH_BRIDGE_DEFAULTS.startInset] Inset before the first column at `-len / 2` in metres.
 * @param {number} [options.footDepth=ARCH_BRIDGE_DEFAULTS.footDepth] Bank footing depth below ground or soffit in metres.
 * @param {number} [options.voussoirs=ARCH_BRIDGE_DEFAULTS.voussoirs] Number of voussoirs around the arch ring.
 * @param {number} [options.voussoirBankMargin=ARCH_BRIDGE_DEFAULTS.voussoirBankMargin] Ground margin below which buried voussoirs are skipped.
 * @param {number} [options.parapetHeight=ARCH_BRIDGE_DEFAULTS.parapetHeight] Parapet height above roadway in metres.
 * @param {number} [options.parapetThickness=ARCH_BRIDGE_DEFAULTS.parapetThickness] Parapet thickness in metres.
 * @param {number} [options.copingHeight=ARCH_BRIDGE_DEFAULTS.copingHeight] Parapet coping height in metres.
 * @param {number} [options.copingWidth=ARCH_BRIDGE_DEFAULTS.copingWidth] Parapet coping width in metres.
 * @param {number[] | null} [options.pillars] Span offsets along `u` for parapet pillars (defaults to `[-len/2, -archRadius, 0, archRadius, len/2]`).
 * @param {number} [options.wingReach=ARCH_BRIDGE_DEFAULTS.wingReach] Wing-wall centre reach past `len / 2` in metres.
 * @param {number} [options.wingOffset=ARCH_BRIDGE_DEFAULTS.wingOffset] Wing-wall lateral offset outside the parapet in metres.
 * @param {number} [options.wingLength=ARCH_BRIDGE_DEFAULTS.wingLength] Wing-wall length in metres.
 * @param {number} [options.wingThickness=ARCH_BRIDGE_DEFAULTS.wingThickness] Wing-wall thickness in metres.
 * @param {number} [options.wingSplay=ARCH_BRIDGE_DEFAULTS.wingSplay] Wing-wall splay angle in radians.
 * @param {number} [options.stoneColor=ARCH_BRIDGE_DEFAULTS.stoneColor] Base dressed-stone sRGB hex colour.
 * @param {number} [options.stoneJitter=ARCH_BRIDGE_DEFAULTS.stoneJitter] Colour jitter amplitude.
 * @param {boolean} [options.tagGround=true] Populate `builder.tg` / `builder.tv` with ground heights for base-moss shaders.
 * @param {((x: number, z: number, hx: number, hz: number, rot: number) => void) | null} [options.addCollider=null] Optional parapet box collider callback.
 * @param {import('three').BufferGeometry} [options.boxShape] Unit box geometry for rotated voussoirs.
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] Linear RGB colour helper.
 * @param {Function} [options.transform] Transform matrix helper (`TRS`).
 * @returns {GB} The builder that received the bridge masonry.
 */
export function buildArchBridge(builder = new GB(), frame, options = {}) {
  const {
    ground = () => 0,
    random = mulberry32(17),
    halfWidth = ARCH_BRIDGE_DEFAULTS.halfWidth,
    deckThickness = ARCH_BRIDGE_DEFAULTS.deckThickness,
    deckOverhang = ARCH_BRIDGE_DEFAULTS.deckOverhang,
    archRadius = ARCH_BRIDGE_DEFAULTS.archRadius,
    crownClearance = ARCH_BRIDGE_DEFAULTS.crownClearance,
    columnStep = ARCH_BRIDGE_DEFAULTS.columnStep,
    columnWidth = ARCH_BRIDGE_DEFAULTS.columnWidth,
    startInset = ARCH_BRIDGE_DEFAULTS.startInset,
    footDepth = ARCH_BRIDGE_DEFAULTS.footDepth,
    voussoirs = ARCH_BRIDGE_DEFAULTS.voussoirs,
    voussoirBankMargin = ARCH_BRIDGE_DEFAULTS.voussoirBankMargin,
    parapetHeight = ARCH_BRIDGE_DEFAULTS.parapetHeight,
    parapetThickness = ARCH_BRIDGE_DEFAULTS.parapetThickness,
    copingHeight = ARCH_BRIDGE_DEFAULTS.copingHeight,
    copingWidth = ARCH_BRIDGE_DEFAULTS.copingWidth,
    pillars = null,
    wingReach = ARCH_BRIDGE_DEFAULTS.wingReach,
    wingOffset = ARCH_BRIDGE_DEFAULTS.wingOffset,
    wingLength = ARCH_BRIDGE_DEFAULTS.wingLength,
    wingThickness = ARCH_BRIDGE_DEFAULTS.wingThickness,
    wingSplay = ARCH_BRIDGE_DEFAULTS.wingSplay,
    stoneColor = ARCH_BRIDGE_DEFAULTS.stoneColor,
    stoneJitter = ARCH_BRIDGE_DEFAULTS.stoneJitter,
    tagGround = true,
    addCollider = null,
    boxShape = defaultBox,
    color = defaultColor,
    transform = defaultTransform,
  } = options;

  const shade = k => dim(color(stoneColor, stoneJitter, random), k),
    halfLen = frame.len / 2,
    top = frame.y,
    soffit = top - deckThickness,
    cy = soffit - crownClearance - archRadius,
    halfStep = columnStep / 2,
    { rot, at } = bridgeAxes(frame),
    pillarOffsets = pillars ?? [-halfLen, -archRadius, 0, archRadius, halfLen];

  if (tagGround) builder.tg ??= [];
  for (let u = -halfLen + startInset; u < halfLen; u += columnStep) {
    // Solid masonry into the banks, stepping open along the semicircular arch intrados.
    const center = u + halfStep,
      [x, z] = at(center, 0),
      inside = Math.abs(center) < archRadius,
      y0 = inside ? cy + Math.sqrt(archRadius * archRadius - center ** 2) : Math.min(ground(x, z), soffit) - footDepth;
    if (tagGround) builder.tv = ground(x, z);
    builder.box(x, y0, z, columnWidth, soffit - y0, halfWidth * 2, shade(0.92 + random() * 0.14), rot);
  }
  {
    const [x, z] = at(0, 0);
    builder.box(x, soffit, z, frame.len, deckThickness, halfWidth * 2 + deckOverhang * 2, shade(0.78), rot);
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < voussoirs; k++) {
      const an = (Math.PI * (k + 0.5)) / voussoirs,
        u = -Math.cos(an) * (archRadius + 0.32),
        y = cy + Math.sin(an) * (archRadius + 0.32),
        [x, z] = at(u, side * (halfWidth + 0.07));
      if (y < ground(x, z) - voussoirBankMargin) continue;
      builder.add(boxShape, shade(k % 2 ? 1.08 : 0.96), transform(x, y - 0.42, z, 1.5, 0.84, 0.36, rot, 0, Math.PI / 2 - an));
    }
    {
      const [x, z] = at(0, side * (halfWidth + 0.1));
      builder.box(x, soffit - 0.12, z, frame.len, 0.26, 0.3, shade(1.1), rot);
    }
    {
      const [x, z] = at(0, side * (halfWidth + 0.05));
      builder.box(x, top, z, frame.len, parapetHeight, parapetThickness, shade(0.96), rot);
      builder.box(x, top + parapetHeight, z, frame.len + 0.3, copingHeight, copingWidth, shade(1.12), rot);
    }
    for (const u of pillarOffsets) {
      const [x, z] = at(u, side * (halfWidth + 0.05));
      builder.box(x, top, z, 0.9, 1.5, 0.74, shade(1.0), rot);
      builder.box(x, top + 1.5, z, 1.06, 0.18, 0.9, shade(1.14), rot);
    }
    for (const end of [-1, 1]) {
      const [x, z] = at(end * (halfLen + wingReach), side * (halfWidth + wingOffset));
      if (tagGround) builder.tv = ground(x, z);
      builder.box(
        x,
        ground(x, z) - 1.5,
        z,
        wingLength,
        top + 0.7 - ground(x, z) + 1.5,
        wingThickness,
        shade(0.94),
        rot + end * side * wingSplay,
      );
    }
    if (addCollider) {
      const [x, z] = at(0, side * (halfWidth + 0.05));
      addCollider(x, z, halfLen, parapetThickness * 0.5, rot);
    }
  }
  return builder;
}

/**
 * Builds a country stream bridge: a single segmental arch of rubble stone with dressed voussoirs, coped low parapets,
 * splayed wing walls with end posts meeting the banks, and optional parapet walk colliders.
 *
 * @param {GB} [builder] Geometry builder to append stone parts into (defaults to a new `GB`).
 * @param {{ x: number, z: number, y: number, len: number, w?: number, river?: number, rot?: number, dx?: number, dz?: number, px?: number, pz?: number }} frame Planned stream bridge frame from `planRoadBridges`.
 * @param {object} [options]
 * @param {(x: number, z: number) => number} [options.ground] Terrain height sampler in metres (defaults to flat `0`).
 * @param {() => number} [options.random] Repeatable PRNG stream for stone shade variation.
 * @param {number} [options.archSpan] Explicit clear arch span in metres (defaults to `(frame.river ?? Math.max(4, frame.len - 10)) + archMargin`).
 * @param {number} [options.archMargin=SEGMENTAL_BRIDGE_DEFAULTS.archMargin] Extra clear span beyond `frame.river` in metres.
 * @param {number} [options.rise=SEGMENTAL_BRIDGE_DEFAULTS.rise] Segmental arch rise in metres.
 * @param {number} [options.deckThickness=SEGMENTAL_BRIDGE_DEFAULTS.deckThickness] Deck slab thickness in metres.
 * @param {number} [options.deckOverhang=SEGMENTAL_BRIDGE_DEFAULTS.deckOverhang] Extra deck overhang on each side in metres.
 * @param {number} [options.crownClearance=SEGMENTAL_BRIDGE_DEFAULTS.crownClearance] Spandrel thickness above the arch crown in metres.
 * @param {number} [options.columnStep=SEGMENTAL_BRIDGE_DEFAULTS.columnStep] Column spacing along the span in metres.
 * @param {number} [options.columnWidth=SEGMENTAL_BRIDGE_DEFAULTS.columnWidth] Column width along the span in metres.
 * @param {number} [options.footDepth=SEGMENTAL_BRIDGE_DEFAULTS.footDepth] Bank footing depth below ground or springing in metres.
 * @param {number} [options.voussoirSegments=SEGMENTAL_BRIDGE_DEFAULTS.voussoirSegments] Intervals across the arch ring (`voussoirSegments + 1` voussoirs).
 * @param {number} [options.parapetHeight=SEGMENTAL_BRIDGE_DEFAULTS.parapetHeight] Parapet height above roadway in metres.
 * @param {number} [options.parapetThickness=SEGMENTAL_BRIDGE_DEFAULTS.parapetThickness] Parapet thickness in metres.
 * @param {number} [options.copingHeight=SEGMENTAL_BRIDGE_DEFAULTS.copingHeight] Parapet coping height in metres.
 * @param {number} [options.copingWidth=SEGMENTAL_BRIDGE_DEFAULTS.copingWidth] Parapet coping width in metres.
 * @param {number} [options.colliderHalfThickness=SEGMENTAL_BRIDGE_DEFAULTS.colliderHalfThickness] Parapet collider half-thickness in metres.
 * @param {number} [options.wingReach=SEGMENTAL_BRIDGE_DEFAULTS.wingReach] Wing-wall centre reach past `len / 2` in metres.
 * @param {number} [options.wingOffset=SEGMENTAL_BRIDGE_DEFAULTS.wingOffset] Wing-wall lateral offset outside the parapet in metres.
 * @param {number} [options.wingLength=SEGMENTAL_BRIDGE_DEFAULTS.wingLength] Wing-wall length in metres.
 * @param {number} [options.wingSplay=SEGMENTAL_BRIDGE_DEFAULTS.wingSplay] Wing-wall splay angle in radians.
 * @param {number} [options.postReach=SEGMENTAL_BRIDGE_DEFAULTS.postReach] End-post reach past `len / 2` in metres.
 * @param {number} [options.postOffset=SEGMENTAL_BRIDGE_DEFAULTS.postOffset] End-post lateral offset outside the parapet in metres.
 * @param {number} [options.postSize=SEGMENTAL_BRIDGE_DEFAULTS.postSize] End-post horizontal width in metres.
 * @param {number} [options.postHeight=SEGMENTAL_BRIDGE_DEFAULTS.postHeight] End-post height in metres.
 * @param {number} [options.stoneColor=SEGMENTAL_BRIDGE_DEFAULTS.stoneColor] Base rubble-stone sRGB hex colour.
 * @param {number} [options.stoneJitter=SEGMENTAL_BRIDGE_DEFAULTS.stoneJitter] Colour jitter amplitude.
 * @param {boolean} [options.tagGround=true] Populate `builder.tg` / `builder.tv` with ground heights for base-moss shaders.
 * @param {((x: number, z: number, hx: number, hz: number, rot: number) => void) | null} [options.addCollider=null] Optional parapet box collider callback.
 * @param {import('three').BufferGeometry} [options.boxShape] Unit box geometry for rotated voussoirs.
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] Linear RGB colour helper.
 * @param {Function} [options.transform] Transform matrix helper (`TRS`).
 * @returns {GB} The builder that received the bridge masonry.
 */
export function buildSegmentalBridge(builder = new GB(), frame, options = {}) {
  const {
    ground = () => 0,
    random = mulberry32(23),
    archMargin = SEGMENTAL_BRIDGE_DEFAULTS.archMargin,
    archSpan = (frame.river ?? Math.max(4, frame.len - 10)) + archMargin,
    rise = SEGMENTAL_BRIDGE_DEFAULTS.rise,
    deckThickness = SEGMENTAL_BRIDGE_DEFAULTS.deckThickness,
    deckOverhang = SEGMENTAL_BRIDGE_DEFAULTS.deckOverhang,
    crownClearance = SEGMENTAL_BRIDGE_DEFAULTS.crownClearance,
    columnStep = SEGMENTAL_BRIDGE_DEFAULTS.columnStep,
    columnWidth = SEGMENTAL_BRIDGE_DEFAULTS.columnWidth,
    footDepth = SEGMENTAL_BRIDGE_DEFAULTS.footDepth,
    voussoirSegments = SEGMENTAL_BRIDGE_DEFAULTS.voussoirSegments,
    parapetHeight = SEGMENTAL_BRIDGE_DEFAULTS.parapetHeight,
    parapetThickness = SEGMENTAL_BRIDGE_DEFAULTS.parapetThickness,
    copingHeight = SEGMENTAL_BRIDGE_DEFAULTS.copingHeight,
    copingWidth = SEGMENTAL_BRIDGE_DEFAULTS.copingWidth,
    colliderHalfThickness = SEGMENTAL_BRIDGE_DEFAULTS.colliderHalfThickness,
    wingReach = SEGMENTAL_BRIDGE_DEFAULTS.wingReach,
    wingOffset = SEGMENTAL_BRIDGE_DEFAULTS.wingOffset,
    wingLength = SEGMENTAL_BRIDGE_DEFAULTS.wingLength,
    wingSplay = SEGMENTAL_BRIDGE_DEFAULTS.wingSplay,
    postReach = SEGMENTAL_BRIDGE_DEFAULTS.postReach,
    postOffset = SEGMENTAL_BRIDGE_DEFAULTS.postOffset,
    postSize = SEGMENTAL_BRIDGE_DEFAULTS.postSize,
    postHeight = SEGMENTAL_BRIDGE_DEFAULTS.postHeight,
    stoneColor = SEGMENTAL_BRIDGE_DEFAULTS.stoneColor,
    stoneJitter = SEGMENTAL_BRIDGE_DEFAULTS.stoneJitter,
    tagGround = true,
    addCollider = null,
    boxShape = defaultBox,
    color = defaultColor,
    transform = defaultTransform,
  } = options;

  const shade = k => dim(color(stoneColor, stoneJitter, random), k),
    radius = ((archSpan * archSpan) / 4 + rise * rise) / (2 * rise),
    top = frame.y,
    soffit = top - deckThickness,
    crown = soffit - crownClearance,
    cy = crown - radius,
    halfWidth = frame.w ?? 3,
    halfLen = frame.len / 2,
    halfStep = columnStep / 2,
    { rot, at } = bridgeAxes(frame);

  if (tagGround) builder.tg ??= [];
  for (let u = -halfLen; u < halfLen; u += columnStep) {
    const c = u + halfStep,
      [x, z] = at(c, 0),
      y0 = Math.abs(c) < archSpan / 2 ? cy + Math.sqrt(radius * radius - c * c) : Math.min(ground(x, z), crown - rise) - footDepth;
    if (tagGround) builder.tv = ground(x, z);
    builder.box(x, y0, z, columnWidth, soffit - y0, halfWidth * 2, shade(0.9 + random() * 0.16), rot);
  }
  {
    const [x, z] = at(0, 0);
    builder.box(x, soffit, z, frame.len, deckThickness, halfWidth * 2 + deckOverhang * 2, shade(0.8), rot);
  }
  const a0 = Math.asin(Math.min(1, archSpan / 2 / radius));
  for (const side of [-1, 1]) {
    for (let k = 0; k <= voussoirSegments; k++) {
      const an = -a0 + (2 * a0 * k) / voussoirSegments,
        u = Math.sin(an) * (radius + 0.25),
        y = cy + Math.cos(an) * (radius + 0.25),
        [x, z] = at(u, side * (halfWidth + 0.04));
      builder.add(boxShape, shade(k % 2 ? 1.1 : 0.98), transform(x, y - 0.32, z, 0.9, 0.64, 0.3, rot, 0, -an));
    }
    {
      const [x, z] = at(0, side * (halfWidth + 0.05));
      builder.box(x, top, z, frame.len, parapetHeight, parapetThickness, shade(0.95), rot);
      builder.box(x, top + parapetHeight, z, frame.len + 0.2, copingHeight, copingWidth, shade(1.12), rot);
    }
    for (const end of [-1, 1]) {
      const [x, z] = at(end * (halfLen + wingReach), side * (halfWidth + wingOffset)),
        y = ground(x, z);
      if (tagGround) builder.tv = y;
      builder.box(x, y - 1.2, z, wingLength, top + parapetHeight - y + 1.2, parapetThickness, shade(0.93), rot + end * side * wingSplay);
      const [px, pz] = at(end * (halfLen + postReach), side * (halfWidth + postOffset));
      builder.box(px, ground(px, pz) - 0.6, pz, postSize, postHeight, postSize, shade(1.02), rot);
    }
    if (addCollider) {
      const [x, z] = at(0, side * (halfWidth + 0.05));
      addCollider(x, z, halfLen, colliderHalfThickness, rot);
    }
  }
  return builder;
}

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
  const D = ARCADE_BRIDGE_DEFAULTS,
    {
      ground = () => 0,
      random = mulberry32(29),
      spans = 5,
      pierWidth = D.pierWidth,
      cutwater = D.cutwater,
      rise = D.rise,
      deckThickness = D.deckThickness,
      deckOverhang = D.deckOverhang,
      crownClearance = D.crownClearance,
      columnStep = D.columnStep,
      footDepth = D.footDepth,
      voussoirSegments = D.voussoirSegments,
      parapetHeight = D.parapetHeight,
      parapetThickness = D.parapetThickness,
      copingHeight = D.copingHeight,
      copingWidth = D.copingWidth,
      colliderHalfThickness = D.colliderHalfThickness,
      stoneColor = D.stoneColor,
      stoneJitter = D.stoneJitter,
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
    builder.box(x, y0, z, step + 0.02, soffit - y0, halfWidth * 2, shade(0.88 + random() * 0.18), rot);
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
        builder.add(boxShape, shade(k % 2 ? 1.1 : 0.97), transform(x, y - 0.36, z, 1, 0.72, 0.32, rot, 0, -an));
      }
    const [x, z] = at(0, side * (halfWidth + 0.05));
    builder.box(x, soffit - 0.22, z, frame.len, 0.22, parapetThickness + 0.16, shade(1.08), rot); // the string course
    builder.box(x, top, z, frame.len, parapetHeight, parapetThickness, shade(0.95), rot);
    builder.box(x, top + parapetHeight, z, frame.len + 0.2, copingHeight, copingWidth, shade(1.12), rot);
    if (addCollider) addCollider(x, z, halfLen, colliderHalfThickness, rot);
  }
  return { builder, arches };
}

/**
 * Convenience dispatcher that builds either a great semicircular-arch stone bridge (`style: 'arch'`) or a country
 * segmental-arch stream bridge (`style: 'segmental'`) into `builder`. Defaults to `'segmental'` when `frame.river` is
 * present and `'arch'` otherwise.
 *
 * @param {GB} [builder] Geometry builder to append stone parts into.
 * @param {object} frame Planned bridge frame from `planBridgeFrame` or `planRoadBridges`.
 * @param {object} [options] Options forwarded to {@link buildArchBridge} or {@link buildSegmentalBridge}, plus optional `style: 'arch' | 'segmental'`.
 * @returns {GB}
 */
export function buildStoneBridge(builder = new GB(), frame, options = {}) {
  const style = options.style ?? (frame.river != null ? 'segmental' : 'arch');
  return style === 'segmental' ? buildSegmentalBridge(builder, frame, options) : buildArchBridge(builder, frame, options);
}
