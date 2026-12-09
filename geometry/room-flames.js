/**
 * The small lights of a room: a flame (or a glowing globe) that lights it, a candle on its dish or stick, an oil lamp and a
 * pierced lantern hung on chains, and the chain itself. Each flame is drawn as a small glow in the room's `flame` builder, is an
 * emitter of the room's baked light (`R.lamps`), and is handed to the world as a light site (`addSite`, in the shape
 * `createFlameSources` reads), so the world can give the nearest of them a real light.
 * @module
 */

import { dim } from '../math/color.js';
import { createHash } from '../math/random.js';
import { C, createUnitShapes } from './primitives.js';
import { bar, barRound, put, shape, wallBox } from './room-frame.js';

/** A flame's linear colour. */
export const ROOM_FLAME = [1, 0.62, 0.24];
/**
 * A candle's and a hanging lamp's light, in units of a small fire (a light site's `light`).
 * `candleSite` keeps a default tabletop candle's live inverse-square point light near 1 candela so faces and objects at arm's
 * length read clearly without blooming to white, while `candle` keeps its soft baked room glow.
 */
export const ROOM_FLAME_LIGHT = Object.freeze({ candle: 0.22, candleSite: 0.035, lamp: 0.5 });
const IRON = [0.05, 0.045, 0.04],
  BRASS = [0.42, 0.3, 0.12],
  LAMP_BOWL = [0.08, 0.07, 0.06],
  LAMP_RIM = [0.1, 0.09, 0.07],
  TALLOW = [0.78, 0.72, 0.58],
  STICK = 0x9a7a3a, // a brass candlestick
  DISH = 0x6e6a62, // a pewter dish
  LANTERN_GLASS = [0.32, 0.2, 0.09], // a lantern's horn or glass, lit from within
  LANTERN_FLAME = [1.0, 0.72, 0.42],
  BRONZE = [0.32, 0.24, 0.12],
  COAL_GLOW = [0.9, 0.32, 0.1],
  SOOT = [0.05, 0.045, 0.04],
  TORCH_WOOD = 0x3a2a1a;

/**
 * Makes the builders of a room's small lights and fire fixtures.
 * @param {object} [options]
 * @param {object} [options.shapes] - The unit shapes (`createUnitShapes`).
 * @param {(i: number, j: number, salt: number) => number} [options.hash] - Seeded hash in `[0, 1)` for ember placement.
 * @param {(site: object) => void} [options.addSite] - Takes each light site a flame makes: `{ space, type: 'light', x, y, z,
 * light, lift, tint }` in world coordinates (the room's id its space). Nothing is done with them if not given.
 * @returns {{ flame: Function, candle: Function, chain: Function, hangingLamp: Function, hangingLantern: Function, brazier: Function, censer: Function, wallTorch: Function, wallCresset: Function, wallSconce: Function, candleLedge: Function }}
 */
export function createRoomFlames({ shapes: U = createUnitShapes(), hash = createHash(), addSite = () => {} } = {}) {
  /**
   * A flame that lights the room: drawn as a small glow, an emitter of the baked light whose reach grows with its power, and a
   * light site.
   * @param {object} R - The room.
   * @param {number} x - Where it burns, in the room's frame (y its height, metres).
   * @param {number} size - Its glow's height, metres.
   * @param {number} power - Its light, in units of a small fire.
   * @param {{ round?: boolean, tint?: number[], siteLight?: number, lift?: number }} [o] - A round globe rather than a tall flame,
   * its linear colour, an optional override for its live point-light strength, and its light-site lift in metres (0.04 m).
   */
  function flame(R, x, y, z, size, power, o = {}) {
    const wide = o.round ? size : size * 0.42; // a flame is tall and narrow, a glowing globe round
    const tint = o.tint ?? ROOM_FLAME;
    shape(R.B.flame, R, U.sph, tint, x, y - size * 0.3, z, wide, size, wide);
    R.lamps.push({
      x: R.O.x + x,
      y,
      z: R.O.z + z,
      r: tint[0],
      g: tint[1],
      b: tint[2],
      power: power * 1.35,
      range: 3.6 + 5.2 * Math.sqrt(Math.max(0.05, power)),
    });
    addSite({
      space: R.id,
      type: 'light',
      x: R.O.x + x,
      y,
      z: R.O.z + z,
      light: o.siteLight ?? power,
      lift: o.lift ?? 0.04,
      tint: o.tint,
    });
  }

  /**
   * A tallow candle on its dish (or in a brass stick, `stick`), its flame lit: y its foot.
   * @param {{ tall?: number, stick?: boolean, lit?: boolean, light?: number, siteLight?: number, lift?: number }} [o] - The
   * candle's height (0.12 m), a stick, false for an unlit one, its baked light ({@link ROOM_FLAME_LIGHT}.candle), optional live
   * point-light strength ({@link ROOM_FLAME_LIGHT}.candleSite when `light` is omitted), and light-site lift (0.14 m).
   */
  function candle(R, x, y, z, o = {}) {
    const tall = o.tall ?? 0.12,
      holder = C(o.stick ? STICK : DISH);
    if (o.stick) {
      shape(R.B.metal, R, U.cyl, holder, x, y, z, 0.1, 0.02, 0.1);
      shape(R.B.metal, R, U.cyl, holder, x, y, z, 0.025, 0.2, 0.025);
      shape(R.B.metal, R, U.cyl, holder, x, y + 0.2, z, 0.06, 0.015, 0.06);
      y += 0.215;
    } else shape(R.B.metal, R, U.cyl, holder, x, y, z, 0.11, 0.012, 0.11);
    shape(R.B.cloth, R, U.cyl, TALLOW, x, y + 0.01, z, 0.035, tall, 0.035);
    if (o.lit !== false) {
      const power = o.light ?? ROOM_FLAME_LIGHT.candle;
      const siteLight = o.siteLight ?? (o.light === undefined ? ROOM_FLAME_LIGHT.candleSite : o.light);
      flame(R, x, y + tall + 0.045, z, 0.04, power, { siteLight, lift: o.lift ?? 0.14 });
    }
  }

  /**
   * A chain hung from a ceiling: links turned by a quarter each, from height `from` up to `top`.
   * @param {{ link?: number, size?: number[], tint?: number[] }} [o] - A link's pitch (0.06 m), its size ([0.012, 0.05, 0.03] m),
   * its linear colour (iron).
   */
  function chain(R, x, from, z, top, o = {}) {
    const link = o.link ?? 0.06,
      [sx, sy, sz] = o.size ?? [0.012, 0.05, 0.03],
      tint = o.tint ?? IRON;
    for (let k = 0; from + k * link < top; k++)
      shape(R.B.metal, R, U.box, tint, x, from + k * link, z, sx, sy, sz, k % 2 ? Math.PI / 2 : 0);
  }

  /** An oil lamp hung on a chain from the ceiling at height top: a pierced iron bowl with its wick burning, y the flame's height. */
  function hangingLamp(R, x, y, z, top) {
    chain(R, x, y + 0.12, z, top);
    shape(R.B.metal, R, U.dome, LAMP_BOWL, x, y - 0.02, z, 0.24, -0.12, 0.24);
    shape(R.B.metal, R, U.cyl, LAMP_RIM, x, y - 0.02, z, 0.25, 0.025, 0.25);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      shape(
        R.B.metal,
        R,
        U.cyl6,
        IRON,
        x + Math.cos(a) * 0.09,
        y,
        z + Math.sin(a) * 0.09,
        0.01,
        0.13,
        0.01,
        0,
        Math.sin(a) * 0.55,
        -Math.cos(a) * 0.55,
      );
    }
    flame(R, x, y + 0.06, z, 0.06, ROOM_FLAME_LIGHT.lamp);
  }

  /**
   * A lantern hung on a chain from height top: six-sided, pierced sides of metal round its lit glass, a cap and a foot; y its
   * body's foot.
   * @param {{ metal?: number[], glass?: number[], tint?: number[], light?: number }} [o] - The metal's and the lit glass's linear
   * colours (brass, warm amber), the flame's colour and its light (0.45 of a small fire).
   */
  function hangingLantern(R, x, y, z, top, o = {}) {
    const metal = o.metal ?? BRASS;
    chain(R, x, y + 0.62, z, top, { tint: metal });
    shape(R.B.metal, R, U.cone6, metal, x, y + 0.42, z, 0.36, 0.2, 0.36);
    shape(R.B.metal, R, U.cone6, metal, x, y + 0.02, z, 0.36, -0.18, 0.36);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
      put(R.B.metal, R, x + Math.cos(a) * 0.16, y + 0.02, z + Math.sin(a) * 0.16, 0.025, 0.4, 0.025, metal);
    }
    shape(R.B.flame, R, U.cyl6, o.glass ?? LANTERN_GLASS, x, y + 0.04, z, 0.28, 0.36, 0.28); // its glass, lit by the flame
    flame(R, x, y + 0.2, z, 0.06, o.light ?? 0.45, { tint: o.tint ?? LANTERN_FLAME });
  }

  /**
   * A standing tripod fire brazier: three splayed metal legs, lower tie ring, conical bowl with rim, glowing coals, flame, and
   * floor collision bar.
   *
   * @param {object} R - The room.
   * @param {number} x - Middle X, metres.
   * @param {number} z - Middle Z, metres.
   * @param {object} [o] - `{ y, metal, lit, coals, coalColor, flameSize, light, tint, seed, solid, barRadius }`.
   */
  function brazier(R, x, z, o = {}) {
    const y = o.y ?? 0,
      metal = o.metal ?? IRON,
      lit = o.lit !== false,
      coals = o.coals ?? 7,
      coalCol = o.coalColor ?? COAL_GLOW,
      seed = o.seed ?? 9801;
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      put(R.B.metal, R, x + Math.cos(a) * 0.22, y, z + Math.sin(a) * 0.22, 0.04, 0.82, 0.04, metal, -a, 0, 0.12);
    }
    shape(R.B.metal, R, U.cyl6, metal, x, y + 0.3, z, 0.5, 0.03, 0.5);
    shape(R.B.metal, R, U.cone16, metal, x, y + 0.98, z, 0.72, -0.26, 0.72);
    shape(R.B.metal, R, U.cyl16, dim(metal, 1.4), x, y + 0.96, z, 0.74, 0.04, 0.74);
    if (lit) {
      for (let k = 0; k < coals; k++)
        shape(
          R.B.flame,
          R,
          U.sph,
          coalCol,
          x + (hash(k, 1, seed) - 0.5) * 0.4,
          y + 0.92,
          z + (hash(k, 2, seed) - 0.5) * 0.4,
          0.12,
          0.06,
          0.12,
        );
      flame(R, x, y + 1.35, z, o.flameSize ?? 0.55, o.light ?? 1.3, { tint: o.tint ?? ROOM_FLAME });
    }
    if (o.solid !== false) {
      const r = o.barRadius ?? 0.36;
      bar(R, x, z, r, r);
    }
  }

  /**
   * A tall standing metal censer on a tripod foot, shaft, round bowl, and conical cap, with round floor collision.
   *
   * @param {object} R - The room.
   * @param {number} x - Middle X, metres.
   * @param {number} y - Floor height under the censer, metres.
   * @param {number} z - Middle Z, metres.
   * @param {object} [o] - `{ metal, lit, tint, light, solid }`.
   */
  function censer(R, x, y, z, o = {}) {
    const metal = o.metal ?? BRASS;
    shape(R.B.metal, R, U.cyl6, metal, x, y, z, 0.08, 0.9, 0.08);
    shape(R.B.metal, R, U.sph, metal, x, y + 0.95, z, 0.36, 0.3, 0.36);
    shape(R.B.metal, R, U.cone6, metal, x, y + 1.1, z, 0.2, 0.3, 0.2);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      shape(
        R.B.metal,
        R,
        U.cyl6,
        metal,
        x + Math.cos(a) * 0.12,
        y,
        z + Math.sin(a) * 0.12,
        0.03,
        0.2,
        0.03,
        0,
        Math.sin(a) * 0.4,
        -Math.cos(a) * 0.4,
      );
    }
    if (o.lit) flame(R, x, y + 1.44, z, o.flameSize ?? 0.18, o.light ?? 0.4, { tint: o.tint ?? ROOM_FLAME });
    if (o.solid !== false) barRound(R, x, z, 0.25);
  }

  /**
   * A wall-mounted iron torch bracket holding a tilted wooden torch and burning flame.
   *
   * @param {object} R - The room.
   * @param {number} x - Bracket X, metres.
   * @param {number} y - Bracket base Y, metres.
   * @param {number} z - Bracket Z (just off the wall face), metres.
   * @param {object} [o] - `{ metal, wood, lit, flameSize, light, tint }`.
   */
  function wallTorch(R, x, y, z, o = {}) {
    const metal = o.metal ?? IRON,
      wood = Array.isArray(o.wood) ? o.wood : C(o.wood ?? TORCH_WOOD);
    put(R.B.metal, R, x, y, z - 0.06, 0.1, 0.3, 0.08, metal);
    shape(R.B.metal, R, U.cyl, metal, x, y + 0.2, z + 0.04, 0.12, 0.04, 0.12);
    shape(R.B.wood, R, U.cyl, wood, x, y - 0.15, z + 0.06, 0.06, 0.55, 0.06, 0, -0.25);
    if (o.lit !== false) flame(R, x, y + 0.57, z + 0.16, o.flameSize ?? 0.26, o.light ?? 0.8, { tint: o.tint ?? ROOM_FLAME });
  }

  /**
   * An iron wall or column cresset basket on a bracket arm (`side` `-1` north facing `+z`, `1` south facing `-z`), lit with a
   * flame or filled with cold coals.
   *
   * @param {object} R - The room.
   * @param {number} x - Cresset X, metres.
   * @param {number} zFace - Inner column/wall face Z (from which the bracket extends inward), metres.
   * @param {number} side - Wall side (`-1` north, `1` south).
   * @param {object} [o] - `{ y, lit, metal, tint, flameSize, light }`.
   */
  function wallCresset(R, x, zFace, side, o = {}) {
    const y = o.y ?? 2.55,
      metal = o.metal ?? IRON,
      z = zFace - side * 0.32;
    put(R.B.metal, R, x, y, zFace - side * 0.12, 0.06, 0.06, 0.42, metal);
    put(R.B.metal, R, x, y - 0.25, zFace - side * 0.06, 0.05, 0.3, 0.05, metal);
    shape(R.B.metal, R, U.cone6, metal, x, y + 0.37, z, 0.36, -0.3, 0.36);
    if (o.lit !== false)
      flame(R, x, o.y === undefined ? 3.2 : y + 0.65, z, o.flameSize ?? 0.32, o.light ?? 0.6, { tint: o.tint ?? ROOM_FLAME });
    else for (let k = 0; k < 3; k++) shape(R.B.wood, R, U.sph, [0.08, 0.07, 0.06], x + (k - 1) * 0.08, y + 0.33, z, 0.1, 0.06, 0.1);
  }

  /**
   * A wall-mounted metal sconce bracket with cup and flame (`side` `-1` north, `1` south).
   *
   * @param {object} R - The room.
   * @param {number} x - Sconce X, metres.
   * @param {number} y - Sconce cup Y, metres.
   * @param {number} z - Sconce base Z, metres.
   * @param {number} side - Wall side (`-1` north, `1` south).
   * @param {object} [o] - `{ metal, tint, flameSize, light, lit }`.
   */
  function wallSconce(R, x, y, z, side, o = {}) {
    const metal = o.metal ?? BRONZE;
    put(R.B.metal, R, x, y - 0.2, z + side * 0.08, 0.08, 0.3, 0.06, metal);
    put(R.B.metal, R, x, y - 0.05, z - side * 0.06, 0.05, 0.05, 0.3, metal);
    shape(R.B.metal, R, U.cyl16, metal, x, y - 0.02, z - side * 0.2, 0.13, 0.05, 0.13);
    if (o.lit !== false) flame(R, x, y + 0.12, z - side * 0.2, o.flameSize ?? 0.17, o.light ?? 0.28, { tint: o.tint ?? ROOM_FLAME });
  }

  /**
   * A small stone wall ledge for a candle, with an optional soot streak blackened onto the wall above it.
   *
   * @param {object} R - The room.
   * @param {object} W - The wall frame (`wallFrame`).
   * @param {number} s - Offset along the wall, metres.
   * @param {number} y - Ledge underside height, metres.
   * @param {object} [o] - `{ tone, soot, gb }`.
   */
  function candleLedge(R, W, s, y, o = {}) {
    const col = Array.isArray(o.tone) ? o.tone : C(o.tone ?? 0x6e6a62),
      gb = o.gb ?? R.B.stone;
    wallBox(gb, R, W, s, 0.18, y, 0.36, 0.04, 0.36, dim(col, 0.8));
    if (o.soot !== false) wallBox(gb, R, W, s, 0.01, y + 0.04, 0.36, 0.5, 0.02, SOOT);
  }

  return {
    flame,
    candle,
    chain,
    hangingLamp,
    hangingLantern,
    brazier,
    censer,
    wallTorch,
    wallCresset,
    wallSconce,
    candleLedge,
  };
}
