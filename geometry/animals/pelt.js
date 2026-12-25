/**
 * A beast's skin spread flat, its legs slit and lying out to either side: thick fur, darker along the back, short locks lying towards the rump. It hangs over the edges of what it lies
 * on, and humps over those who sleep under it.
 *
 * ```js
 * import * as THREE from 'three';
 * import { peltGeometry } from 'roamwright/geometry/animals/pelt.js';
 *
 * const pelt = new THREE.Mesh(peltGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
 * ```
 *
 * @level part
 * @need a bear skin or a fur over a bed, a bench or a floor
 * @module
 */
import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { clamp, sstep } from '../../math/numbers/scalar.js';

/** The usual skin: a grey bear's, on a cot, with nobody under it. Metres; colours sRGB. */
export const PELT = Object.freeze({
  long: 1.93, // from the neck to the rump
  half: 0.98, // how far it reaches from its middle line at most
  fur: 0x77736b,
  back: 0x46423c, // along the middle line
  edge: 0.5, // from its middle to the edge of what it lies on: what reaches past that hangs down
  sleepers: Object.freeze([]), // where across it somebody lies under it
  high: 0.2, // how high they raise it
  cells: Object.freeze([34, 60]), // of its net, across and along
  seed: 1,
});

// How far the skin reaches from its middle line at `t`, 0 at the neck and 1 at the rump: broadest at the legs.
const reach = t =>
  0.16 +
  0.4 * sstep(0.05, 0.18, t) +
  0.36 * Math.exp(-(((t - 0.17) / 0.07) ** 2)) +
  0.4 * Math.exp(-(((t - 0.86) / 0.075) ** 2)) -
  0.42 * sstep(0.93, 1, t);

/**
 * Makes one, its middle at the origin on top of what it lies on, its rump to +z.
 *
 * @param {Partial<typeof PELT>} [options] What differs from `PELT`.
 * @returns {THREE.BufferGeometry} The geometry, with its colours; it is seen from both sides.
 */
export function peltGeometry(options = {}) {
  const { long, half, fur, back, edge, sleepers, high, cells, seed } = { ...PELT, ...options },
    random = mulberry32(seed),
    [across, along] = cells,
    row = across + 1,
    at = [],
    tint = [],
    index = [],
    [furColour, backColour, colour] = [new THREE.Color(fur), new THREE.Color(back), new THREE.Color()];
  for (let j = 0; j <= along; j++) {
    const t = j / along,
      z = (t - 0.5) * long,
      wide = Math.min(half, reach(t));
    for (let i = 0; i <= across; i++) {
      const sideways = (i / across) * 2 - 1,
        ragged = 1 + 0.05 * (random() - 0.5) * Math.abs(sideways) ** 6,
        flat = sideways * wide * ragged,
        over = Math.max(0, Math.abs(flat) - edge),
        x = Math.sign(flat) * (Math.min(Math.abs(flat), edge) + 0.12 * (1 - Math.exp(-over * 6))),
        body = Math.max(0, ...sleepers.map(mid => Math.exp(-(((x - mid) / 0.17) ** 2)))) * sstep(-0.95, -0.62, z) * sstep(1, 0.6, z);
      at.push(
        x,
        0.035 + high * body * (0.82 + 0.18 * Math.cos(z * 3.4)) + 0.012 * Math.sin(x * 23 + z * 9) * Math.sin(z * 17) - 0.92 * over,
        z,
      );
      colour
        .copy(furColour)
        .lerp(backColour, clamp(1 - Math.abs(sideways) * 2.4, 0, 1) * 0.7)
        .multiplyScalar(0.84 + 0.32 * random());
      tint.push(colour.r, colour.g, colour.b);
    }
  }
  for (let j = 0; j < along; j++)
    for (let i = 0; i < across; i++) {
      const a = j * row + i;
      index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  // the fur itself: short locks lying toward the rump, longest along the edge
  const lock = (a, size) => {
    const [x, y, z] = at.slice(a * 3, a * 3 + 3),
      base = at.length / 3,
      lean = (random() - 0.5) * 0.5,
      shade = 0.8 + 0.5 * random(),
      side = [0.011 * Math.cos(lean), 0, -0.011 * Math.sin(lean)];
    at.push(x - side[0], y - 0.004, z - side[2], x + side[0], y - 0.004, z + side[2]);
    at.push(x + Math.sin(lean) * size, y + 0.016 + 0.01 * random(), z + Math.cos(lean) * size);
    for (let k = 0; k < 3; k++) tint.push(...tint.slice(a * 3, a * 3 + 3).map(part => part * shade));
    index.push(base, base + 2, base + 1);
  };
  for (let a = 0, n = row * (along + 1); a < n; a++) {
    const rim = a % row === 0 || a % row === across;
    for (let k = 0; k < (rim ? 3 : 2); k++) lock(a, rim ? 0.085 : 0.055 + 0.03 * random());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
