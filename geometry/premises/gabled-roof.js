/**
 * A roof with two slopes and a gable at each end, over a long plain part of a building: a school, a hall, a barn, a shed. Its ridge runs the longer way unless told otherwise; it may be of sheet with raised
 * seams, each of its slopes in a colour of its own. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces(),
 *   roof = { slope: 0.3, eave: 0.6, surface: 'metal', colour: [0xc3bcb2, 0xe7d9c9], seams: 0.5, gable: { surface: 'render', colour: 0xe4ddcf } };
 * gabledRoof(faces, [[0, 0], [34, 0], [34, -13], [0, -13]], { top: 6, roof }); // its corners counter-clockwise from above
 * ```
 *
 * @level part
 * @need a roof with a gable at both ends over a school, a hall or a shed, of tiles or of sheet with seams
 * @module
 */
import { OPEN_SKY, SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { roofSpan } from './roof-span.js';

const EDGE = 0.16, // metres its edge is high
  SEAM = 0.022, // half of a seam
  USUAL = { slope: 0.35, eave: 0.5, surface: 'pantiles', colour: 0xa9573c, wear: 0.4, seams: 0 };

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame is changed.
 * @param {number[][]} outline Four corners of a right angle each, `[x, z]` metres, counter-clockwise from above.
 * @param {object} o
 * @param {number} o.top The height of the walls, metres.
 * @param {{ slope?: number, rise?: number, along?: number[], eave?: number, verge?: number, surface?: string, colour?: number | number[], wear?: number, seams?: number, soffit?: object, gable?: object }} o.roof `slope`, metres up
 *   in a metre, or give `rise` in metres to the ridge. `along` turns the ridge towards `[x, z]`. `eave`, how far it hangs over the long walls and `verge` over the gables, 0.6 of it unless told; `colour`, sRGB, or one for each slope; `seams`, metres from one raised seam of sheet
 *   to the next; `soffit` and `gable`, the `surface`, `colour` and `wear` of its underside and of the walls in its gables.
 * @returns {{ ridge: number }} The height of its ridge.
 */
export function gabledRoof(faces, outline, { top, roof }) {
  const { eave, verge = eave * 0.6, surface, colour, wear, seams, soffit = {}, gable = {} } = { ...USUAL, ...roof },
    { corners, long, wide } = roofSpan(outline, roof.along),
    slope = roof.rise == null ? (roof.slope ?? USUAL.slope) : (2 * roof.rise) / wide,
    ridge = top + (slope * wide) / 2,
    low = top - slope * eave,
    colours = [colour].flat(),
    dress = ({ surface: stuff = 'render', colour: tone = 0xe4ddcf, wear: worn = 0.4 }) => faces.use(SURFACE[stuff], C(tone), worn);
  // each slope from its own long wall: along the wall, up the roof
  for (const half of [0, 1]) {
    const { frame } = wallFrame(corners[half * 2], corners[(half * 2 + 1) % 4], 0),
      [begins, ends] = [-verge, long + verge],
      inner = -wide / 2,
      steep = Math.hypot(1, slope) * (wide / 2 + eave),
      tone = C(colours[half % colours.length]);
    faces.place(frame, OPEN_SKY);
    faces.use(SURFACE[surface], tone, wear);
    faces.face([[begins, low, eave], [ends, low, eave], [begins, ridge, inner], [ends, ridge, inner]], [[begins, 0], [ends, 0], [begins, steep], [ends, steep]]); // prettier-ignore
    if (seams)
      for (let i = 0, count = Math.max(1, Math.round((ends - begins) / seams)); i <= count; i++) {
        const along = begins + SEAM + ((ends - begins - 2 * SEAM) * i) / count;
        faces.bar([along, low + SEAM, eave], [along, ridge + SEAM, inner], SEAM);
      }
    // its edge over the long wall, and what is seen from under it
    dress({ colour: colours[half % colours.length], surface, wear, ...soffit });
    faces.face([[begins, low - EDGE, eave], [ends, low - EDGE, eave], [begins, low, eave], [ends, low, eave]]); // prettier-ignore
    faces.face([[begins, ridge - EDGE, inner], [ends, ridge - EDGE, inner], [begins, low - EDGE, eave], [ends, low - EDGE, eave]]); // prettier-ignore
    for (const at of [begins, ends]) {
      const rise = [[at, low - EDGE, eave], [at, ridge - EDGE, inner], [at, low, eave], [at, ridge, inner]]; // prettier-ignore
      faces.face(at === ends ? rise : [rise[1], rise[0], rise[3], rise[2]]);
    }
  }
  dress(gable);
  for (const end of [1, 3]) {
    faces.place(wallFrame(corners[end], corners[(end + 1) % 4], 0).frame, OPEN_SKY);
    faces.face([[0, top - 0.02, 0], [wide, top - 0.02, 0], [wide / 2, ridge - EDGE / 2, 0], [wide / 2, ridge - EDGE / 2, 0]]); // prettier-ignore
  }
  return { ridge };
}
