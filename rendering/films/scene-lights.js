/**
 * Scene stage-light rig creation (cool night fill/key spot, rim spot, warm fire bounce point light — created once before shader
 * compilation and dimmed to zero when unused) and nearest practical flame selection for filmed scenes. Zero per-frame allocations.
 *
 * ```js
 * const { fill, rim, bounce } = createSceneLights({ parent: scene }); // dark until `createStageLights` turns them up
 * ```
 *
 * @level world
 * @need the three lights a film's stage needs, made before the first frame
 * @module
 */

import * as THREE from 'three';

/**
 * Builds the three stage lights (`fill`, `rim`, `bounce`) consumed by `createStageLights` and attaches them and their spotlight
 * targets to `parent`. Lights start at intensity 0 and are never removed or toggled invisible so shaders compile once.
 *
 * @param {object} options
 * @param {THREE.Object3D} options.parent Scene to attach the lights and targets to.
 * @param {{ color?: number, distance?: number, angle?: number, penumbra?: number, decay?: number }} [options.fill] Fill/key spotlight tuning.
 * @param {{ color?: number, distance?: number, angle?: number, penumbra?: number, decay?: number }} [options.rim] Rim spotlight tuning.
 * @param {{ color?: number, distance?: number, decay?: number }} [options.bounce] Fire bounce point-light tuning.
 * @returns {{ fill: THREE.SpotLight, rim: THREE.SpotLight, bounce: THREE.PointLight }}
 */
export function createSceneLights({ parent, fill: f = {}, rim: r = {}, bounce: b = {} }) {
  const fill = new THREE.SpotLight(f.color ?? 0xa9bfe6, 0, f.distance ?? 48, f.angle ?? Math.PI / 2, f.penumbra ?? 0.05, f.decay ?? 1.2),
    rim = new THREE.SpotLight(r.color ?? 0xa9bfe6, 0, r.distance ?? 20, r.angle ?? 0.5, r.penumbra ?? 0.5, r.decay ?? 1.2),
    bounce = new THREE.PointLight(b.color ?? 0xff9a50, 0, b.distance ?? 8, b.decay ?? 1.2);
  parent.add(fill, fill.target, rim, rim.target, bounce);
  return { fill, rim, bounce };
}

/**
 * Tracks the strongest active practical flame (campfire, brazier, lantern, or flash) near a filmed subject, falling back to the
 * world's lead fire light (`fallback`) when no closer practical light dominates.
 *
 * @param {object} options
 * @param {object[]} options.sites World effect sites list.
 * @param {(site: object) => object} options.flameOf Returns a site's flame record (`createFlameSources`' `sourceOf`).
 * @param {(rec: object, now: number) => number} options.flicker Flame flicker multiplier at `now`.
 * @param {(rec: object, night: number) => number} options.hourShare Flame power share at `night` in `[0, 1]`.
 * @param {{ on: boolean, position: THREE.Vector3, intensity: number }} options.fallback Lead fire light used when no nearby site qualifies.
 * @param {number} [options.reach=14.5] Maximum distance in metres from `subject` to consider a practical flame.
 * @param {number} [options.minScore=0.12] Minimum distance-weighted score required to override `fallback`.
 * @param {number} [options.maxIntensity=28] Maximum practical flame intensity handed to `createStageLights`.
 * @param {number} [options.powerScale=0.24] Multiplier converting flame power to stage bounce intensity.
 * @param {number} [options.defaultColor=0xffa654] Fallback flame colour hex.
 * @returns {{ flame: { position: THREE.Vector3, intensity: number, on: boolean, color: THREE.Color, flicker: number }, update: (subject: { x: number, y: number, z: number }, spaceId: string, indoors: boolean, day: number, now: number) => void }}
 */
export function createPracticalFlame({
  sites,
  flameOf,
  flicker,
  hourShare,
  fallback,
  reach = 14.5,
  minScore = 0.12,
  maxIntensity = 28,
  powerScale = 0.24,
  defaultColor = 0xffa654,
}) {
  const reachSq = reach * reach;
  const flame = {
    position: new THREE.Vector3(),
    intensity: 0,
    on: false,
    color: new THREE.Color(defaultColor),
    flicker: 1,
  };

  function update(subject, spaceId, indoors, day, now) {
    const night = Math.max(1 - day, indoors ? 0.85 : 0.18);
    let bestScore = 0,
      bestRec = null,
      bestFlicker = 1;
    for (let i = 0; i < sites.length; i++) {
      const s = sites[i];
      if ((s.type !== 'fire' && s.type !== 'light') || s.off) continue;
      const rec = flameOf(s);
      if (rec.space !== spaceId || (rec.life && now - rec.born > rec.life)) continue;
      const dx = rec.x - subject.x,
        dy = rec.y - subject.y,
        dz = rec.z - subject.z,
        distSq = dx * dx + dy * dy + dz * dz;
      if (distSq > reachSq) continue;
      const flickering = flicker(rec, now),
        power = rec.power * Math.max(hourShare(rec, night), rec.flicker ? 0.28 : 0) * flickering,
        score = power / (1.5 + distSq * 0.38);
      if (score > bestScore) {
        bestScore = score;
        bestRec = rec;
        bestFlicker = flickering;
      }
    }
    if (bestRec && bestScore > minScore) {
      flame.on = true;
      flame.position.set(bestRec.x, bestRec.y, bestRec.z);
      flame.intensity = Math.min(maxIntensity, bestRec.power * powerScale * Math.max(night, 0.35));
      flame.color.setRGB(bestRec.r, bestRec.g, bestRec.b);
      flame.flicker = bestFlicker;
      return;
    }
    flame.on = fallback.on;
    flame.position.copy(fallback.position);
    flame.intensity = fallback.intensity;
    flame.color.setHex(defaultColor);
    flame.flicker = 1;
  }

  return { flame, update };
}
