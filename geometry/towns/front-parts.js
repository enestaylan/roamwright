/**
 * What stands on the front of a great building: rows of windows, a ring of stones over an arch, a door of one or two strapped leaves between
 * its jambs, a fanlight, a balcony, barred shutters (its signs are in sign-parts.js). Each lies on a wall's face (`wallMass`, `boxWall`), its front to
 * +z, and is built into a house's site (`houseKit.site`). Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { balcony, leafDoor, windowRows } from 'roamwright/geometry/towns/front-parts.js';
 * import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 2 });
 * const { front } = wallMass(into, { wide: 14, deep: 10, high: 9 });
 * windowRows(into, { at: front.at, columns: [-4.5, 0, 4.5], sills: [1.2, 5.4], arched: true, but: [[1, 0]] }); // a door is in the middle
 * leafDoor(into, { at: front.at, leaves: 2, wide: 2.2, high: 3 });
 * balcony(into, { at: front.at, up: 5.2, wide: 4 });
 * ```
 *
 * @level part
 * @need rows of windows, a gate of two leaves, a balcony or barred shutters on a wall
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { createHash, mulberry32 } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS, stick } from '../builder/primitives.js';
import { createDoorProps } from '../props/prop-door.js';
import { workedStone } from '../props/worked-stone.js';
import { paint } from '../builder/stuff.js';
import { archLine } from './arch-line.js';
import { facePut } from './house-kit-frame.js';
import { uprightJoint } from './house-parts.js';
import { shaded, stoneOf } from './stonework-parts.js';

/**
 * The color a part of wood is told, or its house's timber.
 * @param {object} into The site.
 * @param {number | object | null} told The part's own word; null leaves it to the house.
 * @returns {number[]} Linear.
 */
export const woodOf = (into, told) => (told === null ? (into.house.tim ?? paint(into, 0x5e4535)) : paint(into, told));

const ON_FACE = facePut(0, 0, 0);

/**
 * Windows in rows and columns on one wall. Those that are lit are so by `lit`, a share of them or `[column, row]` one by one; each has one of the
 * kit's own lamplights. A `null` for the column or the row is every one: `[null, 1]`, the whole second row.
 */
export const windowRows = placedPart(
  'windowRows',
  {
    columns: [null], // where each column stands, metres from the middle; null, `count` of them `apart`
    count: [3, 1, 400],
    apart: [null, 0.2, 100, 'm'], // null, evenly over the wall
    margin: [0, 0, 100, 'm'], // of the wall left out at either end where they stand evenly
    sills: [[1.2]], // how far up each row's sill is
    wide: [1.2, 0.2, 40, 'm'],
    high: [1.6, 0.3, 40, 'm'],
    arched: [false], // true, a round head; 'pointed', a lancet's
    coarse: [false], // a flat frame and no curtains, for a wall that is not seen close by
    but: [null], // `[column, row]` of those left out: a door is there
    bare: [false], // glass with neither curtain nor shutter behind it: nobody has lived here for long
    empty: [false], // no glass: the dark inside a house nobody lives in
    lit: [0],
    light: [null, 0, 40], // which of the kit's lamplights; null, by chance
    frame: [null], // its color; null, that of `wood`
    wood: [null],
    sill: [null], // its color
    lintel: [null], // its color; null for none
    shutters: [null], // their color; null for none
    flowers: [null], // the color of those in a box under it; null for none
  },
  (into, own) => {
    const { sills, wide, high, but, lit } = own,
      across = own.fits?.wide ?? 8,
      apart = own.apart ?? (across - 2 * own.margin) / own.count,
      columns = own.columns ?? Array.from({ length: own.count }, (_, i) => (i - (own.count - 1) / 2) * apart),
      chance = mulberry32(own.seed),
      { kitWindow, lamplight } = into.tools,
      kit = own.empty ? { ...into.kit, glass: into.kit.wood } : into.kit,
      isIn = (list, column, row) => list?.some(([c, r]) => (c ?? column) === column && (r ?? row) === row),
      optional = (word, color) => (color === null ? {} : { [word]: paint(into, color) }),
      look = {
        arched: own.arched,
        lite: own.coarse,
        bare: own.bare,
        frame: woodOf(into, own.frame ?? own.wood),
        sill: stoneOf(into, own.sill),
        ...optional('lintel', own.lintel),
        ...optional('shut', own.shutters),
        ...optional('box', own.flowers),
      };
    inFrame(into, own, () => {
      sills.forEach((up, row) =>
        columns.forEach((x, column) => {
          const burns = Array.isArray(lit) ? isIn(lit, column, row) : chance() < lit,
            which = own.light ?? Math.floor(chance() * lamplight.length);
          if (isIn(but, column, row)) return;
          kitWindow(kit, ON_FACE, x, up, wide, high, { ...look, lit: burns ? lamplight[which % lamplight.length] : null });
        }),
      );
    });
    return { sills: sills.flatMap(up => columns.map(x => uprightJoint(own, [x, up, 0], { wide, deep: high }))) };
  },
);

/** The stones round the head of an arch, whose `wide` and springing `up` are those of what it stands over. */
export const archStones = placedPart(
  'archStones',
  {
    wide: [2, 0.2, 100, 'm'], // clear between them
    count: [11, 3, 99], // an odd number has a keystone
    thick: [0.4, 0.03, 10, 'm'],
    deep: [0.5, 0.02, 40, 'm'],
    pointed: [0, 0, 1],
    rise: [null, 0.02, 50, 'm'], // how high its crown is over its feet, for a flat arch, as one lies over a lintel; half its breadth, if not said
    stone: [null],
    stuff: ['stone'],
  },
  (into, own) => {
    const { wide, count, thick, deep, pointed, rise, stuff } = own;
    if (rise !== null && rise < wide / 2) {
      // a piece of a larger circle, its stones laid along it
      const { round, half } = archLine(wide, rise),
        each = (2 * half) / count,
        chance = mulberry32(own.seed),
        stone = stoneOf(into, own.stone);
      inFrame(into, own, () => {
        for (let k = 0; k < count; k++) {
          const angle = (k + 0.5) * each - half,
            foot = round + 0.002;
          into[stuff].box(Math.sin(angle) * foot, Math.cos(angle) * foot - round + rise, 0, each * round - 0.012, thick, deep, shaded(stone, 0.1, chance), 0, 0, -angle); // prettier-ignore
        }
      });
      return { crown: uprightJoint(own, [0, rise + thick / 2, 0]) };
    }
    inFrame(into, own, () =>
      into.tools.archRing(into[stuff], ON_FACE, stoneOf(into, own.stone), 0, 0, wide / 2, 0, thick, deep, pointed, into.shapes.box, count),
    );
    return { crown: uprightJoint(own, [0, (wide / 2) * (1 + pointed) + thick / 2, 0]) };
  },
);

const strapped = new WeakMap(); // the leaf's builder for each set of unit shapes
const leafOf = shapes => strapped.get(shapes) ?? strapped.set(shapes, createDoorProps({ shapes, hash: createHash() })).get(shapes);

/**
 * A door of planks bound with iron, of one leaf or two, with jambs and a lintel of stone or wood where they are told. It lies on a wall's front,
 * its sill at the joint. Its joints: `head`, over its lintel, and `lamps`, one on either side.
 */
export const leafDoor = placedPart(
  'leafDoor',
  {
    wide: [1.4, 0.3, 40, 'm'], // both leaves together
    high: [2.5, 0.8, 40, 'm'],
    leaves: [1, 1, 2],
    out: [0.06, -1, 4, 'm'], // how far its leaves stand before the wall
    jamb: [0, 0, 10, 'm'], // how wide its jambs are, 0 for none
    jambDeep: [0.6, 0.02, 20, 'm'],
    blocks: [0, 0, 40], // of how many stones each jamb is laid, long and short in turn; 0, it is one post
    lintel: [0, 0, 10, 'm'], // how high, 0 for none
    past: [0.2, 0, 10, 'm'], // how far it lies past the jambs
    step: [0, 0, 10, 'm'], // how far a flat stone lies out before its sill, 0 for none
    lintelDeep: [null, 0.02, 20, 'm'],
    stone: [null],
    wood: [null], // the colour of its planks; null, dark oak
    stuff: ['wall'],
    solid: [false], // whether it stops a walker: a leaf that stands open in a yard does
    behind: [null], // the color of a ground close behind it, where there is no wall; null for none
  },
  (into, own) => {
    const { wide, high, leaves, out, jamb, jambDeep, lintel, past, stuff } = own,
      stone = stoneOf(into, own.stone),
      chance = mulberry32(own.seed),
      wears = mulberry32(own.seed + 1),
      { strappedDoor } = leafOf(into.shapes),
      leaf = wide / leaves,
      middle = wide / 2 + jamb / 2;
    inFrame(into, own, () => {
      if (own.behind !== null) into.stone.add(into.shapes.quad, paint(into, own.behind), TRS(0, 0, out - 0.04, wide, high, 1));
      for (let i = 0; i < leaves; i++)
        strappedDoor(into.wood, chance, i * leaf - wide / 2 + 0.005, out, leaf - 0.01, high, own.wood ?? undefined);
      if (jamb && !own.blocks)
        for (const side of [-1, 1]) into[stuff].add(into.shapes.boxF, stone, TRS(side * middle, 0, out, jamb, high + 0.06, jambDeep));
      const each = (high + 0.04) / own.blocks;
      for (let i = 0; jamb && i < own.blocks; i++)
        for (const side of [-1, 1]) {
          const long = jamb * ((i + (side > 0 ? 1 : 0)) % 2 ? 1.7 : 1) * lerp(0.9, 1.15, chance());
          workedStone(
            into[stuff],
            [side * (wide / 2 + long / 2), i * each, out],
            [long, each - 0.012, jambDeep * lerp(0.9, 1.05, chance())],
            { chance: wears },
            shaded(stone, 0.16, chance),
          );
        }
      if (own.step) workedStone(into[stuff], [0, -0.4, out + own.step / 2], [wide + jamb, 0.44, own.step], { ease: 0.025, uneven: 0.02, chance: wears }, shaded(stone, 0.12, chance)); // prettier-ignore
      if (lintel)
        workedStone(
          into[stuff],
          [0, high + 0.04, out],
          [wide + 2 * (jamb + past), lintel, own.lintelDeep ?? jambDeep],
          { chance: wears },
          stone,
        );
    });
    return {
      head: uprightJoint(own, [0, high + lintel, out], { wide: wide + 2 * jamb }),
      lamps: [-1, 1].map(side => uprightJoint(own, [side * middle, high * 0.72, out + (jamb ? jambDeep / 2 : 0.1)])),
      solids: own.solid ? [uprightJoint(own, [0, 0, out], { wide: wide + 2 * jamb, deep: Math.max(0.2, jamb ? jambDeep : 0) })] : [],
    };
  },
);

/**
 * A slit in a thick wall: the dark of it, under a head of stone and over a sill that both stand out. It lies on a wall's front, its foot at the
 * joint.
 */
export const slitWindow = placedPart(
  'slitWindow',
  {
    wide: [0.36, 0.04, 6, 'm'],
    high: [1.1, 0.1, 20, 'm'],
    out: [0.03, -2, 4, 'm'], // how far the dark of it stands before the joint
    head: [0.22, 0, 4, 'm'], // how high its head is, 0 for none
    sill: [0.16, 0, 4, 'm'],
    past: [0.2, 0, 4, 'm'], // how far they lie past it on either side
    proud: [0.12, 0.01, 4, 'm'], // and how far they stand out
    stone: [null],
    dark: [0x1c1c1f],
    stuff: ['stone'],
  },
  (into, own) => {
    const { wide, high, out, head, sill, past, proud } = own,
      stone = stoneOf(into, own.stone),
      across = wide + 2 * past;
    inFrame(into, own, () => {
      into.cloth.box(0, 0, out - 0.03, wide, high, 0.06, paint(into, own.dark));
      if (head) into[own.stuff].box(0, high, 0, across, head, 2 * proud, dim(stone, 1.06));
      if (sill) into[own.stuff].box(0, -sill, 0, across - past / 2, sill, 2 * proud + 0.04, stone);
    });
    return {};
  },
);

/**
 * A crack down the face of a wall that has given way, from `high` over the joint to its foot: it wanders from bed joint to bed joint and widens
 * on its way down.
 */
export const wallCrack = placedPart(
  'wallCrack',
  {
    high: [8, 0.3, 400, 'm'],
    steps: [8, 1, 200],
    wander: [0.35, 0, 20, 'm'], // how far aside it may go in one step
    head: [0.12, 0.005, 5, 'm'], // how wide it is at its head, and at its foot
    foot: [0.26, 0.005, 5, 'm'],
    color: [0x302828],
    stuff: ['stone'],
  },
  (into, own) => {
    const { high, steps, wander, head, foot } = own,
      chance = mulberry32(own.seed),
      color = paint(into, own.color),
      ups = Array.from({ length: steps - 1 }, (_, i) => high * (1 - (i + 0.5 + chance()) / (steps + 0.5)));
    inFrame(into, own, () => {
      let from = [0, high, 0];
      for (const up of [...ups, 0]) {
        const to = [from[0] + (chance() - 0.5) * 2 * wander, up, 0];
        stick(into[own.stuff], from, to, foot + ((head - foot) * (from[1] + up)) / (2 * high), color, into.shapes.box);
        from = to;
      }
    });
    return {};
  },
);

/** The bars of a fanlight, from the middle of an arch's springing to its ring. */
export const fanBars = placedPart(
  'fanBars',
  { wide: [3.8, 0.3, 60, 'm'], count: [7, 1, 60], thick: [0.065, 0.005, 2, 'm'], iron: [0xba9254], stuff: ['trim'] },
  (into, own) => {
    const { wide, count, thick } = own,
      color = paint(into, own.iron);
    inFrame(into, own, () => {
      for (let i = 1; i <= count; i++) {
        const a = (i * Math.PI) / (count + 1);
        stick(into[own.stuff], [0, 0, 0], [(Math.cos(a) * wide) / 2, (Math.sin(a) * wide) / 2, 0], thick, color, into.shapes.box);
      }
    });
    return {};
  },
);

/** Studs in rows on a door's leaves or a chest: `count` across `wide`, at each of `ups`, each a pointed head `size` across. */
export const faceStuds = placedPart(
  'faceStuds',
  {
    wide: [1.8, 0.02, 100, 'm'], // from the first to the last
    count: [5, 1, 400],
    ups: [[0.35, 1.8]],
    size: [0.11, 0.004, 4, 'm'],
    out: [0.05, 0.002, 2, 'm'], // how far one stands out
    iron: [0x867766],
    stuff: ['trim'],
  },
  (into, own) => {
    const { wide, count, size, out } = own,
      color = paint(into, own.iron);
    inFrame(into, own, () => {
      for (const up of own.ups)
        for (let i = 0; i < count; i++) {
          const x = count > 1 ? (i / (count - 1) - 0.5) * wide : 0;
          into[own.stuff].add(into.shapes.cone6, color, TRS(x, up, 0, size, out, size, 0, Math.PI / 2));
        }
    });
    return {};
  },
);

/** Plates: thin flat bars over a door's leaves or a board, `rows` of them so high up. */
export const faceBars = placedPart(
  'faceBars',
  {
    wide: [1.8, 0.02, 100, 'm'],
    ups: [[0.35, 1.8]],
    tall: [0.08, 0.005, 20, 'm'],
    out: [0.04, 0.005, 10, 'm'],
    iron: [0x534e49],
    stuff: ['trim'],
  },
  (into, own) => {
    const { wide, tall, out } = own,
      color = paint(into, own.iron);
    inFrame(into, own, () => {
      for (const up of own.ups) into[own.stuff].add(into.shapes.boxF, color, TRS(0, up, out / 2, wide, tall, out));
    });
    return {};
  },
);

/** Shutters closed over a window and barred, on its stone sill and under its lintel. */
export const barredShutters = placedPart(
  'barredShutters',
  {
    columns: [[0]],
    sills: [[1.4]],
    wide: [1.5, 0.3, 12, 'm'],
    high: [1.72, 0.3, 12, 'm'],
    but: [null], // as `windowRows` takes it
    bars: [[0.18, 1.37]], // how far up each bar lies
    color: [0x476051],
    wood: [null],
    stone: [null],
  },
  (into, own) => {
    const { columns, sills, wide, high, but } = own,
      wood = woodOf(into, own.wood),
      stone = stoneOf(into, own.stone),
      color = paint(into, own.color),
      { boxF } = into.shapes;
    inFrame(into, own, () => {
      sills.forEach((up, row) =>
        columns.forEach((x, column) => {
          if (but?.some(([c, r]) => c === column && r === row)) return;
          for (const side of [-1, 1]) into.wood.add(boxF, color, TRS(x + (side * wide) / 4, up, 0.07, wide / 2 - 0.01, high, 0.12));
          for (const at of own.bars) into.wood.add(boxF, wood, TRS(x, up + at, 0.14, wide + 0.02, 0.13, 0.07));
          for (const at of [-0.17, high]) into.stone.add(boxF, stone, TRS(x, up + at, 0.12, wide + 0.39, 0.17, 0.32));
        }),
      );
    });
    return {};
  },
);

/** A balcony before an upper door: its floor on brackets, a rail on posts round it. Its joint: `floor`. */
export const balcony = placedPart(
  'balcony',
  {
    wide: [4, 0.5, 200, 'm'],
    deep: [1.7, 0.3, 20, 'm'],
    thick: [0.36, 0.04, 4, 'm'], // its floor's
    rail: [1.05, 0.3, 4, 'm'], // how high
    apart: [0.46, 0.05, 10, 'm'], // from one post to the next
    post: [0.11, 0.01, 2, 'm'],
    brackets: [2, 0, 60],
    reach: [1.15, 0.05, 20, 'm'], // how far down they are let into the wall
    stone: [null], // its floor's color
    wood: [null],
    railColor: [null],
    walked: [false], // whether its floor carries a visitor
  },
  (into, own) => {
    const { wide, deep, thick, rail, apart, post, brackets, reach } = own,
      wood = woodOf(into, own.wood),
      hand = own.railColor === null ? wood : paint(into, own.railColor),
      { boxF, box } = into.shapes,
      inset = 0.12,
      front = deep - inset,
      many = Math.max(2, Math.round((wide - 2 * inset) / apart));
    inFrame(into, own, () => {
      into.wall.add(boxF, stoneOf(into, own.stone), TRS(0, -thick, deep / 2, wide, thick, deep));
      for (let i = 0; i <= many; i++) into.wood.box((i / many - 0.5) * (wide - 2 * inset), 0, front, post, rail, post, wood);
      into.wood.box(0, rail - 0.04, front, wide - 2 * inset + post * 2, 0.15, 0.18, hand);
      for (const side of [-1, 1]) into.wood.add(boxF, hand, TRS(side * (wide / 2 - inset), rail - 0.04, front / 2, 0.14, 0.15, front));
      for (let i = 0; i < brackets; i++) {
        const x = brackets === 1 ? 0 : (i / (brackets - 1) - 0.5) * (wide - 1.04);
        stick(into.wood, [x, -thick - reach, 0], [x, -thick, deep * 0.85], 0.24, wood, box);
      }
    });
    const floor = uprightJoint(own, [0, 0, deep / 2], { wide, deep });
    return { floor, treads: own.walked ? [floor] : [] };
  },
);
