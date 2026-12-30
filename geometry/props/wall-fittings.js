/**
 * What is fixed to the walls of a corridor or a room of today: radiators, cases with a door for a hose or first aid, small boxes with a button, sockets or
 * switches, and the plate with a room's number.
 *
 * Each has its joint in the wall, on the floor for what is told how high it hangs (`from`), and looks to +z.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { radiatorBody, wallCase, wallPlate } from 'roamwright/geometry/props/wall-fittings.js';
 *
 * radiatorBody(new GeometryBuilder(), { wide: 1.4, high: 0.6 });
 * wallCase(new GeometryBuilder(), { color: 0xb3261e, holds: 'hose', open: 1.2 });
 * wallPlate(new GeometryBuilder(), { wide: 0.24, high: 0.24, band: 0, sign: 'warning', color: 0xf1c237 });
 * ```
 *
 * @level part
 * @need a radiator, a hose cabinet, an alarm, a socket, a switch or a room's plate for a wall
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { BEHIND, standAt, within } from './craft.js';
import { arcOf, paintedLine } from './painted-line.js';
import { metalBench, STEEL } from './sheet-metal.js';
import { bentRod, turnedAt } from './turned.js';

const RED = 0xb3261e,
  WHITE = 0xeeeeea,
  CANVAS = 0xd9d2c0, // a hose laid up in its case
  KNOB = 0x1b1c1e,
  AHEAD = new Matrix4().makeRotationX(Math.PI / 2); // what is turned about y is turned about z

// What is on a small box, by its front.
const INKS = { switch: 0xf8f8f5, socket: 0x4a4b4d, button: 0xf2f2ee, dial: 0x55585b, slots: 0x4b4d50, reader: 0x52a8d8 };

const ahead = (x, y, z) => AHEAD.clone().setPosition(x, y, z);

/** A radiator before a wall: ribbed panels, old columns, or the rungs a towel hangs on. Joint: `top`. */
export const radiatorBody = definePart(
  'radiatorBody',
  {
    wide: [1.2, 0.15, 8, 'm'],
    high: [0.6, 0.1, 3, 'm'],
    from: [0.12, 0, 4, 'm'], // its foot over the floor
    off: [0.04, 0, 0.5, 'm'], // before the wall
    make: ['panel'], // or 'columns', 'rungs'
    deep: [0.1, 0.02, 0.6, 'm'],
    each: [null, 0.02, 0.5, 'm'], // from one rib, column or rung to the next
    pipes: [true], // that rise out of the floor, one with its valve
    of: ['iron'],
    color: [0xf0f0ec],
  },
  (into, own) => {
    const { wide, high, from, off, make, deep, pipes, of, color, detail } = own,
      each = own.each ?? { panel: 0.034, columns: 0.06, rungs: 0.09 }[make],
      [x, low, top] = [wide / 2, from, from + high],
      [back, front] = [off, off + deep],
      middle = (back + front) / 2;
    if (!each) throw new Error(`radiatorBody has no make "${make}". It is one of panel, columns, rungs.`);
    within(into, of, own, builder => {
      const { casing, tube } = metalBench(builder, own, color);
      if (make === 'panel') {
        casing([-x, low, front - 0.012], [x, top, front]);
        casing([-x, low, back], [x, top, back + 0.012]);
        for (const s of [-1, 1]) casing([s > 0 ? x - 0.002 : -x, low, back + 0.012], [s > 0 ? x : -x + 0.002, top, front - 0.012]);
        casing([-x, top - 0.004, back + 0.012], [x, top, front - 0.012]);
        if (detail > 1) return;
        const ribs = Math.max(1, Math.floor((wide - 0.04) / (detail ? each * 4 : each)));
        for (let i = 0; i < ribs; i++) {
          const at = -x + 0.02 + ((i + 0.5) * (wide - 0.04)) / ribs;
          casing([at - each * 0.3, low + 0.035, front], [at + each * 0.3, top - 0.035, front + 0.005], { against: BEHIND });
        }
        return;
      }
      const upright = make === 'columns',
        count = Math.max(2, Math.round((upright ? wide : high) / each)),
        thick = upright ? Math.min(0.032, each * 0.6) : 0.022;
      if (upright) {
        const rows = detail > 1 ? [middle] : [back + thick / 2, front - thick / 2];
        for (let i = 0; i < count; i++) {
          const at = -x + thick / 2 + (i * (wide - thick)) / (count - 1);
          for (const z of rows) tube([[at, low + 0.02, z], [at, top - 0.02, z]], { thick }); // prettier-ignore
          if (detail > 1) continue;
          for (const y of [low + 0.02, top - 0.02]) casing([at - each * 0.42, y - 0.028, back], [at + each * 0.42, y + 0.028, front]);
        }
        return;
      }
      for (const s of [-1, 1]) tube([[s * (x - 0.015), low, middle], [s * (x - 0.015), top, middle]], { thick: 0.03 }); // prettier-ignore
      for (let i = 0; i < count; i++) {
        if (i % 6 === 5) continue; // room for the towel
        const y = low + ((i + 0.5) * high) / count;
        tube([[-x + 0.015, y, middle], [x - 0.015, y, middle]], { thick, sunk: true }); // prettier-ignore
      }
    });
    if (pipes && detail < 2)
      within(into, 'iron', own, builder => {
        for (const s of [-1, 1]) bentRod(builder, [[s * (x - 0.05), 0, middle], [s * (x - 0.05), low + 0.004, middle]], { thick: 0.018, sides: 6, sunk: true }, C(color)); // prettier-ignore
        turnedAt(builder, ahead(x - 0.05, Math.max(0.03, low * 0.6), middle + 0.008), [[0.012, 0], [0.018, 0.012], [0.018, 0.045], [0, 0.048]], { sides: 8 }, C(WHITE)); // prettier-ignore
      });
    return { top: standAt(own, [0, top, middle], wide, deep) };
  },
);

const SIGNS = {
  // a hose on its reel
  hose: [[0.05, arcOf(0.2, { middle: [-0.04, 0.03] }), true], [0.05, arcOf(0.09, { middle: [-0.04, 0.03] }), true], [0.05, [[0.16, 0.03], [0.16, -0.22], [0.3, -0.3]]]], // prettier-ignore
  cross: [[0.17, [[-0.26, 0], [0.26, 0]]], [0.17, [[0, 0.26], [0, -0.26]]]], // prettier-ignore
  bolt: [[0.07, [[0.09, 0.3], [-0.09, 0.0], [0.08, 0.02], [-0.08, -0.3]]]], // prettier-ignore
  warning: [
    [
      0.053,
      [
        [-0.46, -0.38],
        [0.46, -0.38],
        [0, 0.42],
      ],
      true,
    ],
    [
      0.079,
      [
        [0, -0.09],
        [0, 0.15],
      ],
    ],
    [
      0.085,
      [
        [0, -0.25],
        [0, -0.17],
      ],
    ],
  ],
};

function paintSign(into, own, part, x, y, over, size) {
  const { sign, ink } = own;
  if (!SIGNS[sign]) throw new Error(`${part} has no sign "${sign}". It is one of ${Object.keys(SIGNS).join(', ')}.`);
  within(into, 'cloth', own, builder => {
    for (const [broad, points, closed] of SIGNS[sign])
      paintedLine(builder, points.map(([a, b]) => [x + a * size, y + b * size]), { wide: broad * size, closed, over }, C(ink)); // prettier-ignore
  });
}

/** A case on a wall, or let into it, with a door that opens: a fire hose, first aid, keys, a fuse box. Joints: `inside`, `door`, its face. */
export const wallCase = definePart(
  'wallCase',
  {
    wide: [0.6, 0.08, 4, 'm'],
    high: [0.7, 0.08, 4, 'm'],
    deep: [0.2, 0.02, 1.5, 'm'],
    from: [0.8, 0, 6, 'm'], // its lower edge over the floor
    sunk: [0, 0, 1], // how much of it is in the wall
    pane: [0, 0, 0.95], // how much of the door is glass
    sign: [null], // on the door: 'hose', 'cross', 'bolt', 'warning'
    holds: ['nothing'], // or 'hose', 'shelves'
    open: [0, 0, 2.6, 'radians'],
    of: ['iron'],
    color: [RED],
    ink: [WHITE],
    glass: [0xcfdad8],
  },
  (into, own) => {
    const { wide, high, deep, from, sunk, pane, sign, holds, open, of, color, detail } = own,
      out = Math.max(0.012, deep * (1 - sunk)),
      back = out - deep,
      [x, wall] = [wide / 2, 0.012],
      middle = from + high / 2;
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, own, color);
      for (const s of [-1, 1]) {
        casing([s > 0 ? x - wall : -x, from, back], [s > 0 ? x : -x + wall, from + high, out - 0.012]);
        casing([-x + wall, s > 0 ? from + high - wall : from, back], [x - wall, s > 0 ? from + high : from + wall, out - 0.012]);
      }
      casing([-x + wall, from + wall, back], [x - wall, from + high - wall, back + 0.004], { against: BEHIND, tone: 0.9 });
      if (holds === 'shelves')
        for (const share of [0.36, 0.68])
          casing([-x + wall, from + high * share, back], [x - wall, from + high * share + 0.008, out - 0.02]);
    });
    const seen = pane > 0 || open > 0;
    if (holds === 'hose' && seen && detail < 2) {
      const reach = Math.min(wide, high) * 0.4;
      within(
        into,
        'cloth',
        own,
        builder =>
        turnedAt(builder, ahead(0, middle, back + 0.02), [[reach * 0.3, 0.02], [reach, 0.02], [reach * 1.02, deep * 0.32], [reach, deep * 0.62], [reach * 0.3, deep * 0.62]], { sides: detail ? 10 : 20 }, C(CANVAS)), // prettier-ignore
      );
      within(
        into,
        'iron',
        own,
        builder =>
        turnedAt(builder, ahead(0, middle, back + 0.01), [[reach * 0.32, 0], [reach * 0.32, deep * 0.68], [0, deep * 0.7]], { sides: 10 }, C(STEEL)), // prettier-ignore
      );
    }
    const hinge = standAt(own, [-x, from, out - 0.012], undefined, undefined, { turn: -open }),
      door = { ...own, at: hinge.at },
      [w, h] = [Math.sqrt(pane) * wide * 0.98, Math.sqrt(pane) * high * 0.98],
      [edgeX, edgeY] = [(wide - w) / 2, (high - h) / 2];
    within(into, of, door, builder => {
      const { casing } = metalBench(builder, own, color);
      if (!pane) casing([0, 0, 0], [wide, high, 0.012]);
      else {
        for (const s of [0, 1]) {
          casing([s * (wide - edgeX), 0, 0], [s * (wide - edgeX) + edgeX, high, 0.012]);
          casing([edgeX, s * (high - edgeY), 0], [wide - edgeX, s * (high - edgeY) + edgeY, 0.012]);
        }
      }
      if (!detail) metalBench(builder, own, STEEL).casing([wide - 0.045, high * 0.45, 0.012], [wide - 0.02, high * 0.55, 0.026]);
    });
    if (pane) within(into, 'clear', door, builder => metalBench(builder, { ...own, detail: 2 }, own.glass).casing([edgeX, edgeY, 0.003], [wide - edgeX, high - edgeY, 0.007])); // prettier-ignore
    if (sign) paintSign(into, door, 'wallCase', wide / 2, high / 2, pane ? 0.0085 : 0.0135, Math.min(wide, high) * 0.8);
    return {
      inside: standAt(own, [0, from + wall, back + deep / 2], wide - wall * 2, deep),
      door: standAt(door, [wide / 2, high / 2, 0.013], wide),
    };
  },
);

/** A small box on a wall: an alarm's button behind its glass, light switches, sockets, a dial, the slotted face of a bell. Joint: `face`. */
export const wallBox = definePart(
  'wallBox',
  {
    wide: [0.09, 0.02, 1.5, 'm'], // of each of its fields
    high: [0.09, 0.02, 2, 'm'],
    thick: [0.012, 0.002, 0.6, 'm'],
    from: [1.05, 0, 8, 'm'], // its middle over the floor
    fields: [1, 1, 12], // side by side
    front: ['switch'], // or 'socket', 'button', 'dial', 'slots', 'reader' for a card, 'plain'
    of: ['polished'],
    color: [WHITE],
    ink: [null], // of what is on it; darker or lighter than the box if not said
  },
  (into, own) => {
    const { wide, high, thick, from, fields, front, of, color, detail } = own,
      ink = own.ink ?? { ...INKS, plain: color }[front],
      long = wide * fields,
      small = Math.min(wide, high);
    if (ink === undefined)
      throw new Error(`wallBox has no front "${front}". It is one of switch, socket, button, dial, slots, reader, plain.`);
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, own, color),
        marks = metalBench(builder, own, ink).casing;
      casing([-long / 2, from - high / 2, 0], [long / 2, from + high / 2, thick], { against: BEHIND });
      if (detail) return;
      for (let i = 0; i < fields; i++) {
        const x = (i + 0.5) * wide - long / 2,
          box = (w, h, y = 0, out = 0.003) => marks([x - (w * wide) / 2, from + y * high - (h * high) / 2, thick], [x + (w * wide) / 2, from + y * high + (h * high) / 2, thick + out], { against: BEHIND }); // prettier-ignore
        if (front === 'switch') box(0.7, 0.7, 0, 0.005);
        else if (front === 'slots') for (const y of [-0.24, -0.08, 0.08, 0.24]) box(0.66, 0.06, y);
        else if (front === 'reader') {
          box(0.5, 0.04, 0.3); // the line that lights when a card is held to it
          for (const y of [-0.05, -0.16, -0.27]) box(0.24, 0.02, y, 0.0015);
        } else if (front === 'button' || front === 'dial') {
          const round = small * (front === 'dial' ? 0.32 : 0.2);
          if (front === 'button') box(0.72, 0.6, 0, 0.002);
          turnedAt(builder, ahead(x, from, thick), [[round, 0], [round, 0.012], [round * 0.85, 0.016], [0, 0.017]], { sides: 14 }, front === 'dial' ? C(ink) : C(KNOB)); // prettier-ignore
        } else if (front === 'socket') {
          turnedAt(builder, ahead(x, from, thick), [[small * 0.32, 0], [small * 0.32, 0.0015], [0, 0.0016]], { sides: 16 }, C(color).map(v => v * 0.82)); // prettier-ignore
          for (const s of [-1, 1]) turnedAt(builder, ahead(x + s * small * 0.12, from, thick + 0.0012), [[small * 0.035, 0], [small * 0.035, 0.0008], [0, 0.0009]], { sides: 6 }, C(ink)); // prettier-ignore
        }
      }
    });
    return { face: standAt(own, [0, from, thick], long, undefined, { high }) };
  },
);

/** A plate on a wall or a door, plain or in two colours, on which letters are set. Joints: `name`, the foot of its large line, and `under`, of the small one. */
export const wallPlate = definePart(
  'wallPlate',
  {
    wide: [0.22, 0.03, 12, 'm'],
    high: [0.16, 0.02, 6, 'm'],
    thick: [0.006, 0.001, 0.4, 'm'],
    from: [1.55, -1, 20, 'm'], // its middle over the floor
    band: [0.3, 0, 1], // how much of it, from its foot, is of the other colour
    off: [0, 0, 0.5, 'm'], // it stands off the wall on four pins
    of: ['polished'],
    color: [0xe9e9e4],
    second: [0x24476b],
    sign: [null], // a pictogram in place of the room number, as on a wall case
    ink: [KNOB],
  },
  (into, own) => {
    const { wide, high, thick, from, band, off, of, color, second, detail } = own,
      [x, low, top] = [wide / 2, from - high / 2, from + high / 2],
      split = low + high * band,
      seat = off ? {} : { against: BEHIND };
    within(into, of, own, builder => {
      if (band < 1) metalBench(builder, own, color).casing([-x, split, off], [x, top, off + thick], seat);
      if (band > 0) metalBench(builder, own, second).casing([-x, low, off], [x, split, off + thick], seat);
    });
    if (off && !detail)
      within(into, 'iron', own, builder => {
        for (const a of [-1, 1]) for (const b of [low + high * 0.12, top - high * 0.12])
          turnedAt(builder, ahead(a * (x - Math.min(wide, high) * 0.12), b, 0), [[0.006, 0], [0.006, off + thick + 0.004], [0, off + thick + 0.005]], { sides: 7 }, C(STEEL)); // prettier-ignore
      });
    if (own.sign) paintSign(into, own, 'wallPlate', 0, (split + top) / 2, off + thick + 0.0015, Math.min(wide, top - split) * 0.9);
    const line = (y, tall) => standAt(own, [0, y, off + thick], wide * 0.86, undefined, { high: tall });
    return {
      name: line(split + high * (1 - band) * 0.27, high * (1 - band) * 0.46),
      under: line(low + high * band * 0.3, high * band * 0.42),
    };
  },
);
