/**
 * Procedural playing, tarot and heraldic card-face geometry.
 * Builds ornate bordered card faces, corner pips, title cartouches, and a central sigil purely from layered coloured triangles
 * with zero external textures or Three.js dependencies. The sigil is drawn by a caller's function through the card's own
 * drawing helpers (see {@link CardSigil}); a few plain heraldic sigils come as presets in {@link CARD_SIGILS}.
 *
 * ```js
 * buildCardEmblem(into, { sigil: CARD_SIGILS.tower, width: 0.07, length: 0.12, thickness: 0.001 }); // into a geometry builder
 * ```
 *
 * @level whole
 * @need a playing card or a tarot card with a sigil on it
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { lerp, TAU } from '../../math/numbers/scalar.js';

/**
 * The card-space drawing helpers a sigil draws with. Card space runs `u` from -1 (left) to 1 (right) across the card's width
 * and `v` from -1 (top) to 1 (bottom) down its length; `lift` is the height above the card's face, in metres. Colours are
 * linear RGB triples. `side` is 1 for the face and -1 for the back.
 * @typedef {object} CardDraw
 * @property {(u0: number, v0: number, u1: number, v1: number, u2: number, v2: number, lift: number, c0: ArrayLike<number>, c1?: ArrayLike<number>, c2?: ArrayLike<number>, side?: number) => void} tri
 *   One triangle, its corners coloured `c0`, `c1`, `c2`.
 * @property {(u0: number, v0: number, u1: number, v1: number, lift: number, topColor: ArrayLike<number>, bottomColor?: ArrayLike<number>, side?: number) => void} quad
 *   An upright rectangle between two corners, shaded from its top colour to its bottom colour.
 * @property {(cu: number, cv: number, ru: number, rv: number, lift: number, color: ArrayLike<number>, side?: number) => void} diamond
 *   A lozenge about a centre with half-widths `ru` and `rv`.
 * @property {(cu: number, cv: number, ru: number, rv: number, segments: number, lift: number, color: ArrayLike<number>, side?: number) => void} disc
 *   An ellipse of `segments` sides about a centre with radii `ru` and `rv`.
 * @property {(cu: number, cv: number, ru: number, rv: number, angle: number, lift: number, color: ArrayLike<number>, side?: number) => void} rotatedRect
 *   A bar of half-sizes `ru` and `rv` turned by `angle` radians, kept square-cornered on a card of any aspect.
 * @property {{ step: number, back: number, main: number, high: number }} lift
 *   The lifts a sigil stacks its layers at: `back` behind it, `main` for its body, `high` for its highlights, and `step` between
 *   two layers (add fractions of it to place a layer between those).
 */

/**
 * The card's palette as a sigil sees it (linear RGB triples).
 * @typedef {object} CardPalette
 * @property {ArrayLike<number>} fieldTop - The painted field at the top of the card.
 * @property {ArrayLike<number>} fieldBottom - The painted field at the bottom.
 * @property {ArrayLike<number>} frame - The gilt of the border.
 * @property {ArrayLike<number>} sigil - The sigil's main colour.
 * @property {ArrayLike<number>} accent - Its accent (gems, a medallion).
 * @property {ArrayLike<number>} highlight - Its highlights.
 */

/**
 * Draws a card's central sigil with the card's helpers and palette about the card-space height `centreV` of the sigil's centre
 * (a little above the middle, clear of the title cartouche).
 * @callback CardSigil
 * @param {CardDraw} draw - The card-space drawing helpers.
 * @param {CardPalette} palette - The card's palette.
 * @param {number} centreV - Card-space `v` of the sigil's centre.
 * @returns {void}
 */

/** A dagger point down: blade, crossguard, grip and a gem at the pommel. @type {CardSigil} */
function daggerSigil(draw, palette, cySigil) {
  const { tri, quad, diamond } = draw;
  const { main: mainLift, high: hiLift } = draw.lift;
  const { frame: frameColor, sigil: sigilColor, accent: accentColor, highlight: highlightColor } = palette;
  tri(0, cySigil + 0.52, -0.09, cySigil - 0.18, 0.09, cySigil - 0.18, mainLift, sigilColor, highlightColor, sigilColor, 1);
  tri(0, cySigil + 0.46, 0, cySigil - 0.16, 0.06, cySigil - 0.16, hiLift, highlightColor, highlightColor, dim(sigilColor, 0.7), 1);
  quad(-0.34, cySigil - 0.24, 0.34, cySigil - 0.15, mainLift, frameColor, dim(frameColor, 0.8), 1);
  quad(-0.06, cySigil - 0.44, 0.06, cySigil - 0.22, mainLift, accentColor, dim(accentColor, 0.7), 1);
  diamond(0, cySigil - 0.47, 0.11, 0.075, hiLift, highlightColor, 1);
}

/** Two swords crossed over a round medallion. @type {CardSigil} */
function crossedSwordsSigil(draw, palette, cySigil) {
  const { diamond, disc, rotatedRect } = draw;
  const { step: layerStep, back: backLift, main: mainLift, high: hiLift } = draw.lift;
  const { frame: frameColor, sigil: sigilColor, accent: accentColor, highlight: highlightColor } = palette;
  disc(0, cySigil, 0.36, 0.26, 8, backLift + layerStep * 0.3, dim(accentColor, 0.75), 1);
  for (const s of [-1, 1]) {
    rotatedRect(0, cySigil, 0.055, 0.48, s * 0.56, mainLift, sigilColor, 1);
    rotatedRect(s * 0.24, cySigil + 0.24, 0.17, 0.04, s * 0.56, hiLift, frameColor, 1);
    diamond(s * 0.36, cySigil + 0.34, 0.065, 0.048, hiLift, highlightColor, 1);
  }
  diamond(0, cySigil, 0.12, 0.09, hiLift, accentColor, 1);
}

/** A crenellated keep with an arched doorway and a lit window. @type {CardSigil} */
function towerSigil(draw, palette, cySigil) {
  const { tri, quad } = draw;
  const { main: mainLift, high: hiLift } = draw.lift;
  const { fieldBottom, sigil: sigilColor, accent: accentColor, highlight: highlightColor } = palette;
  quad(-0.32, cySigil - 0.34, 0.32, cySigil + 0.42, mainLift, sigilColor, dim(sigilColor, 0.65), 1);
  for (let m = -2; m <= 2; m += 2) {
    quad(m * 0.12 - 0.075, cySigil - 0.46, m * 0.12 + 0.075, cySigil - 0.33, mainLift, highlightColor, sigilColor, 1);
  }
  quad(-0.14, cySigil + 0.06, 0.14, cySigil + 0.42, hiLift, dim(fieldBottom, 0.55), dim(fieldBottom, 0.45), 1);
  tri(
    -0.14,
    cySigil + 0.06,
    0.14,
    cySigil + 0.06,
    0,
    cySigil - 0.08,
    hiLift,
    dim(fieldBottom, 0.55),
    dim(fieldBottom, 0.55),
    accentColor,
    1,
  );
  quad(-0.045, cySigil - 0.26, 0.045, cySigil - 0.11, hiLift, highlightColor, accentColor, 1);
}

/** A three-pointed crown on a jewelled band, an orb above it. @type {CardSigil} */
function crownSigil(draw, palette, cySigil) {
  const { tri, quad, diamond } = draw;
  const { main: mainLift, high: hiLift } = draw.lift;
  const { frame: frameColor, accent: accentColor, highlight: highlightColor } = palette;
  quad(-0.42, cySigil + 0.06, 0.42, cySigil + 0.22, mainLift, frameColor, dim(frameColor, 0.72), 1);
  tri(-0.42, cySigil + 0.06, -0.18, cySigil + 0.06, -0.38, cySigil - 0.28, mainLift, frameColor, frameColor, highlightColor, 1);
  tri(-0.18, cySigil + 0.06, 0.18, cySigil + 0.06, 0, cySigil - 0.38, mainLift, frameColor, frameColor, highlightColor, 1);
  tri(0.18, cySigil + 0.06, 0.42, cySigil + 0.06, 0.38, cySigil - 0.28, mainLift, frameColor, frameColor, highlightColor, 1);
  for (const u of [-0.28, 0, 0.28]) {
    diamond(u, cySigil + 0.14, 0.06, 0.045, hiLift, accentColor, 1);
  }
  diamond(0, cySigil - 0.42, 0.08, 0.06, hiLift, highlightColor, 1);
}

/** A six-spoked wheel with a hub. @type {CardSigil} */
function wheelSigil(draw, palette, cySigil) {
  const { disc, rotatedRect } = draw;
  const { step: layerStep, main: mainLift, high: hiLift } = draw.lift;
  const { fieldTop, frame: frameColor, accent: accentColor, highlight: highlightColor } = palette;
  disc(0, cySigil, 0.46, 0.33, 12, mainLift, frameColor, 1);
  disc(0, cySigil, 0.34, 0.24, 12, mainLift + layerStep * 0.4, fieldTop, 1);
  for (let i = 0; i < 6; i++) {
    rotatedRect(0, cySigil, 0.032, 0.36, (i * Math.PI) / 6, hiLift, highlightColor, 1);
  }
  disc(0, cySigil, 0.12, 0.085, 8, hiLift + layerStep * 0.4, accentColor, 1);
}

/** A crescent moon cradling a star, with two small stars beside it. @type {CardSigil} */
function crescentSigil(draw, palette, cySigil) {
  const { diamond, disc } = draw;
  const { step: layerStep, main: mainLift, high: hiLift } = draw.lift;
  const { fieldTop, sigil: sigilColor, highlight: highlightColor } = palette;
  disc(0, cySigil, 0.42, 0.31, 12, mainLift, sigilColor, 1);
  disc(0.14, cySigil - 0.03, 0.34, 0.26, 12, mainLift + layerStep * 0.4, fieldTop, 1);
  diamond(0.16, cySigil - 0.02, 0.14, 0.11, hiLift, highlightColor, 1);
  diamond(-0.34, cySigil - 0.34, 0.06, 0.045, hiLift, highlightColor, 1);
  diamond(0.32, cySigil + 0.3, 0.06, 0.045, hiLift, highlightColor, 1);
}

/** Three tongues of flame about a bright core. @type {CardSigil} */
function flameSigil(draw, palette, cySigil) {
  const { tri, diamond } = draw;
  const { step: layerStep, main: mainLift, high: hiLift } = draw.lift;
  const { frame: frameColor, accent: accentColor, highlight: highlightColor } = palette;
  tri(-0.36, cySigil + 0.36, 0.36, cySigil + 0.36, 0, cySigil - 0.48, mainLift, accentColor, accentColor, highlightColor, 1);
  tri(-0.44, cySigil + 0.24, -0.04, cySigil + 0.36, -0.26, cySigil - 0.22, mainLift, accentColor, accentColor, frameColor, 1);
  tri(0.04, cySigil + 0.36, 0.44, cySigil + 0.24, 0.26, cySigil - 0.22, mainLift, accentColor, accentColor, frameColor, 1);
  tri(-0.19, cySigil + 0.32, 0.19, cySigil + 0.32, 0, cySigil - 0.24, hiLift, frameColor, frameColor, highlightColor, 1);
  diamond(0, cySigil + 0.14, 0.11, 0.11, hiLift + layerStep * 0.4, highlightColor, 1);
}

/** Three chain links one above another, the middle one in the accent colour. @type {CardSigil} */
function chainsSigil(draw, palette, cySigil) {
  const { quad } = draw;
  const { step: layerStep, main: mainLift, high: hiLift } = draw.lift;
  const { fieldTop, fieldBottom, frame: frameColor, sigil: sigilColor, accent: accentColor, highlight: highlightColor } = palette;
  for (const dv of [-0.26, 0, 0.26]) {
    const outer = dv === 0 ? accentColor : sigilColor;
    quad(-0.22, cySigil + dv - 0.15, 0.22, cySigil + dv + 0.15, mainLift, outer, dim(outer, 0.78), 1);
    quad(-0.11, cySigil + dv - 0.08, 0.11, cySigil + dv + 0.08, mainLift + layerStep * 0.4, fieldTop, fieldBottom, 1);
  }
  quad(-0.045, cySigil - 0.18, 0.045, cySigil + 0.18, hiLift, highlightColor, frameColor, 1);
}

/** A pair of scales: an upright beam, a cross bar and two pans. @type {CardSigil} */
function scalesSigil(draw, palette, cySigil) {
  const { tri, quad, diamond, disc } = draw;
  const { main: mainLift, high: hiLift } = draw.lift;
  const { frame: frameColor, sigil: sigilColor, accent: accentColor, highlight: highlightColor } = palette;
  quad(-0.04, cySigil - 0.36, 0.04, cySigil + 0.38, mainLift, frameColor, dim(frameColor, 0.75), 1);
  quad(-0.46, cySigil - 0.24, 0.46, cySigil - 0.18, mainLift, highlightColor, frameColor, 1);
  quad(-0.26, cySigil + 0.34, 0.26, cySigil + 0.41, mainLift, frameColor, dim(frameColor, 0.8), 1);
  for (const side of [-1, 1]) {
    tri(
      side * 0.4,
      cySigil - 0.18,
      side * 0.52,
      cySigil + 0.08,
      side * 0.28,
      cySigil + 0.08,
      mainLift,
      dim(sigilColor, 0.85),
      sigilColor,
      sigilColor,
      1,
    );
    disc(side * 0.4, cySigil + 0.12, 0.15, 0.06, 8, hiLift, side < 0 ? accentColor : highlightColor, 1);
  }
  diamond(0, cySigil - 0.36, 0.09, 0.07, hiLift, highlightColor, 1);
}

/**
 * Plain heraldic sigils to draw on a card: pass one as `buildCardEmblem`'s `sigil`, or draw a world's own with the same
 * helpers. A card with no sigil given shows one of these chosen by its seed.
 * @type {Readonly<Record<string, CardSigil>>}
 */
export const CARD_SIGILS = Object.freeze({
  dagger: daggerSigil,
  crossedSwords: crossedSwordsSigil,
  tower: towerSigil,
  crown: crownSigil,
  wheel: wheelSigil,
  crescent: crescentSigil,
  flame: flameSigil,
  chains: chainsSigil,
  scales: scalesSigil,
});

const SIGIL_PRESETS = Object.values(CARD_SIGILS);

function motifHash(value, seed) {
  const raw = Math.sin(value * 91.7 + seed * 213.3) * 43758.5453123;
  return raw - Math.floor(raw);
}

/**
 * Append a detailed procedural tarot or heraldic card with an ornate double border, corner pips, title cartouche,
 * central sigil, card edges, and optional patterned back. The sigil is `options.sigil` (a {@link CardSigil}); with none, one of
 * {@link CARD_SIGILS} chosen by `seed`.
 *
 * In `'flat'` orientation, the card rests on the XZ plane with its painted face pointing toward `+Y` (width along X,
 * length along Z, bottom at `y = center[1]`).
 * In `'upright'` orientation, the card stands centered at `center` in the XY plane with its painted face pointing
 * toward `+Z` (width along X, length along Y).
 *
 * @param {Pick<import('../builder/builder.js').GB, 'raw'>} builder - Destination geometry builder.
 * @param {{
 *   sigil?: CardSigil,
 *   seed?: number,
 *   width?: number,
 *   length?: number,
 *   thickness?: number,
 *   orientation?: 'flat' | 'upright',
 *   center?: ArrayLike<number>,
 *   includeBack?: boolean,
 *   stockColor?: ArrayLike<number>,
 *   fieldTop?: ArrayLike<number>,
 *   fieldBottom?: ArrayLike<number>,
 *   frameColor?: ArrayLike<number>,
 *   sigilColor?: ArrayLike<number>,
 *   accentColor?: ArrayLike<number>,
 *   highlightColor?: ArrayLike<number>,
 *   backColor?: ArrayLike<number>,
 *   backFrameColor?: ArrayLike<number>,
 * }} [options] - Card dimensions (metres), orientation, the sigil's drawer, the seed of the cartouche's glyphs, and the
 *   linear RGB palette.
 */
export function buildCardEmblem(builder, options = {}) {
  const width = Math.max(0.02, options.width ?? 0.14);
  const length = Math.max(0.03, options.length ?? 0.22);
  const thickness = Math.max(0.001, options.thickness ?? 0.005);
  const orientation = options.orientation ?? 'flat';
  const center = options.center ?? [0, 0, 0];
  const seed = options.seed ?? 11;
  const sigil = options.sigil ?? SIGIL_PRESETS[Math.abs(Math.round(seed)) % SIGIL_PRESETS.length];
  const includeBack = options.includeBack !== false;

  const stockColor = options.stockColor ?? [0.78, 0.72, 0.56];
  const edgeColor = dim(stockColor, 0.84);
  const fieldTop = options.fieldTop ?? [0.09, 0.1, 0.16];
  const fieldBottom = options.fieldBottom ?? dim(fieldTop, 0.55);
  const frameColor = options.frameColor ?? [0.68, 0.52, 0.2];
  const sigilColor = options.sigilColor ?? [0.76, 0.72, 0.64];
  const accentColor = options.accentColor ?? [0.58, 0.14, 0.14];
  const highlightColor = options.highlightColor ?? [0.92, 0.84, 0.56];
  const backColor = options.backColor ?? [0.22, 0.06, 0.05];
  const backFrameColor = options.backFrameColor ?? dim(frameColor, 0.9);

  const halfW = width * 0.5;
  const halfL = length * 0.5;
  // Layer lift scales with card thickness so stacked faces never z-fight at close or medium range.
  const layerStep = Math.max(0.00035, thickness * 0.09);
  const cx = center[0];
  const cy = center[1];
  const cz = center[2];

  // Map normalized card-local coordinates (u in [-1, 1] across width, v in [-1, 1] down length, lift along normal)
  // into builder space for either flat (XZ, +Y normal) or upright (XY, +Z normal) cards.
  const emitVertex = (u, v, lift, nx, ny, nz, color) => {
    const xLocal = u * halfW;
    const lLocal = v * halfL;
    if (orientation === 'upright') {
      // Face looks toward +Z; v = -1 is top (+halfL), v = +1 is bottom (-halfL).
      builder.raw(cx + xLocal, cy - lLocal, cz + lift, nx, -ny, nz, color[0], color[1], color[2]);
    } else {
      // Face looks toward +Y; v = -1 is top (-halfL), v = +1 is bottom (+halfL).
      builder.raw(cx + xLocal, cy + thickness + lift, cz + lLocal, nx, nz, ny, color[0], color[1], color[2]);
    }
  };

  // Emit a single triangle on the front (side = 1) or back (side = -1) plane with outward normal.
  const tri = (u0, v0, u1, v1, u2, v2, lift, firstColour, secondColour = firstColour, thirdColour = firstColour, side = 1) => {
    const zLift = side > 0 ? lift : -(thickness + lift);
    const nz = side > 0 ? 1 : -1;
    // Compute 2D signed area in (u, v) to ensure consistent counter-clockwise outward winding.
    const area = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0);
    // In flat mode (X, Z) with +Y normal, clockwise in (u, v) gives +Y; in upright mode (X, -Y) with +Z normal, clockwise in (u, v) gives +Z.
    const wantNegativeArea = side > 0;
    const swap = wantNegativeArea ? area > 0 : area < 0;
    if (swap) {
      emitVertex(u0, v0, zLift, 0, 0, nz, firstColour);
      emitVertex(u2, v2, zLift, 0, 0, nz, thirdColour);
      emitVertex(u1, v1, zLift, 0, 0, nz, secondColour);
    } else {
      emitVertex(u0, v0, zLift, 0, 0, nz, firstColour);
      emitVertex(u1, v1, zLift, 0, 0, nz, secondColour);
      emitVertex(u2, v2, zLift, 0, 0, nz, thirdColour);
    }
  };

  const quad = (u0, v0, u1, v1, lift, topCol, botCol = topCol, side = 1) => {
    tri(u0, v0, u1, v0, u1, v1, lift, topCol, topCol, botCol, side);
    tri(u0, v0, u1, v1, u0, v1, lift, topCol, botCol, botCol, side);
  };

  const rotatedRect = (cu, cv, ru, rv, angle, lift, color, side = 1) => {
    // Compensate for card aspect ratio so rotated blades and bars maintain uniform physical width.
    const aspect = length / width;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const corner = (su, sv) => {
      const px = su * ru;
      const py = sv * rv * aspect;
      return [cu + px * cosA - py * sinA, cv + (px * sinA + py * cosA) / aspect];
    };
    const [p0, p1, p2, p3] = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
    tri(p0[0], p0[1], p1[0], p1[1], p2[0], p2[1], lift, color, color, color, side);
    tri(p0[0], p0[1], p2[0], p2[1], p3[0], p3[1], lift, color, color, color, side);
  };

  const diamond = (cu, cv, ru, rv, lift, color, side = 1) => {
    tri(cu, cv - rv, cu + ru, cv, cu, cv + rv, lift, color, color, color, side);
    tri(cu, cv - rv, cu, cv + rv, cu - ru, cv, lift, color, color, color, side);
  };

  const disc = (centreU, centreV, radiusU, radiusV, segments, lift, color, side = 1) => {
    for (let i = 0; i < segments; i++) {
      const a0 = (i / segments) * TAU;
      const a1 = ((i + 1) / segments) * TAU;
      tri(
        centreU,
        centreV,
        centreU + Math.cos(a0) * radiusU,
        centreV + Math.sin(a0) * radiusV,
        centreU + Math.cos(a1) * radiusU,
        centreV + Math.sin(a1) * radiusV,
        lift,
        color,
        color,
        color,
        side,
      );
    }
  };

  // 1. Card stock slab (front stock margin, optional back stock, and 4 side edges).
  const stockBottom = dim(stockColor, 0.92);
  quad(-1, -1, 1, 1, 0, stockColor, stockBottom, 1);
  if (includeBack) quad(-1, -1, 1, 1, 0, stockColor, stockBottom, -1);

  const emitEdge = (u0, v0, u1, v1, nx, ny) => {
    // Side rim connecting front (lift = 0) and back (lift = -thickness), wound outward in both orientations.
    emitVertex(u0, v0, 0, nx, ny, 0, edgeColor);
    emitVertex(u1, v1, -thickness, nx, ny, 0, edgeColor);
    emitVertex(u1, v1, 0, nx, ny, 0, edgeColor);

    emitVertex(u0, v0, 0, nx, ny, 0, edgeColor);
    emitVertex(u0, v0, -thickness, nx, ny, 0, edgeColor);
    emitVertex(u1, v1, -thickness, nx, ny, 0, edgeColor);
  };
  emitEdge(-1, 1, 1, 1, 0, 1);
  emitEdge(1, 1, 1, -1, 1, 0);
  emitEdge(1, -1, -1, -1, 0, -1);
  emitEdge(-1, -1, -1, 1, -1, 0);

  // 2. Inner painted field with vertical atmospheric gradient.
  const fieldLift = layerStep;
  quad(-0.88, -0.9, 0.88, 0.9, fieldLift, fieldTop, fieldBottom, 1);

  // 3. Ornate double metallic border frame and four corner pips.
  const frameLift = layerStep * 2;
  const drawBorder = (uOut, vOut, thickU, thickV, lift, col, side = 1) => {
    quad(-uOut, -vOut, uOut, -vOut + thickV, lift, col, col, side);
    quad(-uOut, vOut - thickV, uOut, vOut, lift, col, col, side);
    quad(-uOut, -vOut, -uOut + thickU, vOut, lift, col, col, side);
    quad(uOut - thickU, -vOut, uOut, vOut, lift, col, col, side);
  };
  drawBorder(0.86, 0.88, 0.055, 0.038, frameLift, frameColor, 1);
  drawBorder(0.76, 0.8, 0.022, 0.016, frameLift, dim(frameColor, 0.82), 1);

  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      diamond(su * 0.74, sv * 0.78, 0.09, 0.062, frameLift + layerStep * 0.4, accentColor, 1);
      diamond(su * 0.74, sv * 0.78, 0.042, 0.03, frameLift + layerStep * 0.8, highlightColor, 1);
    }
  }

  // 4. Bottom title cartouche bar with stylized glyph ticks.
  const cartoucheLift = frameLift + layerStep * 0.5;
  quad(-0.56, 0.62, 0.56, 0.74, cartoucheLift, dim(frameColor, 0.55), dim(frameColor, 0.42), 1);
  quad(-0.52, 0.64, 0.52, 0.72, cartoucheLift + layerStep * 0.4, dim(fieldBottom, 0.8), dim(fieldBottom, 0.65), 1);
  for (let i = 0; i < 5; i++) {
    const gu = lerp(-0.36, 0.36, i / 4);
    const halfGlyph = 0.035 + 0.02 * motifHash(i + 3, seed);
    quad(gu - halfGlyph, 0.668, gu + halfGlyph, 0.692, cartoucheLift + layerStep * 0.8, highlightColor, highlightColor, 1);
  }

  // 5. Central sigil (centred slightly above the cartouche, around v = -0.07).
  const backLift = layerStep * 3;
  const mainLift = layerStep * 4;
  const hiLift = layerStep * 5;
  const cySigil = -0.07;

  // Subtle heraldic halo/medallion behind the central emblem.
  diamond(0, cySigil, 0.56, 0.48, backLift, dim(fieldTop, 1.38), 1);

  sigil(
    { tri, quad, diamond, disc, rotatedRect, lift: { step: layerStep, back: backLift, main: mainLift, high: hiLift } },
    { fieldTop, fieldBottom, frame: frameColor, sigil: sigilColor, accent: accentColor, highlight: highlightColor },
    cySigil,
  );

  // 6. Optional ornate card back: deep colour field, gilt double border, and central lozenge medallion.
  if (includeBack) {
    quad(-0.88, -0.9, 0.88, 0.9, fieldLift, backColor, dim(backColor, 0.65), -1);
    drawBorder(0.84, 0.86, 0.05, 0.036, frameLift, backFrameColor, -1);
    diamond(0, 0, 0.56, 0.58, frameLift + layerStep * 0.4, dim(backFrameColor, 0.72), -1);
    diamond(0, 0, 0.4, 0.42, frameLift + layerStep * 0.8, backColor, -1);
    diamond(0, 0, 0.22, 0.15, backLift, backFrameColor, -1);
    diamond(0, 0, 0.06, 0.12, mainLift, dim(backColor, 0.35), -1);
  }
}
