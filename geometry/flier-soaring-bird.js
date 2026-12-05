import * as THREE from 'three';
import { TAU, lerp, sstep } from '../math/scalar.js';

// ════════════════════════════════════════════════════════════════════════
//  A large soaring bird seen close (a raven, an eagle, a vulture on the wing): a spindle of a body, its wings each an arm and seven
//  spread primaries, and a fanned tail, in its own units (nose to +z, about 2 long and 3.4 across the wings). aW weights the wing
//  from the shoulder out, 0 on the body to 1 past the wrist, for a shader that beats or flexes it.
// ════════════════════════════════════════════════════════════════════════

/**
 * The geometry of a large soaring bird with spread primaries: position, aW and computed normals (no colours: one material's).
 *
 * @returns {THREE.BufferGeometry}
 */
export function soaringBirdGeometry() {
  const positions = [],
    weights = [],
    triangles = (a, b, c) => {
      for (const p of [a, b, c]) {
        positions.push(...p);
        weights.push(sstep(0.19, 1.49, Math.abs(p[0])));
      }
    };
  const back = [
    [-0.65, 0.045, 0.06, 0.035],
    [-0.36, 0.03, 0.21, 0.17],
    [0.02, 0.055, 0.26, 0.21],
    [0.3, 0.12, 0.2, 0.21],
    [0.48, 0.21, 0.123, 0.144],
    [0.64, 0.25, 0.117, 0.14],
    [0.76, 0.23, 0.08, 0.088],
    [0.97, 0.18, 0.008, 0.016],
  ];
  for (let l = 1; l < back.length; l++) {
    const point = (j, i) => {
      const [z, y, rx, ry] = back[j],
        a = (i * TAU) / 10;
      return [rx * Math.cos(a), y + ry * Math.sin(a), z];
    };
    for (let i = 0; i < 10; i++) {
      const a = point(l - 1, i),
        b = point(l - 1, i + 1),
        c = point(l, i),
        d = point(l, i + 1);
      triangles(a, b, c);
      triangles(b, d, c);
    }
  }
  function vane(root, tip, width, turn) {
    const middle = [lerp(root[0], tip[0], 0.48), lerp(root[1], tip[1], 0.48) + 0.025, lerp(root[2], tip[2], 0.48)];
    const dx = tip[0] - root[0],
      dz = tip[2] - root[2],
      k = width / Math.hypot(dx, dz);
    const front = [middle[0] - dz * k, middle[1] + turn, middle[2] + dx * k];
    const rear = [middle[0] + dz * k, middle[1] - turn, middle[2] - dx * k];
    triangles(root, front, middle);
    triangles(middle, front, tip);
    triangles(root, middle, rear);
    triangles(middle, tip, rear);
  }
  for (const side of [-1, 1]) {
    const shoulder = [side * 0.17, 0.11, 0.28];
    const wrist = [side * 0.89, 0.086, 0.16],
      elbow = [side * 0.48, 0.1, -0.33];
    triangles(shoulder, wrist, elbow);
    for (let i = 0; i < 7; i++) {
      vane(
        [side * lerp(0.62, 0.93, i / 6), 0.068, lerp(-0.19, 0.17, i / 6)],
        [side * lerp(1.02, 1.69, i / 6), lerp(0.006, -0.086, i / 6), lerp(-0.64, -0.026, i / 6)],
        0.086,
        0.015,
      );
    }
    for (let i = 0; i < 6; i++) {
      vane([side * (0.19 + i * 0.083), 0.082, 0.12 - i * 0.011], [side * (0.24 + i * 0.123), 0.027, -0.55 - i * 0.009], 0.067, 0.014);
    }
  }
  for (let i = -3; i <= 3; i++) vane([i * 0.024, -0.039, -0.39], [i * 0.067, -0.066, -1.03 + Math.abs(i) * 0.063], 0.058, 0.014);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('aW', new THREE.Float32BufferAttribute(weights, 1));
  g.computeVertexNormals();
  return g;
}
