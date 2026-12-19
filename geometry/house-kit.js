// The house kit: buildings assembled from real parts (window frames and glass, sills, shutters, doors and steps, jettied
// storeys, timber framing, eaved roofs, dormers, chimneys; and the flat-roofed courtyard house of a hot land) from plain
// specs, into one geometry builder per material. A world makes one with its unit shapes, its styles and palette, and the
// forms, builds and extras of its own it adds. Worker-safe: a worker that builds houses makes the same kit as the page.
import { mulberry32, pickR } from '../math/random.js';
import { C } from './primitives.js';
import { quadParts } from './quad-parts.js';
import { facePut, KIT_KEYS, kitCounts, createKitFrame } from './house-kit-frame.js';
import { COURTYARD_PALETTE, HOUSE_PALETTE, KIT_LUMP } from './house-kit-palette.js';
import { createHouseKitOpenings, litAt } from './house-kit-openings.js';
import { createHouseKitRoofs } from './house-kit-roofs.js';
import { bodyChoices, createHouseKitBody } from './house-kit-body.js';
import { createHouseKitForms, roundTowerOpenings } from './house-kit-forms.js';
import { createHouseKitExtras } from './house-kit-extras.js';
import { createCourtyardParts } from './house-kit-courtyard-parts.js';
import { createCourtyardRoof } from './house-kit-courtyard-roof.js';
import { courtCover, createCourtyardHouse } from './house-kit-courtyard.js';
import {
  DRESS_FOOT,
  DRESS_LAYOUT,
  DRESS_SHAPE,
  dressKey,
  NO_DOOR_FACE,
  packDrumDress,
  packFarDress,
  ROOF_ROOM,
  windowDress,
} from './window-dress.js';
import { createKitDome } from './house-kit-dome.js';
import { createKitTowers } from './house-kit-towers.js';
import { createKeepForm } from './house-kit-keep.js';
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

/**
 * Makes a house kit.
 *
 * A house's spec: `{ x, y, z, w, d, h, rot, style, form, col, rc, seed, rise, turn, chim, streetLit, ruin, lean, n, ... }` (metres,
 * radians, linear colours `col` for its walls and `rc` its roof, `seed` its random stream). `form` names a form: `gable`
 * (the default), `hip`, `body`, `flat`, `round`, `roundhouse`, `longhouse`, `tower`, `dome`, `courtyard`, `keep` (an old stronghold's great tower on a
 * battered base, few deep openings, a crenellated parapet and leads or a dome: house-kit-keep.js, its look the spec's `keep`), or
 * one of `forms`; a spec whose `ruin` is
 * under 1 is built as a ruin. `build` names one of `builds` (built in place of a house: street clutter, or `minaret`, a slender
 * tower from the spec's `tower`: house-kit-towers.js), and `extra` one of
 * `extras` (built after it; `scorched`, soot over a burned house's openings, among them), or either is a function of the caller's own (which only the page can call, not a worker).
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
 * @param {Object<string, object>} [o.styles] - The styles by name.
 * @param {object} [o.palette] - The house palette's keys to change (`HOUSE_PALETTE`).
 * @param {object} [o.courtyard] - The courtyard palette's keys to change (`COURTYARD_PALETTE`).
 * @param {Object<string, Function|string>} [o.forms] - Forms of the world's own, by name, each (kit, house, spec,
 * bodyOptions); a string names another form (an alias).
 * @param {Object<string, Function>} [o.builds] - Builds of the world's own, by name, each (kit, random, spec).
 * @param {Object<string, Function>} [o.extras] - Extras of the world's own, by name, each (kit, house, spec).
 * @returns {object} The kit's frame (`kitFrame`, `kitPush`, `kitPop`, `kitNew`, `kitAt`, `facePut`, `KIT_KEYS`, `kitCounts`);
 * `genHouse(kit, spec)`, builds one house into a kit; `farDress(spec, part, floor)`, the window dressing of a far part of it (the
 * numbers of `packFarDress`, window-dress.js: its far version shows the windows it builds near), null for none; `housesFromSpecs(specs, frames, build)`, builds many into a fresh kit as
 * a worker would; `tagKit(kit, spec)`; its lit windows (`takeLitWindows`, `litWindowCount`, `addLitWindows`, `litAt`); and
 * every part, to build with outside a house (`kitWindow`, `kitDoor`, `kitBarrel`, `kitShop`, `kitGable`, `kitChimney`,
 * `kitFinial`, `kitBody`, `propWashing`, the courtyard parts, `forms`, `builds`, `extras`, `palette`, `courtyard`).
 */
export function createHouseKit({
  shapes: U,
  hash = plainHash,
  styles = {},
  palette: ownPalette,
  courtyard: ownCourtyard,
  forms: ownForms,
  builds: ownBuilds,
  extras: ownExtras,
} = {}) {
  if (!U) throw new Error('createHouseKit: shapes (createUnitShapes) are required');
  const palette = Object.freeze({ ...HOUSE_PALETTE, ...ownPalette }),
    courtyard = Object.freeze({ ...COURTYARD_PALETTE, ...ownCourtyard }),
    lump = KIT_LUMP,
    TIMBERS = palette.timbers,
    SHUT = palette.shutters;
  const frame = createKitFrame(),
    { kitFrame, kitPush, kitPop, kitNew } = frame;
  const openings = createHouseKitOpenings({ U, kitFrame, palette, lump }),
    roofs = createHouseKitRoofs({ U, kitPush, kitPop, palette, kitWindow: openings.kitWindow }),
    { kitBody } = createHouseKitBody({ U, palette, openings }),
    domes = createKitDome({ U, kitPush, kitPop, palette, kitFinial: roofs.kitFinial }),
    builtIn = createHouseKitForms({ U, kitPush, kitPop, palette, openings, roofs, kitBody, domes }),
    more = createHouseKitExtras({ U, kitPush, kitPop, palette, lump, kitBarrel: openings.kitBarrel }),
    parts = createCourtyardParts({ U, palette }),
    roof = createCourtyardRoof({ U, kitPush, kitPop, palette, parts, domes }),
    { kitCourtyardHouse } = createCourtyardHouse({ U, kitPush, kitPop, palette, courtyard, parts, roof }),
    keep = createKeepForm({ U, palette, domes, archOpening: parts.archOpening });
  const forms = Object.assign(Object.create(null), builtIn, { courtyard: kitCourtyardHouse, keep }, ownForms),
    builds = Object.assign(Object.create(null), more.builds, createKitTowers({ U }), ownBuilds),
    extras = Object.assign(Object.create(null), more.extras, { scorched: kitScorched }, ownExtras);
  const formOf = name => {
    let f = forms[name];
    for (let hops = 0; typeof f === 'string' && hops < 8; hops++) f = forms[f];
    return typeof f === 'function' ? f : forms.gable;
  };

  // Tags what the kit's builders take from here on with the house's height (the shaders' lit windows and street light): left
  // so after the house, for what its builder adds round it.
  function tagKit(kit, s) {
    const tag = s.streetLit ? s.y : s.y - 1000;
    for (const k of KIT_KEYS) kit[k].tv = tag;
  }
  // What a house carries through its parts, drawn first from its own stream (the far version's dressing reads the same:
  // farDress): its colours, whether it has shutters, its share of lit windows, and its windows' rolls (window-dress.js).
  function houseOf(s, rand, st) {
    return {
      R: rand, // the house's own random stream; other builders pass their own as R
      st,
      col: s.col,
      rc: s.rc,
      tim: C(st.timberColour ?? TIMBERS[Math.floor(hash(Math.round(s.x), Math.round(s.z), 17) * TIMBERS.length)], 0.2, rand),
      frame: C(st.frame, 0.14, rand),
      trim: C(st.trim, 0.08, rand),
      plinth: C(st.plinthColour ?? 0x6f6a60, 0.1, rand),
      chim: C(st.chimneyColour ?? 0x7a6f62, 0.12, rand),
      shut: C(pickR(rand, SHUT), 0.12, rand),
      hasShut: rand() < st.shutters,
      litP: s.litP ?? st.litShare ?? 0.32,
      seed: s.seed,
      dress: windowDress(dressKey(s.seed)),
      rubble: !!s.rubble, // its walls of rubble stone, unplastered
      // its windows round-headed: a share of a style's houses, picked by place (no number drawn, so other houses stay as they were)
      arched: (st.archedWindows ?? 0) > 0 && hash(Math.round(s.x), Math.round(s.z), 29) < st.archedWindows,
      openings: s.extra ? [] : null, // where the body laid its windows and doors, for an extra built over them (kitBody)
    };
  }
  // A spec's options for its body (kitBody's), as a form that lays the spec's own body passes them.
  function bodyOptions(s) {
    return {
      n: s.n,
      center: s.center,
      noBal: s.noBal,
      party: s.party,
      shop: s.shop,
      arch: s.arch,
      found: s.found,
      lite: s.lite,
      doorCol: s.doorCol,
      timber: s.timber,
      bay: s.loadingBay,
      hollow: s.hollow,
      boarded: s.boarded,
      skip: s.skip, // the share of its windows left out, on every face and on its sides (a hall's few openings)
      sideSkip: s.sideSkip,
    };
  }
  // One building from its spec. A kit that hands houses to workers (`kit.toPool`) may take the house to be built there instead.
  function genHouse(kit, s) {
    if (kit.toPool?.(s)) return;
    const rand = mulberry32(s.seed),
      st = styles[s.style] ?? PLAIN_HOUSE_STYLE;
    tagKit(kit, s);
    if (s.build) {
      kitPush(s.x, s.y, s.z, s.rot || 0);
      (builds[s.build] ?? s.build)(kit, rand, s);
      kitPop();
      return;
    } // street furniture and roof clutter that is only worth building near the viewer
    kitPush(s.x, s.y, s.z, s.rot, s.lean || 0);
    const house = houseOf(s, rand, st);
    (s.ruin < 1 ? forms.ruin : formOf(s.form))(kit, house, s, bodyOptions(s));
    if (s.extra) (extras[s.extra] ?? s.extra)(kit, house, s);
    kitPop();
  }
  // The window dressing of one far part of a house (the instance attributes its far version's facade reads: window-dress.js's
  // packFarDress), chosen as its detailed version chooses: `part` the block (a courtyard house's wings: courtCover; a face,
  // 0 to 5, of a tower of six faces), `floor` the metres from the far part's foot up to the house's floor; none for what is
  // built in place of a house, a ruin, or a form that lays no body the far wall can follow. A courtyard house lays its windows
  // by its bays (form courtyard), a form with a body (its `bodyOf`: house-kit-forms.js) as kitBody lays that body: its far wall
  // is drawn to the body's footprint and top. A round tower's far drum (a form's `drumOf`) carries its openings' plan beside
  // the dressing (window-dress.js's packDrumDress: eight numbers).
  function farDress(s, part = 0, floor = 0) {
    if (s.build || s.ruin < 1) return null;
    const st = styles[s.style] ?? PLAIN_HOUSE_STYLE,
      form = formOf(s.form),
      house = houseOf(s, mulberry32(s.seed), st),
      common = {
        key: dressKey(s.seed, part),
        shutters: house.hasShut ? house.shut : null,
        lit: house.litP,
        floor,
        storeys: s.n ?? 1,
      };
    if (!s.hex && form === forms.courtyard && part === ROOF_ROOM.part)
      return packFarDress({ ...common, layout: DRESS_LAYOUT.room, storeys: 1, doorFace: 0 });
    if (part === ROOF_ROOM.part) return null; // only a courtyard house builds a room on its roof near
    const drum = form.drumOf?.(s);
    if (drum) {
      // a round tower: its far drum shows the openings its near build draws from the house's stream, by the same draws made
      // again from a stream of the house's own (house-kit-forms.js's roundTowerOpenings), on a body house's dressing
      const plan = roundTowerOpenings(house, drum.n);
      return [
        ...packFarDress({
          ...common,
          layout: DRESS_LAYOUT.body,
          storeys: drum.n,
          doorFace: 0,
          lit: 0,
          shutters: null,
          shape: DRESS_SHAPE.drum,
        }),
        ...packDrumDress(plan),
      ];
    }
    if (form === forms.courtyard) {
      if (s.hex) {
        // a tower of six faces (house-kit-courtyard.js's hexBlock): each face's far wall reads as its near build lays it, keyed
        // by the face as its openings are, the door on the front, a side's share of its upper windows left out on the others
        return packFarDress({
          ...common,
          layout: DRESS_LAYOUT.courtyard,
          doorFace: part === 0 ? 0 : NO_DOOR_FACE,
          doorBay: s.doorK ?? 0,
          side: part > 0,
          shareA: s.screens ?? 0.4,
          foot: s.bare ? DRESS_FOOT.ashlar : DRESS_FOOT.walls, // a bare tower is stone from its foot to its head
        });
      }
      const cover = courtCover([0, ...(s.party ?? [0, 0, 0])], s.h, s.court ? part : -1);
      return packFarDress({
        ...common,
        layout: DRESS_LAYOUT.courtyard,
        doorFace: part === 0 ? 0 : NO_DOOR_FACE,
        doorBay: s.doorK ?? 0,
        shop: !!s.shop,
        blank: cover.reduce((bits, c, f) => (c > s.h - 0.4 ? bits | (1 << f) : bits), 0),
        shareA: s.screens ?? 0.4,
      });
    }
    const body = form.bodyOf?.(s, bodyOptions(s));
    if (!body) return null;
    const { w, h, o } = body,
      arch = !!o.arch && w - 2.3 > 0, // kitBody's carriage arch, where the front is wide enough for one
      choice = bodyChoices(house, o);
    return packFarDress({
      ...common,
      layout: DRESS_LAYOUT.body,
      storeys: o.n || Math.max(1, Math.round(h / st.storey)), // as kitBody counts them
      doorFace: arch ? NO_DOOR_FACE : 0, // a carriage arch takes the ground floor of the front: no door or shop there
      doorBay: choice.doorCol,
      shop: choice.shop && !arch,
      wood: st.material === 'wood',
      // kitBody lays a wooden house's storeys in the kit's wood, but a rubble house's in rubble stone unless its upper storeys are framed
      planks: st.material === 'wood' && (!house.rubble || !!o.timber),
      // a face a neighbour covers to the body's top has no windows (kitBody leaves out each storey it covers)
      blank: (o.party ?? []).reduce((bits, c, f) => (c > h - 0.4 ? bits | (2 << f) : bits), 0),
      shareA: o.sideSkip ?? 0.4,
      shareB: o.skip ?? 0,
      window: [st.windowW, st.windowH],
      center: !!o.center,
      bay: !!o.bay && !arch,
      arch,
      lite: !!o.lite,
      arched: house.arched,
      // kitBody's ground storey: of stone under a stone house's plastered upper storeys, of rubble under a rubble house's framed ones
      foot: house.rubble
        ? o.timber
          ? DRESS_FOOT.rubble
          : DRESS_FOOT.walls
        : st.material === 'stone'
          ? DRESS_FOOT.stone
          : DRESS_FOOT.walls,
      boarded: !!o.boarded && !arch,
    });
  }
  // Houses from plain specs, as a worker builds them, or the page when there is none: each kit's arrays, where each house
  // ends in them, and the lit windows each puts on the street. `frames`: for each house, the kit's frame it was placed in
  // (kitFrame's numbers), where its builder had moved it; none, where it had not. `build`: lean, built for the middle
  // distance, and kinds, the kinds of the kit wanted (kitNew: the others come back empty); padded, four bytes to a normal
  // and a colour (GB.parts); quadFaces, compact four-vertex faces with ends still measured in the original triangle list.
  function housesFromSpecs(specs, frames = [], build = {}) {
    const B = kitNew(build.lean, build.kinds),
      ends = [],
      lit = [],
      before = kitFrame.clone();
    specs.forEach((spec, i) => {
      const from = openings.litWindowCount();
      if (frames[i]) kitFrame.fromArray(frames[i]);
      else kitFrame.copy(before);
      genHouse(B, spec);
      ends.push(kitCounts(B));
      lit.push(openings.takeLitWindows(from));
    });
    kitFrame.copy(before);
    const kits = KIT_KEYS.map(k => {
      const parts = B[k].parts(true, build.padded);
      return build.quadFaces ? quadParts(parts) : parts;
    });
    return { kits, ends, lit };
  }

  return {
    ...frame,
    ...openings,
    ...roofs,
    ...parts,
    ...roof,
    KIT_KEYS,
    kitCounts,
    facePut,
    litAt,
    kitBody,
    kitCourtyardHouse,
    propWashing: more.propWashing,
    genHouse,
    farDress,
    housesFromSpecs,
    tagKit,
    forms,
    builds,
    extras,
    palette,
    courtyard,
    lump,
  };
}
