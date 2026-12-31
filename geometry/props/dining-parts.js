/**
 * What makes one restaurant unlike the next: a buttoned booth that goes round its table, a rack of bottles and glasses hung over a bar, a round kitchen one sits about, under a lit pierced canopy.
 *
 * ```js
 * import { barRack, canopyKitchen, roundBooth } from 'roamwright/geometry/props/dining-parts.js';
 *
 * roundBooth(into, { radius: 1.05, cloth: 0x9a6238 }); // its table stands at the joint
 * barRack(into, { wide: 4, drop: 1.2 }); // the joint is on the ceiling
 * canopyKitchen(into, { radius: 2.2, arc: 4, head: 4.1 });
 * ```
 *
 * @level part
 * @need a round booth, bottles and glasses over a bar, a round open kitchen with a hood
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { arcSweep, softened } from './arc-sweep.js';
import { standAt, within } from './craft.js';
import { metalBench } from './sheet-metal.js';
import { turnedAt } from './turned.js';

const SEATED = 0.62; // metres of a booth's seat to each who sits there

// Which way a place at this bearing looks: to the middle. Bearing 0 is behind it.
const onRing = (own, bearing, r, y, wide, deep) =>
  standAt(own, [Math.sin(bearing) * r, y, -Math.cos(bearing) * r], wide, deep, { turn: -bearing });

// What of a ring bars the way, as boxes along it: between them one goes in.
function barsOf(own, { arc, middle, inner, outer, high }) {
  const many = Math.max(2, Math.ceil(arc / 0.5)),
    each = arc / many;
  return Array.from({ length: many }, (_, i) => ({
    ...onRing(own, middle + (i + 0.5 - many / 2) * each, (inner + outer) / 2, 0, outer * each * 0.96, outer - inner),
    high,
  }));
}

/** A stuffed bench round a table, open to +z; the table's middle is at the joint. Joints: `seats`, one to each who sits there, looking to the table; `bars`, what is in one's way. */
export const roundBooth = definePart(
  'roundBooth',
  {
    radius: [1.05, 0.6, 4, 'm'], // to the middle of its seat
    arc: [3.9, 0.6, 5.6, 'radians'],
    deep: [0.5, 0.3, 0.9, 'm'], // of the seat
    high: [0.45, 0.3, 0.7, 'm'],
    back: [0.62, 0.1, 1.4, 'm'], // over the seat
    thick: [0.13, 0.05, 0.4, 'm'], // of the back
    plinth: [0.12, 0, 0.4, 'm'],
    folds: [0.17, 0, 1, 'm'], // from one fold of its back to the next; 0 for a smooth one
    buttons: [2, 0, 5], // rows of them
    cloth: [0x9a6238],
    seat: [null], // the cushion's colour, where that is another
    wood: [0x2a1f19], // of its foot
  },
  (into, own) => {
    const { radius, arc, deep, high, back, thick, plinth, folds, buttons, cloth, seat, wood, detail } = own,
      [inner, outer] = [radius - deep / 2, radius + deep / 2],
      lean = 0.07,
      turns = detail ? 1 : 2,
      many = folds ? Math.max(3, Math.round((outer * arc) / folds)) : 0,
      steps = many && detail < 2 ? many * (detail ? 1 : 3) : undefined,
      swell = many
        ? (share, point) => {
            const crease = Math.abs(Math.sin(share * many * Math.PI)) ** 0.6;
            return faces.has(point) ? [0.022 * (crease - 1), 0.72 + 0.28 * crease] : [0, 1];
          }
        : undefined,
      // the back from the seat up, leaning out, round over its top
      section = softened([[outer - 0.03, high - 0.1], [outer + thick, high - 0.1], [outer + thick + lean * 0.6, high + back], [outer + lean, high + back]], 0.05, turns), // prettier-ignore
      faces = new Set(section.flatMap(([r, y], i) => (r < outer + thick * 0.75 && y > high ? [i] : [])));
    if (plinth) within(into, 'wood', own, builder => arcSweep(builder, [[inner + 0.06, 0], [outer + thick - 0.03, 0], [outer + thick - 0.03, plinth], [inner + 0.06, plinth]], { arc: arc - 0.05, detail }, C(wood))); // prettier-ignore
    within(into, 'cloth', own, builder => {
      const soft = C(cloth);
      arcSweep(builder, softened([[inner + 0.02, plinth], [outer + thick, plinth], [outer + thick, high - 0.08], [inner + 0.02, high - 0.08]], 0.015), { arc, detail }, soft.map(value => value * 0.86)); // prettier-ignore
      arcSweep(builder, softened([[inner, high - 0.13], [outer, high - 0.13], [outer, high], [inner, high]], 0.045, turns), { arc: arc - 0.01, detail }, C(seat ?? cloth)); // prettier-ignore
      arcSweep(builder, section, { arc, detail, steps, swell }, soft);
      if (detail < 2 && many)
        for (let row = 0; row < buttons; row++)
          for (let i = 1; i < many; i++) {
            const bearing = ((i - (row % 2 ? 0.5 : 0)) / many - 0.5) * arc,
              share = (row + 1) / (buttons + 1),
              r = outer + lean * share + 0.012;
            builder.box(Math.sin(bearing) * r, high + back * share, -Math.cos(bearing) * r, 0.02, 0.02, 0.02, soft.map(value => value * 0.5), -bearing); // prettier-ignore
          }
    });
    const places = Math.max(1, Math.floor((arc * radius) / SEATED));
    return {
      seats: Array.from({ length: places }, (_, i) => onRing(own, ((i + 0.5) / places - 0.5) * arc, radius - 0.04, high, SEATED, deep)),
      bars: barsOf(own, { arc, middle: 0, inner, outer: outer + thick, high: high + back }),
    };
  },
);

const BOTTLE = [[0.94, 0], [1, 0.03], [1, 0.56], [0.36, 0.74], [0.34, 0.98], [0, 1]], // prettier-ignore
  GLASS = [[0.62, 0], [0.62, 0.02], [0.08, 0.05], [0.08, 0.42], [0.8, 0.58], [1, 0.78], [0.86, 1]]; // prettier-ignore

/** Shelves of steel over a bar on rods, bottles on them and stemmed glasses hung under the lowest. Its joint is on the ceiling, over its middle; `drop` is how far below that it ends. */
export const barRack = definePart(
  'barRack',
  {
    wide: [3, 0.6, 14, 'm'],
    deep: [0.36, 0.15, 1, 'm'],
    high: [0.72, 0.2, 2.5, 'm'], // from its lowest shelf to its top
    drop: [1.5, 0.3, 8, 'm'],
    shelves: [2, 1, 5],
    rods: [1.1, 0.4, 4, 'm'], // from one pair of them to the next
    bar: [0.022, 0.006, 0.08, 'm'],
    full: [0.82, 0, 1], // the share of the places that hold a bottle
    glasses: [0.16, 0, 1, 'm'], // from one hung glass to the next; 0 for none
    bottles: [[0x20351f, 0x4a2410, 0x7a3a12, 0xb8a878, 0x27323a, 0x8c1f1c]],
    color: [0x1b1c1e],
    glass: [0xdfe8ea],
  },
  (into, own) => {
    const { wide, deep, high, drop, shelves, rods, bar, full, glasses, bottles, color, glass, detail, seed } = own,
      chance = mulberry32(seed * 41 + 3),
      foot = -drop,
      heights = Array.from({ length: shelves }, (_, i) => foot + (i * high) / shelves),
      room = high / shelves,
      sides = detail ? 6 : 9;
    within(into, 'iron', own, builder => {
      const { casing } = metalBench(builder, own, color),
        many = Math.max(1, Math.round(wide / rods));
      for (let i = 0; i <= many; i++)
        for (const s of [-1, 1]) {
          const x = (i / many - 0.5) * (wide - bar);
          casing([x - bar / 2, foot, s * (deep / 2) - bar / 2], [x + bar / 2, 0, s * (deep / 2) + bar / 2]);
        }
      for (const y of [...heights, foot + high]) for (const s of [-1, 1]) casing([-wide / 2, y - bar, s * (deep / 2 - 0.004) - bar / 2], [wide / 2, y + 0.002, s * (deep / 2 - 0.004) + bar / 2]); // prettier-ignore
      for (const y of heights) casing([-wide / 2 + 0.01, y - 0.012, -deep / 2 + 0.02], [wide / 2 - 0.01, y, deep / 2 - 0.02]);
    });
    const shades = bottles.map(shade => C(shade));
    within(into, 'polished', own, builder => {
      for (const y of heights)
        for (let x = -wide / 2 + 0.08; x < wide / 2 - 0.06; x += 0.1 + 0.03 * chance()) {
          const [isThere, tall, shade] = [chance() < full, 0.62 + 0.3 * chance(), shades[Math.floor(chance() * shades.length)]];
          if (!isThere) continue;
          const [r, h] = [0.036 + 0.008 * chance(), Math.min(0.33, room - 0.04) * tall];
          turnedAt(builder, [x, y, (chance() - 0.5) * (deep - 0.16)], (detail > 1 ? [BOTTLE[0], BOTTLE[2], BOTTLE[5]] : BOTTLE).map(([out, up]) => [out * r, up * h]), { sides }, shade); // prettier-ignore
        }
    });
    if (glasses && detail < 2)
      within(into, 'clear', own, builder => {
        for (let x = -wide / 2 + 0.1; x < wide / 2 - 0.08; x += glasses)
          for (const z of [-deep / 4, deep / 4])
            if (chance() < 0.85) turnedAt(builder, [x, foot - 0.014, z], GLASS.map(([out, up]) => [out * 0.042, -up * 0.19]).reverse(), { sides }, C(glass)); // prettier-ignore
      });
    return { top: standAt(own, [0, foot, 0], wide, deep) };
  },
);

/**
 * A kitchen one sits about: a counter bent to a circle, open behind at -z for those who cook, glass before the food, and over it a hood whose sloping panels are lit. The middle of the circle is at the
 * joint. Joints: `top`, places along the counter; `places`, where a stool stands before it; `bars`, what is in one's way.
 */
export const canopyKitchen = definePart(
  'canopyKitchen',
  {
    radius: [2.2, 1, 8, 'm'], // to the counter's outer edge
    arc: [4, 0.8, TAU, 'radians'],
    deep: [0.62, 0.3, 1.4, 'm'],
    high: [1.02, 0.7, 1.3, 'm'],
    guard: [0.34, 0, 1, 'm'], // the glass over the counter
    under: [2.3, 1.9, 4, 'm'], // where the hood begins
    slope: [0.75, 0.2, 2, 'm'], // how high its lit panels rise
    out: [0.55, 0, 2, 'm'], // how much wider it is at their upper edge than at the lower
    head: [4.1, 2.6, 10, 'm'], // where it ends, at a ceiling
    panel: [0.95, 0.3, 4, 'm'], // the breadth of a panel
    pierced: [true],
    front: [0x9c9a94], // the counter's
    top: [0x8a5a34],
    rib: [0x211c19],
    band: [0x4a3426], // of the hood
    lit: [0x9a7040], // so broad a light is told darker than a bulb
    glass: [0xdfe8e6],
    stool: [0.62, 0.4, 2, 'm'], // from one place before it to the next
  },
  (into, own) => {
    const { radius, arc, deep, high, guard, under, slope, out, head, panel, pierced, front, top, rib, band, lit, glass, stool, detail } =
        own,
      at = { arc, middle: Math.PI, detail }, // it looks to +z
      [low, wide] = [radius - 0.12, radius - 0.12 + out],
      hood = under + 0.42,
      edge = hood + slope,
      ribs = Math.max(2, Math.round((arc * wide) / panel)),
      bearingOf = share => Math.PI + (share - 0.5) * arc,
      put = (bearing, r, y) => [Math.sin(bearing) * r, y, -Math.cos(bearing) * r];
    within(into, 'polished', own, builder => {
      arcSweep(builder, [[radius - deep + 0.05, 0.08], [radius - 0.09, 0.08], [radius - 0.09, high - 0.05], [radius - deep + 0.05, high - 0.05]], at, C(front)); // prettier-ignore
    });
    within(into, 'iron', own, builder => {
      const dark = C(rib);
      arcSweep(
        builder,
        [
          [radius - deep + 0.1, 0],
          [radius - 0.15, 0],
          [radius - 0.15, 0.08],
          [radius - deep + 0.1, 0.08],
        ],
        at,
        dark,
      );
      // the drum over its panels, up to the ceiling, and the ring they stand on
      if (head > edge + 0.05) arcSweep(builder, [[wide - 0.1, edge + 0.1], [wide - 0.05, edge + 0.1], [wide - 0.05, head], [wide - 0.1, head]], at, dark); // prettier-ignore
      arcSweep(builder, [[low - 0.06, hood], [low - 0.06, under], [low - 0.08, under], [low - 0.08, edge], [wide - 0.1, edge]], { ...at, closed: false }, dark); // prettier-ignore
      for (let i = 0; i <= ribs; i++) {
        const bearing = bearingOf(i / ribs),
          half = 0.045 / wide,
          corners = [];
        for (const [r, y, side] of [[low + 0.012, hood, -1], [low + 0.012, hood, 1], [wide + 0.012, edge, 1], [wide + 0.012, edge, -1]]) corners.push(put(bearing + side * half, r, y)); // prettier-ignore
        flat(builder, corners, dark);
        if (detail < 2) {
          const [x, y, z] = put(bearing, (low + wide) / 2 + 0.03, (hood + edge) / 2);
          disc(builder, [x, y, z], { bearing, tip: Math.atan2(out, slope), radius: 0.085 }, C(front));
        }
      }
    });
    within(into, 'wood', own, builder => {
      arcSweep(builder, softened([[radius - deep, high - 0.05], [radius, high - 0.05], [radius, high], [radius - deep, high]], 0.008), at, C(top)); // prettier-ignore
      arcSweep(
        builder,
        [
          [low - 0.05, under],
          [low + 0.02, under],
          [low + 0.02, hood],
          [low - 0.05, hood],
        ],
        at,
        C(band),
      );
      arcSweep(
        builder,
        [
          [wide - 0.05, edge],
          [wide + 0.05, edge],
          [wide + 0.05, edge + 0.1],
          [wide - 0.05, edge + 0.1],
        ],
        at,
        C(top),
      );
    });
    within(into, 'glow', own, builder => {
      const light = C(lit);
      arcSweep(
        builder,
        [
          [low, hood],
          [wide, edge],
        ],
        { ...at, closed: false },
        light,
      );
      if (!pierced || detail) return;
      // small three-cornered holes, the metal between them a shade darker than the light behind
      const dim = light.map(value => value * 0.62),
        rows = Math.max(2, Math.round(slope / 0.11));
      for (let row = 0; row < rows; row++) {
        const share = (row + 0.5) / rows,
          r = low + (wide - low) * share + 0.004,
          y = hood + slope * share,
          many = Math.round((arc * r) / 0.12);
        for (let i = 0; i < many; i++) {
          const bearing = bearingOf((i + 0.5 + (row % 2) * 0.5) / (many + 0.5)),
            [w, h] = [0.032 / r, 0.026];
          flat(builder, [put(bearing - w, r - (h * out) / slope, y - h), put(bearing + w, r - (h * out) / slope, y - h), put(bearing, r + (h * out) / slope, y + h)], dim); // prettier-ignore
        }
      }
    });
    if (guard) within(into, 'clear', own, builder => arcSweep(builder, [[radius - 0.3, high + 0.002], [radius - 0.26, high + guard]], { ...at, closed: false }, C(glass))); // prettier-ignore
    const many = Math.max(1, Math.floor((arc * radius) / stool)),
      spots = Array.from({ length: many }, (_, i) => bearingOf((i + 0.5) / many));
    return {
      bars: barsOf(own, { ...at, inner: radius - deep, outer: radius, high }),
      top: spots.map(bearing => onRing(own, bearing, radius - 0.16, high, stool, 0.28)),
      places: spots.map(bearing => onRing(own, bearing, radius + 0.24, 0, stool, 0.4)),
    };
  },
);

// Three or four corners told from the left as one looks at them, going round by the right.
function flat(builder, corners, color) {
  const [a, b, c] = corners,
    [u, v] = [b.map((value, i) => value - a[i]), c.map((value, i) => value - a[i])],
    normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
    long = Math.hypot(...normal) || 1,
    first = builder.count / 3;
  for (const corner of corners) builder.raw(...corner, ...normal.map(value => value / long), ...color);
  builder.triangles(first, corners.length > 3 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]);
}

// A round plate on a rib, tipped as the rib is.
function disc(builder, [x, y, z], { bearing, tip, radius }, color) {
  const [sin, cos] = [Math.sin(bearing), Math.cos(bearing)],
    sides = 12,
    across = [cos, 0, sin],
    up = [sin * Math.sin(tip), Math.cos(tip), -cos * Math.sin(tip)],
    normal = [sin * Math.cos(tip), -Math.sin(tip), -cos * Math.cos(tip)],
    first = builder.count / 3,
    order = [];
  builder.raw(x, y, z, ...normal, ...color);
  for (let i = 0; i < sides; i++) {
    const [a, b] = [Math.cos((i * TAU) / sides) * radius, Math.sin((i * TAU) / sides) * radius];
    builder.raw(x + across[0] * a + up[0] * b, y + across[1] * a + up[1] * b, z + across[2] * a + up[2] * b, ...normal, ...color);
    order.push(0, ((i + 1) % sides) + 1, i + 1);
  }
  builder.triangles(first, order);
}
