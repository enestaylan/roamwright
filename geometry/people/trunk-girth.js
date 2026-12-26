/**
 * How far it is round the trunk of each sex at every height, and round an arm all the way down it: what a cut that falls straight is
 * measured by, for a body goes in at the waist and an arm at the elbow, and such cloth does not.
 *
 * @level part
 * @module
 */
import { armShare, downArm } from './body-build.js';
import { ARM_OUT } from './body-form.js';
import { bodyNet } from './body-net.js';
import { hullOf } from '../../math/plane/taut-line.js';

const SPACING = 0.024, // metres between the points it is measured at,
  STEP = 0.02, //   between the heights,
  HALF = 0.014, //   and to either side of one
  LOW = 0.6,
  HIGH = 1.5,
  FROM = 0.1, // how far down the arm it is clear of the breast,
  TO = 0.62, //   and where the wrist is
  tables = {};

function measured(form, fem) {
  const { at } = bodyNet(form, fem, SPACING),
    out = [];
  for (let y = LOW; y <= HIGH + STEP / 2; y += STEP) {
    const ring = [];
    for (let i = 0; i < at.length; i += 3)
      if (Math.abs(at[i + 1] - y) < HALF && armShare(at[i], at[i + 1], fem) < 0.35) ring.push([at[i], at[i + 2]]);
    out.push(roundOf(ring));
  }
  return out;
}

// How long a taut line round points is.
function roundOf(ring) {
  const line = ring.length > 2 ? hullOf(ring) : [];
  return line.reduce((sum, p, i) => sum + Math.hypot(p[0] - line[(i + 1) % line.length][0], p[1] - line[(i + 1) % line.length][1]), 0);
}

function armMeasured(fem) {
  const { at } = bodyNet('gown', fem, SPACING),
    out = [];
  for (let s = FROM; s <= TO + STEP / 2; s += STEP) {
    const ring = [];
    for (let i = 0; i < at.length; i += 3)
      if (at[i] > 0 && armShare(at[i], at[i + 1], fem) > 0.5 && Math.abs(downArm(at[i], at[i + 1], fem) - s) < HALF)
        ring.push([at[i] * Math.cos(ARM_OUT) + at[i + 1] * Math.sin(ARM_OUT), at[i + 2]]);
    out.push(roundOf(ring));
  }
  return out;
}

const read = (table, place) => {
  const at = Math.min(table.length - 1.001, Math.max(0, place)),
    i = Math.floor(at);
  return table[i] + (table[i + 1] - table[i]) * (at - i);
};

/**
 * How far a taut line goes round the trunk, the arms left out and the legs closed.
 *
 * @param {number} y The height on the sculpted body, metres.
 * @param {0 | 1} fem 0 for a man's body, 1 for a woman's.
 * @param {'gown'|'straight'} [form] The body itself, or the form that falls straight from its breast (body-form.js).
 * @returns {number} Metres.
 */
export const trunkGirth = (y, fem, form = 'gown') => read((tables[form + fem] ??= measured(form, fem)), (y - LOW) / STEP);

/**
 * How far a taut line goes round an arm, from under the armpit to the wrist.
 *
 * @param {number} s How far down it from the shoulder's joint, metres (body-build.js, `downArm`).
 * @param {0 | 1} fem 0 for a man's body, 1 for a woman's.
 * @returns {number} Metres.
 */
export const armGirth = (s, fem) => read((tables['arm' + fem] ??= armMeasured(fem)), (s - FROM) / STEP);
