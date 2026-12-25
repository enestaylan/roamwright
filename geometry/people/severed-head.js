/**
 * The head of somebody of the cast, cut off: his own face, sculpted from his own look, its sockets empty and its hair as he wore it.
 * A nameless one, for a heap or a spike, is `severedHead` of geometry/props/remains.js.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
 * import { severHead } from 'roamwright/geometry/people/severed-head.js';
 *
 * const head = new GeometryBuilder();
 * severHead(head, { head: { preset: 'skull' }, skin: 0x6b4e35, hair: 0x7a5a3c }, { name: 'the hunter' });
 * ```
 *
 * @level whole
 * @need the severed head of a person of my own
 * @module
 */
import { C, TRS, plainUnitShapes } from '../builder/primitives.js';
import { capFn, sculptMesh } from './figure-sculpt.js';
import { HEAD_PRESETS } from './head-presets.js';
import { headFn } from './head-shape.js';

/** What is usual of one, sRGB: a dried head. `preset` is the head his own is told over (geometry/people/head-presets.js), `fine` how finely it is sculpted. */
export const SEVERED = Object.freeze({ lips: 0x513928, socket: 0x140f0b, cut: 0x51412e, preset: 'skull', fine: 12 });

/**
 * Builds one, its middle at the origin and its face to +z.
 *
 * @param {object} builder A geometry builder.
 * @param {{ head?: object, skin: number, hair: number }} look Whose it is: his `head` (geometry/people/head-shape.js), and his colours, sRGB.
 * @param {object} options `SEVERED`'s, and:
 * @param {string} options.name What the sculptures are kept under: one of each name is made once.
 */
export function severHead(builder, { head, skin, hair }, { name, ...options }) {
  const { lips, socket, cut, preset, fine } = { ...SEVERED, ...options },
    shapes = plainUnitShapes(),
    face = headFn({ ...HEAD_PRESETS[preset], ...head }, true),
    { eye } = face,
    hairline = (x, y, z) => y - 0.13 - 0.52 * z + 0.05 * Math.cos(18 * x),
    cap = capFn(1.04, 1.035, 1.05, { noise: 0.05, ahead: -0.002, lower: 0.08, margin: hairline, strands: { skull: face.skull } }),
    [hollow, tress] = [C(socket), C(hair)],
    [wide, tall, deep] = [(eye.outer - eye.inner) * 1.15, eye.r * 2.3, eye.r * 1.1];
  builder.sculpt(sculptMesh(`${name}-face`, fine, face), C(skin), C(lips));
  for (const side of [-1, 1])
    builder.add(shapes.sph, hollow, TRS(side * eye.x, eye.y + eye.r * 0.15, eye.z + eye.r * 0.5, wide, tall, deep, side * 0.35));
  builder.sculpt(sculptMesh(`${name}-hair`, 5, cap), tress, tress, (x, y, z) => hairline(x, y, z) < 0);
  builder.add(shapes.cyl16, C(cut), TRS(0, -0.105, -0.013, 0.076, 0.026, 0.067));
}
