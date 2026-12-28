/**
 * A rock of any shape drawn in layered stone, as `createStrataMaterial` draws a land's cliffs: each of its corners is told which bed it is in by its place, so
 * that a ledge, a boulder as large as a house or the skin of a cave shows the same beds as the face behind it.
 *
 * ```js
 * const strata = createStrataMaterial({ texture: rock, palette }),
 *   boulder = new THREE.IcosahedronGeometry(6, 4);
 * scene.add(createBeddedMesh(boulder, strata, (x, y, z) => ({ bed: 0.45 * (y + 0.05 * x), tone: 0.5, clear: (y + 6) / 3 })));
 * ```
 *
 * @level part
 * @need a rock, a boulder or a cave of my own shape in the same layered stone as the cliffs
 * @module
 */
import { BufferAttribute, Mesh } from 'three';
import { clamp } from '../../math/numbers/scalar.js';

/**
 * What the rock is at a place, for a corner.
 *
 * @typedef {object} BedSpot
 * @property {number} bed How high up through the beds it is, in the material's own measure: some 0.45 for each metre of rock.
 * @property {number} [tone=0.5] How light its bed is, 0 to 1.
 * @property {number} [hard=0] 1 in a hard bed that stands out; 0 in one split in thin laminae.
 * @property {number} [hollow=0] How far weather has hollowed it, 0 to 1.
 * @property {number} [clear=1] How far up out of the ground or the water it is: at 0 the ground's colour or the damp has come up over it.
 */

/**
 * Makes its mesh.
 *
 * @param {import('three').BufferGeometry} geometry Its shape, with normals and linear vertex colours; it takes two attributes more.
 * @param {{ material: import('three').Material, depth: import('three').Material }} strata Of `createStrataMaterial`.
 * @param {(x: number, y: number, z: number) => BedSpot} spotAt
 * @param {object} [options]
 * @param {boolean} [options.casts=false] Whether it throws a shadow; it always takes one.
 * @returns {Mesh}
 */
export function createBeddedMesh(geometry, { material, depth }, spotAt, { casts = false } = {}) {
  const at = geometry.attributes.position,
    rock = new Float32Array(at.count * 4),
    beds = new Float32Array(at.count);
  for (let i = 0; i < at.count; i++) {
    const { bed, tone = 0.5, hard = 0, hollow = 0, clear = 1 } = spotAt(at.getX(i), at.getY(i), at.getZ(i));
    rock.set([tone, hard, hollow, clamp(clear, 0, 1)], i * 4);
    beds[i] = bed;
  }
  geometry.setAttribute('aRock', new BufferAttribute(rock, 4)).setAttribute('aYY', new BufferAttribute(beds, 1));
  const mesh = new Mesh(geometry, material);
  mesh.customDepthMaterial = depth;
  mesh.receiveShadow = true;
  mesh.castShadow = casts;
  return mesh;
}
