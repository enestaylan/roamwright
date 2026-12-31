/**
 * The light that sunlit ground and walls throw back into the shade. A clear sky alone lights a shadow far bluer than any
 * seen outdoors: with the sun up, some of what reaches the shade has struck the ground first and carries its colour. The
 * sky's share of the light leans to that colour at its own brightness, so shadows keep their depth and lose only the excess blue.
 * What is left keeps to the colours daylight can have, from a fire's red over white to a clear sky's blue: under a low sun a red
 * horizon and a blue height would else add up to violet, which no daylight is.
 *
 * ```js
 * const returned = setReturnedLight(new THREE.Vector4(), new THREE.Color(0.5, 0.4, 0.25), 0.3); // sunlit sand
 * const shade = layReturnedLight(new THREE.Color(0.3, 0.4, 0.7), returned);
 * ```
 *
 * @level matter
 * @need shadows warmed by the light the ground throws back
 * @module
 */

/** How far from the horizon's colour to the zenith's the light of the whole sky lies, on open ground and in a window. */
export const SKY_MEAN = 0.38;

const RED = 0.2126,
  GREEN = 0.7152,
  BLUE = 0.0722,
  DAYLIT = 4; // a returned share of a quarter or more holds the light wholly to daylight's colours, a lesser one in part

/**
 * GLSL twin of `layReturnedLight`: `returned` holds the ground's colour at brightness 1 (rgb) and its share (w).
 */
export const RETURNED_LIGHT_GLSL = `/* glsl */
  vec3 withReturnedLight(vec3 sky, vec4 returned) {
    const vec3 BRIGHTNESS = vec3(${RED}, ${GREEN}, ${BLUE});
    float bright = dot(sky, BRIGHTNESS);
    vec3 lit = mix(sky, bright * returned.rgb, returned.w);
    lit.g += max(sqrt(max(lit.r * lit.b, 0.0)) - lit.g, 0.0) * min(returned.w * ${DAYLIT.toFixed(1)}, 1.0);
    return lit * (bright / max(dot(lit, BRIGHTNESS), 1e-6));
  }`;

const brightnessOf = color => RED * color.r + GREEN * color.g + BLUE * color.b;

/**
 * Sets the light the ground returns: its colour at brightness 1 in x, y and z, and its share of the sky's light in w.
 *
 * @param {import('three').Vector4} target Written and returned.
 * @param {{ r: number, g: number, b: number }} ground Linear colour of the sunlit ground.
 * @param {number} share Share of the sky's light that has struck the ground first, 0 to 1.
 * @returns {import('three').Vector4}
 */
export function setReturnedLight(target, ground, share) {
  const brightness = brightnessOf(ground);
  if (!(brightness > 0)) return target.set(0, 0, 0, 0);
  return target.set(ground.r / brightness, ground.g / brightness, ground.b / brightness, share);
}

/**
 * Brings the glow of the ground below, as the shaded side of whoever stands on it sees it, up to what the light that falls on that
 * ground makes of it: a sunlit plain stands as bright under a face turned from the sun as it is drawn, and lights it from below. It
 * is never made darker than it was laid.
 *
 * @param {import('three').Color} glow The ground's radiance as it was laid, changed in place and returned.
 * @param {import('three').Vector4} returned What `setReturnedLight` set: the ground's colour is read from it.
 * @param {number} gives The share of the light the ground gives back, 0 to 1.
 * @param {number} light The light that falls on open ground (irradiance).
 * @param {number} share How much of this is due: 1 under an open sun, 0 at night, in a room and under a closed sky.
 * @returns {import('three').Color}
 */
export function layGroundGlow(glow, returned, gives, light, share) {
  const more = share > 0 ? Math.max(0, (gives * light) / Math.PI - brightnessOf(glow)) * share : 0;
  if (!(more > 0)) return glow;
  glow.r += returned.x * more;
  glow.g += returned.y * more;
  glow.b += returned.z * more;
  return glow;
}

/**
 * Takes the ground's glow to what the same ground gives back where the sun does not reach it: its colour under the sky's light alone.
 * Whatever turns its back on a high sun looks on its own shadow, so its light from below is dim and blue, not that of the sunlit plain.
 *
 * @param {import('three').Color} glow The radiance of the sunlit ground (`layGroundGlow`), changed in place and returned.
 * @param {import('three').Vector4} returned What `setReturnedLight` set: the ground's colour is read from it.
 * @param {number} gives The share of the light the ground gives back, 0 to 1.
 * @param {{ r: number, g: number, b: number }} sky The mean radiance of the sky.
 * @param {number} share How much of the ground in view lies in that shadow, 0 to 1.
 * @returns {import('three').Color}
 */
export function layGroundShade(glow, returned, gives, sky, share) {
  glow.r += (returned.x * gives * sky.r - glow.r) * share;
  glow.g += (returned.y * gives * sky.g - glow.g) * share;
  glow.b += (returned.z * gives * sky.b - glow.b) * share;
  return glow;
}

/**
 * Leans a sky light toward what the ground returns, and off the violet no daylight has, at the same brightness.
 *
 * @param {import('three').Color} sky Linear light of the sky, changed in place and returned.
 * @param {import('three').Vector4} returned What `setReturnedLight` set.
 * @returns {import('three').Color}
 */
export function layReturnedLight(sky, returned) {
  const share = returned.w,
    brightness = brightnessOf(sky);
  if (!(share > 0)) return sky;
  sky.r += (brightness * returned.x - sky.r) * share;
  sky.g += (brightness * returned.y - sky.g) * share;
  sky.b += (brightness * returned.z - sky.b) * share;
  // along daylight's own colours green never falls under the mean of red and blue
  sky.g += Math.max(Math.sqrt(sky.r * sky.b) - sky.g, 0) * Math.min(share * DAYLIT, 1);
  return sky.multiplyScalar(brightness / Math.max(brightnessOf(sky), 1e-6));
}
