/**
 * What is printed on flags and long banners, as `layPrint` (printed-face.js) takes it: a star of five points, a crescent with its star, a seal on two halves. Colours are the caller's.
 * Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { crescentPrint, raysBadge, sealPrint } from 'roamwright/geometry/towns/flag-prints.js';
 * import { layPrint } from 'roamwright/geometry/towns/printed-face.js';
 *
 * const faces = new CityFaces(),
 *   sheet = { wide: 2.6, high: 5 };
 * faces.place({ x: 0, y: 3, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
 * layPrint(faces, crescentPrint({ ...sheet, ground: 0x1f5a3c, ink: 0xffffff }), { ...sheet, cloth: true });
 * faces.place({ x: 4, y: 3, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
 * layPrint(faces, sealPrint({ ...sheet, upper: 0x7a1f2b, lower: 0x23406e, seal: 0xf2f0ea, slant: 0.2 }), { ...sheet, cloth: true });
 * ```
 *
 * @level part
 * @need a flag with a crescent and a star, a university's banner with its seal, a star on a cloth, a badge of rays over waves
 * @module
 */

const INNER = 0.382, // a star's notches, as a share of how far its points reach
  // the shares of a crescent, all of the breadth of its disc
  // a badge of rays, in shares of its seal's radius: where a ray begins and ends and half its breadth, half the band's breadth and its height, the first wave and how far on the next
  RAYS = { near: 0.16, far: 0.52, half: 0.05, wide: 0.46, high: 0.22, under: -0.16, step: 0.14 },
  CRESCENT = { bite: 0.8, off: 0.125, star: 0.25, starOff: 0.64 };

/**
 * A star of five points as five kites that share its middle, so that each bulges everywhere.
 *
 * @param {object} o
 * @param {number[]} o.at Its middle as shares of the sheet. @param {number} o.radius How far its points reach, a share of the breadth.
 * @param {number} o.wide @param {number} o.high The sheet's metres. @param {number} o.colour sRGB.
 * @param {number} [o.turn=0] Where its first point lies, radians on from the top. @param {number} [o.over=0] How many shapes it lies on.
 * @returns {{ points: number[][], colour: number, over: number }[]}
 */
export function starShapes({ at: [x, y], radius, wide, high, colour, turn = 0, over = 0 }) {
  const put = (i, reach) => {
    const angle = turn + (i * Math.PI) / 5;
    return [x + Math.sin(angle) * radius * reach, y + (Math.cos(angle) * radius * reach * wide) / high];
  };
  return [0, 2, 4, 6, 8].map(i => ({ points: [[x, y], put(i + 1, INNER), put(i, 1), put(i - 1, INNER)], colour, over })); // prettier-ignore
}

/**
 * A crescent open to the right with a star in its opening.
 *
 * @param {object} o
 * @param {number} o.wide @param {number} o.high The sheet's metres. @param {number} o.ground @param {number} o.ink sRGB.
 * @param {number} [o.size=0.56] The crescent's breadth as a share of the sheet's. @param {number[]} [o.at=[0.42, 0.62]] The middle of its disc.
 * @returns {import('./printed-face.js').Print}
 */
export function crescentPrint({ wide, high, ground, ink, size = 0.56, at: [x, y] = [0.42, 0.62] }) {
  const { bite, off, star, starOff } = CRESCENT;
  return {
    ground,
    shapes: [
      { disc: [x, y, size / 2], colour: ink },
      { disc: [x + size * off, y, (size * bite) / 2], colour: ground, over: 1 },
      ...starShapes({ at: [x + size * starOff, y], radius: size * star, wide, high, colour: ink, turn: -Math.PI / 2, over: 2 }),
    ],
  };
}

/**
 * What a seal may bear in its middle: rays that spread upward from behind a band, and waves under it. For `badge` of `sealPrint`.
 *
 * @param {object} o
 * @param {number} o.rays @param {number} o.band @param {number} o.waves Their colours, sRGB.
 * @param {number} [o.many=7] How many rays. @param {number} [o.spread=0.24] Radians from one to the next. @param {number} [o.swell=2] How many waves.
 * @returns {{ points: number[][], colour: number }[]} Outlines about 0, 0, the seal's radius 1.
 */
export function raysBadge({ rays, band, waves, many = 7, spread = 0.24, swell = 2 }) {
  const { near, far, half, wide, high, under, step } = RAYS,
    // a bar about the middle, `top` and `foot` half as wide as its ends
    bar = (colour, y, tall, foot, top) => ({ colour, points: [[-foot, y], [foot, y], [top, y + tall], [-top, y + tall]] }), // prettier-ignore
    fan = Array.from({ length: many }, (_, i) => {
      const turn = (i - (many - 1) / 2) * spread,
        [sin, cos] = [Math.sin(turn), Math.cos(turn)];
      return { colour: rays, points: [[near, half], [far, half], [far, -half], [near, -half]].map(([reach, off]) => [sin * reach + cos * off, cos * reach - sin * off]) }; // prettier-ignore
    });
  return [
    ...fan,
    bar(band, -0.02, high, wide, wide - 0.04),
    ...Array.from({ length: swell }, (_, i) => bar(waves, under - i * step, 0.08, 0.4 - i * 0.1, 0.4 - i * 0.08)),
  ];
}

/**
 * Two halves of a cloth, one over the other, with a round seal on them: a ring, and a word in its middle, or a name written round it and a badge.
 *
 * @param {object} o
 * @param {number} o.wide @param {number} o.high The sheet's metres. @param {number} o.upper @param {number} o.lower @param {number} o.seal sRGB.
 * @param {number} [o.slant=0] How much higher, as a share of its height, the halves meet at the right. @param {number} [o.size=0.6] The seal's breadth as a share of the sheet's.
 * @param {string} [o.word=''] Across the seal, in capitals. @param {number} [o.at=0.55] The height of the seal's middle.
 * @param {string[] | null} [o.around=null] What is written round it, over its top and under it, in capitals: the seal is then pale to its middle, its letters and its rings of the colour of `ink`.
 * @param {number} [o.ink=0x3a4a78] sRGB. @param {{ points: number[][], colour: number }[]} [o.badge=[]] What it bears in its middle: outlines about 0, 0, the seal's radius 1.
 * @returns {import('./printed-face.js').Print}
 */
export function sealPrint({
  wide,
  high,
  upper,
  lower,
  seal,
  slant = 0,
  size = 0.6,
  word = '',
  at = 0.55,
  around = null,
  ink = 0x3a4a78,
  badge = [],
}) {
  const round = (share, colour, over) => ({ disc: [0.5, at, (size * share) / 2], colour, over }),
    letter = (size * wide) / Math.max(6, word.length),
    halves = { ground: lower, bands: [{ from: 0.5, to: 1 + Math.abs(slant) / 2, colour: upper, slant }] },
    words = word ? [{ text: word, at: at - letter / high / 2, high: letter, colour: around ? ink : seal }] : [];
  if (!around) return { ...halves, shapes: [round(1, seal, 0), round(0.84, lower, 1)], words };
  const [over, under] = around,
    [tall, half] = [(size * wide) / 15, size / 2],
    outlines = badge.map(({ points, colour }, i) => ({ points: points.map(([x, y]) => [0.5 + x * half, at + (y * half * wide) / high]), colour, over: 5 + i * 0.4 })); // prettier-ignore
  return {
    ...halves,
    shapes: [round(1, seal, 0), round(0.95, ink, 1), round(0.93, seal, 2), round(0.66, ink, 3), round(0.64, seal, 4), ...outlines],
    words: [
      { text: over, at, high: tall, colour: ink, round: { radius: half * 0.72 } },
      { text: under, at, high: tall, colour: ink, round: { radius: half * 0.72 + tall / wide, under: true } },
      ...words,
    ],
  };
}
