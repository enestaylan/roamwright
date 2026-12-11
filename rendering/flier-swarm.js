import * as THREE from 'three';
import { releaseArray, sphereOf } from '../geometry/builder.js';
import { geometryView } from '../geometry/geometry-view.js';
import { createCrawlFlight, createSwarmFlight } from '../motion/flier-swarm-flight.js';
import { markSharedGeometry } from './dispose-meshes.js';

// ════════════════════════════════════════════════════════════════════════
//  A swarm of small fliers or ground crawlers as one instanced mesh: flying manners beat wings in the vertex shader via
//  `createSwarmFlight`, while `manner: 'crawl'` drives ground-following instanced loops via `createCrawlFlight`; and the binding
//  of a flier's shape (the arrays of `geometry/flier-shapes.js`) to the graphics card, shared by every swarm of a kind.
// ════════════════════════════════════════════════════════════════════════
const SHAPE = { position: 3, normal: 3, color: 3, aW: 1 }; // a flier's shape: its arrays and the numbers to a vertex of each

/**
 * How a kind of flier beats its wings: `beat` beats a second, `swing` how far each wing swings at most (radians), and `cup` the
 * share of its length a wing is cupped down at rest. The default is a moth's.
 */
export const SWARM_WINGS = { beat: 14, swing: 0.9, cup: 0.1 };

/**
 * Wingbeat preset for a small fast-beating fly.
 */
export const FLY_WINGS = { beat: 40, swing: 0.6, cup: 0.05 };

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
export function flierShapeGeometry(attributes) {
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
 * @param {(kind: string) => object} options.build A kind's arrays, made on the page (`flierArrays(...)`).
 * @param {() => boolean} [options.pooled] Whether a worker pool is there to build on.
 * @param {(job: string, kind: string) => Promise<object>} [options.run] Runs a job on the pool, resolving to the kind's arrays.
 * @param {string} [options.job='swarm shape'] The pool's job that builds a kind.
 * @returns {(kind: string) => object | Promise<object>} A kind's bound shape, or the promise of it.
 */
export function createFlierShapes({ build, pooled = () => false, run = null, job = 'swarm shape' }) {
  const shapes = {};
  return kind => {
    const here = () => (shapes[kind] = bindFlierShape(build(kind)));
    if (!shapes[kind]) shapes[kind] = pooled() ? run(job, kind).then(arrays => (shapes[kind] = bindFlierShape(arrays)), here) : here();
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
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = time;
    sh.uniforms.uGlow = glow;
    sh.uniforms.uBeat = { value: wings.beat };
    sh.uniforms.uSwing = { value: wings.swing };
    sh.uniforms.uCup = { value: wings.cup };
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aW; attribute vec2 aFlap; uniform float uTime, uBeat, uSwing, uCup;
const float FOLD = 0.3;`,
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + BEAT);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uGlow * diffuseColor.rgb;');
  };
  mat.customProgramCacheKey = () => 'swarm'; // every kind draws with one program: its beat is the material's own uniforms
  return { mat, glow };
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
 * @param {string} options.manner A flying manner (`hover`, `cloud`, `jitter`, `dart`, `hop`, `forage`) or `'crawl'`.
 * @param {Float32Array | number[]} [options.anchors] For flying manners: anchor positions `[x, y, z, ...]`.
 * @param {number} [options.spread=1]
 * @param {() => number} [options.random] For flying manners: seeded `[0, 1)` RNG stream.
 * @param {[number, number] | null} [options.bow=null] For `'hop'`: arc bow heading `[x, z]`.
 * @param {THREE.BufferGeometry} [options.geometry] For `'crawl'`: creature geometry.
 * @param {THREE.Material} [options.material] For `'crawl'`: instanced material.
 * @param {THREE.Object3D | null} [options.parent=null] Optional parent group to attach the mesh to.
 * @param {number} [options.size=1] For `'crawl'`: creature uniform scale.
 * @param {number} [options.pace=1] For `'crawl'`: ground speed in metres per second.
 * @param {number} [options.seed=1] For `'crawl'`: deterministic seed.
 * @param {(a: number, b: number, salt: number) => number} [options.hash] For `'crawl'`: deterministic 2D hash function.
 * @param {boolean} [options.castShadow=true] For `'crawl'`: whether instances cast shadows.
 * @returns {{ mesh: THREE.InstancedMesh, update: Function, glow?: THREE.Color }}
 */
export function createSwarm({
  shape,
  wings = SWARM_WINGS,
  time,
  count: n,
  manner,
  anchors,
  spread = 1,
  random,
  bow = null,
  geometry = null,
  material = null,
  parent = null,
  size = 1,
  pace = 1,
  seed = 1,
  hash = null,
  castShadow = true,
}) {
  if (manner === 'crawl') {
    const flight = createCrawlFlight({ count: n, size, pace, seed, ...(hash ? { hash } : {}) }),
      mesh = new THREE.InstancedMesh(geometry, material, n);
    mesh.castShadow = castShadow;
    mesh.frustumCulled = false; // creatures move across the ground and bounds move with them
    mesh.visible = false;
    if (parent) parent.add(mesh);
    const update = (t, cx, cz, radius, ground, target) => {
      flight.place(t, cx, cz, radius, ground, mesh.instanceMatrix.array, target);
      mesh.instanceMatrix.needsUpdate = true;
    };
    return { mesh, update };
  }
  const flight = createSwarmFlight({ count: n, manner, anchors, spread, random, bow }),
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
  const update = (t, settled = 0) => {
    flight.place(t, mesh.instanceMatrix.array, settled);
    mesh.instanceMatrix.needsUpdate = true;
    flap.needsUpdate = true;
  };
  return { mesh, update, glow: glow.value };
}
