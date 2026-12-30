/**
 * What the people of a street put out for one another and for its animals: a point for what is used again, a bin for each kind with its slot and its words, and a small wooden house for the cats or
 * the dogs that live there, with two bowls before it. Kinds of `buildFitting`. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { RECYCLED } from 'roamwright/geometry/towns/kind-things.js';
 * import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
 *
 * const faces = new CityFaces(),
 *   at = { y: 0, z: 0, ax: 1, az: 0, pick: 0.4 };
 * buildFitting(faces, { ...at, kind: 'recyclingPoint', x: 0 });
 * buildFitting(faces, { ...at, kind: 'recyclingPoint', x: 4, bins: [...RECYCLED, { name: 'BATTERIES', colour: 0xb04a2c, slot: 'round' }] });
 * buildFitting(faces, { ...at, kind: 'animalHut', x: 7 });
 * ```
 *
 * @level part
 * @need recycling bins in several colours, a wooden hut and bowls for street cats and dogs
 * @module
 */
import { layRound } from '../builder/city-round.js';
import { layPlate, softBox } from '../builder/city-soft.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { layPrint } from './printed-face.js';

const TINTS = {
    slot: 0x15181a,
    label: 0xf0efe8,
    ink: 0x20262a,
    frame: 0x55595b,
    plinth: 0x8f8d86,
    felt: 0x4a4d4c,
    straw: 0xb79a5c,
    water: 0x51626a,
    food: 0x6e4a2c,
    bowl: 0xa4a8a9,
  },
  UP = [0, 1, 0];

/** The bins of a recycling point unless a row tells others: `name` and `more` are its words, `slot` is `flat` for paper or `round` for bottles. */
export const RECYCLED = Object.freeze([
  { name: 'KAĞIT', more: 'PAPER', colour: 0x2a62a8, slot: 'flat' },
  { name: 'PLASTİK', more: 'PLASTIC', colour: 0xd9ac1e, slot: 'round' },
  { name: 'CAM', more: 'GLASS', colour: 0x35784a, slot: 'round' },
]);

/**
 * Each by its kind, for {@link geometry/towns/street-fittings!buildFitting}; the frame stands at its middle and looks out of its front.
 *
 * @type {Record<string, (faces: import('../builder/city-surface.js').CityFaces, row: object) => void>}
 */
export const KIND_THINGS = Object.freeze({
  /** Bins side by side on one plinth: `bins` as {@link RECYCLED}, `each` how wide one is, `high` and `deep`, metres. */
  recyclingPoint(faces, { bins = RECYCLED, each = 0.62, high = 1.32, deep = 0.6 }) {
    const long = bins.length * each,
      [foot, front] = [0.08, deep / 2];
    faces.use(SURFACE.concrete, C(TINTS.plinth), 0.6);
    softBox(faces, { wide: long + 0.14, deep: deep + 0.14, to: foot, round: 0.03 });
    bins.forEach(({ name, more = '', colour, slot = 'round' }, i) => {
      const u = (i + 0.5) * each - long / 2,
        half = each / 2 - 0.02,
        head = high - 0.12;
      faces.use(SURFACE.paint, C(colour), 0.35);
      faces.slab([u - half, u + half], [foot, head], [-front, front], SIDE.all - SIDE.bottom - SIDE.top);
      // its lid falls to the front, so that nothing lies on it
      const lid = [[-half, high, -front], [half, high, -front], [half, head, front + 0.03], [-half, head, front + 0.03]].map(([x, v, out]) => [u + x, v, out]), // prettier-ignore
        [a, b, c, d] = lid;
      layPlate(faces, [d, c, b, a]);
      // and the walls under its slope
      const [left, right] = [u - half, u + half];
      layPlate(faces, [[right, head, front], [right, head, -front], [right, high, -front]]); // prettier-ignore
      layPlate(faces, [[left, head, -front], [left, head, front], [left, high, -front]]); // prettier-ignore
      layPlate(faces, [[right, head, -front], [left, head, -front], [left, high, -front], [right, high, -front]]); // prettier-ignore
      faces.use(SURFACE.paint, C(TINTS.slot), 0.1);
      if (slot === 'flat') faces.panel(u - half * 0.7, head - 0.24, u + half * 0.7, head - 0.17, front + 0.003);
      else layRound(faces, [u, head - 0.2, front], [0, 0, 1], [[0.095, 0], [0.095, 0.012], [0.08, 0.012], [0.078, 0.004], [1e-3, 0.004]], 14); // prettier-ignore
      layPrint(
        faces,
        {
          ground: TINTS.label,
          words: [
            { text: name, at: more ? 0.5 : 0.32, high: 0.085, colour: TINTS.ink },
            ...(more ? [{ text: more, at: 0.18, high: 0.05, colour: TINTS.ink }] : []),
          ],
        },
        { wide: half * 1.7, high: 0.24, at: (x, y) => [u + x, 0.6 + y, front + 0.004] },
      );
      faces.use(SURFACE.steel, C(TINTS.frame), 0.4);
      faces.slab([u + half - 0.09, u + half - 0.06], [0.42, 0.52], [front, front + 0.02], SIDE.noBack);
    });
  },
  /** A small house of boards on four feet under a roof of felt, straw in it, a bowl of water and one of food before it: `wide`, `deep`, `high` at its eaves, metres, `colour` of its boards, `roof` of its felt. */
  animalHut(faces, { wide = 0.7, deep = 0.55, high = 0.42, colour = 0x8a5f3a, roof = TINTS.felt }) {
    const [half, back, foot, ridge] = [wide / 2, deep / 2, 0.08, high + wide * 0.3],
      [door, top] = [wide * 0.2, high - 0.06],
      wood = (by = 0) => faces.use(SURFACE.wood, C(colour), 0.55 + by);
    wood(0.1);
    for (const u of [-1, 1]) for (const out of [-1, 1]) faces.slab([u * (half - 0.05) - 0.025, u * (half - 0.05) + 0.025], [0, foot], [out * (back - 0.05) - 0.025, out * (back - 0.05) + 0.025], SIDE.all); // prettier-ignore
    wood();
    faces.slab([-half, half], [foot, foot + 0.02], [-back, back], SIDE.all);
    faces.slab([-half, -half + 0.018], [foot + 0.02, high], [-back, back], SIDE.all);
    faces.slab([half - 0.018, half], [foot + 0.02, high], [-back, back], SIDE.all);
    // its gables, seen from both sides, the one in front round its door
    const board = (points, out) => {
      layPlate(faces, points.map(([u, v]) => [u, v, out])); // prettier-ignore
      layPlate(faces, points.map(([u, v]) => [u, v, out - 0.018]).reverse()); // prettier-ignore
    };
    board([[-half, foot + 0.02], [half, foot + 0.02], [half, high], [0, ridge], [-half, high]], -back + 0.018); // prettier-ignore
    for (const [from, to] of [[-half, -door], [door, half]]) board([[from, foot + 0.02], [to, foot + 0.02], [to, top], [from, top]], back); // prettier-ignore
    board([[-half, top], [half, top], [half, high], [0, ridge], [-half, high]], back); // prettier-ignore
    faces.use(SURFACE.soil, C(TINTS.straw), 0.3);
    faces.slab([-half + 0.02, half - 0.02], [foot + 0.02, foot + 0.06], [-back + 0.02, back - 0.03], SIDE.top + SIDE.front);
    faces.use(SURFACE.felt, C(roof), 0.5);
    const [eave, low, from, to, thick] = [half + 0.07, high - 0.07 * ((ridge - high) / half), -back - 0.06, back + 0.08, 0.02];
    for (const side of [-1, 1]) {
      const at = (share, out, lift) => [side * eave * share, ridge + 0.004 + (low - ridge) * share + lift, out],
        rim = side > 0 ? [[1, to], [1, from], [0, from], [0, to]] : [[1, from], [1, to], [0, to], [0, from]], // prettier-ignore
        upper = rim.map(([share, out]) => at(share, out, thick)),
        under = rim.map(([share, out]) => at(share, out, 0));
      layPlate(faces, upper);
      layPlate(faces, [...under].reverse());
      for (const [a, b] of [[0, 1], [side > 0 ? 3 : 1, side > 0 ? 0 : 2], [side > 0 ? 1 : 3, side > 0 ? 2 : 0]]) faces.face([under[a], under[b], upper[a], upper[b]]); // prettier-ignore
    }
    for (const [u, stuff] of [[-0.16, 'water'], [0.13, 'food']]) {
      const at = [u, 0, back + 0.26];
      faces.use(SURFACE.steel, C(TINTS.bowl), 0.4);
      layRound(faces, at, UP, [[0.085, 0], [0.095, 0.045], [0.088, 0.045], [0.076, 0.012]], 14); // prettier-ignore
      faces.use(SURFACE.paint, C(TINTS[stuff]), stuff === 'water' ? 0 : 0.6);
      layRound(faces, at, UP, [[0.084, 0.032], [1e-3, stuff === 'water' ? 0.032 : 0.04]], 14); // prettier-ignore
    }
  },
}); // prettier-ignore
