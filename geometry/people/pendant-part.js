/**
 * A pendant: a small picture in relief on a loop, for a chain round somebody's neck, a key ring or a jeweller's tray. The head of an eagle, a leaf, a sun, a drop and
 * a plain disc are the engine's; any other is drawn in strokes of your own (geometry/shapes/drawn-relief.js).
 *
 * ```js
 * const into = new GeometryBuilder();
 * pendant(into, { form: 'eagle', metal: 0xb9bcc0, dark: 0.8 }); // of old silver, 28 mm high
 * pendant(into, { form: 'sun', high: 0.034, deep: 0.003, metal: 0xc9a13b, dark: 0.3 }); // broad and thin, of gold
 * pendant(into, { form: 'leaf', high: 0.05, wide: 0.7, looks: 'left', metal: { color: 0x8a5a34, of: 'iron' } }); // long, of copper
 * pendant(into, { strokes: [{ line: [[0, 0], [0, 1]], wide: [0.2, 0.05], high: 0.15 }] }); // one stroke of one's own
 * ```
 *
 * Somebody wears one on a chain by the word `pendant` of their look (geometry/people/neck-chain.js).
 *
 * @level part
 * @need a pendant, a charm or an amulet on a chain round somebody's neck, or on a table
 * @module
 */
import { Matrix4 } from 'three';
import { CREASED, PLAIN } from '../bodies/garment-tags.js';
import { definePart, inFrame, jointAt } from '../builder/assemble.js';
import { paint } from '../builder/stuff.js';
import { drawRelief } from '../shapes/drawn-relief.js';
import { linkShape, ringAt } from '../shapes/chain-links.js';

const FINE = [90, 30, 12], // squares of the relief's net to its height: in a hand, across a room, far off
  LOOP = 0.3, // the thickness of the loop's bar, over its own radius
  PLATE = 0.3, // of its depth, what its edge has
  // places round a ring, and the same with the first of them last again
  round = (count, make) => {
    const ring = ringed(count, make);
    return [...ring, ring[0]];
  },
  ringed = (count, make) => Array.from({ length: count }, (_, i) => make((i / count + 0.25) * Math.PI * 2, i));

// A row of feathers side by side from one root to another, all running down and back: [x, y, how long, how far their tips lean back].
const feathers = (count, [from, to], { lift, wide }) =>
  Array.from({ length: count }, (_, i) => {
    const [x, y, long, lean] = from.map((v, k) => v + ((to[k] - v) * i) / (count - 1)),
      at = t => [x + lean * t + 0.02 * Math.sin(Math.PI * t), y - long * t];
    return {
      line: [0, 0.35, 0.7, 1].map(at),
      wide: [wide * 0.8, wide, wide * 0.8, 0.004],
      high: [0.02, 0.05, 0.06, 0.04],
      lift,
      flat: 0.55,
    };
  });

/*
 * An eagle's head from the side, looking to -x: a smooth crown, a round eye under a heavy brow, a hooked beak that is shut, and from the cheek and the nape four
 * rows of long feathers that run down and back to a ragged point. The lowest row lies deepest, so that each covers the roots of the one under it.
 */
const eagle = () => [
  { line: [[0.03, 0.74], [0.14, 0.5], [0.2, 0.3]], wide: [0.17, 0.18, 0.08], high: [0.05, 0.03, 0.02] },
  ...feathers(3, [[0.05, 0.36, 0.3, 0.12], [0.2, 0.36, 0.33, 0.0]], { lift: 0, wide: 0.04 }),
  ...feathers(5, [[-0.03, 0.45, 0.24, 0.13], [0.275, 0.43, 0.31, -0.04]], { lift: 0.035, wide: 0.036 }),
  ...feathers(6, [[-0.075, 0.55, 0.22, 0.1], [0.32, 0.57, 0.28, 0.01]], { lift: 0.07, wide: 0.037 }),
  ...feathers(5, [[-0.055, 0.65, 0.21, 0.08], [0.27, 0.69, 0.25, 0.06]], { lift: 0.105, wide: 0.037 }),
  ...feathers(5, [[-0.075, 0.71, 0.15, 0.03], [0.2, 0.8, 0.22, 0.1]], { lift: 0.14, wide: 0.032 }),
  // the crown and the cheek, smooth
  { line: [[-0.16, 0.8], [-0.03, 0.845], [0.12, 0.82]], wide: [0.1, 0.13, 0.075], high: [0.12, 0.13, 0.08], lift: 0.06, flat: 0.8 },
  { line: [[-0.13, 0.75], [-0.08, 0.7]], wide: [0.09, 0.07], high: 0.13, lift: 0.05 },
  // the beak, shut: the lower half lies against the hooked one, with a line between them
  { line: [[-0.15, 0.7], [-0.25, 0.69], [-0.31, 0.67]], wide: [0.05, 0.042, 0.02], high: [0.12, 0.09, 0.05], lift: 0.03 },
  { line: [[-0.15, 0.78], [-0.26, 0.79], [-0.345, 0.73], [-0.372, 0.64], [-0.362, 0.575]], wide: [0.075, 0.075, 0.062, 0.034, 0.005], high: [0.14, 0.15, 0.13, 0.09, 0.04], lift: 0.05 },
  { line: [[-0.345, 0.655], [-0.27, 0.708], [-0.16, 0.712], [-0.1, 0.685]], wide: [0.006, 0.009, 0.01, 0.004], high: 0.12, cut: true },
  { line: [[-0.2, 0.86], [-0.185, 0.79], [-0.2, 0.72]], wide: [0.006, 0.009, 0.005], high: 0.05, cut: true },
  { line: [[-0.25, 0.8], [-0.225, 0.792]], wide: [0.012, 0.007], high: 0.08, cut: true },
  // the eye in its hollow, and the brow over it
  { line: [[-0.108, 0.782]], wide: [0.047], high: 0.13, cut: true, flat: 0.5 },
  { line: [[-0.108, 0.78]], wide: [0.03], high: 0.08, lift: 0.24 },
  { line: [[-0.2, 0.812], [-0.12, 0.835], [-0.02, 0.822], [0.035, 0.79]], wide: [0.012, 0.026, 0.022, 0.006], high: [0.04, 0.07, 0.05, 0.02], lift: 0.16 },
]; // prettier-ignore

const FORMS = {
  eagle,
  leaf: () => [
    { line: [[0, 0], [0.03, 0.45], [0, 1]], wide: [0.01, 0.24, 0.2, 0.012], high: [0.05, 0.1, 0.05] },
    { line: [[0, 0.02], [0.03, 0.45], [0, 0.98]], wide: [0.02, 0.008], high: 0.06, lift: 0.06 },
    ...[-1, 1].flatMap(side => [0.2, 0.36, 0.52, 0.68].map(y => ({ line: [[0.02, y], [side * 0.2, y + 0.13]], wide: [0.012, 0.004], high: 0.05, cut: true }))),
  ], // prettier-ignore
  sun: () => [
    ...ringed(12, (a, i) => ({
      line: [[0.5 + 0.2 * Math.cos(a), 0.5 + 0.2 * Math.sin(a)], [0.5 + (i % 2 ? 0.4 : 0.5) * Math.cos(a), 0.5 + (i % 2 ? 0.4 : 0.5) * Math.sin(a)]],
      wide: [0.07, 0.006],
      high: 0.07,
    })),
    { line: [[0.5, 0.5]], wide: [0.26], high: 0.16 },
    { line: round(24, a => [0.5 + 0.2 * Math.cos(a), 0.5 + 0.2 * Math.sin(a)]), wide: [0.012], high: 0.05, cut: true },
  ], // prettier-ignore
  drop: () => [{ line: [[0, 0.24], [0, 0.6], [0, 1]], wide: [0.24, 0.15, 0.02], high: [0.24, 0.16, 0.06] }], // prettier-ignore
  disc: () => [
    { line: [[0.5, 0.5]], wide: [0.5], high: 0.05 },
    { line: round(32, a => [0.5 + 0.43 * Math.cos(a), 0.5 + 0.43 * Math.sin(a)]), wide: [0.03], high: 0.04, lift: 0.04 },
  ], // prettier-ignore
};

/** The names of the engine's own forms. */
export const PENDANT_FORMS = Object.freeze(Object.keys(FORMS));

// The box a picture fills, and how high it stands: what it is brought to the size asked for by.
function boxOf(strokes) {
  const box = { x: [Infinity, -Infinity], y: [Infinity, -Infinity], tall: 0 };
  for (const { line, wide, high, lift = 0, cut } of strokes) {
    if (cut) continue;
    line.forEach((point, i) => {
      const w = wide[Math.min(wide.length - 1, Math.round((i / Math.max(1, line.length - 1)) * (wide.length - 1)))];
      box.x = [Math.min(box.x[0], point[0] - w), Math.max(box.x[1], point[0] + w)];
      box.y = [Math.min(box.y[0], point[1] - w), Math.max(box.y[1], point[1] + w)];
    });
    box.tall = Math.max(box.tall, lift + Math.max(...[high].flat()));
  }
  return box;
}

/**
 * Builds one. It hangs from the origin, where the chain goes through its loop from side to side, and looks along +z with its flat back behind it.
 *
 * Joints: `loop`, where the chain goes through; `foot`, its lowest place, for another to hang from.
 *
 * @param {object} into The builder.
 */
export const pendant = definePart(
  'pendant',
  {
    form: ['drop'], // 'eagle', 'leaf', 'sun', 'drop' or 'disc'
    strokes: [null], // or a picture of your own, about 1 high (drawn-relief.js, Stroke)
    high: [0.028, 0.004, 1, 'm'], // the picture's height, without the loop
    wide: [1, 0.3, 3], // times as broad as it is drawn
    deep: [0.005, 0.0005, 0.2, 'm'], // how thick it is at its thickest
    looks: ['right'], // which way one that looks to a side does: to its wearer's 'right' or 'left'
    metal: [0xb4b7bb], // a plain colour is metal
    dark: [0.7, 0, 1], // how dark its grooves are: 0 new, 1 black with age
    backed: [true], // whether it has a back: one that lies on somebody's skin shows none
    loop: [0.0024, 0.0005, 0.05, 'm'], // the loop's radius
  },
  (into, own) => {
    if (!own.strokes && !(own.form in FORMS)) throw new Error(`No pendant is a "${own.form}". There are ${PENDANT_FORMS.join(', ')}.`);
    const strokes = own.strokes ?? FORMS[own.form](),
      { x, y, tall } = boxOf(strokes),
      size = own.high / (y[1] - y[0]),
      side = own.looks === 'left' ? -1 : 1,
      // the loop stands on the picture's highest place
      top = strokes
        .filter(({ cut }) => !cut)
        .flatMap(({ line, wide }) => line.map(([px, py]) => [px, py + Math.max(...wide)]))
        .reduce((a, b) => (b[1] > a[1] ? b : a))[0],
      over = tall * size,
      deep = own.deep / over / (1 + PLATE), // its heights as they have to be for the depth asked for
      plate = (own.deep / size) * (PLATE / (1 + PLATE)),
      moved = strokes.map(stroke => {
        const line = stroke.line.map(([px, py]) => [(px - top) * side, py - y[1]]);
        return { ...stroke, line, high: [stroke.high].flat().map(v => v * deep), lift: (stroke.lift ?? 0) * deep };
      }),
      metal = paint(into, typeof own.metal === 'number' ? { color: own.metal, of: 'polished' } : own.metal),
      drop = own.loop * 0.8;
    inFrame(into, own, () => {
      const base = into.M ? into.M.clone() : new Matrix4(),
        tags = into.tags?.get(metal),
        before = into.tv;
      if (tags !== undefined) into.tv = tags;
      into.M = base.clone().multiply(new Matrix4().makeTranslation(0, -drop, 0));
      drawRelief(into, moved, {
        colour: metal,
        size,
        aside: own.wide,
        plate,
        dark: own.dark,
        backed: own.backed,
        tag: into.tags && tags !== undefined ? dirt => tags - (CREASED - PLAIN) * dirt * own.dark : null,
        fine: FINE[own.detail],
      });
      into.M = base;
      // the loop stands across the picture, open to both sides, so that a chain passes through it
      const shape = linkShape(LOOP, Math.min(2, own.detail));
      into.add(shape, metal, ringAt([0, 0, own.deep * 0.4], [1, 0, 0], own.loop));
      shape.dispose();
      into.tv = before;
    });
    const under = new Matrix4().makeTranslation(0, -drop - own.high, own.deep * 0.4);
    return { loop: jointAt(own, own.deep * 0.4, own.loop, own.loop), foot: jointAt(own, 0, own.loop, own.deep, under) };
  },
);
