/**
 * The scoring end of a bowling alley. A pair of cradles leads out of a hood to a rounded stop.
 * It stands on the approach, its mouth looking towards +z.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
 * import { returnRails, bowlingBall } from 'roamwright/geometry/props/ball-return.js';
 *
 * buildThing(new GeometryBuilder(),'ballReturn',{ count: 7 });
 * buildThing(new GeometryBuilder(),'ballReturn',{ deep: 1.8, count: 3, shell: 0x707681 });
 * buildThing(new GeometryBuilder(),'bowlingRack',{ across: 3, down: 3, full: 1 });
 * const into = new GeometryBuilder();
 * const { cradles } = returnRails(into,{ count: 1 });
 * bowlingBall(into,{ at: cradles[0].at, colours: [0x009966] });
 * ```
 *
 * @level part
 * @need bowling balls in two cradles at the mouth of a ball return
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { metalBench } from './sheet-metal.js';
import { turned } from './turned.js';

/** Radius in metres of a ball on the return and in play. */
export const BALL_RADIUS = 0.108;
const RAIL = 0.016, // tube radius
  GAP = 0.073, // half the distance between rail centres
  HEIGHT = 0.5,
  TRACK = 0.126,
  SHELL = 0.62,
  PITCH = 0.222,
  AXIS = HEIGHT + Math.sqrt((BALL_RADIUS + RAIL) ** 2 - GAP ** 2);

/**
 * @param {number} i Place on the rails, from zero at the left stop, alternating sides.
 * @param {number} [deep] Overall length of the return in metres.
 * @returns {number[]} Centre of a resting ball in the return's frame.
 */
export function ballCradle(i, deep = 2.3) {
  return [(i % 2 ? 1 : -1) * TRACK, AXIS, deep / 2 - 0.046 - 0.098 - PITCH * Math.floor(i / 2)];
}

/** Twin tracks and a cowling. The `cradles` are the centres of balls resting on both rails, `mouth` the exit from the machine. */
export const returnRails = definePart(
  'returnRails',
  {
    deep: [2.3, 1.2, 4, 'm'],
    count: [6, 0, 28],
    shell: [0xbeb9ae],
    steel: [0x34343b],
    rubber: [0x191920],
  },
  (into, own) => {
    const { deep, count, steel, shell, rubber } = own,
      end = deep / 2,
      mouth = SHELL - end,
      stop = end - 0.046,
      cradles = [];
    if (Math.ceil(count / 2) * PITCH > stop - mouth) throw new RangeError('returnRails needs a longer track for that many balls');
    within(into, 'iron', own, builder => {
      const { tube, casing } = metalBench(builder, own, steel),
        body = metalBench(builder, own, shell);
      // Wide flared foot below a head swept back from the end of the tracks.
      body.casing([-0.31, 0, -end], [0.31, 0.065, mouth], { ease: 0.023 });
      body.plate([0, 0.065, mouth - 0.286], [0, 0.72, mouth - 0.35], 0.58, 0.48, { ease: 0.048 });
      body.casing([-0.294, 0.442, -end + 0.022], [0.294, 0.786, mouth], { ease: 0.058 });
      metalBench(builder, own, rubber).casing([-0.235, 0.47, mouth], [0.235, 0.724, mouth + 0.012], { ease: 0.004 });
      const support = stop - 0.18;
      metalBench(builder, own, rubber).casing([-TRACK - GAP, HEIGHT - 0.03, stop + 0.009], [TRACK + GAP, HEIGHT + 0.042, end], {
        ease: 0.012,
      });
      casing([-0.145, 0, support - 0.12], [0.145, 0.025, support + 0.12], { ease: 0.01 });
      tube(
        [
          [0, 0.02, support],
          [0, HEIGHT - 0.03, support],
        ],
        { thick: 0.074 },
      );
      tube(
        [
          [-TRACK - GAP, HEIGHT - 0.03, support],
          [TRACK + GAP, HEIGHT - 0.03, support],
        ],
        { thick: 0.036 },
      );
      for (const side of [-1, 1]) {
        const x = side * TRACK;
        tube(
          [
            [x - GAP, HEIGHT, mouth],
            [x - GAP, HEIGHT, stop],
            [x + GAP, HEIGHT, stop],
            [x + GAP, HEIGHT, mouth],
          ],
          { bend: 0.061, thick: RAIL * 2 },
        );
      }
      for (let i = 0; i < count; i++) cradles.push(standAt(own, ballCradle(i, deep)));
    });
    return { cradles, mouth: standAt(own, [0, AXIS, mouth]) };
  },
);

/** Polished ball centred at its joint, as wide as the cradle when it gives a width. `colours` cycles through a rack by seed. Three dark recesses mark the finger grips. */
export const bowlingBall = definePart(
  'bowlingBall',
  {
    colours: [[0xb62549, 0x2855a7, 0x337965, 0xe7b839, 0x2487a6, 0x932143, 0x5e3372]],
    hole: [0x131522],
  },
  (into, own) => {
    const { seed, detail, colours, hole } = own,
      radius = (own.fits?.wide ?? 2 * BALL_RADIUS) / 2,
      scale = radius / BALL_RADIUS,
      rings = [12, 8, 6][detail],
      outline = Array.from({ length: rings + 1 }, (_, i) => {
        const angle = (Math.PI * i) / rings;
        return [radius * Math.sin(angle), -radius * Math.cos(angle), 0.93 + 0.07 * Math.cos(3 * angle + seed)];
      });
    within(into, 'polished', own, builder => {
      turned(builder, outline, { sides: rings * 2 }, C(colours[seed % colours.length]));
      if (!detail)
        for (const [dx, dz] of [
          [-0.02, -0.024],
          [0.02, -0.024],
          [0, 0.036],
        ]) {
          const x = dx * scale,
            z = dz * scale,
            y = Math.sqrt(radius ** 2 - x ** 2 - z ** 2);
          turned(
            builder,
            [
              [0.01 * scale, 0],
              [0.009 * scale, 0.008 * scale],
              [0, 0.009 * scale],
            ],
            { at: [x, y - 0.006 * scale, z], sides: 10 },
            C(hole),
          );
        }
    });
    return {};
  },
);
