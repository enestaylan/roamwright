/**
 * The signs of a road of today: round, three-sided, eight-sided and square ones on a post, each with its face; boards that say which way to go, a plank to a place; panels with lines of
 * words on posts; the board of a car park with its name; a stone with a name in it; the plate with a street's name. Kinds of `buildFitting` (street-fittings.js). A sign looks out of its frame, towards whoever is to
 * read it, and says what its row says, in capitals and small letters. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { signFace } from 'roamwright/geometry/towns/road-signs.js';
 * import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
 *
 * const faces = new CityFaces(),
 *   here = { y: 0, z: 0, ax: 1, az: 0, pick: 0.4 };
 * buildFitting(faces, { ...here, kind: 'roadSign', face: 'giveWay', x: 0 });
 * buildFitting(faces, { ...here, kind: 'roadSign', face: ['hump', 'keepRight'], plate: 'SLOW', x: 2 }); // one over the other
 * buildFitting(faces, { ...here, kind: 'roadSign', drawing: signFace('stop', { text: 'HALT' }), x: 3.5 }); // a face of the world's own
 * buildFitting(faces, { ...here, kind: 'roadSign', drawing: [signFace('wheelchair', { plateArrow: 'right' }), signFace('parking', { panel: { wide: 0.65, colour: 0xf2f3f4 }, plateArrow: 'left' })], x: 4.3 });
 * buildFitting(faces, { ...here, kind: 'wayBoard', x: 5, rows: [{ text: 'Library', arrow: 'left' }, { text: 'Garden Market', arrow: 'ahead', colour: 0x2c7a52 }] });
 * buildFitting(faces, { ...here, kind: 'wordPanel', x: 9, lines: [{ text: 'STOP', high: 0.2, colour: 0xb02a2a, boxed: true }, { text: 'People on foot go first.' }] });
 * buildFitting(faces, { ...here, kind: 'lotBoard', x: 12, name: 'B2', over: 'CAR PARK', words: ['IN AN EMERGENCY', '555 0100'] });
 * buildFitting(faces, { ...here, kind: 'streetPlate', x: 15, text: '14. STREET', under: 'HILLSIDE' });
 * buildFitting(faces, { ...here, kind: 'nameStone', x: 18, text: 'ARCHIVES', rim: 0xd6cab4 });
 * ```
 *
 * @level part
 * @need a traffic sign, a no-parking sign, a direction board, a notice with words, the sign of a car park, a street's name on a post
 * @module
 */
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { wheelchairStrokes } from '../ground/road-symbols.js';
import { C } from '../builder/primitives.js';
import { layWriting, strokeEdges, textWidth } from './sign-letters.js';

const RED = 0xb02a2a,
  BLUE = 0x24579c,
  SIGNAL = 0x2557b4, // of the boards of car parks
  BOARD = 0x1f3f86, // and of those that show the way
  GREEN = 0x2a5c46,
  DARK = 0x2b3036,
  INK = 0x2b3a5c,
  WHITE = 0xe9e8e2,
  BLACK = 0x1d1e20,
  YELLOW = 0xe2b626,
  STEEL = 0x9b9e9e,
  ROUND = 24; // corners of a disc

// Outlines about a middle, one long to their farthest corner, against the clock from the right.
const ngon = (count, turn = 0) =>
    Array.from({ length: count }, (_, i) => [Math.cos(turn + (i / count) * Math.PI * 2), Math.sin(turn + (i / count) * Math.PI * 2)]),
  DISC = ngon(ROUND),
  OUTLINES = {
    disc: DISC,
    triangle: ngon(3, Math.PI / 2),
    triangleDown: ngon(3, -Math.PI / 2),
    octagon: ngon(8, Math.PI / 8),
    square: ngon(4, Math.PI / 4),
  };

// The curved hump meets the upper edge of its narrow baseline. Their paint never overlaps.
const HUMP = Array.from({ length: 13 }, (_, i) => {
  const angle = (Math.PI * i) / 12;
  return [0.31 * Math.cos(angle), -0.24 + 0.21 * Math.sin(angle)];
});

const bar = (ax, ay, bx, by, wide) => {
  const long = Math.hypot(bx - ax, by - ay),
    [u, v] = [(-(by - ay) / long) * wide, ((bx - ax) / long) * wide];
  return [[ax - u, ay - v], [bx - u, by - v], [bx + u, by + v], [ax + u, ay + v]]; // prettier-ignore
};
const arrowTo = (angle, size = 0.6, wide = 0.09) => {
  const [x, y] = [Math.cos(angle), Math.sin(angle)],
    put = (on, aside) => [x * on - y * aside, y * on + x * aside];
  return [bar(...put(-size, 0), ...put(size * 0.3, 0), wide), [put(size * 0.2, -wide * 2.9), put(size, 0), put(size * 0.2, wide * 2.9)]];
};
const WALKER = [ngon(10).map(([x, y]) => [x * 0.085, y * 0.085 + 0.36]), bar(0, 0.24, -0.02, -0.06, 0.07), bar(-0.02, -0.04, 0.2, -0.42, 0.045), bar(-0.02, -0.04, -0.24, -0.4, 0.045), bar(0, 0.2, 0.2, 0.02, 0.032), bar(0, 0.2, -0.2, 0.02, 0.032)]; // prettier-ignore

// Fit the same strokes as the bay to the sign, leaving a blue margin on every side.
const WHEELCHAIR = wheelchairStrokes().flatMap(({ points, width, dot }) => {
  const fit = ([x, y]) => [(x - 0.1) * 0.69, (y - 0.11) * 0.69];
  if (dot) {
    const [x, y] = dot;
    return [ngon(16).map(([u, v]) => fit([x + (u * width) / 2, y + (v * width) / 2]))];
  }
  const edge = strokeEdges(points, width);
  return edge.slice(1).map(([left, right], i) => [edge[i][1], right, left, edge[i][0]].map(fit));
});

/**
 * What the signs show, by name: `shape` of the plate and `size`, metres from its middle to its corner; `layers` over one another, each a colour and either the plate's own shape drawn in
 * (`share`) or pieces of its own, convex outlines in shares of that size; `text` in its middle, `high` in shares too. A world adds its own to a sign by `drawing`.
 */
export const SIGN_FACES = Object.freeze({
  noParking: { shape: 'disc', size: 0.3, ground: RED, layers: [{ colour: BLUE, share: 0.8 }, { colour: RED, pieces: [bar(-0.6, 0.6, 0.6, -0.6, 0.09)] }] }, // prettier-ignore
  noStopping: { shape: 'disc', size: 0.3, ground: RED, layers: [{ colour: BLUE, share: 0.8 }, { colour: RED, pieces: [bar(-0.6, 0.6, 0.6, -0.6, 0.09), bar(-0.6, -0.6, 0.6, 0.6, 0.09)] }] }, // prettier-ignore
  noEntry: { shape: 'disc', size: 0.3, ground: RED, layers: [{ colour: WHITE, pieces: [bar(-0.7, 0, 0.7, 0, 0.15)] }] },
  speed: { shape: 'disc', size: 0.3, ground: RED, layers: [{ colour: WHITE, share: 0.8 }], ink: BLACK, high: 0.66 },
  keepRight: { shape: 'disc', size: 0.3, ground: WHITE, layers: [{ colour: BLUE, share: 0.94 }, { colour: WHITE, pieces: arrowTo(-Math.PI / 4, 0.66, 0.1) }] }, // prettier-ignore
  ahead: { shape: 'disc', size: 0.3, ground: WHITE, layers: [{ colour: BLUE, share: 0.94 }, { colour: WHITE, pieces: arrowTo(Math.PI / 2, 0.66, 0.1) }] }, // prettier-ignore
  right: {
    shape: 'disc',
    size: 0.3,
    ground: WHITE,
    layers: [
      { colour: BLUE, share: 0.94 },
      { colour: WHITE, pieces: arrowTo(0, 0.66, 0.1) },
    ],
  },
  aheadOrRight: { shape: 'disc', size: 0.3, ground: WHITE, layers: [{ colour: BLUE, share: 0.94 }, { colour: WHITE, pieces: [...arrowTo(Math.PI / 2, 0.66, 0.1).map(piece => piece.map(([x, y]) => [x - 0.16, y])), ...arrowTo(0, 0.5, 0.1).map(piece => piece.map(([x, y]) => [Math.max(-0.12, x + 0.1), y - 0.16]))] }] }, // prettier-ignore
  eitherSide: { shape: 'disc', size: 0.3, ground: WHITE, layers: [{ colour: BLUE, share: 0.94 }, { colour: WHITE, pieces: [bar(0, -0.66, 0, 0.1, 0.1), ...[0, Math.PI].flatMap(way => arrowTo(way, 0.36, 0.09).map(piece => piece.map(([x, y]) => [x + Math.cos(way) * 0.3, y + 0.14])))] }] }, // prettier-ignore
  chevrons: { shape: 'square', size: 0.42, ground: YELLOW, layers: [{ colour: BLACK, pieces: [-0.5, -0.02, 0.46].flatMap(up => [bar(-0.7, up - 0.3, 0, up + 0.12, 0.1), bar(0, up + 0.12, 0.7, up - 0.3, 0.1)]) }] }, // prettier-ignore
  sideRoad: { shape: 'triangle', size: 0.44, ground: RED, layers: [{ colour: WHITE, share: 0.72 }, { colour: BLACK, pieces: [bar(0, -0.3, 0, 0.3, 0.06), bar(0, -0.08, -0.2, 0.08, 0.035)] }] }, // prettier-ignore
  giveWay: { shape: 'triangleDown', size: 0.44, ground: RED, layers: [{ colour: WHITE, share: 0.66 }] },
  stop: { shape: 'octagon', size: 0.36, ground: WHITE, layers: [{ colour: RED, share: 0.93 }], ink: WHITE, high: 0.42, text: 'STOP' },
  hump: { shape: 'triangle', size: 0.44, ground: RED, layers: [{ colour: WHITE, share: 0.72 }, { colour: BLACK, pieces: [bar(-0.49, -0.27, 0.49, -0.27, 0.03), HUMP] }] }, // prettier-ignore
  bend: { shape: 'triangle', size: 0.44, ground: RED, layers: [{ colour: WHITE, share: 0.72 }, { colour: BLACK, pieces: [bar(-0.12, -0.3, -0.12, 0.02, 0.05), bar(-0.12, 0.02, 0.14, 0.2, 0.05)] }] }, // prettier-ignore
  children: { shape: 'triangle', size: 0.44, ground: RED, layers: [{ colour: WHITE, share: 0.72 }, { colour: BLACK, pieces: WALKER.map(piece => piece.map(([x, y]) => [x * 0.8, y * 0.8 - 0.06])) }] }, // prettier-ignore
  crossing: { shape: 'square', size: 0.42, ground: BLUE, layers: [{ colour: WHITE, pieces: [[[0, 0.58], [-0.56, -0.42], [0.56, -0.42]]] }, { colour: BLACK, pieces: WALKER.map(piece => piece.map(([x, y]) => [x * 0.86, y * 0.86 - 0.05])) }] }, // prettier-ignore
  wheelchair: {
    shape: 'square',
    size: 0.42,
    ground: WHITE,
    layers: [
      { colour: 0x345697, share: 0.94 },
      { colour: WHITE, pieces: WHEELCHAIR },
    ],
  },
  parking: { shape: 'square', size: 0.42, ground: BLUE, layers: [], ink: WHITE, high: 0.86, text: 'P' },
  assembly: { shape: 'square', size: 0.42, ground: 0x2c7d4c, layers: [{ colour: WHITE, pieces: [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4].flatMap(turn => arrowTo(turn + Math.PI, 0.24, 0.05).map(piece => piece.map(([x, y]) => [x + Math.cos(turn) * 0.4, y + Math.sin(turn) * 0.4]))) }] }, // prettier-ignore
});

// A convex outline as faces of four corners, fanned from its first.
function plateOf(faces, outline, out) {
  for (let i = 1; i + 1 < outline.length; i += 2) {
    const [a, b, c, d] = [outline[0], outline[i], outline[i + 1], outline[Math.min(i + 2, outline.length - 1)]];
    faces.face([[...b, out], [...c, out], [...a, out], [...d, out]]); // prettier-ignore
  }
}
const sized = (outline, size, [x, y], share = 1) => outline.map(([u, v]) => [x + u * size * share, y + v * size * share]);

function post(faces, u, up, colour, out = -0.035) {
  faces.use(SURFACE.paint, C(colour), 0.45);
  faces.drum([u, 0, out], up, [0.03, 0.03]);
}

// Words in the middle of a field, as large as it lets them be; `layer` metres before its face.
function wordsIn(faces, text, [u0, u1], [v0, v1], out, share = 0.6) {
  const high = Math.min((v1 - v0) * share, ((u1 - u0) * 0.88) / textWidth(text));
  layWriting(faces, text, {
    u: (u0 + u1 - textWidth(text) * high) / 2,
    v: (v0 + v1 - high) / 2,
    high,
    out,
    pen: 0.15,
    steps: high > 0.18 ? 10 : 4,
  });
}

/**
 * A face of {@link SIGN_FACES}, for a sign of the world's own that differs in a colour, a size or a word.
 *
 * @param {string} name Which.
 * @param {object} [own={}] What is other on it, by the names a face has: `text`, `ground`, `size`. Add `plate` and `plateArrow` (left or right) for a board below this face with its own `plateColour` and `plateInk`. A `panel` holds this face on a square board of `wide` metres and `colour` in sRGB.
 * @returns {object} For a `roadSign`'s `drawing`.
 */
export function signFace(name, own = {}) {
  const known = SIGN_FACES[name];
  if (!known) throw new RangeError(`No sign has the face "${name}". It is one of: ${Object.keys(SIGN_FACES).join(', ')}`);
  return { ...known, ...own };
}

// Return the foot of this plate so a post can carry another sign below it.
function underSign(faces, at, coat, { plate = '', plateArrow, plateColour = BLUE, plateInk = WHITE }) {
  if (!plate && !plateArrow) return at;
  const said = [plate].flat().filter(Boolean);
  if (!said.length && !plateArrow) return at;
  const [wide, each] = [0.3, said.length > 1 ? 0.105 : 0.2],
    high = said.length * each + (plateArrow ? 0.12 : 0) + 0.03,
    low = at - 0.03 - high;
  faces.use(SURFACE.paint, C(plateColour), 0.25);
  faces.slab([-wide, wide], [low, low + high], [-0.004, 0.002], SIDE.all);
  faces.use(SURFACE.paint, C(plateInk), 0.2);
  said.forEach((words, i) =>
    wordsIn(faces, words, [-wide, wide], [low + high - 0.015 - each * (i + 1), low + high - 0.015 - each * i], 0.002 + coat, 0.62),
  );
  if (plateArrow)
    for (const piece of arrowTo(plateArrow === 'left' ? Math.PI : 0, 1, 0.12))
      plateOf(faces, sized(piece, 0.15, [0, low + 0.07]), 0.002 + coat);
  return low;
}

/** Their makers by name, each told `faces`, its frame set, and the row it was asked for by. */
export const ROAD_SIGNS = Object.freeze({
  /** One sign or several on a post: `face` a name of {@link SIGN_FACES} or a row of them from the top down, `text` what stands in the middle of one that has words (another tongue's word for stop), `plate` what a small board under them says, a line or several, with `plateArrow` 'left' or 'right' under that, `up` metres to the middle of the first; `drawing` one or more faces of the world's own, each with its own optional plate. */
  roadSign(faces, row) {
    const { face = 'noParking', drawing, text, up = 2.35, scale = 1, colour = STEEL } = row;
    const shown = drawing ? [drawing].flat() : [face].flat().map(name => signFace(name)),
      // Even on a reduced sign the depth buffer needs the full gap between coats of paint.
      coat = 0.003 / Math.min(1, scale || 1);
    let at = up;
    shown.forEach((sign, i) => {
      const { shape, size, ground, layers, ink = BLACK, high = 0.6, text: own, panel } = sign,
        outline = OUTLINES[shape],
        half = panel ? panel.wide / 2 : shape === 'square' ? size * Math.SQRT1_2 : size;
      if (i) at -= half + 0.03;
      faces.use(SURFACE.paint, C(STEEL), 0.5);
      if (panel) {
        faces.slab([-half, half], [at - half, at + half], [-0.004 - coat, -coat], SIDE.all - SIDE.front);
        faces.use(SURFACE.paint, C(panel.colour), 0.25);
        faces.slab([-half, half], [at - half, at + half], [-0.004 - coat, -coat], SIDE.front);
      } else plateOf(faces, sized([...outline].reverse(), size, [0, at]), -0.004);
      faces.use(SURFACE.paint, C(ground), 0.25);
      plateOf(faces, sized(outline, size, [0, at]), 0);
      layers.forEach(({ colour: tone, share = 1, pieces }, k) => {
        faces.use(SURFACE.paint, C(tone), 0.2);
        for (const piece of pieces ?? [outline.map(([u, v]) => [u * share, v * share])]) plateOf(faces, sized(piece, size, [0, at]), coat * (k + 1)); // prettier-ignore
      });
      const words = own ? (text ?? own) : text;
      if (words) {
        faces.use(SURFACE.paint, C(ink), 0.2);
        wordsIn(faces, `${words}`, [-size * 0.72, size * 0.72], [at - size * 0.62, at + size * 0.62], coat * (layers.length + 1), high);
      }
      at -= !panel && shape === 'triangle' ? size / 2 : half;
      at = underSign(faces, at, coat, sign);
    });
    underSign(faces, at, coat, row);
    post(faces, 0, up + 0.12, colour);
  },
  /**
   * A board on two posts, a plank to each place: `rows` of `text`, `arrow` ('left', 'right', 'ahead' or none) and, where they are other than the board's, `colour` and `ink`; `more` a second
   * line of the same plank. `wide` metres, `each` a plank's height, `foot` metres from the ground to its lower edge.
   */
  wayBoard(faces, { rows, wide = 1.7, each = 0.2, foot = 0.75, colour = BOARD, ink = WHITE, postColour = DARK }) {
    const half = wide / 2,
      heights = rows.map(({ more }) => each * (more ? 1.7 : 1)),
      top = foot + heights.reduce((sum, high) => sum + high, 0);
    faces.use(SURFACE.paint, C(postColour), 0.45);
    for (const u of [-half - 0.03, half + 0.03]) faces.slab([u - 0.03, u + 0.03], [0, top + 0.06], [-0.045, 0.012], SIDE.all - SIDE.bottom);
    let up = top;
    rows.forEach(({ text, more, arrow, colour: own = colour, ink: letters = ink }, i) => {
      const [low, middle] = [up - heights[i], up - heights[i] / 2],
        inset = 0.05,
        room = each * 0.95,
        left = -half + inset + (rows.some(row => row.arrow === 'left') ? room : 0),
        right = half - inset - (arrow && arrow !== 'left' ? room : 0);
      faces.use(SURFACE.paint, C(own), 0.35);
      faces.slab([-half, half], [low + 0.004, up - 0.004], [-0.018, 0], SIDE.all);
      faces.use(SURFACE.paint, C(letters), 0.25);
      [text, ...(more ? [more] : [])].forEach((words, k, all) => {
        const high = Math.min(each * 0.52, (right - left) / textWidth(words)),
          v = middle + (all.length / 2 - k - 0.5) * each * 0.8 - high / 2;
        layWriting(faces, words, { u: left, v, high, out: 0.003, pen: 0.17, steps: 4 });
      });
      if (arrow) {
        const turn = { left: Math.PI, right: 0, ahead: Math.PI / 2 }[arrow],
          at = [arrow === 'left' ? -half + inset + room * 0.38 : half - inset - room * 0.38, middle];
        for (const piece of arrowTo(turn, 1, 0.12)) plateOf(faces, sized(piece, each * 0.34, at), 0.003);
      }
      up = low;
    });
  },
  /**
   * A panel with lines of words, one under another in its middle: `lines` of `text`, `high` metres, `colour`, `gap` metres more over it, and `boxed` for a frame drawn round it. `wide` metres;
   * as high as its lines ask for. `posts` 1 or 2, `foot` metres to its lower edge, `rim` the colour of a frame along its edge.
   */
  wordPanel(faces, { lines, wide = 0.9, foot = 1, posts = 2, colour = WHITE, ink = INK, rim = null, postColour = STEEL }) {
    const half = wide / 2,
      rows = lines.map(({ high = 0.06, gap = 0, ...line }) => ({
        ...line,
        gap,
        high: Math.min(high, (wide * 0.88) / textWidth(line.text)),
      })),
      up = rows.reduce((sum, { high, gap }) => sum + high * 1.6 + gap, 0.1),
      top = foot + up;
    for (const u of posts > 1 ? [-half + 0.02, half - 0.02] : [0]) post(faces, u, top + (posts > 1 ? 0.05 : 0), postColour, -0.045);
    faces.use(SURFACE.paint, C(colour), 0.35);
    faces.slab([-half, half], [foot, top], [-0.014, 0], SIDE.all);
    const frame = ([u0, u1], [v0, v1], pen) => {
      for (const [a, b, c, d] of [[u0, v0, u1, v0 + pen], [u0, v1 - pen, u1, v1], [u0, v0, u0 + pen, v1], [u1 - pen, v0, u1, v1]]) faces.panel(a, b, c, d, 0.003); // prettier-ignore
    };
    if (rim !== null) {
      faces.use(SURFACE.paint, C(rim), 0.25);
      frame([-half + 0.015, half - 0.015], [foot + 0.015, top - 0.015], 0.008);
    }
    let v = top - 0.05;
    for (const { text, high, gap, colour: own = ink, boxed } of rows) {
      v -= gap + high * 1.3;
      const long = textWidth(text) * high;
      faces.use(SURFACE.paint, C(own), 0.25);
      layWriting(faces, text, { u: -long / 2, v, high, out: 0.003, pen: 0.17, steps: 4 });
      if (boxed) {
        faces.use(SURFACE.paint, C(ink), 0.25);
        frame([-half + 0.05, half - 0.05], [v - high * 0.28, v + high * 1.28], 0.008);
      }
      v -= high * 0.3;
    }
  },
  /** The board of a car park: a great P, beside it its `name` in a light field, `over` a small line above that, `words` some small ones under it. `size` metres its height, `up` to its middle. */
  lotBoard(faces, { name, over = '', words = [], size = 0.46, up = 2.2, letter = 'P', colour = SIGNAL, ink = WHITE, postColour = STEEL }) {
    const [wide, half] = [size * 1.3, size / 2],
      [u0, u1, u2] = [-wide / 2, -wide / 2 + wide * 0.54, wide / 2 - 0.02],
      field = (v0, v1) => faces.panel(u1, v0, u2, v1, 0.003);
    post(faces, 0, up + half - 0.02, postColour);
    faces.use(SURFACE.paint, C(colour), 0.3);
    faces.slab([-wide / 2, wide / 2], [up - half, up + half], [-0.006, 0], SIDE.all);
    faces.use(SURFACE.paint, C(ink), 0.2);
    layWriting(faces, letter, { u: u0 + wide * 0.13, v: up - half * 0.62, high: size * 0.62, out: 0.003, pen: 0.2, steps: 6 });
    if (over) wordsIn(faces, over, [u1, u2], [up + half * 0.72, up + half * 0.96], 0.003, 0.7);
    field(up + half * 0.06, up + half * 0.7);
    if (words.length) field(up - half * 0.94, up + half * 0.0);
    faces.use(SURFACE.paint, C(colour), 0.2);
    wordsIn(faces, name, [u1, u2], [up + half * 0.06, up + half * 0.7], 0.006, 0.76);
    words.forEach((line, i) => {
      const each = (half * 0.88) / words.length,
        high = up - half * 0.03 - each * i;
      wordsIn(faces, line, [u1, u2], [high - each, high], 0.006, 0.6);
    });
  },
  /** The plate with a street's name on a post of its own: `text`, `under` a smaller line, `up` metres. It is read from both sides. */
  streetPlate(faces, { text, under = '', up = 2.35, wide = 0.62, colour = SIGNAL, ink = WHITE, postColour = GREEN }) {
    const [half, high] = [wide / 2, 0.13];
    post(faces, 0, up - high + 0.01, postColour, 0);
    faces.use(SURFACE.paint, C(ink), 0.3);
    faces.slab([-half, half], [up - high, up + high], [-0.003, 0.003], SIDE.all);
    for (const way of [1, -1]) {
      const side =
        way > 0
          ? faces
          : { use: (...look) => faces.use(...look), face: corners => faces.face(corners.map(([u, v, out]) => [-u, v, -out])) };
      side.use(SURFACE.paint, C(colour), 0.25);
      side.face([[-half + 0.012, up - high + 0.012, 0.005], [half - 0.012, up - high + 0.012, 0.005], [-half + 0.012, up + high - 0.012, 0.005], [half - 0.012, up + high - 0.012, 0.005]]); // prettier-ignore
      side.use(SURFACE.paint, C(ink), 0.2);
      wordsIn(side, text, [-half + 0.03, half - 0.03], [up - (under ? 0.02 : high), up + high], 0.008, 0.62);
      if (under) wordsIn(side, under, [-half + 0.03, half - 0.03], [up - high + 0.01, up - 0.03], 0.008, 0.5);
    }
  },
  /** A low stone, `wide`, `high` and `deep` metres. With `rim`, set the name on a raised tablet in a surround of that colour. */
  nameStone(faces, { text, under = '', wide = 2.2, high = 0.7, deep = 0.35, colour = 0x7d5548, ink = 0xe8e2d4, rim = null }) {
    const half = wide / 2,
      edge = rim === null ? 0 : Math.min(wide * 0.05, high * 0.08),
      rise = Math.min(deep / 3, edge / 3);
    faces.use(SURFACE.granite, C(rim ?? colour), 0.45);
    faces.slab([-half, half], [0, high], [-deep, -rise], SIDE.all - SIDE.bottom);
    if (edge) {
      faces.use(SURFACE.granite, C(colour), 0.45);
      faces.slab([-half + edge, half - edge], [edge, high - edge], [-rise, 0], SIDE.noBack);
    }
    const across = [-half + edge + 0.1, half - edge - 0.1];
    faces.use(SURFACE.paint, C(ink), 0.35);
    wordsIn(faces, text, across, [under ? high * 0.42 : high * 0.12 + edge, high * 0.94 - edge], 0.004, 0.6);
    if (under) wordsIn(faces, under, across, [high * 0.1 + edge, high * 0.42], 0.004, 0.55);
  },
  /** A soft post that bends when a car touches it: `up` metres, `colour` with light bands round its neck, or, with `head`, a flat head of that colour on a dark foot. */
  softPost(faces, { up = 0.75, colour = 0xc23a28, bandColour = WHITE, head = false }) {
    faces.use(SURFACE.paint, C(DARK), 0.4);
    faces.turned([0, 0, 0], [[0.1, 0], [0.095, 0.03], [0.045, 0.045]], { sides: 12 }); // prettier-ignore
    if (head) {
      faces.drum([0, 0.03, 0], 0.22, [0.045, 0.04]);
      faces.use(SURFACE.paint, C(colour), 0.3);
      faces.slab([-0.075, 0.075], [0.25, up], [-0.018, 0.018], SIDE.all);
      return;
    }
    const bands = [[0.04, up * 0.55, colour], [up * 0.55, up * 0.68, bandColour], [up * 0.68, up * 0.78, colour], [up * 0.78, up * 0.91, bandColour], [up * 0.91, up, colour]]; // prettier-ignore
    for (const [from, to, tone] of bands) {
      faces.use(SURFACE.paint, C(tone), 0.3);
      faces.drum([0, from, 0], to - from, [0.04, 0.04]);
    }
  },
});
