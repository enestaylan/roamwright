/**
 * A thick liquid creeping over an uneven floor (`createCreepingPool`), and the heavy drops that feed it (`createHeavyDrip`). The
 * pool finds the low places first, so its edge runs ahead along the joints of a paving and leaves the raised stones as islands
 * till it is deep enough; its rim stands up round and catches the light. The drops swell where they gather, let go, and fall as
 * slowly as they are told to; each sends a ring over the pool.
 *
 * ```js
 * const pool = createCreepingPool({ at: [1, 2], reach: 3, ground: groundAt });
 * scene.add(pool.mesh);
 * pool.update(0.4); // how far it has crept, 0 to 1
 * ```
 *
 * @level part
 * @need blood, tar or lava that creeps over a floor and fills its hollows
 * @module
 */
import * as THREE from 'three';
import { createNoise } from '../../math/numbers/noise.js';
import { clamp, sstep } from '../../math/numbers/scalar.js';

/** Default look of a creeping pool. Metres and seconds; colours linear RGB. */
export const CREEPING_POOL = Object.freeze({
  color: Object.freeze([0.02, 0.2, 0.19]), // where it lies deep
  thin: Object.freeze([0.2, 0.46, 0.43]), // at its edge
  glow: 0.05, // light of its own
  opacity: 0.94,
  climb: 9, // metres of creep a metre of rise in the floor costs it
  ragged: 0.34, // how uneven its edge is, a share of its reach
  rim: 0.09, // metres of creep over which its edge stands up
  lift: 0.012, // how far its face stands off the floor
  roughness: 0.12,
  cell: 0.22, // metres across a cell of its mesh
});

/**
 * How far the pool has to creep to cover a point: its way there, longer uphill and shorter down.
 * @param {number} distance - Metres from where it is fed.
 * @param {number} rise - Metres the floor there stands over the floor where it is fed.
 * @param {number} wander - Noise there, 0 to 1.
 * @param {typeof CREEPING_POOL} [look=CREEPING_POOL]
 * @returns {number} Metres of creep, never less than 0.
 */
export function creepTo(distance, rise, wander, look = CREEPING_POOL) {
  return Math.max(0, distance * (1 + look.ragged * (wander - 0.5) * 2) + rise * look.climb);
}

/**
 * Creates a pool fed at a point of a floor.
 * @param {object} options
 * @param {number[]} options.at - Where it is fed, [x, z] metres in the parent's frame.
 * @param {number} options.reach - The furthest it will ever creep, metres.
 * @param {(x: number, z: number) => number} options.ground - The floor's height.
 * @param {number} [options.seed=5]
 * @param {number[]} [options.color] - And the rest of {@link CREEPING_POOL}.
 * @param {THREE.Object3D | null} [options.parent=null] - Where to add the mesh.
 * @returns {{ mesh: THREE.Mesh, update: (creep: number, ringAge?: number, light?: number) => void, covers: (x: number, z: number) => number, dispose: () => void }}
 *   `update` sets how far it has crept and the seconds since a drop last fell in it; `covers` gives the creep that reaches a point.
 */
export function createCreepingPool(options) {
  const look = { ...CREEPING_POOL, ...options },
    { at, reach, ground } = options,
    { fbm } = createNoise(options.seed ?? 5),
    n = Math.max(8, Math.ceil((reach * 2.2) / look.cell)),
    half = reach * 1.1,
    home = ground(at[0], at[1]),
    covers = (x, z) => creepTo(Math.hypot(x - at[0], z - at[1]), ground(x, z) - home, fbm(x * 0.33 + 4, z * 0.33, 3, 0), look),
    positions = [],
    creeps = [],
    index = [],
    row = n + 1;
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const x = at[0] + (i / n - 0.5) * 2 * half,
        z = at[1] + (j / n - 0.5) * 2 * half;
      positions.push(x, ground(x, z) + look.lift, z);
      creeps.push(covers(x, z));
    }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = j * row + i;
      if (Math.min(creeps[a], creeps[a + 1], creeps[a + row], creeps[a + row + 1]) < reach)
        index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      new Float32Array(positions.length).map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  geometry.setAttribute('aCreep', new THREE.Float32BufferAttribute(creeps, 1));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  const uniforms = {
      uCreep: { value: 0 },
      uRing: { value: new THREE.Vector3(at[0], at[1], 1e3) },
      uThin: { value: new THREE.Vector3(...look.thin) },
      uGlowOwn: { value: look.glow },
      uRimWide: { value: look.rim },
      uDeepAt: { value: Math.max(0.6, reach * 0.55) },
    },
    material = new THREE.MeshStandardMaterial({
      color: new THREE.Color(...look.color),
      roughness: look.roughness,
      metalness: 0,
      transparent: true,
      opacity: look.opacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    });
  material.customProgramCacheKey = () => 'creeping-pool';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aCreep; varying float vCreep; varying vec2 vPool;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCreep = aCreep; vPool = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying float vCreep; varying vec2 vPool;
uniform float uCreep, uGlowOwn, uRimWide, uDeepAt; uniform vec3 uRing, uThin;
float poolHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float poolNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(poolHash(i), poolHash(i + vec2(1, 0)), f.x), mix(poolHash(i + vec2(0, 1)), poolHash(i + 1.0), f.x), f.y);
}
vec3 poolTint = vec3(0.0);`,
      )
      .replace(
        '#include <color_fragment>',
        `/* glsl */
  float poolIn = uCreep - vCreep - 0.06 * (poolNoise(vPool * 7.0) - 0.5), poolSoft = max(fwidth(poolIn), 1e-4);
  if (poolIn < -poolSoft) discard;
  float poolDeep = smoothstep(0.0, uDeepAt, poolIn);
  diffuseColor.rgb = mix(uThin, diffuseColor.rgb, poolDeep) * (0.85 + 0.3 * poolNoise(vPool * 1.7));
  diffuseColor.a *= smoothstep(-poolSoft, poolSoft, poolIn) * mix(0.72, 1.0, smoothstep(0.0, uRimWide * 2.0, poolIn));
  poolTint = diffuseColor.rgb;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
{
  // the rim stands up round, and a ring runs out from the last drop
  float edge = 1.0 - smoothstep(0.0, uRimWide, poolIn), from = length(vPool - uRing.xy), off = from - uRing.z * 0.55;
  float poolHigh = -0.02 * edge * edge + 0.006 * exp(-off * off * 30.0) * cos(off * 28.0) * exp(-uRing.z * 0.9);
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1);
  normal = normalize(abs(det) * normal - sign(det) * (dFdx(poolHigh) * r1 + dFdy(poolHigh) * r2));
}`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += poolTint * uGlowOwn;');
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.renderOrder = 3;
  options.parent?.add(mesh);
  return {
    mesh,
    covers,
    update(creep, ringAge = 1e3, glow = 1) {
      uniforms.uCreep.value = clamp(creep, 0, reach);
      uniforms.uRing.value.z = ringAge;
      uniforms.uGlowOwn.value = look.glow * glow;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

/** Default of a heavy drip. Metres and seconds. */
export const HEAVY_DRIP = Object.freeze({
  every: 4.6, // from one drop to the next
  forming: 0.62, // share of that a drop hangs swelling
  radius: 0.055, // of a drop about to fall
  pull: 2.4, // metres a second squared it falls at
});

/**
 * Where a drip's falling drop is.
 * @param {number} t - Seconds of the clock.
 * @param {number} fall - Metres from where it gathers to where it lands.
 * @param {typeof HEAVY_DRIP} [drip=HEAVY_DRIP]
 * @param {{ hang: number, down: number, ring: number }} [out] - Written: how far the hanging drop has swelled (0 to 1), how far
 *   the falling one is down (-1 when none falls), and the seconds since one landed.
 * @returns {{ hang: number, down: number, ring: number }}
 */
export function dripAt(t, fall, drip = HEAVY_DRIP, out = { hang: 0, down: -1, ring: 0 }) {
  const seconds = Math.sqrt((2 * fall) / drip.pull),
    phase = (((t / drip.every) % 1) + 1) % 1,
    since = ((((t - drip.every * drip.forming) / drip.every) % 1) + 1) % 1, // since the last let go, in turns
    gone = since * drip.every;
  // it lets go at `forming`; a fall longer than one turn is met by the turns before
  out.hang = sstep(0, drip.forming, phase) * (phase < drip.forming ? 1 : 0);
  out.down = gone < seconds ? 0.5 * drip.pull * gone * gone : -1;
  out.ring = gone >= seconds ? gone - seconds : gone + drip.every - seconds;
  return out;
}

/**
 * Creates a drip of heavy drops falling straight down.
 * @param {object} options
 * @param {number[]} options.from - Where the drops gather, [x, y, z] metres.
 * @param {number} options.to - The height they land at.
 * @param {THREE.Material} options.material - What they are drawn with.
 * @param {number} [options.radius] - And the rest of {@link HEAVY_DRIP}. A fall takes at most one `every`.
 * @param {THREE.Object3D | null} [options.parent=null] - Where to add the mesh.
 * @returns {{ mesh: THREE.InstancedMesh, update: (seconds: number) => number, dispose: () => void }} `update` returns the
 *   seconds since a drop last landed, for the pool's ring.
 */
export function createHeavyDrip(options) {
  const drip = { ...HEAVY_DRIP, ...options },
    [x, y, z] = options.from,
    fall = y - options.to;
  drip.every = Math.max(drip.every, Math.sqrt((2 * fall) / drip.pull) + 0.1);
  const geometry = new THREE.SphereGeometry(1, 14, 10),
    mesh = new THREE.InstancedMesh(geometry, options.material, 2),
    matrix = new THREE.Matrix4(),
    now = { hang: 0, down: -1, ring: 0 };
  // a drop: round below, drawn to a tail above
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++)
    if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * (1 - 0.55 * p.getY(i)), p.getY(i) * 1.5, p.getZ(i) * (1 - 0.55 * p.getY(i)));
  geometry.computeVertexNormals();
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  options.parent?.add(mesh);
  const put = (i, wide, tall, height) => {
    matrix.makeScale(wide, tall, wide).setPosition(x, height, z);
    mesh.setMatrixAt(i, matrix);
  };
  return {
    mesh,
    update(t) {
      dripAt(t, fall, drip, now);
      const radius = drip.radius,
        swelled = Math.max(0.001, radius * (0.25 + 0.75 * now.hang) * (now.hang > 0 ? 1 : 0.001)),
        quiver = 1 + 0.06 * Math.sin(now.down * 5);
      put(0, swelled * 0.9, swelled * (1.1 + 0.5 * now.hang), y - radius * now.hang);
      if (now.down < 0) put(1, 0.0001, 0.0001, y);
      else put(1, radius / Math.sqrt(quiver), radius * quiver, y - radius - now.down);
      mesh.instanceMatrix.needsUpdate = true;
      return now.ring;
    },
    dispose() {
      geometry.dispose();
      mesh.dispose();
    },
  };
}
