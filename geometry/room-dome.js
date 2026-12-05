/**
 * A dome seen from under it, and the flat ceiling round its drum: coffered panels between ribs that stand proud of them, round-
 * headed windows of glass in the drum, and an open eye at the crown under a glazed lantern. Its windows and its eye are
 * openings of the room's baked light.
 * @module
 */

import { dim } from '../math/color.js';
import { createHash } from '../math/random.js';
import { C, createUnitShapes } from './primitives.js';
import { panel, put, shape } from './room-frame.js';

const DOME_PLASTER = 0xd4c8ae,
  DOME_RIB = 0xc0b090,
  CEILING_PLASTER = 0xd8ccb4,
  EYE = 0.42, // radians from the crown down that are left open: the dome's eye
  DRUM_GLASS = [0.9, 0.9, 0.86],
  LANTERN_GLASS = [0.95, 0.95, 0.9];

/**
 * Makes a room's dome builders.
 * @param {object} [options]
 * @param {object} [options.shapes] - The unit shapes (`createUnitShapes`).
 * @param {(i: number, j: number, salt: number) => number} [options.hash] - A hash in [0, 1), which gives each coffer its tone.
 * @param {Function} options.tiles - The tiling of the room's surfaces (`createRoomSurfaces`), which lays the ceiling round the drum.
 * @returns {{ dome: Function, ceilingRound: Function }}
 */
export function createRoomDome({ shapes: U = createUnitShapes(), hash = createHash(), tiles }) {
  /**
   * A dome round (x, z) with radius r, springing at height y + drum from a drum `drum` metres high.
   * @param {object} [o] - `tone` and `rib` (sRGB hex), `rings` of coffers (6), `segs` round it (24), `windows` (every n'th bay
   * of the drum has one; none if not given), `gb` (the builder: plaster unless given).
   * @returns {number} The height of the lantern's top over the room's floor, metres.
   */
  function dome(R, x, z, r, y, drum, o = {}) {
    const gb = o.gb ?? R.B.plaster,
      tone = C(o.tone ?? DOME_PLASTER),
      rib = C(o.rib ?? DOME_RIB),
      rings = o.rings ?? 6,
      segs = o.segs ?? 24,
      dTh = (2 * Math.PI) / segs,
      dPh = (Math.PI / 2 - EYE) / rings,
      spring = y + drum;
    for (let j = 0; j < segs; j++) {
      const th = (j + 0.5) * dTh,
        c = Math.cos(th),
        s = Math.sin(th),
        chord = 2 * r * Math.sin(dTh / 2);
      // the drum: a bay of wall between pilasters, every n'th with a round-headed window
      const win = o.windows && j % o.windows === 0;
      panel(gb, R, x + c * (r + 0.15), y, z + s * (r + 0.15), chord, win ? 0.6 : drum, 0.3, dim(tone, 0.95), th, 0);
      if (win) {
        const winH = drum - 0.95;
        panel(gb, R, x + c * (r + 0.15), y + drum - 0.35, z + s * (r + 0.15), chord, 0.35, 0.3, dim(tone, 0.95), th, 0);
        for (const side of [-1, 1])
          panel(
            gb,
            R,
            x + c * (r + 0.15) - s * side * chord * 0.38,
            y + 0.6,
            z + s * (r + 0.15) + c * side * chord * 0.38,
            chord * 0.24,
            winH,
            0.3,
            dim(tone, 0.95),
            th,
            0,
          );
        panel(R.B.glass, R, x + c * (r + 0.25), y + 0.6, z + s * (r + 0.25), chord * 0.54, winH, 0.04, DRUM_GLASS, th, 0);
        if (winH > 0.15) {
          R.windows.push({
            x: R.O.x + x + c * r,
            y: y + 0.6 + winH * 0.5,
            z: R.O.z + z + s * r,
            w: chord * 0.54,
            h: winH,
            nx: -c,
            ny: 0,
            nz: -s,
            weight: 0.85,
          });
        }
      }
      // a pilaster
      panel(
        gb,
        R,
        x + Math.cos(th - dTh / 2) * (r - 0.05),
        y,
        z + Math.sin(th - dTh / 2) * (r - 0.05),
        0.22,
        drum,
        0.16,
        rib,
        th - dTh / 2,
        0,
      );
      // the coffers, ring by ring up to the eye, and the rib between this bay and the next
      for (let i = 0; i < rings; i++) {
        const ph = i * dPh,
          rr = r * Math.cos(ph),
          yy = spring + r * Math.sin(ph),
          wide = 2 * r * Math.cos(ph + dPh / 2) * Math.sin(dTh / 2),
          k = hash(i, j, 6701);
        panel(
          gb,
          R,
          x + c * (rr + 0.12),
          yy,
          z + s * (rr + 0.12),
          wide + 0.02,
          r * dPh + 0.02,
          0.12,
          dim(tone, 0.9 + 0.08 * k - 0.04 * i),
          th,
          ph,
        );
        panel(gb, R, x + c * rr, yy, z + s * rr, wide * 0.98, 0.14, 0.22, rib, th, ph); // the ring rib at the coffer's foot
        const re = rr - 0.06;
        panel(gb, R, x + Math.cos(th - dTh / 2) * re, yy, z + Math.sin(th - dTh / 2) * re, 0.14, r * dPh, 0.22, rib, th - dTh / 2, ph);
      }
    }
    // the eye's ring, and the lantern's glass over it, lit by the sky
    const top = spring + r * Math.sin(Math.PI / 2 - EYE),
      eyeR = r * Math.cos(Math.PI / 2 - EYE);
    shape(gb, R, U.cyl16, rib, x, top - 0.1, z, 2 * eyeR + 0.3, 0.25, 2 * eyeR + 0.3);
    shape(R.B.glass, R, U.cyl16, LANTERN_GLASS, x, top + 0.9, z, 2 * eyeR + 0.2, 0.05, 2 * eyeR + 0.2);
    for (let j = 0; j < 8; j++) {
      const th = (j / 8) * Math.PI * 2;
      put(gb, R, x + Math.cos(th) * eyeR, top + 0.1, z + Math.sin(th) * eyeR, 0.12, 0.8, 0.12, rib);
    }
    R.windows.push({
      x: R.O.x + x,
      y: top,
      z: R.O.z + z,
      w: eyeR * 1.75,
      h: eyeR * 1.75,
      nx: 0,
      ny: -1,
      nz: 0,
      weight: 1,
    });
    if (top + 0.9 > R.maxTopY) R.maxTopY = top + 0.9;
    return top + 0.9;
  }

  /**
   * A flat plaster ceiling at height h over a rectangle, with a round opening of radius r about (x, z) for a dome's drum and a
   * moulded ring round its edge; `tone` its sRGB hex.
   */
  function ceilingRound(R, x0, x1, z0, z1, h, x, z, r, tone = CEILING_PLASTER) {
    if (h > R.maxTopY) R.maxTopY = h;
    tiles(
      R,
      R.B.plaster,
      x0,
      x1,
      z0,
      z1,
      h + 0.05,
      0.5,
      (i, j) => {
        const px = x0 + (i + 0.5) * 0.5 - x,
          pz = z0 + (j + 0.5) * 0.5 - z;
        return Math.hypot(px, pz) < r + 0.1 ? null : tone;
      },
      { joint: 0 },
    );
    for (let j = 0; j < 32; j++) {
      const th = ((j + 0.5) / 32) * Math.PI * 2;
      panel(
        R.B.plaster,
        R,
        x + Math.cos(th) * (r + 0.1),
        h - 0.3,
        z + Math.sin(th) * (r + 0.1),
        2 * (r + 0.1) * Math.sin(Math.PI / 32) + 0.02,
        0.35,
        0.3,
        dim(C(tone), 0.94),
        th,
        0,
      );
    }
  }

  return { dome, ceilingRound };
}
