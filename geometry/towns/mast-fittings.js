/**
 * Street furniture mounted on an existing pole. Two advertising sheets stretch between steel arms, each printed on both faces. A mobile antenna sits inside a round cover below the lights.
 * Both return the space they take up above the pavement. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { hangMastBanners, fitMastAntenna } from 'roamwright/geometry/towns/mast-fittings.js';
 *
 * const faces = new CityFaces(), post = { x: 0, y: 0, z: 0, ax: 1, az: 0, up: 10 };
 * const fair = { words: [{ text: 'FAIR', upward: true, at: 0.5, high: 0.3 }] };
 * hangMastBanners(faces, post, { left: fair, right: { ground: 0x255843 } });
 * fitMastAntenna(faces, { ...post, x: 30 });
 * ```
 *
 * @level part
 * @need printed banners clamped to a lamp post or a cylindrical antenna under its arms
 * @module
 */
import { SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { roundOutline } from '../ground/basin.js';
import { layPrint } from './printed-face.js';

const STEEL = 0x757a81,
  COVER = 0xe4e3df;

/**
 * @typedef {object} Mast
 * @property {number} x @property {number} y @property {number} z Foot of the post, metres.
 * @property {number} ax @property {number} az Unit vector along the road towards the viewer, as on a street lamp.
 * @property {number} [up=10] Height of its lights, metres.
 */

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces Its frame is changed.
 * @param {Mast} post
 * @param {object} pair
 * @param {import('./printed-face.js').Print} pair.left Print at the viewer's left, also on the left seen from behind.
 * @param {import('./printed-face.js').Print} pair.right Print at the right.
 * @param {number} [pair.wide=0.9] Width of one sheet in metres.
 * @param {number} [pair.high=2.3] Height in metres.
 * @param {number} [pair.foot=1.6] Lower rail above the ground, metres.
 * @param {number} [pair.gap=0.16] Distance from pole axis to fabric, metres.
 * @param {number} [pair.colour] Metal of the clamps and arms, sRGB.
 * @returns {{points:number[][], y0:number, y1:number}} The pair's solid.
 */
export function hangMastBanners(
  faces,
  { x, y, z, ax, az },
  { left, right, wide = 0.9, high = 2.3, foot = 1.6, gap = 0.16, colour = STEEL },
) {
  const reach = gap + wide + 0.03,
    frame = side => faces.place({ x, y: y + foot, z, ax: az * side, az: -ax * side, nx: ax * side, nz: az * side });
  frame(1);
  faces.use(SURFACE.metal, C(colour), 0.28);
  for (const v of [0, high]) {
    faces.turned(
      [0, v, 0],
      [
        [0.06, -0.036],
        [0.108, -0.036],
        [0.108, 0.036],
        [0.06, 0.036],
      ],
    );
    faces.bar([-reach, v, 0], [reach, v, 0], 0.019);
    for (const side of [-1, 1]) faces.bar([side * 0.12, v - 0.08, 0], [side * 0.12, v + 0.08, 0], 0.025);
  }
  for (const side of [-1, 1]) {
    frame(side);
    for (const hand of [-1, 1]) {
      const centre = hand * (gap + wide / 2);
      // The same shallow hollow, seen from opposite sides. Both hems meet the rails.
      layPrint(faces, hand < 0 ? left : right, {
        wide,
        high,
        cloth: true,
        pieces: [1, 6],
        at: (u, v) => [centre + u, v, 0.002 + side * 0.028 * Math.sin((Math.PI * v) / high)],
      });
    }
  }
  const points = [
    [-reach, -0.05],
    [reach, -0.05],
    [reach, 0.05],
    [-reach, 0.05],
  ].map(([a, b]) => [x + az * a + ax * b, z - ax * a + az * b]);
  return { points, y0: y + foot - 0.02, y1: y + foot + high + 0.02 };
}

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces Its frame is changed.
 * @param {Mast} post
 * @param {object} [cover]
 * @param {number} [cover.drop=0.9] Metres from lights to cap.
 * @param {number} [cover.radius=0.6] Radius of the cover in metres.
 * @param {number} [cover.high=2.5] Height in metres.
 * @param {number} [cover.colour] Paint on the cover, sRGB.
 * @returns {{points:number[][], y0:number, y1:number}} Space taken by the cover.
 */
export function fitMastAntenna(faces, { x, y, z, ax, az, up = 10 }, { drop = 0.9, radius = 0.6, high = 2.5, colour = COVER } = {}) {
  const y1 = y + up - drop,
    y0 = y1 - high;
  faces.place({ x, y: y0, z, ax, az, nx: -az, nz: ax });
  faces.use(SURFACE.paint, C(colour), 0.2);
  faces.turned(
    [0, 0, 0],
    [
      [0, 0],
      [radius - 0.04, 0],
      [radius, 0.04],
      [radius, high - 0.04],
      [radius - 0.04, high],
      [0, high],
    ],
  );
  faces.use(SURFACE.metal, C(STEEL), 0.35);
  faces.turned(
    [0, 0, 0],
    [
      [0.05, -0.08],
      [0.18, -0.08],
      [0.18, 0],
    ],
  );
  return { points: roundOutline(x, z, radius), y0, y1 };
}
