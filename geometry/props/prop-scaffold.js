/**
 * Scaffolds of timber and poles, to stand on or to build at.
 *
 * ```js
 * buildPoleScaffold(into);
 * ```
 *
 * @level part
 * @need scaffolding round a building that is being built
 * @module
 */

import { C, TRS, box, defaultUnitShapes, stick } from '../builder/primitives.js';
import { buildTimberDeck } from './timber-deck.js';
import { mulberry32 } from '../../math/numbers/random.js';

const RUNG_RISE = 0.27,
  RAIL_HALF = 0.29,
  RAIL_RADIUS = 0.045,
  HANDHOLD_HEIGHT = 0.54,
  SHOE_DEPTH = 0.15;

/**
 * Adds a braced timber working platform with a ladder facing +Z. The deck is centred above the origin
 * and flush at `height` metres. The two ladder shoes sit on the ground and provide a pivot for a staged fall.
 * @param {object} builder Geometry builder for all the timbers and lashings.
 * @param {object} [options]
 * @param {number} [options.width=1.7] Deck width across X, in metres.
 * @param {number} [options.depth=1.5] Deck depth along Z, in metres.
 * @param {number} [options.height=1.6] Deck surface above the ground, in metres.
 * @param {number} [options.ladderRun=0.7] Horizontal distance from the deck's front edge to the ladder toe, in metres.
 * @param {() => number} [options.random] Seeded variation in the timber.
 * @param {object} [options.shapes] Shared scenery shapes with `cyl6` and `prism`.
 * @returns {{toe: number, restAngle: number}} Pivot Z and the angle about +X at which the deck lip reaches level ground.
 */
export function buildTimberScaffold(
  builder,
  { width = 1.7, depth = 1.5, height = 1.6, ladderRun = 0.7, random = mulberry32(12), shapes = defaultUnitShapes() } = {},
) {
  buildTimberDeck(builder, { width, length: depth, top: height, bottom: 0 }, random, shapes);

  // The deck has braces along its side beams. A diagonal on either end keeps the trestles square.
  const wood = () => C(0x6c5236, 0.15, random),
    rope = C(0x8b7658),
    half = width * 0.41;
  for (const end of [-1, 1]) {
    const z = end * depth * 0.38;
    stick(builder, [-end * half, 0.24, z], [end * half, height - 0.25, z], 0.045, wood(), box);
  }

  const lip = depth / 2,
    toe = lip + ladderRun,
    shoeCentre = toe - SHOE_DEPTH / 2,
    railAtDeck = lip - 0.05,
    railHeadY = height + HANDHOLD_HEIGHT,
    railFootY = 0.04,
    railZ = y => shoeCentre + ((railAtDeck - shoeCentre) * (y - railFootY)) / (height - railFootY),
    rungCount = Math.max(1, Math.ceil(height / RUNG_RISE) - 1);
  for (const side of [-1, 1]) {
    const x = side * RAIL_HALF;
    builder.add(shapes.prism, wood(), TRS(x, 0, shoeCentre, SHOE_DEPTH, 0.055, 0.12, Math.PI / 2));
    stick(builder, [x, railFootY, shoeCentre], [x, railHeadY, railZ(railHeadY)], RAIL_RADIUS, wood(), box);
  }
  for (let rung = 1; rung <= rungCount; rung++) {
    const y = (rung * height) / (rungCount + 1),
      z = railZ(y);
    stick(builder, [-RAIL_HALF - 0.055, y, z], [RAIL_HALF + 0.055, y, z], 0.033, wood(), box);
  }
  // Several narrow rope turns make each ladder-to-deck joint read clearly at a distance.
  for (const side of [-1, 1]) {
    for (let turn = 0; turn < 3; turn++) {
      const y = height - 0.13 + turn * 0.018;
      builder.add(shapes.cyl6, rope, TRS(side * RAIL_HALF, y, railZ(y), 0.068, 0.014, 0.068));
    }
  }
  return { toe, restAngle: Math.atan2(height, -ladderRun) };
}

/**
 * Adds a pole-and-plank mason's scaffold: pairs of upright timber poles seated on the ground
 * (or a given base height) carrying one or more planked working decks.
 *
 * When `along` and `across` are omitted, poles are spaced evenly into `bays` along `axis`
 * across `length` and `depth` around `(x, z)`. Passing explicit `along`, `across`, `decks`
 * and `deckCenter` places every pole and deck at those exact coordinates.
 *
 * @param {object} builder Geometry builder for the poles and planks.
 * @param {object} [options]
 * @param {'x'|'z'} [options.axis='x'] Axis the scaffold runs along.
 * @param {number} [options.x=0] The centre's X in builder space, metres (used when `along`/`across` or `deckCenter` are omitted).
 * @param {number} [options.z=0] The centre's Z in builder space, metres.
 * @param {number} [options.length=8] Span along `axis`, metres.
 * @param {number} [options.depth=2] Span across `axis`, metres.
 * @param {number} [options.bays=1] Number of bays between pole pairs when `along` is omitted (`bays + 1` pairs).
 * @param {number} [options.poleInset=0.6] Inset of the outer pole pairs from the deck ends when `along` is omitted, metres.
 * @param {number} [options.baseY=0] Base height for poles when `baseAt` is omitted, metres.
 * @param {(x: number, z: number) => number} [options.baseAt] Ground/base height sampler `(x, z) => y` for each pole foot.
 * @param {number} [options.poleHeight=6] Minimum upright pole height, metres.
 * @param {number} [options.poleSpread=1] Random extra pole height above `poleHeight`, metres.
 * @param {number} [options.poleDiameter=0.12] Pole cylinder diameter, metres.
 * @param {number} [options.levels=2] Number of planked decks when `decks` is omitted.
 * @param {number} [options.deckSpacing=2.4] Vertical spacing between decks when `decks` is omitted, metres.
 * @param {number} [options.deckThickness=0.12] Plank deck thickness, metres.
 * @param {number} [options.poleColor=0x5a4632] Pole wood sRGB hex.
 * @param {number} [options.plankColor=0x6a5440] Plank wood sRGB hex.
 * @param {number} [options.colorSpread=0.1] Per-piece colour variation passed to `C`.
 * @param {number[]} [options.along] Explicit pole coordinates along `axis`, metres.
 * @param {number[]} [options.across] Explicit pole coordinates across `axis`, metres.
 * @param {number[]} [options.decks] Explicit deck Y heights, metres.
 * @param {[number, number]} [options.deckCenter] Explicit deck centre `[cx, cz]`, metres.
 * @param {number} [options.deckWidth] Explicit deck width along X, metres.
 * @param {number} [options.deckDepth] Explicit deck depth along Z, metres.
 * @param {() => number} [options.random] Seeded variation in timber shade and pole height.
 * @param {object} [options.shapes] Shared unit shapes with `cyl6` and `box`.
 */
export function buildPoleScaffold(builder, options = {}) {
  const {
    axis = 'x',
    x = 0,
    z = 0,
    length = 8,
    depth = 2,
    bays = 1,
    poleInset = 0.6,
    baseY = 0,
    baseAt = null,
    poleHeight = 6,
    poleSpread = 1,
    poleDiameter = 0.12,
    levels = 2,
    deckSpacing = 2.4,
    deckThickness = 0.12,
    poleColor = 0x5a4632,
    plankColor = 0x6a5440,
    colorSpread = 0.1,
    along: alongOpt,
    across: acrossOpt,
    decks: decksOpt,
    deckCenter,
    deckWidth,
    deckDepth,
    random = mulberry32(14),
    shapes = defaultUnitShapes(),
  } = options;
  const alongZ = axis === 'z';
  const mainCenter = alongZ ? z : x;
  const crossCenter = alongZ ? x : z;
  const halfSpan = Math.max(0.2, length / 2 - poleInset);
  const bayCount = Math.max(1, bays);
  const along = alongOpt ?? Array.from({ length: bayCount + 1 }, (_, i) => mainCenter - halfSpan + (2 * halfSpan * i) / bayCount);
  const across = acrossOpt ?? [crossCenter - depth / 2 + poleDiameter, crossCenter + depth / 2 - poleDiameter];
  for (const a of along) {
    for (const c of across) {
      const px = alongZ ? c : a;
      const pz = alongZ ? a : c;
      const py = baseAt ? baseAt(px, pz) : baseY;
      builder.add(
        shapes.cyl6,
        C(poleColor, colorSpread, random),
        TRS(px, py, pz, poleDiameter, poleHeight + random() * poleSpread, poleDiameter),
      );
    }
  }
  const cx = deckCenter ? deckCenter[0] : x;
  const cz = deckCenter ? deckCenter[1] : z;
  const dw = deckWidth ?? (alongZ ? depth : length);
  const dd = deckDepth ?? (alongZ ? length : depth);
  const decks = decksOpt ?? Array.from({ length: levels }, (_, i) => (baseAt ? baseAt(cx, cz) : baseY) + (i + 1) * deckSpacing);
  for (const dy of decks) {
    builder.add(shapes.box, C(plankColor, colorSpread, random), TRS(cx, dy, cz, dw, deckThickness, dd));
  }
}
