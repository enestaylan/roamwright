/**
 * Pictures of food as a sign painter does them, flat on a board: each thing its shade, itself and the light on it, in coats a hair apart. For the
 * boards of a cart, a shop's sign, a menu by a door. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { layFoodPicture } from 'roamwright/geometry/towns/food-pictures.js';
 *
 * const faces = new CityFaces();
 * layFoodPicture(faces, 'cup', { at: [0, 1.2, 0.01], size: 0.2 }); // on a wall that looks along `out`
 * layFoodPicture(faces, 'cone', { at: [1, 1.2, 0.01], size: 0.2, tones: { upper: [0x4f7a3a, 0x9cc76a, 0xd6ecb8] } }); // of another taste
 * ```
 *
 * @level part
 * @need a painted picture of food on a board, a sign or a menu
 * @module
 */

import { SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const TURN = Math.PI * 2,
  BOARD = 0xa81f1a;

// What each is painted in; three colours are its shade, itself and the light on it.
const TONES = Object.freeze({
  roll: {
    over: [0x9a5a22, 0xd18a3e, 0xe9b46a],
    filling: [0x6b1f12, 0xa8381f, 0xd97a55],
    under: [0x9a5a22, 0xdc9a4c, 0xf0c27e],
    sauce: 0xf2c21e,
  },
  ring: { crust: [0x5f2c0e, 0xa65a1f, 0xd08a40], salt: 0xf6efe0 },
  plate: {
    rim: 0xb9b4a6,
    dish: 0xf4f0e6,
    rice: [0xc98f1c, 0xeab83a, 0xf7da7c],
    bits: [0x5a2410, 0x9c4a1c, 0xc97a3a],
    leaves: [0x1f5a1c, 0x3f8a2c, 0x7cba52],
  },
  cone: { waffle: 0xc98a3c, lines: 0x94581c, upper: [0xb8607a, 0xef9db0, 0xfbd3da], lower: [0xc9b98c, 0xf7ecc8, 0xfffaf0] },
  cup: { paper: 0xf6f1e4, sleeve: 0x9a5b2c, lid: [0x3a2418, 0x4a3022] },
});

// A flat round or long spot on a board, `turn` radians from lying along it.
function spot(faces, [u, v, out], [wide, high], colour, { turn = 0, pieces = 20 } = {}) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    on = k => {
      const [x, y] = [Math.cos((k / pieces) * TURN) * wide, Math.sin((k / pieces) * TURN) * high];
      return [u + x * cos - y * sin, v + x * sin + y * cos, out];
    };
  faces.use(SURFACE.paint, C(colour), 0.02);
  for (let k = 0; k < pieces; k += 2) faces.face([on(k), on(k + 1), [u, v, out], on(k + 2)]);
}

const STEP = 0.0007; // metres from one coat of paint to the next, so that none flickers through another

// Something round as a painter does it: its shade, itself, and the light on it.
function painted(faces, { at: [u, v, out], coat, size: [wide, high], colours: [shade, own, shine], turn }) {
  spot(faces, [u, v, out + coat * STEP], [wide, high], shade, { turn });
  spot(faces, [u, v + high * 0.08, out + (coat + 1) * STEP], [wide * 0.93, high * 0.86], own, { turn });
  spot(faces, [u - wide * 0.08, v + high * 0.38, out + (coat + 2) * STEP], [wide * 0.62, high * 0.26], shine, { turn });
}

const PAINTERS = {
  // a sausage in a bun
  roll(faces, [u, v, out], size, tones) {
    const turn = 0.32,
      along = (share, off) => [u + (share * Math.cos(turn) - off * Math.sin(turn)) * size, v + (share * Math.sin(turn) + off * Math.cos(turn)) * size, out]; // prettier-ignore
    painted(faces, { at: along(0, 0.16), coat: 1, size: [size * 0.86, size * 0.26], colours: tones.over, turn });
    painted(faces, { at: along(0, 0), coat: 4, size: [size * 1.02, size * 0.19], colours: tones.filling, turn });
    painted(faces, { at: along(0, -0.2), coat: 7, size: [size * 0.86, size * 0.24], colours: tones.under, turn });
    for (let i = 0; i < 9; i++)
      spot(faces, along(-0.72 + i * 0.18, i % 2 ? 0.08 : -0.01).with(2, out + 10 * STEP), [size * 0.13, size * 0.04], tones.sauce, { turn: turn + (i % 2 ? -0.7 : 0.7), pieces: 8 }); // prettier-ignore
  },
  // a ring of bread with salt on it
  ring(faces, [u, v, out], size, tones, board) {
    painted(faces, { at: [u, v, out], coat: 1, size: [size * 0.86, size * 0.8], colours: tones.crust });
    spot(faces, [u, v, out + 4 * STEP], [size * 0.4, size * 0.35], tones.crust[0]);
    spot(faces, [u, v - size * 0.03, out + 5 * STEP], [size * 0.36, size * 0.31], board);
    for (let i = 0; i < 14; i++)
      spot(faces, [u + Math.cos(i * 0.45) * size * (0.56 + 0.1 * (i % 3)), v + Math.sin(i * 0.45) * size * (0.52 + 0.1 * (i % 3)), out + 6 * STEP], [size * 0.03, size * 0.03], tones.salt, { pieces: 6 }); // prettier-ignore
  },
  // a dish with golden bits, rice and leaves
  plate(faces, [u, v, out], size, tones) {
    spot(faces, [u, v, out + STEP], [size, size * 0.8], tones.rim);
    spot(faces, [u, v + size * 0.02, out + 2 * STEP], [size * 0.98, size * 0.78], tones.dish);
    painted(faces, { at: [u - size * 0.36, v, out], coat: 3, size: [size * 0.42, size * 0.46], colours: tones.rice });
    for (const [i, [x, y]] of [[0.3, 0.3], [0.58, 0.08], [0.16, 0.02], [0.4, -0.12], [0.62, -0.24], [0.18, -0.3]].entries())
      painted(faces, { at: [u + size * x, v + size * y, out], coat: 6 + i * 3, size: [size * 0.2, size * 0.15], colours: tones.bits, turn: i * 1.1 }); // prettier-ignore
    for (const [i, [x, y]] of [[-0.02, 0.5], [0.14, 0.54], [-0.16, 0.52]].entries())
      painted(faces, { at: [u + size * x, v + size * y, out], coat: 24 + i * 3, size: [size * 0.17, size * 0.09], colours: tones.leaves, turn: i - 1 }); // prettier-ignore
  },
  // two balls of ice in a cone of waffle
  cone(faces, [u, v, out], size, tones) {
    const at = coat => out + coat * STEP,
      foot = [u, v - size, at(1)];
    faces.use(SURFACE.paint, C(tones.waffle), 0.02);
    faces.face([[u + size * 0.4, v + size * 0.08, at(1)], [u - size * 0.4, v + size * 0.08, at(1)], foot, foot]);
    faces.use(SURFACE.paint, C(tones.lines), 0.02);
    for (const side of [-1, 1])
      for (const share of [0.25, 0.5, 0.75]) {
        const [x, y] = [side * (0.4 - 0.8 * share) * size, v + size * 0.08];
        const reach = share * 0.92;
        faces.face([[u + x - 0.003, y, at(2)], [u + x + 0.003, y, at(2)], [u + x + side * size * 0.4 * reach - 0.003, y - size * 1.08 * (1 - share) * 0.98, at(2)], [u + x + side * size * 0.4 * reach + 0.003, y - size * 1.08 * (1 - share) * 0.98, at(2)]].reverse()); // prettier-ignore
      }
    painted(faces, { at: [u, v + size * 0.64, out], coat: 3, size: [size * 0.38, size * 0.36], colours: tones.upper });
    painted(faces, { at: [u, v + size * 0.24, out], coat: 6, size: [size * 0.44, size * 0.36], colours: tones.lower });
  },
  // a cup with a lid, steam over it
  cup(faces, [u, v, out], size, tones) {
    const at = coat => out + coat * STEP,
      band = (low, high, [narrow, wide], coat, colour) => {
        faces.use(SURFACE.paint, C(colour), 0.02);
        faces.face([[u - size * narrow, v + size * low, at(coat)], [u + size * narrow, v + size * low, at(coat)], [u - size * wide, v + size * high, at(coat)], [u + size * wide, v + size * high, at(coat)]]); // prettier-ignore
      };
    band(-0.85, 0.35, [0.34, 0.5], 1, tones.paper);
    band(-0.5, 0.08, [0.39, 0.47], 2, tones.sleeve);
    band(0.35, 0.45, [0.54, 0.54], 1, tones.lid[0]);
    band(0.45, 0.54, [0.48, 0.44], 1, tones.lid[1]);
    for (const x of [-0.2, 0, 0.2])
      spot(faces, [u + x * size, v + size * 0.78, at(1)], [size * 0.03, size * 0.15], tones.paper, { turn: -0.3 });
  },
};

/** What can be painted: a filled roll, a ring of bread, a dish, a cone of ice cream, a cup. */
export const FOOD_PICTURES = Object.freeze(Object.keys(PAINTERS));

/**
 * Paints one of them.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to, in its frame.
 * @param {string} name One of {@link FOOD_PICTURES}.
 * @param {object} picture
 * @param {number[]} picture.at `[u, v, out]`: its middle, on the face of the board.
 * @param {number} [picture.size=0.2] Half its breadth, metres.
 * @param {number} [picture.board=0xa81f1a] The board's own colour, which shows through a ring.
 * @param {Object<string, number | number[]>} [picture.tones] Other colours for some of what it shows, 0xrrggbb; three are shade, own colour and light.
 */
export function layFoodPicture(faces, name, { at, size = 0.2, board = BOARD, tones } = {}) {
  const paint = PAINTERS[name];
  if (!paint) throw new RangeError(`No such picture: "${name}". There are ${FOOD_PICTURES.join(', ')}.`);
  paint(faces, at, size, { ...TONES[name], ...tones }, board);
}
