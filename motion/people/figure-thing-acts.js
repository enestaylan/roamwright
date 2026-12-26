/**
 * The acts by which people put away what they carry in the hand, and have it again: slung on the back, laid on the ground,
 * taken up, let fall. Each sends the thing on its way as the hand comes to the place (figure-put-away.js).
 *
 * @level part
 * @module
 */
import { sendThing } from './figure-put-away.js';

// down to the ground with one hand: a foot goes forward beside the thing, the shoulder of the hand goes down after it, and the knees
// are nearly straight again before the back is
const STOOP = {
    ra: -0.85,
    fr: -0.12,
    rz: -0.05,
    sink: -0.4,
    lean: 0.42,
    bend: 0.2,
    twist: 0.2,
    shift: -0.1,
    nod: -0.05,
    weight: -0.5,
    stepL: 0.16,
  },
  HALF = {
    ra: -0.45,
    fr: -0.7,
    rz: -0.02,
    sink: -0.15,
    lean: 0.27,
    bend: 0.17,
    twist: 0.1,
    shift: -0.06,
    nod: 0.05,
    weight: -0.3,
    stepL: 0.16,
  };

// the hand at the hilt of a blade on the hip, the shoulder brought round to it
const AT_HILT = { ra: -0.35, fr: -1.5, ry: -1.1, twist: 0.2, sink: -0.03, weight: -0.45 };

/** Builds the named acts (define-act.js, defineAct). */
export function thingActs(defineAct) {
  return {
    // a blade bared by half its length and no further, held there as long as whoever draws it thinks better of it or is stopped, and
    // let back into its scabbard
    drawHalf: defineAct(
      5,
      'right',
      [
        [0.09, { ...AT_HILT, nod: 0.08 }],
        [0.16, { ...AT_HILT, ra: -0.6, fr: -1.3, twist: 0.05 }],
        [0.6, { ...AT_HILT, ra: -0.6, fr: -1.3, twist: 0.05 }],
        [0.76, AT_HILT],
      ],
      [0.1, a => (a.drawn = true), 0.76, a => (a.drawn = false)],
      { slide: { out: 1, most: 0.45, at: [0.02, 0.1, 0.17, 0.88], home: [0.62, 0.76] } },
    ),
    // what is carried in the hand and slung on the back (its hold's `sling`): over the shoulder with it, and back for it
    sheatheSlung: defineAct(
      1.3,
      'right',
      [
        [0.3, { ra: -1.5, fr: -1.5, lean: 0.03 }],
        [0.58, { ra: -2.7, fr: -2.1, lean: 0.06 }],
        [0.74, { ra: -2.6, fr: -2.2, lean: 0.05 }],
      ],
      [0.56, a => sendThing(a, 'back')],
    ),
    drawSlung: defineAct(
      1.2,
      'right',
      [
        [0.36, { ra: -2.7, fr: -2.2, lean: 0.05 }],
        [0.5, { ra: -2.6, fr: -2.1, lean: 0.06 }],
        [0.78, { ra: -1.1, fr: -1.2 }],
      ],
      [0.4, a => sendThing(a, 'hand')],
    ),
    // it laid on the ground before the feet, taken up from there, and simply let go of
    putDown: defineAct(
      1.8,
      'right',
      [
        [0.42, STOOP],
        [0.58, STOOP],
        [0.74, HALF],
      ],
      [0.46, a => sendThing(a, 'ground')],
    ),
    pickUp: defineAct(
      1.8,
      'right',
      [
        [0.42, STOOP],
        [0.58, STOOP],
        [0.74, HALF],
      ],
      [0.46, a => sendThing(a, 'hand')],
    ),
    letFall: defineAct(
      0.7,
      'right',
      [
        [0.25, { ra: -0.3, fr: -0.45, rz: 0.2 }],
        [0.6, { ra: -0.15, fr: -0.25, rz: 0.16 }],
      ],
      [0.22, a => sendThing(a, 'fall')],
      { handShape: 'spread' },
    ),
  };
}
