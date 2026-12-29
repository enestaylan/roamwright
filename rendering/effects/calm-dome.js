/**
 * A dome of still air (`createCalmDome`): a translucent half sphere over a circle of ground, added to the picture so that it
 * brightens what lies behind it rather than hiding it: a spell's circle of calm, a shield's shell, the glass of a conservatory.
 * Hidden when made; its keeper shows it.
 *
 * ```js
 * const dome = createCalmDome({ parent: scene, radius: 5, at: { x: 0, y: 0, z: 0 } });
 * dome.visible = true;
 * ```
 *
 * @level part
 * @need a magic shield: a dome of clear air over people in a storm
 * @module
 */

import * as THREE from 'three';
import { TAU } from '../../math/numbers/scalar.js';

/** Default size and look of a calm dome. */
export const CALM_DOME_DEFAULTS = Object.freeze({
  radius: 13, // metres
  segments: Object.freeze([40, 16]), // the half sphere's width and height segments
  color: 0xcfe0ee, // sRGB hex: the air's tint
  opacity: 0.07, // how much of it is added to the picture
});

/**
 * Create a translucent dome of still air: a half sphere standing on its foot at `at`, drawn from both sides without depth, its
 * colour added to what lies behind it.
 *
 * @param {object} [options]
 * @param {number} [options.radius=CALM_DOME_DEFAULTS.radius] - The dome's radius in metres.
 * @param {[number, number]} [options.segments=CALM_DOME_DEFAULTS.segments] - The half sphere's width and height segments.
 * @param {number} [options.color=CALM_DOME_DEFAULTS.color] - The air's tint, sRGB hex.
 * @param {number} [options.opacity=CALM_DOME_DEFAULTS.opacity] - How much of it is added to the picture.
 * @param {boolean} [options.fogFades=false] - Attach `{ FOG_FADES: '' }` for worlds with custom haze fading, so the dome fades in
 *   haze rather than glowing through it.
 * @param {THREE.Object3D | null} [options.parent=null] - A group to add the dome to.
 * @param {{ x: number, y: number, z: number }} [options.at={ x: 0, y: 0, z: 0 }] - Where its foot stands, in metres.
 * @returns {THREE.Mesh} The dome, hidden until shown.
 */
export function createCalmDome({
  radius = CALM_DOME_DEFAULTS.radius,
  segments = CALM_DOME_DEFAULTS.segments,
  color = CALM_DOME_DEFAULTS.color,
  opacity = CALM_DOME_DEFAULTS.opacity,
  fogFades = false,
  parent = null,
  at = { x: 0, y: 0, z: 0 },
} = {}) {
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  if (fogFades) material.defines = { FOG_FADES: '' };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(radius, segments[0], segments[1], 0, TAU, 0, Math.PI / 2), material);
  dome.position.set(at.x, at.y, at.z);
  dome.visible = false; // its keeper shows it
  if (parent) parent.add(dome);
  return dome;
}

/**
 * Raises a dome and lets it breathe: for the second it is now, how high it stands and how bright.
 *
 * @param {THREE.Mesh} dome What `createCalmDome` gave.
 * @param {object} now
 * @param {number} now.share How far it has risen, 0 to 1; at 0 it is hidden.
 * @param {number} [now.crown=1] How high it stands when it has, beside a true half sphere.
 * @param {number} [now.seconds=0] The clock, by which it swells and sinks by a hundredth.
 * @param {number} [now.opacity=CALM_DOME_DEFAULTS.opacity] How much of it is added to the picture when it has risen.
 */
export function raiseCalmDome(dome, { share, crown = 1, seconds = 0, opacity = CALM_DOME_DEFAULTS.opacity }) {
  dome.visible = share > 0;
  dome.scale.set(1, crown * share * (1 + 0.009 * Math.sin(3 * seconds)), 1);
  dome.material.opacity = share * opacity;
}
