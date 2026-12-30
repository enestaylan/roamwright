/**
 * A porch under a gable: two slopes of sheet or tiles on a frame of square box beams, its front open but for the two sloping beams, the one across under them, and upright bars or slats parallel to the roof. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { layGablePorch } from 'roamwright/geometry/premises/gable-porch.js';
 *
 * const faces = new CityFaces(),
 *   porch = layGablePorch({ from: [4, 11], to: [4, 0], deep: 4, under: 3, rise: 1.8, colour: 0xe0a91f });
 * porch.build(faces);
 * porch.name; // the middle of the beam across, where letters stand
 * ```
 *
 * @level part
 * @need a gabled porch before a shop, a station or a village hall
 * @module
 */
import { OPEN_SKY, SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { cleanOutline } from '../../math/plane/polygon-cut.js';

const SHEET = Object.freeze({ surface: 'metal', colour: 0xd9d2b4, wear: 0.35 });

const SLEEVE = { surface: 'concrete', colour: 0x9d9a92, wear: 0.6 };

/**
 * @param {object} porch
 * @param {number[]} porch.from `[x, z]`, the left end of its front as seen from outside. @param {number[]} porch.to The right one.
 * @param {number} porch.deep How far it goes back to the house, metres.
 * @param {number} [porch.y=0] The level its posts stand on. @param {number} [porch.under=3] How high the beam across is over that. @param {number} [porch.rise=1.6] Climb of each slope from eave to ridge.
 * @param {number} [porch.heel=0] Raise the slopes this far above the beam across, with a short upright at either end.
 * @param {number} [porch.slats=0] Narrow bars parallel to each slope in the raised front. @param {number} [porch.postColour] sRGB of the posts, otherwise that of the beams.
 * @param {number} [porch.beam=0.3] How thick the beams are. @param {number} [porch.eave=0.4] How far the slopes stand out on both sides.
 * @param {number} [porch.bars=9] Upright bars between the beam across and the slopes. @param {number} [porch.frames=3] How many pairs of sloping beams one sees from under it.
 * @param {number[]} [porch.posts=[0, 1]] Where along the front posts stand, 0 to 1. @param {number} [porch.base=0.3] How high the sleeve of concrete round each foot is.
 * @param {string} [porch.surface='metal'] Of the beams. @param {number} [porch.colour] sRGB. @param {number} [porch.wear=0.3]
 * @param {{ surface?: string, colour?: number, wear?: number }} [porch.roof]
 * @returns {{ solids: { points: number[][], y0: number, y1: number, floor?: boolean }[], name: number[], build: (faces: import('../builder/city-surface.js').CityFaces) => void }} `name` is `[x, y, z]`.
 */
export function layGablePorch(porch) {
  const { from, to, deep, y = 0, under = 3, rise = 1.6, beam = 0.3, eave = 0.4, bars = 9, frames = 3, posts = [0, 1], base = 0.3 } = porch,
    { surface = 'metal', colour = 0xd9a520, wear = 0.3, heel = 0, slats = 0, postColour = colour } = porch,
    roof = { ...SHEET, ...porch.roof },
    { frame, length } = wallFrame(from, to, y),
    half = beam / 2,
    middle = length / 2,
    at = (u, out) => [from[0] + frame.ax * u + frame.nx * out, from[1] + frame.az * u + frame.nz * out],
    // the underside of the slopes over a place along the front
    over = u => under + beam + heel + rise * (1 - Math.abs(u - middle) / middle),
    square = (u, out, half) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => at(u + a * half, out + b * half)), // prettier-ignore
    stands = posts.map(share => half + share * (length - beam)),
    paint = (faces, look) => faces.use(SURFACE[look.surface], C(look.colour), look.wear, 11);
  return {
    name: [...at(middle, 0.01)].toSpliced(1, 0, y + under + half),
    solids: [
      ...stands.map(u => ({ points: cleanOutline(square(u, -half, half)), y0: y, y1: y + under })),
      {
        points: cleanOutline([at(-eave, 0), at(length + eave, 0), at(length + eave, -deep), at(-eave, -deep)]),
        y0: y + under,
        y1: y + under + beam,
      },
    ],
    build(faces) {
      faces.place(frame, OPEN_SKY);
      paint(faces, { surface, colour: postColour, wear });
      for (const u of stands) faces.bar([u, 0, -half], [u, under, -half], half);
      if (base > 0) {
        paint(faces, SLEEVE);
        for (const u of stands) faces.bar([u, -0.3, -half], [u, base, -half], half + 0.06);
      }
      paint(faces, { surface, colour, wear });
      // the frames, one behind another: a beam across and two that slope
      for (let i = 0; i < frames; i++) {
        const out = -half - ((deep - beam) * i) / Math.max(1, frames - 1);
        faces.bar([-eave, under + half, out], [length + eave, under + half, out], half);
        if (heel > 0) for (const u of [half, length - half]) faces.bar([u, under + beam, out], [u, over(u) - half, out], half);
        for (const [u0, u1] of [
          [-eave, middle],
          [middle, length + eave],
        ])
          // prettier-ignore
          faces.bar([u0, over(u0) - half, out], [u1, over(u1) - half, out], half * 0.92);
      }
      // Stop the infill at the end uprights and leave daylight between the slats.
      const pitch = (heel - beam) / (slats + 1);
      if (pitch > 0) {
        const radius = Math.min(half * 0.5, pitch * 0.32);
        for (let i = 1; i <= slats; i++) {
          const drop = beam + i * pitch;
          for (const u of [half, length - half]) faces.bar([u, over(u) - drop, -half], [middle, over(middle) - drop, -half], radius);
        }
      }
      for (let i = 1; i <= bars; i++) {
        const u = (length * i) / (bars + 1);
        faces.bar([u, under + beam, -half], [u, over(u) - beam * 0.8, -half], 0.03);
      }
      // the slopes and their edges, a sheet thick
      paint(faces, roof);
      const out = 0.3,
        thick = 0.05;
      for (const [u0, u1] of [
        [-eave - 0.1, middle],
        [middle, length + eave + 0.1],
      ]) {
        // prettier-ignore
        const [v0, v1] = [over(u0), over(u1)],
          run = Math.hypot(u1 - u0, v1 - v0),
          corners = lift => [[u0, v0 + lift, out], [u1, v1 + lift, out], [u0, v0 + lift, -deep], [u1, v1 + lift, -deep]], // prettier-ignore
          along = [[0, 0], [0, run], [deep + out, 0], [deep + out, run]], // prettier-ignore
          [a, b, c, d] = corners(thick),
          [e, f, g, h] = corners(0);
        faces.face([a, b, c, d], along);
        faces.face([f, e, h, g], along);
        faces.face([e, f, a, b]);
        const [low, high] = u0 < 0 ? [[g, e], [c, a]] : [[f, h], [b, d]]; // prettier-ignore
        faces.face([...low, ...high]);
      }
    },
  };
}
