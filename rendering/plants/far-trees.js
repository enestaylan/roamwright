/**
 * Draws the nearer trees of `planFarWoods` as pictures of grown trees, seen from eight sides: from a few hundred metres one still makes out boughs and gaps, which the plain crowns of
 * `createFarCrowns` have not. Two triangles to a tree, one material for all.
 *
 * ```js
 * const { row } = worldJobs()['grown tree']({ name: 'blackPine' }), // or by a worker: `workers.run('grown tree', { name })`
 *   trees = createFarTrees({ parent: worldGroup, conifers: [row], leafy: [row] });
 * planFarWoods({ kindAt: () => 'wood', heightAt: () => 0, from: 400, to: 900 }).forEach(trees.add);
 * ```
 *
 * @level place
 * @need woods and planted slopes that one sees from a few hundred metres
 * @module
 */
import * as THREE from 'three';
import { createTreeImpostorBatch, createTreeImpostorMaterial } from '../batches/tree-impostor.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { treeImpostorAtlasOn } from '../batches/tree-impostor-atlas.js';

// They come dot by dot and not out of the haze's colour: before ground that stands already they would be pale ghosts.
const COMING = 'if (fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) > uShown) discard;';

const HIGH = 24 / 255; // metres to one step of a tree's height, as `planFarWoods` tells it

/**
 * @param {object} options
 * @param {THREE.Object3D} options.parent
 * @param {object[]} options.conifers @param {object[]} options.leafy The pictures (`bakeTreeImpostorRow`) of the kinds that stand there, as often in the list as they are common.
 * @param {{ uShown?: { value: number } }} [options.uniforms] How much of them is there yet, 0 to 1.
 * @param {number[]} [options.tint=[1, 1, 1]] Times their own colours.
 * @returns {{ group: THREE.Group, add: (file: { file: string, places: Float32Array, looks: Uint8Array }) => void, dispose: () => void }} As `createFarCrowns`.
 */
export const createFarTrees = options => atOnce(farTreesWork(options));

/**
 * The same as work in steps (runtime/frames/in-steps.js): their pictures take a page a good ten milliseconds.
 *
 * @param {Parameters<typeof createFarTrees>[0] & { workers?: object | null }} options As `createFarTrees`; with the world's `workers` one of them makes the pictures, and only `overFrames` can go through the steps.
 * @returns {Generator<unknown, ReturnType<typeof createFarTrees>>} For `overFrames`.
 */
export function* farTreesWork({ workers = null, parent, conifers, leafy, uniforms: { uShown = { value: 1 } } = {}, tint = [1, 1, 1] }) {
  const group = new THREE.Group(),
    kinds = [...new Set([...conifers, ...leafy])],
    [needles, leaves] = [conifers, leafy].map(rows => rows.map(row => kinds.indexOf(row))),
    atlas = yield* treeImpostorAtlasOn(workers, kinds),
    material = createTreeImpostorMaterial(atlas),
    { onBeforeCompile, customProgramCacheKey } = material,
    batches = [];
  material.customProgramCacheKey = () => `far-trees|${customProgramCacheKey.call(material)}`;
  material.onBeforeCompile = (shader, renderer) => {
    onBeforeCompile.call(material, shader, renderer);
    shader.uniforms.uShown = uShown;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', 'uniform float uShown;\n#include <common>')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${COMING}`);
  };
  parent.add(group);
  return {
    group,
    add({ file, places, looks }) {
      const count = places.length / 4,
        box = new THREE.Box3(),
        point = new THREE.Vector3();
      for (let i = 0; i < places.length; i += 4) box.expandByPoint(point.fromArray(places, i));
      const bounds = box.getBoundingSphere(new THREE.Sphere());
      bounds.radius += 30;
      const batch = createTreeImpostorBatch(atlas, { capacity: count, material, receiveShadow: false, bounds });
      for (let i = 0; i < count; i++) {
        const [high, shade, turn, isLeafy] = looks.subarray(i * 4, i * 4 + 4),
          of = isLeafy ? leaves : needles,
          kind = of[(shade * 7 + turn) % of.length],
          { width, height } = atlas.species[kind],
          tone = 0.8 + (shade / 255) * 0.36;
        batch.setInstance(
          ...[i, places[i * 4], places[i * 4 + 1], places[i * 4 + 2], places[i * 4 + 3] / width, (high * HIGH) / height],
          ...[(turn / 255) * Math.PI * 2, kind, shade / 255, tone * tint[0], tone * tint[1], tone * tint[2]],
        );
      }
      batch.commit(count);
      batch.mesh.name = file;
      batch.mesh.renderOrder = 1;
      batches.push(batch);
      group.add(batch.mesh);
    },
    dispose() {
      for (const batch of batches) batch.dispose();
      material.dispose();
      atlas.dispose();
      group.removeFromParent();
    },
  };
}
