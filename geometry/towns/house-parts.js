/**
 * The parts of a house: walls round a box or a drum, a gabled, hipped, coned or domed roof, a cornice, a corbelled head, a chimney, a door and
 * a window. The house kit's own houses are made of these, and a kind of your own takes them too. A part stands upright on its joint, its
 * front to +z, and is built into a house's site (`houseKit.site`). Whatever it is not told, it takes from the house's style. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { coneRoof, drumWall } from 'roamwright/geometry/towns/house-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const kit = houses.kitNew();
 * const into = houses.site(kit, { seed: 4 }); // a tower with no house and no recipe round it
 * const { eaves } = drumWall(into, { high: 7, wide: 5, narrows: 0.8, wall: 0xb9ae98 });
 * coneRoof(into, { at: eaves.at, fits: eaves, rise: 3, roof: 0x8c4c38 });
 * ```
 *
 * @level part
 * @need a wall, a roof, a door or a chimney for a house of my own kind
 * @module
 */
import { CylinderGeometry } from 'three';
import { definePart, inFrame } from '../builder/assemble.js';
import { C, TRS } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { facePut, ROUND_TOWER } from './house-kit-frame.js';
import { roundTowerOpenings, towerOpenings } from './drum-openings.js';

/** The colors (sRGB) of a wall and a roof where neither the part, the place nor the style says. */
export const PLAIN_WALL = 0xcabfa6,
  PLAIN_ROOF = 0x7a4a38;
/** Metres a far wall goes on under the floor, so that no slope shows beneath it. */
export const SUNK = 1.8;
const PROUD = 0.03, // metres that what crowns a wall stands higher than its top
  DOME_RISE = 0.9, // a dome's height, a share of its radius
  SUNK_FOOT = 2.4; // metres the foot of a drum goes down under the floor

/**
 * A joint on a part that stands upright: its frame is the part's own, moved and turned, with +y up and +z out.
 *
 * @param {object} own What the part was told.
 * @param {import('three').Matrix4 | null} own.at Where the part itself stands; null at the origin.
 * @param {number} own.bone The bone its corners follow.
 * @param {[number, number, number]} place Metres `x` across, `y` up and `z` out.
 * @param {object} [more] How `wide` and `deep` it is there, and whatever else the next part is to know.
 * @param {number} [turn=0] Radians about the upright.
 * @param {number} [rake=0] Radians that its way out is tipped up.
 * @returns {import('../builder/assemble.js').Joint}
 */
export function uprightJoint({ at, bone }, [x, y, z], more = {}, turn = 0, rake = 0) {
  const frame = TRS(x, y, z, 1, 1, 1, turn, -rake).clone();
  return { ...more, at: at ? at.clone().multiply(frame) : frame, bone };
}

/**
 * The color of a part of a house.
 * @param {object} into The site.
 * @param {number | object | null} told The part's own word; null leaves it to the house.
 * @param {number[] | null | undefined} house The house's, linear.
 * @param {number} plain sRGB, where the house has none.
 * @returns {number[]} Linear.
 */
export const colorOf = (into, told, house, plain) => (told === null ? (house ?? paint(into, plain)) : paint(into, told));
const orNone = value => value ?? undefined; // what the kit's older tools read as not said

// The builder a style's walls go into, and their color there: dressed stone is greyer than the render the color is given for.
function wallStuff(into, house, told, stuff) {
  const of = stuff ?? { stone: 'stone', wood: 'wood' }[house.st.material] ?? 'wall',
    color = colorOf(into, told, house.col, PLAIN_WALL);
  return { builder: into[of], color: told === null && of === 'stone' && !stuff ? color.map(c => c * 0.78 + 0.04) : color };
}

/** Walls round a box, a storey on another, with their windows, a door, beams and a balcony by the house's style. */
export const boxWall = definePart(
  'boxWall',
  {
    wide: [7, 0.5, 400, 'm'],
    deep: [6, 0.5, 400, 'm'],
    high: [5.6, 0.5, 400, 'm'],
    storeys: [null, 0, 100, 'storeys'], // null: by the style's height of one
    found: [0, -50, 200, 'm'], // how far its foundation goes down below its floor
    wall: [null], // its color; null, the place's
    timber: [null], // framed upper storeys: true, false, or null for a share by the style; so are shops
    shop: [null],
    plain: [false], // neither beams, a jetty nor a balcony
    center: [false], // the door in the middle
    doorBay: [null, 0, 100, 'bays'], // which window's place the door has
    arch: [false], // a way for carts through the house
    bay: [false], // a cart door, and a loft door over it with a hoist
    boarded: [false],
    hollow: [false], // no floor between its storeys, where something is seen inside
    balcony: [true],
    bare: [0, 0, 1, 'share'], // of its windows left out on every face
    bareSides: [0.4, 0, 1, 'share'], // and beside that on its two sides
    party: [null], // how high neighbours cover its back, its right and its left
    coarse: [false], // plain windows at its back and sides
  },
  (into, own) => {
    const told = into.houseOf(own.seed),
      house = own.wall === null && told.col ? told : { ...told, col: colorOf(into, own.wall, null, PLAIN_WALL) },
      { wide, deep, high } = own,
      options = {
        n: own.storeys,
        found: own.found,
        timber: orNone(own.timber),
        shop: orNone(own.shop),
        plain: own.plain,
        center: own.center,
        doorCol: orNone(own.doorBay),
        arch: own.arch,
        bay: own.bay,
        boarded: own.boarded,
        hollow: own.hollow,
        noBal: !own.balcony,
        skip: own.bare,
        sideSkip: own.bareSides,
        party: own.party,
        lite: own.coarse,
      };
    let top = { hw: wide / 2, hd: deep / 2 };
    inFrame(into, own, () => {
      if (own.detail === 2 && into.far) {
        const under = SUNK + own.found,
          dress = into.far.body(house, { w: wide, h: high, o: options, floor: under });
        into.far.add('box', { y: -under, wide, high: high + under, deep, color: house.col, dress });
      } else top = into.tools.kitBody(into.kit, house, wide, deep, high, options);
    });
    const { material } = house.st,
      ends = house.rubble && !top.timber ? 'rubble' : material === 'wood' ? 'wood' : 'wall', // what its gables are built of
      face = (x, z, across, turn) => uprightJoint(own, [x, 0, z], { wide: across, deep: high }, turn);
    return {
      eaves: uprightJoint(own, [0, high, 0], { wide: top.hw * 2, deep: top.hd * 2, framed: !!top.timber, ends, wall: house.col }),
      front: face(0, deep / 2, wide, 0),
      back: face(0, -deep / 2, wide, Math.PI),
      right: face(wide / 2, 0, deep, Math.PI / 2),
      left: face(-wide / 2, 0, deep, -Math.PI / 2),
    };
  },
);

const tapered = new Map(); // a drum of sixteen sides for each share it narrows to
function drumShape(shapes, narrows) {
  if (narrows === 1) return shapes.cyl16;
  if (!tapered.has(narrows)) tapered.set(narrows, new CylinderGeometry(0.5 * narrows, 0.5, 1, ROUND_TOWER.facets).translate(0, 0.5, 0));
  return tapered.get(narrows);
}

/** Walls round a drum, upright or narrowing as a windmill's or a kiln's do, with a door and windows round it. */
export const drumWall = definePart(
  'drumWall',
  {
    wide: [6, 0.5, 200, 'm'], // at its foot
    high: [8, 0.5, 400, 'm'],
    narrows: [1, 0.3, 1, 'times as wide at its head'],
    storeys: [null, 1, 100, 'storeys'],
    found: [0, -50, 200, 'm'],
    wall: [null], // its color; null, the place's
    stuff: [null], // the kit's builder it goes into: `stone`, `wall`, `wood`; null, by the style
    plinth: [0.15, 0, 3, 'm'], // how far its foot stands out
    foot: [0.7, 0, 20, 'm'], // and how high
    band: [0.2, 0, 3, 'm'], // the height of the band at each storey, 0 for none
    bandOut: [0.08, 0, 3, 'm'],
    cornice: [0, 0, 5, 'm'], // the height of the ring under its eaves
    openings: [towerOpenings], // where its door and its windows are: a function (`drum-openings.js`), or null for none
  },
  (into, own) => {
    const house = into.houseOf(own.seed),
      { wide, high, narrows, plinth, band, cornice } = own,
      radius = wide / 2,
      storeys = own.storeys ?? Math.max(ROUND_TOWER.leastStoreys, Math.round(high / ROUND_TOWER.storey)),
      storeyHigh = high / storeys,
      inward = radius * (1 - narrows), // metres it draws in from its foot to its head
      lean = Math.atan2(inward, high),
      breadth = y => wide - (2 * inward * y) / high,
      { builder, color } = wallStuff(into, house, own.wall, own.stuff);
    function drawOpening({ turn, up = 0, door, wide: across, high: tall, lit = null, arched = false }) {
      const { kitPush, kitPop, kitDoor, kitWindow } = into.tools;
      let apothem = radius * Math.cos(Math.PI / ROUND_TOWER.facets);
      kitPush(0, 0, 0, turn);
      if (lean) {
        apothem *= breadth(up) / wide;
        into.tools.kitTilt(0, up, apothem, -lean); // against a wall that leans back
      }
      const put = lean ? facePut(0, 0, 0) : facePut(0, 0, apothem),
        frame = { frame: house.frame, lit, sill: house.trim, lintel: house.trim, arched };
      if (door) kitDoor(into.kit, house, put, 0, door);
      else kitWindow(into.kit, put, 0, lean ? 0 : up, across, tall, frame);
      if (lean) kitPop();
      kitPop();
    }
    inFrame(into, own, () => {
      if (own.detail === 2 && into.far) {
        const under = SUNK + own.found,
          plan = own.openings === towerOpenings ? roundTowerOpenings(house, storeys) : null, // others get the far walls' own grid
          drums = narrows === 1 ? [storeys] : Array.from({ length: storeys }, (_, i) => i + 1);
        // one that narrows is told as drums within one another, each up to the head of its storey
        for (const n of drums) {
          const y = n * storeyHigh,
            across = narrows === 1 ? wide : breadth(y - storeyHigh / 2),
            dress = plan && into.far.drum(house, { plan, storeys: n, floor: under });
          into.far.add('cyl16', { y: -under, wide: across, high: y + under, color, dress });
        }
        return;
      }
      const { shapes, stone } = into;
      stone.add(
        shapes.cyl16,
        house.plinth,
        TRS(0, -SUNK_FOOT - own.found, 0, wide + plinth * 2, SUNK_FOOT + own.foot + own.found, wide + plinth * 2),
      );
      builder.add(drumShape(shapes, narrows), color, TRS(0, 0, 0, wide, high, wide));
      const ring = (y, tall, out) => {
        const across = breadth(y + tall / 2) + out * 2;
        stone.add(shapes.cyl16, house.trim, TRS(0, y, 0, across, tall, across));
      };
      if (band) for (let i = 1; i < storeys; i++) ring(i * storeyHigh - band / 2, band, own.bandOut);
      if (cornice) ring(high - cornice, cornice + PROUD, 0.25);
      if (own.openings) {
        const drum = { storeys, storeyHigh, radius, lamplight: into.tools.lamplight };
        for (const opening of own.openings(house, drum)) drawOpening(opening);
      }
    });
    return {
      eaves: uprightJoint(own, [0, high, 0], { wide: wide * narrows, deep: wide * narrows, round: true, wall: color }),
      front: uprightJoint(own, [0, 0, radius], { wide: radius, deep: high }, 0, lean),
    };
  },
);

/** A band of dressed stone round the head of a wall. */
export const cornice = definePart(
  'cornice',
  { wide: [null, 0.5, 400, 'm'], deep: [null, 0.5, 400, 'm'], thick: [0.34, 0.05, 5, 'm'], out: [0.25, 0, 5, 'm'], stone: [null] },
  (into, own) => {
    const { fits, thick, out } = own,
      wide = own.wide ?? fits?.wide ?? 7,
      deep = own.deep ?? fits?.deep ?? wide,
      top = thick - 0.1;
    if (own.detail < 2 || !into.far)
      inFrame(into, own, () =>
        into.stone.box(0, -0.1, 0, wide + out * 2, thick, deep + out * 2, colorOf(into, own.stone, into.house.trim, PLAIN_WALL)),
      );
    return { top: uprightJoint(own, [0, top, 0], { ...fits, wide, deep }) };
  },
);

/** The head of a square tower: a heavy band that stands out over a row of corbels. */
export const corbelledHead = definePart(
  'corbelledHead',
  { high: [0.8, 0.1, 10, 'm'], out: [0.22, 0, 3, 'm'], gap: [0.9, 0.2, 10, 'm'], stone: [null] },
  (into, own) => {
    const { fits, high, out } = own,
      { wide = 7, deep = wide } = fits ?? {},
      color = colorOf(into, own.stone, into.house.trim, PLAIN_WALL);
    if (own.detail < 2 || !into.far)
      inFrame(into, own, () => {
        const { stone } = into,
          count = Math.max(3, Math.round(wide / own.gap));
        stone.box(0, -high, 0, wide + out * 2, high + PROUD, deep + out * 2, color);
        for (let k = 0; k <= count; k++)
          for (const side of [-1, 1]) {
            stone.box((k / count - 0.5) * wide, -high - 0.35, side * (deep / 2 + 0.1), 0.24, 0.36, 0.3, color);
            stone.box(side * (wide / 2 + 0.1), -high - 0.35, (k / count - 0.5) * deep, 0.3, 0.36, 0.24, color);
          }
      });
    return { top: uprightJoint(own, [0, 0, 0], { ...fits, wide, deep }) };
  },
);

// What the pyramid and the cone have in common: a board under the eaves, the roof on it, a spike at the top. The words they take:
const POINTED = {
  wide: [null, 0.5, 400, 'm'], // null: the walls'
  rise: [3, 0.1, 200, 'm'],
  over: [0.55, 0, 10, 'm'], // how far its eaves stand out
  board: [0.12, 0, 2, 'm'], // the board under them, 0 for none
  finial: [1, 0, 10, 'times'],
  roof: [null], // its color; null, the place's
  wood: [null],
};
function pointedRoof(into, own, { near, far, wide, deep }) {
  const { house, shapes } = into,
    { over, rise, board } = own,
    across = wide + over * 2,
    along = deep + over * 2,
    color = colorOf(into, own.roof, house.rc, PLAIN_ROOF),
    timber = colorOf(into, own.wood, house.tim, PLAIN_ROOF);
  inFrame(into, own, () => {
    if (own.detail === 2 && into.far) return into.far.add(far, { wide: across, high: rise, deep: along, color });
    if (board && near === 'pyr') into.wood.box(0, 0, 0, across, board, along, timber);
    else if (board) into.wood.add(shapes.cyl16, timber, TRS(0, 0, 0, across, board, along));
    into.roof.add(shapes[near], color, TRS(0, board, 0, across, rise, along));
    if (own.finial) into.tools.kitFinial(into.kit, rise, own.finial);
  });
  const up = 0.3, // how high up its slope an axle comes out
    out = z => z * (1 - up);
  return {
    top: uprightJoint(own, [0, rise + board, 0]),
    axle: uprightJoint(own, [0, rise * up, out(along / 2)], { wide: out(across), deep: rise * (1 - up) }, 0, 0.14),
  };
}

/** A pointed roof on four slopes. Chimneys may stand on its `stacks`. */
export const hipRoof = definePart(
  'hipRoof',
  { ...POINTED, deep: [null, 0.5, 400, 'm'], stacks: [null, 0, 200, 'm from its middle'] },
  (into, own) => {
    const { fits, rise } = own,
      wide = own.wide ?? fits?.wide ?? 7,
      stacks = own.stacks ?? wide * 0.27,
      deep = own.deep ?? fits?.deep ?? wide,
      foot = rise * 0.3 - 0.24; // let into the slopes
    return {
      ...pointedRoof(into, own, { near: 'pyr', far: 'pyr', wide, deep }),
      stacks: [-stacks, stacks].map(x => uprightJoint(own, [x, foot, 0], { deep: rise * 0.42 + 1 })),
    };
  },
);

/** A pointed round roof. An axle may come out of its front, as a windmill's does. */
export const coneRoof = definePart('coneRoof', POINTED, (into, own) => {
  const wide = own.wide ?? own.fits?.wide ?? 6;
  return pointedRoof(into, own, { near: 'cone16', far: 'cone', wide, deep: wide });
});

/** A dome on a ring of stone, or laid in gores or tiles where the style or `look` says how (`BUILT_DOME`, house-kit-dome.js). */
export const domeRoof = definePart(
  'domeRoof',
  {
    wide: [null, 0.5, 200, 'm'],
    deep: [null, 0.5, 200, 'm'], // of a plain one over an oblong room; null, as `wide`. A built one is round
    rise: [null, 0.05, 200, 'm'], // of a plain one; null, by its breadth
    look: [null],
    laidStone: [false], // of stone, whatever the look says
    unfinished: [null], // true, or how far it has come (`share`, `ribs`, `ribColour`, `drumHeight`; house-kit-dome.js)
    stuff: ['stone'], // the kit's builder its ring and its ribs go into
    drum: [false], // it is built as the look says, on that look's own drum with its lights
    finial: [0.9, 0, 10, 'times'], // 0 leaves its crown bare, of a lantern too
    roof: [null],
  },
  (into, own) => {
    const house = into.houseOf(own.seed),
      wide = own.wide ?? own.fits?.wide ?? 6,
      deep = own.deep ?? wide,
      radius = wide / 2,
      rise = own.rise ?? radius * DOME_RISE,
      color = colorOf(into, own.roof, house.rc, PLAIN_ROOF),
      look = own.look ?? house.st.dome;
    inFrame(into, own, () => {
      const stone = into[own.stuff];
      if (own.detail === 2 && into.far) return into.far.add('dome', { wide, high: rise * 2, color });
      if (look || own.unfinished || own.drum) {
        const seat = own.drum ? { y: 0 } : { y: -0.08, drum: false },
          crown = own.finial ? { look: look ?? {} } : { look: { ...look, lantern: Infinity }, finial: () => {} },
          cap = { ...seat, ...crown, r: radius, colour: color, stone: own.laidStone, unfinished: own.unfinished };
        if (own.unfinished?.ribColour) cap.unfinished = { ...own.unfinished, ribColour: paint(into, own.unfinished.ribColour) };
        // the kit's dome knows its builders by their names
        return into.tools.builtDome(Object.create(into.kit, { stone: { value: stone } }), house, null, cap);
      }
      const { cloth, shapes } = into;
      stone.add(shapes.cyl16, house.trim, TRS(0, -0.25, 0, wide + 0.3, 0.45, deep + 0.3));
      (own.laidStone ? stone : cloth).add(shapes.dome16, color, TRS(0, 0.18, 0, wide, rise * 2, deep));
      if (own.finial) into.tools.kitFinial(into.kit, 0.18 + rise, own.finial);
    });
    return { top: uprightJoint(own, [0, 0.18 + rise, 0]) };
  },
);
/** A pitched roof with eaves, barge boards and a ridge, and its gable ends in the walls' color. A steep one has windows of its own. */
export const gableRoof = definePart(
  'gableRoof',
  {
    wide: [null, 0.5, 400, 'm'],
    deep: [null, 0.5, 400, 'm'],
    rise: [2.6, 0.1, 200, 'm'],
    turn: [false], // its ridge along the front, not from front to back
    eave: [0.42, 0, 10, 'm'], // how far it stands out down its slopes, and over its gables
    over: [0.32, 0, 10, 'm'],
    chimney: [false], // true, or where it stands: [across, out], metres from the middle
    lights: [true], // a steep one's windows, in its gables and on its slopes
    aged: [true], // its slopes sag and its courses lie uneven; false lays them straight, in a tenth of the triangles
    roof: [null],
    wall: [null], // the gable ends' color; null, the walls' below
    wood: [null], // the boards along its edges; null, the house's timber
  },
  (into, own) => {
    const told = into.houseOf(own.seed),
      house = {
        ...told,
        dress: own.aged ? told.dress : null,
        tim: own.wood === null ? told.tim : paint(into, own.wood),
      },
      { fits, turn, rise, chimney } = own,
      wide = own.wide ?? fits?.wide ?? 7,
      deep = own.deep ?? fits?.deep ?? wide,
      [long, span] = turn ? [wide, deep] : [deep, wide],
      roof = colorOf(into, own.roof, house.rc, PLAIN_ROOF),
      wall = colorOf(into, own.wall, fits?.wall ?? house.col, PLAIN_WALL),
      along = turn ? 0 : Math.PI / 2; // the ridge's way
    inFrame(into, own, () => {
      if (own.detail === 2 && into.far) {
        const across = turn ? Math.PI / 2 : 0;
        into.far.add('eaves', { wide: span + own.eave * 2, high: rise, deep: long + own.over * 2, color: roof, turn: across });
        into.far.add('gable', { wide: span, high: rise - 0.05, deep: long, color: wall, turn: across });
        return;
      }
      const at = Array.isArray(chimney) ? (turn ? chimney : [-chimney[1], chimney[0]]) : null,
        more = { full: own.lights || !!chimney, chimney: !!chimney, chimAt: at, timber: !!fits?.framed, gmat: into[fits?.ends ?? 'wall'] };
      into.tools.kitGable(into.kit, house, 0, 0, 0, long, span, rise, along, roof, wall, { ...more, eave: own.eave, over: own.over });
    });
    const gable = side =>
      uprightJoint(own, turn ? [(side * long) / 2, 0, 0] : [0, 0, (side * long) / 2], { wide: span, deep: rise }, along);
    return { top: uprightJoint(own, [0, rise, 0], { wide: turn ? long : 0.36, deep: turn ? 0.36 : long }), gables: [gable(1), gable(-1)] };
  },
);

/** A chimney of stone with its soot and its pots. */
export const chimney = definePart('chimney', { high: [null, 0.3, 60, 'm'], stone: [null] }, (into, own) => {
  const told = into.houseOf(own.seed),
    house = own.stone === null ? told : { ...told, chim: paint(into, own.stone) },
    high = own.high ?? own.fits?.deep ?? 1.6;
  inFrame(into, own, () => {
    if (own.detail === 2 && into.far) into.far.add('box', { wide: 0.8, high, color: house.chim });
    else into.tools.kitChimney(into.kit, house, 0, 0, 0, high);
  });
  return { top: uprightJoint(own, [0, high, 0], { wide: 0.94, deep: 0.94 }) };
});

/** A door with its frame and its steps, on the front of a wall. */
export const wallDoor = definePart(
  'wallDoor',
  {
    wide: [null, 0.4, 8, 'm'], // null: as the wall has room for, or 1 by 2.1
    high: [null, 1, 10, 'm'],
    canopy: [false], // true, false, or `some`: over every third door or so
    color: [null], // null, the style's
    varies: [0, 0, 1, 'share'], // how far that color differs from door to door
  },
  (into, own) => {
    const house = into.houseOf(own.seed),
      room = own.fits?.door,
      wide = own.wide ?? room?.wide ?? 1,
      high = own.high ?? room?.high ?? 2.1,
      canopy = own.canopy === 'some' ? undefined : own.canopy,
      color = () => (own.color === null ? C(house.st.door, own.varies, house.R) : paint(into, own.color));
    if (own.detail < 2 || !into.far)
      inFrame(into, own, () => into.tools.kitDoor(into.kit, house, facePut(0, 0, 0), 0, { w: wide, h: high, colour: color(), canopy }));
    return { head: uprightJoint(own, [0, high + 0.34, 0.2], { wide: wide + 0.56 }) };
  },
);

/** A window with its frame, its glass or curtains, and its sill. */
export const wallWindow = definePart(
  'wallWindow',
  {
    wide: [0.9, 0.2, 8, 'm'],
    high: [1.35, 0.3, 10, 'm'],
    up: [1, 0, 200, 'm'], // its sill, over the joint
    arched: [false],
    lit: [null], // true or false; null, by the house's share
    shutters: [false],
    color: [null], // its frame's
  },
  (into, own) => {
    const house = into.houseOf(own.seed),
      lit = own.lit ?? house.R() < house.litP,
      frame = own.color === null ? house.frame : paint(into, own.color);
    if (own.detail < 2 || !into.far)
      inFrame(into, own, () =>
        into.tools.kitWindow(into.kit, facePut(0, 0, 0), 0, own.up, own.wide, own.high, {
          frame,
          lit: lit ? into.tools.lamplight[(house.R() * 3) | 0] : null,
          sill: house.trim,
          shut: own.shutters ? house.shut : null,
          arched: own.arched,
        }),
      );
    return { head: uprightJoint(own, [0, own.up + own.high, 0.1], { wide: own.wide }) };
  },
);
