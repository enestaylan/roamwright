// What stands on a courtyard house's roof: a wind tower, a ribbed dome on its drum (or a built one, in a look of its town's), a
// room set back from the front, an open sleeping gallery, and the terrace's awning, washing, jars and pigeon cote. Worker-safe.
import { dim } from '../math/color.js';
import { pickR } from '../math/random.js';
import { TAU } from '../math/scalar.js';
import { C, TRS } from './primitives.js';
import { blockFaces } from './house-kit-courtyard-parts.js';
import { facePut } from './house-kit-frame.js';
import { DRESS_SALT, dressKey, ROOF_ROOM, windowDress } from './window-dress.js';

const RIBS = 12,
  DRUM = 0.75; // a dome's drum on a house; a palace's hall raises its dome higher
/** A wind tower's side, in metres. */
export const WIND_TOWER = 1.9;
/** A wind tower's height above its base when a house spec does not give one, in metres. */
export const WIND_TOWER_HEIGHT = 3.6;
const TOWER = WIND_TOWER;

/**
 * An open sleeping gallery's solid parts: a back wall of piers, two front piers and its finished roof, each handed to `box`.
 * The same parts serve a house built near and a town's far boxes, so the gallery's silhouette is the same at both.
 * @param {{x: number, z: number, w: number, h: number, d: number, cap: number[]}} g - The gallery: its middle, width, height
 * and depth on the roof (metres), and its roof's colour.
 * @param {number[]} render - The piers' colour.
 * @param {(x: number, y: number, z: number, w: number, h: number, d: number, colour: number[]) => void} box - Adds a box
 * standing on its foot.
 */
export function galleryParts(g, render, box) {
  const { x, z, w, h, d } = g,
    pier = 0.42,
    back = z - d / 2 + 0.32,
    front = z + d / 2 - 0.32;
  box(x, 0, back, w - 0.28, h + 0.12, pier, render);
  for (const side of [-1, 1]) box(x + side * ((w - pier) / 2 - 0.14), 0, front, pier, h + 0.12, pier, render);
  box(x, h + 0.12, z, w, 0.24, d, g.cap);
}

/**
 * What stands on a courtyard house's roof, bound to the kit's shapes, frame, palette and parts.
 * @param {object} o
 * @param {object} o.U - The unit shapes.
 * @param {Function} o.kitPush - The kit frame's push.
 * @param {Function} o.kitPop - The kit frame's pop.
 * @param {object} o.palette - The house palette.
 * @param {object} o.parts - The courtyard parts (`createCourtyardParts`).
 * @param {object} o.domes - The kit's domes (`createKitDome`): a ribbed dome's cap is theirs, and a built dome all theirs.
 * @returns {object} `windTower(kit, look, x, z, base, h)`; `ribbedDome(kit, look, x, z, y, r, colour, drum)`; `builtRoofDome(kit,
 * look, x, z, y, r, colour, drum, domeLook, stone)`, a built dome (house-kit-dome.js) in `domeLook` on the same drum, its drum
 * and collar of the house's render, under the same brass finial; `terrace(kit,
 * look, spec, avoid)`, the terrace's furniture kept clear of `avoid` ([x, z, half-width, half-depth] each); `roofRoom(kit, look,
 * up, h)`, a room [x, z, w, d, height] on the roof at h; `roofGallery(kit, g, h, render, timber)`. `look` is the house's look
 * (house-kit-courtyard.js).
 */
export function createCourtyardRoof({ U, kitPush, kitPop, palette, parts, domes }) {
  const WARM = palette.windowLight,
    { courtyardDoor, courtyardWindow, parapet, waterJar } = parts;
  // A wind tower: a square shaft standing over the roof, slotted at its head on all four sides to catch the breeze, capped.
  function windTower(kit, look, x, z, base, h = WIND_TOWER_HEIGHT) {
    const s = TOWER;
    kit.wall.box(x, base, z, s, h, s, look.render);
    const faces = blockFaces(x, z, s, s),
      top = base + h;
    for (const put of faces) {
      for (let k = 0; k < 3; k++) put(kit.glass, U.quad, [0, 0, 0], (k - 1) * 0.55, top - 1.5, 0.02, 0.32, 1.15, 1);
      for (let k = 0; k < 4; k++) put(kit.wall, U.boxF, dim(look.render, 1.03), (k - 1.5) * 0.55, top - 1.55, 0.06, 0.14, 1.25, 0.12); // fins between the slots
      put(kit.wood, U.boxF, look.timber, 0, top - 1.7, 0.08, s + 0.1, 0.12, 0.14);
    }
    kit.wall.box(x, top, z, s + 0.36, 0.18, s + 0.36, dim(look.render, 1.05));
    for (const [dx, dz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      kit.wall.box(x + (dx * s) / 2.4, top + 0.18, z + (dz * s) / 2.4, 0.36, 0.42, 0.36, look.render);
  }

  // A dome of radius r on a drum, over a room whose roof is at y: glazed tile or plaster, ribs running from its foot to its
  // crown, small lights round its drum, and a finial of brass.
  function ribbedDome(kit, look, x, z, y, r, col, drum = DRUM) {
    const lights = Math.max(8, Math.round(r * 2.4)),
      size = drum / DRUM;
    kit.wall.add(U.cyl16, dim(look.render, 1.02), TRS(x, y, z, r * 2.1, drum, r * 2.1));
    for (let q = 0; q < lights; q++) {
      const a = ((q + 0.5) * TAU) / lights;
      kitPush(x, 0, z, a);
      facePut(0, 0, r * 1.03)(
        kit.glass,
        U.quad,
        look.R() < look.litP ? WARM[1] : [0, 0, 0],
        0,
        y + 0.15 * size,
        0.02,
        0.22 * size,
        0.42 * size,
        1,
      );
      kitPop();
    }
    kit.wall.add(U.cyl16, dim(look.render, 1.07), TRS(x, y + drum, z, r * 2.2, 0.12, r * 2.2));
    const base = y + drum + 0.12,
      top = domes.domeCap(kit, x, z, base, r, col, { ribs: RIBS, ribColour: dim(col, col[2] > col[0] ? 1.35 : 1.08) });
    brassFinial(kit, look, x, z, top, 1);
  }

  // A finial of brass standing at y over (x, z): a stem, two balls and a spike, `size` times its usual height.
  function brassFinial(kit, look, x, z, y, size) {
    kit.cloth.add(U.cyl6, look.brass, TRS(x, y - 0.05, z, 0.14 * size, 0.5 * size, 0.14 * size));
    kit.cloth.add(U.sph, look.brass, TRS(x, y + 0.42 * size, z, 0.3 * size, 0.3 * size, 0.3 * size));
    kit.cloth.add(U.sph, look.brass, TRS(x, y + 0.7 * size, z, 0.2 * size, 0.2 * size, 0.2 * size));
    kit.cloth.add(U.cone6, look.brass, TRS(x, y + 0.8 * size, z, 0.08 * size, 0.7 * size, 0.08 * size));
  }

  // A built dome of radius r over a room whose roof is at y, in its town's look: the kit's built dome (its drum, collar, cap
  // and lantern) at (x, z), the drum and collar of the house's render as the ribbed dome's are, the finial its brass.
  function builtRoofDome(kit, look, x, z, y, r, col, drum = DRUM, domeLook, stone) {
    kitPush(x, 0, z);
    domes.builtDome(kit, look.house, null, {
      r,
      y,
      look: domeLook,
      colour: col,
      stone,
      drum,
      drumColour: dim(look.render, 1.02),
      drumSurface: 'wall',
      finial: (k, top, size) => brassFinial(k, look, 0, 0, top + 0.05, size),
    });
    kitPop();
  }

  // What lives on a roof terrace: an awning of cloth on poles, washing on a line, jars and a mat, here and there a pigeon cote.
  function terrace(kit, look, s, avoid) {
    const { w, d, h, shade } = s,
      shelter = s.gallery ?? shade,
      R = look.R,
      free = (x, z, r) => !avoid.some(a => Math.abs(x - a[0]) < a[2] + r && Math.abs(z - a[1]) < a[3] + r);
    if (shade || R() < look.awningP) {
      const aw = shade ? shade.w : Math.min(w - 1.4, 3 + R() * 2),
        ad = shade ? shade.d : Math.min(d - 1.4, 2.4 + R() * 1.6),
        ax = shade ? (shade.x ?? 0) : (R() - 0.5) * (w - aw - 1),
        az = shade ? shade.z : (R() - 0.5) * (d - ad - 1);
      if (shade || free(ax, az, Math.max(aw, ad) / 2)) {
        const cloth = shade?.col ?? C(pickR(R, look.awnings), 0.1, R);
        for (const [px, pz] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ])
          kit.wood.add(
            U.cyl6,
            look.timber,
            TRS(ax + (px * aw) / 2, h, az + (pz * ad) / 2, 0.08, shade ? 2.42 + aw * 0.02 : 2.3 + (pz > 0 ? 0 : 0.3), 0.08),
          );
        for (const sg of [-1, 1])
          kit.cloth.add(
            U.box,
            dim(cloth, sg > 0 ? 1 : 0.92),
            TRS(ax + (sg * aw) / 4, h + 2.42, az, aw / 2 + 0.05, 0.03, ad + 0.2, 0, 0, sg * 0.08),
          );
        kit.cloth.add(U.box, dim(cloth, 0.6), TRS(ax, h + 0.02, az, aw * 0.8, 0.03, ad * 0.7)); // a mat in its shade
        avoid.push([ax, az, aw / 2, ad / 2]);
      }
    }
    if (R() < 0.55) {
      const lz = (R() - 0.5) * (d - 2),
        lx0 = -w / 2 + 0.8,
        lx1 = w / 2 - 0.8;
      if (free(0, lz, 0.3) && (!shelter || Math.abs(lz - shelter.z) > shelter.d / 2 + 0.3)) {
        for (const x of [lx0, lx1]) kit.wood.add(U.cyl6, look.timber, TRS(x, h, lz, 0.06, 1.9, 0.06));
        kit.cloth.add(U.box, [0.03, 0.03, 0.03], TRS(0, h + 1.85, lz, lx1 - lx0, 0.02, 0.02));
        // many small pieces with gaps between them, so that no few broad cloths side by side read as a banner's bands
        const nl = 5 + ((R() * 5) | 0);
        for (let q = 0; q < nl; q++) {
          const cw = (0.45 + R() * 0.35) * Math.min(0.62, (lx1 - lx0) / nl),
            ch = 0.3 + R() * 0.45;
          kit.cloth.add(
            U.box,
            C(pickR(R, look.washing), 0.1, R),
            TRS(lx0 + ((q + 0.5) * (lx1 - lx0)) / nl, h + 1.85 - ch, lz, cw, ch, 0.03),
          );
        }
      }
    }
    const nj = (R() * 4) | 0;
    for (let q = 0; q < nj; q++) {
      const x = (R() - 0.5) * (w - 1.6),
        z = (R() - 0.5) * (d - 1.6);
      if (free(x, z, 0.4))
        waterJar(
          kit.cloth,
          (gb, geo, col, u, y, out, sx, sy, sz, rz, rx) => gb.add(geo, col, TRS(x + u, h + y, z + out, sx, sy, sz, 0, rx || 0, rz || 0)),
          0,
          0,
          0.7 + R() * 0.4,
          look.clay,
          R,
        );
    }
  }

  // A room on the roof, set back from the front: its walls, a door onto the terrace and a window, and a low parapet of its own.
  // Its windows' choices are its rolls (window-dress.js, the house's ROOF_ROOM part), which its far box paints the same.
  function roofRoom(kit, look, up, h) {
    const [x, z, w, d, rh] = up,
      dress = windowDress(dressKey(look.house.seed, ROOF_ROOM.part));
    kit.wall.box(x, h, z, w, rh, d, dim(look.render, 1.02));
    const faces = blockFaces(x, z, w, d);
    kitPush(0, h, 0);
    courtyardDoor(kit, faces[0], -w * 0.2, { ...look, w: 0.95, h: 2.0, benches: false, lamp: null });
    courtyardWindow(kit, faces[0], w * 0.25, 1.05, 0.55, 0.7, {
      ...look,
      lit: dress.under(0, 0, 0, DRESS_SALT.lit, look.litP) ? WARM[2] : null,
      screen: dress.under(0, 0, 0, DRESS_SALT.screen, ROOF_ROOM.screens),
      dry: true,
    });
    for (const f of [2, 3])
      if (!dress.under(f, 0, 0, DRESS_SALT.skip, ROOF_ROOM.sideSkip))
        courtyardWindow(kit, faces[f], 0, 1.1, 0.45, 0.6, { ...look, lit: null, dry: true });
    kitPop();
    kitPush(x, 0, z);
    parapet(kit, look.house, w, d, h + rh, { render: look.render, ph: 0.45, spoutFaces: [], faces, timber: look.timber });
    kitPop();
  }

  // The open sleeping gallery on a roof, its edge beam and the ends of its joists.
  function roofGallery(kit, g, h, render, timber) {
    galleryParts(g, render, (x, y, z, w, rh, d, col) => kit.wall.box(x, h + y, z, w, rh, d, col));
    // The edge beam and the exposed ends of the joists sit below the rolled roof.
    kit.wood.box(g.x, h + g.h - 0.18, g.z + g.d / 2 - 0.28, g.w - 0.28, 0.22, 0.3, timber);
    const joists = Math.ceil(g.w / 0.85);
    for (let i = 0; i < joists; i++)
      kit.wood.box(g.x + ((i + 0.5) / joists - 0.5) * (g.w - 0.35), h + g.h, g.z + g.d / 2 - 0.16, 0.18, 0.14, 0.38, timber);
  }

  return { builtRoofDome, ribbedDome, roofGallery, roofRoom, terrace, windTower };
}
