/**
 * A net slung between ropes, seen from near and from far: one sheet through its knots, drawn with a card of knotted cord cut out by its alpha, so the
 * mesh reads as netting at its own fine scale and goes thread-like with distance, rather than being built cord by cord.
 *
 * ```js
 * import { createSlungNet } from 'roamwright/rendering/towns/slung-net.js';
 *
 * const net = createSlungNet({
 *   position: new Float32Array([0, 2, 0, 4, 1.4, 0, 0, 2, 3]),
 *   uv: new Float32Array([0, 0, 4, 0, 0, 3]), // metres
 *   index: new Uint32Array([0, 2, 1]),
 * });
 * ```
 *
 * @level part
 * @need a net slung across a harbour, over a pit or under a high bridge
 * @module
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  RGBAFormat,
} from 'three';

const CELL = 0.42, // metres of net to a cell of the card
  SIZE = 64, // the card's pixels a side
  CORD = 4, // pixels of cord either side of a cell's edge
  ROPE = 0x6b5f4e; // the cord's colour where the plan gives none

let card = null;
// The card: cord on the cells' edges (opaque), open between (clear), each cord shaded across its width so it reads round.
function netCard() {
  if (card) return card;
  const data = new Uint8Array(SIZE * SIZE * 4),
    edge = i => Math.min(i, SIZE - 1 - i) + 0.5; // pixels from the nearest cell edge
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const dx = edge(x),
        dy = edge(y),
        on = Math.min(dx, dy) < CORD,
        round = 1 - (Math.min(dx, dy) / CORD) ** 2,
        knot = dx < CORD * 1.6 && dy < CORD * 1.6,
        shade = on ? (knot ? 150 : 170 + 85 * round) : 0,
        k = (y * SIZE + x) * 4;
      data[k] = data[k + 1] = data[k + 2] = Math.min(255, shade);
      data[k + 3] = on || knot ? 255 : 0;
    }
  card = new DataTexture(data, SIZE, SIZE, RGBAFormat);
  card.wrapS = card.wrapT = RepeatWrapping;
  card.repeat.set(1 / CELL, 1 / CELL);
  card.magFilter = LinearFilter;
  card.minFilter = LinearMipmapLinearFilter;
  card.generateMipmaps = true;
  card.anisotropy = 4;
  card.needsUpdate = true;
  return card;
}

/**
 * The net as a mesh.
 *
 * @param {{ position: Float32Array, uv: Float32Array, index: Uint32Array }} net Its corners, metres across and along it, and its triangles.
 * @param {number} [rope=0x6b5f4e] The cord's sRGB colour.
 * @returns {Mesh}
 */
export function createSlungNet(net, rope = ROPE) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(net.position, 3));
  geometry.setAttribute('uv', new BufferAttribute(net.uv, 2));
  geometry.setIndex(new BufferAttribute(net.index, 1));
  geometry.computeVertexNormals();
  const material = new MeshStandardMaterial({
      map: netCard(),
      color: new Color(rope),
      roughness: 0.95,
      alphaTest: 0.3,
      side: DoubleSide,
    }),
    mesh = new Mesh(geometry, material);
  mesh.name = 'slung net';
  mesh.receiveShadow = true;
  return mesh;
}
