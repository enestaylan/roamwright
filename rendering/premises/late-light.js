/**
 * What a light worked out some frames after a mesh was drawn needs of it: its corners, and its light turned as the building stands.
 *
 *   const held = cornersOf(mesh.geometry); // before it is first drawn
 *   const { sky, lamp } = await bakeInteriorLightAsync(held, light);
 *   turnLight(sky, building.turn);
 *
 * @level part
 * @module
 */
import * as THREE from 'three';

/** Turns the side the light of windows comes from, worked out in a building's frame, into the world's. @param {Float32Array} sky `aInteriorSky`. @param {number} turn Radians. */
export function turnLight(sky, turn) {
  if (!turn) return;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  for (let i = 0; i < sky.length; i += 4) {
    const [x, z] = [sky[i + 2], sky[i + 3]];
    sky[i + 2] = x * cos + z * sin;
    sky[i + 3] = -x * sin + z * cos;
  }
}

/**
 * A geometry's corners, held for a light that is worked out later: its own arrays may be let go once the card has them.
 *
 * @param {THREE.BufferGeometry} geometry
 * @returns {{ geometry: THREE.BufferGeometry, position: ArrayLike<number>, normal: ArrayLike<number>, normalStride: number, normalScale: number, count: number }} `normalScale` is what a number of its
 *   normals is multiplied by to be a share of one.
 */
export function cornersOf(geometry) {
  const { position, normal } = geometry.attributes;
  return {
    ...{
      geometry,
      position: position.array,
      normal: normal.array,
      count: position.count,
      normalStride: Math.round(normal.array.length / position.count),
    },
    normalScale: normal.normalized ? 1 / (2 ** (normal.array.BYTES_PER_ELEMENT * 8 - 1) - 1) : 1,
  };
}

const EVEN = { sky: [0.8, 0.06, 0, 0], lamp: [0.32, 0.3, 0.26] }; // what a room is lit by until its own light is worked out

/** Lights a mesh's corners alike, until its room's own light is worked out. @param {THREE.BufferGeometry} geometry */
export function lightEvenly(geometry) {
  const count = geometry.getAttribute('position').count,
    [sky, lamp] = [new Float32Array(count * 4), new Float32Array(count * 3)];
  for (let i = 0; i < count; i++) {
    sky.set(EVEN.sky, i * 4);
    lamp.set(EVEN.lamp, i * 3);
  }
  geometry.setAttribute('aInteriorSky', new THREE.BufferAttribute(sky, 4));
  geometry.setAttribute('aInteriorLamp', new THREE.BufferAttribute(lamp, 3));
}
