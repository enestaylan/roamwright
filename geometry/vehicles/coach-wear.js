/**
 * What a hard road leaves on a coach's body: soot and mud in patches over its paint, and the battered sheets its roof was mended with. Each lies on a
 * face of the body, or on any other flat one. Worker-safe.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { coachBody, coachRoof } from 'roamwright/geometry/vehicles/coach-body.js';
 * import { facePatches, roofSheets } from 'roamwright/geometry/vehicles/coach-wear.js';
 *
 * const yard = new GeometryBuilder();
 * const { sides, top } = coachBody(yard, { long: 2.4 });
 * for (const side of sides) facePatches(yard, { at: side.at, fits: side, count: 14, tones: [0x1c1612, 0x3a2214] }); // it drove through a fire
 * const roof = coachRoof(yard, { at: top.at, fits: top });
 * roofSheets(yard, { at: roof.top.at, fits: roof.top, tones: [0x8f5236, 0x5c6e58] });
 * ```
 *
 * @level part
 * @need soot, mud or peeling paint in patches on a coach, a wagon or a door; a roof of battered sheets of copper or iron
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { frontOf, within } from './part-stuffs.js';

const STEP = 0.001, // each lies a hair over the one before, so that no two flicker where they cross
  LAYERS = 24, // and after so many they begin at the bottom again
  THICK = 0.01;

/**
 * Patches over a face, `count` of them, each of one of the `tones`: thickest at its foot and towards the front of what it is part of. They end where the
 * face does. A face that stands is as wide and as deep as its joint says; `lies` has them on one that is level, as a roof.
 */
export const facePatches = definePart(
  'facePatches',
  {
    wide: [null, 0.1, 60, 'm'], // the face, along its foot and up it; as what it stands on
    high: [null, 0.1, 60, 'm'],
    lies: [false],
    count: [20, 1, 400],
    long: [[0.4, 1.8]], // from how long to how long, metres, and how high
    tall: [[0.3, 1.4]],
    low: [2, 0.2, 6], // how much thicker they lie at its foot than at its head: 1, evenly
    ahead: [0.2, -1, 1], // how far towards the front, a share of its length
    proud: [0.03, 0, 0.5, 'm'],
    tones: [[0x1c1612, 0x3a2214]],
    vary: [0.2, 0, 1],
    stuff: ['paint'],
  },
  (into, own) => {
    const { fits, lies, count, long, tall, low, proud, tones, vary } = own,
      wide = own.wide ?? fits?.wide ?? 3,
      high = own.high ?? fits?.deep ?? 1.5,
      ahead = own.ahead * frontOf(own),
      random = mulberry32(own.seed),
      // none hangs in the air: what would pass the edge ends at it
      onIt = (at, size, whole) => clamp(at, (size - whole) / 2, (whole - size) / 2);
    within(into, own, [own.stuff], face => {
      for (let i = 0; i < count; i++) {
        const w = Math.min(wide, lerp(long[0], long[1], random())),
          h = Math.min(high, lerp(tall[0], tall[1], random())),
          x = onIt((random() - 0.5 + ahead) * wide, w, wide),
          out = proud + (i % LAYERS) * STEP,
          tone = C(tones[Math.floor(random() * tones.length)], vary, random),
          up = random();
        if (lies) face.box(x, out, onIt((up - 0.5) * high, h, high), w, THICK, h, tone);
        else face.box(x, up ** low * (high - h), out, w, h, THICK, tone);
      }
    });
    return {};
  },
);

/** Sheets of metal nailed over a roof, side by side along it and none quite straight, in the `tones` by turns. */
export const roofSheets = definePart(
  'roofSheets',
  {
    wide: [null, 0.2, 60, 'm'],
    long: [null, 0.2, 60, 'm'],
    count: [5, 1, 200],
    over: [0.03, 0, 1, 'm'], // how far they hang over its two sides
    askew: [0.045, 0, 0.5, 'radians'],
    thick: [0.04, 0.002, 0.3, 'm'],
    tones: [[0x8f5236, 0x5c6e58]],
    vary: [0.14, 0, 1],
    stuff: ['gilt'],
  },
  (into, own) => {
    const { fits, count, over, askew, thick, tones, vary } = own,
      wide = own.wide ?? fits?.wide ?? 1.5,
      long = own.long ?? fits?.deep ?? 2.4,
      each = long / count,
      random = mulberry32(own.seed);
    within(into, own, [own.stuff], metal => {
      for (let i = 0; i < count; i++)
        metal.box(
          (random() - 0.5) * over * 2,
          i * STEP,
          (i + 0.5 - count / 2) * each,
          wide + over * 2,
          thick,
          each * 0.92,
          C(tones[i % tones.length], vary, random),
          (random() - 0.5) * 2 * askew,
        );
    });
    return {};
  },
);
