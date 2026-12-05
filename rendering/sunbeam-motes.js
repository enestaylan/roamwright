/**
 * Procedural dust motes suspended inside architectural sun shafts.
 * Each mote tests its ray along `+uSunDir` against window openings and interior box occluders so
 * motes illuminate strictly inside real sunbeams, shaded with Henyey-Greenstein forward scatter,
 * per-flake tumbling wink, an energy-conserving sub-pixel size floor, and actor wake swirl.
 * @module
 */

import * as THREE from 'three';
import { mulberry32 } from '../math/random.js';

const MAX_WINDOWS = 24;
const MAX_OCCLUDERS = 12;
const ACTOR_SLOTS = 4;
const MIN_PIXEL_RADIUS = 1.1;
const MAX_PIXEL_RADIUS = 11.0;

function pointInBox(px, py, pz, b) {
  const hy = b.hy ?? 0;
  if (Math.abs(py - b.y) >= hy) return false;
  const rx = px - b.x;
  const rz = pz - b.z;
  const ry = b.ry || 0;
  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  const lx = cosY * rx - sinY * rz;
  const lz = sinY * rx + cosY * rz;
  return Math.abs(lx) < (b.hx ?? 0) && Math.abs(lz) < (b.hz ?? 0);
}

function buildWindowApertures(windows) {
  const list = windows ? [...windows] : [];
  if (list.length > MAX_WINDOWS) {
    list.sort((a, b) => (b.w ?? 1) * (b.h ?? 1) * (b.weight ?? 1) - (a.w ?? 1) * (a.h ?? 1) * (a.weight ?? 1));
    list.length = MAX_WINDOWS;
  }
  const centers = [];
  const normals = [];
  const parsed = [];
  for (let i = 0; i < MAX_WINDOWS; i++) {
    if (i < list.length) {
      const w = list[i];
      let nx = w.nx ?? 0;
      let ny = w.ny ?? 0;
      let nz = w.nz ?? 0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
      const hw = Math.max(0.04, (w.w ?? 1) * 0.5);
      const hh = Math.max(0.04, (w.h ?? 1) * 0.5);
      const weight = w.weight ?? 1;
      centers.push(new THREE.Vector4(w.x, w.y, w.z, hw));
      normals.push(new THREE.Vector4(nx, ny, nz, hh * Math.sign(weight >= 0 ? 1 : -1)));

      let ux;
      let uy;
      let uz;
      if (Math.abs(ny) < 0.85) {
        const hLen = Math.hypot(nx, nz) || 1;
        ux = -nz / hLen;
        uy = 0;
        uz = nx / hLen;
      } else {
        ux = 1;
        uy = 0;
        uz = 0;
      }
      const vx = ny * uz - nz * uy;
      const vy = nz * ux - nx * uz;
      const vz = nx * uy - ny * ux;
      parsed.push({
        x: w.x,
        y: w.y,
        z: w.z,
        nx,
        ny,
        nz,
        ux,
        uy,
        uz,
        vx,
        vy,
        vz,
        hw,
        hh,
        weight: Math.max(0, weight),
      });
    } else {
      centers.push(new THREE.Vector4(0, 0, 0, 0));
      normals.push(new THREE.Vector4(0, 1, 0, 0));
    }
  }
  return { count: list.length, centers, normals, parsed };
}

function buildInteriorOccluders(occluders, bounds) {
  const candidates = [];
  const src = occluders ?? [];
  for (let i = 0; i < src.length; i++) {
    const b = src[i];
    const hx = b.hx ?? 0;
    const hy = b.hy ?? 0;
    const hz = b.hz ?? 0;
    if (!(hx > 0.02 && hy > 0.02 && hz > 0.02)) continue;
    // Outer shell walls sit outside or flush with `bounds`; window apertures already mask outer walls cleanly.
    if (bounds) {
      const margin = 0.06;
      if (b.x <= bounds.x0 + margin || b.x >= bounds.x1 - margin || b.z <= bounds.z0 + margin || b.z >= bounds.z1 - margin) {
        continue;
      }
    }
    const ry = b.ry || 0;
    const cosY = Math.cos(ry);
    const sinY = Math.sin(ry);
    const worldHx = Math.abs(cosY) * hx + Math.abs(sinY) * hz;
    const worldHz = Math.abs(sinY) * hx + Math.abs(cosY) * hz;
    candidates.push({
      minX: b.x - worldHx,
      minY: b.y - hy,
      minZ: b.z - worldHz,
      maxX: b.x + worldHx,
      maxY: b.y + hy,
      maxZ: b.z + worldHz,
      volume: worldHx * hy * worldHz,
    });
  }
  candidates.sort((a, b) => b.volume - a.volume);
  if (candidates.length > MAX_OCCLUDERS) candidates.length = MAX_OCCLUDERS;

  const mins = [];
  const maxs = [];
  for (let i = 0; i < MAX_OCCLUDERS; i++) {
    if (i < candidates.length) {
      const c = candidates[i];
      mins.push(new THREE.Vector4(c.minX, c.minY, c.minZ, 1));
      maxs.push(new THREE.Vector4(c.maxX, c.maxY, c.maxZ, 1));
    } else {
      mins.push(new THREE.Vector4(0, 0, 0, 0));
      maxs.push(new THREE.Vector4(0, 0, 0, 0));
    }
  }
  return { count: candidates.length, mins, maxs, list: candidates };
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function rayHitsAabb(px, py, pz, dx, dy, dz, box, maxT) {
  let tMin = 0.04;
  let tMax = maxT;

  if (Math.abs(dx) < 1e-7) {
    if (px < box.minX || px > box.maxX) return false;
  } else {
    const inv = 1 / dx;
    let t1 = (box.minX - px) * inv;
    let t2 = (box.maxX - px) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin >= tMax) return false;
  }

  if (Math.abs(dy) < 1e-7) {
    if (py < box.minY || py > box.maxY) return false;
  } else {
    const inv = 1 / dy;
    let t1 = (box.minY - py) * inv;
    let t2 = (box.maxY - py) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin >= tMax) return false;
  }

  if (Math.abs(dz) < 1e-7) {
    if (pz < box.minZ || pz > box.maxZ) return false;
  } else {
    const inv = 1 / dz;
    let t1 = (box.minZ - pz) * inv;
    let t2 = (box.maxZ - pz) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin >= tMax) return false;
  }

  return true;
}

/**
 * Evaluate sun-shaft visibility [0..1] for a world point `(x, y, z)` along `+sunDir` through
 * `windows` and interior `occluders` (matching the vertex-shader aperture test).
 *
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {{ x: number, y: number, z: number }} sunDir Unit direction toward the sun.
 * @param {Array<{ x: number, y: number, z: number, w: number, h: number, nx: number, ny?: number, nz: number, weight?: number }>} windows
 * @param {Array<{ x: number, y: number, z: number, hx: number, hy: number, hz: number, ry?: number }>} [occluders]
 * @param {{ x0: number, x1: number, y0: number, y1: number, z0: number, z1: number } | null} [bounds]
 */
export function sampleSunbeamShaft(x, y, z, sunDir, windows, occluders = [], bounds = null) {
  const sLen = Math.hypot(sunDir.x, sunDir.y, sunDir.z);
  if (sLen < 1e-5) return 0;
  const sx = sunDir.x / sLen;
  const sy = sunDir.y / sLen;
  const sz = sunDir.z / sLen;
  if (sy <= 0.005) return 0;

  const { parsed } = buildWindowApertures(windows);
  const { list: occList } = buildInteriorOccluders(occluders, bounds);

  let best = 0;
  for (let i = 0; i < parsed.length; i++) {
    const w = parsed[i];
    if (w.weight <= 0) continue;
    const denom = sx * w.nx + sy * w.ny + sz * w.nz;
    if (denom >= -0.02) continue;

    const tHit = ((w.x - x) * w.nx + (w.y - y) * w.ny + (w.z - z) * w.nz) / denom;
    if (tHit <= 0.02) continue;

    const hx = x + sx * tHit - w.x;
    const hy = y + sy * tHit - w.y;
    const hz = z + sz * tHit - w.z;
    const u = Math.abs(hx * w.ux + hy * w.uy + hz * w.uz) / w.hw;
    const v = Math.abs(hx * w.vx + hy * w.vy + hz * w.vz) / w.hh;
    if (u >= 1.04 || v >= 1.04) continue;

    let blocked = false;
    const maxOccT = tHit - 0.12;
    if (maxOccT > 0.05) {
      for (let j = 0; j < occList.length; j++) {
        if (rayHitsAabb(x, y, z, sx, sy, sz, occList[j], maxOccT)) {
          blocked = true;
          break;
        }
      }
    }
    if (blocked) continue;

    const aperture = (1 - smoothstep(0.86, 1.02, u)) * (1 - smoothstep(0.86, 1.02, v)) * Math.min(1, w.weight);
    if (aperture > best) best = aperture;
  }
  return best * smoothstep(0.005, 0.09, sy);
}

const MOTES_VERTEX_SHADER = /* glsl */ `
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

const MOTES_FRAGMENT_SHADER = /* glsl */ `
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

/**
 * Create an interior dust-mote cloud whose particles illuminate strictly inside real window sun shafts
 * and swirl aside when actors walk through them.
 *
 * @param {object} options
 * @param {{ x0: number, x1: number, y0: number, y1: number, z0: number, z1: number }} options.bounds Interior volume bounds in world units.
 * @param {Array<{ x: number, y: number, z: number, w: number, h: number, nx: number, ny?: number, nz: number, weight?: number }>} options.windows Window/doorway openings with inward normals.
 * @param {Array<{ x: number, y: number, z: number, hx: number, hy: number, hz: number, ry?: number }>} [options.occluders] Solid box occluders inside the room.
 * @param {number} [options.count] Number of suspended dust motes (~2000 by default).
 * @param {number} [options.seed] Deterministic PRNG seed for mote positions and flake sizes.
 * @param {{ value: number }} [options.pointScale] Optional shared perspective point-scale uniform.
 */
export function createSunbeamMotes({ bounds, windows = [], occluders = [], count = 2000, seed = 9137, pointScale = { value: 900 } }) {
  if (!bounds || !(bounds.x1 > bounds.x0 && bounds.y1 > bounds.y0 && bounds.z1 > bounds.z0)) {
    throw new TypeError('createSunbeamMotes requires valid { x0, x1, y0, y1, z0, z1 } bounds');
  }
  const moteCount = Math.max(1, Math.floor(count));
  const rng = mulberry32(seed >>> 0);

  const spanX = bounds.x1 - bounds.x0;
  const spanY = bounds.y1 - bounds.y0;
  const spanZ = bounds.z1 - bounds.z0;

  const positions = new Float32Array(moteCount * 3);
  const seeds = new Float32Array(moteCount * 4);
  for (let i = 0; i < moteCount; i++) {
    let px = 0;
    let py = 0;
    let pz = 0;
    for (let attempt = 0; attempt < 6; attempt++) {
      px = bounds.x0 + rng() * spanX;
      py = bounds.y0 + rng() * spanY;
      pz = bounds.z0 + rng() * spanZ;
      let insideSolid = false;
      for (let b = 0; b < occluders.length; b++) {
        if (pointInBox(px, py, pz, occluders[b])) {
          insideSolid = true;
          break;
        }
      }
      if (!insideSolid) break;
    }
    const pi = i * 3;
    positions[pi] = px;
    positions[pi + 1] = py;
    positions[pi + 2] = pz;

    const si = i * 4;
    const sizeSkew = rng();
    seeds[si] = rng(); // phase [0..1]
    seeds[si + 1] = 0.0014 + 0.003 * sizeSkew * sizeSkew; // physical radius in metres (1.4 mm .. 4.4 mm)
    seeds[si + 2] = 0.85 + 2.35 * rng(); // tumble speed (rad/s)
    seeds[si + 3] = 0.55 + 0.9 * rng(); // convection drift scale
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aMoteSeed', new THREE.BufferAttribute(seeds, 4));
  const cx = (bounds.x0 + bounds.x1) * 0.5;
  const cy = (bounds.y0 + bounds.y1) * 0.5;
  const cz = (bounds.z0 + bounds.z1) * 0.5;
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), Math.hypot(spanX, spanY, spanZ) * 0.5 + 2);

  const winUniformData = buildWindowApertures(windows);
  const occUniformData = buildInteriorOccluders(occluders, bounds);

  const actorPositions = [];
  const actorVelocities = [];
  for (let i = 0; i < ACTOR_SLOTS; i++) {
    actorPositions.push(new THREE.Vector4(0, -1000, 0, 0));
    actorVelocities.push(new THREE.Vector4(0, 0, 0, 1.15));
  }

  const uniforms = {
    uTime: { value: 0 },
    uPointScale: pointScale,
    uIntensity: { value: 1 },
    uSunDir: { value: new THREE.Vector3(0.4, 0.5, 0.3).normalize() },
    uSunColor: { value: new THREE.Color(1, 0.92, 0.76) },
    uBoundsMin: { value: new THREE.Vector3(bounds.x0, bounds.y0, bounds.z0) },
    uBoundsSpan: { value: new THREE.Vector3(spanX, spanY, spanZ) },
    uWinCount: { value: winUniformData.count },
    uWinCenter: { value: winUniformData.centers },
    uWinNormal: { value: winUniformData.normals },
    uOccCount: { value: occUniformData.count },
    uOccMin: { value: occUniformData.mins },
    uOccMax: { value: occUniformData.maxs },
    uActors: { value: actorPositions },
    uActorVel: { value: actorVelocities },
  };

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms,
    vertexShader: MOTES_VERTEX_SHADER,
    fragmentShader: MOTES_FRAGMENT_SHADER,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.castShadow = false;
  points.receiveShadow = false;
  points.matrixAutoUpdate = false;
  points.updateMatrix();
  points.renderOrder = 6;

  /**
   * Inject or refresh an actor wake vortex at `(x, y, z)` moving at `(vx, vy, vz)` m/s.
   * Reuses the nearest matching slot or replaces the weakest slot with zero heap allocations.
   */
  function disturbAt(x, y, z, vx = 0, vy = 0, vz = 0, radius = 1.2) {
    if (
      x < bounds.x0 - 1.5 ||
      x > bounds.x1 + 1.5 ||
      y < bounds.y0 - 1.5 ||
      y > bounds.y1 + 1.5 ||
      z < bounds.z0 - 1.5 ||
      z > bounds.z1 + 1.5
    ) {
      return;
    }
    let slot = -1;
    let weakestSlot = 0;
    let weakestStrength = Infinity;
    for (let i = 0; i < ACTOR_SLOTS; i++) {
      const ap = actorPositions[i];
      if (ap.w > 0.01) {
        const dx = ap.x - x;
        const dy = ap.y - y;
        const dz = ap.z - z;
        if (dx * dx + dy * dy + dz * dz < 1.35 * 1.35) {
          slot = i;
          break;
        }
      }
      if (ap.w < weakestStrength) {
        weakestStrength = ap.w;
        weakestSlot = i;
      }
    }
    if (slot < 0) slot = weakestSlot;

    const speed = Math.hypot(vx, vy, vz);
    const targetStrength = Math.min(1.35, 0.28 + speed * 0.42);
    const ap = actorPositions[slot];
    const av = actorVelocities[slot];
    if (ap.w > 0.02) {
      ap.x += (x - ap.x) * 0.45;
      ap.y += (y - ap.y) * 0.45;
      ap.z += (z - ap.z) * 0.45;
      av.x += (vx - av.x) * 0.38;
      av.y += (vy - av.y) * 0.38;
      av.z += (vz - av.z) * 0.38;
      ap.w = Math.max(ap.w, targetStrength);
    } else {
      ap.set(x, y, z, targetStrength);
      av.set(vx, vy, vz, radius);
    }
    av.w = radius;
  }

  /**
   * Advance mote drift, decay actor wakes smoothly, and update sun direction/colour uniforms.
   *
   * @param {number} dt Frame step in seconds.
   * @param {object} [frameState]
   * @param {number} [frameState.time] Absolute elapsed time in seconds (otherwise accumulated from `dt`).
   * @param {{ x: number, y: number, z: number }} [frameState.sunDir] Unit direction toward the sun.
   * @param {{ r: number, g: number, b: number }} [frameState.sunColor] Linear RGB sun radiance tint.
   * @param {number} [frameState.intensity] Overall beam mote visibility multiplier [0..1+].
   * @param {number} [frameState.pointScale] Optional perspective point-scale override.
   */
  function update(dt, frameState) {
    const step = Math.max(0, Math.min(0.25, dt || 0));
    const decay = Math.exp(-step * 1.45);
    for (let i = 0; i < ACTOR_SLOTS; i++) {
      actorPositions[i].w *= decay;
      if (actorPositions[i].w < 0.003) actorPositions[i].w = 0;
      actorVelocities[i].x *= decay;
      actorVelocities[i].y *= decay;
      actorVelocities[i].z *= decay;
    }

    if (frameState) {
      if (typeof frameState.time === 'number') uniforms.uTime.value = frameState.time;
      else uniforms.uTime.value += step;
      if (frameState.sunDir) {
        uniforms.uSunDir.value.set(frameState.sunDir.x, frameState.sunDir.y, frameState.sunDir.z);
      }
      if (frameState.sunColor) {
        uniforms.uSunColor.value.setRGB(frameState.sunColor.r, frameState.sunColor.g, frameState.sunColor.b);
      }
      if (typeof frameState.intensity === 'number') uniforms.uIntensity.value = frameState.intensity;
      if (typeof frameState.pointScale === 'number') uniforms.uPointScale.value = frameState.pointScale;
    } else {
      uniforms.uTime.value += step;
    }
  }

  function sampleShaft(x, y, z, sunDir = uniforms.uSunDir.value) {
    return sampleSunbeamShaft(x, y, z, sunDir, windows, occluders, bounds);
  }

  function dispose() {
    geometry.dispose();
    material.dispose();
  }

  return {
    points,
    uniforms,
    bounds,
    disturbAt,
    update,
    sampleShaft,
    dispose,
  };
}
