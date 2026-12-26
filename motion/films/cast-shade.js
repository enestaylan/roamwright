/**
 * The soft shade on the ground under one of a film's cast: beneath the feet, along a body that lies, under a horse and its rider.
 *
 * @level part
 * @module
 */
import { COUPLINGS } from '../people/figure-couplings.js';

/**
 * Lays the shade under one of the cast.
 *
 * @param {object} a The actor.
 * @param {number} squared How far off the lens is, metres squared.
 * @param {'none' | 'wide' | undefined} footShade What the actor's kind has: none, a wide one, or that of a person.
 * @param {(x: number, y: number, z: number, size: number, squared: number, strength?: number) => void} onFootShade Draws one.
 */
export function shadeUnder(a, squared, footShade, onFootShade) {
  if (a.home?.on || (a.link && !COUPLINGS[a.link.kind].standing) || footShade === 'none') return;
  const sy = a.group.scale.y;
  if (a.mount) {
    const hx = Math.sin(a.yaw) * 0.52,
      hz = Math.cos(a.yaw) * 0.52;
    onFootShade(a.x + hx, a.y, a.z + hz, 1.35, squared, 0.92);
    onFootShade(a.x - hx, a.y, a.z - hz, 1.35, squared, 0.92);
  } else if (a.pose === 'dead' || a.pose === 'lie' || a.pose === 'prone') {
    const dir = (a.fall || 1) * 0.42 * sy,
      bx = Math.sin(a.yaw) * dir,
      bz = Math.cos(a.yaw) * dir;
    onFootShade(a.x - bx * 0.5, a.y, a.z - bz * 0.5, sy * 1.15, squared, 1.05);
    onFootShade(a.x - bx * 1.65, a.y, a.z - bz * 1.65, sy * 1.05, squared, 0.95);
  } else if (footShade === 'wide') {
    onFootShade(a.x, a.y, a.z, sy * 1.45, squared, 0.95);
  } else {
    onFootShade(a.x, a.y, a.z, sy * (a.pose === 'sit' || a.pose === 'sittalk' ? 1.18 : 1), squared);
  }
  const extraMount = a.loose || a.beside;
  if (extraMount?.H?.mesh?.parent) {
    const mp = extraMount.H.mesh.position;
    onFootShade(mp.x, mp.y, mp.z, 1.55, squared, 0.9);
  }
}
