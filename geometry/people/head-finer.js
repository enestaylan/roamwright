/**
 * The near head's mesh divided finer along a line on it: where hair thins out over the skin, a shade told point by point would end in
 * steps as long as the triangles are.
 *
 * @level part
 * @module
 */
import { divided } from '../meshes/mesh-divide.js';
import { RING } from './head-mesh.js';

const STEPS = [0.12, 0.12, 0.35], // how much more of it one end of a side may have than the other, before it is halved: once, again, a third time
  NOWHERE = 0.02;

/**
 * Divides a head's triangles where something on its skin changes from one end of them to the other. The points it had keep their places
 * and numbers; those round the lids, the lips and the nostrils are left as they are.
 *
 * @param {import('./head-mesh.js').HeadMesh} mesh The head.
 * @param {(x: number, y: number, z: number) => number} much How much of it there is at a place, 0 to 1.
 * @returns {import('./head-mesh.js').HeadMesh} The finer one.
 */
export function finerAlong(mesh, much) {
  let net = {
    at: mesh.at,
    normal: mesh.normal,
    index: mesh.index,
    more: [Array.from(mesh.hollow).flatMap((open, i) => [open, mesh.ring[i], 0])],
  };
  for (const step of STEPS) {
    const { at } = net,
      here = Float64Array.from({ length: at.length / 3 }, (_, i) => much(at[i * 3], at[i * 3 + 1], at[i * 3 + 2]));
    net = divided(net, net.more, (a, b, [own]) => {
      if (own[a * 3 + 1] !== RING.none || own[b * 3 + 1] !== RING.none) return false;
      return Math.abs(here[a] - here[b]) > step && Math.max(here[a], here[b]) > NOWHERE;
    });
  }
  const count = net.at.length / 3,
    own = net.more[0];
  return {
    ...mesh,
    at: Float64Array.from(net.at),
    normal: Float64Array.from(net.normal),
    index: Uint32Array.from(net.index),
    hollow: Float64Array.from({ length: count }, (_, i) => own[i * 3]),
    ring: Uint8Array.from({ length: count }, (_, i) => own[i * 3 + 1]),
  };
}
