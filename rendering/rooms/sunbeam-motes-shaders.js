/**
 * The shaders of the dust in a room's sunbeams (`createSunbeamMotes`), and how many windows, occluders and actors they hold.
 *
 * @level matter
 * @module
 */

/** The most windows whose beams one cloud of dust is lit by. */
export const MAX_WINDOWS = 24;
/** The most boxes (furniture, walls) that shade it. */
export const MAX_OCCLUDERS = 12;
/** The most people whose movement stirs it. */
export const ACTOR_SLOTS = 4;
const MIN_PIXEL_RADIUS = 1.1,
  MAX_PIXEL_RADIUS = 11.0;

/** Drifts each mote, stirs it round the people near it, and lights it where a window's beam falls. */
export const MOTES_VERTEX_SHADER = /* glsl */ `
uniform float uTime;
uniform float uPointScale;
uniform float uIntensity;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uBoundsMin;
uniform vec3 uBoundsSpan;
uniform int uWinCount;
uniform vec4 uWinCenter[${MAX_WINDOWS}];
uniform vec4 uWinNormal[${MAX_WINDOWS}];
uniform int uOccCount;
uniform vec4 uOccMin[${MAX_OCCLUDERS}];
uniform vec4 uOccMax[${MAX_OCCLUDERS}];
uniform vec4 uActors[${ACTOR_SLOTS}];
uniform vec4 uActorVel[${ACTOR_SLOTS}];

attribute vec4 aMoteSeed;
varying vec3 vMoteColor;

bool moteBlockedByAabb(vec3 origin, vec3 dir, vec3 boxMin, vec3 boxMax, float maxT) {
  vec3 safeDir = vec3(
    abs(dir.x) > 1e-6 ? dir.x : 1e-6,
    abs(dir.y) > 1e-6 ? dir.y : 1e-6,
    abs(dir.z) > 1e-6 ? dir.z : 1e-6
  );
  vec3 invD = 1.0 / safeDir;
  vec3 t0 = (boxMin - origin) * invD;
  vec3 t1 = (boxMax - origin) * invD;
  vec3 tSmaller = min(t0, t1);
  vec3 tBigger = max(t0, t1);
  float tEnter = max(0.04, max(tSmaller.x, max(tSmaller.y, tSmaller.z)));
  float tExit = min(maxT, min(tBigger.x, min(tBigger.y, tBigger.z)));
  return tEnter < tExit;
}

float sampleShaftVisibility(vec3 worldPos, vec3 sunDir) {
  float best = 0.0;
  for (int i = 0; i < ${MAX_WINDOWS}; i++) {
    if (i >= uWinCount) break;
    vec3 wCenter = uWinCenter[i].xyz;
    float halfW = uWinCenter[i].w;
    vec3 wNormal = uWinNormal[i].xyz;
    float halfH = abs(uWinNormal[i].w);
    if (halfW <= 0.0 || halfH <= 0.0) continue;

    float denom = dot(sunDir, wNormal);
    if (denom >= -0.02) continue;

    float tHit = dot(wCenter - worldPos, wNormal) / denom;
    if (tHit <= 0.02) continue;

    vec3 hitOffset = worldPos + sunDir * tHit - wCenter;
    vec3 tangentU = abs(wNormal.y) < 0.85
      ? normalize(vec3(-wNormal.z, 0.0, wNormal.x))
      : vec3(1.0, 0.0, 0.0);
    vec3 tangentV = cross(wNormal, tangentU);

    float u = abs(dot(hitOffset, tangentU)) / halfW;
    float v = abs(dot(hitOffset, tangentV)) / halfH;
    if (u >= 1.04 || v >= 1.04) continue;

    bool blocked = false;
    float maxOccT = tHit - 0.12;
    if (maxOccT > 0.05) {
      for (int j = 0; j < ${MAX_OCCLUDERS}; j++) {
        if (j >= uOccCount) break;
        if (moteBlockedByAabb(worldPos, sunDir, uOccMin[j].xyz, uOccMax[j].xyz, maxOccT)) {
          blocked = true;
          break;
        }
      }
    }
    if (blocked) continue;

    float feather = (1.0 - smoothstep(0.86, 1.02, u)) * (1.0 - smoothstep(0.86, 1.02, v));
    best = max(best, feather);
  }
  return best;
}

void main() {
  float sunUp = smoothstep(0.005, 0.09, uSunDir.y) * uIntensity;
  if (sunUp <= 0.001 || uWinCount <= 0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vMoteColor = vec3(0.0);
    return;
  }

  float phase = aMoteSeed.x;
  float radiusMeters = aMoteSeed.y;
  float tumbleRate = aMoteSeed.z;
  float driftScale = aMoteSeed.w;

  // Lazy indoor thermal convection wrapped seamlessly inside the room's air volume.
  float slowT = uTime * 0.14 * driftScale + phase * 6.2831853;
  vec3 drift = vec3(
    sin(slowT * 1.13 + position.z * 0.7) * 0.36 + cos(slowT * 0.47 + position.y * 1.1) * 0.18,
    uTime * 0.022 * driftScale + sin(slowT * 0.83 + position.x * 0.9) * 0.22,
    cos(slowT * 1.07 + position.x * 0.65) * 0.36 + sin(slowT * 0.53 + position.y * 0.95) * 0.18
  );
  vec3 p = uBoundsMin + mod(position - uBoundsMin + drift + uBoundsSpan * 64.0, uBoundsSpan);

  // Actor wake & swirl when characters or the player walk through or cross a sun shaft.
  for (int i = 0; i < ${ACTOR_SLOTS}; i++) {
    float strength = uActors[i].w;
    if (strength <= 0.004) continue;
    vec3 delta = p - uActors[i].xyz;
    float radius = max(uActorVel[i].w, 0.45);
    vec3 ellip = vec3(delta.x, delta.y * 0.56, delta.z);
    float fall = exp(-dot(ellip, ellip) / (radius * radius)) * strength;
    if (fall <= 0.002) continue;

    vec2 horiz = delta.xz;
    float hLen = length(horiz);
    vec2 radial = hLen > 1e-4 ? horiz / hLen : vec2(cos(phase * 6.2831853), sin(phase * 6.2831853));
    float swirlDir = phase > 0.5 ? 1.0 : -1.0;
    vec2 vortex = vec2(-radial.y, radial.x) * swirlDir * (0.65 + 0.35 * sin(uTime * 2.1 + phase * 12.0));
    p.xz += (radial * 0.34 + vortex * 0.38) * fall + uActorVel[i].xz * (0.22 * fall);
    p.y += (0.18 + 0.12 * sin(uTime * 2.7 + phase * 9.0)) * fall + uActorVel[i].y * (0.15 * fall);
  }

  vec4 world4 = modelMatrix * vec4(p, 1.0);
  vec3 worldPos = world4.xyz;
  vec3 sunDir = normalize(uSunDir);

  float shaft = sampleShaftVisibility(worldPos, sunDir) * sunUp;
  if (shaft <= 0.002) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vMoteColor = vec3(0.0);
    return;
  }

  vec4 mvPosition = viewMatrix * world4;
  float depth = -mvPosition.z;
  if (depth <= 0.12) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vMoteColor = vec3(0.0);
    return;
  }

  // Energy-conserving sub-pixel size floor: clamp radius >= 1.1 px and dim by (trueRadius / clampedRadius)^2.
  float trueRadius = radiusMeters * uPointScale / depth;
  float clampedRadius = clamp(trueRadius, ${MIN_PIXEL_RADIUS.toFixed(1)}, ${MAX_PIXEL_RADIUS.toFixed(1)});
  float energyRatio = trueRadius / clampedRadius;
  float energyKeep = energyRatio * energyRatio;

  // Henyey-Greenstein forward scatter toward the sun (g = 0.62) plus mild isotropic side-scatter floor.
  vec3 eyeToMote = normalize(worldPos - cameraPosition);
  float cosTheta = dot(sunDir, eyeToMote);
  float g = 0.62;
  float g2 = g * g;
  float denomHg = max(1.0 + g2 - 2.0 * g * cosTheta, 0.05);
  float hgPhase = (1.0 - g2) / (12.5663706 * denomHg * sqrt(denomHg));
  float scatter = 0.32 + 1.85 * min(hgPhase, 2.6);

  // Per-flake slow tumbling wink as flat dust facets catch the sunbeam.
  float spin = uTime * tumbleRate + phase * 6.2831853;
  float facet = 0.5 + 0.5 * sin(spin) * cos(spin * 0.618 + phase * 3.7);
  float glint = pow(max(sin(spin * 0.77 + phase * 11.3), 0.0), 8.0);
  float wink = 0.38 + 0.62 * smoothstep(0.2, 0.95, facet) + 0.72 * glint;

  float nearFade = smoothstep(0.18, 0.75, depth) * (1.0 - smoothstep(18.0, 32.0, depth));
  vMoteColor = uSunColor * (shaft * energyKeep * scatter * wink * nearFade * 0.68);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = clampedRadius * 2.0;
}
`;

/** Draws a mote as a soft round speck in the beam's light. */
export const MOTES_FRAGMENT_SHADER = /* glsl */ `
varying vec3 vMoteColor;

void main() {
  vec2 d = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(d, d);
  if (r2 > 1.0) discard;
  float spot = exp(-r2 * 3.1) * (1.0 - r2);
  gl_FragColor = vec4(vMoteColor * spot, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}
`;
