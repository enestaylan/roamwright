/**
 * What a cart or a wagon is drawn by: a pair of shafts for one beast, a pole for a team, the yoke of oxen and the collars and traces of
 * horses. Each gives the places where its beasts stand. Worker-safe.
 *
 * ```js
 * const harness = new GeometryBuilder();
 * const { tip } = pole(harness, { long: 3.4, high: 1.3 });
 * const { beasts } = yoke(harness, { at: tip.at, beasts: 2 }); // where the oxen stand
 * ```
 *
 * @level part
 * @need shafts, a pole, a yoke or collars for a beast to pull by
 * @module
 */
import { Vector3 } from 'three';
import { dim } from '../../math/numbers/color.js';
import { definePart } from '../builder/assemble.js';
import { C, stick } from '../builder/primitives.js';
import { acrossAt, beam, jointOn, within, woodOf } from './part-stuffs.js';

const PROP_AT = 0.66, // where along the shafts the sticks hang that hold an empty cart up
  TO_NECK = 1.06, // metres from the middle of an ox to its neck, before the withers
  TO_COLLAR = 0.72, // and from that of a horse to where the straps of its collar meet the pole
  BOW = 0.19, // half the breadth of an ox's neck, metres
  LEATHER = 0x35241a;

// How high a part's joint is over the ground, which is where the whole stands, and how far it goes to rise to a height there.
const heightOf = ({ at }) => at?.elements[13] ?? 0,
  reaching = (long, rise) => Math.sqrt(Math.max(0.01, long ** 2 - rise ** 2)),
  // a place of the whole as the part sees it from its joint
  inPart = ({ at }, place) => {
    const seen = new Vector3(...place);
    return (at ? seen.applyMatrix4(at.clone().invert()) : seen).toArray();
  };

/**
 * Two shafts for one beast between them. `high` is how high their tips are over the ground, `narrows` how far apart they are there as a share
 * of what they are at the bed. With `propped` a stick under each holds the cart level while no beast does. Joint: `tip`, midway between the
 * ends, as `wide` as they are apart.
 */
export const shafts = definePart(
  'shafts',
  {
    long: [2, 0.3, 6, 'm'],
    wide: [null, 0.2, 3, 'm'],
    high: [1.02, 0, 3, 'm'],
    narrows: [0.86, 0.3, 1.5, 'times'],
    thick: [0.075, 0.02, 0.4, 'm'],
    propped: [true],
    wood: [0x5a4632],
    iron: [0x34322f],
  },
  (into, own) => {
    const { fits, long, thick, narrows, propped, detail } = own,
      wide = own.wide ?? (fits?.wide ?? 1.25) * 0.76,
      foot = heightOf(own),
      rise = own.high - foot,
      ahead = reaching(long, rise),
      tone = woodOf(own.wood, own.seed),
      half = share => (wide / 2) * (1 + (narrows - 1) * share),
      on = (side, share) => [side * half(share), rise * share, ahead * share];
    within(into, own, ['wood', 'trim'], (timber, iron) => {
      for (const side of [-1, 1]) {
        const color = tone(),
          root = [side * half(0), 0, -0.55];
        beam(timber, [root, on(side, 0)], [thick, thick * 1.1], color, { ends: false });
        beam(timber, [on(side, 0), on(side, 1)], [thick, thick * 1.1], color, { taper: 0.6 });
        if (detail) continue;
        stick(iron, on(side, 0.93), on(side, 0.96), thick * 1.1, C(own.iron));
        if (propped) {
          const [x, y, z] = on(side, PROP_AT);
          stick(timber, [x, -foot, z + 0.06], [x, y, z], 0.045, dim(tone(), 0.9));
        }
      }
      beam(timber, acrossAt(half(0.12), rise * 0.12, ahead * 0.12), [thick * 0.8, thick * 0.8], tone());
    });
    return { tip: jointOn(own, [0, rise, ahead], wide * narrows, thick) };
  },
);

/**
 * The pole of a wagon, between the beasts of a team. `high` is how high its tip is over the ground: a little for one that is laid down, the
 * height of a yoke for one in use. `reaches` is a place in place of both, `[x, y, z]` as the whole stands: a team that waits a little to one
 * side. `bar` is the length of the crossbar near its foot that traces pull on, 0 for none; `bars` says how many metres ahead each lies, where there
 * is a rank of beasts for each. Joints: `tip`, level,
 * whatever way the pole runs; `bar`, the middle of the crossbar, or of each.
 */
export const pole = definePart(
  'pole',
  {
    long: [3.3, 0.3, 14, 'm'],
    high: [0.05, 0, 3, 'm'],
    reaches: [null],
    thick: [0.1, 0.02, 0.5, 'm'],
    bar: [0, 0, 5, 'm'],
    bars: [[0.95]],
    wood: [0x5a4632],
    iron: [0x34322f],
  },
  (into, own) => {
    const { reaches, thick, bar, detail } = own,
      rise = own.high - heightOf(own),
      tip = reaches ? inPart(own, reaches) : [0, rise, reaching(own.long, rise)],
      long = Math.hypot(...tip),
      on = share => tip.map(metres => metres * share),
      tone = woodOf(own.wood, own.seed),
      crossed = own.bars.map(ahead => on(ahead / long)).map(([x, y, z]) => [x, y + thick * 0.8, z]);
    within(into, own, ['wood'], timber => {
      beam(timber, [on(0), on(1)], [thick, thick], tone(), { taper: 0.66 });
      if (!detail) {
        stick(timber, on(0.955), on(0.985), thick * 0.9, C(own.iron));
        // the two arms that hold it to the axle
        for (const side of [-1, 1]) beam(timber, [[side * 0.42, 0, 0], on(0.8 / long)], [thick * 0.6, thick * 0.7], tone());
      }
      if (bar) for (const [, y, z] of crossed) beam(timber, acrossAt(bar / 2, y, z), [0.08, 0.08], tone());
    });
    return { tip: jointOn(own, on(1), thick, thick), bar: crossed.map(([, y, z]) => jointOn(own, [0, y, z], bar, 0.08)) };
  },
);

/**
 * The yoke of oxen, across the tip of a pole or of a pair of shafts: a beam over their necks and a bow of bent wood round each. `apart` is
 * from neck to neck, and the beam goes `over` them to each side, as far as the shafts are apart where it lies on those. Joints: `beasts`, where each stands, on the ground.
 */
export const yoke = definePart(
  'yoke',
  {
    beasts: [2, 1, 8],
    apart: [1.24, 0.5, 3, 'm'],
    over: [null, 0.1, 2, 'm'],
    bow: [0.62, 0.1, 1.2, 'm'],
    wood: [0x5a4632],
  },
  (into, own) => {
    const { fits, beasts, apart, bow, detail } = own,
      tone = woodOf(own.wood, own.seed),
      necks = Array.from({ length: beasts }, (_, i) => (i - (beasts - 1) / 2) * apart),
      end = necks.at(-1) + (own.over ?? Math.max(0.3, (fits?.wide ?? 0) / 2 + 0.06)),
      foot = heightOf(own);
    within(into, own, ['wood'], timber => {
      beam(timber, acrossAt(end, 0.09, 0), [0.11, 0.13], tone());
      if (detail > 1) return;
      const color = tone();
      for (const x of necks) {
        const round = Array.from({ length: 7 }, (_, i) => (i / 6) * Math.PI).map(turn => [
            x - Math.cos(turn) * BOW,
            0.09 + BOW - bow - Math.sin(turn) * BOW,
            0,
          ]),
          run = [[x - BOW, 0.09, 0], ...round, [x + BOW, 0.09, 0]];
        for (let i = 1; i < run.length; i++) stick(timber, run[i - 1], run[i], 0.036, color);
      }
    });
    return { beasts: necks.map(x => jointOn(own, [x, -foot, -TO_NECK], apart)) };
  },
);

/**
 * The collars of a team of horses, two at each pole's tip, with the straps that hold the pole up and the traces back to the crossbar.
 * `back` is how far behind the tip the bar is, and `drop` how far under it. Joints: `beasts`, where each stands, on the ground.
 */
export const collars = definePart(
  'collars',
  { apart: [1.32, 0.6, 3, 'm'], back: [2.4, 0.5, 8, 'm'], drop: [0.4, -1, 2, 'm'], leather: [LEATHER], wood: [0x5a4632] },
  (into, own) => {
    const { apart, back, drop } = own,
      hide = C(own.leather),
      wood = C(own.wood),
      foot = heightOf(own),
      places = [-apart / 2, apart / 2];
    within(into, own, ['wood', 'trim'], (timber, trim) => {
      stick(timber, [-apart / 2 - 0.3, 0, 0], [apart / 2 + 0.3, 0, 0], 0.06, wood);
      for (const x of places)
        for (const side of [-1, 1]) {
          const at = x + side * 0.32;
          stick(trim, [at, -drop, -back], [at, 0, -0.02], 0.036, hide); // the trace, outside the quarters
          stick(trim, [at, 0, -0.02], [x + side * 0.19, 0.42, -0.4], 0.055, hide); // the collar, over the withers
          stick(trim, [x + side * 0.19, 0.42, -0.4], [x, 0.47, -0.4], 0.055, hide);
        }
    });
    return { beasts: places.map(x => jointOn(own, [x, -foot, -TO_COLLAR], apart)) };
  },
);
