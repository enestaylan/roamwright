/**
 * The head of somebody of the cast, cut off: his own face, sculpted from his own look, its sockets empty or its eyes dull, and its hair as he wore it.
 * A nameless one, for a heap or a spike, is `severedHead` of geometry/props/remains.js.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
 * import { severHead } from 'roamwright/geometry/people/severed-head.js';
 *
 * const head = new GeometryBuilder();
 * severHead(head, { head: { preset: 'skull' }, skin: 0x6b4e35, hair: 0x7a5a3c }, { name: 'the hunter' });
 * // cut off a while ago, its eyes half open
 * severHead(new GeometryBuilder(), { skin: 0x8a7a70, hair: 0x2a2220 }, { name: 'the sailor', preset: 'long', eyes: 0x9a9a92, lips: 0x6a5550 });
 * ```
 *
 * @level whole
 * @need the severed head of a person of my own
 * @module
 */
import { Vector3 } from 'three';
import { C, TRS, plainUnitShapes } from '../builder/primitives.js';
import { bentRod } from '../props/turned.js';
import { capFn, sculptMesh } from './figure-sculpt.js';
import { HEAD_PRESETS } from './head-presets.js';
import { headFn } from './head-shape.js';

/**
 * What is usual of one, sRGB: a dried head. `preset` is the head his own is told over (geometry/people/head-presets.js), `fine` how finely it is sculpted,
 * `eyes` the colour of eyes that have not gone yet, null where the sockets are empty, `shut` how far their lids have sunk, 0 to 1, and `smile` the colour of
 * the teeth it shows, null for a shut mouth.
 */
export const SEVERED = Object.freeze({
  lips: 0x513928,
  socket: 0x140f0b,
  cut: 0x51412e,
  preset: 'skull',
  fine: 12,
  eyes: null,
  shut: 0.5,
  smile: null,
});

const shapes = plainUnitShapes(),
  faceOf = (head, preset) => headFn({ ...HEAD_PRESETS[preset], ...head }, true);

// A lid, the upper or the lower, drawn `shut` over a ball that is as large as `eye` says.
function lids(builder, eye, side, shut, color) {
  if (!shut) return;
  for (const [up, far] of [
    [1, 0.62],
    [-1, 0.38],
  ])
    // prettier-ignore
    builder.add(
      shapes.sph,
      color.map(value => value * (up > 0 ? 0.88 : 0.94)),
      TRS(side * eye.x, eye.y + eye.r * up * (1.02 - far * shut), eye.z + eye.r * 0.05, eye.r * 2.12, eye.r * 2.1 * far, eye.r * 2.12),
    );
}

/**
 * Builds one, its middle at the origin and its face to +z.
 *
 * @param {object} builder A geometry builder.
 * @param {{ head?: object, skin: number, hair: number }} look Whose it is: his `head` (geometry/people/head-shape.js), and his colours, sRGB.
 * @param {object} options `SEVERED`'s, and:
 * @param {string} options.name What the sculptures are kept under: one of each name is made once.
 */
export function severHead(builder, { head, skin, hair }, { name, ...options }) {
  const { lips, socket, cut, preset, fine, eyes, shut, smile } = { ...SEVERED, ...options },
    face = faceOf(head, preset),
    { eye, mouth } = face,
    hairline = (x, y, z) => y - 0.13 - 0.52 * z + 0.05 * Math.cos(18 * x),
    cap = capFn(1.04, 1.035, 1.05, { noise: 0.05, ahead: -0.002, lower: 0.08, margin: hairline, strands: { skull: face.skull } }),
    [hollow, tress] = [C(socket), C(hair)],
    [wide, tall, deep] = [(eye.outer - eye.inner) * 1.15, eye.r * 2.3, eye.r * 1.1];
  builder.sculpt(sculptMesh(`${name}-face`, fine, face), C(skin), C(lips));
  for (const side of [-1, 1]) {
    if (eyes === null) {
      builder.add(shapes.sph, hollow, TRS(side * eye.x, eye.y + eye.r * 0.15, eye.z + eye.r * 0.5, wide, tall, deep, side * 0.35));
      continue;
    }
    builder.add(shapes.sph, C(eyes), TRS(side * eye.x, eye.y, eye.z, eye.r * 2, eye.r * 2, eye.r * 2));
    builder.add(shapes.sph, hollow, TRS(side * eye.x, eye.y, eye.z + eye.r * 0.86, eye.r * 0.66, eye.r * 0.7, eye.r * 0.36));
    lids(builder, eye, side, shut, C(skin));
  }
  if (smile !== null) {
    // the lips drawn back from corner to corner, turned up at both ends
    const spot = new Vector3(),
      arc = Array.from({ length: 9 }, (_, i) => {
        const across = i / 4 - 1;
        face(new Vector3(across * mouth.x * 1.1, mouth.y + 0.0085 * across * across, 0.1).normalize(), spot);
        return [across * mouth.x * 1.05, mouth.y + 0.0085 * across * across, spot.z + 0.0012];
      });
    bentRod(builder, arc, { thick: 0.004, wide: 0.0085, across: [0, 1, 0], sides: 6 }, C(smile));
  }
  builder.sculpt(sculptMesh(`${name}-hair`, 5, cap), tress, tress, (x, y, z) => hairline(x, y, z) < 0);
  builder.add(shapes.cyl16, C(cut), TRS(0, -0.105, -0.013, 0.076, 0.026, 0.067));
}

/**
 * The lids of the same head shut, for one that still blinks (`createBlinkingHead`, rendering/people/blinking-head.js).
 *
 * @param {object} builder
 * @param {{ head?: object, skin: number }} look As `severHead` takes it.
 * @param {{ preset?: string }} [options]
 */
export function severedLids(builder, { head, skin }, { preset = SEVERED.preset } = {}) {
  const { eye } = faceOf(head, preset);
  for (const side of [-1, 1]) lids(builder, eye, side, 1, C(skin));
}
