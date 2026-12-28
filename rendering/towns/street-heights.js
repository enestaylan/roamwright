/**
 * How high the streets of a town lie, for all its materials: over a street the lamps hang, dirt splashes and houses are mirrored, and in a
 * town on a hill each street has a height of its own. The vertex shaders read it from a map of the ground; a level town needs none, its
 * one height stands in `uStreet`.
 *
 * ```js
 * const uniforms = cityUniforms();
 * laySlopingStreets(uniforms, { heightAt: (x, z) => 12 + x * 0.05, x: -200, z: -200, width: 400, depth: 400 });
 * ```
 *
 * @level matter
 * @need a town of today on a hill lit by its street lamps
 * @module
 */

import * as THREE from 'three';
import { groundMap } from '../land/ground-maps.js';

/** What a vertex shader declares to read the height of the street at a place. */
export const streetHeightVertex = 'uniform sampler2D uStreetMap; uniform vec4 uStreetRect; uniform float uStreet; varying float vStreet;';
/** What the fragment shader takes it by: `vStreet`, metres. */
export const streetHeightFragment = 'varying float vStreet;';
/**
 * The line of a vertex shader that reads it.
 * @param {string} at The place, as a `vec2` of GLSL: x and z in the world.
 * @returns {string} GLSL that sets `vStreet`.
 */
export const readStreetHeight = at => `vStreet = uStreet + texture2D(uStreetMap, (${at} - uStreetRect.xy) * uStreetRect.zw).r;`;

const heightMap = (heights, width, depth) => groundMap(heights, width, depth, { channels: 1 });

/**
 * The uniforms of a town whose streets are level.
 * @returns {{ uStreet: object, uStreetMap: object, uStreetRect: object }} `uStreet`: the height of the streets, metres; `uStreetMap` and
 *   `uStreetRect`: how much higher they lie from place to place ({@link laySlopingStreets}).
 */
export const streetHeightUniforms = () => ({
  uStreet: { value: 0 },
  uStreetMap: { value: heightMap(new Float32Array(1), 1, 1) },
  uStreetRect: { value: new THREE.Vector4(0, 0, 0, 0) },
});

/**
 * Tells a town's materials how its streets rise and fall.
 *
 * @param {ReturnType<typeof streetHeightUniforms>} uniforms What they share (`cityUniforms`).
 * @param {object} ground
 * @param {(x: number, z: number) => number} ground.heightAt The height of the ground, metres.
 * @param {number} ground.x The least x of the stretch it is read over. @param {number} ground.z Its least z.
 * @param {number} ground.width How far it goes along x, metres. @param {number} ground.depth How far along z.
 * @param {number} [ground.step=2] Metres between two heights: what is finer than that is lost. At its rim the last height goes on.
 */
export function laySlopingStreets(uniforms, { heightAt, x, z, width, depth, step = 2 }) {
  const across = Math.max(2, Math.ceil(width / step)),
    down = Math.max(2, Math.ceil(depth / step)),
    heights = new Float32Array(across * down);
  for (let j = 0; j < down; j++)
    for (let i = 0; i < across; i++)
      heights[j * across + i] = heightAt(x + (width * (i + 0.5)) / across, z + (depth * (j + 0.5)) / down) - uniforms.uStreet.value;
  uniforms.uStreetMap.value.dispose();
  uniforms.uStreetMap.value = heightMap(heights, across, down);
  uniforms.uStreetRect.value.set(x, z, 1 / width, 1 / depth);
}
