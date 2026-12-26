/**
 * Procedural dust motes suspended inside architectural sun shafts.
 * Each mote tests its ray along `+uSunDir` against window openings and interior box occluders so
 * motes illuminate strictly inside real sunbeams, shaded with Henyey-Greenstein forward scatter,
 * per-flake tumbling wink, an energy-conserving sub-pixel size floor, and actor wake swirl.
 *
 * @level part
 * @module
 */

import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { MAX_WINDOWS, MAX_OCCLUDERS, ACTOR_SLOTS, MOTES_FRAGMENT_SHADER, MOTES_VERTEX_SHADER } from './sunbeam-motes-shaders.js';

function pointInBox(px, py, pz, box) {
  const hy = box.hy ?? 0;
  if (Math.abs(py - box.y) >= hy) return false;
  const rx = px - box.x;
  const rz = pz - box.z;
  const ry = box.ry || 0;
  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  const lx = cosY * rx - sinY * rz;
  const lz = sinY * rx + cosY * rz;
  return Math.abs(lx) < (box.hx ?? 0) && Math.abs(lz) < (box.hz ?? 0);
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
      const opening = list[i];
      let nx = opening.nx ?? 0;
      let ny = opening.ny ?? 0;
      let nz = opening.nz ?? 0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
      const halfWidth = Math.max(0.04, (opening.w ?? 1) * 0.5);
      const halfHeight = Math.max(0.04, (opening.h ?? 1) * 0.5);
      const weight = opening.weight ?? 1;
      centers.push(new THREE.Vector4(opening.x, opening.y, opening.z, halfWidth));
      normals.push(new THREE.Vector4(nx, ny, nz, halfHeight * Math.sign(weight >= 0 ? 1 : -1)));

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
        x: opening.x,
        y: opening.y,
        z: opening.z,
        nx,
        ny,
        nz,
        ux,
        uy,
        uz,
        vx,
        vy,
        vz,
        hw: halfWidth,
        hh: halfHeight,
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
    const box = src[i];
    const hx = box.hx ?? 0;
    const hy = box.hy ?? 0;
    const hz = box.hz ?? 0;
    if (!(hx > 0.02 && hy > 0.02 && hz > 0.02)) continue;
    // Outer shell walls sit outside or flush with `bounds`; window apertures already mask outer walls cleanly.
    if (bounds) {
      const margin = 0.06;
      if (box.x <= bounds.x0 + margin || box.x >= bounds.x1 - margin || box.z <= bounds.z0 + margin || box.z >= bounds.z1 - margin) {
        continue;
      }
    }
    const ry = box.ry || 0;
    const cosY = Math.cos(ry);
    const sinY = Math.sin(ry);
    const worldHx = Math.abs(cosY) * hx + Math.abs(sinY) * hz;
    const worldHz = Math.abs(sinY) * hx + Math.abs(cosY) * hz;
    candidates.push({
      minX: box.x - worldHx,
      minY: box.y - hy,
      minZ: box.z - worldHz,
      maxX: box.x + worldHx,
      maxY: box.y + hy,
      maxZ: box.z + worldHz,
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
 * @param {Array<{ x: number, y: number, z: number, w: number, h: number, nx: number, ny?: number, nz: number, weight?: number }>}
 *   windows
 * @param {Array<{ x: number, y: number, z: number, hx: number, hy: number, hz: number, ry?: number }>} [occluders]
 * @param {{ x0: number, x1: number, y0: number, y1: number, z0: number, z1: number } | null} [bounds]
 * @returns {number} How much of the sun reaches the point, 0 to 1.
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
    const opening = parsed[i];
    if (opening.weight <= 0) continue;
    const denom = sx * opening.nx + sy * opening.ny + sz * opening.nz;
    if (denom >= -0.02) continue;

    const tHit = ((opening.x - x) * opening.nx + (opening.y - y) * opening.ny + (opening.z - z) * opening.nz) / denom;
    if (tHit <= 0.02) continue;

    const hx = x + sx * tHit - opening.x;
    const hy = y + sy * tHit - opening.y;
    const hz = z + sz * tHit - opening.z;
    const u = Math.abs(hx * opening.ux + hy * opening.uy + hz * opening.uz) / opening.hw;
    const v = Math.abs(hx * opening.vx + hy * opening.vy + hz * opening.vz) / opening.hh;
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

    const aperture = (1 - smoothstep(0.86, 1.02, u)) * (1 - smoothstep(0.86, 1.02, v)) * Math.min(1, opening.weight);
    if (aperture > best) best = aperture;
  }
  return best * smoothstep(0.005, 0.09, sy);
}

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
    const positionAt = i * 3;
    positions[positionAt] = px;
    positions[positionAt + 1] = py;
    positions[positionAt + 2] = pz;

    const seedAt = i * 4;
    const sizeSkew = rng();
    seeds[seedAt] = rng(); // phase [0..1]
    seeds[seedAt + 1] = 0.0014 + 0.003 * sizeSkew * sizeSkew; // physical radius in metres (1.4 mm .. 4.4 mm)
    seeds[seedAt + 2] = 0.85 + 2.35 * rng(); // tumble speed (rad/s)
    seeds[seedAt + 3] = 0.55 + 0.9 * rng(); // convection drift scale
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
      const place = actorPositions[i];
      if (place.w > 0.01) {
        const dx = place.x - x;
        const dy = place.y - y;
        const dz = place.z - z;
        if (dx * dx + dy * dy + dz * dz < 1.35 * 1.35) {
          slot = i;
          break;
        }
      }
      if (place.w < weakestStrength) {
        weakestStrength = place.w;
        weakestSlot = i;
      }
    }
    if (slot < 0) slot = weakestSlot;

    const speed = Math.hypot(vx, vy, vz);
    const targetStrength = Math.min(1.35, 0.28 + speed * 0.42);
    const place = actorPositions[slot];
    const pace = actorVelocities[slot];
    if (place.w > 0.02) {
      place.x += (x - place.x) * 0.45;
      place.y += (y - place.y) * 0.45;
      place.z += (z - place.z) * 0.45;
      pace.x += (vx - pace.x) * 0.38;
      pace.y += (vy - pace.y) * 0.38;
      pace.z += (vz - pace.z) * 0.38;
      place.w = Math.max(place.w, targetStrength);
    } else {
      place.set(x, y, z, targetStrength);
      pace.set(vx, vy, vz, radius);
    }
    pace.w = radius;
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
