/**
 * What shuts a way and opens it: the posts of a gateway, a leaf of planks or of bars, a portcullis, the deck of a bridge that is drawn up or turned
 * aside, a barrier's boom. Worker-safe.
 *
 * ```js
 * const wall = new GeometryBuilder();
 * const { hinges } = gateway(wall, { wide: 3.4, high: 3 });
 * for (const fits of hinges) leaf(wall, { at: fits.at, fits, iron: 0x2f3033 }); // both, shut
 * ```
 *
 * @level part
 * @need a gate, a portcullis, a drawbridge or a barrier of my own
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C, stick } from '../builder/primitives.js';
import { acrossAt, alongAt, beam, jointOn, sideJoint, turned, uprightAt, within, woodOf } from '../vehicles/part-stuffs.js';
import { BACK, LEFT, MACHINE_STUFFS, UP } from './gear-parts.js';

const { wood: WOOD, iron: IRON, stone: STONE } = MACHINE_STUFFS;

/**
 * The two posts of a gateway and the beam over them. `of` is `'timber'`, `'stone'` or `'none'`, for a gateway that a wall has already; the way in is
 * along z, its middle at x 0. Joints: `hinges`, the two posts' inner sides, each looking to the other, as `wide` as a leaf and as `deep` as it is high;
 * `aside`, the one of them that a sliding leaf comes out of; `grille`, on the ground between them, as `deep` as a portcullis can be lifted; `head`, over the way, to +x, for the
 * drum that lifts it; `eyes`, the two places over the front that chains come out of; `sill`, on the ground at the front, looking out.
 */
export const gateway = definePart(
  'gateway',
  {
    wide: [3.4, 0.4, 60, 'm'], // the way through
    high: [3, 0.3, 40, 'm'],
    thick: [0.4, 0.05, 6, 'm'],
    of: ['timber'],
    lintel: [true],
    over: [0.35, 0, 20, 'm'], // how far its posts go on over the beam
    wood: [WOOD],
    stone: [STONE],
  },
  (into, own) => {
    const { wide, high, thick, of, lintel, over, detail } = own,
      random = mulberry32(own.seed),
      tone = woodOf(own.wood, own.seed),
      half = wide / 2,
      x = half + thick / 2;
    if (of !== 'none')
      within(into, own, ['wood', 'stone'], (timber, stone) => {
        const top = high + thick + over;
        for (const side of [-1, 1]) {
          if (of === 'timber') {
            beam(timber, uprightAt(side * x, [0, top], 0), [thick, thick], tone());
            if (!detail) beam(timber, [[side * x, 0.1, -thick * 3], [side * x, high * 0.55, 0]], [thick * 0.5, thick * 0.5], tone()); // prettier-ignore
            continue;
          }
          const courses = Math.max(2, Math.round(top / (thick * 0.9)));
          for (let k = 0; k < courses; k++) {
            const tall = top / courses;
            stone.box(
              side * x,
              k * tall,
              0,
              thick * (k % 2 ? 1 : 1.08),
              tall - 0.015,
              thick * (k % 2 ? 1.08 : 1),
              C(own.stone, 0.1, random),
            );
          }
        }
        if (lintel)
          if (of === 'timber') beam(timber, acrossAt(half + thick * 1.3, high + thick / 2, 0), [thick * 1.1, thick], tone());
          else stone.box(0, high, thick * 0.21, wide + thick * 0.2, thick, thick * 0.54, C(own.stone, 0.06, random));
      });
    const front = thick * 0.5,
      drumAt = high + thick + Math.max(over, 0.3) - 0.1,
      behind = thick * (of === 'timber' ? -0.72 : -0.24); // the beam, where a portcullis goes up
    return {
      hinges: [-1, 1].map(side => sideJoint(own, -side, [side * half, 0, 0], half - 0.003, high - 0.06)),
      aside: sideJoint(own, 1, [-half, 0, -thick * 0.8], wide + 0.2, high - 0.06),
      grille: jointOn(own, [0, 0, behind], wide - 0.06, high * 0.94),
      head: jointOn(own, [-half, drumAt, behind], wide, 0, LEFT),
      lifts: [-0.7, 0.7].map(share => jointOn(own, [share * half, drumAt, behind])),
      eyes: [-0.92, 0.92].map(share => jointOn(own, [share * half, high + thick * 0.9, front])),
      sill: jointOn(own, [0, 0, front], wide - 0.1, high),
    };
  },
);

/**
 * One leaf that goes out from its hinge along +z, its foot on the ground there: planks with straps of iron on both faces, or with `bars` a frame of iron. Joints: `edge`,
 * its free side, half way up; `ring`, on its face there.
 */
export const leaf = definePart(
  'leaf',
  {
    wide: [null, 0.1, 30, 'm'],
    high: [null, 0.1, 30, 'm'],
    thick: [0.14, 0.01, 1, 'm'],
    planks: [null, 1, 60],
    straps: [3, 0, 8],
    bars: [false],
    clear: [0.03, 0, 1, 'm'], // over the ground
    wood: [WOOD],
    iron: [IRON],
  },
  (into, own) => {
    const { fits, thick, straps, bars, clear, detail } = own,
      wide = own.wide ?? fits?.wide ?? 1.6,
      high = (own.high ?? fits?.deep ?? 2.8) - clear,
      tone = woodOf(own.wood, own.seed),
      random = mulberry32(own.seed + 1),
      metal = C(own.iron);
    within(into, own, ['wood', 'trim'], (timber, trim) => {
      if (bars) {
        const thin = thick * 0.35,
          count = own.planks ?? Math.max(2, Math.round(wide / 0.14));
        for (const y of [clear + thick / 2, clear + high * 0.5, clear + high - thick / 2]) beam(trim, [[0, y, 0], [0, y, wide]], [thick * 0.6, thick * 0.5], metal); // prettier-ignore
        for (let k = 0; k <= count; k++) {
          const z = (k * wide) / count,
            size = k === 0 || k === count ? thick * 0.6 : thin;
          beam(trim, [[0, clear, z], [0, clear + high, z]], [size, size], metal, { ends: false }); // prettier-ignore
        }
        return;
      }
      const count = own.planks ?? Math.max(1, Math.ceil(wide / 0.28)),
        plank = wide / count;
      for (let k = 0; k < count; k++) timber.box(0, clear, (k + 0.5) * plank, thick, high - random() * 0.045, plank - 0.012, tone());
      for (let i = 0; i < straps; i++) {
        const y = clear + high * (straps === 1 ? 0.5 : 0.14 + (i * 0.7) / (straps - 1)),
          tall = Math.min(0.13, high * 0.06);
        trim.box(0, y, wide / 2 - 0.03, thick + 0.05, tall, wide - 0.12, metal);
        if (!detail)
          for (let z = 0.16; z < wide - 0.12; z += 0.26) trim.box(0, y + tall * 0.3, z, thick + 0.085, tall * 0.35, 0.044, dim(metal, 0.6));
      }
    });
    return {
      edge: jointOn(own, [0, clear + high / 2, wide], thick, high),
      ring: jointOn(own, [thick / 2, clear + high * 0.45, wide * 0.88], 0, 0, LEFT),
    };
  },
);

/** A portcullis: a grille of iron or of iron-shod timber, its foot pointed. Joints: `eyes`, the two places at its head that it is lifted by. */
export const grille = definePart(
  'grille',
  {
    wide: [null, 0.3, 30, 'm'],
    high: [null, 0.3, 30, 'm'],
    gap: [0.52, 0.08, 2, 'm'], // from bar to bar
    thick: [0.11, 0.01, 0.6, 'm'],
    timber: [false],
    wood: [WOOD],
    iron: [0x2c2c2e],
  },
  (into, own) => {
    const { fits, gap, thick } = own,
      wide = own.wide ?? fits?.wide ?? 3.2,
      high = own.high ?? (fits?.deep ?? 2.9) / 0.94,
      across = Math.max(1, Math.round(wide / gap)),
      up = Math.max(1, Math.round(high / gap)),
      tone = woodOf(own.wood, own.seed),
      metal = C(own.iron),
      color = () => (own.timber ? tone() : metal);
    within(into, own, [own.timber ? 'wood' : 'trim', 'trim'], (bars, trim) => {
      for (let i = 0; i <= across; i++) {
        const x = (i / across - 0.5) * (wide - thick);
        beam(bars, uprightAt(x, [thick * 2, high], 0), [thick, thick], color());
        beam(trim, uprightAt(x, [thick * 2, 0], 0), [thick, thick], metal, { taper: 0.1 });
      }
      for (let k = 0; k <= up; k++)
        beam(bars, acrossAt(wide / 2, thick * 3 + (k / up) * (high - thick * 3.6), thick * 0.3), [thick, thick * 0.9], color());
    });
    return { eyes: [-0.35, 0.35].map(share => jointOn(own, [share * wide, high, 0])) };
  },
);

/**
 * The deck of a bridge, along +z from its hinge or, with `back`, to both sides of a pivot, its upper side at the joint's height. Joints: `corners`, the two at its far
 * end, for the chains it is drawn up by; `end`, that end; `tail`, the end behind.
 */
export const deck = definePart(
  'deck',
  {
    long: [5, 0.5, 120, 'm'],
    wide: [null, 0.4, 40, 'm'],
    back: [0, 0, 120, 'm'],
    thick: [0.28, 0.05, 3, 'm'],
    rails: [0, 0, 3, 'm'], // how high its rails are; 0 for none
    wood: [WOOD],
    iron: [IRON],
  },
  (into, own) => {
    const { long, back, thick, rails, detail } = own,
      wide = own.wide ?? own.fits?.wide ?? 3.2,
      tone = woodOf(own.wood, own.seed),
      metal = C(own.iron),
      full = long + back,
      mid = (long - back) / 2;
    within(into, own, ['wood', 'trim'], (timber, trim) => {
      for (const x of wide > 2 ? [-0.42, 0, 0.42] : [-0.38, 0.38]) beam(timber, [[x * wide, -thick * 0.62, -back], [x * wide, -thick * 0.62, long]], [thick * 0.8, thick * 0.75], dim(tone(), 0.85)); // prettier-ignore
      const count = Math.max(2, Math.round(full / (detail ? 0.6 : 0.3))),
        step = full / count;
      for (let k = 0; k < count; k++)
        beam(timber, acrossAt(wide / 2, -thick * 0.12, mid - full / 2 + (k + 0.5) * step), [step - 0.012, thick * 0.24], tone());
      for (const x of [-1, 1]) {
        beam(trim, [[(x * wide) / 2, -thick * 0.2, -back], [(x * wide) / 2, -thick * 0.2, long]], [0.05, thick * 0.5], metal); // prettier-ignore
        if (!rails) continue;
        const posts = Math.max(1, Math.round(full / 2));
        for (let k = 0; k <= posts; k++)
          beam(timber, uprightAt(x * (wide / 2 - 0.08), [0, rails], long - 0.1 - (k * (full - 0.2)) / posts), [0.1, 0.1], tone());
        for (const y of [rails, rails * 0.55]) beam(timber, [[x * (wide / 2 - 0.08), y, -back], [x * (wide / 2 - 0.08), y, long]], [0.08, 0.09], tone()); // prettier-ignore
      }
    });
    return {
      corners: [-1, 1].map(side => jointOn(own, [side * (wide / 2 - 0.06), 0, long - 0.25])),
      end: jointOn(own, [0, 0, long], wide),
      tail: jointOn(own, [0, 0, -back], wide, 0, BACK),
    };
  },
);

/** A round pier of stone that a bridge turns on, its head at the height of the ground beside it. Joint: `pivot`, on its head, looking along the bridge. */
export const pier = definePart(
  'pier',
  { wide: [2.6, 0.3, 30, 'm'], deep: [4, 0.2, 60, 'm'], stone: [STONE], iron: [IRON] },
  (into, own) => {
    const { wide, deep, detail } = own,
      random = mulberry32(own.seed),
      radius = wide / 2,
      courses = Math.max(1, Math.round(deep / 0.6)),
      sides = detail ? 10 : 18,
      at = { ...own, at: jointOn(own, [0, -0.36, 0], 0, 0, UP).at };
    within(into, at, ['stone', 'trim'], (stone, trim) => {
      for (let k = 0; k < courses; k++) {
        const color = C(own.stone, 0.1, random),
          [low, top] = [-deep + (k * deep) / courses, -deep + ((k + 1) * deep) / courses];
        turned(stone, [[low, radius * 1.04, color], [top, radius, color], [top, 0, color]], sides); // prettier-ignore
      }
      const metal = C(own.iron);
      turned(trim, [[0, radius * 0.8, metal], [0.1, radius * 0.8, metal], [0.1, 0, metal]], sides); // prettier-ignore
    });
    return { pivot: jointOn(own, [0, 0, 0], wide) };
  },
);

/**
 * A barrier's boom, that goes out along +z from the post it tips on, with a weight behind. `stripes` is the second of its two colours by turns, null for one. Joints: `tip`;
 * `tail`.
 */
export const boom = definePart(
  'boom',
  {
    long: [4.5, 0.5, 30, 'm'],
    back: [0.9, 0, 10, 'm'],
    thick: [0.12, 0.02, 1, 'm'],
    weight: [0.36, 0, 3, 'm'],
    stripes: [null],
    wood: [WOOD],
    iron: [IRON],
  },
  (into, own) => {
    const { long, back, thick, weight, stripes } = own,
      colors = stripes === null ? [C(own.wood)] : [C(own.wood), C(stripes)],
      count = stripes === null ? 1 : Math.max(2, Math.round(long / 0.6));
    within(into, own, ['wood', 'trim'], (timber, trim) => {
      for (let k = 0; k < count; k++) beam(timber, [[0, 0, (k * long) / count], [0, 0, ((k + 1) * long) / count]], [thick, thick], colors[k % colors.length]); // prettier-ignore
      if (back) beam(timber, [[0, 0, -back], [0, 0, 0]], [thick, thick * 1.2], colors[0]); // prettier-ignore
      if (weight && back) trim.box(0, -weight * 0.6, -back, weight * 0.7, weight, weight, C(own.iron));
      stick(trim, [-thick, 0, 0], [thick, 0, 0], thick * 0.8, C(own.iron));
    });
    return { tip: jointOn(own, [0, 0, long]), tail: jointOn(own, [0, 0, -back]) };
  },
);

/** The post of a barrier, and the forked one its boom comes down on. Joint: `pin`, that the boom tips on, looking over the way to +x. */
export const barrierPost = definePart(
  'barrierPost',
  { high: [1.05, 0.3, 6, 'm'], thick: [0.24, 0.04, 2, 'm'], way: [4.2, 0.5, 30, 'm'], wood: [WOOD] },
  (into, own) => {
    const { high, thick, way } = own,
      tone = woodOf(own.wood, own.seed);
    within(into, own, ['wood'], timber => {
      for (const z of [-0.62, 0.62])
        beam(timber, uprightAt(-way / 2, [0, high + thick * 0.6], z * thick), [thick * 0.9, thick * 0.4], tone());
      beam(timber, uprightAt(way / 2, [0, high - thick * 0.28], 0), [thick * 0.8, thick * 0.8], tone());
      for (const z of [-0.36, 0.36])
        beam(timber, uprightAt(way / 2, [high - thick * 0.3, high + thick * 0.6], z * thick), [thick * 0.7, thick * 0.16], tone());
      beam(timber, alongAt(-way / 2, 0.05, thick * 2), [thick, 0.1], dim(tone(), 0.85));
    });
    return { pin: jointOn(own, [-way / 2, high, 0], way, 0, LEFT) };
  },
);
