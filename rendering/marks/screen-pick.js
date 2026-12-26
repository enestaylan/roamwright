/**
 * Screen-space 3D picking for visible character actors and floating place-name sprites.
 * Zero per-frame allocations (reuses one scratch Vector3).
 *
 * @level world
 * @module
 */
import * as THREE from 'three';

const _v = new THREE.Vector3();

/**
 * Picks the nearest visible actor whose projected screen hitbox covers `(px, py)`.
 *
 * @template {{ x: number, y: number, z: number, dist: number, height: number, group: { visible: boolean } }} T
 * @param {ReadonlyArray<T>} actors Candidate actors.
 * @param {THREE.PerspectiveCamera} camera Active camera.
 * @param {object} options
 * @param {number} options.px Tap X in CSS pixels.
 * @param {number} options.py Tap Y in CSS pixels.
 * @param {number} options.viewportWidth Stage width in CSS pixels.
 * @param {number} options.viewportHeight Stage height in CSS pixels.
 * @param {number} [options.maxDistance=160] Maximum pick distance in metres.
 * @returns {T | null}
 */
export function pickScreenActor(actors, camera, { px, py, viewportWidth, viewportHeight, maxDistance = 160 }) {
  const proj = viewportHeight / (2 * Math.tan((camera.fov * Math.PI) / 360));
  let best = null;
  let bestDist = 1e9;
  for (let i = 0; i < actors.length; i++) {
    const a = actors[i];
    if (!a.group.visible || a.dist > maxDistance) continue;
    _v.set(a.x, a.y + a.height * 0.55, a.z).project(camera);
    if (_v.z > 1) continue;
    const sx = (_v.x * 0.5 + 0.5) * viewportWidth;
    const sy = (-_v.y * 0.5 + 0.5) * viewportHeight;
    const r = Math.max(30, ((a.height * 0.62) / a.dist) * proj);
    if (Math.hypot(sx - px, sy - py) < r && a.dist < bestDist) {
      bestDist = a.dist;
      best = a;
    }
  }
  return best;
}

/**
 * Picks the nearest visible floating place-name tag sprite covering `(px, py)`.
 *
 * @template {{ x: number, y: number, z: number, d: number, a: number, tw: number, sp: { visible: boolean, scale: { x: number, y: number } } }} T
 * @param {ReadonlyArray<T>} tags Candidate place-name tags.
 * @param {THREE.PerspectiveCamera} camera Active camera.
 * @param {object} options
 * @param {number} options.px Tap X in CSS pixels.
 * @param {number} options.py Tap Y in CSS pixels.
 * @param {number} options.viewportWidth Stage width in CSS pixels.
 * @param {number} options.viewportHeight Stage height in CSS pixels.
 * @param {number} [options.minOpacity=0.3] Minimum tag alpha required to be clickable.
 * @returns {T | null}
 */
export function pickScreenTag(tags, camera, { px, py, viewportWidth, viewportHeight, minOpacity = 0.3 }) {
  const spread = 2 * Math.tan((camera.fov * Math.PI) / 360);
  let best = null;
  let bestDist = 1e9;
  for (let i = 0; i < tags.length; i++) {
    const t = tags[i];
    if (t.a < minOpacity || !t.sp.visible) continue;
    _v.set(t.x, t.y, t.z).project(camera);
    if (_v.z > 1) continue;
    const sx = (_v.x * 0.5 + 0.5) * viewportWidth;
    const sy = (-_v.y * 0.5 + 0.5) * viewportHeight;
    const hp = (t.sp.scale.y / spread) * viewportHeight;
    const wp = Math.max(70, (t.sp.scale.x / spread) * viewportHeight * t.tw + 20);
    if (Math.abs(px - sx) < wp / 2 && py > sy - hp - 8 && py < sy + 10 && t.d < bestDist) {
      bestDist = t.d;
      best = t;
    }
  }
  return best;
}
