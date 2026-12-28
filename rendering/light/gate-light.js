/**
 * A soft line of light round the mouth of a gate or a cave, by which it is found: up one jamb, round over and down the other. It is faint from close by,
 * whole from further off, and gone from afar.
 *
 * ```js
 * import { createGateLight } from 'roamwright/rendering/light/gate-light.js';
 *
 * const light = createGateLight({ a: 0, at: [40, 0, 0], y: 0, half: 3, height: 6 }, { gone: [700, 1100] });
 * scene.add(light.mesh);
 * light.update(camera.position, canvas); // each frame: the camera's place in the frame the light's mesh stands in
 * ```
 *
 * @level part
 * @need a cave's mouth or a gate that has to be found, marked by light
 * @module
 */
import { Sphere, Vector3 } from 'three';
import { sstep } from '../../math/numbers/scalar.js';
import { glowLines } from './glow-lines.js';

/** Its look: sRGB hex, pixels, shares and metres. */
export const GATE_LIGHT = Object.freeze({
  color: 0xffc27a,
  width: 2.4,
  alpha: 0.85,
  /** The share of it that is seen from close by, up to `near`; it is whole from `far` on, and gone between these two. */
  close: 0.3,
  near: 25,
  far: 110,
  gone: [700, 1100],
  order: 18,
  /** How far it stands out from the wall, and the pieces of its curve. */
  out: 0.5,
  pieces: 16,
});

/**
 * Draws the line.
 *
 * @param {object} gate The gate, as `createGateInRock` takes it.
 * @param {number} gate.a The way it faces, radians from +x toward +z.
 * @param {number[]} gate.at The middle of its mouth, `[x, y, z]`, metres.
 * @param {number} gate.y The height of its floor.
 * @param {number} gate.half Half its breadth.
 * @param {number} gate.height How high it is.
 * @param {object} [look] Other numbers than GATE_LIGHT.
 * @returns {{ mesh: import('three').Mesh, update: (eye: import('three').Vector3, canvas: HTMLCanvasElement) => void }}
 */
export function createGateLight({ a, at: [x, , z], y, half, height }, look = {}) {
  const { color, width, alpha, close, near, far: whole, gone, order, out, pieces } = { ...GATE_LIGHT, ...look },
    [cos, sin] = [Math.cos(a), Math.sin(a)],
    wide = half * 0.88, // a little within the mouth's edge
    spring = height * 0.58,
    rise = height * 0.93 - spring,
    point = (across, up) => [x + cos * out - sin * across, y + up, z + sin * out + cos * across],
    arch = Array.from({ length: pieces + 1 }, (_, i) => (Math.PI * i) / pieces),
    mouth = [point(-wide, 0.1), ...arch.map(turn => point(-wide * Math.cos(turn), spring + rise * Math.sin(turn))), point(wide, 0.1)],
    mesh = glowLines(mouth.slice(1).flatMap((next, i) => [...mouth[i], ...next]), color), // prettier-ignore
    uniforms = mesh.material.uniforms,
    middle = new Vector3(x, y + height / 2, z);
  mesh.renderOrder = order;
  mesh.geometry.boundingSphere = new Sphere(middle, height);
  return {
    mesh,
    update(eye, canvas) {
      const off = eye.distanceTo(middle);
      mesh.visible = off < gone[1];
      uniforms.screen.value.set(canvas.width, canvas.height);
      uniforms.width.value = (width * canvas.width) / (canvas.clientWidth || canvas.width);
      uniforms.opacity.value = alpha * (close + (1 - close) * sstep(near, whole, off)) * sstep(gone[1], gone[0], off);
    },
  };
}
