/**
 * A courtyard house in parts: its walls (one block, four wings round an open court, or a tower of six faces), the buttresses and the stair
 * against them, the parapet, and what stands on the roof: a sleeping gallery, a room, a wind tower, a dome, and the terrace with its awning,
 * washing and jars. Each stands on any flat roof as well as on its own house. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { courtyardWalls, windTower } from 'roamwright/geometry/towns/courtyard-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 2 });
 * const { eaves } = courtyardWalls(into, { wide: 18, deep: 16, high: 6.4, court: [7, 6] });
 * windTower(into, { at: eaves.at, fits: eaves, x: -7, z: 6 }); // or in a recipe: { part: windTower, on: 'walls.eaves', x: -7 }
 * ```
 *
 * @level part
 * @need a courtyard, a roof terrace, a wind tower
 * @module
 */
import { definePart, inFrame } from '../builder/assemble.js';
import { TRS } from '../builder/primitives.js';
import { blockFaces, PARAPET } from './house-kit-courtyard-parts.js';
import { galleryParts, WIND_TOWER, WIND_TOWER_HEIGHT } from './house-kit-courtyard-roof.js';
import { builtDomeForm } from './house-kit-dome.js';
import { colorOf, PLAIN_ROOF, PLAIN_WALL, SUNK, uprightJoint } from './house-parts.js';
import { ROOF_ROOM } from './window-dress.js';

const PLAIN_DRUM = 0.75, // metres
  ROOM_CLEAR = 0.5, // kept free round a room on the roof, and round the others
  EDGE_CLEAR = 0.3,
  DOME_CLEAR = 0.4;

// The colors all parts of one house share: those its place says, or for a part by itself some of its own.
function lookOf(into, { look, seed, wall }) {
  const house = into.houseOf(seed),
    { houseLook } = into.tools.courtyard,
    said = look ?? houseLook(house, { col: colorOf(into, wall ?? null, house.col, PLAIN_WALL) });
  return { ...said, R: house.R, house };
}

// Builds what stands on a roof from the floor of the house up, as its runs of rain and its seeds are laid; `high` is the roof over that floor.
function onRoof(into, own, build) {
  const high = own.fits?.high ?? 0,
    at = high ? (own.at?.clone().multiply(TRS(0, -high, 0, 1, 1, 1)) ?? null) : own.at;
  inFrame(into, { at, bone: own.bone }, () => build(high));
}

const isFar = (into, own) => own.detail === 2 && into.far;
const LOOK = { look: [null] }, // the colors and chances the parts of one house share (`HOUSES.courtyard` draws them once)
  PLACE = { x: [0, -200, 200, 'm'], z: [0, -200, 200, 'm'], ...LOOK };

/** The walls: a block of brick under render, with a door, screened windows and the ends of its floor beams. */
export const courtyardWalls = definePart(
  'courtyardWalls',
  {
    wide: [10, 2, 400, 'm'],
    deep: [9, 2, 400, 'm'],
    high: [6.4, 2, 400, 'm'],
    storeys: [2, 1, 100, 'storeys'],
    found: [0, -50, 200, 'm'],
    court: [null], // `[wide, deep]` of an open court with four wings round it
    sixFaced: [false], // a tower of six faces, `wide` from one to the opposite
    worn: [0, 0, 1, 'share'], // of its render fallen away; over a half, bare brick
    screens: [0.4, 0, 1, 'share'], // of its upper windows behind a lattice
    party: [null], // how high neighbours cover its back, its right and its left
    doorBay: [0, 0, 1e6, 'bays'],
    shop: [false],
    bay: [false], // a cart door, and a loft door over it with a hoist
    brow: [PARAPET.h, 0, 5, 'm'], // the parapet over it, one with the walls far away
    wall: [null],
    ...LOOK,
  },
  (into, own) => {
    const { wide, deep, high, storeys, court, party, found } = own,
      look = lookOf(into, own),
      { block, courtInside, hexBlock, wingCover } = into.tools.courtyard,
      cover = [0, ...(party ?? [0, 0, 0])],
      bare = own.worn > 0.5,
      options = {
        found,
        bare,
        worn: own.worn,
        screens: own.screens,
        cover,
        doorFace: 0,
        part: 0,
        loadingBay: own.bay,
        doorK: own.doorBay,
        shop: own.shop,
      };
    // each wing: its middle, its size, and which one it is
    const wings = [[0, 0, wide, deep, 0]];
    if (court) {
      const [courtWide, courtDeep] = court,
        front = (deep - courtDeep) / 2,
        side = (wide - courtWide) / 2;
      wings.splice(
        0,
        1,
        [0, deep / 2 - front / 2, wide, front, 0],
        [0, -deep / 2 + front / 2, wide, front, 1],
        [-(wide - side) / 2, 0, side, courtDeep, 3],
        [(wide - side) / 2, 0, side, courtDeep, 2],
      );
    }
    const color = bare ? look.brick : look.render;
    inFrame(into, own, () => {
      if (isFar(into, own)) {
        const under = SUNK + found,
          tall = high + own.brow + under;
        if (own.sixFaced) return into.far.add('cyl16', { y: -under, wide, high: tall, color });
        const windows = { h: high, n: storeys, party, court, doorK: own.doorBay, shop: own.shop, screens: own.screens };
        for (const [x, z, w, d, part] of wings) {
          const dress = into.far.court(look.house, windows, part, under);
          into.far.add('box', { x, y: -under, z, wide: w, high: tall, deep: d, color, dress });
        }
        return;
      }
      if (own.sixFaced) return hexBlock(into.kit, look, wide, high, storeys, options);
      for (const [x, z, w, d, part] of wings)
        block(into.kit, look, x, z, w, d, high, storeys, {
          ...options,
          part,
          ...(court && { cover: wingCover(cover, high, part), doorFace: part === 0 ? 0 : -1 }),
        });
      if (court) courtInside(into.kit, look, ...court, high, storeys);
    });
    const more = { wide, deep, high, wall: color, party };
    return {
      eaves: uprightJoint(own, [0, high, 0], more),
      front: uprightJoint(own, [0, 0, deep / 2], { ...more, deep: high }),
      floor: uprightJoint(own, [0, 0, 0], more),
    };
  },
);

/** What stands against the open sides of the walls, on their floor: a buttress here and there, and a stair up to the roof. */
export const wallSides = definePart(
  'wallSides',
  { buttress: [1, 0, 1, 'share'], stair: [-1], ...LOOK }, // the stair's side: 2 the right, 3 the left, -1 for none
  (into, own) => {
    const { wide = 10, deep = 9, high = 6.4, party } = own.fits ?? {},
      look = lookOf(into, own),
      { buttress, outsideStair } = into.tools.courtyard;
    if (!isFar(into, own))
      inFrame(into, own, () => {
        const faces = blockFaces(0, 0, wide, deep);
        for (const face of [2, 3]) {
          if (party?.[face - 1]) continue;
          if (own.stair === face && outsideStair(into.kit, faces[face], deep, high, look.render)) continue;
          if (look.R() < own.buttress) buttress(into.kit, faces[face], (look.R() - 0.5) * deep * 0.5, high, look.render);
        }
      });
    return {};
  },
);

/** A parapet round a flat roof, with its spouts and the runs of rain under them. */
export const roofParapet = definePart(
  'roofParapet',
  { crenel: [false], sixFaced: [false], wall: [null], ...LOOK }, // crenellated; round a tower of six faces
  (into, own) => {
    const { wide = 10, deep = 9, party, wall } = own.fits ?? {},
      look = lookOf(into, own),
      { hexParapet, parapet } = into.tools.courtyard,
      render = colorOf(into, own.wall, wall ?? look.render, PLAIN_WALL),
      spoutFaces = [0, 1, 2, 3].filter(face => face === 0 || !party?.[face - 1]);
    if (!isFar(into, own))
      onRoof(into, own, high => {
        if (own.sixFaced) return hexParapet(into.kit, wide, high, render, own.crenel);
        const faces = blockFaces(0, 0, wide, deep);
        parapet(into.kit, look.house, wide, deep, high, { render, crenel: own.crenel, spoutFaces, faces, timber: look.timber });
      });
    return { top: uprightJoint(own, [0, PARAPET.h, 0], { wide, deep }) };
  },
);

/** An open gallery on a roof, to sleep in on hot nights: piers under a roof of its own. */
export const sleepingGallery = definePart(
  'sleepingGallery',
  { wide: [4, 1, 60, 'm'], deep: [3, 1, 60, 'm'], high: [2.5, 1, 10, 'm'], cap: [null], ...PLACE },
  (into, own) => {
    const look = lookOf(into, own),
      { x, z, wide: w, deep: d, high: h } = own,
      gallery = { x, z, w, d, h, cap: colorOf(into, own.cap, null, PLAIN_ROOF) };
    onRoof(into, own, roof => {
      if (!isFar(into, own)) return into.tools.courtyard.roofGallery(into.kit, gallery, roof, look.render, look.timber);
      galleryParts(gallery, look.render, (bx, y, bz, wide, high, deep, color) =>
        into.far.add('box', { x: bx, y: roof + y, z: bz, wide, high, deep, color }),
      );
    });
    return {};
  },
);

/** A room on a roof, with a door to the terrace and a parapet of its own. */
export const roofRoom = definePart(
  'roofRoom',
  { wide: [4, 1.5, 60, 'm'], deep: [3.4, 1.5, 60, 'm'], high: [2.5, 2.2, 10, 'm'], ...PLACE },
  (into, own) => {
    const look = lookOf(into, own),
      { x, z, wide, deep, high } = own;
    onRoof(into, own, roof => {
      if (!isFar(into, own)) return into.tools.courtyard.roofRoom(into.kit, look, [x, z, wide, deep, high], roof);
      const dress = into.far.court(look.house, null, ROOF_ROOM.part, 0);
      into.far.add('box', { x, y: roof, z, wide, high: high + ROOF_ROOM.parapet, deep, color: look.render, dress });
    });
    return { top: uprightJoint(own, [x, high, z], { wide, deep }) };
  },
);

/** A wind tower: a shaft over a roof, slotted at its head on all sides to catch the breeze. */
export const windTower = definePart(
  'windTower',
  { high: [WIND_TOWER_HEIGHT, 1.8, 40, 'm'], base: [0, 0, 20, 'm'], ...PLACE }, // base: metres it begins over the roof
  (into, own) => {
    const look = lookOf(into, own),
      { x, z, high, base } = own;
    onRoof(into, own, roof => {
      if (!isFar(into, own)) return into.tools.courtyard.windTower(into.kit, look, x, z, roof + base, high);
      into.far.add('box', { x, y: roof + base, z, wide: WIND_TOWER, high: high + 0.4, color: look.render });
    });
    return {};
  },
);

/** A dome on a drum over a part of a roof: ribbed, or as `shape` says (BUILT_DOME's words, house-kit-dome.js). */
export const roofDome = definePart(
  'roofDome',
  {
    wide: [5, 0.5, 100, 'm'],
    base: [0.1, 0, 20, 'm'],
    drum: [PLAIN_DRUM, 0, 20, 'm'],
    shape: [null],
    laidStone: [false],
    roof: [null],
    ...PLACE,
  },
  (into, own) => {
    const look = lookOf(into, own),
      { x, z, base, drum, shape } = own,
      radius = own.wide / 2,
      color = colorOf(into, own.roof, into.house.col2, PLAIN_ROOF);
    onRoof(into, own, roof => {
      const y = roof + base,
        { builtRoofDome, ribbedDome } = into.tools.courtyard;
      if (isFar(into, own)) {
        const form = shape ? builtDomeForm(shape, radius, drum) : { drum, rise: 1 };
        into.far.add('cyl16', { x, y, z, wide: radius * 2.1, high: form.drum + 0.15, color: look.render });
        into.far.add('dome', { x, y: y + form.drum + 0.12, z, wide: radius * 2, high: radius * 2 * form.rise, color });
      } else if (shape) builtRoofDome(into.kit, look, x, z, y, radius, color, drum, shape, own.laidStone);
      else ribbedDome(into.kit, look, x, z, y, radius, color, drum);
    });
    return {};
  },
);

/** The terrace a roof is lived on: an awning, washing on a line, jars and a mat, and by chance a water jar at the door below. */
export const roofTerrace = definePart(
  'roofTerrace',
  {
    clear: [[]], // what it leaves free, each `[x, z, half its width, half its depth]`
    shade: [null], // `{ x, z, w, d, col }`, an awning at a place of its own
    gallery: [null], // the sleeping gallery it is hung clear of
    jar: [false],
    ...LOOK,
  },
  (into, own) => {
    const { wide = 10, deep = 9 } = own.fits ?? {},
      look = lookOf(into, own),
      { shade } = own,
      { terrace, waterJar } = into.tools.courtyard;
    onRoof(into, own, h => {
      if (isFar(into, own)) {
        if (shade)
          into.far.add('box', { x: shade.x ?? 0, y: h + 2.4, z: shade.z, wide: shade.w, high: 0.16, deep: shade.d, color: shade.col });
        return;
      }
      terrace(into.kit, look, { w: wide, d: deep, h, shade, gallery: own.gallery }, [...own.clear]);
      if (own.jar && look.R() < 0.5) {
        const [front] = blockFaces(0, 0, wide, deep);
        waterJar(into.kit.cloth, front, (look.R() < 0.5 ? -1 : 1) * (wide / 2 - 0.7), 0.5, 0.9, look.clay, look.R);
      }
    });
    return {};
  },
);

/** The parts above as they make one house: a row left out, or another part in its place, makes another. */
export const COURTYARD_RECIPE = Object.freeze({
  walls: { part: courtyardWalls },
  sides: { part: wallSides, on: 'walls.floor' },
  parapet: { part: roofParapet, on: 'walls.eaves' },
  gallery: { part: sleepingGallery, on: 'walls.eaves' },
  room: { part: roofRoom, on: 'walls.eaves' },
  wind: { part: windTower, on: 'walls.eaves' },
  dome: { part: roofDome, on: 'walls.eaves' },
  terrace: { part: roofTerrace, on: 'walls.eaves' },
});

// What the terrace of a spec's house leaves free: the court, and what stands on the roof.
function keptClear({ w: wide, d: deep, court, gallery, up, wind, dome, stair }) {
  const clear = [],
    aside = wide / 2 - 0.6; // the middle of a stair up a side
  if (court) clear.push([0, 0, court[0] / 2 + EDGE_CLEAR, court[1] / 2 + EDGE_CLEAR]);
  if (gallery) clear.push([gallery.x, gallery.z, gallery.w / 2, gallery.d / 2]);
  if (up) clear.push([up[0], up[1], up[2] / 2 + ROOM_CLEAR, up[3] / 2 + ROOM_CLEAR]);
  if (wind) clear.push([wind[0], wind[1], WIND_TOWER, WIND_TOWER]);
  if (dome) clear.push([dome[0], dome[1], dome[2] + DOME_CLEAR, dome[2] + DOME_CLEAR]);
  if (stair >= 2) clear.push([stair === 2 ? aside : -aside, 0, 0.8, deep / 2]);
  return clear;
}

/**
 * What a courtyard house's spec (house-kit-courtyard.js) says to its parts. The colors they share are drawn here, once for the house.
 *
 * @param {object} spec What the house's builder said of it, in metres:
 * @param {number} spec.w Its front's width.
 * @param {number} spec.d How deep it is.
 * @param {number} spec.h How high its walls are.
 * @param {number} spec.n How many storeys.
 * @param {number} [spec.found] How deep its foundation goes.
 * @param {number[]} [spec.court] The court it stands round, [wide, deep].
 * @param {number[]} [spec.party] How high neighbours cover its faces.
 * @param {number} [spec.screens] The share of its upper windows that are screened.
 * @param {boolean} [spec.shop] Whether a shop opens on the street.
 * @param {boolean} [spec.crenel] Whether its parapet has merlons.
 * @param {number} [spec.stair] The face a stair climbs outside, 2 or 3.
 * @param {number} [spec.buttress] How likely each open side is to have a buttress, 0 to 1; none unless said.
 * @param {boolean} [spec.hex] Whether it is a tower of six faces.
 * @param {object} [spec.gallery] The sleeping gallery on its roof: `x`, `z`, `w`, `d`, `h`, `cap`.
 * @param {number[]} [spec.up] The room on its roof: [x, z, wide, deep, high].
 * @param {number[]} [spec.wind] Its wind tower: [x, z, base].
 * @param {number[]} [spec.dome] The dome on its roof: [x, z, radius, base, drum].
 * @param {object} [spec.shade] The awning over its terrace: `x`, `z`, `w`, `d`, `col`.
 * @param {object} house The house as it is built: its colours and its chance.
 * @param {object} tools What the kit builds by itself.
 * @returns {{ ground: object, all: object, parts: object }}
 */
export function courtyardWords(spec, house, tools) {
  const { w: wide, d: deep, h: high, n: storeys, found, court, party, screens, shop, crenel, stair, buttress, hex } = spec,
    { gallery, up, wind, dome, shade } = spec,
    look = tools.courtyard.houseLook(house, spec),
    ground = { wide, deep, high, storeys, found, court, party, screens, shop, worn: spec.bare, doorBay: spec.doorK, bay: spec.loadingBay },
    all = { look, crenel, stair, buttress: buttress ?? 0, roof: spec.rc, sixFaced: !!hex };
  // a tower of six faces has nothing on its roof but what its builder puts there
  const none = { sides: null, gallery: null, room: null, wind: null, dome: null, terrace: null };
  if (hex) return { ground, all, parts: none };
  const parts = { terrace: { clear: keptClear(spec), shade, gallery, jar: !court && !shop } };
  if (spec.watchTower) parts.terrace = null; // the walk of the watch and its stair stay clear
  parts.gallery = gallery ? { x: gallery.x, z: gallery.z, wide: gallery.w, deep: gallery.d, high: gallery.h, cap: gallery.cap } : null;
  parts.room = up ? { x: up[0], z: up[1], wide: up[2], deep: up[3], high: up[4] } : null;
  parts.wind = wind ? { x: wind[0], z: wind[1], base: wind[2], high: spec.windH } : null;
  parts.dome = null;
  if (dome) {
    const [x, z, radius, base, drum] = dome;
    parts.dome = { x, z, wide: radius * 2, base, drum, shape: spec.domeLook, laidStone: !!spec.domeStone };
  }
  return { ground, all, parts };
}
