/**
 * The face of a gallery floor or of a dropped ceiling, with a moulding, blind lights in metal frames
 * and slots for return air. The wall behind them is solid. Worker-safe.
 *
 * ```js
 * import { CityFaces, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
 * import { trimFascia } from 'roamwright/geometry/premises/gallery-trim.js';
 *
 * const faces = new CityFaces();
 * faces.place(wallFrame([0, 0], [18, 0], 0).frame);
 * trimFascia(faces, [0, 6], [3, 4]);
 * trimFascia(faces, [6, 12], [3, 4], { every: 2, square: 0.4, vents: true });
 * trimFascia(faces, [12, 18], [3, 4], { square: 0, vents: true, trim: 0x827665 });
 * ```
 *
 * @level part
 * @need a moulding and framed lights along the face of a gallery or the edge of a ceiling
 * @module
 */
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { layBoard } from '../builder/city-tube.js';

const TRIM = 0xd9d5cb,
  FRAME = 0xbab9b3,
  DARK = 0x292b30;

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces In the wall frame, facing into the hall.
 * @param {number[]} across The [start, end] distances along the wall in metres.
 * @param {number[]} up The [low, high] edges in the frame in metres.
 * @param {object} [look]
 * @param {number} [look.every=3] Approximate pitch in metres, at least 0.1. Whole bays fit the wall.
 * @param {number} [look.square=0.46] Outside of a four-pane light in metres, zero for none.
 * @param {boolean} [look.vents=false] Slots between the lights, or in their place.
 * @param {number} [look.trim] Paint of the moulding, sRGB.
 * @param {number} [look.frame] Metal of the frame and grille, sRGB.
 * @param {number} [look.dark] Backing behind the bars, sRGB.
 */
export function trimFascia(
  faces,
  [start, end],
  [low, high],
  { every = 3, square = 0.46, vents = false, trim = TRIM, frame = FRAME, dark = DARK } = {},
) {
  if (!(every >= 0.1 && Number.isFinite(every) && square >= 0 && Number.isFinite(square)))
    throw new RangeError('A fascia needs a pitch of at least 0.1 m and a nonnegative light size');
  const wide = end - start,
    height = high - low;
  if (wide < 0.2 || height < 0.16) return;
  // Stop short at returns so adjacent mouldings cannot share a top face.
  faces.use(SURFACE.paint, C(trim), 0.12);
  layBoard(faces, [start + 0.065, end - 0.065], [low + 0.02, low + 0.11], [0, 0.06], { round: 0.012 });
  const count = Math.max(1, Math.round(wide / every)),
    pitch = wide / count,
    centre = (low + 0.12 + high) / 2,
    half = Math.min(square, height - 0.2, pitch * 0.5) / 2,
    metal = C(frame),
    backing = C(dark);
  if (half >= 0.09)
    for (let i = 0; i < count; i++) {
      const x = start + (i + 0.5) * pitch,
        edge = half * 0.82,
        bar = half * 0.04,
        rim = [0, 0.048];
      faces.use(SURFACE.panel, backing, 0.05);
      faces.panel(x - edge, centre - edge, x + edge, centre + edge, 0.012);
      faces.use(SURFACE.metal, metal, 0.15);
      for (const [from, to] of [
        [-half, -edge],
        [-bar, bar],
        [edge, half],
      ]) {
        faces.slab([x + from, x + to], [centre - edge, centre + edge], rim, SIDE.front + SIDE.left + SIDE.right);
        const segments =
          from === -bar
            ? [
                [-edge, -bar],
                [bar, edge],
              ]
            : [[-half, half]];
        for (const [u, v] of segments)
          faces.slab(
            [x + u, x + v],
            [centre + from, centre + to],
            rim,
            SIDE.front + SIDE.top + SIDE.bottom + (from === -bar ? 0 : SIDE.left + SIDE.right),
          );
      }
    }
  if (!vents || height < 0.35 || pitch < 0.8) return;
  const span = Math.min(0.38, pitch * 0.19);
  for (let i = half >= 0.09 ? 1 : 0.5; i < count; i++) {
    const x = start + i * pitch;
    faces.use(SURFACE.panel, backing, 0.15);
    faces.panel(x - span, centre - 0.068, x + span, centre + 0.068, 0.012);
    faces.use(SURFACE.metal, metal, 0.2);
    for (const dy of [-0.065, 0, 0.065])
      faces.slab([x - span, x + span], [centre + dy - 0.007, centre + dy + 0.007], [0, 0.032], SIDE.all - SIDE.back);
  }
}
