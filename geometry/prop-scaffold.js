import { C, TRS, box, defaultUnitShapes, stick } from './primitives.js';
import { buildTimberDeck } from './timber-deck.js';
import { mulberry32 } from '../math/random.js';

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
