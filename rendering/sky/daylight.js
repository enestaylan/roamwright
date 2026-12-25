/**
 * Where the sun and the moon stand at each hour of each day, how much of the moon is lit, and the haze that lies over the land.
 *
 * ```js
 * const sunMoon = createSunMoonCycle();
 * const sun = new THREE.Vector3(),
 *   moon = new THREE.Vector3();
 * sunMoon(0.5, 3, 0, sun, moon); // noon of the third day: `sun` points up
 * ```
 *
 * @level world
 * @need the way of the sun and the moon through a day
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';

/**
 * How much light the moon gives by how much of its disc is lit: a half moon gives far less than half of a full one's, as in life.
 *
 * @param {number} lit The lit share of the disc, 0 to 1.
 * @returns {number} The share of a full moon's light, 0 to 1.
 */
export const moonShine = lit => lit * Math.sqrt(lit);

/**
 * Write both normalized directions to caller-owned vectors and return the illuminated lunar fraction.
 *
 * @param {object} [options]
 * @param {number} [options.month=29.5] Days from one full moon to the next.
 * @param {number} [options.sunRise=1] How high the sun climbs: 1 to straight above before the tilt, -1 to run the other way.
 * @param {number} [options.sunOffset=0] How far its whole path leans towards +z, for a latitude away from the equator.
 * @param {number} [options.sunTilt=0] How far its path leans more at noon.
 * @param {number} [options.moonEast=1] 1 or -1: the side the moon rises on.
 * @param {number} [options.moonRise=1] As `sunRise`, for the moon.
 * @param {number} [options.moonOffset=0] As `sunOffset`, for the moon.
 * @param {number} [options.moonTilt=0] As `sunTilt`, for the moon.
 * @returns {(hour: number, days: number, moonTurn: number, sun: THREE.Vector3, moon: THREE.Vector3) => number} `hour` is the share of
 *   the day that has gone, 0 to 1 from midnight; `days` the days before it; `moonTurn` turns the moon's path, radians.
 */
export function createSunMoonCycle({
  month = 29.5,
  sunRise = 1,
  sunOffset = 0,
  sunTilt = 0,
  moonEast = 1,
  moonRise = 1,
  moonOffset = 0,
  moonTilt = 0,
} = {}) {
  return (hour, days, moonTurn, sun, moon) => {
    const sunAngle = (hour - 0.25) * TAU;
    sun.set(Math.cos(sunAngle), Math.sin(sunAngle) * sunRise, sunOffset + sunTilt * Math.sin(sunAngle)).normalize();
    const elongation = (((days + hour) / month) % 1) * TAU;
    const moonAngle = sunAngle - elongation;
    moon.set(Math.cos(moonAngle) * moonEast, Math.sin(moonAngle) * moonRise, moonOffset + moonTilt * Math.sin(moonAngle)).normalize();
    if (moonTurn) {
      const cosMoonTurn = Math.cos(moonTurn),
        sinMoonTurn = Math.sin(moonTurn);
      const { x, z } = moon;
      moon.x = x * cosMoonTurn + z * sinMoonTurn;
      moon.z = z * cosMoonTurn - x * sinMoonTurn;
    }
    return (1 - Math.cos(elongation)) / 2;
  };
}

/**
 * A continuous haze layer trails the terrain as the eye moves; a cut or a region change resets it immediately.
 *
 * @param {object} [options]
 * @param {number} [options.fixedHeight=0] The haze's height where a place has none of its own (`region` null), metres.
 * @param {number} [options.seconds=1.2] How long it takes to follow most of the way.
 * @param {number} [options.cutDistance=60] A move farther than this in one frame is a cut, metres.
 * @returns {(dt: number, x: number, z: number, ground: number, region: any) => number} Gives the height the haze starts at now,
 *   metres; call it once a frame.
 */
export function createHazeFollower({ fixedHeight = 0, seconds = 1.2, cutDistance = 60 } = {}) {
  let base = fixedHeight,
    lastX,
    lastZ,
    lastRegion;
  return (dt, x, z, ground, region) => {
    if (region == null) base = fixedHeight;
    else if (region !== lastRegion || Math.hypot(x - lastX, z - lastZ) > cutDistance) base = ground;
    else base += (ground - base) * (1 - Math.exp(-dt / seconds));
    lastRegion = region;
    lastX = x;
    lastZ = z;
    return base;
  };
}

/**
 * Follow local ground or water and pass the day's haze to the renderer. A flyable space can specify
 * `hazeFloor` (0..1) to set the upper-air haze share above the ground boundary layer.
 * @param {object} hazeCfg Day cycle haze settings and setHaze hook.
 * @param {{position: {x: number, y: number, z: number}}} camera Active camera.
 * @returns {Function} Update with elapsed seconds, space, lighting, low haze and shared atmosphere.
 */
export function createDayHaze(hazeCfg, camera) {
  const followHaze = createHazeFollower({
    fixedHeight: hazeCfg.fixedHeight,
    seconds: hazeCfg.followSeconds,
    cutDistance: hazeCfg.cutDistance,
  });
  return (dt, space, env, lowHaze, atmos) => {
    const { x, z } = camera.position;
    const ground = space.flyable ? Math.max(space.ground(x, z), space.water ? space.waterLevel : -Infinity) : hazeCfg.fixedHeight;
    const base = followHaze(dt, x, z, ground, space.flyable ? space : null);
    atmos.floor = space.flyable && Number.isFinite(space.hazeFloor) ? space.hazeFloor : null;
    hazeCfg.setHaze(env.sunDir, base, !!space.flyable, env.zenith, env.sunCol, lowHaze, space.cx, space.cz, space.rim, atmos);
  };
}
