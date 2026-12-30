/**
 * What a serving line is put together from: the counter's case, the pans sunk into it, the glass over them, the rail a tray slides along and
 * the lamps that keep the food warm. Each stands upright at its joint, x along the line and its front, where the guests pass, to +z.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { counterCase, sunkPans, trayRail } from 'roamwright/geometry/props/serving-parts.js';
 *
 * const into = new GeometryBuilder(),
 *   { opening, front } = counterCase(into, { wide: 2.4, opened: 0.7 });
 * sunkPans(into, { at: opening.at, fits: opening, pans: 5 });
 * trayRail(into, { at: front.at, fits: front });
 * ```
 *
 * @level part
 * @need a counter people slide a tray along, with sunk pans of food, a glass guard and warm lamps, or a bain-marie of my own
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { FACES, OVER, standAt, UNDER, within } from './craft.js';
import { metalBench, RUBBER, STEEL } from './sheet-metal.js';
import { writeShared } from './shared-corners.js';
import { turned } from './turned.js';

const SHADOW = 0.45, // how bright a case's inside is beside its outside
  WARM = 0xffd9a0, // a lamp that keeps food warm
  PLATE = 0.002; // metres: sheet metal

/** What a case takes: its colour and stuff, and those of its worked top, which are the case's own if nothing is said. */
export const CASED = { color: [STEEL], top: [null], of: ['polished'], topOf: [null] }; // 'wood', 'stone', 'polished'

/**
 * The case of a counter: a kick set back at its foot, a closed front in panels, a top that stands out over it, shelves open to whoever works
 * behind. With `panel` a contrasting centre on each door. With `opened` its top has a long opening for pans or ice. Joints: `top`, `front` (the foot of its front), `back`, `opening` (the
 * opening's middle, level with the top), `shelves`.
 */
export const counterCase = definePart(
  'counterCase',
  {
    wide: [2, 0.2, 40, 'm'],
    deep: [0.75, 0.2, 3, 'm'],
    high: [0.9, 0.2, 2, 'm'],
    kick: [0.12, 0, 0.6, 'm'],
    slab: [0.04, 0.004, 0.3, 'm'], // how thick its top is
    over: [0.02, 0, 0.5, 'm'], // how far that stands out
    panel: [null], // colour of the raised centres, null for plain fronts
    every: [0.8, 0.1, 6, 'm'], // from one joint of its front to the next, at most
    opened: [0, 0, 0.95], // the share of its depth that is open for pans; 0 for none
    shelves: [1, 0, 6],
    ...CASED,
  },
  (into, own) => {
    const { wide, deep, high, kick, slab, over, every, opened, shelves, color, detail } = own,
      topped = own.top ?? color,
      body = high - slab,
      [x, z] = [wide / 2, deep / 2],
      panels = Math.max(1, Math.ceil(wide / every)),
      each = wide / panels,
      gap = detail ? 0 : 0.004,
      sheet = 0.02,
      hole = opened && { x: x - 0.06, z: (deep * opened) / 2 };
    within(into, own.of, own, builder => {
      const { casing, plate } = metalBench(builder, own, color);
      const centres = own.panel === null ? null : metalBench(builder, own, own.panel);
      if (kick) casing([-x + 0.03, 0, -z + 0.06], [x - 0.03, kick, z - 0.07], { tone: 0.4, against: OVER });
      for (let i = 0; i < panels; i++) {
        const from = -x + i * each;
        if (centres) {
          const edge = Math.min(0.12, each * 0.14, (body - kick) * 0.2);
          centres.casing([from + edge, kick + edge, z], [from + each - edge, body - edge, z + 0.012]);
        }
        casing([from + gap / 2, kick, z - sheet], [from + each - gap / 2, body, z], { against: OVER });
      }
      for (const s of [-1, 1])
        plate([s * (x - sheet / 2), kick, -sheet / 2], [s * (x - sheet / 2), body, -sheet / 2], sheet, deep - sheet, { against: OVER });
      casing([-x + sheet, kick, -z + 0.01], [x - sheet, kick + sheet, z - sheet], { tone: 0.7 });
      for (let i = 1; i <= shelves; i++) {
        const y = kick + ((body - kick) * i) / (shelves + 1);
        casing([-x + sheet, y - sheet, -z + 0.03], [x - sheet, y, z - sheet], { tone: 0.8 });
      }
      // the dark behind, so that its front and its back are not seen as one sheet
      casing([-x + sheet, kick + sheet, z - sheet - 0.012], [x - sheet, body, z - sheet - 0.01], {
        tone: SHADOW,
        against: [...OVER, ...UNDER],
      });
    });
    within(into, own.topOf ?? own.of, own, builder => {
      const { casing } = metalBench(builder, { ...own, seed: own.seed + 1 }, topped),
        [ox, oz] = [x + over, z + over];
      if (!hole) casing([-ox, body, -oz], [ox, high, oz]);
      else {
        casing([-ox, body, hole.z], [ox, high, oz]);
        casing([-ox, body, -oz], [ox, high, -hole.z]);
        for (const s of [-1, 1])
          casing([Math.min(s * hole.x, s * ox), body, -hole.z], [Math.max(s * hole.x, s * ox), high, hole.z], { against: FACES });
      }
    });
    return {
      top: standAt(own, [0, high, 0], wide, deep),
      front: standAt(own, [0, 0, z], wide, deep, { high }),
      back: standAt(own, [0, 0, -z], wide, deep, { high, turn: Math.PI }),
      opening: hole ? standAt(own, [0, high, 0], hole.x * 2, hole.z * 2, { high: body - kick }) : undefined,
      shelves: Array.from({ length: shelves }, (_, i) =>
        standAt(own, [0, kick + ((body - kick) * (i + 1)) / (shelves + 1), 0], wide - sheet * 2, deep - 0.05, {
          high: (body - kick) / (shelves + 1) - sheet,
        }),
      ),
    };
  },
);

// The heaped surface of what is in a pan: rounded towards its rim, uneven as `lumps` says.
function heapOf(builder, { x0, x1, z0, z1, level, heap, lumps, chance, detail }, color) {
  const across = detail ? 3 : 7,
    down = detail ? 4 : 9,
    corners = [],
    triangles = [],
    heights = Array.from({ length: (across + 1) * (down + 1) }, () => chance() - 0.5),
    at = (i, j) => heights[j * (across + 1) + i],
    heightAt = (i, j) => {
      const [u, v] = [(i / across) * 2 - 1, (j / down) * 2 - 1];
      return level + heap * (1 - u ** 4) * (1 - v ** 4) + lumps * at(i, j);
    };
  for (let j = 0; j <= down; j++)
    for (let i = 0; i <= across; i++) {
      const [wx, wz] = [(x1 - x0) / across, (z1 - z0) / down],
        slopeX = (heightAt(Math.min(across, i + 1), j) - heightAt(Math.max(0, i - 1), j)) / (2 * wx),
        slopeZ = (heightAt(i, Math.min(down, j + 1)) - heightAt(i, Math.max(0, j - 1))) / (2 * wz),
        long = Math.hypot(slopeX, 1, slopeZ);
      corners.push([x0 + i * wx, heightAt(i, j), z0 + j * wz, -slopeX / long, 1 / long, -slopeZ / long, 0.86 + 0.28 * (at(i, j) + 0.5)]);
    }
  for (let j = 0; j < down; j++)
    for (let i = 0; i < across; i++) {
      const a = j * (across + 1) + i,
        b = a + across + 1;
      triangles.push(a, b, b + 1, a, b + 1, a + 1);
    }
  writeShared(builder, corners, triangles, color);
}

// Pieces of the same food on its heap, each a little lighter or darker than it.
function lieOn(builder, { x, half: [across, down], level, heap, many, bit, chance }, color) {
  for (let i = 0; i < many; i++) {
    const [u, v] = [chance() * 1.8 - 0.9, chance() * 1.8 - 0.9],
      size = bit * (0.4 + 0.3 * chance()),
      bright = 0.8 + 0.7 * chance(),
      y = level + heap * (1 - u ** 4) * (1 - v ** 4) - size * 0.3;
    turned(builder, [[size, 0, 0.7], [size * 0.8, size * 0.9], [0, size * 1.2]], { sides: 6, flat: 0.6 + 0.4 * chance(), at: [x + u * across, y, v * down] }, color.map(value => Math.min(0.95, value * bright))); // prettier-ignore
  }
}

/**
 * Pans of food sunk side by side into an opening, or standing in a tray of ice: each with a rim, its food heaped in it and a spoon. It stands
 * on a counter's `opening`. Joints: `pans`, each one's middle at the height of its food, and `spoons`.
 */
export const sunkPans = definePart(
  'sunkPans',
  {
    wide: [null, 0.1, 40, 'm'],
    deep: [null, 0.1, 3, 'm'],
    pans: [null, 1, 60], // as many as are 0.35 m wide, if not said
    sunk: [0.12, 0.01, 0.6, 'm'],
    full: [0.75, 0, 1.2],
    lumps: [0.012, 0, 0.1, 'm'], // how uneven what is in them lies
    spoons: [true],
    bits: [[0, 16, 26, 20, 0, 14]], // pieces lying on what is in each, from the left, and again: beans, meat, cut vegetables
    bit: [0.017, 0.002, 0.2, 'm'], // how large one is
    food: [[0xc9b48a, 0x8a3d22, 0x5f7a3a, 0xb8692e, 0xd8cfae, 0x7a4a2c]], // from the left, and again
    color: [STEEL],
  },
  (into, own) => {
    const { fits, sunk, full, lumps, spoons, bits, bit, food, color, detail } = own,
      wide = own.wide ?? fits?.wide ?? 1.6,
      deep = own.deep ?? fits?.deep ?? 0.5,
      count = own.pans ?? Math.max(1, Math.round(wide / 0.35)),
      each = wide / count,
      rim = Math.min(0.018, each * 0.08),
      half = deep / 2,
      level = -sunk * (1 - full);
    within(into, 'polished', own, builder => {
      const { casing, tube } = metalBench(builder, own, color);
      for (let i = 0; i < count; i++) {
        const x0 = -wide / 2 + i * each,
          x1 = x0 + each;
        for (const [low, high] of [
          [
            [x0, -sunk, -half],
            [x0 + rim, 0.006, half],
          ],
          [
            [x1 - rim, -sunk, -half],
            [x1, 0.006, half],
          ],
          [
            [x0 + rim, -sunk, -half],
            [x1 - rim, 0.006, -half + rim],
          ],
          [
            [x0 + rim, -sunk, half - rim],
            [x1 - rim, 0.006, half],
          ],
        ])
          // prettier-ignore
          casing(low, high, { against: UNDER });
        if (full < 0.05 || detail)
          casing([x0 + rim, -sunk, -half + rim], [x1 - rim, -sunk + PLATE, half - rim], { tone: 0.7, against: UNDER });
        if (spoons && detail < 2)
          tube(
            [
              [x0 + each * 0.6, level + 0.012, half * 0.1],
              [x0 + each * 0.7, 0.05, -half * 0.75],
              [x0 + each * 0.72, 0.075, -half * 1.05],
            ],
            { thick: 0.011, bend: 0.03, tone: 1.1 },
          );
      }
    });
    if (full > 0.05)
      within(into, 'cloth', own, builder => {
        const { chance } = metalBench(builder, own, color);
        for (let i = 0; i < count; i++) {
          const x0 = -wide / 2 + i * each;
          heapOf(
            builder,
            {
              x0: x0 + rim,
              x1: x0 + each - rim,
              z0: -half + rim,
              z1: half - rim,
              level: level - lumps,
              heap: sunk * 0.2,
              lumps,
              chance,
              detail,
            },
            C(food[i % food.length]),
          );
          if (!detail) lieOn(builder, { x: x0 + each / 2, half: [each / 2 - rim, half - rim], level: level - lumps, heap: sunk * 0.2, many: bits[i % bits.length], bit, chance }, C(food[i % food.length])); // prettier-ignore
        }
      });
    const middles = Array.from({ length: count }, (_, i) => -wide / 2 + (i + 0.5) * each);
    return {
      pans: middles.map(x => standAt(own, [x, level, 0], each - rim * 2, deep - rim * 2)),
      spoons: middles.map(x => standAt(own, [x + each * 0.22, 0.075, -half * 1.05])),
    };
  },
);

/**
 * The glass between the guests and the food: panes on posts, upright or leaning, with a shelf of glass or steel over them. It stands on a
 * counter's `top`. Joints: `shelf` (its upper face), `under` (its underside, where lamps hang).
 */
export const glassGuard = definePart(
  'glassGuard',
  {
    wide: [null, 0.2, 40, 'm'],
    deep: [null, 0.1, 3, 'm'],
    high: [0.42, 0.05, 2, 'm'],
    lean: [0.25, -0.8, 0.8, 'radians'], // how far its panes lean to the counter
    open: [0.14, 0, 1, 'm'], // the room under the panes, for a hand and a plate
    every: [1.2, 0.2, 6, 'm'], // from one post to the next, at most
    post: [0.025, 0.004, 0.2, 'm'],
    glass: [0xcfdcda],
    color: [STEEL],
  },
  (into, own) => {
    const { fits, high, lean, open, every, post, glass, color } = own,
      wide = (own.wide ?? fits?.wide ?? 2) - 0.04,
      deep = own.deep ?? (fits?.deep ?? 0.75) * 0.62,
      bays = Math.max(1, Math.ceil(wide / every)),
      front = deep / 2,
      set = (high - open) * Math.tan(lean), // how far back the head of a pane is
      shelfFrom = -front,
      shelfTo = front - set + 0.02;
    within(into, 'polished', own, builder => {
      const { tube, casing } = metalBench(builder, own, color);
      for (let i = 0; i <= bays; i++) {
        const x = -wide / 2 + (i / bays) * wide;
        tube([[x, 0, -front * 0.2], [x, high - 0.012, -front * 0.2]], { thick: post }); // prettier-ignore
        tube([[x, high * 0.6, -front * 0.2], [x, open + 0.02, front - 0.01]], { thick: post * 0.6 }); // prettier-ignore
      }
      casing([-wide / 2, high - 0.012, shelfFrom], [wide / 2, high, shelfFrom + 0.02]);
      casing([-wide / 2, high - 0.012, shelfTo - 0.02], [wide / 2, high, shelfTo]);
    });
    within(into, 'clear', own, builder => {
      const { plate } = metalBench(builder, own, glass);
      for (let i = 0; i < bays; i++) {
        const x = -wide / 2 + ((i + 0.5) / bays) * wide,
          broad = wide / bays - 0.012;
        plate([x, open, front], [x, high - 0.014, front - set], broad, 0.006);
        plate([x, high - 0.006, shelfFrom + 0.02], [x, high - 0.006, shelfTo - 0.02], broad, 0.006);
      }
    });
    const middle = (shelfFrom + shelfTo) / 2;
    return {
      shelf: standAt(own, [0, high, middle], wide, shelfTo - shelfFrom),
      under: standAt(own, [0, high - 0.012, middle], wide, shelfTo - shelfFrom),
    };
  },
);

/**
 * The rail a tray slides along: pipes, or a ledge of slats, held out before a counter on brackets. It stands on a counter's `front`. Joint:
 * `trays`, where a tray lies, as long as the rail.
 */
export const trayRail = definePart(
  'trayRail',
  {
    wide: [null, 0.2, 40, 'm'],
    high: [0.86, 0.1, 2, 'm'],
    out: [0.32, 0.05, 1, 'm'],
    bars: [3, 2, 12],
    thick: [0.028, 0.004, 0.2, 'm'],
    every: [1, 0.2, 6, 'm'], // from one bracket to the next, at most
    color: [STEEL],
  },
  (into, own) => {
    const { fits, high, out, bars, thick, every, color, detail } = own,
      wide = own.wide ?? fits?.wide ?? 2,
      brackets = Math.max(1, Math.ceil(wide / every)),
      from = 0.05;
    within(into, 'polished', own, builder => {
      const { tube, plate } = metalBench(builder, own, color);
      for (let i = 0; i < bars; i++) {
        const z = from + ((out - from) * i) / (bars - 1);
        tube([[-wide / 2, high - thick / 2, z], [wide / 2, high - thick / 2, z]], { thick }); // prettier-ignore
      }
      for (let i = 0; i <= brackets; i++) {
        const x = -wide / 2 + 0.06 + (i / brackets) * (wide - 0.12);
        plate([x, high - thick * 1.4, 0], [x, high - thick * 1.4, out], thick * 0.3, thick * 0.9);
        if (!detail) plate([x, high - 0.2, 0.004], [x, high - thick * 1.6, out * 0.6], thick * 0.3, thick * 0.8);
      }
    });
    return { trays: standAt(own, [0, high, (from + out) / 2], wide, out) };
  },
);

/**
 * Lamps in a row over warm food, each a small dome with its light in it, on a pipe or on cords. They hang from a joint at their head: a guard's
 * `under`, a hood, a ceiling. Joint: `lamps`, each one's mouth, and `flame`, one light for all of them.
 */
export const heatLamps = definePart(
  'heatLamps',
  {
    wide: [null, 0.1, 40, 'm'],
    lamps: [null, 1, 60], // one to each half metre, if not said
    dome: [0.15, 0.03, 1.5, 'm'], // across each
    drop: [0.05, 0, 4, 'm'], // the cord over it
    lit: [true],
    glow: [WARM],
    color: [0x8f5a35], // the domes
  },
  (into, own) => {
    const { fits, dome, drop, lit, glow, color, detail } = own,
      wide = own.wide ?? fits?.wide ?? 1.6,
      count = own.lamps ?? Math.max(1, Math.round(wide / 0.5)),
      tall = dome * 0.62,
      mouth = -drop - tall,
      sides = detail ? 8 : 16,
      places = Array.from({ length: count }, (_, i) => standAt(own, [((i + 0.5) / count - 0.5) * wide, mouth, 0], dome, dome));
    for (const { at } of places) {
      within(into, 'iron', { at, bone: own.bone }, builder => {
        turned(
          builder,
          [
            [dome * 0.44, 0.004, 1.3],
            [dome / 2, 0, 1.1],
            [dome * 0.49, tall * 0.22],
            [dome * 0.36, tall * 0.66],
            [dome * 0.12, tall * 0.9],
            [dome * 0.1, tall],
            [0, tall],
          ],
          { sides },
          C(color),
        );
        if (drop) metalBench(builder, own, RUBBER).tube([[0, tall, 0], [0, tall + drop, 0]], { thick: 0.008, sunk: true }); // prettier-ignore
      });
      if (lit)
        within(
          into,
          'glow',
          { at, bone: own.bone },
          builder =>
            turned(
              builder,
              [
                [0, 0.006],
                [dome * 0.44, 0.006],
              ],
              { sides },
              C(glow),
            ), // seen from below
        );
    }
    return { lamps: places, flame: lit ? standAt(own, [0, mouth - 0.02, 0]) : undefined };
  },
);
