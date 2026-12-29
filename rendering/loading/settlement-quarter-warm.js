/**
 * The programs a quarter's blocks are drawn with, built behind a loading screen: one triangle with no area, laid out as a block is, in
 * each material the blocks are drawn in, as they stand and dissolving in and out. Its programs are compiled with the rest at start-up,
 * and it is drawn (nothing shows) in every pass of the frames behind the loading screen: compiled and never drawn, a program had the
 * driver build its pipeline for each target at the first block's draw, after entry, about 70 ms a program and a target on a first
 * visit. Drawn here, those are built behind the screen. A second into play the triangles are hidden: a quarter raised later has its
 * pipelines built already, or built as its first block is.
 *
 * ```js
 * const warm = createPackedMaterialWarmer({ loading: () => true });
 * warm(worldGroup, material); // a triangle nobody sees, in the material the town's houses are drawn with
 * ```
 *
 * @level place
 * @need blocks of a town that appear without a hitch, their shaders built behind the loading screen
 * @module
 */

import * as THREE from 'three';
import { paddedColour } from '../../geometry/meshes/geometry-view.js';
import { vertexLayoutKey } from '../gpu/pixel-draw.js';

const AS_BYTES = { bytes: Int8Array, colours: Uint8Array };
/**
 * A triangle with no area that carries the vertex layout of another shape, to have its program and its pipeline built before that shape is there.
 *
 * @param {Object<string, number | [number, 'bytes' | 'colours']>} layout Each attribute's numbers to a corner; with `bytes` or `colours`, packed so, signed or not.
 * @returns {THREE.BufferGeometry}
 */
export function standInGeometry(layout) {
  const geometry = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2]), 1));
  for (const [name, told] of Object.entries({ position: 3, ...layout })) {
    const [size, packed] = Array.isArray(told) ? told : [told];
    geometry.setAttribute(name, new THREE.BufferAttribute(new (AS_BYTES[packed] ?? Float32Array)(size * 3), size, !!packed));
  }
  return geometry;
}

/** Milliseconds of play the warming triangles are still drawn for. */
export const SHOWN_IN_PLAY_MS = 1000;

/**
 * Warms the programs of quarters' blocks.
 * @param {object} [options]
 * @param {() => boolean} [options.loading] - Whether the world is still behind its loading screen (the triangles are drawn while it is,
 * and for {@link SHOWN_IN_PLAY_MS} of play after).
 * @param {() => number} [options.now] - The clock, in milliseconds.
 * @returns {(quarter: object) => void} Adds to a quarter's group a triangle in each of its materials not warmed yet (the
 * quarter's `batches`, `arriving` and `leaving` views by kind: what a block is drawn in, dissolving in and out), in the passes
 * its kind's blocks are drawn in.
 */
export function createBlockWarmer({ loading = () => false, now = () => performance.now() } = {}) {
  const warm = createPackedMaterialWarmer({ loading, now });
  return quarter => {
    for (const batches of [quarter.batches, quarter.arriving, quarter.leaving])
      for (const [kind, batch] of Object.entries(batches)) {
        const like = quarter.batches[kind];
        warm(quarter.group, batch.material, {
          layers: like?.layers,
          castShadow: like?.castShadow,
          receiveShadow: like?.receiveShadow,
        });
      }
  };
}

/**
 * Prepare a material for its first streamed draw with a zero-area triangle stand-in matching the
 * target vertex layout. Add the returned function's stand-ins to a loaded group before the first
 * frame. Each material and vertex layout keeps the pass flags of its first representative.
 *
 * @param {object} [options]
 * @param {() => boolean} [options.loading] - Whether the world is still behind its loading screen.
 * @param {() => number} [options.now] - Clock in milliseconds.
 * @returns {(group: THREE.Object3D, material: THREE.Material, options?: {
 *   layers?: THREE.Layers,
 *   castShadow?: boolean,
 *   receiveShadow?: boolean,
 *   geometry?: THREE.BufferGeometry | null,
 *   instanced?: boolean,
 *   instanceColor?: boolean,
 * }) => void}
 */
export function createPackedMaterialWarmer({ loading = () => false, now = () => performance.now() } = {}) {
  const warmed = new WeakMap();
  let speck = null;
  let zeroMatrix = null;
  let white = null;
  return (
    group,
    material,
    { layers, castShadow = true, receiveShadow = true, geometry = null, instanced = false, instanceColor = false } = {},
  ) => {
    if (!geometry && !speck) {
      speck = new THREE.BufferGeometry();
      speck.setAttribute('position', new THREE.Float32BufferAttribute(9, 3));
      speck.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(12), 4, true));
      speck.setAttribute('color', paddedColour(new Uint8Array(12)));
      speck.setAttribute('aTag', new THREE.Float32BufferAttribute(3, 1));
    }
    const geo = geometry ?? speck;
    const layout = vertexLayoutKey(geo, { isInstancedMesh: instanced, instanceColor });
    let layouts = warmed.get(material);
    if (!layouts) warmed.set(material, (layouts = new Set()));
    if (layouts.has(layout)) return;
    layouts.add(layout);
    let mesh;
    if (instanced) {
      mesh = new THREE.InstancedMesh(geo, material, 1);
      zeroMatrix ??= new THREE.Matrix4().makeScale(0, 0, 0);
      mesh.setMatrixAt(0, zeroMatrix);
      if (instanceColor) {
        white ??= new THREE.Color(1, 1, 1);
        mesh.setColorAt(0, white);
      }
    } else {
      mesh = new THREE.Mesh(geo, material);
    }
    if (layers) mesh.layers.mask = layers.mask;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false; // no bounds worth culling by: drawn, it is drawn wherever the eye is
    let since = 0;
    mesh.onAfterRender = () => {
      if (loading()) return;
      const at = now();
      since ||= at;
      if (at - since > SHOWN_IN_PLAY_MS) mesh.visible = false;
    };
    group.add(mesh);
  };
}
