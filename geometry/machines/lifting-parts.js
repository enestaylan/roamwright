/**
 * What holds a load up in the air: sheer-legs on a quay, a mast and the jib that turns on it, of timber or of a lattice of iron, and the
 * guides and the cage of a lift. Each says with its `hook` or `cage` joint how far its load can go up. Worker-safe.
 *
 * ```js
 * const site = new GeometryBuilder();
 * const { top } = mast(site, { high: 24, wide: 1.6, lattice: true, wood: 0xc79a2c });
 * jib(site, { at: top.at, long: 18, lattice: true, wood: 0xc79a2c });
 * ```
 *
 * @level part
 * @need a mast, a jib, sheer-legs or a cage for a crane or a lift of my own
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS, defaultUnitShapes, stick } from '../builder/primitives.js';
import { acrossAt, alongAt, beam, jointOn, uprightAt, within, woodOf } from '../vehicles/part-stuffs.js';
import { DOWN, LEFT, MACHINE_STUFFS, boards, lattice } from './gear-parts.js';

const { wood: WOOD, iron: IRON, rope: ROPE, stone: STONE } = MACHINE_STUFFS;

// Where a hook hangs that has been let down, level, and how far it can go up.
const hookAt = (own, [x, y, z], low, spare) => jointOn(own, [x, low, z], undefined, Math.max(0, y - low - spare));
// How high a part's joint is over the ground.
const heightOf = ({ at }) => at?.elements[13] ?? 0;

/**
 * Two tapering poles in stone shoes that lean out and are lashed where they cross, held back by two guys: a quay's crane, a builder's, a
 * camp's. `low` is how high its hook hangs when it is let down. Joints: `head`, the lashing; `fall`, under it, looking down, for a block; `hook`; `winch`, on the
 * ground behind.
 */
export const sheerLegs = definePart(
  'sheerLegs',
  {
    high: [6.9, 1, 40, 'm'],
    wide: [3, 0.4, 20, 'm'], // between their feet
    lean: [2.5, 0, 20, 'm'], // how far ahead of its feet the head is
    guys: [6.2, 0, 40, 'm'], // how far behind them the guys are made fast; 0 for none
    low: [1.6, 0, 30, 'm'],
    thick: [0.32, 0.04, 2, 'm'],
    wood: [WOOD],
    iron: [IRON],
    rope: [ROPE],
    stone: [STONE],
  },
  (into, own) => {
    const { high, wide, lean, guys, low, thick } = own,
      { cyl6, taper } = defaultUnitShapes(),
      random = mulberry32(own.seed),
      tone = woodOf(own.wood, own.seed),
      metal = C(own.iron),
      hemp = C(own.rope),
      foot = wide / 2;
    within(into, own, ['wood', 'stone', 'trim', 'cloth'], (timber, stone, trim, cloth) => {
      for (const side of [-1, 1]) {
        stick(timber, [side * foot, 0.1, 0], [side * thick * 0.38, high + thick, lean + 0.05], thick, tone(), taper);
        stone.box(side * foot, -0.1, 0, thick * 2.2, 0.34, thick * 2.2, C(own.stone, 0.05, random));
        trim.add(cyl6, metal, TRS(side * foot, 0.18, 0, thick * 1.12, 0.08, thick * 1.12));
        if (!guys) continue;
        const ring = [side * wide * 0.8, 0.02, -guys];
        stick(cloth, [0, high + 0.15, lean - 0.1], ring, 0.03, hemp);
        trim.add(cyl6, metal, TRS(ring[0], -0.02, ring[2], 0.24, 0.06, 0.24));
      }
      for (let k = 0; k < 5; k++)
        cloth.add(cyl6, hemp, TRS(0, high + (k * 0.22 - 0.16) * thick, lean, thick * 1.3, thick * 0.19, thick * 1.3, 0, 0.35)); // the lashing
    });
    return {
      head: jointOn(own, [0, high - 0.85, lean - 0.1]),
      fall: jointOn(own, [0, high - 0.05, lean], undefined, undefined, DOWN),
      hook: hookAt(own, [0, high, lean], low, 1.9),
      winch: jointOn(own, [0, 0, -1.6]),
    };
  },
);

/**
 * An upright that something turns on: a post of timber in a frame of braces, or with `lattice` a mast of iron on a slab. Joints: `top`, as
 * `wide` as it is; `foot`.
 */
export const mast = definePart(
  'mast',
  {
    high: [5, 0.5, 120, 'm'],
    wide: [0.5, 0.05, 8, 'm'],
    lattice: [false],
    braces: [0.45, 0, 1, 'share'], // how far up its braces go; 0 for none
    wood: [WOOD],
    stone: [STONE],
  },
  (into, own) => {
    const { high, wide, braces, detail } = own,
      tone = woodOf(own.wood, own.seed);
    within(into, own, ['wood', 'stone', 'trim'], (timber, stone, trim) => {
      if (own.lattice) {
        lattice(trim, [[0, 0, 0], [0, high, 0]], { wide, detail }, C(own.wood)); // prettier-ignore
        stone.box(0, -0.3, 0, wide * 2.6, 0.6, wide * 2.6, C(own.stone));
        return;
      }
      beam(timber, uprightAt(0, [0, high], 0), [wide, wide], tone());
      const out = high * braces * 0.8;
      if (braces)
        for (const [x, z] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          // prettier-ignore
          beam(timber, [[x * out, wide * 0.3, z * out], [x * wide * 0.4, high * braces, z * wide * 0.4]], [wide * 0.5, wide * 0.5], tone()); // prettier-ignore
          beam(timber, [[x * wide * 0.4, wide * 0.3, z * wide * 0.4], [x * (out + wide), wide * 0.3, z * (out + wide)]], [wide * 0.7, wide * 0.6], dim(tone(), 0.85)); // prettier-ignore
        }
    });
    return { top: jointOn(own, [0, high, 0], wide, wide), foot: jointOn(own, [0, 0, 0], wide, wide) };
  },
);

/**
 * An arm out over what is lifted, on a mast that it turns on or on a wall: of timber with its strut, or with `lattice` of iron, tied from a peak
 * over the mast. `low` is how high over the ground its hook hangs let down, `back` how far it goes on behind. Joints: `fall`, under its tip, looking down;
 * `hook`; `tail`, under its back end; `drum`, to +x, where a drum lies across it by the mast; `lead`, where the rope leaves that for the tip, and `tip`.
 */
export const jib = definePart(
  'jib',
  {
    long: [4.5, 0.4, 90, 'm'],
    rise: [0, -10, 40, 'm'], // how far its tip is over its foot
    back: [1.6, 0, 40, 'm'],
    wide: [null, 0.05, 6, 'm'],
    low: [1.6, 0, 100, 'm'],
    lattice: [false],
    cab: [false], // a cabin beside the mast, glazed to the front
    wood: [WOOD],
    iron: [IRON],
  },
  (into, own) => {
    const { long, rise, back, low, cab, detail } = own,
      wide = own.wide ?? (own.lattice ? Math.max(0.5, long * 0.045) : 0.26),
      tone = woodOf(own.wood, own.seed),
      metal = C(own.iron),
      color = C(own.wood),
      half = wide / 2,
      tip = [0, rise + half, long],
      peak = [0, (own.lattice ? 0.16 : 0.32) * long, 0];
    within(into, own, ['wood', 'trim'], (timber, trim) => {
      if (own.lattice) {
        lattice(trim, [[0, half, 0], tip], { wide, detail }, color); // prettier-ignore
        if (back) lattice(trim, [[0, half, 0], [0, half, -back]], { wide, detail }, color); // prettier-ignore
        for (const x of [-half, half]) beam(trim, [[x, half, 0], peak], [wide * 0.1, wide * 0.1], color); // prettier-ignore
        const tie = to => stick(trim, peak, to, Math.max(0.05, wide * 0.05), metal);
        tie([0, tip[1] + half, long * 0.72]);
        if (back) tie([0, wide, -back * 0.9]);
        if (cab) {
          trim.box(wide * 1.3, -wide * 1.4, wide * 0.6, wide * 1.3, wide * 1.7, wide * 1.5, dim(color, 0.95));
          trim.box(wide * 1.3, -wide * 0.8, wide * 1.36, wide * 1.15, wide, 0.04, C(0x24303a));
        }
        return;
      }
      beam(timber, [[0, half, -back], tip], [wide, wide * 1.15], tone()); // prettier-ignore
      beam(timber, [[0, -long * 0.45, wide * 0.6], [0, rise * 0.62, long * 0.62]], [wide * 0.8, wide * 0.8], tone()); // prettier-ignore
      beam(timber, [[0, -long * 0.5, wide], [0, 0, wide]], [wide, wide * 0.7], tone()); // prettier-ignore
      for (const x of [-half, half]) beam(trim, [[x, -0.05, 0], [x, wide * 1.3, 0]], [0.05, wide * 1.2], metal); // prettier-ignore
      if (back) for (const x of [-1, 1]) beam(trim, [[x * (half + 0.12), -0.42, -back * 0.45], [x * half, half, -back * 0.45]], [0.05, 0.09], metal); // prettier-ignore
    });
    const under = rise + (own.lattice ? 0 : -wide * 0.1),
      over = heightOf(own);
    return {
      tip: jointOn(own, [0, under - 0.1, long - wide]),
      fall: jointOn(own, [0, under, long - wide], undefined, undefined, DOWN),
      hook: hookAt(own, [0, under, long - wide], low - over, 1.4),
      tail: jointOn(own, [0, 0, -back * 0.86], wide * 1.6),
      drum: jointOn(own, [-half - 0.2, -0.35, -back * 0.45], wide + 0.4, 0, LEFT),
      lead: jointOn(own, [0, -0.2, -back * 0.45]),
    };
  },
);

/**
 * The guides that a cage goes up in, against a wall or by themselves: four posts and their rails, and the beams at the head. Joints: `cage`, at its foot, as `wide` as
 * the cage may be and as `deep` as it can go up; `head`, a sheave's axle, to +x; `ropes`, over the cage, and `weight`, behind it at the top.
 */
export const guides = definePart(
  'guides',
  {
    high: [9, 1, 200, 'm'],
    wide: [1.8, 0.4, 12, 'm'],
    deep: [1.8, 0.4, 12, 'm'],
    thick: [0.16, 0.03, 1, 'm'],
    cage: [2.4, 0.2, 8, 'm'], // the room its cage takes at the head
    every: [3, 0.5, 20, 'm'], // from one set of rails to the next
    wood: [WOOD],
  },
  (into, own) => {
    const { high, wide, deep, thick, cage, every } = own,
      tone = woodOf(own.wood, own.seed),
      x = wide / 2 + thick / 2,
      z = deep / 2 + thick / 2,
      sets = Math.max(1, Math.round(high / every));
    within(into, own, ['wood'], timber => {
      for (const sx of [-x, x]) for (const sz of [-z, z]) beam(timber, uprightAt(sx, [0, high + 0.7], sz), [thick, thick], tone());
      for (let k = 1; k <= sets; k++) {
        const y = (k * high) / sets;
        for (const sx of [-x, x]) beam(timber, alongAt(sx, y, z), [thick * 0.7, thick], tone());
        beam(timber, acrossAt(x, y, -z), [thick * 0.7, thick], tone());
      }
      for (const sz of [-0.16, 0.16]) beam(timber, acrossAt(x + thick, high + 0.7, sz), [thick, thick * 1.2], tone());
    });
    return {
      cage: jointOn(own, [0, 0, 0], wide - 0.08, Math.max(0, high - cage - 0.5)),
      ropes: jointOn(own, [0, high + 0.6, 0]),
      behind: jointOn(own, [0, high + 0.6, -z - thick - 0.2]),
      weight: jointOn(own, [0, high - 0.6, -z - thick - 0.2]),
      head: jointOn(own, [-0.05, high + 0.75, -z / 2], 0.1, z + thick + 0.2, LEFT),
    };
  },
);

/** A cage that goes up and down in its guides: a floor, a roof and bars, open to the front. Joints: `eye`, over its roof; `floor`, where who rides stands. */
export const cage = definePart(
  'cage',
  { wide: [null, 0.3, 12, 'm'], deep: [null, 0.3, 12, 'm'], high: [2.2, 0.3, 8, 'm'], bars: [6, 0, 40], wood: [WOOD], iron: [IRON] },
  (into, own) => {
    const wide = own.wide ?? own.fits?.wide ?? 1.7,
      deep = own.deep ?? wide,
      { high, bars } = own,
      tone = woodOf(own.wood, own.seed),
      metal = C(own.iron);
    within(into, own, ['wood', 'trim'], (timber, trim) => {
      boards(timber, { wide, deep, y: 0.14, thick: 0.08 }, tone);
      boards(timber, { wide, deep, y: high, thick: 0.06 }, tone);
      for (const x of [-1, 1]) {
        for (const z of [-1, 1]) beam(trim, uprightAt((x * wide) / 2, [0.05, high], (z * deep) / 2), [0.07, 0.07], metal);
        for (let k = 1; k < bars; k++)
          beam(trim, uprightAt((x * wide) / 2, [0.12, high], (k / bars - 0.5) * deep), [0.025, 0.025], metal, { ends: false });
        beam(trim, alongAt((x * wide) / 2, high * 0.48, deep / 2), [0.04, 0.05], metal);
        beam(trim, [[(x * wide) / 2, high, 0], [0, high + 0.35, 0]], [0.06, 0.06], metal); // prettier-ignore
      }
      for (let k = 1; k < bars; k++)
        beam(trim, uprightAt((k / bars - 0.5) * wide, [0.12, high], -deep / 2), [0.025, 0.025], metal, { ends: false });
    });
    return { eye: jointOn(own, [0, high + 0.35, 0]), floor: jointOn(own, [0, 0.14, 0], wide, deep) };
  },
);
