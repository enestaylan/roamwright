/**
 * Light that moves in cut crystal: on each facet it winds down into a dark hole, in bands of every colour, as if one looked along a shaft
 * inside the stone. All facets are one shape, each in a tint of its own. One draw, no texture; it needs no lamp.
 *
 * ```js
 * import { createFacetLights } from 'roamwright/rendering/light/facet-light.js';
 *
 * const cut = createFacetLights({ wide: 2.8, high: 5.2, round: { count: 12, out: 5.6 }, tints: [[0.55, 0.83, 0.92], [0.87, 0.49, 0.29]] });
 * cut.mesh.position.set(0, 2.6, 0); // the middle of the crystal
 * ```
 *
 * @level part
 * @need light winding in the faces of a crystal, a gate or a gem as large as a house
 * @module
 */

import * as THREE from 'three';
import { TAU, sstep } from '../../math/numbers/scalar.js';

const WHITE = Object.freeze([1, 1, 1]);

// The colours of one facet: spiral bands about a hole, thinning towards its rim. Metres from its middle.
function paintFacet(face, { hole, rim, winds, bands, squash }) {
  const at = face.attributes.position,
    colors = new Float32Array(3 * at.count);
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i),
      y = at.getY(i) * squash,
      out = Math.hypot(x, y),
      vein = Math.atan2(y, x) + winds * Math.log(out + 0.19) + 0.25 * Math.sin(y * 6 + x * 3),
      band = 0.5 + 0.5 * Math.cos(vein * bands),
      light = sstep(hole, hole * 1.49, out) * sstep(rim, rim * 0.311, out) * (0.11 + band * 0.39 + band ** 8 * 0.48);
    for (let c = 0; c < 3; c++) colors[3 * i + c] = light * (0.56 + 0.41 * Math.cos(vein + (c * TAU) / 3));
  }
  face.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/**
 * Makes them, as one mesh whose own origin is the middle of the crystal.
 *
 * @param {object} [options]
 * @param {number} [options.wide=2.8] How wide a facet is, and `high`, metres.
 * @param {number} [options.high=5.2]
 * @param {{ count: number, out: number }} [options.round] Facets in a ring that look out: how many, and how far from the middle.
 * @param {{ x: number, y?: number, z: number, turn: number }[]} [options.facets] Or each where it stands; `turn` from +z towards +x.
 * @param {number[][]} [options.tints] Linear RGB, taken by turns.
 * @param {number} [options.hole=0.39] How far out the hole goes that the light winds into, metres, and `rim`, where it is gone.
 * @param {number} [options.rim=2.25]
 * @param {number} [options.winds=4.3] How often the bands wind about the hole, and `bands`, how many there are.
 * @param {number} [options.bands=3]
 * @param {number} [options.fine=19] Squares to a metre; the light is as fine as they are.
 * @param {THREE.Object3D} [options.parent]
 * @returns {{ mesh: THREE.InstancedMesh, dispose: () => void }}
 */
export function createFacetLights({
  wide = 2.8,
  high = 5.2,
  round = { count: 6, out: 2.4 },
  facets,
  tints = [WHITE],
  hole = 0.39,
  rim = 2.25,
  winds = 4.3,
  bands = 3,
  fine = 19,
  parent,
} = {}) {
  const face = new THREE.PlaneGeometry(wide, high, Math.ceil(wide * fine), Math.ceil(high * fine * 0.77)),
    places =
      facets ??
      Array.from({ length: round.count }, (_, i) => {
        const turn = (i * TAU) / round.count;
        return { x: round.out * Math.sin(turn), z: round.out * Math.cos(turn), turn };
      });
  paintFacet(face, { hole, rim, winds, bands, squash: 0.59 });
  const mesh = new THREE.InstancedMesh(face, new THREE.MeshBasicMaterial({ vertexColors: true }), places.length),
    stand = new THREE.Object3D();
  mesh.name = 'Light in cut crystal';
  places.forEach(({ x, y = 0, z, turn }, i) => {
    stand.position.set(x, y, z);
    stand.rotation.set(0, turn, i % 2 ? Math.PI : 0); // every other one upside down, so that no two neighbours are alike
    stand.updateMatrix();
    mesh.setMatrixAt(i, stand.matrix);
    mesh.setColorAt(i, new THREE.Color(...tints[i % tints.length]));
  });
  if (parent) parent.add(mesh);
  return {
    mesh,
    dispose() {
      face.dispose();
      mesh.material.dispose();
      mesh.dispose();
    },
  };
}
