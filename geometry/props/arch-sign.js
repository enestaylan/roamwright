/**
 * A sign hung between two piers. The spring of its arch carries a badge. Two curved rails carry the name, each letter standing upright on its own radius.
 * Its foot is the lowest point of the middle hoop, its back at z = 0.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
 * import { archFrame, radialLetters, piercedBadge } from 'roamwright/geometry/props/arch-sign.js';
 *
 * buildThing(new GeometryBuilder(), 'archSign', { text: 'GARDENS' });
 * buildThing(new GeometryBuilder(), 'archSign', { wide: 12, text: 'HALL', badge: { sides: 4 }, bays: 10 });
 * const into = new GeometryBuilder();
 * const { name, hub } = archFrame(into, { wide: 6, deep: 0.24 });
 * radialLetters(into, { at: name.at, fits: name, text: 'PIER' });
 * piercedBadge(into, { at: hub.at, fits: hub, sides: 6 });
 * ```
 *
 * @level part
 * @need a steel arch with lettering between piers, a word round a circle, a polygonal badge with a round hole
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { arcOf } from './painted-line.js';
import { addSheet, writeShared } from './shared-corners.js';
import { metalBench } from './sheet-metal.js';
import { letterRow, strokesOf } from './stroke-letters.js';

const HALF = Math.PI / 2,
  INNER = 0.6, // radius of the inner chord beside the outer
  HUB = 0.36,
  SECTIONS = [64, 40, 24];

/**
 * The room the frame takes, from fixing to fixing. The letters stand forward of its front tube.
 *
 * @param {{wide?: number, deep?: number, span?: number, bar?: number}} [options] As `archFrame` takes them.
 * @returns {{wide: number, deep: number, high: number, radius: number}} The frame and the radius of its outer rail, in metres.
 */
export function archSize({ wide = 8, deep = 0.32, span = 0.68, bar = 0.044 } = {}) {
  const radius = (wide * span) / 2;
  return { wide, deep, high: radius * (1 + HUB) + bar, radius };
}

/**
 * A half-round frame with a beam each side. Joints are the centre of the mounting rail (`name`), the centre of the hoop (`hub`) and both `ends` for fixing to the piers.
 */
export const archFrame = definePart(
  'archFrame',
  {
    wide: [8, 1, 40, 'm'],
    deep: [0.32, 0.06, 2, 'm'],
    span: [0.68, 0.3, 0.95, 'times'], // share of the width under the arch
    bar: [0.044, 0.006, 0.2, 'm'],
    bays: [14, 4, 40], // braces round the arch
    steel: [0x28534a],
  },
  (into, own) => {
    const { wide, deep, bar, steel, detail } = own,
      { radius } = archSize(own),
      hub = radius * HUB,
      middle = hub + bar / 2,
      front = deep - bar / 2,
      back = bar / 2,
      inner = radius * INNER,
      rail = (radius + inner) / 2,
      bays = Math.round(own.bays),
      half = wide / 2;
    if (bar * 2 >= Math.min(deep, hub)) throw new RangeError('archFrame needs room between the bars');
    within(into, 'iron', own, builder => {
      const { tube, casing } = metalBench(builder, own, steel),
        brace = (a, b) => tube([a, b], { thick: bar * 0.58, sunk: true }),
        round = (r, z, closed = false) => {
          const path = arcOf(r, { to: closed ? 4 * HALF : 2 * HALF, each: Math.PI / SECTIONS[detail] });
          tube(
            path.map(([x, y]) => [x, y + middle, z]),
            { thick: bar, closed },
          );
        },
        at = (r, i, z) => [r * Math.cos((Math.PI * i) / bays), middle + r * Math.sin((Math.PI * i) / bays), z];
      round(hub, front, true);
      round(rail, front);
      for (const r of [inner, radius]) round(r, back);
      for (let i = 0; i <= bays; i++) {
        const mount = at(rail, i, front);
        for (const r of [inner, radius]) {
          brace(at(r, i, back), mount);
          if (i < bays) brace(at(r, i, back), at(r === inner ? radius : inner, i + 1, back));
        }
      }
      // The lower chord of each wing comes to the hoop. The outer chord of the arch sits on it.
      for (const side of [-1, 1]) {
        const x = side * half,
          end = x - (side * bar) / 2,
          start = side * hub,
          top = middle + hub,
          count = Math.max(2, Math.round((half - hub) / hub));
        casing([Math.min(x, end), middle - bar, 0], [Math.max(x, end), top + bar, deep]);
        for (const z of [back, front]) {
          for (const y of [middle, top])
            tube(
              [
                [start, y, z],
                [end, y, z],
              ],
              { thick: bar },
            );
          for (let i = 0; i < count; i++) {
            const a = start + ((end - start) * i) / count,
              b = start + ((end - start) * (i + 1)) / count;
            brace([a, middle, z], [a, top, z]);
            brace([a, middle, z], [b, top, z]);
            brace([a, top, z], [b, middle, z]);
          }
        }
        for (const y of [middle, top]) brace([start, y, back], [start, y, front]);
      }
    });
    return {
      hub: standAt(own, [0, middle, front], hub * 2),
      name: standAt(own, [0, middle, deep - bar * 0.1], rail * 2, undefined, { high: radius - inner }),
      ends: [-half, half].map(x => standAt(own, [x, middle, deep / 2], bar / 2, deep, { high: hub })),
    };
  },
);

/**
 * A single line of solid letters, each tangent to the same circle. The joint at the centre gives its diameter and the height available.
 * Returns `feet` in reading order, including spaces. The angular gap stays even between letters of different breadths.
 */
export const radialLetters = definePart(
  'radialLetters',
  {
    text: ['OPEN'],
    radius: [null, 0.05, 100, 'm'],
    sweep: [2.76, 0.05, 6.28, 'rad'],
    high: [null, 0.005, 40, 'm'],
    stroke: [0.2, 0.02, 0.4, 'times'],
    out: [0.06, 0.001, 3, 'm'],
    rim: [0.24, 0, 0.8, 'times'],
    rimColor: [0x515351],
    color: [0xeeeae1],
    of: ['polished'],
  },
  (into, own) => {
    const { text, fits, sweep, stroke, out, rim, rimColor, color, of, bone, detail } = own,
      radius = own.radius ?? (fits?.wide ?? 2) / 2,
      row = [...text.normalize('NFC').toUpperCase()],
      widths = row.map(char => strokesOf(char).wide + stroke),
      length = widths.reduce((a, b) => a + b, 0),
      // The feet lie closer together than the heads. Allow for that when fitting a long name.
      high = Math.min(own.high ?? (fits?.high ?? radius * 0.45) * 0.78, (radius * sweep) / (length + sweep / 2)),
      foot = radius - high / 2,
      gap = (sweep - (length * high) / foot) / Math.max(1, row.length - 1);
    let left = -sweep / 2;
    const feet = row.map((char, i) => {
      const angle = (widths[i] * high) / foot,
        turn = row.length === 1 ? 0 : left + angle / 2,
        joint = standAt(own, [foot * Math.sin(turn), foot * Math.cos(turn), 0], widths[i] * high);
      joint.at.multiply(new Matrix4().makeRotationZ(-turn));
      letterRow(into, { text: char, at: joint.at, bone, detail, high, stroke, out, rim, rimColor, color, of });
      left += angle + gap;
      return joint;
    });
    return { feet };
  },
);

/** A metal plate cut to a regular polygon, with a hole bored through its centre. Its corners touch the circle of the joint. */
export const piercedBadge = definePart(
  'piercedBadge',
  {
    radius: [null, 0.01, 10, 'm'],
    sides: [3, 3, 16],
    hole: [0.54, 0.05, 0.94, 'times'], // share of the distance to a flat
    thick: [0.045, 0.002, 1, 'm'],
    color: [0x28534a],
  },
  (into, own) => {
    const { fits, thick, color, detail } = own,
      radius = own.radius ?? (fits?.wide ?? 1) / 2,
      sides = Math.round(own.sides),
      half = Math.PI / sides,
      flat = radius * Math.cos(half),
      hole = flat * own.hole,
      pieces = Math.ceil((2 * SECTIONS[detail]) / sides),
      corners = [],
      triangles = [],
      sheet = (points, normal) => addSheet(corners, triangles, points, normal);
    for (let side = 0; side < sides; side++) {
      const angle = HALF + (2 * side + 1) * half,
        normal = [Math.cos(angle), Math.sin(angle), 0],
        edge = i => {
          const offset = ((2 * i) / pieces - 1) * half,
            x = Math.cos(angle + offset),
            y = Math.sin(angle + offset),
            r = flat / Math.cos(offset);
          return { outer: [r * x, r * y], inner: [hole * x, hole * y], inward: [-x, -y, 0] };
        };
      for (let i = 0; i < pieces; i++) {
        const start = edge(i),
          finish = edge(i + 1);
        for (const z of [0, thick]) {
          const face = [start.outer, finish.outer, finish.inner, start.inner].map(p => [...p, z]);
          sheet(z ? face : face.reverse(), [0, 0, z ? 1 : -1]);
        }
        sheet(
          [
            [...start.outer, 0],
            [...finish.outer, 0],
            [...finish.outer, thick],
            [...start.outer, thick],
          ],
          normal,
        );
        sheet(
          [
            [...finish.inner, 0],
            [...start.inner, 0],
            [...start.inner, thick],
            [...finish.inner, thick],
          ],
          [finish.inward, start.inward, start.inward, finish.inward],
        );
      }
    }
    within(into, 'iron', own, builder => writeShared(builder, corners, triangles, C(color)));
    return { face: standAt(own, [0, 0, thick], radius * 2) };
  },
);
