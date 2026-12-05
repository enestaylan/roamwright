/**
 * The small lights of a room: a flame (or a glowing globe) that lights it, a candle on its dish or stick, an oil lamp and a
 * pierced lantern hung on chains, and the chain itself. Each flame is drawn as a small glow in the room's `flame` builder, is an
 * emitter of the room's baked light (`R.lamps`), and is handed to the world as a light site (`addSite`, in the shape
 * `createFlameSources` reads), so the world can give the nearest of them a real light.
 * @module
 */

import { C, createUnitShapes } from './primitives.js';
import { put, shape } from './room-frame.js';

/** A flame's linear colour. */
export const ROOM_FLAME = [1, 0.62, 0.24];
/** A candle's and a hanging lamp's light, in units of a small fire (a light site's `light`). */
export const ROOM_FLAME_LIGHT = Object.freeze({ candle: 0.22, lamp: 0.5 });
const IRON = [0.05, 0.045, 0.04],
  BRASS = [0.42, 0.3, 0.12],
  LAMP_BOWL = [0.08, 0.07, 0.06],
  LAMP_RIM = [0.1, 0.09, 0.07],
  TALLOW = [0.78, 0.72, 0.58],
  STICK = 0x9a7a3a, // a brass candlestick
  DISH = 0x6e6a62, // a pewter dish
  LANTERN_GLASS = [0.32, 0.2, 0.09], // a lantern's horn or glass, lit from within
  LANTERN_FLAME = [1.0, 0.72, 0.42];

/**
 * Makes the builders of a room's small lights.
 * @param {object} [options]
 * @param {object} [options.shapes] - The unit shapes (`createUnitShapes`).
 * @param {(site: object) => void} [options.addSite] - Takes each light site a flame makes: `{ space, type: 'light', x, y, z,
 * light, lift, tint }` in world coordinates (the room's id its space). Nothing is done with them if not given.
 * @returns {{ flame: Function, candle: Function, chain: Function, hangingLamp: Function, hangingLantern: Function }}
 */
export function createRoomFlames({ shapes: U = createUnitShapes(), addSite = () => {} } = {}) {
  /**
   * A flame that lights the room: drawn as a small glow, an emitter of the baked light whose reach grows with its power, and a
   * light site.
   * @param {object} R - The room.
   * @param {number} x - Where it burns, in the room's frame (y its height, metres).
   * @param {number} size - Its glow's height, metres.
   * @param {number} power - Its light, in units of a small fire.
   * @param {{ round?: boolean, tint?: number[] }} [o] - A round globe rather than a tall flame; its linear colour.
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
    addSite({ space: R.id, type: 'light', x: R.O.x + x, y, z: R.O.z + z, light: power, lift: 0.04, tint: o.tint });
  }

  /**
   * A tallow candle on its dish (or in a brass stick, `stick`), its flame lit: y its foot.
   * @param {{ tall?: number, stick?: boolean, lit?: boolean, light?: number }} [o] - The candle's height (0.12 m), a stick, false
   * for an unlit one, its light ({@link ROOM_FLAME_LIGHT}.candle).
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
    if (o.lit !== false) flame(R, x, y + tall + 0.045, z, 0.04, o.light ?? ROOM_FLAME_LIGHT.candle);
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

  return { flame, candle, chain, hangingLamp, hangingLantern };
}
