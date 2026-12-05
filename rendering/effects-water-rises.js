/**
 * Water-surface fish rises and expanding ripple rings near the viewer: each rise spawns concentric GPU-expanded rings on open
 * deep water, and a share of rises also launch a silvery fish arcing clear of the surface and plunging back where the rings start.
 * Zero per-frame allocations.
 * @module
 */

import * as THREE from 'three';
import { shapeBuilder } from '../geometry/flier-shapes.js';
import { placeBankedAt, placement } from '../geometry/placement.js';

const DEFAULT_LEAP = { share: 0.3, time: 0.55, high: 0.32, long: 0.7 };
const DEFAULT_FISH_COLORS = { back: [0.12, 0.15, 0.16], flank: [0.62, 0.66, 0.66] };

/**
 * Expanding water-ripple ring material: each ring instance carries its start timestamp in `aRise`, grows in the vertex shader
 * from `uTime - aRise`, and shades a dark trough behind a bright crest in the fragment shader so rings read over light and dark
 * water alike.
 *
 * @param {object} options
 * @param {{ value: number }} options.time Shared world clock uniform in seconds.
 * @param {number} [options.color=0xe8eef2] Crest tint hex.
 * @param {number} [options.inner=0.78] Inner radius of the ring geometry as a fraction of its unit outer radius.
 * @param {number} [options.life=3.2] Ring lifetime in seconds.
 * @param {number} [options.grow=0.45] Expansion rate in metres per second.
 * @param {[number, number, number]} [options.trough=[0.03, 0.05, 0.06]] Linear RGB colour of the inner ripple trough.
 * @param {string} [options.key='lake-rings'] `customProgramCacheKey` identifying this shader variant.
 * @returns {THREE.MeshBasicMaterial}
 */
export function createRippleRingMaterial({
  time,
  color = 0xe8eef2,
  inner = 0.78,
  life = 3.2,
  grow = 0.45,
  trough = [0.03, 0.05, 0.06],
  key = 'lake-rings',
}) {
  const ringVs = /* glsl */ `
        float age = uTime - aRise;
        vEdge = length(transformed.xz);
        transformed.xz *= 0.04 + age * ${grow.toFixed(2)};
        vFade = age < 0.0 || age > ${life.toFixed(2)} ? 0.0 : pow(1.0 - age / ${life.toFixed(2)}, 2.0);`;
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = time;
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aRise; uniform float uTime; varying float vFade; varying float vEdge;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + ringVs);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFade; varying float vEdge;')
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `#include <opaque_fragment>
        float k = (vEdge - ${inner.toFixed(2)}) / ${(1 - inner).toFixed(2)};
        gl_FragColor.rgb = mix(vec3(${trough[0].toFixed(2)}, ${trough[1].toFixed(2)}, ${trough[2].toFixed(2)}), gl_FragColor.rgb, smoothstep(0.45, 0.6, k));
        gl_FragColor.a *= vFade * sin(3.1416 * k);`,
      );
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

/**
 * Small leaping fish geometry facing +z: a spindle body with darker back and forked tail fin.
 *
 * @param {object} [options]
 * @param {number} [options.length=0.24] Fish length in metres.
 * @param {[number, number, number]} [options.back=[0.12, 0.15, 0.16]] Linear RGB colour along the dorsal back and tail.
 * @param {[number, number, number]} [options.flank=[0.62, 0.66, 0.66]] Linear RGB colour along the silvery flanks.
 * @returns {THREE.BufferGeometry}
 */
export function fishGeometry({ length = 0.24, back = DEFAULT_FISH_COLORS.back, flank = DEFAULT_FISH_COLORS.flank } = {}) {
  const B = shapeBuilder(),
    L = length;
  B.spindle(
    [
      [0.5 * L, 0, 0, 0],
      [0.38 * L, 0.05 * L, 0.08 * L, 0],
      [0.1 * L, 0.08 * L, 0.13 * L, 0.01 * L],
      [-0.2 * L, 0.06 * L, 0.09 * L, 0.01 * L],
      [-0.38 * L, 0.02 * L, 0.03 * L, 0],
    ],
    flank,
    6,
    (i, j) => (j >= 2 && j <= 3 ? back : flank),
  );
  B.tri([0, 0, -0.36 * L], [0, 0.12 * L, -0.52 * L], [0, 0.02 * L, -0.46 * L], back);
  B.tri([0, 0, -0.36 * L], [0, -0.02 * L, -0.46 * L], [0, -0.12 * L, -0.52 * L], back);
  return B.geometry();
}

/**
 * Water-surface rises and occasional leaping fish about the viewer on deep open water.
 *
 * @param {object} options
 * @param {THREE.Object3D} options.parent Scene or group receiving the ring and fish meshes.
 * @param {{ position: { x: number, y: number, z: number } }} options.camera Viewer camera.
 * @param {{ value: number }} options.time Shared world clock uniform in seconds.
 * @param {(x: number, z: number) => number} options.ground Terrain/bed height sampler in metres.
 * @param {number} options.waterLevel Water surface elevation in metres.
 * @param {() => number} options.random Seeded `[0, 1)` random generator.
 * @param {number} [options.rises=12] Simultaneous active rise slots.
 * @param {number} [options.ringsPerRise=3] Concentric rings per rise.
 * @param {number} [options.inner=0.78] Ring inner radius fraction.
 * @param {number} [options.life=3.2] Ring lifetime in seconds.
 * @param {number} [options.grow=0.45] Ring expansion speed in metres per second.
 * @param {[number, number]} [options.near=[5, 50]] Min/max horizontal spawn distance from the viewer in metres.
 * @param {number} [options.close=70] Max altitude above water in metres where rises are drawn.
 * @param {number} [options.deep=0.6] Minimum water depth in metres required for a rise.
 * @param {{ share: number, time: number, high: number, long: number }} [options.leap] Leaping fish fraction, flight time, height, and span.
 * @param {number} [options.fishLength=0.24] Fish length in metres.
 * @param {number} [options.retry=1] Seconds a slot rests before retrying when no deep water was found.
 * @param {string} [options.key='lake-rings'] Shader cache key for the ripple material.
 * @returns {{ rings: THREE.InstancedMesh, fish: THREE.InstancedMesh, update: (elapsed: number) => void }}
 */
export function createWaterRises({
  parent,
  camera,
  time,
  ground,
  waterLevel,
  random: rng,
  rises = 12,
  ringsPerRise = 3,
  inner = 0.78,
  life = 3.2,
  grow = 0.45,
  near = [5, 50],
  close = 70,
  deep = 0.6,
  leap = DEFAULT_LEAP,
  fishLength = 0.24,
  retry = 1,
  key = 'lake-rings',
}) {
  const ringGeo = new THREE.RingGeometry(inner, 1, 48, 1).rotateX(-Math.PI / 2),
    start = new THREE.InstancedBufferAttribute(new Float32Array(rises * ringsPerRise).fill(-99), 1).setUsage(THREE.DynamicDrawUsage);
  ringGeo.setAttribute('aRise', start);
  const rings = new THREE.InstancedMesh(ringGeo, createRippleRingMaterial({ time, inner, life, grow, key }), rises * ringsPerRise),
    fish = new THREE.InstancedMesh(
      fishGeometry({ length: fishLength }),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.5, side: THREE.DoubleSide }),
      rises,
    ),
    spots = new Float32Array(rises * 5),
    place = placement();
  rings.frustumCulled = fish.frustumCulled = false;
  rings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  fish.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  rings.renderOrder = 1;
  parent.add(rings, fish);
  let sleeping = true;

  function pickRise(i, t) {
    for (let tries = 0; tries < 4; tries++) {
      const a = rng() * Math.PI * 2,
        d = near[0] + rng() * (near[1] - near[0]),
        x = camera.position.x + Math.cos(a) * d,
        z = camera.position.z + Math.sin(a) * d;
      if (ground(x, z) > waterLevel - deep) continue;
      const o = i * 5;
      spots[o] = x;
      spots[o + 1] = z;
      spots[o + 2] = t + rng() * life;
      spots[o + 3] = rng() < leap.share ? 1 : 0;
      spots[o + 4] = rng() * Math.PI * 2;
      for (let k = 0; k < ringsPerRise; k++) {
        place.x = x;
        place.y = waterLevel + 0.02;
        place.z = z;
        place.ry = place.rx = place.rz = 0;
        place.s = 1;
        placeBankedAt(rings.instanceMatrix.array, (i * ringsPerRise + k) * 16, place);
        start.array[i * ringsPerRise + k] = spots[o + 2] + (spots[o + 3] ? leap.time : 0) + k * 0.45;
      }
      return true;
    }
    spots[i * 5 + 2] = t + retry - life - (ringsPerRise - 1) * 0.45;
    spots[i * 5 + 3] = 0;
    return false;
  }

  function update(t) {
    const low = camera.position.y - waterLevel < close;
    rings.visible = fish.visible = low;
    if (!low) return;
    let moved = false,
      leaping = 0;
    for (let i = 0; i < rises; i++) {
      const o = i * 5,
        end = spots[o + 2] + (spots[o + 3] ? leap.time : 0) + (ringsPerRise - 1) * 0.45 + life,
        far = Math.hypot(spots[o] - camera.position.x, spots[o + 1] - camera.position.z) > near[1] * 1.5;
      if (sleeping || t > end || far) moved = pickRise(i, t) || moved;
      const u = (t - spots[o + 2]) / leap.time;
      if (!spots[o + 3] || u < 0 || u > 1) continue;
      const h = spots[o + 4];
      place.x = spots[o] + Math.sin(h) * leap.long * (u - 1);
      place.z = spots[o + 1] + Math.cos(h) * leap.long * (u - 1);
      place.y = waterLevel - 0.06 + 4 * leap.high * u * (1 - u);
      place.ry = h;
      place.rx = -Math.atan2(4 * leap.high * (1 - 2 * u), leap.long);
      place.rz = 0;
      place.s = 1;
      placeBankedAt(fish.instanceMatrix.array, leaping * 16, place);
      leaping++;
    }
    sleeping = false;
    fish.count = leaping;
    if (leaping) fish.instanceMatrix.needsUpdate = true;
    if (moved) {
      rings.instanceMatrix.needsUpdate = true;
      start.needsUpdate = true;
    }
  }

  return { rings, fish, update };
}
