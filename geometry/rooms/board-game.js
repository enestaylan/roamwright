/**
 * A game played on the ground or a table top: a long wooden board with two rows of hollows, the small pieces lying in them,
 * and the same pieces spilled. Metres, the foot of the board and the ground under the pieces at the origin. Worker-safe.
 *
 * @level whole
 * @module
 */
import { C, TRS, defaultUnitShapes } from '../builder/primitives.js';

const BOARD = Object.freeze({ long: 0.72, wide: 0.24, thick: 0.045 });
const CLEAR = 0.002; // how far a hollow's dark floor lies over the wood, so the two never share a plane

// One piece lying at (x, y, z): a pebble, a flat disc or a pierced button, by its number.
function piece(gb, shapes, colors, random, k, x, y, z) {
  const tone = C(colors[k % colors.length], 0.14, random),
    turn = random() * Math.PI;
  if (k % 3 === 0) gb.add(shapes.sph, tone, TRS(x, y + 0.008, z, 0.022, 0.016, 0.018, turn));
  else if (k % 3 === 1) gb.add(shapes.cyl16, tone, TRS(x, y, z, 0.024, 0.006, 0.024, turn));
  else {
    gb.add(shapes.cyl16, tone, TRS(x, y, z, 0.021, 0.007, 0.021, turn));
    gb.add(shapes.cyl6, C(0x2a211a), TRS(x, y + 0.0065, z, 0.006, 0.001, 0.006));
  }
}

/**
 * Adds a long game board with two rows of hollows, and pieces lying in most of them.
 * @param {object} builder Geometry builder.
 * @param {object} [o]
 * @param {number} [o.hollows=7] Hollows in a row.
 * @param {number} [o.pieces=20] Pieces on the board (0: an empty board).
 * @param {number} [o.wood=0x6f5134] sRGB hex of the wood.
 * @param {number[]} [o.colors] sRGB hexes the pieces take in turn.
 * @param {() => number} [o.random] Uniform `[0, 1)` source: where each piece lies in its hollow.
 * @param {object} [o.shapes] Shared unit shapes.
 */
export function buildGameBoard(
  builder,
  { hollows = 7, pieces = 20, wood = 0x6f5134, colors = PIECE_COLORS, random = seeded(), shapes = defaultUnitShapes() } = {},
) {
  const { long, wide, thick } = BOARD,
    pitch = (long - 0.06) / hollows,
    round = pitch * 0.74,
    at = k => [((k % hollows) - (hollows - 1) / 2) * pitch, (Math.floor(k / hollows) % 2 ? 1 : -1) * wide * 0.24];
  builder.box(0, 0, 0, long, thick, wide, C(wood));
  for (const side of [-1, 1]) builder.box(0, thick, side * (wide / 2 - 0.008), long, 0.012, 0.016, C(wood, 0.1, random));
  for (const side of [-1, 1]) builder.box(side * (long / 2 - 0.008), thick, 0, 0.016, 0.012, wide - 0.032, C(wood, 0.1, random));
  for (let k = 0; k < 2 * hollows; k++) {
    const [x, z] = at(k);
    builder.add(shapes.cyl16, C(0x35251a), TRS(x, thick - 0.004, z, round, 0.004 + CLEAR, round));
  }
  for (let k = 0; k < pieces; k++) {
    const [x, z] = at((k * 5) % (2 * hollows)),
      turn = random() * 2 * Math.PI,
      out = random() * round * 0.3;
    piece(builder, shapes, colors, random, k, x + Math.cos(turn) * out, thick + CLEAR, z + Math.sin(turn) * out);
  }
}

/**
 * Adds a game's pieces spilled over the ground about the origin, thinning outward.
 * @param {object} gb Geometry builder.
 * @param {object} [o]
 * @param {number} [o.pieces=20]
 * @param {number} [o.reach=0.9] Metres the farthest piece has rolled.
 * @param {number[]} [o.colors] sRGB hexes the pieces take in turn.
 * @param {() => number} [o.random] Uniform `[0, 1)` source.
 * @param {object} [o.shapes] Shared unit shapes.
 */
export function buildSpilledPieces(
  gb,
  { pieces = 20, reach = 0.9, colors = PIECE_COLORS, random = seeded(), shapes = defaultUnitShapes() } = {},
) {
  for (let k = 0; k < pieces; k++) {
    const turn = random() * 2 * Math.PI,
      out = reach * (0.12 + 0.88 * random());
    piece(gb, shapes, colors, random, k, Math.cos(turn) * out, 0.001, Math.sin(turn) * out);
  }
}

const PIECE_COLORS = Object.freeze([0xb9ad94, 0x8c7a62, 0xa4583a, 0x4f4a45]);

// The same scatter every time a board is built with nothing passed.
function seeded(seed = 41) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

/**
 * Adds one knucklebone cast as a die: a waisted bone with a knob at each corner, centred.
 * @param {object} gb Geometry builder.
 * @param {object} [o]
 * @param {[number, number, number]} [o.at] Its centre.
 * @param {number} [o.yaw=0]
 * @param {number} [o.bone=0xb3a686] sRGB hex.
 * @param {() => number} [o.random] Uniform `[0, 1)` source for the bone's own tone.
 * @param {object} [o.shapes] Shared unit shapes.
 */
export function buildKnuckleDie(gb, { at: [x, y, z] = [0, 0, 0], yaw = 0, bone = 0xb3a686, random, shapes = defaultUnitShapes() } = {}) {
  const c = Math.cos(yaw),
    n = Math.sin(yaw);
  gb.add(shapes.sph, C(bone, 0.06, random), TRS(x, y, z, 0.044, 0.026, 0.028, 0, yaw, 0));
  for (const s of [-1, 1])
    for (const r of [-1, 1])
      gb.add(
        shapes.sph,
        C(bone, 0.08, random),
        TRS(x + s * 0.019 * c + r * 0.008 * n, y + r * 0.003, z - s * 0.019 * n + r * 0.008 * c, 0.023, 0.028, 0.021, 0, yaw, 0),
      );
}
