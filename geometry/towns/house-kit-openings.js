/**
 * The openings of a house kit's walls: windows (and which lit ones throw light on the street), doors, shop fronts; a barrel by a wall.
 * Worker-safe.
 * @module
 */

import * as THREE from 'three';
import { dim } from '../../math/numbers/color.js';
import { pickR } from '../../math/numbers/random.js';
import { C } from '../builder/primitives.js';
import { leafSpray } from './house-kit-doorstep.js';
import { shopAwning } from '../cloth/hung-cloth.js';
import { BARREL, buildFrom } from '../props/barrel-kind.js';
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
// A half-round shape drawn up to a lancet: each side the arc about the foot of the other, as wide as before.
function lancetOf(round) {
  const drawn = round.clone(),
    { position } = drawn.attributes;
  for (let i = 0; i < position.count; i++) {
    const out = Math.hypot(position.getX(i), position.getY(i));
    if (out > 1e-6) position.setY(i, 2 * out * Math.sqrt(Math.max(0, 1 - (Math.abs(position.getX(i) / out / 2) + 0.5) ** 2)));
  }
  return drawn;
}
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
// The heads a window may have, by what `arched` says: how high each is beside the window's breadth, its glass and its ring.
const HEADS = {
  round: { rise: 0.5, glass: ARCH_GLASS, ring: ARCH_RING },
  pointed: { rise: Math.sqrt(0.75), glass: lancetOf(ARCH_GLASS), ring: lancetOf(ARCH_RING) },
};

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
 * @returns {object} `kitWindow(kit, put, u, y, w, h, o)`, a window in a wall (its glass, curtains or a shutter behind it, frame,
 * sill, stain, lintel, shutters, a flower box; with `o.arched`, a half-round head (or, at 'pointed', a lancet's) within its h, if h leaves light under
 * it; with `o.bare`, nothing hung behind its glass); `kitDoor(kit, house, put, u, o)`, a door with panels, frame, steps and now and then a canopy; `kitBarrel(kit, put, u, out, scale, random)`; `kitShop(kit, house, put, u, w)`, a shop front with its awning;
 * `takeLitWindows(from)`, the lit windows low enough to light the street noted since the last call (each [x, z, facing x,
 * facing z, width]); `litWindowCount()`; `addLitWindows(windows, at)`, notes windows built elsewhere (a worker).
 */
export function createHouseKitOpenings({ U: shapes, kitFrame, palette }) {
  const { windowLight: WARM, black: BLACK, drapes: DRAPES, indoors: INDOORS, folds: FOLDS, awnings: AWN } = palette,
    FOLD_MEAN = FOLDS.reduce((sum, light) => sum + light, 0) / FOLDS.length;
  const litWindows = []; // such windows built since they were last taken: [x, z, the way it faces (x, z), width]
  function noteLitWindow(kit, put, u, y, width) {
    const f = put.face,
      elements = kitFrame.elements;
    if (f === undefined) return;
    const lx = f === 0 ? u : f === 1 ? -u : f === 2 ? put.halfWidth : -put.halfWidth,
      lz = f === 0 ? put.halfDepth : f === 1 ? -put.halfDepth : f === 2 ? -u : u,
      ox = f === 2 ? 1 : f === 3 ? -1 : 0,
      oz = f === 0 ? 1 : f === 1 ? -1 : 0;
    if (elements[1] * lx + elements[5] * y + elements[9] * lz + elements[13] - kit.glass.tv > GLOW_SILL) return;
    litWindows.push([
      elements[0] * lx + elements[4] * y + elements[8] * lz + elements[12],
      elements[2] * lx + elements[6] * y + elements[10] * lz + elements[14],
      elements[0] * ox + elements[8] * oz,
      elements[2] * ox + elements[10] * oz,
      width,
    ]);
  }
  function takeLitWindows(from = 0) {
    return litWindows.splice(from);
  }
  const litWindowCount = () => litWindows.length;
  function addLitWindows(windows, at = litWindows.length) {
    litWindows.splice(Math.min(at, litWindows.length), 0, ...windows);
  }
  // A window's curtains drawn to its sides, each in folds, and the valance over them; and in the shell their plain stand-ins.
  function drawnCurtains({ chance, curtainWidth, put, kit, u, width, y, lightsHeight, glassHeight, glassWidth }) {
    const col = DRAPES[(chance(3) * DRAPES.length) | 0],
      foldWidth = curtainWidth / FOLDS.length;
    // each drawn curtain hangs in folds, a strip to each, lit as a room's shade lights it (in front of the glass, far enough out
    // that the glass's depth offset cannot hide them at a slant)
    for (const side of [-1, 1]) {
      const shade = INDOORS * (0.85 + 0.3 * chance(4 + side));
      for (let k = 0; k < FOLDS.length; k++)
        put(
          kit.cloth,
          shapes.quad,
          dim(col, shade * FOLDS[k]),
          u + side * (width / 2 - curtainWidth + (k + 0.5) * foldWidth),
          y,
          0.052,
          foldWidth,
          lightsHeight,
          1,
        );
      put(
        kit.wood,
        shapes.quad,
        dim(col, shade * FOLD_MEAN * SHELL_CLOTH),
        u + side * (width / 2 - curtainWidth / 2),
        y,
        0.035,
        curtainWidth,
        lightsHeight,
        1,
      );
    }
    put(kit.cloth, shapes.quad, dim(col, 0.8 * INDOORS), u, y + lightsHeight * (1 - VALANCE), 0.054, width, lightsHeight * VALANCE, 1);
    put(kit.wood, shapes.quad, dim(col, 0.8 * INDOORS * SHELL_CLOTH), u, y + glassHeight, 0.035, glassWidth, lightsHeight * VALANCE, 1);
  }

  // The frame of a window on the front: its jambs and head, the mullion, and over a taller one a transom.
  function windowFrame({ put, kit, frameColour, u, width, frameWidth, y, lightsHeight }) {
    put(
      kit.trim,
      shapes.boxF,
      frameColour,
      u - width / 2 - frameWidth / 2,
      y - frameWidth,
      0.06,
      frameWidth,
      lightsHeight + frameWidth * 2,
      0.12,
    );
    put(
      kit.trim,
      shapes.boxF,
      frameColour,
      u + width / 2 + frameWidth / 2,
      y - frameWidth,
      0.06,
      frameWidth,
      lightsHeight + frameWidth * 2,
      0.12,
    );
    put(kit.trim, shapes.boxF, frameColour, u, y + lightsHeight, 0.06, width, frameWidth, 0.12);
    put(kit.trim, shapes.boxF, frameColour, u, y, 0.05, BAR, lightsHeight, 0.07); // mullion
    put(kit.wood, shapes.quad, frameColour, u, y, BAR_STAND_IN, BAR, lightsHeight, 1); // and its stand-in in the shell, inside it near
    if (lightsHeight > 1.2) {
      put(kit.trim, shapes.boxF, frameColour, u, y + lightsHeight * 0.62, 0.05, width, BAR, 0.07); // transom
      put(kit.wood, shapes.quad, frameColour, u, y + lightsHeight * 0.62, BAR_STAND_IN, width, BAR, 1);
    }
  }

  // The frame of a window on a back or a side: the same window, its frame flat; its mullion belongs to the shell, as a body window's
  // stand-in does.
  function flatFrame({ put, kit, frameColour, u, width, frameWidth, y, lightsHeight }) {
    // backs and sides: the same window with a flat frame; its mullion belongs to the shell, as a body window's stand-in does
    for (const sg of [-1, 1])
      put(
        kit.trim,
        shapes.quad,
        frameColour,
        u + sg * (width / 2 + frameWidth / 2),
        y - frameWidth,
        0.05,
        frameWidth,
        lightsHeight + frameWidth * 2,
        1,
      );
    put(kit.trim, shapes.quad, frameColour, u, y + lightsHeight, 0.05, width, frameWidth, 1);
    put(kit.wood, shapes.quad, frameColour, u, y, 0.07, 0.05, lightsHeight, 1);
  }

  function kitWindow(kit, put, u, y, width, openingHeight, options) {
    const frameWidth = 0.09,
      frameColour = options.frame,
      head = HEADS[options.arched === true ? 'round' : options.arched],
      archRise = head && openingHeight - width * head.rise >= ARCH_MIN_LIGHT ? width * head.rise : 0, // 0 for a square head
      lightsHeight = openingHeight - archRise; // the square-headed lights' height, under the arch's springing
    const s = u * 0.731 + y * 0.317 + (put.halfWidth || 0) * 0.113 + (put.face || 0) * 0.21,
      // a window of a house's body takes its choices from its own rolls (options.pick, window-dress.js), which its far version paints
      // too; any other from where it is
      own = k => {
        const v = Math.sin(s * 12.9898 + k * 78.233) * 43758.5453;
        return v - Math.floor(v);
      },
      chance = options.pick ? k => options.pick(PICK_SALT[k]) : own,
      lit = options.lit && litAt(options.lit, chance(9));
    if (lit) noteLitWindow(kit, put, u, y, width);
    // behind the glass each window its own: curtains drawn to the sides, an inner shutter half closed, a lit room darker below
    // the sill line. The glass is laid only where neither hangs, and where they hang the shell lays their plain stand-ins in its
    // plane (SHELL_CLOTH): a block built without its small parts (the middle distance) shows each window's curtains and shutter
    // as its near build and its far facade do, and near, the cloth and board in front cover them whole.
    const close = !options.lite && width > 0.5,
      hung = close && !options.bare,
      curtained = hung && chance(1) < 0.6,
      curtainWidth = curtained ? width * (0.16 + 0.22 * chance(2)) : 0, // each curtain's width
      inner = hung && !curtained && chance(4) < 0.3 ? (chance(5) < 0.5 ? -1 : 1) : 0, // the side an inner shutter closes, 0 for none
      glassWidth = inner ? width / 2 : width - 2 * curtainWidth, // the light left open
      glassU = u - (inner * width) / 4,
      glassHeight = curtained ? lightsHeight * (1 - VALANCE) : lightsHeight;
    put(kit.glass, shapes.quad, lit || BLACK, glassU, y, 0.035, glassWidth, glassHeight, 1);
    if (archRise) put(kit.glass, head.glass, lit || BLACK, u, y + lightsHeight, 0.035, width, width, 1);
    if (curtained) {
      drawnCurtains({ chance, curtainWidth, put, kit, u, width, y, lightsHeight, glassHeight, glassWidth });
    } else if (inner) {
      put(kit.trim, shapes.quad, dim(options.frame, 0.7), u + (inner * width) / 4, y, 0.052, width / 2, lightsHeight, 1);
      put(kit.wood, shapes.quad, dim(options.frame, 0.7), u + (inner * width) / 4, y, 0.035, width / 2, lightsHeight, 1);
    }
    if (lit && close)
      put(
        kit.glass,
        shapes.quad,
        lit.map(c => c * 0.3),
        glassU,
        y,
        0.039,
        glassWidth,
        lightsHeight * 0.3,
        1,
      );
    if (options.lite) {
      flatFrame({ put, kit, frameColour, u, width, frameWidth, y, lightsHeight });
    } else {
      windowFrame({ put, kit, frameColour, u, width, frameWidth, y, lightsHeight });
    }
    if (archRise)
      put(
        kit.trim,
        head.ring,
        frameColour,
        u,
        y + lightsHeight,
        options.lite ? 0.05 : 0.06,
        width + frameWidth * 2,
        width + frameWidth * 2,
        options.lite ? 0.02 : 0.12,
      ); // the frame's head
    put(kit.stone, shapes.boxF, options.sill, u, y - frameWidth - 0.1, 0.11, width + 0.36, 0.11, 0.22);
    if (put.face !== undefined && !options.dry)
      kitStain(kit, put, {
        u,
        top: y - frameWidth - 0.1,
        width: width + 0.34,
        height: Math.min(0.5 + lightsHeight * 0.45, options.drop ?? 0.62),
        seed: u * 0.731 + y * 0.317 + put.halfWidth * 0.113 + put.face * 0.21,
      });
    if (options.lintel && archRise)
      put(kit.stone, head.ring, options.lintel, u, y + lightsHeight, 0.05, width + 0.62, width + 0.62, 0.1); // a stone arch
    else if (options.lintel) put(kit.stone, shapes.boxF, options.lintel, u, y + lightsHeight + frameWidth, 0.05, width + 0.44, 0.2, 0.1);
    if (options.shut) {
      // shutters belong to a block's shell (wood), not its small parts: a house keeps them in the middle distance as near and far
      const sw = width / 2 + 0.02;
      for (const sg of [-1, 1])
        put(kit.wood, shapes.boxF, options.shut, u + sg * (width / 2 + frameWidth + sw / 2), y, 0.03, sw, lightsHeight, 0.06);
    }
    if (options.box) {
      put(kit.trim, shapes.boxF, dim(frameColour, 0.8), u, y - 0.4, 0.2, width + 0.1, 0.2, 0.26);
      for (let k = 0; k < 5; k++)
        leafSpray(
          kit.cloth,
          (across, up, out) => put.point(u + ((k - 2) * width) / 5 + across, y - 0.22 + up, 0.22 + out),
          0.15 + 0.08 * own(5 + k),
          { roll: i => own(11 + k * 48 + i), flower: options.box, blades: 6 },
        );
    }
  }
  // A door in a wall: panels, a handle, and its frame of stone or timber. A caller that draws the door's choices with the rest
  // of its house's openings from the same stream (a round tower's: house-kit-forms.js's roundTowerOpenings) passes them drawn:
  // `o.colour` its leaf's colour and `o.canopy` whether it has a canopy, and the door draws nothing.
  function kitDoor(kit, house, put, u, options = {}) {
    const { R: rand, st } = house,
      doorWidth = options.w ?? 0.95 + rand() * 0.2,
      doorHeight = options.h ?? 2.1,
      sf = st.material === 'stone',
      SG = sf ? kit.stone : kit.trim,
      fc = sf ? house.trim : house.tim,
      dc = options.colour ?? C(st.door, 0.2, rand);
    put(kit.trim, shapes.boxF, dc, u, 0.1, 0.035, doorWidth, doorHeight, 0.07);
    for (const yy of [0.45, 1.7]) put(kit.trim, shapes.boxF, dim(dc, 0.7), u, yy, 0.085, doorWidth - 0.08, 0.1, 0.03);
    put(kit.cloth, shapes.boxF, [0.3, 0.24, 0.08], u + doorWidth * 0.33, 1.12, 0.09, 0.06, 0.14, 0.05);
    for (const sg of [-1, 1]) put(SG, shapes.boxF, fc, u + sg * (doorWidth / 2 + 0.1), 0, 0.09, 0.2, doorHeight + 0.3, 0.18);
    put(SG, shapes.boxF, fc, u, doorHeight + 0.1, 0.1, doorWidth + 0.56, 0.24, 0.2);
    put(kit.stone, shapes.box, house.plinth, u, -0.9, 0.42, doorWidth + 0.8, 1.02, 0.84);
    put(kit.stone, shapes.box, house.plinth, u, -1.0, 0.95, doorWidth + 1.2, 0.94, 0.5);
    if (options.canopy ?? rand() < 0.3) {
      put(kit.wood, shapes.box, house.tim, u, doorHeight + 0.66, 0.5, doorWidth + 0.9, 0.07, 1.05, 0, 0.32);
      for (const sg of [-1, 1])
        put(kit.wood, shapes.box, house.tim, u + sg * (doorWidth / 2 + 0.3), doorHeight - 0.1, 0.06, 0.08, 0.8, 0.08, 0, 0.9);
    }
  }
  // A barrel standing by a wall.
  function kitBarrel(kit, put, u, out, s, rand) {
    const wood = C(0x5a4330, 0.15, rand),
      words = { wide: 0.64, high: 0.86, wood, seed: 1 + ((rand() * 1e6) | 0) };
    buildFrom(BARREL, kit, 'barrel', {
      ...words,
      size: s,
      hoops: [0.17, 0.79],
      hoop: 0.05,
      at: put.frame(u, 0, out),
      detail: kit.lean ? 2 : 1,
    });
  }
  function kitShop(kit, house, put, u, width) {
    const { R: rand } = house,
      ac = C(pickR(rand, AWN), 0.1, rand),
      wc = C(0xd8cfb8, 0.06, rand);
    const warm = WARM[(rand() * 3) | 0]; // drawn even in a house where no light burns (litP 0), so every other house stays as it was
    kitWindow(kit, put, u, 0.85, width, 1.55, { frame: house.frame, lit: house.litP === 0 ? null : warm, sill: house.trim });
    for (const q of [-0.25, 0.25]) put(kit.wood, shapes.boxF, house.frame, u + q * width, 0.85, 0.05, 0.045, 1.55, 0.07);
    const aw = width + 0.5;
    shopAwning(kit.cloth, put, u, aw, { wall: 2.86, front: 2.4, out: 1.53, stripes: 6, colors: [wc, ac] });
    for (const sg of [-1, 1]) put(kit.wood, shapes.cyl6, house.tim, u + sg * (aw / 2 - 0.04), -0.3, 1.5, 0.07, 2.5, 0.07);
    put(kit.wood, shapes.box, C(0x7a6245, 0.18, rand), u - width * 0.28, -0.1, 0.55, 0.62, 0.6, 0.62, 0, 0, 0);
    if (rand() < 0.6) put(kit.wood, shapes.box, C(0x6d583f, 0.18, rand), u - width * 0.28 + 0.08, 0.5, 0.55, 0.46, 0.4, 0.46);
    kitBarrel(kit, put, u + width * 0.3, 0.6, 1, rand);
    if (rand() < 0.7) {
      put(kit.wood, shapes.box, house.tim, u + aw / 2 + 0.3, 3.05, 0.5, 0.06, 0.06, 1.0);
      put(kit.wood, shapes.box, C(pickR(rand, AWN), 0.15, rand), u + aw / 2 + 0.3, 2.42, 0.62, 0.05, 0.56, 0.72);
    }
  }

  return { kitWindow, kitDoor, kitBarrel, kitShop, takeLitWindows, litWindowCount, addLitWindows };
}
