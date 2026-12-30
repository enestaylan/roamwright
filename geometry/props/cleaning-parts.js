/**
 * What a house is kept clean with: a bin with its lid, square on wheels or round with a bag in it, the folded sign that warns of a wet floor, a mop in its bucket, and
 * the cage of bars where the bags wait to be fetched. Each stands upright at its joint, x across and its front to +z.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { barredCage, lidBin, mopBucket } from 'roamwright/geometry/props/cleaning-parts.js';
 *
 * const into = new GeometryBuilder();
 * lidBin(into, { round: true, wide: 0.5, high: 0.7, opened: 0 });
 * mopBucket(into, { color: 0x2f6fb0 });
 * barredCage(into, { wide: 3, deep: 1.1, high: 1.5, every: 0.4 });
 * ```
 *
 * @level part
 * @need a waste bin with a lid or a bag, a wet floor sign, a mop and bucket, a cage for bags of rubbish
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { standAt, within } from './craft.js';
import { metalBench, RUBBER, STEEL } from './sheet-metal.js';
import { writeShared } from './shared-corners.js';
import { paintedLine } from './painted-line.js';
import { letterRow } from './stroke-letters.js';
import { turned, turnedAt } from './turned.js';

const YELLOW = 0xe8bd1c,
  MOP_WATER = 0x6e7672;

// A box that widens to its top, `foot` and `top` its half sizes `[x, z]`, from one height to another; its top is open.
function flaredBox(builder, foot, top, [low, high], color, isInside = false) {
  const corners = [],
    triangles = [];
  for (const [ax, az, bx, bz] of [
    [-1, 1, 1, 1],
    [1, 1, 1, -1],
    [1, -1, -1, -1],
    [-1, -1, -1, 1],
  ]) {
    const [nx, nz] = [(ax + bx) / 2, (az + bz) / 2],
      back = nx ? foot[0] - top[0] : foot[1] - top[1],
      long = Math.hypot(high - low, back),
      side = isInside ? -1 : 1,
      normal = [(nx * (high - low) * side) / long, (back * side) / long, (nz * (high - low) * side) / long],
      first = corners.length;
    corners.push(
      [ax * foot[0], low, az * foot[1], ...normal, 0.8],
      [bx * foot[0], low, bz * foot[1], ...normal, 0.8],
      [bx * top[0], high, bz * top[1], ...normal, 1],
      [ax * top[0], high, az * top[1], ...normal, 1],
    );
    triangles.push(...(isInside ? [first, first + 2, first + 1, first, first + 3, first + 2] : [first, first + 1, first + 2, first, first + 2, first + 3])); // prettier-ignore
  }
  writeShared(builder, corners, triangles, color);
}

/** A bin: square, on two wheels, with a lid on a hinge, or round, with the edge of its bag over the rim. Joint: `inside`, `top`. */
export const lidBin = definePart(
  'lidBin',
  {
    wide: [0.48, 0.1, 2, 'm'],
    deep: [0.54, 0.1, 2, 'm'],
    high: [0.92, 0.15, 2, 'm'],
    foot: [0.78, 0.4, 1, 'times'], // how wide it is below
    round: [false], // of `wide` across
    wheels: [true],
    lid: [true],
    opened: [0, 0, 4.2, 'radians'], // how far the lid is thrown back
    bag: [null], // the colour of the bag in it
    text: [null],
    of: ['cloth'],
    color: [0x3f4a50],
    lidColor: [null], // as the bin, if not said
    ink: [0xf0f0ea],
  },
  (into, own) => {
    const { wide, round, high, foot, wheels, lid, opened, bag, text, of, color, ink, detail, seed } = own,
      deep = round ? wide : own.deep,
      [x, z] = [wide / 2, deep / 2],
      body = high - (lid ? 0.05 : 0),
      low = wheels ? 0.06 : 0,
      sides = [28, 14, 8][detail];
    within(into, of, own, builder => {
      const { casing, tube } = metalBench(builder, own, color);
      if (round)
        turned(
          builder,
          [[0, low, 0.5], [x * foot, low, 0.8], [x * 0.98, body - 0.05], [x, body - 0.05], [x, body], [x * 0.95, body], [x * foot * 0.95, low + 0.02, 0.4], [0, low + 0.02, 0.4]], // prettier-ignore
          { sides },
          C(color),
        );
      else {
        flaredBox(builder, [x * foot, z * foot], [x * 0.95, z * 0.95], [low, body], C(color));
        flaredBox(builder, [x * foot * 0.94, z * foot * 0.94], [x * 0.91, z * 0.91], [low + 0.02, body], C(color).map(value => value * 0.4), true); // prettier-ignore
        casing([-x * foot * 0.94, low, -z * foot * 0.94], [x * foot * 0.94, low + 0.02, z * foot * 0.94], { tone: 0.4 });
        for (const s of [-1, 1]) {
          casing([-x, body - 0.045, s * z * 0.93 - 0.012], [x, body, s * z * 0.93 + 0.012]);
          casing([s * x * 0.94 - 0.012, body - 0.045, -z * 0.93], [s * x * 0.94 + 0.012, body, z * 0.93]);
        }
        if (wheels) tube([[-x * 0.7, body - 0.04, -z - 0.05], [x * 0.7, body - 0.04, -z - 0.05]], { thick: 0.026 }); // prettier-ignore
      }
      if (lid) {
        const shade = C(own.lidColor ?? color),
          turnsAt = new Matrix4()
            .makeTranslation(0, body + 0.002, -z)
            .multiply(new Matrix4().makeRotationX(-opened))
            .multiply(new Matrix4().makeTranslation(0, 0, z));
        if (round)
          turnedAt(builder, turnsAt, [[x * 0.97, 0, 0.6], [x + 0.014, 0], [x + 0.014, 0.018], [x * 0.7, 0.05], [0, 0.056]], { sides }, shade); // prettier-ignore
        else {
          const { plate } = metalBench(builder, own, own.lidColor ?? color),
            put = (px, py, pz) => {
              const e = turnsAt.elements;
              return [e[12] + px, e[13] + py * e[5] + pz * e[9], e[14] + py * e[6] + pz * e[10]];
            };
          plate(put(0, 0.018, -z - 0.01), put(0, 0.03, 0), wide + 0.03, 0.022);
          plate(put(0, 0.03, 0), put(0, 0.018, z + 0.015), wide + 0.03, 0.022);
        }
      }
    });
    if (wheels)
      within(into, 'cloth', own, builder => {
        for (const s of [-1, 1])
          turnedAt(
            builder,
            new Matrix4().makeRotationZ(Math.PI / 2).setPosition(s * x * foot * 0.86 + 0.02, 0.075, -z * foot),
            [[0, 0], [0.075, 0], [0.075, 0.04], [0, 0.04]], // prettier-ignore
            { sides: detail ? 8 : 18 },
            C(RUBBER),
          );
      });
    if (bag !== null && detail < 2)
      within(into, 'polished', own, builder => {
        const chance = mulberry32(seed),
          waves = Array.from({ length: 5 }, () => chance() * 6.28),
          drawn = (angle, y) => 1 + 0.012 * Math.sin(angle * 9 + waves[0]) + (y < body ? 0.02 * Math.sin(angle * 5 + waves[1]) : 0),
          rim = [[0.92, body - 0.14, 0.7], [0.92, body + 0.008], [1.05, body + 0.01], [1.075, body - 0.09, 0.9]]; // prettier-ignore
        if (round)
          turned(builder, rim.map(([share, y, bright]) => [x * share, y, bright]), { sides: 40, drawn }, C(bag)); // prettier-ignore
        else {
          const { casing } = metalBench(builder, own, bag);
          for (const s of [-1, 1]) {
            casing([-x - 0.003, body - 0.08 - 0.02 * chance(), s * (z * 0.93 + 0.014) - 0.002], [x + 0.003, body + 0.003, s * (z * 0.93 + 0.014) + 0.002]); // prettier-ignore
            casing([s * (x * 0.94 + 0.014) - 0.002, body - 0.08 - 0.02 * chance(), -z], [s * (x * 0.94 + 0.014) + 0.002, body + 0.003, z]);
          }
        }
      });
    if (text && detail < 2) {
      const lean = Math.atan((z * 0.95 - z * foot) / (body - low)),
        y = low + (body - low) * 0.55;
      letterRow(into, {
        at: standAt(own, [0, y, round ? x * (foot + (0.98 - foot) * 0.55) + 0.004 : z * (foot + (0.95 - foot) * 0.55) + 0.003]).at.multiply(new Matrix4().makeRotationX(lean)), // prettier-ignore
        bone: own.bone,
        text,
        high: high * 0.07,
        fit: wide * 0.62,
        color: ink,
        detail,
      });
    }
    return { inside: standAt(own, [0, low + 0.03, 0], wide * foot * 0.9, deep * foot * 0.9), top: standAt(own, [0, high, 0], wide, deep) };
  },
);

/** Two boards that lean on each other, with a warning on both, in words or, where it `warns`, as the sign of a triangle with a stroke and a dot in it. Joint: `top`. */
export const foldedSign = definePart(
  'foldedSign',
  {
    wide: [0.3, 0.1, 1.5, 'm'],
    high: [0.62, 0.15, 2, 'm'],
    lean: [0.24, 0.05, 0.7, 'radians'],
    text: ['WET\nFLOOR'], // an empty string for none
    warns: [false],
    of: ['cloth'],
    color: [YELLOW],
    ink: [0x1d1d1b],
  },
  (into, own) => {
    const { wide, high, lean, text, warns, of, color, ink, detail } = own,
      foot = high * Math.sin(lean),
      top = high * Math.cos(lean),
      rows = text?.split('\n').length ?? 1,
      size = Math.min((high * 0.34) / rows, wide * 0.24),
      leans = Math.atan((foot * 0.9 - 0.012) / (top - high * 0.1)), // the boards themselves
      wrote = top * 0.24; // how high the last row stands
    within(into, of, own, builder => {
      const { plate } = metalBench(builder, own, color);
      for (const s of [-1, 1]) {
        plate([0, high * 0.1, s * foot * 0.9], [0, top, s * 0.012], wide, 0.014);
        for (const side of [-1, 1])
          plate([side * wide * 0.4, 0, s * foot], [side * wide * 0.4, high * 0.11, s * foot * 0.89], wide * 0.16, 0.014);
      }
    });
    if (detail < 2)
      for (const s of [1, -1]) {
        const onBoard = standAt(own, [0, wrote, s * (0.012 + (top - wrote) * Math.tan(leans) + 0.0085)], undefined, undefined, {
          turn: s > 0 ? 0 : Math.PI,
        });
        onBoard.at.multiply(new Matrix4().makeRotationX(-leans));
        if (text) letterRow(into, { at: onBoard.at, bone: own.bone, text, high: size, fit: wide * 0.8, color: ink, detail });
        if (warns)
          within(into, 'cloth', onBoard, builder => {
            const half = wide * 0.34,
              up = (text ? rows * size * 1.5 : 0) + half * 0.4,
              line = (points, more) => paintedLine(builder, points.map(([x, y]) => [x * half, up + y * half]), { over: 0.001, wide: half * 0.16, ...more }, C(ink)); // prettier-ignore
            line([[-1, 0], [1, 0], [0, 1.72]], { closed: true }); // prettier-ignore
            line([[0, 0.55], [0, 1.08]]); // prettier-ignore
            line([[0, 0.28], [0, 0.42]]); // prettier-ignore
          });
      }
    return { top: standAt(own, [0, top, 0], wide) };
  },
);

/** A bucket on castors with a press over it, and the mop standing in it. Joints: `inside`, `handle`, the mop's upper end. */
export const mopBucket = definePart(
  'mopBucket',
  {
    wide: [0.3, 0.1, 1, 'm'],
    deep: [0.42, 0.1, 1.2, 'm'],
    high: [0.34, 0.1, 1, 'm'],
    mop: [1.35, 0, 2.5, 'm'], // how long; 0 for none
    full: [0.55, 0, 1],
    color: [YELLOW],
    press: [0x9a2f26],
    strings: [0xc9c4b6],
  },
  (into, own) => {
    const { wide, deep, high, mop, full, color, press, strings, detail } = own,
      [x, z] = [wide / 2, deep / 2],
      low = 0.06,
      head = [0, high + 0.05, -z * 0.45],
      end = [x * 0.5, high * 0.3 + mop, -z * 1.3];
    within(into, 'cloth', own, builder => {
      flaredBox(builder, [x * 0.76, z * 0.8], [x, z], [low, high], C(color));
      flaredBox(builder, [x * 0.72, z * 0.76], [x * 0.95, z * 0.96], [low + 0.01, high], C(color).map(value => value * 0.6), true); // prettier-ignore
      const { casing } = metalBench(builder, own, color);
      casing([-x * 0.76, low, -z * 0.8], [x * 0.76, low + 0.012, z * 0.8]);
      const red = metalBench(builder, own, press);
      red.casing([-x * 0.94, high * 0.62, -z * 0.98], [x * 0.94, high + 0.08, -z * 0.86]);
      red.casing([-x * 0.94, high - 0.02, -z * 0.1], [x * 0.94, high + 0.08, -z * 0.0]);
      for (const s of [-1, 1]) red.casing([s * x * 0.94 - 0.01, high - 0.02, -z * 0.98], [s * x * 0.94 + 0.01, high + 0.08, 0]);
      if (full) metalBench(builder, own, MOP_WATER).casing([-x * 0.86, high * full - 0.004, -z * 0.86], [x * 0.86, high * full, z * 0.88]);
      const rubber = C(RUBBER);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) turnedAt(builder, new Matrix4().makeRotationZ(Math.PI / 2).setPosition(sx * x * 0.66 + 0.012, 0.03, sz * z * 0.7), [[0, 0], [0.03, 0], [0.03, 0.024], [0, 0.024]], { sides: detail ? 6 : 12 }, rubber); // prettier-ignore
      if (mop) {
        const { tube, chance } = metalBench(builder, own, strings);
        for (let i = 0; i < (detail ? 5 : 16); i++) {
          const angle = (i / (detail ? 5 : 16)) * Math.PI * 2,
            far = 0.05 + 0.03 * chance();
          tube([head, [head[0] + Math.cos(angle) * far, head[1] - 0.09, head[2] + Math.sin(angle) * far * 0.8], [head[0] + Math.cos(angle) * far * 0.8, head[1] - 0.2 - 0.05 * chance(), head[2] + Math.sin(angle) * far * 0.7]], { thick: 0.016, bend: 0.03 }); // prettier-ignore
        }
      }
    });
    if (mop) within(into, 'polished', own, builder => metalBench(builder, own, STEEL).tube([head, end], { thick: 0.024 }));
    return { inside: standAt(own, [0, high * full, 0]), handle: standAt(own, end) };
  },
);

/** A cage of iron bars, open above, for what waits outside: bags of rubbish, bottles of gas. A gate in its front stands `ajar`. Joint: `floor`. */
export const barredCage = definePart(
  'barredCage',
  {
    wide: [2, 0.4, 20, 'm'],
    deep: [1, 0.3, 10, 'm'],
    high: [1.5, 0.3, 4, 'm'],
    every: [0.15, 0.06, 2, 'm'], // from bar to bar at the most
    gate: [0.8, 0, 3, 'm'], // the breadth of its gate, at the right of its front; 0 for none
    ajar: [0, 0, 3, 'radians'],
    thick: [0.035, 0.01, 0.2, 'm'], // of its frame; its bars are half of that
    metal: [0x24272a],
  },
  (into, own) => {
    const { deep, high, every, ajar, thick, metal } = own,
      [x, z] = [own.wide / 2 - thick / 2, deep / 2 - thick / 2],
      gate = Math.min(own.gate, 2 * x - thick),
      hinge = x - gate,
      foot = 0.06,
      top = high - thick / 2,
      swung = [hinge + gate * Math.cos(ajar), z + gate * Math.sin(ajar)];
    within(into, 'iron', own, builder => {
      const { plate } = metalBench(builder, own, metal),
        post = (at, wide, low = 0) => plate([at[0], low, at[1]], [at[0], top, at[1]], wide, wide, { ease: 0 }),
        side = (a, b) => {
          for (const y of [foot, top]) plate([a[0], y, a[1]], [b[0], y, b[1]], thick, thick, { ease: 0 });
          // The distant outline keeps every rail and hinge. Space the thin infill evenly between them.
          const spacing = own.detail === 2 ? every * 3 : every,
            count = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / spacing);
          for (let i = 1; i < count; i++)
            post(
              [0, 1].map(k => a[k] + ((b[k] - a[k]) * i) / count),
              thick / 2,
              foot,
            );
        };
      for (const at of [[-x, -z], [x, -z], [-x, z], [x, z]]) post(at, thick); // prettier-ignore
      side([-x, -z], [x, -z]);
      side([-x, -z], [-x, z]);
      side([x, -z], [x, z]);
      side([-x, z], [hinge, z]);
      if (!gate) return;
      post([hinge, z], thick);
      side([hinge, z], swung);
      if (ajar) post(swung, thick / 2, foot);
    });
    return { floor: standAt(own, [0, 0, 0], own.wide - 2 * thick, deep - 2 * thick, { high }) };
  },
);
