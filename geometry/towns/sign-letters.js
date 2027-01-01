/**
 * Writing on signs: Latin letters, capital and small, digits and stops drawn with one pen, as wide and as fine as a sign wants them, with the marks over and
 * under the letters that many tongues write (Ç, Ğ, İ, Ö, É, Ñ, Å ...). Worker-safe.
 *
 * ```js
 * import { writeText, textWidth, strokeEdges } from 'roamwright/geometry/towns/sign-letters.js';
 *
 * const strokes = writeText('Ankara Garı'); // lines of `[x, y]` points, in heights of a letter
 * strokeEdges(strokes[0], 0.13); // both sides of the first stroke
 * textWidth('Ankara Garı'); // how broad it is, in the same measure
 * ```
 *
 * @level matter
 * @need words on a sign, a fascia or a wall, in the letters of many tongues
 * @module
 */

const TURN = Math.PI * 2;

// A part of a circle as points, from one share of a turn to another; 0 is to the right, 0.25 up.
const bend =
  (x, y, radius, from, to, wide = radius) =>
  steps => {
    const pieces = Math.max(2, Math.round(steps * Math.abs(to - from) * 2));
    return Array.from({ length: pieces + 1 }, (_, i) => {
      const angle = (from + ((to - from) * i) / pieces) * TURN;
      return [x + Math.cos(angle) * wide, y + Math.sin(angle) * radius];
    });
  };
const line =
  (...points) =>
  () =>
    points;
// Parts of one stroke, the pen not lifted between them.
const joined =
  (...parts) =>
  steps =>
    parts.flatMap(part => part(steps));

// Each capital letter from A to Z: its breadth, and its strokes; its height is 1.
const stem = line([0, 0], [0, 1]);
const bowl = (foot, top, wide, flat) =>
  joined(line([0, top]), bend(flat, (foot + top) / 2, (top - foot) / 2, 0.25, -0.25, wide - flat), line([0, foot]));
const LETTERS = [
  { wide: 0.64, strokes: [line([0, 0], [0.32, 1], [0.64, 0]), line([0.12, 0.36], [0.52, 0.36])] },
  { wide: 0.58, strokes: [stem, bowl(0.52, 1, 0.52, 0.26), bowl(0, 0.52, 0.58, 0.28)] },
  { wide: 0.62, strokes: [bend(0.35, 0.5, 0.5, 0.12, 0.88, 0.35)] },
  { wide: 0.64, strokes: [stem, bowl(0, 1, 0.64, 0.22)] },
  { wide: 0.5, strokes: [line([0.5, 1], [0, 1], [0, 0], [0.5, 0]), line([0, 0.52], [0.42, 0.52])] },
  { wide: 0.48, strokes: [line([0.48, 1], [0, 1], [0, 0]), line([0, 0.52], [0.4, 0.52])] },
  { wide: 0.66, strokes: [joined(bend(0.35, 0.5, 0.5, 0.12, 0.9, 0.35), line([0.64, 0.46], [0.4, 0.46]))] },
  { wide: 0.6, strokes: [stem, line([0.6, 0], [0.6, 1]), line([0, 0.52], [0.6, 0.52])] },
  { wide: 0.08, strokes: [line([0.04, 0], [0.04, 1])] },
  { wide: 0.42, strokes: [joined(line([0.42, 1]), bend(0.21, 0.26, 0.26, 0, -0.5, 0.21))] },
  { wide: 0.58, strokes: [stem, line([0.55, 1], [0, 0.42]), line([0.2, 0.63], [0.58, 0])] },
  { wide: 0.48, strokes: [line([0, 1], [0, 0], [0.48, 0])] },
  { wide: 0.74, strokes: [line([0, 0], [0, 1], [0.37, 0.32], [0.74, 1], [0.74, 0])] },
  { wide: 0.62, strokes: [line([0, 0], [0, 1], [0.62, 0], [0.62, 1])] },
  { wide: 0.72, strokes: [bend(0.36, 0.5, 0.5, 0, 1, 0.36)] },
  { wide: 0.54, strokes: [stem, bowl(0.46, 1, 0.54, 0.27)] },
  { wide: 0.74, strokes: [bend(0.36, 0.5, 0.5, 0, 1, 0.36), line([0.46, 0.28], [0.74, 0])] },
  { wide: 0.58, strokes: [stem, bowl(0.46, 1, 0.54, 0.27), line([0.26, 0.46], [0.58, 0])] },
  { wide: 0.56, strokes: [joined(bend(0.28, 0.75, 0.25, 0.08, 0.75, 0.27), bend(0.28, 0.25, 0.25, 0.25, -0.42, 0.28))] },
  { wide: 0.6, strokes: [line([0, 1], [0.6, 1]), line([0.3, 1], [0.3, 0])] },
  { wide: 0.6, strokes: [joined(line([0, 1]), bend(0.3, 0.3, 0.3, 0.5, 1, 0.3), line([0.6, 1]))] },
  { wide: 0.62, strokes: [line([0, 1], [0.31, 0], [0.62, 1])] },
  { wide: 0.86, strokes: [line([0, 1], [0.21, 0], [0.43, 0.74], [0.65, 0], [0.86, 1])] },
  { wide: 0.6, strokes: [line([0, 1], [0.6, 0]), line([0, 0], [0.6, 1])] },
  { wide: 0.6, strokes: [line([0, 1], [0.3, 0.48], [0.6, 1]), line([0.3, 0.48], [0.3, 0])] },
  { wide: 0.56, strokes: [line([0, 1], [0.56, 1], [0, 0], [0.56, 0])] },
];

// The digits from 0 to 9, in the same way.
const DIGITS = [
  { wide: 0.58, strokes: [bend(0.29, 0.5, 0.5, 0, 1, 0.29)] },
  { wide: 0.3, strokes: [line([0, 0.78], [0.26, 1], [0.26, 0])] },
  { wide: 0.54, strokes: [joined(bend(0.27, 0.72, 0.28, 0.46, -0.08, 0.26), line([0, 0], [0.54, 0]))] },
  { wide: 0.54, strokes: [joined(bend(0.25, 0.76, 0.24, 0.42, -0.25, 0.24), bend(0.26, 0.26, 0.26, 0.25, -0.42, 0.28))] },
  { wide: 0.6, strokes: [line([0.45, 0], [0.45, 1], [0, 0.28], [0.6, 0.28])] },
  { wide: 0.54, strokes: [joined(line([0.5, 1], [0.08, 1], [0.03, 0.54]), bend(0.24, 0.31, 0.31, 0.34, -0.42, 0.3))] },
  { wide: 0.56, strokes: [line([0.45, 1], [0.05, 0.44]), bend(0.28, 0.3, 0.3, 0, 1, 0.28)] },
  { wide: 0.52, strokes: [line([0, 1], [0.52, 1], [0.16, 0])] },
  { wide: 0.56, strokes: [bend(0.28, 0.77, 0.23, 0, 1, 0.24), bend(0.28, 0.27, 0.27, 0, 1, 0.28)] },
  { wide: 0.56, strokes: [line([0.11, 0], [0.51, 0.56]), bend(0.28, 0.7, 0.3, 0, 1, 0.28)] },
];

// The small letters from a to z: as high as LOW, those with a stem as high as a capital, the tails under the line.
const LOW = 0.7,
  short = line([0, 0], [0, LOW]),
  round = bend(0.26, LOW / 2, LOW / 2, 0, 1, 0.26),
  arch = x => joined(line([x, 0.42]), bend(x + 0.23, 0.45, 0.25, 0.5, 0, 0.23), line([x + 0.46, 0])),
  tittle = line([0.04, 0.9], [0.04, 0.99]);
const SMALL = [
  { wide: 0.48, strokes: [joined(bend(0.24, 0.49, 0.21, 0.42, 0, 0.21), line([0.45, 0])), joined(line([0.45, 0.41]), bend(0.19, 0.2, 0.2, 0.25, 0.75, 0.19), bend(0.24, 0.24, 0.24, 0.8, 0.94, 0.21))] },
  { wide: 0.52, strokes: [stem, round] },
  { wide: 0.48, strokes: [bend(0.26, LOW / 2, LOW / 2, 0.12, 0.88, 0.26)] },
  { wide: 0.52, strokes: [line([0.52, 0], [0.52, 1]), round] },
  { wide: 0.52, strokes: [joined(line([0.02, 0.37], [0.52, 0.37]), bend(0.26, LOW / 2, LOW / 2, 0.02, 0.87, 0.26))] },
  { wide: 0.32, strokes: [joined(bend(0.3, 0.82, 0.18, 0.2, 0.5, 0.17), line([0.13, 0])), line([0, 0.66], [0.31, 0.66])] },
  { wide: 0.52, strokes: [round, joined(line([0.52, LOW]), bend(0.26, -0.04, 0.23, 0, -0.42, 0.26))] },
  { wide: 0.46, strokes: [stem, arch(0)] },
  { wide: 0.08, strokes: [line([0.04, 0], [0.04, LOW]), tittle] },
  { wide: 0.12, strokes: [joined(line([0.08, LOW]), bend(-0.04, -0.12, 0.13, 0, -0.25, 0.12)), line([0.08, 0.9], [0.08, 0.99])] },
  { wide: 0.48, strokes: [stem, line([0.44, LOW], [0, 0.27]), line([0.16, 0.42], [0.48, 0])] },
  { wide: 0.08, strokes: [line([0.04, 0], [0.04, 1])] },
  { wide: 0.76, strokes: [short, joined(line([0, 0.42]), bend(0.19, 0.48, 0.22, 0.5, 0, 0.19), line([0.38, 0])), joined(line([0.38, 0.42]), bend(0.57, 0.48, 0.22, 0.5, 0, 0.19), line([0.76, 0]))] },
  { wide: 0.46, strokes: [short, arch(0)] },
  { wide: 0.52, strokes: [round] },
  { wide: 0.52, strokes: [line([0, -0.27], [0, LOW]), round] },
  { wide: 0.52, strokes: [line([0.52, -0.27], [0.52, LOW]), round] },
  { wide: 0.32, strokes: [short, joined(line([0, 0.4]), bend(0.25, 0.42, 0.27, 0.5, 0.22, 0.25))] },
  { wide: 0.46, strokes: [joined(bend(0.23, 0.53, 0.17, 0.08, 0.75, 0.21), bend(0.23, 0.18, 0.18, 0.25, -0.42, 0.23))] },
  { wide: 0.32, strokes: [joined(line([0.13, 0.92]), bend(0.29, 0.16, 0.16, 0.5, 0.77, 0.16)), line([0, 0.67], [0.31, 0.67])] },
  { wide: 0.46, strokes: [joined(line([0, LOW]), bend(0.23, 0.25, 0.25, 0.5, 1, 0.23)), line([0.46, LOW], [0.46, 0])] },
  { wide: 0.48, strokes: [line([0, LOW], [0.24, 0], [0.48, LOW])] },
  { wide: 0.72, strokes: [line([0, LOW], [0.18, 0], [0.36, 0.56], [0.54, 0], [0.72, LOW])] },
  { wide: 0.46, strokes: [line([0, LOW], [0.46, 0]), line([0, 0], [0.46, LOW])] },
  { wide: 0.48, strokes: [line([0, LOW], [0.24, 0.04]), line([0.48, LOW], [0.13, -0.27])] },
  { wide: 0.44, strokes: [line([0, LOW], [0.44, LOW], [0, 0], [0.44, 0])] },
]; // prettier-ignore

// What stands between words: stops, brackets, signs of joining.
const STOPS = {
  '.': { wide: 0.1, strokes: [line([0, 0.02], [0.1, 0.02])] },
  ',': { wide: 0.1, strokes: [line([0.08, 0.04], [0.01, -0.13])] },
  ':': { wide: 0.1, strokes: [line([0, 0.02], [0.1, 0.02]), line([0, 0.56], [0.1, 0.56])] },
  "'": { wide: 0.06, strokes: [line([0.04, 1], [0.03, 0.78])] },
  '-': { wide: 0.3, strokes: [line([0, 0.38], [0.3, 0.38])] },
  '/': { wide: 0.36, strokes: [line([0, -0.05], [0.36, 1.02])] },
  '(': { wide: 0.2, strokes: [bend(0.3, 0.42, 0.66, 0.36, 0.64, 0.3)] },
  ')': { wide: 0.2, strokes: [bend(-0.1, 0.42, 0.66, 0.14, -0.14, 0.3)] },
  '&': { wide: 0.68, strokes: [joined(line([0.68, 0], [0.16, 0.6]), bend(0.3, 0.78, 0.22, 0.6, 0, 0.19), line([0.2, 0.5]), bend(0.27, 0.26, 0.26, 0.35, 0.8, 0.27), line([0.62, 0.42]))] }, // prettier-ignore
  '%': { wide: 0.8, strokes: [line([0.06, 0], [0.74, 1]), bend(0.17, 0.81, 0.15, 0, 1), bend(0.63, 0.19, 0.15, 0, 1)] },
  '@': { wide: 0.96, strokes: [bend(0.46, 0.4, 0.22, 0, 1, 0.18), joined(line([0.66, 0.62], [0.66, 0.28]), bend(0.8, 0.3, 0.12, 0.5, 1, 0.14), bend(0.47, 0.4, 0.58, 0, 0.86, 0.47))] }, // prettier-ignore
  ı: { wide: 0.08, strokes: [line([0.04, 0], [0.04, LOW])] },
};

// The marks that stand over or under a letter, by their sign in Unicode, drawn about the middle of the letter.
const dot = (x, y) => line([x - 0.045, y], [x + 0.045, y]);
const MARKS = {
  '\u0300': [line([-0.14, 1.32], [0.06, 1.14])],
  '\u0301': [line([0.14, 1.32], [-0.06, 1.14])],
  '\u0302': [line([-0.17, 1.14], [0, 1.31], [0.17, 1.14])],
  '\u0303': [line([-0.2, 1.16], [-0.09, 1.26], [0.09, 1.16], [0.2, 1.26])],
  '\u0306': [bend(0, 1.3, 0.13, 0.5, 1, 0.17)],
  '\u0307': [dot(0, 1.2)],
  '\u0308': [dot(-0.15, 1.2), dot(0.15, 1.2)],
  '\u030a': [bend(0, 1.24, 0.09, 0, 1)],
  '\u030c': [line([-0.17, 1.31], [0, 1.14], [0.17, 1.31])],
  '\u0327': [joined(line([0, -0.02], [0.02, -0.1]), bend(0.02, -0.2, 0.09, 0.25, -0.4))],
};

// A letter with its marks: "\u00c7" is C and a cedilla.
function shapeOf(sign) {
  const [letter, ...marks] = sign.normalize('NFD'),
    code = letter.charCodeAt(0),
    shape = LETTERS[code - 65] ?? SMALL[code - 97] ?? DIGITS[code - 48] ?? STOPS[letter];
  if (!shape || marks.some(mark => !MARKS[mark]))
    throw new RangeError(
      `No letter "${sign}": a sign is written in Latin letters, with or without a mark, digits and . , : ' - / ( ) & @ %`,
    );
  const apart = code > 96 ? CLOSE : APART;
  if (!marks.length) return { ...shape, apart };
  // over a small letter a mark lies lower, and an i gives up its dot
  const middle = shape.wide / 2,
    down = mark => (code > 96 && mark !== '\u0327' ? 0.27 : 0),
    laid = marks.flatMap(mark => MARKS[mark].map(stroke => steps => stroke(steps).map(([x, y]) => [x + middle, y - down(mark)])));
  return { wide: shape.wide, apart, strokes: [...(letter === 'i' ? STOPS.ı.strokes : shape.strokes), ...laid] };
}

const APART = 0.24, // between two letters, of their height
  CLOSE = 0.17; // after a small one
const GAP = 0.6; // between two words

// A text as its words, each the shapes of its letters.
const shapesOf = text => text.split(' ').map(word => [...word.normalize('NFC')].map(shapeOf));

/**
 * How broad a text is when written.
 *
 * @param {string} text Latin letters, digits and stops, a blank between two words.
 * @returns {number} In heights of a letter.
 */
export const textWidth = text => {
  const words = shapesOf(text);
  return (
    words.reduce(
      (sum, word) => sum + word.reduce((wide, letter, i) => wide + letter.wide + (i + 1 < word.length ? letter.apart : 0), 0),
      0,
    ) +
    GAP * (words.length - 1)
  );
};

/**
 * Writes a text as the lines a pen draws.
 *
 * @param {string} text Latin letters, digits and stops, a blank between two words.
 * @param {number} [steps=8] Straight pieces to half a circle: fewer for what is seen from afar.
 * @returns {number[][][]} The strokes, each a line of points `[x, y]` in heights of a letter, from the text's lower left.
 */
export function writeText(text, steps = 8) {
  const strokes = [];
  let x = 0;
  for (const word of shapesOf(text)) {
    for (const [i, { wide, apart, strokes: drawn }] of word.entries()) {
      for (const stroke of drawn) strokes.push(stroke(steps).map(([px, py]) => [px + x, py]));
      x += wide + (i + 1 < word.length ? apart : GAP);
    }
  }
  return strokes;
}

/**
 * The two edges of a pen line. Neighbouring spans share their ends, even round a tight bend.
 * @param {number[][]} points Points in the plane, left to right and up.
 * @param {number} width Full width of the stroke, in the units of its points.
 * @param {number} [out=0] Depth of the ink from the face it lies on.
 * @returns {number[][][]} A pair of [x, y, depth] points at each distinct step.
 */
export function strokeEdges(points, width, out = 0) {
  const half = width / 2,
    at = points.filter((p, i, all) => !i || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 1e-4),
    ways = at.slice(1).map((p, i) => {
      const [dx, dy] = [p[0] - at[i][0], p[1] - at[i][1]],
        long = Math.hypot(dx, dy);
      return [-dy / long, dx / long];
    });
  // where two pieces meet they share the line that halves the bend; the pen's ends are square
  if (at.length < 2) return [];
  return at.map((p, i) => {
    const a = ways[Math.max(0, i - 1)],
      b = ways[Math.min(ways.length - 1, i)],
      sum = [a[0] + b[0], a[1] + b[1]],
      long = Math.hypot(...sum),
      // a pen that turns right back has no such line: it keeps its own breadth
      across = long < 0.4 ? a : [sum[0] / long, sum[1] / long],
      reach = half / Math.max(0.5, across[0] * a[0] + across[1] * a[1]),
      past = i === 0 ? -0.6 * half : i === at.length - 1 ? 0.6 * half : 0;
    return [1, -1].map(side => [p[0] + across[0] * reach * side + a[1] * past, p[1] + across[1] * reach * side - a[0] * past, out]);
  });
}

/**
 * Lays a line of writing on a wall as flat strokes.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to, its frame and material set.
 * @param {string} text Latin letters, digits and stops, a blank between two words.
 * @param {object} o
 * @param {number} o.u Its left edge, metres along the wall.
 * @param {number} o.v Its foot, metres up.
 * @param {number} o.high The height of a letter, metres.
 * @param {number} o.out How far out of the wall it lies, metres.
 * @param {number} [o.pen=0.13] The breadth of the pen, of a letter's height.
 * @param {number} [o.steps=8] As {@link writeText} takes it.
 */
export function layWriting(faces, text, { u, v, high, out, pen = 0.13, steps = 8 }) {
  const half = (pen * high) / 2;
  for (const stroke of writeText(text, steps)) {
    const at = stroke.map(([x, y]) => [u + x * high, v + half + y * (high - half * 2)]),
      edge = strokeEdges(at, half * 2, out);
    for (let i = 0; i + 1 < edge.length; i++) faces.face([edge[i][1], edge[i + 1][1], edge[i][0], edge[i + 1][0]]);
  }
}
