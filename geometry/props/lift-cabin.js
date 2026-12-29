/**
 * What a lift is made from: the cabin with its lamp, its rail, its looking-glass and its floor, and the plate of buttons that stands in it and beside its doors. Its doors are
 * `hungLeaf` (`hung-doors.js`), its own and those of each landing.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { buttonPlate, liftCabin } from 'roamwright/geometry/props/lift-cabin.js';
 *
 * const into = new GeometryBuilder(),
 *   { plate } = liftCabin(into, { wide: 1.4, deep: 1.5, walls: 'wood' });
 * const { buttons } = buttonPlate(into, { at: plate.at, names: ['-1', '0', '1', '2'] }); // the middle of each, for whoever presses it
 * console.log(buttons.length); // 4
 * ```
 *
 * @level part
 * @need the cabin of a lift and its plate of buttons
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { metalBench, STEEL } from './sheet-metal.js';
import { letterRow } from './stroke-letters.js';
import { timber } from './timber.js';
import { turnedAt } from './turned.js';

const SHEET = 0.03, // metres thick: a wall of the cabin
  SEAM = 0.006, // metres between two panels
  GLASS = 0xb9c9c8,
  WALLS = ['panel', 'wood', 'glass'],
  LIES = 0.004, // metres a floor lies over what carries it
  FACE = 0.004, // metres a plate stands out
  ROUND = 0.016, // metres, half a button
  APART = 0.052, // metres from the middle of one button to the next
  WINDOW = [0.09, 0.055], // metres of the pane a storey's name shines in
  SILVER = 0xdfe6e6, // its looking-glass, where nobody draws what is seen in it
  DARK = 0x121416;

/**
 * A plate of round buttons, one to each name, from the lowest upwards, with a dark pane over them for the name of the storey the lift is at. It hangs with its back at its
 * joint, its middle there, and faces +z. Joints: `buttons`, the middle of each one's face, in the order of the names; `pane`, the middle of the pane, null without one.
 */
export const buttonPlate = definePart(
  'buttonPlate',
  {
    names: [['']], // one button each; '' for one with nothing on it, as beside a landing's door
    columns: [1, 1, 6],
    pane: [true],
    wide: [null, 0.05, 1, 'm'], // as its buttons need it, if not said
    color: [STEEL],
    ink: [0x202224],
  },
  (into, own) => {
    const { names, columns, pane, color, ink, detail } = own,
      rows = Math.ceil(names.length / columns),
      isNamed = names.some(Boolean),
      each = isNamed ? APART * 1.55 : APART, // the name stands beside its button
      wide = own.wide ?? Math.max(pane ? WINDOW[0] + 0.03 : 0, columns * each + 0.03),
      top = pane ? WINDOW[1] + 0.03 : 0,
      high = rows * APART + 0.03 + top,
      buttons = names.map((_, i) => {
        const column = i % columns,
          row = Math.floor(i / columns);
        return [(column - (columns - 1) / 2) * each + (isNamed ? each * 0.2 : 0), -high / 2 + 0.015 + (row + 0.5) * APART, FACE];
      }),
      window = pane ? [0, high / 2 - 0.018 - WINDOW[1] / 2, FACE + 0.001] : null;
    within(into, 'iron', own, builder => {
      metalBench(builder, own, color).casing([-wide / 2, -high / 2, 0], [wide / 2, high / 2, FACE]);
      if (detail < 2)
        for (const [x, y, z] of buttons) {
          const place = new Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y, z - 0.001);
          turnedAt(builder, place, [[ROUND + 0.004, 0, 0.55], [ROUND + 0.004, 0.003, 0.6], [ROUND, 0.003, 0.5], [ROUND * 0.92, 0.008], [0, 0.0085, 1.08]], { sides: detail ? 8 : 18 }, C(color)); // prettier-ignore
        }
    });
    if (window)
      within(into, 'polished', own, builder => {
        const [x, y] = window;
        metalBench(builder, own, DARK).casing(
          [x - WINDOW[0] / 2, y - WINDOW[1] / 2, 0],
          [x + WINDOW[0] / 2, y + WINDOW[1] / 2, FACE + 0.001],
        );
      });
    if (detail < 2)
      names.forEach((text, i) => {
        if (!text) return;
        const [x, y] = buttons[i];
        letterRow(into, { at: standAt(own, [x - ROUND - 0.018, y - 0.007, FACE]).at, text, high: 0.014, fit: 0.024, color: ink });
      });
    return { buttons: buttons.map(place => standAt(own, place)), pane: window && standAt(own, window) };
  },
);

/**
 * The cabin, its joint in the middle of its floor, its door to +z: a floor, three walls, what stands at both sides of the doorway and over it, a ceiling with a lamp let into
 * it, and a rail. Joints: `plate`, where a plate of buttons hangs in the wall at its right as one looks out, near the door; `lamp`, under the ceiling's middle; `door`, the
 * middle of the doorway's foot, before which its leaves hang.
 */
export const liftCabin = definePart(
  'liftCabin',
  {
    wide: [1.35, 0.7, 6, 'm'], // within
    deep: [1.4, 0.7, 8, 'm'],
    high: [2.22, 1.9, 5, 'm'],
    door: [[0.9, 2.1]], // `[wide, high]` metres
    walls: ['panel'], // sheets of steel; 'wood', boards; or 'glass' over a skirt of steel, for one that rides in sight of a hall
    color: [0xb0b5b7],
    wood: [0x8a5f3a],
    glass: [GLASS],
    panels: [3, 1, 8], // across the back
    mirror: [true], // over the rail at its back
    rail: [0.9, 0, 1.4, 'm'], // how high; 0 for none
    floor: [0x3c3f42],
    plated: [false], // a floor of plate with raised bars, as a goods lift has
    glow: [0xfff6e4],
    lamps: [2, 1, 6],
  },
  (into, own) => {
    const { wide, deep, high, door, walls, color, wood, glass, panels, mirror, rail, floor, plated, glow, lamps, detail } = own,
      [x, z] = [wide / 2, deep / 2],
      [doorX, doorHigh] = [door[0] / 2, door[1]],
      skirt = walls === 'glass' ? 0.35 : 0;
    if (!WALLS.includes(walls)) throw new Error(`liftCabin has no walls of "${walls}". They are ${WALLS.join(', ')}.`);
    // its three walls as `[from, to, inward]` on the floor, each parted into as many panels as its length takes
    const sides = [
        [[-x, -z], [x, -z], [0, 1]],
        [[x, -z], [x, z], [-1, 0]],
        [[-x, -z], [-x, z], [1, 0]],
      ], // prettier-ignore
      lay = (put, low, tall) => {
        for (const [from, to, inward] of sides) {
          const long = Math.hypot(to[0] - from[0], to[1] - from[1]),
            many = detail > 1 ? 1 : Math.max(1, Math.round((long / wide) * panels)),
            at = share => [0, 1].map(axis => from[axis] + (to[axis] - from[axis]) * share - inward[axis] * (SHEET / 2));
          for (let i = 0; i < many; i++) {
            const [[ax, az], [bx, bz]] = [at((i + SEAM / long) / many), at((i + 1 - SEAM / long) / many)];
            put([(ax + bx) / 2, (az + bz) / 2], Math.hypot(bx - ax, bz - az), inward, low, tall);
          }
        }
      };
    within(into, 'iron', own, builder => {
      const { plate, casing, tube } = metalBench(builder, own, color),
        sheet = ([px, pz], long, inward, low, tall) =>
          plate([px, low, pz], [px, tall, pz], long, SHEET, { across: [inward[1], 0, -inward[0]] });
      if (walls === 'panel') lay(sheet, 0, high);
      else {
        // a dark case behind the seams of the boards, or the skirt and the head of the glass
        if (skirt) lay(sheet, 0, skirt);
        if (skirt) lay(sheet, high - 0.12, high);
        for (const sideX of [-1, 1]) for (const sideZ of [-1, 1]) casing([sideX * x - 0.025, 0, sideZ * z - 0.025], [sideX * x + 0.025, high, sideZ * z + 0.025]); // prettier-ignore
      }
      // behind the seams it is dark
      if (walls !== 'glass')
        for (const [a, b] of [
          [[-x - SHEET - 0.01, -z - SHEET - 0.01], [x + SHEET + 0.01, -z - SHEET]],
          [[x + SHEET, -z - SHEET], [x + SHEET + 0.01, z]],
          [[-x - SHEET - 0.01, -z - SHEET], [-x - SHEET, z]],
        ]) casing([a[0], 0, a[1]], [b[0], high, b[1]], { tone: 0.3 }); // prettier-ignore
      // both sides of the doorway, and over it
      for (const side of [-1, 1]) {
        const [near, far] = [side * doorX, side * (x + SHEET)].sort((a, b) => a - b);
        if (far - near > 0.002) casing([near, 0, z - SHEET], [far, high, z]);
      }
      casing([-doorX, doorHigh, z - SHEET], [doorX, high, z]);
      // the ceiling, with a frame about each lamp
      casing([-x, high, -z], [x, high + SHEET, z], { tone: 1.05 });
      // the sill the doors slide on, grooved
      casing([-doorX - 0.02, -0.03, z], [doorX + 0.02, LIES, z + 0.036]);
      if (!detail) for (const off of [0.011, 0.024]) casing([-doorX, LIES, z + off - 0.002], [doorX, LIES + 0.001, z + off + 0.002], { tone: 0.35 }); // prettier-ignore
      if (rail) {
        const off = 0.055,
          ends = [[-x + off, z - 0.35], [-x + off, -z + off], [x - off, -z + off], [x - off, z - 0.35]]; // prettier-ignore
        tube(ends.map(([px, pz]) => [px, rail, pz]), { thick: 0.034, bend: 0.05 }); // prettier-ignore
        for (const [px, pz, toX, toZ] of [
          ...[-1, 1].flatMap(side => [-z + 0.3, z - 0.45].map(pz => [side * (x - off), pz, side * x, pz])),
          ...[-1, 1].map(side => [side * x * 0.55, -z + off, side * x * 0.55, -z]),
        ])
          tube([[px, rail - 0.01, pz], [toX, rail - 0.03, toZ]], { thick: 0.014, sunk: true }); // prettier-ignore
      }
      if (plated) {
        casing([-x, -0.06, -z], [x, LIES, z], { tone: 0.8 });
        if (!detail)
          for (let px = -x + 0.06, i = 0; px < x - 0.03; px += 0.11, i++)
            for (let pz = -z + 0.06 + (i % 2) * 0.055, k = i; pz < z - 0.03; pz += 0.11, k++) {
              const turn = k % 2 ? 1 : -1;
              plate([px - 0.02, LIES + 0.001, pz - 0.02 * turn], [px + 0.02, LIES + 0.001, pz + 0.02 * turn], 0.009, 0.003, { across: [0.7, 0, -0.7 * turn] }); // prettier-ignore
            }
      }
    });
    if (!plated) within(into, 'polished', own, builder => metalBench(builder, own, floor).casing([-x, -0.06, -z], [x, LIES, z]));
    if (walls === 'wood')
      within(into, 'wood', own, builder =>
        lay(([px, pz], long, inward, low, tall) => timber(builder, [px, low, pz], [px, tall, pz], { wide: long, thick: SHEET, across: [inward[1], 0, -inward[0]], end: 1 }, C(wood)), 0, high)); // prettier-ignore
    if (walls === 'glass')
      within(into, 'clear', { ...own, detail: 2 }, builder => {
        const { plate } = metalBench(builder, { ...own, detail: 2 }, glass);
        lay(([px, pz], long, inward, low, tall) => plate([px, low, pz], [px, tall, pz], long, 0.01, { across: [inward[1], 0, -inward[0]] }), skirt, high - 0.12); // prettier-ignore
      });
    if (mirror && walls !== 'glass') {
      const low = rail ? rail + 0.09 : 0.9;
      within(into, 'mirror', own, builder => metalBench(builder, own, SILVER).casing([-x * 0.86, low, -z], [x * 0.86, high - 0.14, -z + 0.006])); // prettier-ignore
    }
    within(into, 'glow', own, builder => {
      const each = deep / lamps,
        long = Math.min(wide * 0.62, 1.2);
      for (let i = 0; i < lamps; i++) {
        const pz = -z + (i + 0.5) * each;
        builder.box(0, high - 0.004, pz, long, 0.008, Math.min(0.16, each * 0.5), C(glow));
      }
    });
    return {
      plate: standAt(own, [x, 1.15, z - 0.24], undefined, undefined, { turn: -Math.PI / 2 }),
      lamp: standAt(own, [0, high - 0.08, 0]),
      door: standAt(own, [0, LIES, z], door[0], undefined, { high: doorHigh }),
    };
  },
);
