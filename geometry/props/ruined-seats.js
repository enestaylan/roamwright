/**
 * What stood at the heart of a dead city: a dais of stepped courses with its paving heaved, a throne of stone smashed as far as it is told, and an instrument
 * of nested rings that still counts, on its spindle; and the scores a beast's claws left on a stone's foot.
 *
 * ```js
 * import { standing } from 'roamwright/geometry/props/craft.js';
 * import { ringInstrument, smashedThrone, steppedDais } from 'roamwright/geometry/props/ruined-seats.js';
 *
 * const { top } = steppedDais(into, { half: 6 });
 * smashedThrone(into, { at: top.at.clone().multiply(standing(0, 0, -4)), wreck: 0.7 }); // its front to +z
 * ringInstrument(into, { at: top.at });
 * ```
 *
 * @level part
 * @need a dais of steps for a throne, an altar or a statue; a throne of stone, whole or smashed; an armillary or a clockwork of nested rings; the marks of claws
 * @module
 */
import { Matrix4, TorusGeometry } from 'three';
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C, stick, TRS } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { ringed } from './limb.js';
import { stones } from './rock-parts.js';
import { timber } from './timber.js';

const LIMESTONE = 0x9a8c76;

/** A square dais, its courses stepping up on every side. Joint: `top`, the middle of its paving. */
export const steppedDais = definePart(
  'steppedDais',
  {
    half: [8.4, 0.5, 80, 'm'], // from its middle to its lowest step's edge
    steps: [3, 1, 40],
    rise: [0.21, 0.05, 2, 'm'],
    tread: [0.42, 0.1, 6, 'm'],
    slab: [1.2, 0.2, 8, 'm'], // how long a stone of the steps is
    flag: [1.05, 0.2, 8, 'm'], // and one of the paving
    heaved: [0.03, 0, 0.4, 'm'], // how far a flag lies from level
    gone: [0.03, 0, 1], // the share of them that are
    founded: [0.6, 0, 20, 'm'],
    stone: [LIMESTONE],
    vary: [0.08, 0, 1],
  },
  (into, own) => {
    const { half, steps, rise, tread, slab, flag, heaved, gone, founded, stone, vary } = own,
      chance = mulberry32(own.seed),
      one = () => C(stone, vary, chance),
      top = steps * rise;
    within(into, 'stone', own, builder => {
      for (let step = 0; step < steps; step++) {
        const out = half - step * tread;
        for (let side = 0; side < 4; side++) {
          const long = 2 * out - (side % 2 ? 2 * tread : 0),
            count = Math.max(1, Math.round(long / slab)),
            each = long / count,
            from = (out - tread / 2) * (side < 2 ? -1 : 1);
          for (let k = 0; k < count; k++) {
            const along = -long / 2 + (k + 0.5) * each,
              [x, z, wide, deep] = side % 2 ? [from, along, tread, each - 0.02] : [along, from, each - 0.02, tread];
            builder.box(x, step * rise - founded, z, wide, rise + founded, deep, one());
          }
        }
      }
      const inner = half - steps * tread,
        across = Math.max(1, Math.round((2 * inner) / flag)),
        each = (2 * inner) / across;
      builder.box(0, top - rise * 2 - founded, 0, 2 * inner, rise * 2 + founded - 0.12, 2 * inner, dim(C(stone), 0.5)); // the fill under the paving
      for (let i = 0; i < across * across; i++) {
        const place = k => -inner + (k + 0.5) * each,
          lift = (chance() - 0.7) * heaved,
          lean = () => (chance() - 0.5) * heaved * 0.6;
        if (chance() < gone) continue;
        builder.box(
          place(i % across),
          top - 0.14 + lift,
          place(Math.floor(i / across)),
          each - 0.03,
          0.14,
          each - 0.03,
          one(),
          (chance() - 0.5) * 0.02,
          lean(),
          lean(),
        );
      }
    });
    return { top: standAt(own, [0, top, 0], 2 * (half - steps * tread), 2 * (half - steps * tread)) };
  },
);

/**
 * A throne of dressed stone, who sits on it looking to +z, whole or smashed: its back snapped off at some height and lying where it fell, an arm gone, the
 * seat split. Joints: `seat`; `back`, the head of what stands of it.
 */
export const smashedThrone = definePart(
  'smashedThrone',
  {
    wreck: [0.6, 0, 1], // how badly; 0 for a whole one
    wide: [1.3, 0.5, 8, 'm'],
    deep: [1, 0.4, 8, 'm'],
    seat: [0.58, 0.2, 4, 'm'], // how high one sits
    arms: [0.36, 0, 2, 'm'], // over that
    back: [2.3, 0.3, 14, 'm'], // over that, when it was whole
    stone: [LIMESTONE],
    burnt: [0x5a5044],
  },
  (into, own) => {
    const { wreck, wide, deep, seat, arms, back, stone, burnt } = own,
      chance = mulberry32(own.seed),
      tone = () => C(stone, 0.06, chance),
      charred = () => dim(C(burnt, 0.1, chance), 0.7 + 0.3 * chance()),
      left = wreck ? back * (0.25 + 0.6 * (1 - wreck) * chance()) : back,
      behind = -deep / 2 + 0.02,
      thick = deep * 0.22;
    within(into, 'stone', own, builder => {
      const plinth = seat * 0.41,
        slab = (x, y, z, size, color, ...lean) => builder.box(x, y, z, ...size, color, ...lean);
      slab(0, 0, 0, [wide, plinth, deep * 1.3], tone());
      if (wreck > 0.5) {
        slab(-wide * 0.27, plinth, 0.05, [wide * 0.47, seat - plinth, deep * 0.9], tone(), 0, 0.03, 0.05);
        slab(wide * 0.28, plinth - 0.04, 0, [wide * 0.44, seat - plinth, deep * 0.88], charred(), 0, -0.06, -0.06);
      } else slab(0, plinth, 0, [wide, seat - plinth, deep], tone());
      for (const side of [-1, 1])
        if (chance() >= wreck * 0.8) {
          slab(side * wide * 0.44, seat, 0.02, [wide * 0.12, arms * 0.7, deep * 0.82], tone());
          slab(side * wide * 0.44, seat + arms * 0.7, 0.04, [wide * 0.16, arms * 0.3, deep * 0.9], tone());
        }
      // what stands of the back in its blocks, the last of them broken slantwise
      const courses = Math.max(1, Math.round(left / 0.55)),
        each = left / courses;
      for (let i = 0; i < courses; i++)
        slab(0, seat + i * each, behind, [wide * (0.96 - 0.03 * i), each - 0.008, thick * (1 - 0.05 * i)], tone());
      if (!wreck) return void slab(0, seat + back, behind, [wide * 0.6, 0.18, thick * 1.2], tone());
      const step = wide * 0.24;
      for (const [k, high] of [0.28, 0.12, 0.2].entries())
        slab(
          -wide * 0.33 + k * step,
          seat + left,
          behind,
          [step * 0.96, high * (0.5 + chance()), thick * 0.9],
          tone(),
          0,
          0,
          (chance() - 0.5) * 0.1,
        );
      const fallen = back - left;
      slab(
        (chance() - 0.5) * 0.6,
        0,
        behind - 0.35 - fallen / 2,
        [wide * 0.85, thick, fallen],
        charred(),
        (chance() - 0.5) * 0.7,
        0,
        (chance() - 0.5) * 0.15,
      );
    });
    if (wreck)
      stones(into, {
        at: standAt(own, [0, 0, behind - 1]).at,
        bone: own.bone,
        wide: wide * 1.7,
        deep: 1.6,
        count: 5,
        least: 0.12,
        most: 0.34,
        stone,
        seed: own.seed,
      });
    return { seat: standAt(own, [0, seat, 0], wide, deep), back: standAt(own, [0, seat + left, behind], wide, thick) };
  },
);

/**
 * An instrument of nested rings about a spindle, each graduated and each set at its own angle: what a maker of clocks leaves behind. Joints: `rings`, the frame
 * of each about its middle, z along its axle; `knob`.
 */
export const ringInstrument = definePart(
  'ringInstrument',
  {
    rings: [
      [
        [0.92, 0, 0.3],
        [0.76, 0.9, -0.2],
        [0.6, -0.6, 0.7],
      ],
    ], // each `[radius, tip, turn, thick, [x, y, z]]`, metres and radians: how thick and how far off the middle only where one differs
    high: [2.1, 0.2, 40, 'm'], // its spindle
    middle: [1.05, 0, 40, 'm'], // the rings' middle over its foot
    marks: [36, 0, 360], // the grades of a ring, every third of them long
    grade: [0.09, 0, 1, 'm'], // how far the long ones reach over the metal, both sides together
    legs: [4, 0, 24],
    spindle: [0.04, 0.005, 2, 'm'], // how thick that is, from its middle
    lean: [0, -1.5, 1.5, 'radians'], // how far it is out of the upright
    whole: [true], // with its knob and the plate it stands on; a snapped one has lost them
    thick: [0.028, 0.002, 1, 'm'], // a ring's metal
    metal: [0xcfb07b],
  },
  (into, own) => {
    const { rings, high, middle, marks, grade, legs, spindle, lean, whole, thick, metal, detail = 0 } = own,
      { bone } = own,
      bright = C(metal),
      frame = own.at ?? new Matrix4(),
      set = rings.map(([, tip, turn, , [x, y, z] = [0, 0, 0]]) =>
        frame.clone().multiply(TRS(x, middle + y, z, 1, 1, 1, turn, tip + Math.PI / 2, 0)),
      ),
      round = [48, 32, 16][detail] ?? 48;
    set.forEach((at, nth) => {
      const [radius, , , own = thick] = rings[nth],
        torus = new TorusGeometry(radius, own / 2, own > 0.1 ? 8 : 6, round),
        mark = (angle, out) => [Math.cos(angle) * (radius + out), Math.sin(angle) * (radius + out), 0];
      within(into, 'metal', { at, bone }, builder => {
        builder.add(torus, bright, new Matrix4());
        for (let k = 0; k < marks; k++) {
          const angle = (k / marks) * TAU,
            reach = (grade / 2) * (k % 3 ? 0.62 : 1);
          stick(builder, mark(angle, -reach), mark(angle, reach), grade * 0.22, dim(bright, 0.8));
        }
      });
      torus.dispose();
    });
    within(into, 'metal', { at: frame.clone().multiply(new Matrix4().makeRotationX(lean)), bone }, builder => {
      const turn = (profile, sides, color) =>
        ringed(
          builder,
          profile.map(([out, y]) =>
            Array.from({ length: sides }, (_, k) => [Math.sin((k / sides) * TAU) * out, y, Math.cos((k / sides) * TAU) * out]),
          ),
          color,
        );
      turn([[spindle, 0], [spindle * 0.8, high]], 12, dim(bright, 0.9)); // prettier-ignore
      if (!whole) return;
      turn(
        [
          [0.35, 0],
          [0.35, 0.05],
          [0.33, 0.065],
          [0.001, 0.065],
        ],
        24,
        dim(bright, 1.1),
      ); // prettier-ignore the plate it stands on
      turn([[0.001, 0], [0.057, 0.023], [0.08, 0.08], [0.057, 0.137], [0.001, 0.16]].map(([out, y]) => [out, high - 0.03 + y]), 12, bright); // prettier-ignore
      for (let k = 0; k < legs; k++) {
        const angle = (k / legs) * TAU + 0.4;
        stick(builder, [Math.cos(angle) * 0.42, 0, Math.sin(angle) * 0.42], [0, 0.62, 0], 0.04, dim(bright, 0.75));
      }
    });
    return { rings: set.map(at => ({ at, bone })), knob: standAt(own, [0, high + 0.05, 0]) };
  },
);

/** The scores a beast's claws left round the foot of a column, by threes. */
export const clawScores = definePart(
  'clawScores',
  {
    round: [0.37, 0.05, 40, 'm'], // the radius of what is scored
    from: [0.25, 0, 40, 'm'], // the lowest of them, and how far up they begin
    over: [0.35, 0, 20, 'm'],
    count: [3, 0, 80],
    long: [0.2, 0.02, 4, 'm'],
    dark: [0x453f35],
  },
  (into, own) => {
    const { round, from, over, count, long, dark } = own,
      chance = mulberry32(own.seed),
      color = C(dark);
    within(into, 'stone', own, builder => {
      for (let k = 0; k < count; k++) {
        const angle = chance() * TAU,
          y = from + chance() * over;
        for (let claw = -1; claw <= 1; claw++) {
          const at = (turn, up) => [Math.cos(turn) * round, up, Math.sin(turn) * round],
            start = angle + (claw * 0.035) / round;
          timber(
            builder,
            at(start, y),
            at(start + 0.06 / round, y + long * (1 - 0.2 * Math.abs(claw))),
            { wide: 0.014, thick: 0.008, ease: 0, step: 1, end: 0.3 },
            color,
          );
        }
      }
    });
    return {};
  },
);
