/**
 * What a coffee house is fitted with behind and round its counter: the counter itself, whose top may run out in a round tongue over a scroll; a chilled case with
 * lit tiers behind straight or bowed glass; cups turned over in stacks; a low table with a rim round its inlay; an air cassette let into a ceiling.
 *
 * ```js
 * import { barCounter, chilledCase, cupStacks } from 'roamwright/geometry/props/cafe-parts.js';
 *
 * barCounter(into, { wide: 2.6, tongue: 0.7 });
 * chilledCase(into, { wide: 1.6, bowed: true });
 * cupStacks(into, { stacks: 5 });
 * ```
 *
 * @level part
 * @need a coffee counter, a pastry case, stacks of paper cups, a low café table, an air conditioner in a ceiling
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { metalBench } from './sheet-metal.js';
import { flatPiece, timber } from './timber.js';
import { sidesFor } from '../meshes/round-sides.js';
import { turned } from './turned.js';

const PLAIN = { step: Infinity, end: 1 };

// A flat face of any four corners, seen from one side.
function quad(builder, corners, normal, color) {
  const first = builder.count / 3;
  for (const corner of corners) builder.raw(...corner, ...normal, ...color);
  builder.triangles(first, [0, 1, 2, 2, 1, 3]);
}

/** A counter to order at, its boarded front +z. `tongue`: at its `side` end the top runs out in a round leaf over a scroll. Joints: `top`, `back`. */
export const barCounter = definePart(
  'barCounter',
  {
    wide: [2.4, 0.4, 20, 'm'],
    deep: [0.7, 0.3, 2, 'm'],
    high: [1, 0.6, 1.3, 'm'],
    panel: [0.62, 0.1, 3, 'm'], // the breadth of one board of its front
    thick: [0.045, 0.01, 0.2, 'm'], // of its top
    over: [0.04, 0, 0.4, 'm'], // how far that stands out
    plinth: [0.09, 0, 0.4, 'm'],
    tongue: [0, 0, 2, 'm'], // how far its top runs on beyond its end
    side: [1], // 1 the right end as one stands before it, -1 the left
    open: [false], // no back: shelves show from behind
    color: [0xa9673a],
    top: [0x8a5a34],
    of: ['wood'], // its top's stuff: 'polished' for steel, 'stone'
    dark: [0x201d1b],
  },
  (into, own) => {
    const { wide, deep, high, panel, thick, over, plinth, tongue, side, open, color, top, of, dark, detail, seed } = own,
      many = Math.max(1, Math.round(wide / panel)),
      each = wide / many,
      body = high - thick,
      chance = mulberry32(seed * 53 + 11);
    within(into, 'wood', own, builder => {
      const tone = C(color);
      for (let i = 0; i < many; i++) {
        const x = -wide / 2 + (i + 0.5) * each,
          own = tone.map(value => value * (0.94 + 0.12 * chance()));
        timber(builder, [x, plinth, deep / 2 - 0.012], [x, body, deep / 2 - 0.012], { wide: each - 0.005, thick: 0.024, ease: detail ? 0 : 0.004, ...PLAIN, seed: seed + i }, own); // prettier-ignore
      }
      for (const s of [-1, 1]) timber(builder, [s * (wide / 2 - 0.012), plinth, -0.012], [s * (wide / 2 - 0.012), body, -0.012], { wide: deep - 0.024, thick: 0.024, across: [0, 0, 1], ease: 0.003, ...PLAIN }, tone); // prettier-ignore
      if (!open) timber(builder, [0, plinth, -deep / 2 + 0.012], [0, body, -deep / 2 + 0.012], { wide: wide - 0.05, thick: 0.024, ease: 0, ...PLAIN }, tone.map(value => value * 0.8)); // prettier-ignore
      else for (const y of [plinth + 0.03, body * 0.55]) timber(builder, [-wide / 2 + 0.03, y, -0.02], [wide / 2 - 0.03, y, -0.02], { wide: deep - 0.06, thick: 0.02, ease: 0, ...PLAIN }, tone.map(value => value * 0.75)); // prettier-ignore
      if (tongue) scroll(builder, { x: side * (wide / 2 + 0.01), side, high: body, reach: tongue * 0.8 }, tone);
    });
    if (plinth)
      within(into, 'iron', own, builder =>
        metalBench(builder, own, dark).casing([-wide / 2 + 0.03, 0, -deep / 2 + 0.03], [wide / 2 - 0.03, plinth, deep / 2 - 0.06]),
      );
    within(into, of, own, builder => {
      const [half, front, back] = [deep / 2 + over, 0, 0],
        shape = { low: body, high, ease: Math.min(0.012, thick * 0.3) },
        x0 = -wide / 2 - (side < 0 && tongue ? 0 : over),
        x1 = wide / 2 + (side > 0 && tongue ? 0 : over);
      // its corners told from +z to +x
      flatPiece(builder, [[x0, half + front], [x1, half + front], [x1, -half + back], [x0, -half + back]], shape, C(top)); // prettier-ignore
      if (!tongue) return;
      // the leaf: from the breadth of the counter it swells a little and closes round
      const steps = detail ? 8 : 18,
        leaf = Array.from({ length: steps + 1 }, (_, i) => {
          const angle = Math.PI / 2 - (Math.PI * i) / steps;
          return [Math.cos(angle) ** 0.8 * tongue, Math.sin(angle) * half];
        });
      const outline = leaf.map(([u, z]) => [side * (wide / 2 + u), z]);
      flatPiece(builder, side > 0 ? outline : outline.reverse(), { ...shape, round: 1 }, C(top));
    });
    return { top: standAt(own, [0, high, 0], wide, deep), back: standAt(own, [0, high, -deep / 2], wide) };
  },
);

// A scroll cut out of a thick board, under what stands out: a curve that swings out and rolls up at its end.
function scroll(builder, { x, side, high, reach }, color) {
  const points = Array.from({ length: 22 }, (_, i) => {
    const t = i / 21;
    if (t < 0.6) {
      const s = t / 0.6;
      return [x + side * reach * (0.12 + 0.62 * s ** 2.2), high * (0.42 + 0.5 * s)];
    }
    const s = (t - 0.6) / 0.4,
      angle = -0.4 + s * 4.4,
      r = 0.085 * (1 - s * 0.6);
    return [x + side * (reach * 0.66 + Math.cos(angle) * r), high * 0.86 + Math.sin(angle) * r];
  });
  for (let i = 1; i < points.length; i++)
    timber(builder, [...points[i - 1], 0], [...points[i], 0], { wide: 0.07, thick: 0.05 * (1 - (i / 22) * 0.45), across: [0, 0, 1], ease: 0.008, ...PLAIN }, color); // prettier-ignore
}

/** A chilled case with lit tiers behind glass, on a boarded base; whoever serves stands behind it. Its front is +z. Joints: `tiers`, from the lowest, `top`. */
export const chilledCase = definePart(
  'chilledCase',
  {
    wide: [1.6, 0.4, 8, 'm'],
    deep: [0.78, 0.3, 1.6, 'm'],
    high: [1.32, 0.6, 2.4, 'm'],
    base: [0.5, 0, 1.4, 'm'], // of boards, under the glass
    tiers: [3, 1, 6],
    bowed: [false], // glass that swings back in one curve, or a straight pane that leans
    roof: [0.42, 0.1, 1, 'times'], // how deep its top is, as a share
    color: [0xa9673a],
    metal: [0x9fa3a4],
    frame: [0x1c1d1e],
    glass: [0xdfe8e6],
    glow: [0xfff0cf],
  },
  (into, own) => {
    const { wide, deep, high, base, tiers, bowed, roof, color, metal, frame, glass, glow, detail } = own,
      [back, front] = [-deep / 2, deep / 2],
      lid = back + deep * roof,
      up = high - 0.05,
      // the edge of its glass seen from the side, from the base to the top: `[z, y]`
      steps = bowed ? (detail ? 5 : 12) : 1,
      rim = bowed
        ? Array.from({ length: steps + 1 }, (_, i) => {
            const angle = (i / steps) * (Math.PI / 2);
            return [lid + (front - lid) * Math.cos(angle) ** 0.75, base + (up - base) * Math.sin(angle) ** 0.9];
          })
        : [[front, base], [front - 0.05, base + (up - base) * 0.72], [lid, up]], // prettier-ignore
      half = wide / 2,
      frontAt = y => {
        const i = Math.max(
            1,
            rim.findIndex(([, height]) => height >= y - 1e-6),
          ),
          [[z0, y0], [z1, y1]] = [rim[i - 1], rim[i]];
        return z0 + ((z1 - z0) * (y - y0)) / (y1 - y0 || 1);
      },
      shelves = Array.from({ length: tiers }, (_, i) => {
        const y = base + 0.03 + ((up - base - 0.12) * i) / tiers;
        return { y, front: frontAt(y + 0.12) - 0.05, back: back + 0.06, high: (up - base - 0.12) / tiers };
      });
    if (base)
      within(into, 'wood', own, builder => {
        const tone = C(color),
          many = Math.max(1, Math.round(wide / 0.62));
        for (let i = 0; i < many; i++) timber(builder, [(i + 0.5) * (wide / many) - half, 0.07, front - 0.02], [(i + 0.5) * (wide / many) - half, base, front - 0.02], { wide: wide / many - 0.005, thick: 0.024, ease: 0.004, ...PLAIN, seed: i }, tone); // prettier-ignore
        for (const s of [-1, 1]) timber(builder, [s * (half - 0.012), 0.07, -0.01], [s * (half - 0.012), base, -0.01], { wide: deep - 0.03, thick: 0.024, across: [0, 0, 1], ease: 0.003, ...PLAIN }, tone); // prettier-ignore
      });
    within(into, 'iron', own, builder => {
      const { casing } = metalBench(builder, own, frame);
      casing([-half + 0.03, 0, back + 0.03], [half - 0.03, 0.07, front - 0.07]);
      // the ribs along the glass at both ends, and the doors behind
      for (const s of [-1, 1])
        for (let i = 1; i < rim.length; i++) {
          const [a, b] = [rim[i - 1], rim[i]];
          timber(builder, [s * (half - 0.012), a[1], a[0]], [s * (half - 0.012), b[1], b[0]], { wide: 0.024, thick: 0.026, across: [1, 0, 0], ease: 0.006, ...PLAIN }, C(frame)); // prettier-ignore
        }
      for (const s of [-1, 1])
        casing([s * half * 0.5 - half * 0.5 + 0.02, base + 0.03, back], [s * half * 0.5 + half * 0.5 - 0.02, up - 0.03, back + 0.015]);
    });
    within(into, 'polished', own, builder => {
      const { casing } = metalBench(builder, own, metal);
      casing([-half, base - 0.005, back], [half, base + 0.022, front]);
      casing([-half, up, back], [half, high, lid + 0.03], { ease: 0.012 });
      for (const shelf of shelves.slice(1)) casing([-half + 0.03, shelf.y - 0.012, shelf.back], [half - 0.03, shelf.y, shelf.front]);
    });
    within(into, 'glow', own, builder => {
      const light = C(glow);
      for (const { y, high: room, back: from } of shelves) builder.box(0, y + room - 0.03, from + 0.03, wide - 0.1, 0.012, 0.02, light);
      builder.box(0, up - 0.014, lid - 0.04, wide - 0.1, 0.012, 0.025, light);
    });
    within(into, 'clear', own, builder => {
      const pane = C(glass);
      for (let i = 1; i < rim.length; i++) {
        const [[z0, y0], [z1, y1]] = [rim[i - 1], rim[i]],
          size = Math.hypot(z1 - z0, y1 - y0) || 1,
          normal = [0, (z0 - z1) / size, (y1 - y0) / size];
        quad(builder, [[-half + 0.02, y0, z0], [half - 0.02, y0, z0], [-half + 0.02, y1, z1], [half - 0.02, y1, z1]], normal, pane); // prettier-ignore
        for (const s of [-1, 1]) {
          const x = s * (half - 0.004),
            corners = [[x, y0, back + 0.02], [x, y0, z0], [x, y1, back + 0.02], [x, y1, z1]]; // prettier-ignore
          quad(builder, s < 0 ? corners : [corners[1], corners[0], corners[3], corners[2]], [s, 0, 0], pane);
        }
      }
    });
    return {
      tiers: shelves.map(shelf =>
        standAt(own, [0, shelf.y, (shelf.front + shelf.back) / 2], wide - 0.1, shelf.front - shelf.back, { high: shelf.high - 0.05 }),
      ),
      top: standAt(own, [0, high, (back + lid) / 2], wide, lid - back),
    };
  },
);

/** Paper cups turned over in stacks beside each other, and their lids. Joint: `end`, where the row ends. */
export const cupStacks = definePart(
  'cupStacks',
  {
    stacks: [4, 1, 20],
    high: [[0.2, 0.42]], // metres, from the least to the most
    cup: [0.045, 0.02, 0.08, 'm'], // the radius of its rim
    lids: [1, 0, 6], // stacks of lids at their end
    colors: [[0xf4f1ea, 0xf4f1ea, 0xb98a5c]],
    lid: [0xf0f0ee],
  },
  (into, own) => {
    const { stacks, high, cup, lids, colors, lid, detail, seed } = own,
      chance = mulberry32(seed * 17 + 5),
      step = cup * 2.25,
      left = (-(stacks + lids - 1) * step) / 2,
      sides = Math.max(8, sidesFor(cup, detail));
    within(into, 'cloth', own, builder => {
      for (let i = 0; i < stacks + lids; i++) {
        const at = [left + i * step, 0, (chance() - 0.5) * cup * 0.4],
          isLid = i >= stacks,
          [lip, each] = isLid ? [0.006, 0.011] : [0.009, 0.02],
          tall = high[0] + (high[1] - high[0]) * chance() * (isLid ? 0.5 : 1),
          many = Math.max(1, Math.floor(tall / each)),
          tone = C(isLid ? lid : colors[Math.floor(chance() * colors.length)]),
          profile = [];
        for (let k = 0; k < (detail ? 1 : many); k++) {
          const y = k * (detail ? tall : each);
          profile.push([cup, y, 0.75], [cup, y + lip], [cup * 0.955, y + lip, 0.8], [cup * 0.94, y + (detail ? tall : each), 0.7]);
        }
        const top = many * each;
        profile.push(...(isLid ? [[cup * 0.8, top + 0.012], [0, top + 0.012]] : [[cup * 0.7, top + 0.075], [cup * 0.69, top + 0.077], [cup * 0.66, top + 0.066, 0.8], [0, top + 0.066, 0.8]])); // prettier-ignore
        turned(builder, profile, { sides, at }, tone);
      }
    });
    return { end: standAt(own, [-left + step, 0, 0]) };
  },
);

/** A low round table: a rim of wood round an inlay, a band under it, four legs that spread a little. Joint: `top`. */
export const rimmedTable = definePart(
  'rimmedTable',
  {
    wide: [0.75, 0.3, 2, 'm'],
    high: [0.55, 0.25, 0.9, 'm'],
    rim: [0.07, 0.01, 0.4, 'm'],
    thick: [0.032, 0.01, 0.1, 'm'],
    apron: [0.07, 0, 0.3, 'm'],
    color: [0x7a4326],
    inlay: [0x2b2a2b],
    band: [0x9a7b43], // of the apron
    legs: [4, 3, 8],
  },
  (into, own) => {
    const { wide, high, rim, thick, apron, color, inlay, band, legs, detail } = own,
      radius = wide / 2,
      sides = Math.max(16, sidesFor(radius, detail)),
      low = high - thick;
    within(into, 'wood', own, builder => {
      turned(builder, [[radius - rim, low, 0.6], [radius - 0.008, low, 0.8], [radius, low + 0.01], [radius, high - 0.01], [radius - 0.01, high], [radius - rim + 0.004, high], [radius - rim, high - 0.003]], { sides }, C(color)); // prettier-ignore
      for (let i = 0; i < legs; i++) {
        const angle = ((i + 0.5) / legs) * Math.PI * 2,
          [sin, cos] = [Math.sin(angle), Math.cos(angle)],
          [head, foot] = [radius - rim - 0.02, radius - rim + 0.035];
        timber(builder, [sin * foot, 0, cos * foot], [sin * head, low, cos * head], { wide: 0.045, thick: 0.045, across: [cos, 0, -sin], ease: 0.01, tones: [0.75, 1], step: 0.3 }, C(color)); // prettier-ignore
      }
    });
    within(into, 'cloth', own, builder => turned(builder, [[radius - rim, high - 0.004], [0, high - 0.003]], { sides }, C(inlay))); // prettier-ignore
    if (apron)
      within(into, 'iron', own, builder => turned(builder, [[radius - rim - 0.008, low - apron, 0.8], [radius - rim - 0.004, low - apron + 0.004], [radius - rim - 0.004, low]], { sides }, C(band))); // prettier-ignore
    return { top: standAt(own, [0, high, 0], wide, wide) };
  },
);

/** A field of small glass tiles on a wall, each a little otherwise in tone and tilt. Its joint: the middle of its foot, the wall behind it. */
export const mosaicPanel = definePart(
  'mosaicPanel',
  {
    wide: [2, 0.05, 20, 'm'],
    high: [1, 0.05, 6, 'm'],
    tile: [0.023, 0.008, 0.2, 'm'],
    joint: [0.0025, 0, 0.02, 'm'],
    colors: [[0xb59a4e, 0x8f8a4a, 0xc3a86a, 0x6f7a48, 0xa8743c, 0xd0bd86, 0x7d8f66]],
    grout: [0x5d5a48],
  },
  (into, own) => {
    const { wide, high, joint, colors, grout, detail, seed } = own,
      tile = own.tile * [1, 3, 8][detail ?? 0],
      [across, up] = [wide, high].map(size => Math.max(1, Math.round(size / tile))),
      [w, h] = [wide / across, high / up],
      chance = mulberry32(seed * 71 + 9),
      hues = colors.map(hue => C(hue));
    within(into, 'polished', own, builder => {
      const even = [0, 0, 1];
      quad(builder, [[-wide / 2, 0, 0.002], [wide / 2, 0, 0.002], [-wide / 2, high, 0.002], [wide / 2, high, 0.002]], even, C(grout)); // prettier-ignore
      for (let row = 0; row < up; row++)
        for (let i = 0; i < across; i++) {
          const [x0, x1] = [-wide / 2 + i * w + joint / 2, -wide / 2 + (i + 1) * w - joint / 2],
            [y0, y1] = [row * h + joint / 2, (row + 1) * h - joint / 2],
            tilt = [(chance() - 0.5) * 0.12, (chance() - 0.5) * 0.12],
            tone = hues[Math.floor(chance() * hues.length)].map(value => value * (0.75 + 0.4 * chance()));
          quad(builder, [[x0, y0, 0.005], [x1, y0, 0.005], [x0, y1, 0.005], [x1, y1, 0.005]], [...tilt, 1], tone); // prettier-ignore
        }
    });
    return {};
  },
);

/** An air conditioner let into a ceiling: a white panel with a grille it breathes in by and a slot it breathes out by. Its joint is on the ceiling, over it. */
export const ceilingCassette = definePart(
  'ceilingCassette',
  {
    wide: [1.2, 0.3, 3, 'm'],
    deep: [0.62, 0.3, 2, 'm'],
    thick: [0.035, 0.005, 0.3, 'm'],
    pitch: [0, -1.2, 1.2], // radians a sloping ceiling rises towards its back
    color: [0xeeeeea],
    dark: [0x24272a],
  },
  (into, own) => {
    const { wide, deep, thick, pitch, color, dark, detail } = own,
      [sin, cos] = [Math.sin(pitch), Math.cos(pitch)],
      // a point of the panel, `out` metres under the ceiling
      at = (x, z, out) => [x, -z * sin - out * cos, z * cos - out * sin],
      tilted = [0, sin * -1, cos],
      bar = (builder, [x0, x1], z, out, broad, tall, tone) => timber(builder, at(x0, z, out), at(x1, z, out), { wide: broad, thick: tall, across: tilted, ease: detail ? 0 : 0.003, ...PLAIN }, tone); // prettier-ignore
    within(into, 'iron', own, builder => {
      const [pale, black] = [C(color), C(dark)];
      bar(builder, [-wide / 2, wide / 2], 0, thick / 2, deep, thick, pale);
      // the slot at its front, its flap ajar
      bar(builder, [-wide * 0.42, wide * 0.42], deep * 0.28, thick + 0.001, 0.075, 0.004, black);
      bar(builder, [-wide * 0.41, wide * 0.41], deep * 0.28 + 0.03, thick + 0.012, 0.03, 0.005, pale);
      // the grille behind it
      bar(
        builder,
        [-wide * 0.42, wide * 0.42],
        -deep * 0.14,
        thick + 0.001,
        deep * 0.42,
        0.003,
        pale.map(value => value * 0.55),
      );
      const slats = detail ? 5 : 14;
      for (let i = 0; i < slats; i++) bar(builder, [-wide * 0.42, wide * 0.42], -deep * 0.35 + (deep * 0.42 * (i + 0.5)) / slats, thick + 0.006, 0.009, 0.004, pale); // prettier-ignore
    });
    return {};
  },
);
