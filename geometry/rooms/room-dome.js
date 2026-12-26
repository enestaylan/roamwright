/**
 * A dome seen from under it, and the flat ceiling round its drum: coffered panels between ribs that stand proud of them, round-
 * headed windows of glass in the drum, and an open eye at the crown under a glazed lantern. Its windows and its eye are
 * openings of the room's baked light.
 *
 * @level part
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { createHash } from '../../math/numbers/random.js';
import { C, createUnitShapes } from '../builder/primitives.js';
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
export function createRoomDome({ shapes: unitShapes = createUnitShapes(), hash = createHash(), tiles }) {
  // The coffers of one bay, ring by ring up to the eye, and the rib between this bay and the next.
  function domeCoffers({ rings, dPh, radius, spring, dTh, j, builder, room, x, cos, z, sin, tone, angle, rib }) {
    for (let i = 0; i < rings; i++) {
      const elevation = i * dPh,
        ringRadius = radius * Math.cos(elevation),
        ringY = spring + radius * Math.sin(elevation),
        wide = 2 * radius * Math.cos(elevation + dPh / 2) * Math.sin(dTh / 2),
        k = hash(i, j, 6701);
      panel(
        builder,
        room,
        x + cos * (ringRadius + 0.12),
        ringY,
        z + sin * (ringRadius + 0.12),
        wide + 0.02,
        radius * dPh + 0.02,
        0.12,
        dim(tone, 0.9 + 0.08 * k - 0.04 * i),
        angle,
        elevation,
      );
      panel(builder, room, x + cos * ringRadius, ringY, z + sin * ringRadius, wide * 0.98, 0.14, 0.22, rib, angle, elevation); // the ring rib at the coffer's foot
      const re = ringRadius - 0.06;
      panel(
        builder,
        room,
        x + Math.cos(angle - dTh / 2) * re,
        ringY,
        z + Math.sin(angle - dTh / 2) * re,
        0.14,
        radius * dPh,
        0.22,
        rib,
        angle - dTh / 2,
        elevation,
      );
    }
  }

  // A round-headed window in one bay of the drum: the wall round it, its glass and its frame.
  function domeWindow({ win, drum, builder, room, x, cos, radius, y, z, sin, chord, tone, angle }) {
    if (win) {
      const winH = drum - 0.95;
      panel(
        builder,
        room,
        x + cos * (radius + 0.15),
        y + drum - 0.35,
        z + sin * (radius + 0.15),
        chord,
        0.35,
        0.3,
        dim(tone, 0.95),
        angle,
        0,
      );
      for (const side of [-1, 1])
        panel(
          builder,
          room,
          x + cos * (radius + 0.15) - sin * side * chord * 0.38,
          y + 0.6,
          z + sin * (radius + 0.15) + cos * side * chord * 0.38,
          chord * 0.24,
          winH,
          0.3,
          dim(tone, 0.95),
          angle,
          0,
        );
      panel(
        room.B.glass,
        room,
        x + cos * (radius + 0.25),
        y + 0.6,
        z + sin * (radius + 0.25),
        chord * 0.54,
        winH,
        0.04,
        DRUM_GLASS,
        angle,
        0,
      );
      if (winH > 0.15) {
        room.windows.push({
          x: room.O.x + x + cos * radius,
          y: y + 0.6 + winH * 0.5,
          z: room.O.z + z + sin * radius,
          w: chord * 0.54,
          h: winH,
          nx: -cos,
          ny: 0,
          nz: -sin,
          weight: 0.85,
        });
      }
    }
  }

  /**
   * A dome round (x, z) of `radius`, springing at height y + drum from a drum `drum` metres high.
   * @param {object} [options] - `tone` and `rib` (sRGB hex), `rings` of coffers (6), `segs` round it (24), `windows` (every n'th bay
   * of the drum has one; none if not given), `gb` (the builder: plaster unless given).
   * @returns {number} The height of the lantern's top over the room's floor, metres.
   */
  function dome(room, x, z, radius, y, drum, options = {}) {
    const builder = options.gb ?? room.B.plaster,
      tone = C(options.tone ?? DOME_PLASTER),
      rib = C(options.rib ?? DOME_RIB),
      rings = options.rings ?? 6,
      segs = options.segs ?? 24,
      dTh = (2 * Math.PI) / segs,
      dPh = (Math.PI / 2 - EYE) / rings,
      spring = y + drum;
    for (let j = 0; j < segs; j++) {
      const angle = (j + 0.5) * dTh,
        cos = Math.cos(angle),
        sin = Math.sin(angle),
        chord = 2 * radius * Math.sin(dTh / 2);
      // the drum: a bay of wall between pilasters, every n'th with a round-headed window
      const win = options.windows && j % options.windows === 0;
      panel(
        builder,
        room,
        x + cos * (radius + 0.15),
        y,
        z + sin * (radius + 0.15),
        chord,
        win ? 0.6 : drum,
        0.3,
        dim(tone, 0.95),
        angle,
        0,
      );
      domeWindow({ win, drum, builder, room, x, cos, radius, y, z, sin, chord, tone, angle });
      // a pilaster
      panel(
        builder,
        room,
        x + Math.cos(angle - dTh / 2) * (radius - 0.05),
        y,
        z + Math.sin(angle - dTh / 2) * (radius - 0.05),
        0.22,
        drum,
        0.16,
        rib,
        angle - dTh / 2,
        0,
      );
      domeCoffers({ rings, dPh, radius, spring, dTh, j, builder, room, x, cos, z, sin, tone, angle, rib });
    }
    // the eye's ring, and the lantern's glass over it, lit by the sky
    const top = spring + radius * Math.sin(Math.PI / 2 - EYE),
      eyeR = radius * Math.cos(Math.PI / 2 - EYE);
    shape(builder, room, unitShapes.cyl16, rib, x, top - 0.1, z, 2 * eyeR + 0.3, 0.25, 2 * eyeR + 0.3);
    shape(room.B.glass, room, unitShapes.cyl16, LANTERN_GLASS, x, top + 0.9, z, 2 * eyeR + 0.2, 0.05, 2 * eyeR + 0.2);
    for (let j = 0; j < 8; j++) {
      const th = (j / 8) * Math.PI * 2;
      put(builder, room, x + Math.cos(th) * eyeR, top + 0.1, z + Math.sin(th) * eyeR, 0.12, 0.8, 0.12, rib);
    }
    room.windows.push({
      x: room.O.x + x,
      y: top,
      z: room.O.z + z,
      w: eyeR * 1.75,
      h: eyeR * 1.75,
      nx: 0,
      ny: -1,
      nz: 0,
      weight: 1,
    });
    if (top + 0.9 > room.maxTopY) room.maxTopY = top + 0.9;
    return top + 0.9;
  }

  /**
   * A flat plaster ceiling at `height` over a rectangle, with a round opening of `radius` about (x, z) for a dome's drum and a
   * moulded ring round its edge; `tone` its sRGB hex.
   */
  function ceilingRound(room, x0, x1, z0, z1, height, x, z, radius, tone = CEILING_PLASTER) {
    if (height > room.maxTopY) room.maxTopY = height;
    tiles(
      room,
      room.B.plaster,
      x0,
      x1,
      z0,
      z1,
      height + 0.05,
      0.5,
      (i, j) => {
        const px = x0 + (i + 0.5) * 0.5 - x,
          pz = z0 + (j + 0.5) * 0.5 - z;
        return Math.hypot(px, pz) < radius + 0.1 ? null : tone;
      },
      { joint: 0 },
    );
    for (let j = 0; j < 32; j++) {
      const angle = ((j + 0.5) / 32) * Math.PI * 2;
      panel(
        room.B.plaster,
        room,
        x + Math.cos(angle) * (radius + 0.1),
        height - 0.3,
        z + Math.sin(angle) * (radius + 0.1),
        2 * (radius + 0.1) * Math.sin(Math.PI / 32) + 0.02,
        0.35,
        0.3,
        dim(C(tone), 0.94),
        angle,
        0,
      );
    }
  }

  return { dome, ceilingRound };
}
