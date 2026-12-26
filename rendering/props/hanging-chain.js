/**
 * A chain of iron links hanging between points (`createHangingChain`): one instanced mesh of a link, drawn along every span
 * between `begin()` and `finish()`, each link turned along the span's sagging curve and the alternate ones a quarter round, so
 * the chain reads as links and not a rod. The caller writes a span's ends into `from` and `to` and calls `addSpan()`: nothing is
 * made in a frame.
 *
 * ```js
 * import * as THREE from 'three';
 * import { createHangingChain } from 'roamwright/rendering/props/hanging-chain.js';
 *
 * const chain = createHangingChain({ parent: new THREE.Group(), spans: 1 });
 * // each frame, between two things that move
 * chain.begin();
 * chain.from.set(0, 2, 0);
 * chain.to.set(1.5, 1.2, 0);
 * chain.addSpan();
 * chain.finish();
 * ```
 *
 * @level part
 * @need a chain between two things that both move
 * @module
 */

import * as THREE from 'three';

/** Default size and look of a hanging chain. */
export const HANGING_CHAIN_DEFAULTS = Object.freeze({
  links: 16, // links to a span
  radius: 0.045, // metres: a link's ring
  tube: 0.012, // metres: a link's wire
  stretch: 2.2, // how far each link is drawn along its axis: an oval link
  sag: Object.freeze([0.12, 0.7, 0.15]), // metres: the least sag of a span, and how its sag falls with its length
  color: 0x2a2826, // sRGB hex of the iron
  metalness: 0.7,
  roughness: 0.55,
  wireSegments: 8, // segments round a link's ring
});

let sharedLink = null;
/** The default link geometry, made once and shared by every chain on a page. */
export const defaultLinkGeometry = () =>
  (sharedLink ??= new THREE.TorusGeometry(
    HANGING_CHAIN_DEFAULTS.radius,
    HANGING_CHAIN_DEFAULTS.tube,
    4,
    HANGING_CHAIN_DEFAULTS.wireSegments,
  ));
let sharedMaterial = null;
/** The default iron material, made once and shared by every chain on a page: one program for them all. */
export const defaultChainMaterial = () =>
  (sharedMaterial ??= new THREE.MeshStandardMaterial({
    color: HANGING_CHAIN_DEFAULTS.color,
    metalness: HANGING_CHAIN_DEFAULTS.metalness,
    roughness: HANGING_CHAIN_DEFAULTS.roughness,
  }));

const point = new THREE.Vector3(),
  turn = new THREE.Quaternion(),
  quarter = new THREE.Quaternion(),
  size = new THREE.Vector3(),
  matrix = new THREE.Matrix4(),
  along = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0);
/**
 * Lays links of an instanced mesh along one sagging span, every other one a quarter round. It makes nothing new, for a chain laid in every frame.
 *
 * @param {THREE.InstancedMesh} mesh Of one link, a ring about its middle, open toward +z.
 * @param {number} first Which of its instances is the span's first.
 * @param {number} links How many the span has.
 * @param {object} span
 * @param {THREE.Vector3} span.from Its ends, in the mesh's own space.
 * @param {THREE.Vector3} span.to
 * @param {number} span.drop How far its middle hangs under the straight line, metres.
 * @param {number} span.stretch How far each link is drawn along the chain, times its breadth.
 */
export function layLinks(mesh, first, links, { from, to, drop, stretch }) {
  const length = from.distanceTo(to);
  for (let k = 0; k < links; k++) {
    const u = (k + 0.5) / links;
    point.lerpVectors(from, to, u);
    point.y -= drop * 4 * u * (1 - u);
    along.subVectors(to, from).normalize();
    along.y -= (drop * 4 * (1 - 2 * u)) / Math.max(length, 0.5);
    along.normalize();
    turn.setFromUnitVectors(UP, along).multiply(quarter.setFromAxisAngle(UP, k % 2 ? Math.PI / 2 : 0));
    mesh.setMatrixAt(first + k, matrix.compose(point, turn, size.set(1, stretch, 1)));
  }
}

/**
 * Create a hanging chain of `spans` spans, each of `links` links, as one `THREE.InstancedMesh`.
 *
 * Each frame its owner calls `begin()`, then for every span writes its ends into `from` and `to` (world points, in the mesh's
 * parent's frame) and calls `addSpan()`, then `finish()`. A span past the capacity is left out.
 *
 * @param {object} [options]
 * @param {THREE.Object3D | null} [options.parent=null] - A group to add the chain to.
 * @param {number} [options.spans=1] - How many spans the chain can hold at once.
 * @param {number} [options.links=HANGING_CHAIN_DEFAULTS.links] - Links to a span.
 * @param {number} [options.stretch=HANGING_CHAIN_DEFAULTS.stretch] - How far each link is drawn along its axis.
 * @param {[number, number, number]} [options.sag=HANGING_CHAIN_DEFAULTS.sag] - Metres: the least sag of a span, and how its sag
 *   falls with its length (`least`, `at zero length`, `per metre`).
 * @param {THREE.BufferGeometry | null} [options.geometry=null] - The link's geometry (the default link, shared, where none is given).
 * @param {THREE.Material | null} [options.material=null] - The links' material (the default iron, shared, where none is given).
 * @param {boolean} [options.castShadow=true] - Whether the links cast shadows.
 * @returns {{ mesh: THREE.InstancedMesh, from: THREE.Vector3, to: THREE.Vector3, begin: () => void, addSpan: () => void, finish: () => void, dispose: () => void }}
 */
export function createHangingChain({
  parent = null,
  spans = 1,
  links = HANGING_CHAIN_DEFAULTS.links,
  stretch = HANGING_CHAIN_DEFAULTS.stretch,
  sag = HANGING_CHAIN_DEFAULTS.sag,
  geometry = null,
  material = null,
  castShadow = true,
} = {}) {
  const capacity = links * spans;
  const mesh = new THREE.InstancedMesh(geometry ?? defaultLinkGeometry(), material ?? defaultChainMaterial(), capacity);
  mesh.castShadow = castShadow;
  mesh.frustumCulled = false; // the links follow whatever they join: bounds worked out once would lag behind them
  mesh.count = 0; // nothing is drawn until the first finish()
  if (parent) parent.add(mesh);
  const from = new THREE.Vector3(),
    to = new THREE.Vector3();
  const span = { from, to, drop: 0, stretch };
  let count = 0;
  return {
    mesh,
    from,
    to,
    begin() {
      count = 0;
    },
    addSpan() {
      if (count + links > capacity) return;
      span.drop = Math.max(sag[0], sag[1] - from.distanceTo(to) * sag[2]);
      layLinks(mesh, count, links, span);
      count += links;
    },
    finish() {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      mesh.removeFromParent();
      mesh.dispose(); // the instance matrices; the shared link and iron stay for the next chain
    },
  };
}
