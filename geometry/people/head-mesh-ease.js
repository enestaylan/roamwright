/**
 * What evens the head's mesh (head-mesh.js) once its points are joined: the points drawn into even triangles, the way out at
 * each, and the shade of its hollows spread so that it has no edge.
 *
 * @level matter
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';

// Skin lies stretched over what is under it: where the head has no fine feature, its surface is drawn smooth between the forms.
// (each pass that draws the points together is followed by one that lets them out again, or the head would shrink)
const TENSION = 26,
  DRAW = 0.55,
  LET_OUT = -0.57;
/**
 * Moves a head's points along its skin until they lie evenly, as far apart as they are asked to.
 *
 * @param {Float64Array | number[]} at The points, three numbers each; changed.
 * @param {ArrayLike<number>} corners The triangles.
 * @param {ArrayLike<number>} ring Which ring each point is of.
 * @param {Function} spacing How far apart they are to be at a place, millimetres.
 */
function stretch(at, corners, ring, spacing) {
  const points = at.length / 3,
    near = Array.from({ length: points }, () => new Set());
  for (let t = 0; t < corners.length; t += 3)
    for (let k = 0; k < 3; k++) {
      const [a, b] = [corners[t + k], corners[t + ((k + 1) % 3)]];
      near[a].add(b);
      near[b].add(a);
    }
  const loose = new Float64Array(points),
    moved = new Float64Array(at.length);
  for (let i = 0; i < points; i++) {
    const [x, y, z] = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]],
      fine = Math.min(1, (8.5 - spacing(x, y, z)) / 5.4);
    // (the lids' folds keep every line they have; lips and nose are eased a little)
    loose[i] = ring[i] ? 0 : z > 40 ? Math.max(sstep(1, 0.72, fine), y < -24 && z > 78 ? 0.32 : 0) : 1;
  }
  for (let pass = 0; pass < TENSION; pass++) {
    for (let i = 0; i < points; i++) {
      if (!loose[i]) continue;
      let [x, y, z] = [0, 0, 0],
        n = 0;
      const mirrored = at[i * 3] === 0 ? 2 : 1; // on the middle line the other half pulls as well
      for (const j of near[i]) {
        const w = at[j * 3] === 0 ? 1 : mirrored;
        x += w * at[j * 3];
        y += w * at[j * 3 + 1];
        z += w * at[j * 3 + 2];
        n += w;
      }
      const k = (loose[i] * (pass % 2 ? LET_OUT : DRAW)) / n;
      moved[i * 3] = at[i * 3] === 0 ? 0 : k * (x - n * at[i * 3]);
      moved[i * 3 + 1] = k * (y - n * at[i * 3 + 1]);
      moved[i * 3 + 2] = k * (z - n * at[i * 3 + 2]);
    }
    for (let i = 0; i < at.length; i++) at[i] += moved[i];
  }
}

/**
 * The way out at each point of a mesh, from the triangles round it, each by its area and its angle there.
 * @param {ArrayLike<number>} at
 * @param {ArrayLike<number>} index
 * @param {Float64Array} [out]
 * @returns {Float64Array}
 */
function outward(at, index, out = new Float64Array(at.length)) {
  out.fill(0);
  for (let t = 0; t < index.length; t += 3) {
    const [first, second, third] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3],
      ux = at[second] - at[first],
      uy = at[second + 1] - at[first + 1],
      uz = at[second + 2] - at[first + 2],
      vx = at[third] - at[first],
      vy = at[third + 1] - at[first + 1],
      vz = at[third + 2] - at[first + 2],
      wx = vx - ux,
      wy = vy - uy,
      wz = vz - uz,
      nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx,
      uu = ux * ux + uy * uy + uz * uz,
      vv = vx * vx + vy * vy + vz * vz,
      ww = wx * wx + wy * wy + wz * wz;
    // (a corner's weight: the triangle's face over the square lengths of its two sides there, which rounds a mesh best)
    for (const [o, k] of [
      [first, 1 / (uu * vv + 1e-12)],
      [second, 1 / (uu * ww + 1e-12)],
      [third, 1 / (vv * ww + 1e-12)],
    ]) {
      out[o] += nx * k;
      out[o + 1] += ny * k;
      out[o + 2] += nz * k;
    }
  }
  for (let i = 0; i < out.length; i += 3) {
    const l = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1;
    out[i] /= l;
    out[i + 1] /= l;
    out[i + 2] /= l;
  }
  return out;
}

// The shade of a hollow has no hard edge: each point takes a share of its neighbours', but for the rings, which keep their own.
const SPREAD = 5;
/**
 * Spreads how far each point of a head lies in shadow to its neighbours, so that a coarse mesh shows no patches.
 *
 * @param {Float32Array | Float64Array} hollow One number to a point; changed.
 * @param {ArrayLike<number>} index The triangles.
 * @param {ArrayLike<number>} rings Which ring of the mesh each point is of.
 */
function spreadHollow(hollow, index, rings) {
  const sum = new Float64Array(hollow.length),
    count = new Uint16Array(hollow.length);
  for (let pass = 0; pass < SPREAD; pass++) {
    sum.fill(0);
    count.fill(0);
    for (let c = 0; c < index.length; c++) {
      const [a, b] = [index[c], index[c % 3 === 2 ? c - 2 : c + 1]];
      sum[a] += hollow[b];
      count[a]++;
    }
    for (let i = 0; i < hollow.length; i++) if (!rings[i] && count[i]) hollow[i] = lerp(hollow[i], sum[i] / count[i], 0.7);
  }
}

export { outward, spreadHollow, stretch };
