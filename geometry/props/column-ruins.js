/**
 * What is left of a column: the shaft that stands, snapped off, and the drums of one that fell, in the order they lay in it.
 *
 * ```js
 * import { standing } from 'roamwright/geometry/props/craft.js';
 * import { brokenColumn } from 'roamwright/geometry/props/column-ruins.js';
 *
 * brokenColumn(into, { at: standing(6, 0, 2), high: 2.6, wide: 0.9 });
 * ```
 *
 * @level part
 * @need a broken column, or the drums of a fallen one
 * @module
 */
import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { ringed } from './limb.js';
import { LIMESTONE } from './ruin-parts.js';

const COLUMN = {
  wide: [0.8, 0.05, 30, 'm'], // across its foot
  flutes: [16, 0, 48], // 0 for a smooth one
  drum: [0.95, 0.05, 20, 'm'], // how high each of its drums is
  stone: [LIMESTONE],
};

// A length of a column up its own axis, flat or snapped off at its top.
function shaft(builder, { low, high, foot, head, flutes, drum, snapped, color, chance, detail }) {
  const sides = flutes && detail < 2 ? flutes * [4, 2][detail] : [28, 16, 9][detail],
    lean = snapped * foot * (0.5 + 0.9 * chance()),
    facing = chance() * TAU,
    turns = [chance() * TAU, chance() * TAU],
    chips = Array.from(
      { length: sides },
      (_, k) =>
        (Math.sin((k / sides) * TAU * 3 + turns[0]) * 0.6 + Math.sin((k / sides) * TAU * 7 + turns[1]) * 0.4 + (chance() - 0.5) * 0.3) *
        snapped *
        foot *
        0.09,
    ),
    levels = [];
  for (let y = low; y < high - 0.02; y += drum) {
    const top = Math.min(high, y + drum);
    if (detail > 1) levels.push([y, 0]);
    else levels.push([y, 0.022], [y + 0.012, 0], [lerp(y, top, 0.5), 0], [top - 0.012, 0]);
    if (top >= high - 0.02 && !snapped) levels.push([high, 0.022]);
  }
  if (detail > 1 || snapped) levels.push([high, 0]);
  const shades = new Map(),
    shade = y => {
      const at = Math.floor((y - low) / drum + 1e-4);
      if (!shades.has(at)) shades.set(at, 0.9 + 0.16 * chance());
      return shades.get(at);
    },
    ringAt = (y, inward, share) =>
      Array.from({ length: sides }, (_, k) => {
        const a = (k / sides) * TAU,
          groove = flutes && detail < 2 ? 0.055 * Math.abs(Math.sin((a * flutes) / 2)) ** 0.7 : 0,
          r = (lerp(foot, head, clamp((y - low) / (high - low), 0, 1)) / 2) * (1 - groove) * share - inward * foot,
          // the drums under the break stay whole
          broken = snapped && y > high - drum ? ((lean * (Math.cos(a - facing) - 1)) / 2 + chips[k]) * sstep(high - drum, high, y) : 0;
        return [
          Math.sin(a) * r,
          Math.max(low, y + broken * (share < 1 ? 0.4 + 0.6 * share : 1)),
          Math.cos(a) * r,
          shade(Math.min(y, high - 0.03)) * (inward ? 0.6 : 1 - groove * 2.4 * share),
        ];
      });
  ringed(
    builder,
    [
      ringAt(low, 0.022, 0.001),
      ...levels.map(([y, inward]) => ringAt(y, inward, 1)),
      ringAt(high + (snapped ? foot * 0.03 : 0), 0, 0.72),
      ringAt(high - (snapped ? foot * 0.05 : 0), 0, 0.35),
      ringAt(high, 0, 0.001),
    ],
    color,
  );
}

/** What stands of a column: its foot, and as much of the shaft as was left. Joints: `top`, `foot`. */
export const brokenColumn = definePart(
  'brokenColumn',
  {
    high: [2.4, 0.1, 80, 'm'],
    snapped: [0.8, 0, 2], // how rough its break is, 0 for a column that stands whole
    narrows: [0.02, 0, 0.3], // how much, to a metre
    base: [0.22, 0, 6, 'm'], // how high its foot is, 0 for none
    capital: [0, 0, 6, 'm'], // how high its head is, on a whole one
    lean: [0, -1.2, 1.2, 'radians'],
    founded: [0.3, 0, 20, 'm'], // how far its foot goes into the ground
    ...COLUMN,
  },
  (into, own) => {
    const { high, snapped, narrows, wide, base, capital, lean, founded, flutes, drum, stone, detail, seed } = own,
      chance = mulberry32(seed),
      color = C(stone, 0.05, chance),
      head = Math.max(wide * 0.5, wide - narrows * high),
      frame = new THREE.Matrix4().makeRotationZ(-lean),
      at = own.at ? own.at.clone().multiply(frame) : frame,
      round = [32, 20, 10][detail],
      roll = (r, y, tone = 1) =>
        Array.from({ length: round }, (_, k) => [Math.sin((k / round) * TAU) * r, y, Math.cos((k / round) * TAU) * r, tone]);
    within(into, 'stone', { at, bone: own.bone }, builder => {
      if (base) {
        const r = wide * 0.72;
        builder.box(0, -founded, 0, wide * 1.55, founded + base * 0.45, wide * 1.55, color);
        ringed(builder, [[r, 0.45], [r * 1.04, 0.58], [r * 1.02, 0.72], [r * 0.86, 0.78], [r * 0.84, 0.86], [r * 0.8, 0.97], [wide * 0.4, 1]].map(([out, up]) => roll(out, up * base, 0.94)), color); // prettier-ignore
      }
      shaft(builder, {
        low: base ? base * 0.98 : -founded,
        high: high - capital,
        foot: wide,
        head,
        flutes,
        drum,
        snapped,
        color,
        chance,
        detail,
      });
      if (capital) {
        ringed(builder, [[head / 2, 0], [head * 0.56, 0.1], [head * 0.52, 0.16], [head * 0.62, 0.42], [head * 0.78, 0.62], [head * 0.74, 0.66]].map(([out, up]) => roll(out, high - capital * (1 - up), 0.97)), color); // prettier-ignore
        builder.box(0, high - capital * 0.36, 0, head * 1.7, capital * 0.36, head * 1.7, color);
      }
    });
    return { top: standAt({ at, bone: own.bone }, [0, high, 0], head, head), foot: standAt(own, [0, 0, 0], wide * 1.5, wide * 1.5) };
  },
);

/** The drums of a column as they lie where it fell, in a line along x, rolled a little apart. Joints: `drums`, one by one. */
export const fallenDrums = definePart(
  'fallenDrums',
  {
    count: [4, 1, 40],
    apart: [0.25, 0, 10, 'm'],
    strayed: [0.35, 0, 2], // how far each has rolled out of the line, a share of its breadth
    sunk: [0.12, 0, 0.8], // the share of it that is in the ground
    ...COLUMN,
  },
  (into, own) => {
    const { count, apart, strayed, sunk, wide, flutes, drum, stone, detail, seed } = own,
      chance = mulberry32(seed),
      frame = own.at ?? new THREE.Matrix4(),
      color = C(stone, 0.05, chance),
      drums = [];
    let x = -(count * (drum + apart)) / 2;
    for (let i = 0; i < count; i++) {
      const across = wide * (1 - i * 0.015),
        place = [x + drum / 2, across * (0.5 - sunk), (chance() - 0.5) * 2 * strayed * wide],
        turn = (chance() - 0.5) * strayed * 1.3,
        lying = new THREE.Matrix4()
          .makeRotationY(turn)
          .multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 2))
          .multiply(new THREE.Matrix4().makeRotationY(chance() * TAU))
          .setPosition(...place);
      within(into, 'stone', { at: frame.clone().multiply(lying), bone: own.bone }, builder =>
        shaft(builder, {
          low: -drum / 2,
          high: (drum / 2) * (0.75 + 0.25 * chance()),
          foot: across,
          head: across * 0.985,
          flutes,
          drum: drum * 1.1,
          snapped: i === count - 1 ? 0.8 : 0,
          color,
          chance,
          detail,
        }),
      );
      drums.push(standAt(own, [place[0], across * (1 - sunk), place[2]], drum * 0.8, across * 0.4, { turn }));
      x += drum + apart * (0.5 + chance());
    }
    return { drums };
  },
);
