/**
 * Shared atmospheric scattering and per-channel Rayleigh-like extinction model.
 * Guarantees that the sky dome at the horizon (`dir.y = 0`), height haze on distant terrain/flocks,
 * water sky reflections, cloud ambient, and particles evaluate the exact same radiance so distant
 * land melts into the sky behind it without horizon seams on any land or hour.
 *
 * ```js
 * const { dayZen: zenith, dayHor: horizon } = resolveSkyPalette();
 * const haze = sampleAtmosphereHorizon(0, -1, {
 *   ...{ sunDir: new THREE.Vector3(0.6, 0.7, 0.3), sunCol: new THREE.Color(1, 0.95, 0.85), zenith, horizon },
 *   ...{ day: 1, low: 0, dusk: 0 },
 * }, new THREE.Color());
 * ```
 *
 * @level matter
 * @need the colour of the sky at the horizon, for water or haze
 * @module
 */

/** Shared GLSL functions used by `sky.js`, `height-haze.js`, and `particles.js`. */
export const ATMOSPHERE_GLSL = `/* glsl */
  vec3 atmosphereTransmittance(float opticalDepth) {
    return exp(-vec3(0.9, 1.0, 1.16) * max(opticalDepth, 0.0));
  }

  // Shared sky radiance along normalized world direction 'dir' (state = vec4(day, low, dusk, dust)), 'up' its height over the
  // horizon that is seen, as a sine: from high up it lies under the eye's own level (far-ridges.js horizonDip).
  // At up == 0 this equals the exact horizon radiance behind distant terrain.
  vec3 atmosphereSkyOver(vec3 dir, float up, vec3 sunDir, vec3 zenith, vec3 horizon, vec3 sunCol, vec4 state) {
    float day = state.x, low = state.y, dusk = state.z;
    float sd = max(dot(dir, sunDir), 0.0);
    float toSun = dot(dir, sunDir) * 0.5 + 0.5;
    vec3 hor = mix(mix(horizon, zenith, 0.5 * low), horizon, toSun * toSun);
    // the haze lies some way up over the horizon and thins evenly out of sight: with the plain power of the height the land's end
    // stood under a pale stripe
    vec3 col = mix(hor, zenith, pow(up * up / (up + 0.035), mix(0.42, 0.3, low)));
    col += vec3(1.0, 0.42, 0.14) * dusk * pow(sd, 6.0) * (1.0 - up) * 0.7;
    col += sunCol * low * (pow(sd, 3.0) * 0.3 + pow(sd, 14.0) * 0.35) * (1.0 - 0.75 * up);
    col += sunCol * day * (pow(sd, 48.0) * 0.22) * (1.0 - 0.45 * low) * (1.0 - 0.65 * up);
    return col;
  }

  // The same seen from the ground, where the horizon lies level with the eye.
  vec3 atmosphereSky(vec3 dir, vec3 sunDir, vec3 zenith, vec3 horizon, vec3 sunCol, vec4 state) {
    return atmosphereSkyOver(dir, max(dir.y, 0.0), sunDir, zenith, horizon, sunCol, state);
  }

  // Exact horizontal haze target along view vector 'viewRay' so opticalDepth -> inf matches atmosphereSky at dir.y = 0.
  vec3 atmosphereHorizon(vec3 viewRay, vec3 sunDir, vec3 zenith, vec3 horizon, vec3 sunCol, vec4 state) {
    vec2 horiz = viewRay.xz;
    float lenH = length(horiz);
    vec3 flatDir = lenH > 1e-4 ? vec3(horiz.x / lenH, 0.0, horiz.y / lenH) : vec3(0.0, 0.0, 1.0);
    return atmosphereSky(flatDir, sunDir, zenith, horizon, sunCol, state);
  }
`;

/**
 * Evaluates the exact same horizon radiance on the CPU for water reflections, cloud ambient, and particle uniforms.
 *
 * @param {number} dirX Horizontal X component of look/sun direction.
 * @param {number} dirZ Horizontal Z component of look/sun direction.
 * @param {object} params `{ sunDir, zenith, horizon, sunCol, day, low, dusk }`
 * @param {import('three').Color} out Pre-allocated `THREE.Color` written in place.
 * @returns {import('three').Color} `out`, linear.
 */
export function sampleAtmosphereHorizon(dirX, dirZ, params, out) {
  const len = Math.hypot(dirX, dirZ) || 1,
    dx = dirX / len,
    dz = dirZ / len,
    { sunDir, zenith, horizon, sunCol, day = 1, low = 0, dusk = 0 } = params,
    dotSun = dx * sunDir.x + dz * sunDir.z,
    sunward = Math.max(dotSun, 0),
    toSun = dotSun * 0.5 + 0.5,
    ts2 = toSun * toSun,
    antiMix = 0.5 * low;

  const antiR = horizon.r + (zenith.r - horizon.r) * antiMix,
    antiG = horizon.g + (zenith.g - horizon.g) * antiMix,
    antiB = horizon.b + (zenith.b - horizon.b) * antiMix;

  let red = antiR + (horizon.r - antiR) * ts2,
    green = antiG + (horizon.g - antiG) * ts2,
    blue = antiB + (horizon.b - antiB) * ts2;

  if (dusk > 0 && sunward > 0) {
    const glow = sunward ** 6 * dusk * 0.7;
    red += 1.0 * glow;
    green += 0.42 * glow;
    blue += 0.14 * glow;
  }
  if (low > 0 && sunward > 0) {
    const lowGlow = low * (sunward ** 3 * 0.3 + sunward ** 14 * 0.35);
    red += sunCol.r * lowGlow;
    green += sunCol.g * lowGlow;
    blue += sunCol.b * lowGlow;
  }
  if (day > 0 && sunward > 0) {
    const dayGlow = day * (sunward ** 48 * 0.22) * (1 - 0.45 * low);
    red += sunCol.r * dayGlow;
    green += sunCol.g * dayGlow;
    blue += sunCol.b * dayGlow;
  }

  return out.setRGB(red, green, blue);
}
