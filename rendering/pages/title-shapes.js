/**
 * The few strokes that a title's town is drawn with: a shape by its corners, a box, an oval, and the light and the shade laid over one. Each
 * fills with a colour or a gradient; the pen is a canvas's 2D context.
 *
 * @level page
 * @module
 */

/** Once round, radians. */
export const TURN = Math.PI * 2;

/** Something between the least and the most, by chance. @param {() => number} rng @param {readonly [number, number]} range @returns {number} */
export const between = (rng, [least, most]) => least + rng() * (most - least);

/** One of a list, by chance. @param {() => number} rng @param {ReadonlyArray<any>} list @returns {any} */
export const pick = (rng, list) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];

/**
 * Fills a closed shape.
 *
 * @param {CanvasRenderingContext2D} pen
 * @param {ReadonlyArray<readonly [number, number]>} corners One after another, `[x, y]`, pixels.
 * @param {string | CanvasGradient} colour
 */
export function shape(pen, corners, colour) {
  pen.fillStyle = colour;
  pen.beginPath();
  corners.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  pen.closePath();
  pen.fill();
}

/**
 * Fills a box that stands upright.
 *
 * @param {CanvasRenderingContext2D} pen
 * @param {readonly [number, number, number, number]} place Its left edge, its top, its width and its height, pixels.
 * @param {string | CanvasGradient} colour
 */
export function rect(pen, place, colour) {
  pen.fillStyle = colour;
  pen.fillRect(...place);
}

/**
 * Fills an oval, or a part of one.
 *
 * @param {CanvasRenderingContext2D} pen
 * @param {readonly [number, number, number, number]} place Its middle, across and down, half its width and half its height, pixels.
 * @param {string | CanvasGradient} colour
 * @param {readonly [number, number]} [part=[0, TURN]] Where it begins and ends, radians clockwise from the right.
 */
export function round(pen, place, colour, part = [0, TURN]) {
  pen.fillStyle = colour;
  const [x, y, across, down] = place;
  pen.beginPath();
  pen.ellipse(x, y, across, down, 0, ...part);
  pen.fill();
}

/**
 * Lays the light on the left of what stands between two places and the shade on its right, over what is drawn there.
 *
 * @param {CanvasRenderingContext2D} pen
 * @param {ReadonlyArray<readonly [number, number]>} corners The shape that is lit.
 * @param {{ lit: string, shade: string }} light The two colours, mostly transparent.
 * @param {readonly [number, number]} sides Where it is lightest and where it is darkest, across.
 */
export function modelled(pen, corners, { lit, shade }, [left, right]) {
  const across = pen.createLinearGradient(left, 0, right, 0);
  across.addColorStop(0, lit);
  across.addColorStop(0.42, 'transparent');
  across.addColorStop(1, shade);
  shape(pen, corners, across);
}

/** The corners of a box. @param {number} x @param {number} y Its top. @param {number} wide @param {number} high @returns {Array<[number, number]>} */
export const box = (x, y, wide, high) => [
  [x, y],
  [x + wide, y],
  [x + wide, y + high],
  [x, y + high],
];
