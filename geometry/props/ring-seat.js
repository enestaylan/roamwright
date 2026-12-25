/**
 * A bench that follows a ring, as they stand round a council's floor or along a round hall's wall: its board bent to the ring, on supports that
 * look to the middle, with a back if it is told one.
 *
 * ```js
 * ringSeat(into, { radius: 6, arc: 2.4, high: 0.45, back: 0.5 }); // the middle of the ring is at the joint
 * ```
 *
 * @level part
 * @need a curved bench, seats round a council's floor
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { dim } from '../../math/numbers/color.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { writeShared } from './shared-corners.js';

const OAK = 0x6b4c31;

// A board bent to a ring: from `inner` to `outer` out of its middle, `low` to `high` up, over the bearings `from` to `to`. Bearing 0 is behind the middle.
function bent(builder, { inner, outer, low, high, from, to, steps, ease, tones }, color) {
  const corners = [],
    triangles = [],
    // round its section, seen along it: under, outside, over, inside, each with its two edges
    section = [[inner + ease, low, 0, -1], [outer - ease, low, 0, -1], [outer, low + ease, 1, 0], [outer, high - ease, 1, 0], [outer - ease, high, 0, 1], [inner + ease, high, 0, 1], [inner, high - ease, -1, 0], [inner, low + ease, -1, 0]]; // prettier-ignore
  for (let i = 0; i <= steps; i++) {
    const a = lerp(from, to, i / steps),
      [sin, cos] = [Math.sin(a), Math.cos(a)];
    for (const [r, y, out, up] of section) corners.push([sin * r, y, -cos * r, sin * out, up, -cos * out, tones(i)]);
  }
  const { length } = section;
  for (let i = 0; i < steps; i++)
    for (let k = 0; k < length; k++) {
      const [a, b] = [i * length + k, i * length + ((k + 1) % length)],
        [c, d] = [a + length, b + length];
      triangles.push(a, b, d, a, d, c);
    }
  for (const [i, side] of [
    [0, -1],
    [steps, 1],
  ]) {
    // prettier-ignore
    const a = lerp(from, to, i / steps),
      first = corners.length;
    for (const [r, y] of section) corners.push([Math.sin(a) * r, y, -Math.cos(a) * r, side * Math.cos(a), 0, side * Math.sin(a), 0.86]);
    for (let k = 1; k + 1 < length; k++)
      triangles.push(...(side > 0 ? [first, first + k, first + k + 1] : [first, first + k + 1, first + k]));
  }
  writeShared(builder, corners, triangles, color);
}

/** A bench along a ring whose middle is at the joint; it stands behind that, its middle at −z, and looks to it. Joint: `top`, one to each metre. */
export const ringSeat = definePart(
  'ringSeat',
  {
    radius: [5, 0.6, 200, 'm'], // to the middle of the seat
    arc: [1.6, 0.05, TAU, 'radians'],
    deep: [0.4, 0.05, 10, 'm'],
    high: [0.46, 0.05, 10, 'm'],
    thick: [0.055, 0.01, 3, 'm'],
    apart: [1.3, 0.1, 40, 'm'], // between its supports; `closed` stands it on a board all along instead
    closed: [false],
    back: [0, 0, 10, 'm'], // how high its back goes over the seat, 0 for none
    lined: [null], // the colour of the cushion along it
    stuff: ['wood'], // or 'stone', 'polished'
    wood: [OAK],
    stone: [null], // its colour, where it is made of stone
  },
  (into, own) => {
    const { radius, arc, deep, high, thick, apart, closed, back, lined, stuff, detail, seed } = own,
      chance = mulberry32(seed),
      color = C(own.stone ?? own.wood),
      long = radius * arc,
      steps = Math.max(2, Math.ceil(Math.max(arc * [14, 9, 5][detail], long / [0.6, 1.2, 3][detail]))),
      ease = detail > 1 ? 0.001 : Math.min(0.012, thick * 0.3),
      shades = Array.from({ length: steps + 1 }, () => 0.93 + 0.14 * chance()),
      tones = i => shades[i],
      [from, to] = [-arc / 2, arc / 2],
      [inner, outer] = [radius - deep / 2, radius + deep / 2],
      stands = Math.max(2, Math.round(long / apart) + 1),
      inset = Math.min(arc * 0.2, 0.18 / radius);
    within(into, stuff, own, builder => {
      bent(builder, { inner, outer, low: high - thick, high, from, to, steps, ease, tones }, color);
      const under = dim(color, 0.78);
      if (closed)
        bent(
          builder,
          { inner: radius - 0.02, outer: radius + 0.02, low: 0, high: high - thick, from, to, steps, ease: 0.001, tones },
          under,
        );
      else
        for (let i = 0; i < stands; i++) {
          const a = lerp(from + inset, to - inset, i / (stands - 1)),
            half = Math.max(thick * 0.75, 0.035) / radius;
          bent(
            builder,
            {
              inner: inner + deep * 0.12,
              outer: outer - deep * 0.12,
              low: 0,
              high: high - thick,
              from: a - half,
              to: a + half,
              steps: 1,
              ease,
              tones: () => 0.9 + 0.1 * chance(),
            },
            under,
          );
        }
      if (back)
        bent(
          builder,
          { inner: outer - thick * 0.6, outer, low: closed ? 0 : high * 0.6, high: high + back, from, to, steps, ease, tones },
          dim(color, 1.04),
        );
    });
    if (lined !== null)
      within(into, 'cloth', own, builder =>
        bent(
          builder,
          {
            inner: inner + 0.02,
            outer: outer - thick,
            low: high,
            high: high + 0.05,
            from: from + 0.01,
            to: to - 0.01,
            steps,
            ease: 0.018,
            tones: () => 1,
          },
          C(lined),
        ),
      );
    const seats = Math.max(1, Math.floor(long));
    return {
      top: Array.from({ length: seats }, (_, i) => {
        const a = lerp(from, to, (i + 0.5) / seats);
        return standAt(own, [Math.sin(a) * radius, high, -Math.cos(a) * radius], long / seats, deep, { turn: -a });
      }),
    };
  },
);
