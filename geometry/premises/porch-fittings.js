/**
 * What a porch over a door carries: a board along one of its brims with raised letters, and round lamps flush under it. `layPorch` fits both where it is told a `fascia` or `lamps`; each serves alone
 * on any wall or under any ceiling. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { layFascia, layFlushLamps } from 'roamwright/geometry/premises/porch-fittings.js';
 *
 * const faces = new CityFaces();
 * layFascia(faces, { from: [0, 4], to: [6, 4], low: 2.6, high: 3.4, surface: 'slabPanels', slab: [0.6, 0.9], lines: ['CONCERT HALL'], letter: 0.22 });
 * layFlushLamps(faces, { places: [[1.5, 3], [4.5, 3]], y: 2.6 });
 * ```
 *
 * @level part
 * @need a lettered board over a door, round lamps in the underside of a porch or the ceiling of a hall
 * @module
 */
import { OPEN_SKY, SURFACE, wallFrame } from '../builder/city-surface.js';
import { stuffSeed } from '../builder/stuff-seeds.js';
import { C } from '../builder/primitives.js';
import { layWriting, textWidth } from '../towns/sign-letters.js';
import { buildBlock } from './level-faces.js';

const LEADING = 1.55, // from the foot of one line to that of the next, of a letter's height
  RAISED = 0.012, // metres the letters stand before the board
  FULL = 0.94, // of the board's length that writing takes at the most
  SIDES = 20; // of a round lamp

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame is changed.
 * @param {object} board
 * @param {number[]} board.from Its left end as one reads it, `[x, z]`, metres. @param {number[]} board.to Its right end.
 * @param {number} board.low The height of its lower edge. @param {number} board.high Of its upper one.
 * @param {number} [board.out=0.04] How far it stands out.
 * @param {string[]} [board.lines=[]] What it says, a line over the next. @param {number} [board.letter] The height of a letter, metres: what fits unless told, and never more than fits.
 * @param {number} [board.middle=0.5] Where the middle of the writing is, of its length. @param {number} [board.pen=0.15] The breadth of the pen, of a letter's height.
 * @param {number} [board.ink=0x2b2a29] sRGB, of the letters.
 * @param {string} [board.surface='metal'] A name of `SURFACE`. @param {number} [board.colour=0x9aa3ab] sRGB. @param {number} [board.wear=0.25]
 * @param {number[]} [board.slab] Width and height of a panel in metres for `slabPanels`. @param {number} [board.tile] Side of one tile for `tile`.
 * @returns {{ letter: number }} The height its letters have.
 */
export function layFascia(faces, board) {
  const { from, to, low, high, out = 0.04, lines = [], middle = 0.5, pen = 0.15, ink = 0x2b2a29 } = board,
    { surface = 'metal', colour = 0x9aa3ab, wear = 0.25 } = board,
    { frame, length } = wallFrame(from, to, 0),
    rows = Math.max(1, lines.length),
    room = 2 * length * Math.min(middle, 1 - middle) * FULL,
    letter = Math.min(
      board.letter ?? Infinity,
      (high - low) / (1 + LEADING * (rows - 1) + 0.6),
      ...lines.map(text => room / (textWidth(text) || 1)),
    ),
    block = letter * (1 + LEADING * (rows - 1)),
    foot = (low + high - block) / 2;
  faces.place(frame, OPEN_SKY);
  faces.use(SURFACE[surface], C(colour), wear, stuffSeed(board, faces.seed));
  faces.slab([0, length], [low, high], [0, out]);
  faces.use(SURFACE.paint, C(ink), 0.15);
  lines.forEach((text, i) =>
    layWriting(faces, text, {
      ...{ u: length * middle - (textWidth(text) * letter) / 2, v: foot + (rows - 1 - i) * LEADING * letter },
      ...{ high: letter, out: out + RAISED, pen },
    }),
  );
  return { letter };
}

/**
 * Round lamps under a ceiling, dark by day.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame is changed.
 * @param {object} lamps
 * @param {number[][]} lamps.places Their middles, `[x, z]`, metres. @param {number} lamps.y The height of the ceiling. @param {number} [lamps.size=0.32] Across.
 * @param {string} [lamps.surface='lamp'] What its glass is of: `'signal'` for one that burns by day too. @param {{ out: number, deep: number, colour: number } | null} [lamps.rim=null] A ring of metal round each, `out` metres wider.
 * @param {number} [lamps.deep=0.05] How far they stand out of it. @param {number} [lamps.colour=0xfff0d2] sRGB, of their light.
 */
export function layFlushLamps(faces, { places, y, size = 0.32, deep = 0.05, colour = 0xfff0d2, surface = 'lamp', rim = null }) {
  const discs = (across, low, high = 0) => {
    for (const [x, z] of places) {
      const round = Array.from({ length: SIDES }, (_, i) => (i / SIDES) * Math.PI * 2);
      buildBlock(
        faces,
        round.map(angle => [x + (Math.sin(angle) * across) / 2, z + (Math.cos(angle) * across) / 2]),
        [y - low, y - high],
        { hasTop: false },
      );
    }
  };
  if (rim) {
    faces.use(SURFACE.metal, C(rim.colour), 0.1);
    discs(size + 2 * rim.out, rim.deep);
  }
  faces.use(SURFACE[surface], C(colour), 0.1);
  discs(size, deep, rim?.deep);
}
