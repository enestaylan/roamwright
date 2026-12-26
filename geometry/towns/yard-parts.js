/**
 * What stands and lies about a building, as parts of its recipe: any prop a kit makes with a function of its own (crates, a bench, a cart), and
 * the ground worn dark where many pass, tilled in furrows or of another kind altogether, and cloths hung up or slung across a lane. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { hangingCloth, kitProp, laidGround, sunCloth, tilledGround, trodGround } from 'roamwright/geometry/towns/yard-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * const crate = (kit, random) => kit.wood.box(0, 0, 0, 0.9, 0.7 + 0.3 * random(), 0.9, [0.3, 0.2, 0.12]);
 * kitProp(into, { make: crate, row: 3, gap: 1.2, solid: [0.9, 0.9] }); // three of them, each by its own chance
 * trodGround(into, { ahead: 2, wide: 7, deep: 3 });
 * laidGround(into, { ahead: 9, wide: 12, deep: 8, color: 0x8a7a3a, onGround: true }); // dry grass
 * tilledGround(into, { aside: 9, wide: 6, deep: 12 }); // the kitchen garden beside it
 * hangingCloth(into, { up: 2.4, wide: 0.9, long: 1.6, row: 3, gap: 0.3 }); // from a line, a lintel, a ceiling
 * sunCloth(into, { ahead: 6, up: 3.5, wide: 3.2, deep: 1.3, row: 4, gap: 2.2, rowAlong: 'ahead', cloths: [0xc8b890, 0x2c3a5a] });
 * ```
 *
 * @level part
 * @need crates, benches and other props before a building; the ground worn before its door; a tilled bed; a patch of grass, mud or bare earth; cloths hung from a line or a ceiling; shade strung over a lane
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { inFrame } from '../builder/assemble.js';
import { hungCloth, slackLine } from '../cloth/hung-cloth.js';
import { groundUnder, placedPart } from '../builder/placed-part.js';
import { nearestWord } from '../../runtime/kinds/nearest-word.js';
import { TRS } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { paint } from '../builder/stuff.js';
import { uprightJoint } from './house-parts.js';
import { shaded } from './stonework-parts.js';
import { kitTilled, kitWear } from './house-kit-marks.js';
import { CLOTH_HOLD, clothTag } from '../cloth/cloth-tags.js';

/**
 * What a part was told to make: a function, or the name of one in the `props` of the kit it is built into, so that a recipe may be plain data and
 * whoever builds it says what a world's crates are: `site({ ...kit, props: { crates } }, spec)`.
 *
 * @param {object} into The site.
 * @param {Function | string} told The part's own word.
 * @returns {Function} The function.
 */
export function madeBy(into, told) {
  if (typeof told === 'function') return told;
  const props = into.props ?? {};
  if (told in props) return props[told];
  const names = Object.keys(props),
    known = names.length ? `Did you mean "${nearestWord(String(told), names)}"?` : 'The kit has no `props`.';
  throw new Error(`Nothing makes "${told}" here. ${known}`);
}

/**
 * A prop made by `make(kit, random, count)`, a function or its name (`madeBy`), which builds it in the kit's frame, its middle on the joint and its
 * front to +z. `solid`, `[wide, deep]` metres, is what stops a walker there; or a list of them, `[wide, deep, aside, ahead]`: the legs of a crane.
 */
export const kitProp = placedPart('kitProp', { make: [null], count: [undefined], solid: [null] }, (into, own) => {
  if (!own.make) throw new Error('A kitProp needs `make`, the function that builds it: (kit, random, count) => void');
  const make = madeBy(into, own.make);
  inFrame(into, own, () => make(into.kit, mulberry32(own.seed), own.count ?? undefined));
  const legs = Array.isArray(own.solid?.[0]) ? own.solid : own.solid ? [own.solid] : [];
  return { solids: legs.map(([wide, deep, aside = 0, ahead = 0]) => uprightJoint(own, [aside, 0, ahead], { wide, deep })) };
});

/** A small bird on the ground, a pigeon or a crow, its head up. About 110 triangles, for a few of them where crumbs fall. */
export const yardBird = placedPart(
  'yardBird',
  {
    long: [0.28, 0.05, 3, 'm'],
    color: [0x85878b],
    neck: [0x455c5d],
    head: [0x525360],
    wing: [0x5c6069],
    bill: [0x514938],
    legs: [0x9f6256],
    vary: [0.28, 0, 1],
  },
  (into, own) => {
    const { cloth, trim, shapes } = into,
      size = own.long / 0.28,
      put = (builder, shape, color, x, y, z, wide, high, deep, leans = 0) =>
        builder.add(shape, color, TRS(x * size, y * size, z * size, wide * size, high * size, deep * size, 0, leans)),
      [neck, head, wing, bill, legs] = [own.neck, own.head, own.wing, own.bill, own.legs].map(color => paint(into, color)),
      body = shaded(paint(into, own.color), own.vary, mulberry32(own.seed));
    inFrame(into, own, () => {
      put(cloth, shapes.sph, body, 0, 0.125, 0, 0.14, 0.16, 0.28, -0.31);
      put(cloth, shapes.taper, neck, 0, 0.14, 0.08, 0.097, 0.11, 0.1, 0.39);
      put(cloth, shapes.sph, head, 0, 0.248, 0.121, 0.086, 0.09, 0.099);
      put(trim, shapes.cone6, bill, 0, 0.245, 0.158, 0.031, 0.046, 0.03, 1.67);
      for (const side of [-1, 1]) {
        put(cloth, shapes.sph, wing, side * 0.05, 0.134, -0.035, 0.064, 0.104, 0.27, -0.36);
        put(trim, shapes.cyl6, legs, side * 0.03, 0, 0.02, 0.013, 0.075, 0.013);
      }
    });
    return {};
  },
);

/** The ground worn by boots and wheels: a soft dark blotch lying on it. */
export const trodGround = placedPart('trodGround', { wide: [6, 0.2, 400, 'm'], deep: [3, 0.2, 400, 'm'] }, (into, own) => {
  inFrame(into, own, () => kitWear(into.kit, own.wide, own.deep));
  return {};
});

/**
 * A piece of ground of another kind than the ground round it: dry grass about a ruin, bare earth where a garden was, mud, the scum on a pond. Its edge is
 * ragged and goes under, and its colour changes from place to place. Its surface follows the ground where it stands `onGround`, and is level where it
 * does not.
 */
export const laidGround = placedPart(
  'laidGround',
  {
    wide: [6, 0.05, 400, 'm'],
    deep: [null, 0.05, 400, 'm'], // null, as `wide`
    ragged: [0.12, 0, 0.6], // how far its edge goes in and out, a share of its breadth
    out: [0.035, -2, 2, 'm'], // how high it lies over the ground
    under: [0.2, 0, 4, 'm'], // how far its edge goes down
    clear: [null], // where it goes under for something else: a list of `[x, z, across]`, metres
    color: [0x5f5a3a],
    other: [null], // the colour it changes to; null, a fifth darker
    patches: [2.4, 0.05, 100, 'm'], // how large a piece of one colour is, about
    sides: [40, 6, 200],
    rings: [6, 2, 60],
    stuff: ['cloth'],
  },
  (into, own) => {
    const { wide, ragged, out, patches, clear } = own,
      deep = own.deep ?? wide,
      color = paint(into, own.color),
      other = own.other === null ? dim(color, 0.8) : paint(into, own.other),
      chance = mulberry32(own.seed),
      [first, second, shift] = [chance() * TAU, chance() * TAU, chance() * 99],
      ground = groundUnder(into, own),
      place = (u, v) => {
        const angle = -u * TAU,
          edge = 1 + ragged * (0.6 * Math.sin(angle * 3 + first) + 0.4 * Math.sin(angle * 7 + second)) - ragged,
          reach = Math.max(0.004, 1 - v) * edge;
        return [(Math.sin(angle) * reach * wide) / 2, (Math.cos(angle) * reach * deep) / 2];
      },
      isUnder = (x, z) => clear?.some(([cx, cz, across]) => Math.hypot(x - cx, z - cz) < across / 2);
    inFrame(into, own, () =>
      sampleSurface(
        into[own.stuff],
        own.sides,
        own.rings,
        (u, v) => {
          const [x, z] = place(u, v);
          return [x, ground(x, z) + (v === 0 || isUnder(x, z) ? -own.under : out), z];
        },
        (u, v) => {
          const [x, z] = place(u, v),
            share = 0.5 + 0.5 * Math.sin((x * 4.1) / patches + shift + 1.7 * Math.sin((z * 3.3) / patches + shift));
          return color.map((channel, i) => channel + (other[i] - channel) * share);
        },
        { blend: true },
      ),
    );
    return {};
  },
);

/** Tilled earth lying on a bed or a field: furrows along its breadth, and clods. */
export const tilledGround = placedPart('tilledGround', { wide: [6, 0.2, 400, 'm'], deep: [3, 0.2, 400, 'm'] }, (into, own) => {
  inFrame(into, own, () => kitTilled(into.kit, 0, 0, 0, own.wide, own.deep));
  return {};
});

/** A hide laid on a seat, a floor or a bank: wider at its shoulders and its haunches than at its waist, and nowhere quite flat. */
export const laidHide = placedPart(
  'laidHide',
  {
    wide: [1.3, 0.1, 20, 'm'], // across its shoulders
    long: [1.6, 0.1, 20, 'm'],
    folds: [0.03, 0, 1, 'm'], // how high they stand
    hides: [[0x865840, 0x865840, 0xc7a170]], // taken in turn
    vary: [0.23, 0, 1],
    stuff: ['cloth'],
  },
  (into, own) => {
    const { wide, long, folds, hides, nth } = own,
      chance = mulberry32(own.seed),
      color = shaded(paint(into, hides[nth % hides.length]), own.vary, chance),
      phase = chance() * 9;
    inFrame(into, own, () =>
      sampleSurface(
        into[own.stuff],
        4,
        6,
        (s, t) => {
          const broad = 0.82 - 0.18 * Math.cos(3 * Math.PI * (t - 0.5)) + 0.06 * Math.sin(t * 11 + phase);
          return [(s - 0.5) * wide * broad, 0.01 + folds * (0.55 + 0.45 * Math.sin(16 * t + 5 * s + phase)), (t - 0.5) * long];
        },
        color,
      ),
    );
    return {};
  },
);

/** A cloth hung by its top edge, which is at the joint and lies across it: washing, a curtain, a shroud, a banner. It stirs in the wind as `slack` lets it. */
export const hangingCloth = placedPart(
  'hangingCloth',
  {
    wide: [0.9, 0.05, 40, 'm'],
    long: [1.4, 0.05, 40, 'm'],
    cut: ['sheet'], // or a garment's: `CUTS` of hung-cloth.js
    slack: [0.15, 0, 1],
    cloth: [0xb7a88c],
  },
  (into, own) => {
    inFrame(into, own, () =>
      hungCloth(into.cloth, {
        x: 0,
        y: 0,
        z: 0,
        w: own.wide,
        h: own.long,
        cut: own.cut,
        slack: own.slack,
        color: paint(into, own.cloth),
        seed: mulberry32(own.seed)(),
      }),
    );
    return {};
  },
);

/**
 * A strip of cloth strung flat over a lane or a yard to keep the sun off: tied by its four corners at the height of its joint, it hangs through
 * between them, over its breadth and a little along its edges, and lifts in the wind. One of `cloths` by chance, or `cloth`.
 */
export const sunCloth = placedPart(
  'sunCloth',
  {
    wide: [3, 0.3, 40, 'm'], // from one wall to the other, with its cords
    deep: [1.3, 0.2, 40, 'm'],
    sag: [0.35, 0, 6, 'm'],
    cord: [0.24, 0, 4, 'm'], // from the wall to its corner
    give: [0.08, 0, 2, 'm'], // how far its middle lifts in a gust
    cloths: [null],
    cloth: [0xc8b890],
    rope: [0x74644c],
    vary: [0.08, 0, 1],
  },
  (into, own) => {
    const { wide, deep, sag, cord, give, cloths, vary } = own,
      chance = mulberry32(own.seed),
      color = shaded(paint(into, cloths ? cloths[Math.floor(chance() * cloths.length)] : own.cloth), vary, chance),
      rope = paint(into, own.rope),
      half = wide / 2 - cord,
      lift = [chance(), chance()].map(v => (v - 0.5) * sag * 0.3), // no two of its corners are tied alike
      hang = (u, v) => sag * 4 * u * (1 - u) * (0.86 + 0.14 * Math.sin(Math.PI * v)) - lift[0] * (1 - u) * v - lift[1] * u * (1 - v);
    inFrame(into, own, () => {
      sampleSurface(
        into.cloth,
        10,
        4,
        (u, v) => [
          (u * 2 - 1) * half,
          -hang(u, v) + 0.018 * Math.sin(u * 23 + own.seed) * Math.sin(v * Math.PI),
          (v - 0.5) * deep * (1 - 0.1 * Math.sin(Math.PI * u)), // it draws in where it hangs free
        ],
        (u, v) => dim(color, 0.94 + 0.08 * Math.sin(u * 9 + v * 5 + own.seed)),
        { back: true, tag: (u, v) => clothTag(CLOTH_HOLD.stretched, give * Math.sin(Math.PI * u) * (0.6 + 0.4 * Math.sin(Math.PI * v))) },
      );
      for (const side of [0, 1])
        for (const edge of [0, 1])
          slackLine(
            into.cloth,
            [
              [(side * 2 - 1) * half, -hang(side, edge), (edge - 0.5) * deep],
              [((side * 2 - 1) * wide) / 2, 0.05, (edge - 0.5) * deep * 1.05],
            ],
            0.008,
            rope,
          );
    });
    return {};
  },
);

/**
 * A piece of weaving laced into a frame or hung flat, its foot at the joint, its pattern told as rows of letters from the top: `weave: ['..x..', '.x.x.']`,
 * each letter one of its `yarns`, a point the cloth's own color. The pattern is repeated `repeat` times across. It gives a little in the wind.
 */
export const wovenCloth = placedPart(
  'wovenCloth',
  {
    wide: [2.2, 0.05, 40, 'm'],
    high: [1.6, 0.05, 40, 'm'],
    weave: [['.']],
    yarns: [{}], // the color of each letter
    repeat: [1, 1, 40, 'times'],
    give: [0.05, 0, 2, 'm'], // how far its middle gives in a gust
    cloth: [0xb7a88c],
  },
  (into, own) => {
    const { wide, high, weave, repeat, give } = own,
      ground = paint(into, own.cloth),
      yarns = Object.fromEntries(Object.entries(own.yarns).map(([letter, color]) => [letter, paint(into, color)])),
      across = weave[0].length * repeat,
      down = weave.length,
      cell = (share, count) => Math.min(count - 1, Math.floor(share * count));
    for (const letter of weave.join(''))
      if (letter !== '.' && !yarns[letter]) throw new Error(`The weave has a "${letter}" that is none of its yarns`);
    inFrame(into, own, () =>
      sampleSurface(
        into.cloth,
        Math.max(4, across * 2),
        Math.max(3, down * 2),
        (u, v) => [(u - 0.5) * wide, (1 - v) * high, 0.012 * Math.sin(u * 17 + own.seed) * Math.sin(v * Math.PI)],
        (u, v) => yarns[weave[cell(v, down)][cell(u, across) % weave[0].length]] ?? ground,
        { back: true, tag: (u, v) => clothTag(CLOTH_HOLD.stretched, give * Math.sin(Math.PI * u) * Math.sin(Math.PI * v)) },
      ),
    );
    return { top: uprightJoint(own, [0, high, 0], { wide, deep: 0.05 }) };
  },
);
