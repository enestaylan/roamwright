/**
 * The shadow a column of smoke lays on the ground, without a shadow map.
 *
 * ```js
 * const shadows = createSmokeShadows({ parent: scene, noise: createNoise(7).tfbm });
 * shadows.build();
 * ```
 *
 * @level part
 * @need the shadow a column of smoke lays on the ground
 * @module
 */

import * as THREE from 'three';
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { pixelTexture } from '../gpu/textures.js';

const TEX_SIZE = 64,
  LIFT = 0.1,
  SLOPE_STEP = 2.5,
  MAX_REACH2 = 680 * 680;

const HIDDEN_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0),
  UP = new THREE.Vector3(0, 1, 0),
  _m = new THREE.Matrix4(),
  _qSlope = new THREE.Quaternion(),
  _qYaw = new THREE.Quaternion(),
  _n = new THREE.Vector3(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  _c = new THREE.Color();

function plumeShadowTexture(tilingNoise) {
  return pixelTexture(TEX_SIZE, (u, v, out) => {
    // u along the plume's ground shadow (0.18 near source -> 0.92 downwind/anti-sun tail), v across it.
    const along = (u - 0.18) / 0.76,
      across = (v - 0.5) * 2,
      widen = 0.42 + 0.58 * clamp(along, 0, 1),
      noise = (tilingNoise(u * 1.5, v * 1.5, 4, 3, 617) - 0.5) * 0.28,
      radial = Math.hypot((u - 0.48) / 0.46, across / Math.max(widen, 0.25)) + noise,
      base = sstep(1.02, 0.18, radial) * sstep(-0.22, 0.08, along),
      val = Math.round(255 * clamp(base, 0, 1));
    out[0] = out[1] = out[2] = val;
    out[3] = 255;
  });
}

// How dark a site's column makes the ground under it, 0 for one too small or too thin to cast. A site is `{ type: 'smoke' | 'fire',
// size (metres), rate (particles a second) }`, with `dark` for smoke, `soot` for a fire, and `scene: true` for one staged to be
// seen from close by, which casts from a smaller size.
function columnWeight(site) {
  const size = site.size ?? 1,
    rate = site.rate ?? 0;
  if (site.type === 'smoke') {
    if (size < (site.scene ? 0.85 : 2.1) || rate < 0.6) return 0;
    return clamp((size * 0.11 + 0.12) * Math.min(1.35, 0.55 + (site.dark ?? 0.6) * 0.5), 0.12, 0.52);
  }
  if (site.type === 'fire') {
    const soot = site.soot ?? 0.35;
    if (size < (site.scene ? 0.8 : 1.5) || soot < 0.08 || rate < 1.2) return 0;
    return clamp((size * 0.09 + 0.08) * (0.5 + soot), 0.1, 0.44);
  }
  return 0;
}

/** How low a sun casts such a shadow at all and from where it casts it whole (the sine of its height), and what share of it rain and dust take. */
export const SMOKE_LIGHT = Object.freeze({ low: 0.01, high: 0.16, wet: 0.82, dust: 0.65 });

/**
 * How strongly the sun casts the shadows of smoke now.
 * @param {{ sunDir: THREE.Vector3, day: number, wet?: number, dust?: number }} sky The sun's direction, how much of a day it is, how wet the
 *   air and how thick its dust, each 0 to 1.
 * @param {typeof SMOKE_LIGHT} [by=SMOKE_LIGHT] By what it is weakened.
 * @returns {number} 0 to 1.
 */
export const smokeLight = ({ sunDir, day, wet = 0, dust = 0 }, by = SMOKE_LIGHT) =>
  sstep(by.low, by.high, sunDir.y) * day * (1 - by.wet * wet) * (1 - by.dust * dust);

/**
 * Lays the shadows of smoke over a world each frame, from what is there of it.
 *
 * ```js
 * const shadows = createSmokeShadows({ parent: scene, noise: createNoise(1).tfbm }),
 *   update = smokeShadowsOver(shadows, { sites, eye: camera.position, sky, wind, ground: heightAt });
 * shadows.build();
 * update(); // each frame
 * ```
 *
 * @param {ReturnType<typeof createSmokeShadows>} shadows
 * @param {object} world Read at each frame.
 * @param {object[]} world.sites The fires and columns of smoke, as `update` of the shadows takes them.
 * @param {THREE.Vector3} world.eye Where the viewer is.
 * @param {{ sunDir: THREE.Vector3, day: number, wet?: number, dust?: number }} world.sky As {@link smokeLight} takes it.
 * @param {{ x: number, z: number, speed: number }} world.wind Where it blows, a unit vector, and metres a second.
 * @param {(x: number, z: number) => number} world.ground The ground's height.
 * @param {() => number} [world.waterLevel] Below which none is laid.
 * @param {() => boolean} [world.roofed] Whether the viewer is under a roof, where there is none.
 * @param {() => void} [world.before] Called before a frame that has shadows, for what `accept` asks by.
 * @param {(site: object) => boolean} [world.accept] Which sites cast.
 * @returns {() => void} Call it each frame.
 */
export function smokeShadowsOver(shadows, { sites, eye, sky, wind, ground, waterLevel, roofed = () => false, before = () => {}, accept }) {
  return () => {
    const sun = roofed() ? 0 : smokeLight(sky);
    if (sun > 0.01) before();
    const level = waterLevel ? waterLevel() : -Infinity;
    shadows.update(sites, eye.x, eye.z, sky.sunDir, sun, wind.x * wind.speed, wind.z * wind.speed, ground, level, accept);
  };
}

/**
 * Shadows on the ground under tall columns of smoke and under fires: one instanced mesh that darkens what is drawn under it
 * (multiply blend), a soft plume shape thrown opposite the sun and downwind, lying on the ground's slope. Each frame the columns
 * that matter most (the largest and nearest) take its instances. A hidden first instance keeps its program compiled from
 * start-up.
 *
 * @param {object} options
 * @param {THREE.Object3D} options.parent Where the mesh is added.
 * @param {(u: number, v: number, octaves: number, period: number, seed: number) => number} options.noise Tiling fractal noise
 *   in 0 to 1 (`createNoise(seed).tfbm`), for the plume's ragged edge.
 * @param {number} [options.columns=31] Shadows drawn at most.
 * @param {number} [options.layer=0] The layer the mesh is drawn in.
 * @param {number} [options.renderOrder=2] Its place in the frame: over the ground, under flames and smoke.
 * @param {Record<string, string>} [options.defines] Shader defines for its material (a haze patch's switch, for one).
 * @returns {{ build: () => void, update: Function }} `update(sites, eyeX, eyeZ, sunDirection, sunStrength, windX, windZ, ground,
 *   waterLevel, accept)`: `sites` the list of sites; the eye's place; the sun's direction (unit, towards the sun) and how
 *   strongly it casts now (0 to 1; 0 draws none); the wind's velocity over the ground in metres a second; `ground(x, z)` the
 *   ground's height; `waterLevel` below which no shadow is laid; `accept(site)` to leave sites out.
 */
export function createSmokeShadows({ parent, noise, columns = 31, layer = 0, renderOrder = 2, defines = null }) {
  const total = columns + 1, // slot 0 is the hidden one
    bestSites = new Array(columns).fill(null),
    bestScores = new Float32Array(columns);
  let shadowMesh = null;

  function build() {
    if (shadowMesh) return;
    const material = new THREE.MeshBasicMaterial({
      map: plumeShadowTexture(noise),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      // Standard Three.js fog mixes zero edges toward fogColor, painting dark rectangles under OneMinusSrcColor;
      // enable fog only when a caller opts into a FOG_FADES haze patch that attenuates toward zero.
      fog: Boolean(defines && 'FOG_FADES' in defines),
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -3,
      // Multiply ground colour by (1 - srcColor), fading cleanly to 1 as FOG_FADES dims srcColor in distant haze.
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.ZeroFactor,
      blendDst: THREE.OneMinusSrcColorFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
    });
    if (defines) material.defines = { ...defines };
    const geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    shadowMesh = new THREE.InstancedMesh(geo, material, total);
    shadowMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(total * 3), 3);
    shadowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    shadowMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    shadowMesh.setMatrixAt(0, HIDDEN_MATRIX);
    shadowMesh.setColorAt(0, _c.setRGB(0, 0, 0));
    shadowMesh.count = 1;
    shadowMesh.frustumCulled = false;
    shadowMesh.renderOrder = renderOrder;
    shadowMesh.layers.set(layer);
    parent.add(shadowMesh);
  }

  function update(sites, cx, cz, sunDir, sunStrength, windX, windZ, ground, waterLevel = -Infinity, accept = null) {
    if (!shadowMesh) return;
    if (sunStrength <= 0.01) {
      if (shadowMesh.count !== 1) shadowMesh.count = 1;
      return;
    }

    const maxKeep = columns;
    let chosen = 0;

    for (let i = 0; i < sites.length; i++) {
      const site = sites[i];
      if (accept && !accept(site)) continue;
      const weight = columnWeight(site);
      if (weight <= 0) continue;
      const dx = site.x - cx,
        dz = site.z - cz,
        squared = dx * dx + dz * dz,
        limit2 = site.far ? Math.max(MAX_REACH2, site.far * site.far) : MAX_REACH2;
      if (squared > limit2) continue;
      const score = (weight * (site.size ?? 1)) / (1 + squared * 0.00004);
      if (chosen < maxKeep) {
        bestSites[chosen] = site;
        bestScores[chosen] = score;
        chosen++;
      } else {
        let minIdx = 0;
        for (let k = 1; k < chosen; k++) if (bestScores[k] < bestScores[minIdx]) minIdx = k;
        if (score > bestScores[minIdx]) {
          bestSites[minIdx] = site;
          bestScores[minIdx] = score;
        }
      }
    }

    if (!chosen) {
      if (shadowMesh.count !== 1) shadowMesh.count = 1;
      return;
    }

    const sunSlope = 1 / Math.max(sunDir.y, 0.24),
      wx = windX,
      wz = windZ;

    let slot = 1;
    for (let i = 0; i < chosen; i++) {
      const site = bestSites[i],
        size = Math.max(site.size ?? 1, 0.9),
        weight = columnWeight(site),
        plumeRise = clamp(size * 5.2, 6, 38),
        // Plume drifts downwind as it climbs and casts its shadow opposite the sun.
        throwX = wx * (plumeRise * 0.14) - sunDir.x * plumeRise * sunSlope * 0.55,
        throwZ = wz * (plumeRise * 0.14) - sunDir.z * plumeRise * sunSlope * 0.55,
        throwLen = Math.hypot(throwX, throwZ),
        halfLen = clamp(size * 2.1 + throwLen * 0.55, 3.2, 46),
        halfWid = clamp(size * 1.65 + throwLen * 0.16, 2.4, 24),
        yaw = throwLen > 0.05 ? Math.atan2(-throwZ, throwX) : 0,
        midX = site.x + throwX * 0.42,
        midZ = site.z + throwZ * 0.42,
        gy = ground(midX, midZ);
      if (!Number.isFinite(gy)) continue;
      if (gy < waterLevel - 0.15) continue;

      const nx = (ground(midX - SLOPE_STEP, midZ) - ground(midX + SLOPE_STEP, midZ)) / (2 * SLOPE_STEP),
        nz = (ground(midX, midZ - SLOPE_STEP) - ground(midX, midZ + SLOPE_STEP)) / (2 * SLOPE_STEP);
      _qSlope.setFromUnitVectors(UP, _n.set(Number.isFinite(nx) ? nx : 0, 1, Number.isFinite(nz) ? nz : 0).normalize());
      _qYaw.setFromAxisAngle(UP, yaw);
      _qSlope.multiply(_qYaw);

      shadowMesh.setMatrixAt(slot, _m.compose(_p.set(midX, gy + LIFT, midZ), _qSlope, _s.set(halfLen, 1, halfWid)));
      const darkness = weight * sunStrength;
      shadowMesh.setColorAt(slot, _c.setRGB(darkness * 1.04, darkness, darkness * 0.95));
      slot++;
    }

    shadowMesh.count = slot;
    if (slot > 1) {
      shadowMesh.instanceMatrix.clearUpdateRanges();
      shadowMesh.instanceMatrix.addUpdateRange(16, (slot - 1) * 16);
      shadowMesh.instanceMatrix.needsUpdate = true;
      shadowMesh.instanceColor.clearUpdateRanges();
      shadowMesh.instanceColor.addUpdateRange(3, (slot - 1) * 3);
      shadowMesh.instanceColor.needsUpdate = true;
    }
  }

  return { build, update };
}
