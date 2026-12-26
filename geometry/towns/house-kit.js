/**
 * The house kit: buildings assembled from real parts (window frames and glass, sills, shutters, doors and steps, jettied storeys,
 * timber framing, eaved roofs, dormers, chimneys; and the flat-roofed courtyard house of a hot land) from plain specs, into one
 * geometry builder per material. A world makes one with its unit shapes, its styles and palette, and the builds and extras of
 * its own it adds. Worker-safe: a worker that builds houses makes the same kit as the page.
 *
 * ```js
 * const houses = createHouseKit({ shapes: createUnitShapes(), styles: { farm: { material: 'wall', storey: 2.8, door: 0x35241a } } });
 * const kit = houses.kitNew(); // a builder for each material: wall, wood, stone, roof, glass ...
 * houses.genHouse(kit, { x: 0, y: 0, z: 0, w: 9, d: 7, h: 5.6, rot: 0, form: 'gable', style: 'farm', col: [0.7, 0.6, 0.5], rc: [0.3, 0.1, 0.1], seed: 3 });
 * ```
 *
 * @level whole
 * @need a house of long ago from a line of data
 * @module
 */

import { mulberry32, pickR } from '../../math/numbers/random.js';
import { kindOf, placeEach } from '../../runtime/kinds/kinds.js';
import { C } from '../builder/primitives.js';
import { quadParts } from '../meshes/quad-parts.js';
import { facePut, kitCounts, createKitFrame } from './house-kit-frame.js';
import { HOUSE_KEYS, KIT_KEYS } from '../builder/house-kit-palette.js';
import { COURTYARD_PALETTE, HOUSE_PALETTE, KIT_LUMP, tagGround } from '../builder/house-kit-palette.js';
import { createHouseKitOpenings } from './house-kit-openings.js';
import { createHouseKitRoofs } from './house-kit-roofs.js';
import { bodyChoices, createHouseKitBody } from './house-kit-body.js';
import { roundTowerOpenings } from './drum-openings.js';
import { createHouseKitForms } from './house-kit-forms.js';
import { HOUSES, buildHouse, checkHouse } from './house-kinds.js';
import { createHouseShapes } from './house-shapes.js';
import { createHouseKitExtras } from './house-kit-extras.js';
import { createCourtyardParts } from './house-kit-courtyard-parts.js';
import { createCourtyardRoof } from './house-kit-courtyard-roof.js';
import { courtCover, createCourtyardHouse } from './house-kit-courtyard.js';
import {
  DRESS_FOOT,
  DRESS_LAYOUT,
  DRESS_SHAPE,
  NO_DOOR_FACE,
  ROOF_ROOM,
  dressKey,
  litAt,
  packDrumDress,
  packFarDress,
  windowDress,
} from './window-dress.js';
import { createKitDome } from './house-kit-dome.js';
import { farHallDome } from './roof-parts.js';
import { createKitTowers } from './house-kit-towers.js';
import { kitScorched } from './town-burned.js';

const plainHash = (x, z, salt) => {
  const s = Math.sin(x * 127.1 + z * 311.7 + salt * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

/** A house kit's default style: what a spec whose `style` the kit does not know is built as. */
export const PLAIN_HOUSE_STYLE = Object.freeze({
  material: 'wall',
  storey: 3.0,
  timber: 0.55,
  jetty: 0.6,
  shutters: 0.65,
  shops: 0.45,
  balconies: 0.1,
  windowW: 0.9,
  windowH: 1.35,
  frame: 0x45311f,
  door: 0x2f2016,
  trim: 0xa89c86,
});

// What no house can be built without: a style that leaves one out takes the plain house's. Its shares, left out, are none.
const MEASURES = ['storey', 'windowW', 'windowH', 'frame', 'door', 'trim'];
const withMeasures = style => ({ ...Object.fromEntries(MEASURES.map(key => [key, PLAIN_HOUSE_STYLE[key]])), ...style });

/**
 * Makes a house kit.
 *
 * A house's spec: `{ x, y, z, w, d, h, rot, style, form, col, rc, seed, rise, turn, chim, streetLit, ruin, lean, n, ... }` (metres,
 * radians, linear colours `col` for its walls and `rc` its roof, `seed` its random stream). `form` names a form: `gable`
 * (the default), `hip`, `body`, `flat`, `round`, `roundhouse`, `tower`, `dome`, `courtyard`, or a kind the world has told, one of its own or of the
 * engine's for one kind of land (`LAND_HOUSES`: a longhouse, a keep, a hut of reeds, a turf house); a spec whose `ruin` is
 * under 1 is built as a ruin. `build` names one of `builds` (built in place of a house: street clutter, or `minaret`, a slender
 * tower from the spec's `tower`: house-kit-towers.js), and `extra` one of
 * `extras` (built after it; `scorched`, soot over a burned house's openings, among them; the marks of years without care are
 * house-kit-neglect.js's, for a world that asks for them), or either is a function of the caller's own (which only the page can call, not a worker).
 *
 * A style (`styles[spec.style]`, {@link PLAIN_HOUSE_STYLE} where none): `material` ('stone', 'wood', or 'wall' for render
 * over brick), `storey` (metres), `timber` (the share of houses framed), `jetty` (the share jettied), `shutters`, `shops` and
 * `balconies` (the shares with them), `flowers` (the share with a flower box under a first-floor window, 0.3 if not given: 0 for a
 * town nobody tends), `windowW` and `windowH` (metres), `frame`, `door`, `trim` (sRGB hex); and optionally `timberColour`, `plinthColour`, `chimneyColour`
 * (sRGB hex, in place of the palette's), `litShare` (the share of its windows lit at night, 0.32 if not given), `bareRoof`
 * (a flat roof with nothing on it), `yardClutter` (logs and a barrel by a gabled house), `rich` (a courtyard house's
 * richer door), `archedWindows` (the share of its houses whose windows have half-round heads, a stone arch over each in
 * stone; picked by the house's place, so a share of 0 changes nothing) and `dome` (its domes built: a drum, a cap laid in
 * gores of sheet or stone or as one shell of tile or plaster, and a lantern; `BUILT_DOME`'s keys, any left out taken from
 * it; a style without it keeps the plain dome). A courtyard house's roof dome is built in its spec's own `domeLook` instead.
 *
 * @param {object} o
 * @param {object} o.shapes - The unit shapes (`createUnitShapes`).
 * @param {(x: number, z: number, salt: number) => number} [o.hash] - A hash in [0, 1) of whole numbers: picks a house's
 * timber by where it stands.
 * @param {Object<string, object>} [o.styles] - The styles by name. The measures and colours one leaves out are the plain house's.
 * @param {object} [o.palette] - The house palette's keys to change (`HOUSE_PALETTE`).
 * @param {object} [o.courtyard] - The courtyard palette's keys to change (`COURTYARD_PALETTE`).
 * @param {import('../../runtime/kinds/kinds.js').KindList} [o.kinds] - The world's own list of kinds, where a page has more than one world. A kind
 * of house (`defineKind('house', name, { title, form })`) stands in a spec's `form` as the kit's own do; its `form` names one of those
 * or another kind, or builds it: (kit, house, spec, bodyOptions, houses), where `houses` is this house kit, for its forms and its parts. Or
 * it has a `recipe` of parts (house-kinds.js, house-parts.js), and may say in `moves` which of them move, each by a function that is told the
 * wind and the time and gives how far the part has turned about its joint.
 * @param {Object<string, Function>} [o.builds] - Builds of the world's own, by name, each (kit, random, spec).
 * @param {Object<string, Function>} [o.extras] - Extras of the world's own, by name, each (kit, house, spec, houses).
 * @param {boolean} [o.movingApart=false] - Parts that move are left out of the houses, because `createHouseMovers` (rendering/towns/house-movers.js)
 * draws them. Else they are built with the house and stand still.
 * @returns {object} The kit's frame (`kitFrame`, `kitPush`, `kitPop`, `kitNew`, `kitAt`, `facePut`, `HOUSE_KEYS`, `KIT_KEYS`, `kitCounts`);
 * `genHouse(kit, spec)`, builds one house into a kit; `buildInto(builder, name, { seed, parts, ...words })`, a kind made of parts into one builder, where it
 * stands, for a prop that is drawn in one piece and one material, and gives back its joints: the words go to whichever parts take them, and `parts` says
 * something of one by its name; `site(kit, spec)`, where parts are built by themselves (house-parts.js);
 * `farShape(town, spec, place)`, tells a town's far version the blocks of a kind made of parts and gives their ids, null for any other house, and
 * `farDome(spec)`, the blocks a domed hall is seen as from afar over its walls (`farHallDome`, roof-parts.js); `builtInForm(spec)`, the form whose far shape that has; `knowsForm(form)`, whether it is one of the kit's or of the kinds told by now; `footprint(spec)`, how `wide`, `deep` and `high` it stands and whether `round`;
 * `movingParts(spec)`, those of its parts that move, each with its frame; `farDress(spec, part, floor)`, the window dressing of a far part of it (the
 * numbers of `packFarDress`, window-dress.js: its far version shows the windows it builds near), null for none; `housesFromSpecs(specs, frames, build)`, builds many into a fresh kit as
 * a worker would; `tagKit(kit, spec)`; its lit windows (`takeLitWindows`, `litWindowCount`, `addLitWindows`, `litAt`); and
 * every part, to build with outside a house (`kitWindow`, `kitDoor`, `kitBarrel`, `kitShop`, `kitGable`, `kitChimney`,
 * `kitFinial`, `kitBody`, `propWashing`, the courtyard parts, `forms`, `builds`, `extras`, `palette`, `courtyard`).
 */
export function createHouseKit({
  shapes: unitShapes,
  hash = plainHash,
  styles = {},
  palette: ownPalette,
  courtyard: ownCourtyard,
  kinds,
  builds: ownBuilds,
  extras: ownExtras,
  movingApart = false,
} = {}) {
  if (!unitShapes) throw new Error('createHouseKit: shapes (createUnitShapes) are required');
  const palette = Object.freeze({ ...HOUSE_PALETTE, ...ownPalette }),
    courtyard = Object.freeze({ ...COURTYARD_PALETTE, ...ownCourtyard }),
    lump = KIT_LUMP,
    TIMBERS = palette.timbers,
    SHUT = palette.shutters;
  const frame = createKitFrame(),
    { kitFrame, kitPush, kitPop, kitNew, kitTilt } = frame;
  const openings = createHouseKitOpenings({ U: unitShapes, kitFrame, palette }),
    roofs = createHouseKitRoofs({ U: unitShapes, kitPush, kitPop, palette, kitWindow: openings.kitWindow }),
    { kitBody } = createHouseKitBody({ U: unitShapes, palette, openings }),
    domes = createKitDome({ U: unitShapes, kitPush, kitPop, palette, kitFinial: roofs.kitFinial }),
    parts = createCourtyardParts({ U: unitShapes, palette }),
    tools = {
      ...openings,
      ...roofs,
      archRing: parts.archRing,
      kitBody,
      builtDome: domes.builtDome,
      kitPush,
      kitPop,
      kitTilt,
      archOpening: parts.archOpening,
      lamplight: palette.windowLight,
      dark: palette.black,
      cloths: palette.cloths,
    },
    dresses = { body: bodyDress, court: courtDress, drum: drumDress },
    recipes = createHouseShapes({ frame, shapes: unitShapes, tools, dresses, movingApart, houseFor }),
    builtIn = createHouseKitForms({ U: unitShapes, kitPush, kitPop, palette, openings, siteOf: recipes.site }),
    more = createHouseKitExtras({ U: unitShapes, kitPush, kitPop, palette, kitBarrel: openings.kitBarrel }),
    roof = createCourtyardRoof({ U: unitShapes, kitPush, kitPop, palette, parts, domes });
  tools.courtyard = createCourtyardHouse({ U: unitShapes, kitPush, kitPop, palette, courtyard, parts, roof });
  const knownStyles = new Map();
  function styleOf(name) {
    if (!styles[name]) return PLAIN_HOUSE_STYLE;
    if (!knownStyles.has(name)) knownStyles.set(name, withMeasures(styles[name]));
    return knownStyles.get(name);
  }
  // The courtyard house: a recipe whose far version the towns draw by themselves (town-houses.js).
  const kitCourtyardHouse = (kit, house, spec) => void recipes.near(kit, house, spec, HOUSES.courtyard);
  const forms = { ...builtIn, courtyard: kitCourtyardHouse },
    builds = Object.assign(Object.create(null), more.builds, createKitTowers({ U: unitShapes }), ownBuilds),
    extras = Object.assign(Object.create(null), more.extras, { scorched: kitScorched }, ownExtras);
  // What builds a kind of house: one of the kit's forms, or a world's own kind, whose `form` names another or is a function of its own.
  // Looked up once for each name, when the first such house is built: a world has told its kinds by then.
  const known = new Map();
  function formOf(told) {
    const name = told ?? 'gable';
    let form = known.get(name);
    if (!form) {
      form = name;
      for (let hops = 0; typeof form === 'string'; hops++) {
        if (hops > 8) throw new Error(`The house "${name}" is of its own form in the end: one of its forms is to be the kit's`);
        const row = kindOf('house', form, { builtIn: forms, list: kinds });
        form = typeof row === 'function' ? row : row.recipe ? recipeForm(form, row) : (row.form ?? 'gable');
      }
      known.set(name, form);
    }
    return form;
  }

  function recipeForm(name, row) {
    checkHouse(name, row);
    const form = (kit, house, spec) => recipes.near(kit, house, spec, row);
    form.row = row;
    return form;
  }
  // The recipe a spec's house is built from: none for a form of the kit's, one built in place of a house, a ruin, or a kind nobody told of
  // (its near build says so, and the land is laid without it).
  function rowOf(spec) {
    if (spec.build || spec.ruin < 1) return null;
    try {
      return formOf(spec.form).row ?? null;
    } catch {
      return null;
    }
  }
  // Whether a `form` can be built: a worker asks before it fetches the module that tells it of more.
  const knowsForm = (form = 'gable') => {
    try {
      return !!formOf(form);
    } catch {
      return false;
    }
  };
  // The name of the kit's own form that a kind comes to, whose far shape it has.
  function builtInForm(spec) {
    try {
      const form = formOf(spec.form);
      return Object.keys(forms).find(name => forms[name] === form) ?? spec.form;
    } catch {
      return spec.form;
    }
  }
  function footprint(spec) {
    const row = rowOf(spec);
    if (row) return recipes.footprint(spec, row);
    const across = spec.cap && spec.r * 2;
    return { wide: across || spec.w, deep: across || spec.d, high: spec.h + (spec.rise ?? 0), round: !!spec.cap };
  }
  function farShape(town, spec, place) {
    const row = rowOf(spec);
    return row && recipes.far(town, spec, place, row);
  }
  // What a domed hall is seen as from afar over its walls (roof-parts.js's farHallDome).
  function farDome(spec) {
    const style = styleOf(spec.style),
      colors = { wall: spec.col, trim: C(style.trim), roof: spec.rc };
    return farHallDome({ wide: spec.w, deep: spec.d, look: spec.domeLook ?? style.dome, colors });
  }
  function movingParts(spec) {
    const row = rowOf(spec);
    return row ? recipes.movingParts(spec, row) : [];
  }
  const site = (kit, spec = {}) => recipes.site(kit, houseFor({ x: 0, z: 0, seed: 1, ...spec }), { running: true });
  function buildInto(builder, name, { seed = 1, parts, ...words } = {}) {
    const { recipe, usual } = kindOf('house', name, { builtIn: HOUSES, list: kinds }),
      { M: before } = builder,
      outer = kitFrame.clone(),
      kit = Object.fromEntries([...KIT_KEYS, 'flame', 'polished'].map(key => [key, builder]));
    if (before) kitFrame.copy(before);
    else kitFrame.identity();
    builder.M = kitFrame;
    try {
      return buildHouse(site(kit, { seed }), recipe, { seed, parts }, { usual: { ...usual, ...words } });
    } finally {
      builder.M = before;
      kitFrame.copy(outer);
    }
  }
  function houseFor(spec) {
    return houseOf(spec, mulberry32(spec.seed), styleOf(spec.style));
  }

  // Tags what the kit's builders take from here on with the house's height (the shaders' lit windows and street light): left
  // so after the house, for what its builder adds round it.
  function tagKit(kit, s) {
    const tag = s.streetLit ? s.y : s.y - 1000;
    tagGround(kit, tag);
  }
  // What a house carries through its parts, drawn first from its own stream (the far version's dressing reads the same:
  // farDress): its colours, whether it has shutters, its share of lit windows, and its windows' rolls (window-dress.js).
  function houseOf(spec, rand, style) {
    return {
      R: rand, // the house's own random stream; other builders pass their own as R
      st: style,
      col: spec.col,
      rc: spec.rc,
      tim: C(style.timberColour ?? TIMBERS[Math.floor(hash(Math.round(spec.x), Math.round(spec.z), 17) * TIMBERS.length)], 0.2, rand),
      frame: C(style.frame, 0.14, rand),
      trim: C(style.trim, 0.08, rand),
      plinth: C(style.plinthColour ?? 0x6f6a60, 0.1, rand),
      chim: C(style.chimneyColour ?? 0x7a6f62, 0.12, rand),
      shut: C(pickR(rand, SHUT), 0.12, rand),
      hasShut: rand() < style.shutters,
      litP: spec.litP ?? style.litShare ?? 0.32,
      seed: spec.seed,
      dress: windowDress(dressKey(spec.seed)),
      rubble: !!spec.rubble, // its walls of rubble stone, unplastered
      // its windows round-headed: a share of a style's houses, picked by place (no number drawn, so other houses stay as they were)
      arched: (style.archedWindows ?? 0) > 0 && hash(Math.round(spec.x), Math.round(spec.z), 29) < style.archedWindows,
      openings: spec.extra ? [] : null, // where the body laid its windows and doors, for an extra built over them (kitBody)
    };
  }
  // A spec's options for its body (kitBody's), as a form that lays the spec's own body passes them.
  function bodyOptions(spec) {
    return {
      n: spec.n,
      center: spec.center,
      noBal: spec.noBal,
      party: spec.party,
      shop: spec.shop,
      arch: spec.arch,
      found: spec.found,
      lite: spec.lite,
      doorCol: spec.doorCol,
      timber: spec.timber,
      bay: spec.loadingBay,
      hollow: spec.hollow,
      boarded: spec.boarded,
      skip: spec.skip, // the share of its windows left out, on every face and on its sides (a hall's few openings)
      sideSkip: spec.sideSkip,
    };
  }
  // One building from its spec. A kit that hands houses to workers (`kit.toPool`) may take the house to be built there instead.
  function genHouse(kit, spec) {
    if (kit.toPool?.(spec)) return;
    const rand = mulberry32(spec.seed),
      style = styleOf(spec.style),
      form = spec.build ? null : spec.ruin < 1 ? forms.ruin : formOf(spec.form); // (before anything of it is written)
    tagKit(kit, spec);
    if (spec.build) {
      kitPush(spec.x, spec.y, spec.z, spec.rot || 0);
      (builds[spec.build] ?? spec.build)(kit, rand, spec);
      kitPop();
      return;
    } // street furniture and roof clutter that is only worth building near the viewer
    kitPush(spec.x, spec.y, spec.z, spec.rot, spec.lean || 0);
    const house = houseOf(spec, rand, style);
    form(kit, house, spec, bodyOptions(spec), houses);
    if (spec.extra) (extras[spec.extra] ?? spec.extra)(kit, house, spec, houses);
    kitPop();
  }
  const plainDress = (house, floor) => ({ key: house.dress.key, shutters: house.hasShut ? house.shut : null, lit: house.litP, floor });
  // A round tower's far drum shows the openings its near build draws from the house's stream, by the same draws made again from a stream of
  // the house's own (drum-openings.js), on a body house's dressing.
  function drumDress(house, { plan, storeys, floor }) {
    const drawn = { ...plainDress(house, floor), layout: DRESS_LAYOUT.body, storeys, doorFace: 0, lit: 0, shutters: null };
    return [...packFarDress({ ...drawn, shape: DRESS_SHAPE.drum }), ...packDrumDress(plan)];
  }
  // A far wall as `kitBody` lays a body `w` wide and `h` high with the options `o`.
  function bodyDress(house, { w: width, h: height, o: options, floor }) {
    const { st: style } = house,
      arch = !!options.arch && width - 2.3 > 0, // kitBody's carriage arch, where the front is wide enough for one
      choice = bodyChoices(house, options);
    return packFarDress({
      ...plainDress(house, floor),
      layout: DRESS_LAYOUT.body,
      storeys: options.n || Math.max(1, Math.round(height / style.storey)), // as kitBody counts them
      doorFace: arch ? NO_DOOR_FACE : 0, // a carriage arch takes the ground floor of the front: no door or shop there
      doorBay: choice.doorCol,
      shop: choice.shop && !arch,
      wood: style.material === 'wood',
      // kitBody lays a wooden house's storeys in the kit's wood, but a rubble house's in rubble stone unless its upper storeys are framed
      planks: style.material === 'wood' && (!house.rubble || !!options.timber),
      // a face a neighbour covers to the body's top has no windows (kitBody leaves out each storey it covers)
      blank: (options.party ?? []).reduce((bits, c, f) => (c > height - 0.4 ? bits | (2 << f) : bits), 0),
      shareA: options.sideSkip ?? 0.4,
      shareB: options.skip ?? 0,
      window: [style.windowW, style.windowH],
      center: !!options.center,
      bay: !!options.bay && !arch,
      arch,
      lite: !!options.lite,
      arched: house.arched,
      // kitBody's ground storey: of stone under a stone house's plastered upper storeys, of rubble under a rubble house's framed ones
      foot: house.rubble
        ? options.timber
          ? DRESS_FOOT.rubble
          : DRESS_FOOT.walls
        : style.material === 'stone'
          ? DRESS_FOOT.stone
          : DRESS_FOOT.walls,
      boarded: !!options.boarded && !arch,
    });
  }
  // A courtyard house's far wall: of its block or a wing (`part`, as courtCover has them), or of the room on its roof.
  function courtDress(house, walls, part, floor) {
    const common = { ...plainDress(house, floor), key: dressKey(house.seed, part) };
    if (part === ROOF_ROOM.part) return packFarDress({ ...common, layout: DRESS_LAYOUT.room, storeys: 1, doorFace: 0 });
    const cover = courtCover([0, ...(walls.party ?? [0, 0, 0])], walls.h, walls.court ? part : -1);
    return packFarDress({
      ...common,
      storeys: walls.n ?? 1,
      layout: DRESS_LAYOUT.courtyard,
      doorFace: part === 0 ? 0 : NO_DOOR_FACE,
      doorBay: walls.doorK ?? 0,
      shop: !!walls.shop,
      blank: cover.reduce((bits, c, f) => (c > walls.h - 0.4 ? bits | (1 << f) : bits), 0),
      shareA: walls.screens ?? 0.4,
    });
  }
  // The window dressing of one far part of a house (the instance attributes its far version's facade reads: window-dress.js's
  // packFarDress), chosen as its detailed version chooses: `part` the block (a courtyard house's wings: courtCover; a face,
  // 0 to 5, of a tower of six faces), `floor` the metres from the far part's foot up to the house's floor; none for what is
  // built in place of a house, a ruin, or a form that lays no body the far wall can follow. A courtyard house lays its windows
  // by its bays (form courtyard), a form with a body (its `bodyOf`: house-kit-forms.js) as kitBody lays that body: its far wall
  // is drawn to the body's footprint and top. A round tower's far drum (a form's `drumOf`) carries its openings' plan beside
  // the dressing (window-dress.js's packDrumDress: eight numbers).
  function farDress(spec, part = 0, floor = 0) {
    if (spec.build || spec.ruin < 1) return null;
    let form;
    try {
      form = formOf(spec.form);
    } catch {
      return null; // no such kind: its near build says so, and the land is laid without that house's windows
    }
    const style = styleOf(spec.style),
      house = houseOf(spec, mulberry32(spec.seed), style),
      common = { ...plainDress(house, floor), key: dressKey(spec.seed, part), storeys: spec.n ?? 1 };
    if (!spec.hex && form === forms.courtyard && part === ROOF_ROOM.part) return courtDress(house, spec, part, floor);
    if (part === ROOF_ROOM.part) return null; // only a courtyard house builds a room on its roof near
    const drum = form.drumOf?.(spec);
    if (drum) return drumDress(house, { plan: roundTowerOpenings(house, drum.n), storeys: drum.n, floor });
    if (form === forms.courtyard) {
      if (spec.hex) {
        // a tower of six faces (house-kit-courtyard.js's hexBlock): each face's far wall reads as its near build lays it, keyed
        // by the face as its openings are, the door on the front, a side's share of its upper windows left out on the others
        return packFarDress({
          ...common,
          layout: DRESS_LAYOUT.courtyard,
          doorFace: part === 0 ? 0 : NO_DOOR_FACE,
          doorBay: spec.doorK ?? 0,
          side: part > 0,
          shareA: spec.screens ?? 0.4,
          foot: spec.bare ? DRESS_FOOT.ashlar : DRESS_FOOT.walls, // a bare tower is stone from its foot to its head
        });
      }
      return courtDress(house, spec, part, floor);
    }
    const body = form.bodyOf?.(spec, bodyOptions(spec));
    if (!body) return null;
    return bodyDress(house, { ...body, floor });
  }
  // Houses from plain specs, as a worker builds them, or the page when there is none: each kit's arrays, where each house
  // ends in them, and the lit windows each puts on the street. `frames`: for each house, the kit's frame it was placed in
  // (kitFrame's numbers), where its builder had moved it; none, where it had not. `build`: lean, built for the middle
  // distance, and kinds, the kinds of the kit wanted (kitNew: the others come back empty); padded, four bytes to a normal
  // and a colour (GB.parts); quadFaces, compact four-vertex faces with ends still measured in the original triangle list.
  function housesFromSpecs(specs, frames = [], build = {}) {
    const kit = kitNew(build.lean, build.kinds, true),
      ends = [],
      lit = [],
      before = kitFrame.clone();
    placeEach('houses', specs, (spec, i) => {
      const from = openings.litWindowCount();
      if (frames[i]) kitFrame.fromArray(frames[i]);
      else kitFrame.copy(before);
      try {
        genHouse(kit, spec);
      } finally {
        ends.push(kitCounts(kit)); // (a house that is left out has its place in the lists, and nothing in it)
        lit.push(openings.takeLitWindows(from));
      }
    });
    kitFrame.copy(before);
    const kits = KIT_KEYS.map(k => {
      const parts = kit[k].parts(true, build.padded);
      return build.quadFaces ? quadParts(parts) : parts;
    });
    return { kits, ends, lit };
  }

  const houses = {
    ...frame,
    ...openings,
    ...roofs,
    ...parts,
    ...roof,
    HOUSE_KEYS,
    KIT_KEYS,
    kitCounts,
    facePut,
    litAt,
    kitBody,
    propWashing: more.propWashing,
    genHouse,
    buildInto,
    site,
    footprint,
    movingParts,
    farDress,
    farShape,
    farDome,
    builtInForm,
    knowsForm,
    housesFromSpecs,
    tagKit,
    forms,
    builds,
    extras,
    palette,
    courtyard,
    lump,
  };
  return houses;
}
