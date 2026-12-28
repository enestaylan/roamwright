/**
 * How a door slides for whoever comes to it: its leaves draw apart as soon as somebody is near and going its way, stay open while anyone is in it,
 * and close behind them. It keeps to the contract of `createDoorSwing` (door-swing.js), so that what drives doors need not know which it has.
 * Pure: no meshes, no world.
 *
 * ```js
 * const door = createDoorSliding({ x: 0, z: 0, y: 0, nx: 0, nz: 1, width: 1.8, height: 2.3 });
 * door.step(1 / 60, [{ x: 0, y: 0, z: 1.5, vx: 0, vz: -1.2, radius: 0.3 }]);
 * door.angle; // how far it stands open, 0 shut to 1
 * ```
 *
 * @level part
 * @need a door that slides open for whoever comes, as a shop's or a station's
 * @module
 */

/** The pace and care of a sliding door. */
export const DOOR_SLIDING = Object.freeze({
  opens: 1.6, // shares of its way in a second
  closes: 0.8,
  knows: 2.4, // metres before it that it sees a body
  waits: 1.2, // seconds it stays open when nobody is near
});

/**
 * Makes one.
 *
 * @param {object} door `x`, `z` the middle of its way and `y` its floor, `nx`, `nz` the unit way through it, `width` and `height` of the way, all metres; `barred` for one
 *   that does not open for the visitor.
 * @param {Partial<typeof DOOR_SLIDING>} [tuning]
 * @returns {{ door: object, angle: number, step: (dt: number, bodies: object[], count?: number) => boolean, hold: (angle: number | null) => void, settle: () => void,
 *   crosses: (x0: number, z0: number, x1: number, z1: number) => boolean, bars: (x: number, z: number, radius: number) => boolean }} `angle` is the share of its way
 *   that is open, 0 to 1; the rest as `createDoorSwing` has it.
 */
export function createDoorSliding(door, tuning) {
  const { opens, closes, knows, waits } = tuning ? { ...DOOR_SLIDING, ...tuning } : DOOR_SLIDING,
    { x: atX, z: atZ, y: foot = 0, nx, nz, width, height = 2.3 } = door,
    sliding = { door, angle: 0, step, hold, settle, crosses, bars };
  let held = null,
    left = 0; // seconds it still waits

  const aside = (x, z) => Math.abs((x - atX) * nz - (z - atZ) * nx),
    out = (x, z) => (x - atX) * nx + (z - atZ) * nz;

  function step(dt, bodies, count = bodies.length) {
    const before = sliding.angle;
    left -= dt;
    for (let i = 0; i < count; i++) {
      const body = bodies[i];
      if (!body || (body.visitor && door.barred)) continue;
      if (body.y !== undefined && (body.y > foot + height || body.y < foot - 1.2)) continue;
      const far = out(body.x, body.z),
        goes = body.vx * nx + body.vz * nz;
      if (Math.abs(far) > knows || aside(body.x, body.z) > width / 2 + body.radius + 0.4) continue;
      if (far * goes < 0 || Math.abs(far) < 0.8) left = waits; // it comes, or stands in the way
    }
    const wanted = held ?? (left > 0 ? 1 : 0);
    sliding.angle = wanted > before ? Math.min(wanted, before + opens * dt) : Math.max(wanted, before - closes * dt);
    return sliding.angle !== before;
  }
  function hold(angle) {
    held = angle;
  }
  function settle() {
    held = null;
    sliding.angle = left = 0;
  }
  const isWay = off => off < (sliding.angle * width) / 2;
  function crosses(x0, z0, x1, z1) {
    const [a, b] = [out(x0, z0), out(x1, z1)];
    if (a * b > 0 || a === b) return false;
    const share = a / (a - b),
      off = aside(x0 + (x1 - x0) * share, z0 + (z1 - z0) * share);
    return off < width / 2 && !isWay(off);
  }
  function bars(x, z, radius) {
    return Math.abs(out(x, z)) < radius && aside(x, z) < width / 2 + radius && !isWay(aside(x, z) + radius);
  }
  return sliding;
}
