/**
 * Roofs that are lived on or looked at: a flat one with its parapet, a room, washing and pots, a hall's dome on a drum with lights round it,
 * and a great dome laid in tiles that have gone two colors. Parts of a house as those of house-parts.js. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { drumWall } from 'roamwright/geometry/towns/house-parts.js';
 * import { flatRoof } from 'roamwright/geometry/towns/roof-parts.js';
 * import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
 *
 * const recipe = { walls: { part: drumWall, high: 6, wide: 5 }, roof: { part: flatRoof, on: 'walls.eaves', wide: 3.4, deep: 3.4, empty: true } };
 * defineKind('house', 'waterTower', { title: 'Water tower', recipe });
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * flatRoof(houses.site(houses.kitNew()), { wide: 6, deep: 4, parapet: 1.1 }); // or by itself, on whatever you have built
 * ```
 *
 * @level part
 * @need a flat roof with a parapet, a dome on a drum or a dome of patched tiles, for a house of my own kind
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { defaultFractalNoise } from '../builder/defaults.js';
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart, inFrame } from '../builder/assemble.js';
import { hungCloth, washingCut, washingLine } from '../cloth/hung-cloth.js';
import { C, TRS } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { paint } from '../builder/stuff.js';
import { farBuiltDome } from './house-kit-dome.js';
import { BARE_WALLS } from './window-dress.js';
import { facePut } from './house-kit-frame.js';
import { leafSpray } from './house-kit-doorstep.js';
import { colorOf, PLAIN_ROOF, PLAIN_WALL, uprightJoint } from './house-parts.js';

const PLAIN_WOOD = 0x59412c,
  CLAY = [0.3, 0.13, 0.07]; // linear: a flower pot

// What stands on a flat roof: a room under a lean-to roof, a line of washing and three pots, by the house's chance.
function roofLife(into, house, { halfWide, halfDeep, wall, roof }) {
  const { R: rand } = house,
    { shapes, tools } = into,
    { kitPush, kitPop } = tools,
    x = (rand() < 0.5 ? -1 : 1) * halfWide * 0.42,
    z = (rand() < 0.5 ? -1 : 1) * halfDeep * 0.36,
    wide = halfWide * 0.84,
    deep = halfDeep * 0.8;
  into.wall.box(x, 0, z, wide, 2.1, deep, wall);
  into.roof.add(shapes.box, roof, TRS(x, 2.1, z, wide + 0.5, 0.12, deep + 0.5, 0, 0.1));
  kitPush(x, 0, z, x > 0 ? -Math.PI / 2 : Math.PI / 2);
  facePut(0, 0, wide / 2)(into.wood, shapes.boxF, C(house.st.door, 0.2, rand), 0, 0, 0.03, 0.8, 1.8, 0.06);
  kitPop();
  const lineX = -x,
    count = 3 + ((rand() * 3) | 0);
  for (const side of [-1, 1]) into.wood.add(shapes.cyl6, house.tim, TRS(lineX, 0, side * halfDeep * 0.62, 0.07, 1.95, 0.07));
  const line = washingLine(into.cloth, [lineX, 1.86, -halfDeep * 0.62], [lineX, 1.86, halfDeep * 0.62]);
  for (let q = 0; q < count; q++) {
    const high = 0.5 + rand() * 0.5,
      along = (((q + 0.5 - count / 2) * halfDeep * 1.0) / count) * 1.1,
      across = 0.42 + rand() * 0.2,
      color = C(pickR(rand, tools.cloths), 0.12, rand);
    hungCloth(into.cloth, {
      ...line(along / (halfDeep * 1.24) + 0.5),
      w: across,
      h: high,
      color,
      cut: washingCut(across, high, (across * 41.3 + high * 13.7) % 1),
      seed: (high * 77.7) % 1,
    });
  }
  for (let q = 0; q < 3; q++) {
    const potX = (rand() - 0.5) * halfWide * 1.4,
      potZ = -z + (rand() - 0.5) * 1.5;
    into.cloth.add(shapes.taper, CLAY, TRS(potX, 0.34, potZ, 0.36, 0.34, 0.36, 0, Math.PI));
    leafSpray(into.cloth, (dx, dy, dz) => [potX + dx, 0.3 + dy, potZ + dz], 0.28, {
      roll: i => house.dress.fraction(q, i >> 5, 0, 200 + (i & 31)),
    });
  }
}

/** A flat roof inside a parapet, with a room on it, washing and pots unless it is empty. */
export const flatRoof = definePart(
  'flatRoof',
  {
    wide: [null, 0.5, 400, 'm'], // null: the walls'
    deep: [null, 0.5, 400, 'm'],
    parapet: [0.8, 0, 5, 'm'],
    empty: [null], // nothing on it: true, false, or null for as the style says
    wall: [null], // the parapet's color; null, the walls' below
    room: [null], // the room's; null, the parapet's
    roof: [null], // the room's roof
  },
  (into, own) => {
    const house = into.houseOf(own.seed),
      { fits, parapet } = own,
      wide = own.wide ?? fits?.wide ?? 7,
      deep = own.deep ?? fits?.deep ?? wide,
      halfWide = wide / 2,
      halfDeep = deep / 2,
      wall = colorOf(into, own.wall, fits?.wall ?? house.col, PLAIN_WALL),
      room = colorOf(into, own.room, wall),
      roof = colorOf(into, own.roof, house.rc, PLAIN_ROOF);
    inFrame(into, own, () => {
      if (own.detail === 2 && into.far) return into.far.add('box', { wide, high: parapet + 0.1, deep, color: wall });
      if (parapet)
        for (const side of [1, -1]) {
          into.wall.box(0, 0, side * (halfDeep - 0.15), wide, parapet, 0.3, wall);
          into.wall.box(side * (halfWide - 0.15), 0, 0, 0.3, parapet, deep - 0.6, wall);
          into.stone.box(0, parapet, side * (halfDeep - 0.15), wide + 0.1, 0.1, 0.42, house.trim);
          into.stone.box(side * (halfWide - 0.15), parapet, 0, 0.42, 0.1, deep + 0.1, house.trim);
        }
      if (!(own.empty ?? house.st.bareRoof)) roofLife(into, house, { halfWide, halfDeep, wall: room, roof });
    });
    return { deck: uprightJoint(own, [0, 0, 0], { wide: wide - 0.6, deep: deep - 0.6 }) };
  },
);

/**
 * A flat roof of earth on joists, over walls that are open inside: round it a low rim, and the joists' ends stand out of the wall before and
 * behind. Its joint: `deck`, what one stands on up there.
 */
export const joistRoof = definePart(
  'joistRoof',
  {
    wide: [null, 0.5, 200, 'm'], // null, the walls'
    deep: [null, 0.5, 200, 'm'],
    apart: [0.78, 0.1, 20, 'm'], // from one joist to the next, about
    joist: [0.16, 0.02, 4, 'm'],
    reach: [0.5, 0, 10, 'm'], // how far their ends stand out
    boards: [0.15, 0.01, 4, 'm'],
    earth: [0.2, 0.01, 4, 'm'],
    out: [0.17, 0, 6, 'm'], // how far the boards stand out
    rim: [0.22, 0, 5, 'm'], // how high, 0 for none
    thick: [0.34, 0.02, 6, 'm'], // the rim
    wood: [null],
    wall: [null], // the rim's color; null, the walls'
    soil: [null], // the earth's; null, the rim's
  },
  (into, own) => {
    const house = into.houseOf(own.seed),
      { fits, joist, boards, earth, out, rim, thick } = own,
      wide = own.wide ?? fits?.wide ?? 7,
      deep = own.deep ?? fits?.deep ?? wide,
      wood = colorOf(into, own.wood, house.tim, PLAIN_WOOD),
      wall = colorOf(into, own.wall, fits?.wall ?? house.col, PLAIN_WALL),
      count = Math.max(2, Math.round((wide - 0.6) / own.apart) + 1),
      floor = boards + earth;
    inFrame(into, own, () => {
      for (let i = 0; i < count; i++)
        into.wood.box((i / (count - 1) - 0.5) * (wide - 0.6), -joist, 0, joist, joist, deep + own.reach * 2, wood);
      into.wood.box(0, 0, 0, wide + out * 2, boards, deep + out * 2, wood);
      into.wall.box(0, boards, 0, wide + out, earth, deep + out, colorOf(into, own.soil, wall, PLAIN_WALL));
      if (rim)
        for (const side of [1, -1]) {
          into.wall.box(0, floor, side * ((deep - thick) / 2), wide, rim, thick, wall);
          into.wall.box(side * ((wide - thick) / 2), floor, 0, thick, rim, deep - thick * 2, wall);
        }
    });
    return { deck: uprightJoint(own, [0, floor, 0], { wide: wide - thick * 2, deep: deep - thick * 2 }) };
  },
);

const HALL_DOME = 0.92, // a hall's dome is this share of its shorter side across, and a built one the next of that
  BUILT = 0.94,
  HALL_LEDGE = 0.45, // metres over the walls its drum stands
  PLAIN_DRUM = 1.74; // and a plain one's dome

/**
 * What a hall's dome is seen as from afar, as high and as wide as `drumDome` builds it, so that the near one dissolves in over its own shape:
 * the ledge and the step on its walls, its drum and its dome.
 *
 * @param {object} hall
 * @param {number} hall.wide Metres, its walls; and `deep`.
 * @param {number} hall.deep
 * @param {object | null} hall.look How the dome is built (`BUILT_DOME`, house-kit-dome.js); null for a plain one.
 * @param {{ wall: number[], trim: number[], roof: number[] }} hall.colors Linear.
 * @returns {{ shape: string, y: number, wide: number, high: number, deep: number, color: number[], dress?: number[], afar?: string | null }[]} Unit shapes, `y` over the walls' top.
 */
export function farHallDome({ wide, deep, look, colors: { wall, trim, roof } }) {
  const drum = Math.min(wide, deep) * HALL_DOME,
    round = look
      ? farBuiltDome(look, { r: (drum * BUILT) / 2, y: HALL_LEDGE, color: roof, trim })
      : [
          { shape: 'cyl16', y: 0, wide: drum * 0.98, high: PLAIN_DRUM, color: trim, afar: 'cyl' },
          { shape: 'dome', y: PLAIN_DRUM, wide: drum, high: drum, color: roof },
        ];
  return [
    { shape: 'box', y: -0.05, wide: wide + 0.4, high: 0.3, deep: deep + 0.4, color: trim, afar: null },
    { shape: 'box', y: 0.25, wide: wide - 0.3, high: 0.4, deep: deep - 0.3, color: wall, afar: null },
    ...round.map(block => ({ ...block, deep: block.wide })),
  ].map(block => (block.shape === 'dome' ? block : { ...block, dress: BARE_WALLS }));
}

/** A hall's dome: a stone ledge and a step on its walls, a drum with lights round it, and the dome, built where the style or `look` says how. */
export const drumDome = definePart(
  'drumDome',
  {
    wide: [null, 0.5, 400, 'm'], // null: the walls'
    deep: [null, 0.5, 400, 'm'],
    look: [null], // how it is built (`BUILT_DOME`, house-kit-dome.js); null, by the style
    laidStone: [false],
    unfinished: [null],
    wall: [null], // the step's color; null, the walls' below
    roof: [null],
  },
  (into, own) => {
    const house = into.houseOf(own.seed),
      wide = own.wide ?? own.fits?.wide ?? 8,
      deep = own.deep ?? own.fits?.deep ?? wide,
      drum = Math.min(wide, deep) * HALL_DOME,
      wall = colorOf(into, own.wall, own.fits?.wall ?? house.col, PLAIN_WALL),
      color = colorOf(into, own.roof, house.rc, PLAIN_ROOF),
      look = own.look ?? house.st.dome;
    let crown = 1.7 + drum / 2;
    inFrame(into, own, () => {
      if (own.detail === 2 && into.far) {
        const colors = { wall, trim: house.trim, roof: color };
        for (const { shape, ...block } of farHallDome({ wide, deep, look, colors })) into.far.add(shape, block);
        return;
      }
      const { shapes, stone } = into,
        { kitPush, kitPop, lamplight, dark } = into.tools;
      stone.box(0, -0.05, 0, wide + 0.4, 0.3, deep + 0.4, house.trim);
      into.wall.box(0, 0.25, 0, wide - 0.3, 0.4, deep - 0.3, wall);
      if (look || own.unfinished) {
        const cap = {
          r: (drum * BUILT) / 2,
          y: HALL_LEDGE,
          look: look ?? {},
          colour: color,
          stone: own.laidStone,
          unfinished: own.unfinished,
        };
        crown = into.tools.builtDome(into.kit, house, null, cap);
        return;
      }
      stone.add(shapes.cyl16, house.trim, TRS(0, 0.6, 0, drum * 0.98, 1.0, drum * 0.98));
      for (let q = 0; q < 8; q++) {
        kitPush(0, 0, 0, ((q * 2 + 0.5) * TAU) / 16);
        const light = house.R() < house.litP ? lamplight[0] : dark;
        facePut(0, 0, drum * 0.49 * Math.cos(Math.PI / 16))(into.glass, shapes.quad, light, 0, 0.8, 0.03, drum * 0.1, 0.6, 1);
        kitPop();
      }
      stone.add(shapes.cyl16, house.trim, TRS(0, 1.6, 0, drum * 1.04, 0.14, drum * 1.04));
      into.cloth.add(shapes.dome16, color, TRS(0, 1.74, 0, drum, drum, drum));
      into.tools.kitFinial(into.kit, crown, 1.2);
    });
    return { top: uprightJoint(own, [0, crown, 0]) };
  },
);

/**
 * A dome whose tiles have not aged alike: patches of them have lost their skin and show what is under it, more of them higher up, and birds and
 * lime have whitened its crown. It stands on a wall's or a drum's `top`. Its joint: `top`.
 */
export const patchedDome = definePart(
  'patchedDome',
  {
    wide: [null, 0.5, 200, 'm'],
    rise: [null, 0.05, 200, 'm'], // null, a little less than half its breadth
    across: [96, 8, 400, 'tiles'], // round it
    rows: [26, 3, 200, 'tiles'], // from its foot to its crown
    patches: [0.32, 0, 1], // about how much of it shows what is under the tiles
    bleached: [0.2, 0, 1], // how much of its crown is white
    roof: [0x6f9387],
    under: [0xc99e4e],
    lime: [0xe2d6b5],
    finial: [1.8, 0, 10, 'times'],
  },
  (into, own) => {
    const { across, rows, patches, bleached } = own,
      radius = (own.wide ?? own.fits?.wide ?? 8) / 2,
      rise = own.rise ?? radius * 0.92,
      chance = mulberry32(own.seed),
      [tile, under, lime] = [own.roof, own.under, own.lime].map(color => paint(into, color)),
      quarter = Math.PI / 2,
      noise = defaultFractalNoise();
    inFrame(into, own, () => {
      sampleSurface(
        into.roof,
        across,
        rows,
        (u, v) => {
          const angle = -TAU * u,
            off = radius * Math.cos(v * quarter);
          return [off * Math.sin(angle), rise * Math.sin(v * quarter), off * Math.cos(angle)];
        },
        (u, v) => {
          const white = chance() < 0.025 + bleached * v ** 4,
            worn = noise(18 * u, 4 * v, 4, own.seed) + 0.17 * v + 0.07 * chance() > 1 - patches;
          return dim(white ? lime : worn ? under : tile, 0.8 + 0.32 * chance());
        },
      );
      if (own.finial) into.tools.kitFinial(into.kit, rise, own.finial);
    });
    return { top: uprightJoint(own, [0, rise, 0]) };
  },
);
