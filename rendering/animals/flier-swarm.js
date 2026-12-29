/**
 * A swarm of small fliers or ground crawlers as one instanced mesh: flying manners beat wings in the vertex shader via
 * `createSwarmFlight`, while `manner: 'crawl'` drives ground-following instanced loops via `createCrawlFlight`; and the binding of a
 * flier's shape to the graphics card, shared by every swarm of a kind. A shape is handed over as its arrays: nose to +z, in metres,
 * wings spread level, `aW` at each corner how far out along its wing it lies from the hinge (0 on the body).
 *
 * ```js
 * const wing = { position: new Float32Array([0, 0, 0, 0.1, 0, 0.05, 0.1, 0, -0.05]), normal: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), color: new Float32Array(9).fill(0.6), aW: new Float32Array(9) };
 * const swarm = createSwarm({ shape: bindFlierShape(wing), time: { value: 0 }, count: 12, manner: 'hop', anchors: [0, 1, 0, 2, 1.4, 1], random: mulberry32(3) });
 * scene.add(swarm.mesh);
 * ```
 *
 * @level place
 * @need butterflies or moths that hop from perch to perch
 * @module
 */

import * as THREE from 'three';
import { releaseArray, sphereOf } from '../../geometry/meshes/geometry-view.js';
import { geometryView } from '../../geometry/meshes/geometry-view.js';
import { createCrawlFlight, createSwarmFlight } from '../../motion/animals/flier-swarm-flight.js';
import { markSharedGeometry } from '../gpu/dispose-meshes.js';
import { createEyeOrigin } from '../batches/eye-origin.js';

const SHAPE = { position: 3, normal: 3, color: 3, aW: 1 }; // a flier's shape: its arrays and the numbers to a vertex of each

/**
 * How a kind of flier beats its wings: `beat` beats a second, `swing` how far each wing swings at most (radians), and `cup` the
 * share of its length a wing is cupped down at rest. The default is a moth's.
 */
export const SWARM_WINGS = { beat: 14, swing: 0.9, cup: 0.1 };

/**
 * The attributes of a flier's shape from its arrays, with its bounding sphere [x, y, z, r]: shared by every swarm or company of the
 * kind, and each array let go on the page once it is on the graphics card.
 *
 * @param {{ position: Float32Array, normal: Float32Array, color: Float32Array, aW: Float32Array }} arrays
 * @returns {object} The bound attributes, and `sphere`.
 */
export function bindFlierShape(arrays) {
  const source = markSharedGeometry(new THREE.BufferGeometry());
  const attributes = { sphere: sphereOf(arrays.position), source };
  for (const name in SHAPE) {
    const attr = new THREE.BufferAttribute(arrays[name], SHAPE[name]).onUpload(releaseArray);
    attributes[name] = attr;
    source.setAttribute(name, attr);
  }
  return attributes;
}

/**
 * A geometry of a bound flier shape (`bindFlierShape`), for one swarm or company to add instanced attributes of its own to.
 *
 * @param {object} attributes
 * @returns {THREE.BufferGeometry}
 */
function flierShapeGeometry(attributes) {
  const g = attributes.source ? geometryView(attributes.source) : new THREE.BufferGeometry(),
    [x, y, z, r] = attributes.sphere;
  if (!attributes.source) for (const name in SHAPE) g.setAttribute(name, attributes[name]);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y, z), r);
  return g;
}

/**
 * The bound shapes of a world's kinds of flier, each made once: on a worker pool the first time it is asked for (a promise until it
 * comes), or on the page where there is no pool or its job failed.
 *
 * @param {object} options
 * @param {(kind: string) => object | Promise<object>} options.build A kind's arrays, made on the page, or their promise.
 * @param {() => boolean} [options.pooled] Whether a worker pool is there to build on.
 * @param {(job: string, kind: string) => Promise<object>} [options.run] Runs a job on the pool, resolving to the kind's arrays.
 * @param {string} [options.job='swarm shape'] The pool's job that builds a kind.
 * @returns {(kind: string) => object | Promise<object>} A kind's bound shape, or the promise of it.
 */
export function createFlierShapes({ build, pooled = () => false, run = null, job = 'swarm shape' }) {
  const shapes = {};
  return kind => {
    if (shapes[kind]) return shapes[kind];
    const bind = arrays => (shapes[kind] = bindFlierShape(arrays)),
      made = pooled() ? run(job, kind).catch(() => build(kind)) : build(kind);
    shapes[kind] = typeof made.then === 'function' ? made.then(bind) : bind(made);
    return shapes[kind];
  };
}

// The vertex shader's beat: each wing turns about its hinge, the hinge where |x| less its weight lies; a resting flier (beat below 0)
// holds its wings folded close down its sides, drawn in to a share FOLD of their reach as a bat's are.
const BEAT = /* glsl */ `
        if (aW > 0.0) {
          float side = sign(transformed.x), hinge = abs(transformed.x) - aW, b = aFlap.y;
          float a = b >= 0.0 ? b * uSwing * sin(uTime * uBeat * 6.2832 + aFlap.x) - (1.0 - b) * uCup : -1.45;
          float reach = b >= 0.0 ? aW : aW * FOLD;
          transformed.x = side * (hinge + reach * cos(a));
          transformed.y += reach * sin(a);
        }`;

// The swarm's material: vertex colours, its wings beaten in the vertex shader, and the light it catches from a lamp close by
// (`glow`, a share of the lamp's colour added to what it gives off).
function swarmMaterial(wings, time) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }),
    glow = { value: new THREE.Color(0, 0, 0) };
  mat.onBeforeCompile = shader => {
    shader.uniforms.uTime = time;
    shader.uniforms.uGlow = glow;
    shader.uniforms.uBeat = { value: wings.beat };
    shader.uniforms.uSwing = { value: wings.swing };
    shader.uniforms.uCup = { value: wings.cup };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aW; attribute vec2 aFlap; uniform float uTime, uBeat, uSwing, uCup;
const float FOLD = 0.3;`,
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + BEAT);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uGlow * diffuseColor.rgb;');
  };
  mat.customProgramCacheKey = () => 'swarm'; // every kind draws with one program: its beat is the material's own uniforms
  return { mat, glow };
}

// A crawl whose creatures run: one mesh for each moment of the stride at each level, every creature in the one it is at.
function runningCrawl(flight, { run, camera, levels, material, count, castShadow, parent }) {
  const mesh = new THREE.Group(),
    at = new Float32Array(count * 16),
    moments = run.levels[0].length,
    rows = run.levels.map((frames, k) =>
      frames.map(geometry => {
        const one = new THREE.InstancedMesh(geometry, material, count);
        one.castShadow = castShadow && (levels?.[k]?.shadow ?? true);
        one.frustumCulled = false;
        one.count = 0;
        one.visible = false;
        one.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.add(one);
        return one;
      }),
    ),
    reach = run.levels.map((_, k) => (levels?.[k]?.from ?? 0) ** 2),
    all = rows.flat(),
    origin = createEyeOrigin(),
    { base, eye } = origin;
  mesh.visible = false;
  if (parent) parent.add(mesh);
  const update = (t, cx, cz, radius, ground, target) => {
    if (camera) origin.stand(mesh, camera.position, all);
    flight.place(t, cx, cz, radius, ground, at, target, base);
    for (const row of rows) for (const one of row) one.count = 0;
    for (let i = 0; i < count; i++) {
      const o = i * 16,
        dx = camera ? at[o + 12] + base.x - eye.x : 0,
        dz = camera ? at[o + 14] + base.z - eye.z : 0,
        far = dx * dx + dz * dz;
      let l = 0;
      while (l + 1 < rows.length && far >= reach[l + 1]) l++;
      const one = rows[l][flight.momentOf(i, t, run.stride, moments)],
        to = one.instanceMatrix.array,
        first = one.count++ * 16;
      for (let k = 0; k < 16; k++) to[first + k] = at[o + k];
    }
    for (const row of rows)
      for (const one of row) {
        one.visible = one.count > 0;
        if (!one.visible) continue;
        one.instanceMatrix.clearUpdateRanges();
        one.instanceMatrix.addUpdateRange(0, one.count * 16);
        one.instanceMatrix.needsUpdate = true;
      }
  };
  return { mesh, update };
}

/**
 * A swarm of small fliers or ground crawlers as one instanced mesh (`createSwarmFlight` says how flying manners move;
 * `manner: 'crawl'` drives ground-following loops via `createCrawlFlight`).
 *
 * @param {object} options
 * @param {object | Promise<object>} [options.shape] For flying manners: the kind's bound shape (`createFlierShapes`), or the
 *   promise of it (none is drawn till it comes).
 * @param {typeof SWARM_WINGS} [options.wings=SWARM_WINGS] For flying manners: how the kind beats its wings.
 * @param {{ value: number }} [options.time] For flying manners: the clock uniform, in seconds.
 * @param {number} options.count
 * @param {string} options.manner `'hop'` (from perch to perch) or `'crawl'`.
 * @param {Float32Array | number[]} [options.anchors] For flying manners: anchor positions `[x, y, z, ...]`.
 * @param {() => number} [options.random] For flying manners: seeded `[0, 1)` RNG stream.
 * @param {[number, number] | null} [options.bow=null] For `'hop'`: arc bow heading `[x, z]`.
 * @param {THREE.BufferGeometry} [options.geometry] For `'crawl'`: creature geometry.
 * @param {{ levels: THREE.BufferGeometry[][], stride: number }} [options.run] For `'crawl'`, in place of `geometry`: a cast stride
 *   (`createCanineStrideCast`), so that each creature's legs run as it goes; its mesh is then a group of them.
 * @param {{ position: THREE.Vector3 }} [options.camera] The camera the mesh stands by, so that its small bodies stay whole far
 *   from the world's origin; with `run`, each creature's level is chosen by it too.
 * @param {{ from: number, shadow: boolean }[]} [options.levels] With `run`: from how far each level is drawn, and whether it casts a shadow.
 * @param {THREE.Material} [options.material] For `'crawl'`: instanced material.
 * @param {THREE.Object3D | null} [options.parent=null] Optional parent group to attach the mesh to.
 * @param {number} [options.size=1] For `'crawl'`: creature uniform scale.
 * @param {number} [options.pace=1] For `'crawl'`: ground speed in metres per second.
 * @param {number} [options.seed=1] For `'crawl'`: deterministic seed.
 * @param {(a: number, b: number, salt: number) => number} [options.hash] For `'crawl'`: deterministic 2D hash function.
 * @param {boolean} [options.castShadow=true] For `'crawl'`: whether instances cast shadows.
 * @returns {{ mesh: THREE.InstancedMesh | THREE.Group, update: Function, glow?: THREE.Color }}
 */
export function createSwarm({
  shape,
  wings = SWARM_WINGS,
  time,
  count: n,
  manner,
  anchors,
  random,
  bow = null,
  geometry = null,
  run = null,
  camera = null,
  levels = null,
  material = null,
  parent = null,
  size = 1,
  pace = 1,
  seed = 1,
  hash = null,
  castShadow = true,
}) {
  const origin = createEyeOrigin(); // each body is put down from by the camera
  if (manner === 'crawl') {
    const flight = createCrawlFlight({ count: n, size, pace, seed, ...(hash ? { hash } : {}) });
    if (run) return runningCrawl(flight, { run, camera, levels, material, count: n, castShadow, parent });
    const mesh = new THREE.InstancedMesh(geometry, material, n);
    mesh.castShadow = castShadow;
    mesh.frustumCulled = false; // creatures move across the ground and bounds move with them
    mesh.visible = false;
    if (parent) parent.add(mesh);
    const moved = [mesh];
    const update = (t, cx, cz, radius, ground, target) => {
      if (camera) origin.stand(mesh.parent, camera.position, moved);
      flight.place(t, cx, cz, radius, ground, mesh.instanceMatrix.array, target, origin.base);
      mesh.instanceMatrix.needsUpdate = true;
    };
    return { mesh, update };
  }
  const flight = createSwarmFlight({ count: n, anchors, random, bow }),
    flap = new THREE.InstancedBufferAttribute(flight.flap, 2).setUsage(THREE.DynamicDrawUsage),
    { mat, glow } = swarmMaterial(wings, time),
    mesh = new THREE.InstancedMesh(new THREE.BufferGeometry(), mat, n);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  if (parent) parent.add(mesh);
  const take = attributes => {
    mesh.geometry = flierShapeGeometry(attributes).setAttribute('aFlap', flap);
    mesh.count = n;
  };
  if (shape instanceof Promise) {
    mesh.count = 0;
    shape.then(take);
  } else take(shape);
  const moved = [mesh];
  const update = t => {
    if (camera) origin.stand(mesh.parent, camera.position, moved);
    flight.place(t, mesh.instanceMatrix.array, origin.base);
    mesh.instanceMatrix.needsUpdate = true;
    flap.needsUpdate = true;
  };
  return { mesh, update, glow: glow.value };
}
