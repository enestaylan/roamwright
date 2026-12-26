/**
 * Water-surface fish rises and expanding ripple rings near the viewer: each rise spawns concentric GPU-expanded rings on open
 * deep water, and a share of rises also launch a fish that throws itself clear of the surface, its tail still beating and the water
 * streaming off it, and plunges back where the rings start.
 *
 * @level place
 * @module
 */

import * as THREE from 'three';
import { placeBankedAt, placement } from '../../geometry/builder/placement.js';
import { createSmallFish } from '../animals/fish-shoal.js';
import { createThrownWater } from '../water/thrown-water.js';

const DEFAULT_LEAP = { share: 0.3, time: 0.55, high: 0.32, long: 0.7 };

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
  mat.onBeforeCompile = shader => {
    shader.uniforms.uTime = time;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aRise; uniform float uTime; varying float vFade; varying float vEdge;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + ringVs);
    shader.fragmentShader = shader.fragmentShader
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
 * @param {(motion: object) => THREE.Material} options.material Makes the fish's hide, moved by its own motion.
 * @returns {{ rings: THREE.InstancedMesh, fish: THREE.Group, water: THREE.InstancedMesh, update: (elapsed: number) => void }}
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
  material,
}) {
  const ringGeo = new THREE.RingGeometry(inner, 1, 48, 1).rotateX(-Math.PI / 2),
    start = new THREE.InstancedBufferAttribute(new Float32Array(rises * ringsPerRise).fill(-99), 1).setUsage(THREE.DynamicDrawUsage);
  ringGeo.setAttribute('aRise', start);
  const rings = new THREE.InstancedMesh(ringGeo, createRippleRingMaterial({ time, inner, life, grow, key }), rises * ringsPerRise),
    leapers = createSmallFish({ count: rises, material, eye: camera.position, within: 12 }),
    fish = leapers.mesh,
    thrown = createThrownWater({ count: rises * 24, size: 0.012 }),
    wet = new Uint8Array(rises), // whether its water has been thrown: as it breaks out, and as it falls in
    spots = new Float32Array(rises * 5),
    place = placement();
  rings.frustumCulled = false;
  rings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  rings.renderOrder = 1;
  parent.add(rings, fish, thrown.mesh);
  let sleeping = true;

  function pickRise(i, t) {
    for (let tries = 0; tries < 4; tries++) {
      const a = rng() * Math.PI * 2,
        d = near[0] + rng() * (near[1] - near[0]),
        x = camera.position.x + Math.cos(a) * d,
        z = camera.position.z + Math.sin(a) * d;
      if (ground(x, z) > waterLevel - deep) continue;
      const offset = i * 5;
      spots[offset] = x;
      spots[offset + 1] = z;
      spots[offset + 2] = t + rng() * life;
      spots[offset + 3] = rng() < leap.share ? 1 : 0;
      spots[offset + 4] = rng() * Math.PI * 2;
      for (let k = 0; k < ringsPerRise; k++) {
        place.x = x;
        place.y = waterLevel + 0.02;
        place.z = z;
        place.ry = place.rx = place.rz = 0;
        place.s = 1;
        placeBankedAt(rings.instanceMatrix.array, (i * ringsPerRise + k) * 16, place);
        start.array[i * ringsPerRise + k] = spots[offset + 2] + (spots[offset + 3] ? leap.time : 0) + k * 0.45;
      }
      return true;
    }
    spots[i * 5 + 2] = t + retry - life - (ringsPerRise - 1) * 0.45;
    spots[i * 5 + 3] = 0;
    return false;
  }

  function update(t) {
    const low = camera.position.y - waterLevel < close;
    rings.visible = fish.visible = thrown.mesh.visible = low;
    if (!low) return;
    let moved = false;
    leapers.begin();
    for (let i = 0; i < rises; i++) {
      const offset = i * 5,
        end = spots[offset + 2] + (spots[offset + 3] ? leap.time : 0) + (ringsPerRise - 1) * 0.45 + life,
        far = Math.hypot(spots[offset] - camera.position.x, spots[offset + 1] - camera.position.z) > near[1] * 1.5;
      if (sleeping || t > end || far) {
        moved = pickRise(i, t) || moved;
        wet[i] = 0;
      }
      const u = (t - spots[offset + 2]) / leap.time;
      if (!spots[offset + 3] || u < 0) continue;
      const heading = spots[offset + 4],
        ahead = leap.long * (Math.min(u, 1) - 1),
        x = spots[offset] + Math.sin(heading) * ahead,
        z = spots[offset + 1] + Math.cos(heading) * ahead,
        stage = u > 0.9 ? 2 : u > 0.06 ? 1 : 0;
      if (stage > wet[i]) {
        // a crown of drops where it breaks out, a taller one where it falls in
        thrown.throwUp({
          x,
          y: waterLevel,
          z,
          count: stage === 2 ? 14 : 9,
          up: stage === 2 ? 1.5 : 1.1,
          out: 0.55,
          along: [Math.sin(heading) * 0.7, Math.cos(heading) * 0.7],
          time: t,
          seed: i * 31 + stage,
        });
        wet[i] = stage;
      }
      if (u > 1) continue;
      const rise = 4 * leap.high * u * (1 - u);
      leapers.put(
        x,
        waterLevel - 0.06 + rise,
        z,
        heading,
        -Math.atan2(4 * leap.high * (1 - 2 * u), leap.long),
        0.5 * Math.sin(i * 7 + u * 3),
        fishLength,
        t * 60 + i,
        1,
        0.5 * Math.sin(u * 9 + i),
      );
    }
    sleeping = false;
    leapers.end();
    thrown.update(t);
    if (moved) {
      rings.instanceMatrix.needsUpdate = true;
      start.needsUpdate = true;
    }
  }

  return { rings, fish, water: thrown.mesh, update };
}
