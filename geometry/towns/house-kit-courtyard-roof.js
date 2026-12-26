/**
 * What stands on a courtyard house's roof: a wind tower, a ribbed dome on its drum (or a built one, in a look of its town's), a room
 * set back from the front, an open sleeping gallery, and the terrace's awning, washing, jars and pigeon cote. Worker-safe.
 *
 * ```js
 * const [wall, cap] = [[0.42, 0.34, 0.24], [0.3, 0.24, 0.17]];
 * galleryParts({ x: 0, z: 0, w: 4, h: 2.4, d: 3, cap }, wall, (x, y, z, w, h, d, colour) => into.box(x, y, z, w, h, d, colour));
 * ```
 *
 * @level part
 * @need a sleeping gallery on a flat roof
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { pickR } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { C, TRS } from '../builder/primitives.js';
import { hungCloth, stretchedCanvas, washingCut, washingLine } from '../cloth/hung-cloth.js';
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
export function createCourtyardRoof({ U: shapes, kitPush, kitPop, palette, parts, domes }) {
  const WARM = palette.windowLight,
    { courtyardDoor, courtyardWindow, parapet, waterJar } = parts;
  // A wind tower: a square shaft standing over the roof, slotted at its head on all four sides to catch the breeze, capped.
  function windTower(kit, look, x, z, base, h = WIND_TOWER_HEIGHT) {
    const size = TOWER;
    kit.wall.box(x, base, z, size, h, size, look.render);
    const faces = blockFaces(x, z, size, size),
      top = base + h;
    for (const put of faces) {
      for (let k = 0; k < 3; k++) put(kit.glass, shapes.quad, [0, 0, 0], (k - 1) * 0.55, top - 1.5, 0.02, 0.32, 1.15, 1);
      for (let k = 0; k < 4; k++) put(kit.wall, shapes.boxF, dim(look.render, 1.03), (k - 1.5) * 0.55, top - 1.55, 0.06, 0.14, 1.25, 0.12); // fins between the slots
      put(kit.wood, shapes.boxF, look.timber, 0, top - 1.7, 0.08, size + 0.1, 0.12, 0.14);
    }
    kit.wall.box(x, top, z, size + 0.36, 0.18, size + 0.36, dim(look.render, 1.05));
    for (const [dx, dz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      kit.wall.box(x + (dx * size) / 2.4, top + 0.18, z + (dz * size) / 2.4, 0.36, 0.42, 0.36, look.render);
  }

  // A dome of radius r on a drum, over a room whose roof is at y: glazed tile or plaster, ribs running from its foot to its
  // crown, small lights round its drum, and a finial of brass.
  function ribbedDome(kit, look, x, z, y, radius, col, drum = DRUM) {
    const lights = Math.max(8, Math.round(radius * 2.4)),
      size = drum / DRUM;
    kit.wall.add(shapes.cyl16, dim(look.render, 1.02), TRS(x, y, z, radius * 2.1, drum, radius * 2.1));
    for (let q = 0; q < lights; q++) {
      const a = ((q + 0.5) * TAU) / lights;
      kitPush(x, 0, z, a);
      facePut(0, 0, radius * 1.03)(
        kit.glass,
        shapes.quad,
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
    kit.wall.add(shapes.cyl16, dim(look.render, 1.07), TRS(x, y + drum, z, radius * 2.2, 0.12, radius * 2.2));
    const base = y + drum + 0.12,
      top = domes.domeCap(kit, x, z, base, radius, col, { ribs: RIBS, ribColour: dim(col, col[2] > col[0] ? 1.35 : 1.08) });
    brassFinial(kit, look, x, z, top, 1);
  }

  // A finial of brass standing at y over (x, z): a stem, two balls and a spike, `size` times its usual height.
  function brassFinial(kit, look, x, z, y, size) {
    kit.cloth.add(shapes.cyl6, look.brass, TRS(x, y - 0.05, z, 0.14 * size, 0.5 * size, 0.14 * size));
    kit.cloth.add(shapes.sph, look.brass, TRS(x, y + 0.42 * size, z, 0.3 * size, 0.3 * size, 0.3 * size));
    kit.cloth.add(shapes.sph, look.brass, TRS(x, y + 0.7 * size, z, 0.2 * size, 0.2 * size, 0.2 * size));
    kit.cloth.add(shapes.cone6, look.brass, TRS(x, y + 0.8 * size, z, 0.08 * size, 0.7 * size, 0.08 * size));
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
    const { w: width, d: depth, h: height, shade } = s,
      shelter = s.gallery ?? shade,
      random = look.R,
      free = (x, z, r) => !avoid.some(a => Math.abs(x - a[0]) < a[2] + r && Math.abs(z - a[1]) < a[3] + r);
    if (shade || random() < look.awningP) {
      const awningWidth = shade ? shade.w : Math.min(width - 1.4, 3 + random() * 2),
        awningDepth = shade ? shade.d : Math.min(depth - 1.4, 2.4 + random() * 1.6),
        ax = shade ? (shade.x ?? 0) : (random() - 0.5) * (width - awningWidth - 1),
        az = shade ? shade.z : (random() - 0.5) * (depth - awningDepth - 1);
      if (shade || free(ax, az, Math.max(awningWidth, awningDepth) / 2)) {
        const cloth = shade?.col ?? C(pickR(random, look.awnings), 0.1, random);
        for (const [px, pz] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ])
          kit.wood.add(
            shapes.cyl6,
            look.timber,
            TRS(
              ax + (px * awningWidth) / 2,
              height,
              az + (pz * awningDepth) / 2,
              0.08,
              shade ? 2.42 + awningWidth * 0.02 : 2.3 + (pz > 0 ? 0 : 0.3),
              0.08,
            ),
          );
        const [left, right, front, back] = [
            ax - awningWidth / 2 - 0.05,
            ax + awningWidth / 2 + 0.05,
            az + awningDepth / 2 + 0.1,
            az - awningDepth / 2 - 0.1,
          ],
          high = height + 2.42 + awningWidth * 0.02;
        stretchedCanvas(kit.cloth, {
          corners: [
            [left, high - 0.12, front],
            [right, high - 0.12, front],
            [right, high + (shade ? 0 : 0.12), back],
            [left, high + (shade ? 0 : 0.12), back],
          ],
          color: (u, v) => dim(cloth, 0.93 + 0.1 * Math.abs(Math.sin(u * 7 + v))),
          nv: 5,
          sag: 0.05 + 0.035 * Math.min(awningWidth, awningDepth),
          give: 0.12,
        });
        kit.cloth.add(shapes.box, dim(cloth, 0.6), TRS(ax, height + 0.02, az, awningWidth * 0.8, 0.03, awningDepth * 0.7)); // a mat in its shade
        avoid.push([ax, az, awningWidth / 2, awningDepth / 2]);
      }
    }
    if (random() < 0.55) {
      const lz = (random() - 0.5) * (depth - 2),
        lx0 = -width / 2 + 0.8,
        lx1 = width / 2 - 0.8;
      if (free(0, lz, 0.3) && (!shelter || Math.abs(lz - shelter.z) > shelter.d / 2 + 0.3)) {
        for (const x of [lx0, lx1]) kit.wood.add(shapes.cyl6, look.timber, TRS(x, height, lz, 0.06, 1.9, 0.06));
        const line = washingLine(kit.cloth, [lx0, height + 1.87, lz], [lx1, height + 1.87, lz]);
        // many small pieces with gaps between them, so that no few broad cloths side by side read as a banner's bands
        const nl = 5 + ((random() * 5) | 0);
        for (let q = 0; q < nl; q++) {
          const cw = (0.45 + random() * 0.35) * Math.min(0.62, (lx1 - lx0) / nl),
            ch = 0.3 + random() * 0.45;
          const color = C(pickR(random, look.washing), 0.1, random);
          hungCloth(kit.cloth, {
            ...line((q + 0.5) / nl),
            w: cw,
            h: ch,
            color,
            cut: washingCut(cw, ch, (cw * 37.7 + ch * 11.3) % 1),
            seed: (cw * 91.7 + lz) % 1,
          });
        }
      }
    }
    const nj = (random() * 4) | 0;
    for (let q = 0; q < nj; q++) {
      const x = (random() - 0.5) * (width - 1.6),
        z = (random() - 0.5) * (depth - 1.6);
      if (free(x, z, 0.4))
        waterJar(
          kit.cloth,
          (gb, geo, col, u, y, out, sx, sy, sz, rz, rx) =>
            gb.add(geo, col, TRS(x + u, height + y, z + out, sx, sy, sz, 0, rx || 0, rz || 0)),
          0,
          0,
          0.7 + random() * 0.4,
          look.clay,
          random,
        );
    }
  }

  // A room on the roof, set back from the front: its walls, a door onto the terrace and a window, and a low parapet of its own.
  // Its windows' choices are its rolls (window-dress.js, the house's ROOF_ROOM part), which its far box paints the same.
  function roofRoom(kit, look, up, height) {
    const [x, z, width, depth, roomHeight] = up,
      dress = windowDress(dressKey(look.house.seed, ROOF_ROOM.part));
    kit.wall.box(x, height, z, width, roomHeight, depth, dim(look.render, 1.02));
    const faces = blockFaces(x, z, width, depth);
    kitPush(0, height, 0);
    courtyardDoor(kit, faces[0], -width * 0.2, { ...look, w: 0.95, h: 2.0, benches: false, lamp: null });
    courtyardWindow(kit, faces[0], width * 0.25, 1.05, 0.55, 0.7, {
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
    parapet(kit, look.house, width, depth, height + roomHeight, {
      render: look.render,
      ph: 0.45,
      spoutFaces: [],
      faces,
      timber: look.timber,
    });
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
