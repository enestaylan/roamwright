/**
 * The parts of a longhouse: a hall of posts and planks on a sill of stone, its boarded gables, a roof laid in tiers of shingle or bark far out
 * over the walls, the louvre its smoke leaves by, and what hangs under its eaves. Parts of a house as those of house-parts.js. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { tieredRoof, timberHall } from 'roamwright/geometry/towns/longhouse-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 6 });
 * const { eaves } = timberHall(into, { wide: 7, deep: 16, high: 3, wall: 0x7a6248 }); // its door is to be at the end, to +z
 * tieredRoof(into, { at: eaves.at, fits: eaves, rise: 3, laid: 'bark' });
 * ```
 *
 * @level part
 * @need a timber hall, a roof of shingles or bark, or shields and bones under its eaves
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { definePart, inFrame } from '../builder/assemble.js';
import { C, stick, TRS } from '../builder/primitives.js';
import { colorOf, PLAIN_ROOF, PLAIN_WALL, SUNK, uprightJoint } from './house-parts.js';
import { buildLonghouseHearth } from './longhouse-hearth.js';

/** The colors (sRGB) a hall's bark, ridge and bones differ a little from, hall by hall. */
export const HALL_COLORS = Object.freeze({ bark: 0x5c4c3d, ridge: 0x3f342b, bone: 0xcbc2ae });
const { bark: BARK, ridge: RIDGE, bone: BONE } = HALL_COLORS;
const BAY = 3.4, // metres from post to post, about
  LIP = 0.15, // metres the roof goes on past its eaves
  IRON = 0x2a2a2d, // sRGB
  SHIELDS = [0x6b4f3a, 0x4f5a4a, 0x6c4238, 0x5c5346, 0x3f4a52];

// The builder a hall's walls go into, by the house's style.
const wallsOf = (into, { st }) => (st.material === 'stone' ? into.stone : into.wood);

// Along both long sides: the plate the roof rests on, a post and a brace at every bay, and a small window in every other.
function longSides(into, house, { wide, deep, high, eave, over, bays, timberFoot, timberHigh }) {
  const { shapes, wood, tools } = into,
    { R: random, tim: timber } = house,
    { lamplight } = tools,
    halfWide = wide / 2,
    bayLong = deep / bays;
  for (const side of [-1, 1]) {
    wood.box(side * (halfWide + 0.05), high - 0.24, 0, 0.28, 0.26, deep + over * 1.4, dim(timber, 0.92));
    for (let i = 0; i <= bays; i++) {
      const z = -deep / 2 + i * bayLong;
      wood.box(side * (halfWide + 0.06), -0.1, z, 0.26, high + 0.15, 0.26, dim(timber, 0.84 + random() * 0.14));
      const foot = [side * (halfWide + 0.04), high - 0.95, z];
      stick(wood, foot, [side * (halfWide + eave * 0.78), high - 0.28, z], 0.09, dim(timber, 0.9), shapes.cyl6);
    }
    for (let i = 0; i < bays; i++) {
      if ((i + (side > 0 ? 0 : 1)) % 2 !== 0) continue;
      const z = -deep / 2 + (i + 0.5) * bayLong,
        put = (builder, shape, color, x, y, out, sx, sy, sz) =>
          builder.add(shape, color, TRS(side * (halfWide + out), y, z - side * x, sz, sy, sx, side > 0 ? Math.PI / 2 : -Math.PI / 2));
      tools.kitWindow(into.kit, put, 0, Math.max(timberFoot + 0.35, high * 0.48), 0.62, Math.min(0.85, timberHigh * 0.46), {
        frame: house.frame,
        lit: random() < house.litP ? lamplight[(random() * lamplight.length) | 0] : null,
        sill: timber,
        lintel: timber,
      });
    }
  }
}

/** The walls of a hall in bays, of planks or of stone by the house's style, on a sill of stone, with small windows along its sides. */
export const timberHall = definePart(
  'timberHall',
  {
    wide: [8.4, 1.5, 60, 'm'],
    deep: [18, 2, 200, 'm'], // the long way: its door is at the end, to +z
    high: [3.1, 1, 30, 'm'],
    found: [0.6, -50, 200, 'm'],
    sill: [0.9, 0, 6, 'm'], // the height of the stone under its timber
    bays: [null, 3, 200, 'bays'], // null: by its length
    eave: [1.25, 0, 10, 'm'], // how far the roof stands out, which its braces carry
    over: [1.1, 0, 10, 'm'], // and past its gables
    wall: [null],
  },
  (into, own) => {
    const house = into.houseOf(own.seed),
      { wide, deep, high, found, sill } = own,
      wall = colorOf(into, own.wall, house.col, PLAIN_WALL),
      bays = own.bays ?? Math.max(3, Math.round(deep / BAY)),
      timberFoot = Math.max(0.2, sill);
    inFrame(into, own, () => {
      if (own.detail === 2 && into.far) {
        const under = SUNK + found;
        return into.far.add('box', { y: -under, wide, high: high + under, deep, color: wall });
      }
      // flush with the front, where a ledge would bury the door up to the top of the stone
      into.stone.box(0, -found - 1.2, -0.125, wide + 0.5, found + 1.2 + Math.max(0.25, sill), deep + 0.25, house.plinth);
      const timberHigh = Math.max(0.8, high - timberFoot);
      wallsOf(into, house).box(0, timberFoot, 0, wide, timberHigh, deep, wall);
      longSides(into, house, { ...own, bays, timberFoot, timberHigh });
    });
    const door = { wide: clamp(wide * 0.22, 1.3, 2.1), high: Math.min(2.3, high - 0.45) };
    return {
      eaves: uprightJoint(own, [0, high, 0], { wide, deep, wall }),
      front: uprightJoint(own, [0, 0, deep / 2], { wide, deep: high, door }),
      floor: uprightJoint(own, [0, 0, 0], { wide, deep, high, bays, timberFoot }),
    };
  },
);

// What a roof over a hall measures: how its eaves hang below the walls' head.
const slopeOf = ({ wide, rise, eave }) => (rise / (wide / 2)) * eave;

/** The two gables of a hall: the walls carried up into the roof, and crossed boards along their edges. */
export const crossedGables = definePart(
  'crossedGables',
  {
    wide: [null, 1.5, 60, 'm'], // null: the walls'
    deep: [null, 2, 200, 'm'],
    rise: [3.4, 0.2, 40, 'm'],
    eave: [1.25, 0, 10, 'm'],
    over: [1.1, 0, 10, 'm'],
    wall: [null],
    ridge: [RIDGE], // the boards' color, as the ridge's
  },
  (into, own) => {
    const house = into.houseOf(own.seed),
      { fits, rise, eave, over } = own,
      wide = own.wide ?? fits?.wide ?? 8.4,
      deep = own.deep ?? fits?.deep ?? wide,
      wall = colorOf(into, own.wall, fits?.wall ?? house.col, PLAIN_WALL),
      boards = colorOf(into, own.ridge),
      halfWide = wide / 2;
    inFrame(into, own, () => {
      if (own.detail === 2 && into.far) return into.far.add('gable', { wide, high: rise - 0.05, deep, color: wall });
      wallsOf(into, house).add(into.shapes.gable, dim(wall, 0.92), TRS(0, 0, 0, wide, rise, deep));
      for (const end of [-1, 1])
        for (const side of [-1, 1]) {
          const z = end * (deep / 2 + over * 0.88),
            foot = [side * (halfWide + eave + 0.08), -slopeOf({ wide, rise, eave }), z];
          stick(into.wood, foot, [-side * 0.45, rise + 0.58, z], 0.11, boards, into.shapes.cyl6);
        }
    });
    return { top: uprightJoint(own, [0, rise, 0], { wide, deep }) };
  },
);

// How a roof is laid: in how many tiers, how thick, and where poles weigh them down, shares of the way up.
const LAID = {
  shingle: { tiers: 6, thick: 0.11, poles: [] },
  bark: { tiers: 4, thick: 0.16, poles: [0.25, 0.62] },
};

/** A pitched roof laid in tiers, of shingles or of slabs of bark under poles, far out over the walls, its ridgepole out past both gables. */
export const tieredRoof = definePart(
  'tieredRoof',
  {
    wide: [null, 1.5, 60, 'm'], // null: the walls'
    deep: [null, 2, 200, 'm'],
    rise: [3.4, 0.2, 40, 'm'],
    eave: [1.25, 0, 10, 'm'],
    over: [1.1, 0, 10, 'm'],
    laid: ['shingle'], // or `bark`
    roof: [null],
    ridge: [RIDGE],
    wood: [null], // the poles'
  },
  (into, own) => {
    const house = into.houseOf(own.seed),
      { fits, rise, eave, over } = own,
      wide = own.wide ?? fits?.wide ?? 8.4,
      deep = own.deep ?? fits?.deep ?? wide,
      laid = LAID[own.laid];
    if (!laid) throw new Error(`tieredRoof: laid is "${own.laid}", and may be ${Object.keys(LAID).join(' or ')}`);
    const roof = colorOf(into, own.roof, own.laid === 'bark' ? null : house.rc, own.laid === 'bark' ? BARK : PLAIN_ROOF),
      timber = colorOf(into, own.wood, house.tim, PLAIN_ROOF),
      long = deep + over * 2,
      run = wide / 2 + eave + LIP,
      foot = -(rise / (wide / 2)) * (eave + LIP);
    inFrame(into, own, () => {
      if (own.detail === 2 && into.far)
        return into.far.add('eaves', { y: foot, wide: run * 2, high: rise - foot, deep: long, color: roof });
      const { shapes, wood } = into,
        across = Math.hypot(run, rise - foot) / laid.tiers,
        pitch = Math.atan2(rise - foot, run);
      for (const side of [-1, 1]) {
        for (let tier = 0; tier < laid.tiers; tier++) {
          const up = (tier + 0.5) / laid.tiers,
            shade = dim(roof, 0.88 + 0.14 * ((tier % 2) * 0.5 + house.R() * 0.5)),
            place = TRS(side * lerp(run, 0, up), lerp(foot, rise, up), 0, across + 0.16, laid.thick, long, 0, 0, -side * pitch);
          into.roof.add(shapes.box, shade, place);
        }
        for (const up of laid.poles) {
          const x = side * lerp(run, 0, up),
            y = lerp(foot, rise, up) + 0.14;
          stick(wood, [x, y, -long * 0.49], [x, y, long * 0.49], 0.08, dim(timber, 0.86), shapes.cyl6);
        }
      }
      const reach = long * 0.5 + 0.45;
      stick(wood, [0, rise + 0.16, -reach], [0, rise + 0.16, reach], 0.15, colorOf(into, own.ridge), shapes.cyl6);
    });
    return { ridge: uprightJoint(own, [0, rise, 0], { wide, deep, roof }) };
  },
);

/** A little roof over a gap in the ridge, by which the smoke of a hall leaves. */
export const smokeLouvre = definePart(
  'smokeLouvre',
  { long: [null, 0.4, 20, 'm'], roof: [null], wood: [null] }, // its length along the ridge; null, by the hall's
  (into, own) => {
    const { house } = into,
      long = own.long ?? Math.min(3.4, (own.fits?.deep ?? 12) * 0.22),
      roof = colorOf(into, own.roof, own.fits?.roof ?? house.rc, PLAIN_ROOF),
      timber = colorOf(into, own.wood, house.tim, PLAIN_ROOF);
    if (own.detail < 2 || !into.far)
      inFrame(into, own, () => {
        into.wood.box(0, -0.12, 0, 1.3, 0.68, long, dim(timber, 0.8));
        into.roof.box(0, 0.52, 0, 1.75, 0.14, long + 0.45, dim(roof, 0.92));
      });
    return { top: uprightJoint(own, [0, 0.66, 0], { wide: 1.75, deep: long + 0.45 }) };
  },
);

// A bleached rib hung under the eaves on the side `side`.
function hungRib(into, random, { x, y, z, side, size, color }) {
  const pieces = 5,
    span = 0.72 * size;
  let from = [x, y, z - span * 0.45];
  for (let i = 1; i <= pieces; i++) {
    const t = i / pieces,
      arc = Math.sin(t * Math.PI),
      drop = arc * 0.62 * size * (0.85 + random() * 0.2),
      to = [x + side * (0.08 + arc * 0.22 * size), y - drop, z + lerp(-span * 0.45, span * 0.45, t)];
    stick(into.stone, from, to, (0.042 - 0.014 * Math.abs(t - 0.5)) * size, color, into.shapes.cyl6);
    from = to;
  }
}

// A worn round shield with its iron boss, flat against a wall.
function hungShield({ wood, stone, shapes }, { x, y, z, side, radius, color, rim }) {
  const turn = (side * Math.PI) / 2;
  wood.add(shapes.cyl16, color, TRS(x + side * 0.04, y, z, radius * 2, 0.06, radius * 2, turn, Math.PI / 2));
  wood.add(shapes.cyl16, rim, TRS(x + side * 0.03, y, z, radius * 2.08, 0.04, radius * 2.08, turn, Math.PI / 2));
  stone.add(shapes.sph, C(IRON), TRS(x + side * 0.09, y, z, radius * 0.42, radius * 0.42, radius * 0.24));
}

// An arch of trophies and bones over the door.
function trophyArch(into, house, { wide, deep, high, bone }) {
  const { shapes, wood, stone } = into,
    radius = clamp(wide * 0.16, 0.95, 1.45),
    foot = Math.min(2.35, high - 0.4);
  let from;
  for (let k = 0; k < 7; k++) {
    const angle = (k / 6) * Math.PI,
      x = Math.cos(angle) * radius,
      y = foot + Math.sin(angle) * radius * 0.55,
      to = [x, y, deep / 2 + 0.1];
    if (from) stick(wood, from, to, 0.28, house.tim);
    from = to;
    stone.add(shapes.cyl6, dim(bone, 0.85 + house.R() * 0.2), TRS(x, y, deep / 2 + 0.22, 0.09, 0.52, 0.09, 0, 0, angle - Math.PI / 2));
  }
}

/** What hangs along a hall, a place for it at every bay on both sides: ribs under the eaves, shields on the walls, trophies over the door. */
export const eavesHangings = definePart(
  'eavesHangings',
  {
    // `bones`, `shields` or `both`; or `{ bones, shields, arch, custom }`, `custom(kit, { x, y, z, side, bay, eaves, wallHeight })` a world's own
    hung: ['bones'],
    rise: [3.4, 0.2, 40, 'm'], // the roof's, and how far it stands out
    eave: [1.25, 0, 10, 'm'],
    bone: [BONE],
  },
  (into, own) => {
    const house = into.houseOf(own.seed),
      { fits, hung, eave } = own,
      { wide = 8.4, deep = 18, high = 3.1, bays = 5, timberFoot = 0.9 } = fits ?? {},
      { R: random } = house,
      bone = colorOf(into, own.bone),
      all = hung === 'both',
      bones = all || hung === 'bones' || !!hung.bones,
      shields = all || hung === 'shields' || !!hung.shields,
      y = high - slopeOf({ wide, rise: own.rise, eave }) * 0.65;
    if (own.detail === 2 && into.far) return {};
    inFrame(into, own, () => {
      for (const side of [-1, 1])
        for (let bay = 0; bay < bays; bay++) {
          const z = -deep / 2 + ((bay + 0.5) * deep) / bays;
          if (bones) hungRib(into, random, { x: side * (wide / 2 + eave * 0.46), y, z, side, size: 0.9 + random() * 0.35, color: bone });
          if (shields && (bay + (side > 0 ? 0 : 1)) % 2 !== 0) {
            const color = C(SHIELDS[(random() * SHIELDS.length) | 0], 0.12, random),
              along = z + (random() - 0.5) * 0.4,
              up = Math.max(timberFoot + 0.65, high * 0.55),
              radius = 0.42 + random() * 0.08;
            hungShield(into, { x: (side * wide) / 2, y: up, z: along, side, radius, color, rim: dim(house.tim, 0.78) });
          }
          hung.custom?.(into.kit, { x: side * (wide / 2 + eave * 0.5), y, z, side, bay, eaves: eave, wallHeight: high });
        }
      if (all || hung.arch) trophyArch(into, house, { wide, deep, high, bone });
    });
    return {};
  },
);

/** A long hearth in the middle of the floor. */
export const longHearth = definePart('longHearth', { wide: [2.1, 0.8, 8, 'm'], deep: [3.2, 1, 20, 'm'] }, (into, own) => {
  const { R: random } = into.houseOf(own.seed),
    { stone, wood, cloth: ember, shapes: U } = into;
  if (own.detail < 2 || !into.far)
    inFrame(into, own, () => buildLonghouseHearth({ stone, wood, ember }, { y: 0.02, width: own.wide, length: own.deep, U, random }));
  return {};
});
