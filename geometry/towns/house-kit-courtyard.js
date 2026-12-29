/**
 * A courtyard house (form `courtyard` of the house kit): a flat-roofed block of mud brick under render, a tower of six faces, or four
 * wings round an open court; storeys marked by the ends of their floor beams; small windows low down and screened ones above; a carved
 * door; the parapet with its spouts; and on the roof a terrace with a room, a wind tower, a ribbed dome, an awning, washing and jars,
 * reached by a stair up the outside. What a far version shows (the blocks, the room, the tower and the dome) is in the spec, so near
 * and far are the same house. Worker-safe.
 * Its spec, beside the kit's (x, z, w, d, h, ry): `n` storeys; `col` the render's colour and `brick` the brick's; `fired`, the
 * plinth's and sills' colours if not the palette's; `bare` (0..1), how much render has fallen away (over a half: bare brick); `party`
 * [back, +x, -x], how high neighbours cover those faces; `found`, metres of foundation; `doorK`, the front's bay with the door
 * (`doorAlong`); `shop`, `loadingBay`, `screens` (the share of upper windows screened), `awning` (the terrace's share), `buttress`,
 * `stair` (the face, 2 or 3, of a stair up the outside), `crenel`; `hex` for a six-faced tower; `court` [w, d] for wings round a
 * court; and on the roof `gallery` ({x, z, w, h, d, cap}), `up` [x, z, w, d, height] (a room), `wind` [x, z, base] and `windH` (a wind
 * tower; `WIND_TOWER_HEIGHT` when left out), `dome` [x, z, r, base, drum] and `rc` (its colour), with `domeLook` (house-kit-dome.js's
 * BUILT_DOME keys) a built dome and with `domeStone` laid in stone; `watchTower` (a roof kept clear).
 *
 * ```js
 * const house = { form: 'courtyard', x: 0, z: 0, w: 9, d: 8, h: 6, n: 2, doorK: middleDoor(9) }; // the spec of a house kit's house
 * ```
 *
 * @level whole
 * @need a house round a court, with its door where I want it
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { pickR } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { C, TRS } from '../builder/primitives.js';
import { blockFaces, MERLON, PARAPET } from './house-kit-courtyard-parts.js';
import { createDoorstep } from './house-kit-doorstep.js';
import { facePut } from './house-kit-frame.js';
import { kitStain } from './house-kit-marks.js';
import { cornerWear, raggedPatch } from './house-kit-wear.js';
import { DRESS_SALT as SALT, dressKey, windowDress } from './window-dress.js';

/**
 * How many bays a courtyard house's face `len` metres long has: a door, a shop or a window to each.
 * @param {number} len - The face's length, metres.
 * @returns {number}
 */
export const baysOf = len => Math.max(1, Math.floor((len - 0.6) / 2.6));
/**
 * Where along a courtyard house's front, w metres wide, the door of its spec stands.
 * @param {number} w - The front's width, metres.
 * @param {number} doorK - The spec's `doorK`: the bay of the door.
 * @returns {number} Metres from the front's middle, toward +x.
 */
export function doorAlong(w, doorK) {
  const nc = baysOf(w);
  return ((doorK % nc) + 0.5 - nc / 2) * (w / nc);
}
/**
 * The `doorK` that sets a courtyard house's door in the middle bay of its front, w metres wide (the nearer the middle of two).
 * @param {number} w - The front's width, metres.
 * @returns {number}
 */
export const middleDoor = w => baysOf(w) >> 1;

/**
 * How high what stands against each face (front, back, +x, -x) covers a courtyard house's block: the house's own `cover`
 * where it is one block, else a wing's (`part`: 0 the front wing, 1 the back, 2 the +x side, 3 the -x side), whose faces on
 * the court are covered whole (h). Its far version leaves the same faces blank (house kit's `farDress`).
 * @param {number[]} cover - How high neighbours cover the house's faces (front, back, +x, -x), metres.
 * @param {number} h - The house's height, metres.
 * @param {number} part - The wing, or -1 for a house of one block.
 * @returns {number[]}
 */
export function courtCover(cover, h, part) {
  if (part === 0) return [0, h, cover[2], cover[3]];
  if (part === 1) return [h, cover[1], cover[2], cover[3]];
  if (part === 2) return [h, h, cover[2], h];
  if (part === 3) return [h, h, h, cover[3]];
  return cover;
}

/**
 * The courtyard house, bound to the kit's shapes, frame, palette and courtyard palette.
 * @param {object} o
 * @param {object} o.U - The unit shapes.
 * @param {Function} o.kitPush - The kit frame's push.
 * @param {Function} o.kitPop - The kit frame's pop.
 * @param {object} o.palette - The house palette.
 * @param {object} o.courtyard - The courtyard palette (`COURTYARD_PALETTE`'s keys).
 * @param {object} o.parts - The courtyard parts (`createCourtyardParts`).
 * @param {object} o.roof - What stands on its roof (`createCourtyardRoof`).
 * @returns {object} What the parts of courtyard-parts.js build with: `houseLook(house, spec)`, the colors one house carries through its
 * parts (its style's `rich` gives it a richer door); its walls, `block`, `hexBlock` and `courtInside`; and what stands against and on them.
 */
export function createCourtyardHouse({ U: shapes, kitPush, kitPop, palette, courtyard, parts, roof }) {
  const { doorstep } = createDoorstep({ U: shapes });
  const WARM = palette.windowLight,
    { beamEnds, courtyardDoor, courtyardWindow, lantern, shopFront } = parts;

  // The colours and choices one house carries through its parts.
  function houseLook(house, spec) {
    const random = house.R,
      common = courtyard;
    return {
      R: random,
      render: spec.col,
      brick: spec.brick ?? dim(spec.col, 0.6),
      sill: C(pickR(random, spec.fired ?? common.fired), 0.08, random), // plinth and sills: fired brick, or a stone city's own footing stone
      timber: C(pickR(random, common.timber), 0.1, random),
      screenWood: C(pickR(random, common.timber), 0.12, random),
      door: C(house.st.door, 0.2, random),
      trim: house.trim,
      shut: house.hasShut ? house.shut : null,
      clay: C(pickR(random, common.clay), 0.08, random),
      awnings: common.awning,
      rugs: common.rugs,
      washing: common.washing,
      brass: C(common.brass, 0.05, random),
      litP: house.litP,
      rich: !!house.st.rich,
      house,
      awningP: spec.awning ?? 0.4,
    };
  }

  // Patches where the render has fallen away and the brick shows, on one face; `bare` is the share of the house's walls so worn.
  function renderLoss(kit, put, len, h, look, bare) {
    const n = Math.round(bare * 4 + look.R() * 2 * bare);
    for (let k = 0; k < n; k++) {
      const pw = 0.6 + look.R() * 2.2,
        ph = 0.4 + look.R() * 1.4,
        u = (look.R() - 0.5) * (len - pw),
        y = look.R() < 0.6 ? 0.3 + look.R() * 0.8 : look.R() * (h - ph);
      raggedPatch(kit.stone, put, dim(look.brick, 0.95 + look.R() * 0.1), { u, y, width: pw, height: ph });
    }
  }
  // The openings of one face of a block: a door (front face, ground floor), a shop, windows that grow toward the top, beam ends.
  function faceOpenings(kit, put, len, height, n, look, options) {
    const random = look.R,
      dress = options.dress,
      storeyHeight = height / n,
      nc = baysOf(len),
      pitch = len / nc;
    for (let i = 0; i < n; i++) {
      const y0 = i * storeyHeight;
      if (options.hidden > y0 + storeyHeight - 0.4) continue;
      if (i > 0 && options.beams) beamEnds(kit, put, len, y0 - 0.32, look.timber, random);
      for (let k = 0; k < nc; k++) {
        const u = (k + 0.5 - nc / 2) * pitch;
        if (i === 0 && k === options.doorK) {
          courtyardDoor(kit, put, u, {
            ...look,
            w: options.loadingBay ? Math.min(2.5, pitch - 0.65) : undefined,
            benches: !options.loadingBay && random() < 0.55,
            lamp: random() < 0.35 ? WARM[0] : null,
          });
          continue;
        }
        if (options.loadingBay && i === n - 1 && k === options.doorK) {
          // Shuttered loft opening and a short hoist over the door: clear ground for unloading.
          const width = Math.min(2.1, pitch - 0.7);
          put(kit.glass, shapes.quad, dim(look.timber, 0.35), u, y0 + 0.18, 0.035, width, 1.85, 1);
          for (const side of [-1, 1]) {
            put(
              kit.wood,
              shapes.boxF,
              dim(look.timber, side < 0 ? 0.92 : 1.04),
              u + side * width * 0.25,
              y0 + 0.22,
              0.09,
              width * 0.48,
              1.75,
              0.12,
            );
          }
          put(kit.stone, shapes.boxF, look.sill, u, y0 + 0.05, 0.16, width + 0.3, 0.16, 0.34);
          put(kit.wood, shapes.box, look.timber, u, y0 + 2.12, 0.47, 0.22, 0.27, 1.38);
          put(kit.wood, shapes.cyl6, look.timber, u, y0 + 1.97, 1.02, 0.23, 0.12, 0.23, 0, 0, Math.PI / 2);
          continue;
        }
        if (i === 0 && options.shopK === k) {
          shopFront(kit, put, u, Math.min(pitch - 0.6, 2.8), { ...look, lit: random() < 0.5 });
          continue;
        }
        if (options.hidden > y0 + 1.2) continue;
        if (i === 0 && !options.side && options.doorK >= 0 && !options.loadingBay)
          doorstep(kit, dress, put, { bay: k, u, width: pitch - 0.4, timber: look.timber, dry: true, found: options.found });
        // each window's choices are its own rolls (window-dress.js), which the house's far version paints the same
        const ground = i === 0,
          face = put.face,
          skip = ground ? 0.45 : options.side ? 0.45 : 0.15;
        if (dress.under(face, i, k, SALT.skip, skip)) continue;
        const ww = ground ? 0.45 + dress.fraction(face, i, k, SALT.width) * 0.2 : 0.6 + dress.fraction(face, i, k, SALT.width) * 0.35,
          wh = ground
            ? 0.55 + dress.fraction(face, i, k, SALT.height) * 0.2
            : Math.min(storeyHeight - 1.2, 0.9 + dress.fraction(face, i, k, SALT.height) * 0.5),
          yy = y0 + (ground ? storeyHeight - 1.05 - wh * 0.4 : 0.95);
        courtyardWindow(kit, put, u, yy, ww, wh, {
          ...look,
          lit: dress.under(face, i, k, SALT.lit, look.litP) ? WARM[(dress.fraction(face, i, k, SALT.warm) * 3) | 0] : null,
          screen: !ground && dress.under(face, i, k, SALT.screen, options.screens),
          bars: ground && dress.under(face, i, k, SALT.bars, 0.6),
          shut: !ground && look.shut && dress.under(face, i, k, SALT.shut, 0.5) ? look.shut : null,
        });
      }
    }
  }

  // A rectangular block of the house: its walls, plinth, openings on its open faces and render loss. `cover`: how high a
  // neighbour covers each face (front, back, +x, -x); `door`: the face and bay of its door, if it has one.
  function block(kit, look, x, z, width, depth, height, n, options) {
    const fd = options.found || 0;
    kit.stone.box(x, -2.4 - fd, z, width + 0.24, 2.4 + fd + 0.45, depth + 0.24, dim(look.sill, 0.9)); // a plinth of fired brick against the damp
    (options.bare ? kit.stone : kit.wall).box(x, 0, z, width, height, depth, options.bare ? look.brick : look.render);
    kit.wall.box(x, height, z, width - 0.5, 0.06, depth - 0.5, dim(options.bare ? look.brick : look.render, 0.9)); // the roof's skin of mud plaster, rolled smooth
    const faces = blockFaces(x, z, width, depth),
      rolls = windowDress(dressKey(look.house.seed, options.part));
    if (!options.bare)
      cornerWear(kit.stone, rolls, {
        x,
        z,
        w: width,
        d: depth,
        y0: 0.45,
        y1: height,
        color: look.brick,
        party: options.cover.slice(1),
      });
    for (let face = 0; face < 4; face++) {
      const hidden = options.cover[face];
      if (hidden > height - 0.4) continue;
      const len = face < 2 ? width : depth;
      faceOpenings(kit, faces[face], len, height, n, options.bare ? { ...look, render: look.brick } : look, {
        hidden,
        side: face > 1,
        beams: face < 2 === width >= depth, // the floor beams span the shorter way: their ends show on the long faces
        found: options.found,
        loadingBay: options.loadingBay && face === options.doorFace,
        doorK: face === options.doorFace ? options.doorK % baysOf(len) : -1,
        shopK: face === options.doorFace && options.shop ? (options.doorK + 1) % baysOf(len) : -1,
        screens: options.screens,
        dress: rolls,
      });
      if (!options.bare) renderLoss(kit, faces[face], len, height, look, options.worn);
    }
    return faces;
  }

  // A block of six faces about the house's middle (a spec's `hex`), `w` across from face to face, the front (face 0, +z) first and
  // the rest round it toward +x: each face's walls, plinth, openings and stains are laid as a block's are, in a frame turned to that
  // face; the roof's skin is one hexagonal slab. A sixth of a turn, in radians, from one face to the next.
  const HEX_TURN = TAU / 6,
    HEX_WALL = 0.9, // metres: the walls' thickness, which the faces' slabs overlap by inside the corners
    HEX_PLINTH_OUT = 0.12, // how far the plinth stands out from the wall
    HEX_STAINS = 3; // runs of the smoke's grime down each face from under the parapet
  function hexBlock(kit, look, width, height, n, options) {
    const ap = width / 2,
      side = width / Math.sqrt(3), // the length of a face, which is also the radius to a corner
      footing = options.found || 0,
      col = options.bare ? look.brick : look.render,
      body = options.bare ? kit.stone : kit.wall,
      plinth = (ap + HEX_PLINTH_OUT) / ap;
    kit.wall.add(shapes.cyl6, dim(col, 0.9), TRS(0, height, 0, side * 2 - 0.5, 0.06, side * 2 - 0.5, Math.PI / 6)); // the roof's skin, its flats on the faces
    for (let face = 0; face < 6; face++) {
      kitPush(0, 0, 0, face * HEX_TURN);
      const put = facePut(0, side / 2, ap);
      put(
        kit.stone,
        shapes.box,
        dim(look.sill, 0.9),
        0,
        -2.4 - footing,
        HEX_PLINTH_OUT - HEX_WALL / 2,
        side * plinth,
        2.4 + footing + 0.45,
        HEX_WALL,
      );
      put(body, shapes.box, col, 0, 0, -HEX_WALL / 2, side, height, HEX_WALL);
      faceOpenings(kit, put, side, height, n, options.bare ? { ...look, render: look.brick } : look, {
        hidden: 0,
        side: face > 0,
        beams: false, // a tower of stone carries its floors inside its walls
        doorK: face === 0 ? options.doorK % baysOf(side) : -1,
        shopK: -1,
        screens: options.screens,
        dress: windowDress(dressKey(look.house.seed, face)),
      });
      if (!options.bare) renderLoss(kit, put, side, height, look, options.worn);
      for (let k = 0; k < HEX_STAINS; k++) {
        const u = (look.R() - 0.5) * (side - 1.2);
        kitStain(kit, put, {
          u,
          top: height - 0.05,
          width: 0.6 + look.R() * 0.8,
          height: height * (0.3 + 0.5 * look.R()),
          seed: u * 0.37 + face * 0.19 + height * 0.07,
        });
      }
      kitPop();
    }
  }
  // The parapet round a hexagonal block's roof (hexBlock): a face's run of wall and coping, and its merlons where it is crenellated.
  function hexParapet(kit, width, height, col, crenel) {
    const ap = width / 2,
      side = width / Math.sqrt(3),
      t = PARAPET.t;
    for (let f = 0; f < 6; f++) {
      kitPush(0, 0, 0, f * HEX_TURN);
      const put = facePut(0, side / 2, ap);
      put(kit.wall, shapes.boxFootless, col, 0, height, -t / 2, side, PARAPET.h, t);
      put(kit.wall, kit.lean ? shapes.boxFootless : shapes.box, dim(col, 1.06), 0, height + PARAPET.h, -t / 2, side + 0.06, 0.07, t + 0.06);
      if (crenel) {
        const top = height + PARAPET.h,
          m = Math.max(1, Math.floor(side / MERLON.step));
        for (let k = 0; k < m; k++) {
          const u = (k + 0.5 - m / 2) * (side / m);
          put(kit.wall, shapes.boxFootless, col, u, top + MERLON.at, -t / 2, MERLON.w, MERLON.h, t);
          put(kit.wall, shapes.boxFootless, col, u, top + MERLON.capAt, -t / 2, MERLON.cap, MERLON.capH, t * 0.7);
        }
      }
      kitPop();
    }
  }

  // A buttress of mud brick leaning on a face, wide at its foot.
  function buttress(kit, put, u, h, col) {
    put(kit.wall, shapes.box, dim(col, 0.96), u, -0.4, 0.42, 0.85, h * 0.7 + 0.4, 0.9, 0, -0.09);
    put(kit.wall, shapes.box, dim(col, 1.02), u, -0.4, 0.62, 1.05, 1.1, 1.3);
  }

  // A stair of mud brick climbing a side face to the roof, each step solid to the ground, with a low wall along its outer edge.
  function outsideStair(kit, put, len, h, col) {
    const rise = 0.27,
      run = 0.31,
      n = Math.round(h / rise),
      u0 = -len / 2 + 0.5;
    if (n * run > len - 0.8) return false;
    for (let i = 0; i < n; i++)
      put(kit.wall, shapes.box, dim(col, 0.97 + (i % 3) * 0.015), u0 + (i + 0.5) * run, -0.3, 0.5, run + 0.01, (i + 1) * rise + 0.3, 1.0);
    const L = n * run,
      a = Math.atan2(n * rise, L);
    put(kit.wall, shapes.box, dim(col, 1.03), u0 + L / 2, (n * rise) / 2 + 0.15, 1.0, Math.hypot(L, n * rise), 0.5, 0.18, a);
    return true;
  }

  // Inside a court: an arcade along its far side (piers carrying arches over a shaded walk), windows and doors onto it, and
  // a paved floor with a drain.
  function courtInside(kit, look, courtWidth, courtDepth, height, n) {
    // the inner walls, each facing into the court: its far side, its near side, its +x side and its -x side
    const faces = [
        facePut(0, courtWidth / 2, -courtDepth / 2),
        facePut(1, courtWidth / 2, -courtDepth / 2),
        facePut(3, -courtWidth / 2, courtDepth / 2),
        facePut(2, -courtWidth / 2, courtDepth / 2),
      ],
      storeyHeight = height / n,
      random = look.R;
    kit.stone.box(0, -0.05, 0, courtWidth, 0.1, courtDepth, dim(look.sill, 0.85)); // its floor of fired brick
    for (let f = 0; f < 4; f++) {
      const put = faces[f],
        len = f < 2 ? courtWidth : courtDepth,
        nc = Math.max(1, Math.floor(len / 2.6));
      for (let i = 0; i < n; i++)
        for (let k = 0; k < nc; k++) {
          const u = (k + 0.5 - nc / 2) * (len / nc);
          if (i === 0 && k === 0 && f === 1) courtyardDoor(kit, put, u, { ...look, w: 1.1, h: 2.2, benches: false, lamp: null });
          else if (random() < 0.7)
            courtyardWindow(kit, put, u, i * storeyHeight + 1.0, 0.6, Math.min(1.1, storeyHeight - 1.3), {
              ...look,
              lit: random() < look.litP ? WARM[1] : null,
              screen: i > 0 && random() < 0.5,
              dry: true,
            });
        }
    }
    const put = faces[0],
      nb = Math.max(2, Math.round(courtWidth / 2.4)),
      bay = courtWidth / nb;
    for (let k = 0; k <= nb; k++) put(kit.wall, shapes.box, look.render, (k - nb / 2) * bay, 0, 1.4, 0.45, storeyHeight - 0.3, 0.45);
    for (let k = 0; k < nb; k++) {
      const u = (k + 0.5 - nb / 2) * bay;
      for (let q = 0; q < 7; q++) {
        const a = (Math.PI * (q + 0.5)) / 7,
          r = bay / 2 - 0.2;
        put(
          kit.wall,
          shapes.box,
          dim(look.render, 1.04),
          u + r * Math.cos(a),
          storeyHeight - 0.3 - r * 0.7 + r * Math.sin(a) * 0.7,
          1.4,
          (r * Math.PI) / 7 + 0.05,
          0.22,
          0.42,
          a - Math.PI / 2,
        );
      }
    }
    put(kit.wall, shapes.box, look.render, 0, storeyHeight - 0.3, 1.4, courtWidth, 0.4, 0.5);
    put(kit.wood, shapes.box, look.timber, 0, storeyHeight + 0.08, 0.83, courtWidth, 0.08, 1.76); // the walk's roof
    if (random() < 0.5) lantern(kit, put, -courtWidth * 0.25, storeyHeight - 1.4, WARM[0]);
  }

  return {
    ...roof,
    block,
    buttress,
    courtInside,
    hexBlock,
    hexParapet,
    houseLook,
    outsideStair,
    parapet: parts.parapet,
    waterJar: parts.waterJar,
    wingCover: courtCover,
  };
}
