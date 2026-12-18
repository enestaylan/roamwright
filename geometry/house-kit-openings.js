// The openings of a house kit's walls: windows (and which lit ones throw light on the street), doors, shop fronts; a barrel
// by a wall. Worker-safe.
import * as THREE from 'three';
import { dim } from '../math/color.js';
import { pickR } from '../math/random.js';
import { C } from './primitives.js';
import { kitStain } from './house-kit-marks.js';
import { DRESS_SALT as SALT } from './window-dress.js';

const GLOW_SILL = 2.6; // a lit window standing no higher than this above the street throws its light on the paving
// A lit window's lamplight: its warm colour with the green set to one of LIT_STEPS steps (0 <= pick < 1). The glass reads the step
// back from green over red, which the dimmer pane below the sill keeps, and lights the window when the clock's share of lit
// windows passes it, so the windows of a street come on one by one at dusk and some go dark late at night.
// A lamp seen through an open doorway (`door`) takes the steps below a window's, which the glass reads as a doorway: by day it is
// dark and dull as any doorway, where a window's pane is glass with the sky in it.
const LIT_STEPS = 11,
  LIT_G = [0.55, 0.025]; // the first step's green over red, and the step between two
// An arched window's head: a half-round over the square-headed lights, as wide as the window. A window keeps its square head
// where less than ARCH_MIN_LIGHT metres of light would stand under the arch's springing.
const ARCH_MIN_LIGHT = 0.5,
  ARCH_SEGMENTS = 6,
  ARCH_INNER = 0.8; // the inner edge of an arch's ring, a share of its outer radius
// A window's glazing bar (mullion and transom), metres wide; the share of its light a drawn curtain's valance covers at its head.
const BAR = 0.045,
  VALANCE = 0.14;
// How far out from the wall a glazing bar's stand-in in the shell stands: inside the near bar's box (0.015..0.085), and far enough in
// front of the glass (0.035) that the glass's depth offset does not hide it within the middle distance's reach.
const BAR_STAND_IN = 0.08;
// The light a curtain's plain stand-in in the shell (kitWindow) is given over its cloth's folds' mean: the cloth program draws its
// folds lighter than the wood program draws the same colour (at 200 m by day a curtain's luma ~25 near, ~18 for its stand-in at
// 1), so the stand-in is lifted to read as the near cloth from the middle distance.
const SHELL_CLOTH = 1.35;
// The arch's glass: a half disc of radius 0.5 on its diameter, facing +z.
const ARCH_GLASS = new THREE.CircleGeometry(0.5, ARCH_SEGMENTS, 0, Math.PI);
// The arch's ring (a frame's head, or a stone arch): half an annulus of outer radius 0.5 on its springing line, z from -0.5 to
// 0.5 as a box's; its front and its outer and inner faces, no back.
const ARCH_RING = (() => {
  const pos = [],
    nor = [],
    at = (r, k, z) => [r * Math.cos((k * Math.PI) / ARCH_SEGMENTS), r * Math.sin((k * Math.PI) / ARCH_SEGMENTS), z],
    dir = (k, sg) => [sg * Math.cos((k * Math.PI) / ARCH_SEGMENTS), sg * Math.sin((k * Math.PI) / ARCH_SEGMENTS), 0],
    tri = (a, b, c, na, nb, nc) => {
      pos.push(...a, ...b, ...c);
      nor.push(...na, ...nb, ...nc);
    };
  const ro = 0.5,
    ri = 0.5 * ARCH_INNER,
    front = [0, 0, 1];
  for (let k = 0; k < ARCH_SEGMENTS; k++) {
    const [o0, o1, i0, i1] = [at(ro, k, 0.5), at(ro, k + 1, 0.5), at(ri, k, 0.5), at(ri, k + 1, 0.5)];
    tri(o0, o1, i1, front, front, front);
    tri(o0, i1, i0, front, front, front);
    const [ob0, ob1, ib0, ib1] = [at(ro, k, -0.5), at(ro, k + 1, -0.5), at(ri, k, -0.5), at(ri, k + 1, -0.5)];
    tri(o0, ob0, ob1, dir(k, 1), dir(k, 1), dir(k + 1, 1));
    tri(o0, ob1, o1, dir(k, 1), dir(k + 1, 1), dir(k + 1, 1));
    tri(i0, i1, ib1, dir(k, -1), dir(k + 1, -1), dir(k + 1, -1));
    tri(i0, ib1, ib0, dir(k, -1), dir(k + 1, -1), dir(k, -1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
})();
// The roll each of a window's choices takes when it has its own (kitWindow's o.pick), by the place-hash index it otherwise uses.
const PICK_SALT = {
  1: SALT.curtain,
  2: SALT.curtainWidth,
  3: SALT.cloth,
  4: SALT.inner,
  5: SALT.innerSide,
  9: SALT.litPick,
};

/**
 * A lit window's lamplight: `warm` with its green set to one of eleven steps, which the window glass's material reads back
 * (green over red) to light the window once the hour's share of lit windows passes it. A doorway's lamp takes the steps
 * below a window's.
 * @param {number[]} warm - The lamplight, linear [r, g, b].
 * @param {number} pick - 0 <= pick < 1: which step.
 * @param {boolean} [door=false] - Whether it is seen through an open doorway.
 * @returns {number[]} The colour to give the glass.
 */
export function litAt(warm, pick, door = false) {
  const k = Math.floor(pick * LIT_STEPS) - (door ? LIT_STEPS : 0);
  return [warm[0], warm[0] * (LIT_G[0] + LIT_G[1] * k), warm[2]];
}

/**
 * The openings of a house kit, bound to its shapes, frame and palette; each house kit makes its own, with its own list of
 * lit windows near the street.
 * @param {object} o
 * @param {object} o.U - The unit shapes (`createUnitShapes`).
 * @param {import('three').Matrix4} o.kitFrame - The kit's frame (`createKitFrame`).
 * @param {object} o.palette - The house palette (`HOUSE_PALETTE`'s keys).
 * @param {object} o.lump - A rounded lump geometry (`KIT_LUMP`).
 * @returns {object} `kitWindow(kit, put, u, y, w, h, o)`, a window in a wall (its glass, curtains or a shutter behind it, frame,
 * sill, stain, lintel, shutters, a flower box; with `o.arched`, a half-round head within its h, if h leaves light under
 * it); `kitDoor(kit, house, put, u, o)`, a door with panels, frame, steps and now and then a canopy; `kitBarrel(kit, put, u, out, scale, random)`; `kitShop(kit, house, put, u, w)`, a shop front with its awning;
 * `takeLitWindows(from)`, the lit windows low enough to light the street noted since the last call (each [x, z, facing x,
 * facing z, width]); `litWindowCount()`; `addLitWindows(windows, at)`, notes windows built elsewhere (a worker).
 */
export function createHouseKitOpenings({ U, kitFrame, palette, lump }) {
  const { windowLight: WARM, black: BLACK, drapes: DRAPES, indoors: INDOORS, folds: FOLDS, awnings: AWN } = palette,
    KBLOB = lump,
    FOLD_MEAN = FOLDS.reduce((sum, light) => sum + light, 0) / FOLDS.length;
  const litWindows = []; // such windows built since they were last taken: [x, z, the way it faces (x, z), width]
  function noteLitWindow(kit, put, u, y, ww) {
    const f = put.face,
      e = kitFrame.elements;
    if (f === undefined) return;
    const lx = f === 0 ? u : f === 1 ? -u : f === 2 ? put.halfWidth : -put.halfWidth,
      lz = f === 0 ? put.halfDepth : f === 1 ? -put.halfDepth : f === 2 ? -u : u,
      ox = f === 2 ? 1 : f === 3 ? -1 : 0,
      oz = f === 0 ? 1 : f === 1 ? -1 : 0;
    if (e[1] * lx + e[5] * y + e[9] * lz + e[13] - kit.glass.tv > GLOW_SILL) return;
    litWindows.push([
      e[0] * lx + e[4] * y + e[8] * lz + e[12],
      e[2] * lx + e[6] * y + e[10] * lz + e[14],
      e[0] * ox + e[8] * oz,
      e[2] * ox + e[10] * oz,
      ww,
    ]);
  }
  function takeLitWindows(from = 0) {
    return litWindows.splice(from);
  }
  const litWindowCount = () => litWindows.length;
  function addLitWindows(windows, at = litWindows.length) {
    litWindows.splice(Math.min(at, litWindows.length), 0, ...windows);
  }
  function kitWindow(kit, put, u, y, ww, oh, o) {
    const f = 0.09,
      fc = o.frame,
      ar = o.arched && oh - ww / 2 >= ARCH_MIN_LIGHT ? ww / 2 : 0, // the arch's radius, 0 for a square head
      wh = oh - ar; // the square-headed lights' height, under the arch's springing
    const s = u * 0.731 + y * 0.317 + (put.halfWidth || 0) * 0.113 + (put.face || 0) * 0.21,
      // a window of a house's body takes its choices from its own rolls (o.pick, window-dress.js), which its far version paints
      // too; any other from where it is
      h = o.pick
        ? k => o.pick(PICK_SALT[k])
        : k => {
            const v = Math.sin(s * 12.9898 + k * 78.233) * 43758.5453;
            return v - Math.floor(v);
          },
      lit = o.lit && litAt(o.lit, h(9));
    if (lit) noteLitWindow(kit, put, u, y, ww);
    // behind the glass each window its own: curtains drawn to the sides, an inner shutter half closed, a lit room darker below
    // the sill line. The glass is laid only where neither hangs, and where they hang the shell lays their plain stand-ins in its
    // plane (SHELL_CLOTH): a block built without its small parts (the middle distance) shows each window's curtains and shutter
    // as its near build and its far facade do, and near, the cloth and board in front cover them whole.
    const hung = !o.lite && ww > 0.5,
      curtained = hung && h(1) < 0.6,
      cw = curtained ? ww * (0.16 + 0.22 * h(2)) : 0, // each curtain's width
      inner = hung && !curtained && h(4) < 0.3 ? (h(5) < 0.5 ? -1 : 1) : 0, // the side an inner shutter closes, 0 for none
      gw = inner ? ww / 2 : ww - 2 * cw, // the light left open
      gu = u - (inner * ww) / 4,
      gh = curtained ? wh * (1 - VALANCE) : wh;
    put(kit.glass, U.quad, lit || BLACK, gu, y, 0.035, gw, gh, 1);
    if (ar) put(kit.glass, ARCH_GLASS, lit || BLACK, u, y + wh, 0.035, ww, ww, 1);
    if (curtained) {
      const col = DRAPES[(h(3) * DRAPES.length) | 0],
        fw = cw / FOLDS.length;
      // each drawn curtain hangs in folds, a strip to each, lit as a room's shade lights it (in front of the glass, far enough out
      // that the glass's depth offset cannot hide them at a slant)
      for (const sg of [-1, 1]) {
        const shade = INDOORS * (0.85 + 0.3 * h(4 + sg));
        for (let k = 0; k < FOLDS.length; k++)
          put(kit.cloth, U.quad, dim(col, shade * FOLDS[k]), u + sg * (ww / 2 - cw + (k + 0.5) * fw), y, 0.052, fw, wh, 1);
        put(kit.wood, U.quad, dim(col, shade * FOLD_MEAN * SHELL_CLOTH), u + sg * (ww / 2 - cw / 2), y, 0.035, cw, wh, 1);
      }
      put(kit.cloth, U.quad, dim(col, 0.8 * INDOORS), u, y + wh * (1 - VALANCE), 0.054, ww, wh * VALANCE, 1);
      put(kit.wood, U.quad, dim(col, 0.8 * INDOORS * SHELL_CLOTH), u, y + gh, 0.035, gw, wh * VALANCE, 1);
    } else if (inner) {
      put(kit.trim, U.quad, dim(o.frame, 0.7), u + (inner * ww) / 4, y, 0.052, ww / 2, wh, 1);
      put(kit.wood, U.quad, dim(o.frame, 0.7), u + (inner * ww) / 4, y, 0.035, ww / 2, wh, 1);
    }
    if (lit && hung)
      put(
        kit.glass,
        U.quad,
        lit.map(c => c * 0.3),
        gu,
        y,
        0.039,
        gw,
        wh * 0.3,
        1,
      );
    if (o.lite) {
      // backs and sides: the same window with a flat frame; its mullion belongs to the shell, as a body window's stand-in does
      for (const sg of [-1, 1]) put(kit.trim, U.quad, fc, u + sg * (ww / 2 + f / 2), y - f, 0.05, f, wh + f * 2, 1);
      put(kit.trim, U.quad, fc, u, y + wh, 0.05, ww, f, 1);
      put(kit.wood, U.quad, fc, u, y, 0.07, 0.05, wh, 1);
    } else {
      put(kit.trim, U.boxF, fc, u - ww / 2 - f / 2, y - f, 0.06, f, wh + f * 2, 0.12);
      put(kit.trim, U.boxF, fc, u + ww / 2 + f / 2, y - f, 0.06, f, wh + f * 2, 0.12);
      put(kit.trim, U.boxF, fc, u, y + wh, 0.06, ww, f, 0.12);
      put(kit.trim, U.boxF, fc, u, y, 0.05, BAR, wh, 0.07); // mullion
      put(kit.wood, U.quad, fc, u, y, BAR_STAND_IN, BAR, wh, 1); // and its stand-in in the shell, inside it near
      if (wh > 1.2) {
        put(kit.trim, U.boxF, fc, u, y + wh * 0.62, 0.05, ww, BAR, 0.07); // transom
        put(kit.wood, U.quad, fc, u, y + wh * 0.62, BAR_STAND_IN, ww, BAR, 1);
      }
    }
    if (ar) put(kit.trim, ARCH_RING, fc, u, y + wh, o.lite ? 0.05 : 0.06, ww + f * 2, ww + f * 2, o.lite ? 0.02 : 0.12); // the frame's head
    put(kit.stone, U.boxF, o.sill, u, y - f - 0.1, 0.11, ww + 0.36, 0.11, 0.22);
    if (put.face !== undefined && !o.dry)
      kitStain(
        kit,
        put,
        u,
        y - f - 0.1,
        ww + 0.34,
        Math.min(0.5 + wh * 0.45, o.drop ?? 0.62),
        u * 0.731 + y * 0.317 + put.halfWidth * 0.113 + put.face * 0.21,
      );
    if (o.lintel && ar)
      put(kit.stone, ARCH_RING, o.lintel, u, y + wh, 0.05, ww + 0.62, ww + 0.62, 0.1); // a stone arch
    else if (o.lintel) put(kit.stone, U.boxF, o.lintel, u, y + wh + f, 0.05, ww + 0.44, 0.2, 0.1);
    if (o.shut) {
      // shutters belong to a block's shell (wood), not its small parts: a house keeps them in the middle distance as near and far
      const sw = ww / 2 + 0.02;
      for (const sg of [-1, 1]) put(kit.wood, U.boxF, o.shut, u + sg * (ww / 2 + f + sw / 2), y, 0.03, sw, wh, 0.06);
    }
    if (o.box) {
      put(kit.trim, U.boxF, dim(fc, 0.8), u, y - 0.4, 0.2, ww + 0.1, 0.2, 0.26);
      for (let k = 0; k < 4; k++)
        put(kit.cloth, KBLOB, k % 2 ? [0.1, 0.22, 0.06] : o.box, u + ((k - 1.5) * ww) / 4, y - 0.12, 0.2, 0.3, 0.28, 0.3, k * 1.3);
    }
  }
  // A door in a wall: panels, a handle, and its frame of stone or timber. A caller that draws the door's choices with the rest
  // of its house's openings from the same stream (a round tower's: house-kit-forms.js's roundTowerOpenings) passes them drawn:
  // `o.colour` its leaf's colour and `o.canopy` whether it has a canopy, and the door draws nothing.
  function kitDoor(kit, house, put, u, o = {}) {
    const { R: rand, st } = house,
      dw = o.w ?? 0.95 + rand() * 0.2,
      dh = o.h ?? 2.1,
      sf = st.material === 'stone',
      SG = sf ? kit.stone : kit.trim,
      fc = sf ? house.trim : house.tim,
      dc = o.colour ?? C(st.door, 0.2, rand);
    put(kit.trim, U.boxF, dc, u, 0.1, 0.035, dw, dh, 0.07);
    for (const yy of [0.45, 1.7]) put(kit.trim, U.boxF, dim(dc, 0.7), u, yy, 0.085, dw - 0.08, 0.1, 0.03);
    put(kit.cloth, U.boxF, [0.3, 0.24, 0.08], u + dw * 0.33, 1.12, 0.09, 0.06, 0.14, 0.05);
    for (const sg of [-1, 1]) put(SG, U.boxF, fc, u + sg * (dw / 2 + 0.1), 0, 0.09, 0.2, dh + 0.3, 0.18);
    put(SG, U.boxF, fc, u, dh + 0.1, 0.1, dw + 0.56, 0.24, 0.2);
    put(kit.stone, U.box, house.plinth, u, -0.9, 0.42, dw + 0.8, 1.02, 0.84);
    put(kit.stone, U.box, house.plinth, u, -1.0, 0.95, dw + 1.2, 0.94, 0.5);
    if (o.canopy ?? rand() < 0.3) {
      put(kit.wood, U.box, house.tim, u, dh + 0.66, 0.5, dw + 0.9, 0.07, 1.05, 0, 0.32);
      for (const sg of [-1, 1]) put(kit.wood, U.box, house.tim, u + sg * (dw / 2 + 0.3), dh - 0.1, 0.06, 0.08, 0.8, 0.08, 0, 0.9);
    }
  }
  // A barrel standing by a wall.
  function kitBarrel(kit, put, u, out, s, rand) {
    put(kit.wood, U.cyl, C(0x5a4330, 0.15, rand), u, 0, out, 0.58 * s, 0.86 * s, 0.58 * s);
    put(kit.wood, U.cyl, C(0x4f3b2a, 0.1, rand), u, 0.2 * s, out, 0.64 * s, 0.46 * s, 0.64 * s);
    for (const yy of [0.15, 0.68]) put(kit.cloth, U.cyl, [0.02, 0.018, 0.016], u, yy * s, out, 0.65 * s, 0.05 * s, 0.65 * s);
  }
  function kitShop(kit, house, put, u, sw) {
    const { R: rand } = house,
      ac = C(pickR(rand, AWN), 0.1, rand),
      wc = C(0xd8cfb8, 0.06, rand);
    const warm = WARM[(rand() * 3) | 0]; // drawn even in a house where no light burns (litP 0), so every other house stays as it was
    kitWindow(kit, put, u, 0.85, sw, 1.55, { frame: house.frame, lit: house.litP === 0 ? null : warm, sill: house.trim });
    for (const q of [-0.25, 0.25]) put(kit.wood, U.boxF, house.frame, u + q * sw, 0.85, 0.05, 0.045, 1.55, 0.07);
    const aw = sw + 0.5,
      ns = 6;
    for (let q = 0; q < ns; q++)
      put(kit.cloth, U.box, q % 2 ? ac : wc, u + ((q + 0.5 - ns / 2) * aw) / ns, 2.62, 0.78, aw / ns, 0.035, 1.56, 0, 0.3);
    for (const sg of [-1, 1]) put(kit.wood, U.cyl6, house.tim, u + sg * (aw / 2 - 0.04), -0.3, 1.5, 0.07, 2.5, 0.07);
    put(kit.wood, U.box, C(0x7a6245, 0.18, rand), u - sw * 0.28, -0.1, 0.55, 0.62, 0.6, 0.62, 0, 0, 0);
    if (rand() < 0.6) put(kit.wood, U.box, C(0x6d583f, 0.18, rand), u - sw * 0.28 + 0.08, 0.5, 0.55, 0.46, 0.4, 0.46);
    kitBarrel(kit, put, u + sw * 0.3, 0.6, 1, rand);
    if (rand() < 0.7) {
      put(kit.wood, U.box, house.tim, u + aw / 2 + 0.3, 3.05, 0.5, 0.06, 0.06, 1.0);
      put(kit.wood, U.box, C(pickR(rand, AWN), 0.15, rand), u + aw / 2 + 0.3, 2.42, 0.62, 0.05, 0.56, 0.72);
    }
  }

  return { kitWindow, kitDoor, kitBarrel, kitShop, takeLitWindows, litWindowCount, addLitWindows };
}
