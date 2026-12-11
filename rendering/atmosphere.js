/**
 * Shared atmospheric scattering and per-channel Rayleigh-like extinction model.
 * Guarantees that the sky dome at the horizon (`dir.y = 0`), height haze on distant terrain/flocks,
 * water sky reflections, cloud ambient, and particles evaluate the exact same radiance so distant
 * land melts into the sky behind it without horizon seams on any land or hour.
 * @module
 */

/** Shared GLSL functions used by `sky.js`, `height-haze.js`, and `particles.js`. */
export const ATMOSPHERE_GLSL = `/* glsl */
  vec3 atmosphereTransmittance(float opticalDepth) {
    return exp(-vec3(0.9, 1.0, 1.16) * max(opticalDepth, 0.0));
  }

  // The sun's lobes over a base colour col, up the direction's height (0 on the horizon). A lobe whose weight is zero
  // adds exactly nothing, so it is skipped: the low-sun lobes at midday, the day lobe at night.
  vec3 atmosphereLobes(vec3 col, float sd, float up, vec3 sunCol, vec4 state) {
    float day = state.x, low = state.y, dusk = state.z;
    col += vec3(1.0, 0.42, 0.14) * dusk * pow(sd, 6.0) * (1.0 - up) * 0.7;
    if (low > 0.0) col += sunCol * low * (pow(sd, 3.0) * 0.3 + pow(sd, 14.0) * 0.35) * (1.0 - 0.75 * up);
    if (day > 0.0) col += sunCol * day * (pow(sd, 48.0) * 0.22) * (1.0 - 0.45 * low) * (1.0 - 0.65 * up);
    return col;
  }

  vec3 atmosphereHorizonBase(vec3 dir, vec3 sunDir, vec3 zenith, vec3 horizon, float low) {
    float toSun = dot(dir, sunDir) * 0.5 + 0.5;
    return mix(mix(horizon, zenith, 0.5 * low), horizon, toSun * toSun);
  }

  // Shared sky radiance along normalized world direction 'dir' (state = vec4(day, low, dusk, dust)).
  // At dir.y == 0 this equals the exact horizon radiance behind distant terrain.
  vec3 atmosphereSky(vec3 dir, vec3 sunDir, vec3 zenith, vec3 horizon, vec3 sunCol, vec4 state) {
    float up = max(dir.y, 0.0);
    float sd = max(dot(dir, sunDir), 0.0);
    vec3 col = mix(atmosphereHorizonBase(dir, sunDir, zenith, horizon, state.y), zenith, pow(up, mix(0.42, 0.3, state.y)));
    return atmosphereLobes(col, sd, up, sunCol, state);
  }

  // Exact horizontal haze target along view vector 'viewRay' so opticalDepth -> inf matches atmosphereSky at dir.y = 0
  // (there the zenith's share, pow(0, k), is 0): height haze reads it on every fogged pixel.
  vec3 atmosphereHorizon(vec3 viewRay, vec3 sunDir, vec3 zenith, vec3 horizon, vec3 sunCol, vec4 state) {
    vec2 horiz = viewRay.xz;
    float lenH = length(horiz);
    vec3 flatDir = lenH > 1e-4 ? vec3(horiz.x / lenH, 0.0, horiz.y / lenH) : vec3(0.0, 0.0, 1.0);
    return atmosphereLobes(atmosphereHorizonBase(flatDir, sunDir, zenith, horizon, state.y), max(dot(flatDir, sunDir), 0.0), 0.0, sunCol, state);
  }
`;

/**
 * Evaluates the exact same horizon radiance on the CPU for water reflections, cloud ambient, and particle uniforms.
 *
 * @param {number} dirX Horizontal X component of look/sun direction.
 * @param {number} dirZ Horizontal Z component of look/sun direction.
 * @param {object} params `{ sunDir, zenith, horizon, sunCol, day, low, dusk }`
 * @param {import('three').Color} out Pre-allocated `THREE.Color` written in place.
 */
export function sampleAtmosphereHorizon(dirX, dirZ, params, out) {
  const len = Math.hypot(dirX, dirZ) || 1,
    dx = dirX / len,
    dz = dirZ / len,
    { sunDir, zenith, horizon, sunCol, day = 1, low = 0, dusk = 0 } = params,
    dotSun = dx * sunDir.x + dz * sunDir.z,
    sd = Math.max(dotSun, 0),
    toSun = dotSun * 0.5 + 0.5,
    ts2 = toSun * toSun,
    antiMix = 0.5 * low;

  const antiR = horizon.r + (zenith.r - horizon.r) * antiMix,
    antiG = horizon.g + (zenith.g - horizon.g) * antiMix,
    antiB = horizon.b + (zenith.b - horizon.b) * antiMix;

  let r = antiR + (horizon.r - antiR) * ts2,
    g = antiG + (horizon.g - antiG) * ts2,
    b = antiB + (horizon.b - antiB) * ts2;

  if (dusk > 0 && sd > 0) {
    const p6 = sd ** 6 * dusk * 0.7;
    r += 1.0 * p6;
    g += 0.42 * p6;
    b += 0.14 * p6;
  }
  if (low > 0 && sd > 0) {
    const lowGlow = low * (sd ** 3 * 0.3 + sd ** 14 * 0.35);
    r += sunCol.r * lowGlow;
    g += sunCol.g * lowGlow;
    b += sunCol.b * lowGlow;
  }
  if (day > 0 && sd > 0) {
    const dayGlow = day * (sd ** 48 * 0.22) * (1 - 0.45 * low);
    r += sunCol.r * dayGlow;
    g += sunCol.g * dayGlow;
    b += sunCol.b * dayGlow;
  }

  return out.setRGB(r, g, b);
}
