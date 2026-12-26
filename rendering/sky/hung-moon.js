/**
 * A moon hung in a scene, far too near: a pale disc with its darker seas, and rings of light about it. It is no body of the sky, as `createSkyBodies`' are,
 * but a thing with a place, a size and a height, for the night a spell pulls it down over the hills, or for a painted heaven.
 *
 * ```js
 * import { createHungMoon } from 'roamwright/rendering/sky/hung-moon.js';
 *
 * const { group, show } = createHungMoon({ radius: 34 });
 * group.position.set(-34, 58, -330);
 * scene.add(group);
 * show(0.5); // half come up out of the dark
 * ```
 *
 * It faces +z; no light falls on it and no fog takes it.
 *
 * @level part
 * @need a huge moon low over the land, or one that comes up out of the dark
 * @module
 */
import { AdditiveBlending, CircleGeometry, Group, Mesh } from 'three';
import { createUnlitMaterial } from '../materials/bright-materials.js';

const ROUND = 96, // sides of its rim
  // The seas: `[aside, up, breadth, height, turn]`, the first four as shares of its radius.
  SEAS = [[-0.34, 0.36, 0.3, 0.24, 0.3], [0.12, 0.44, 0.2, 0.17, 0], [0.36, 0.2, 0.24, 0.2, 0.5], [-0.52, -0.06, 0.25, 0.4, 0.1], [0.55, -0.12, 0.13, 0.19, 0], [-0.16, -0.38, 0.23, 0.15, 0.4], [0.2, -0.02, 0.17, 0.12, 0.8]]; // prettier-ignore

/**
 * Hangs one.
 *
 * @param {object} [options]
 * @param {number} [options.radius=10] Metres.
 * @param {number} [options.color=0xdde6f5] Its face, sRGB.
 * @param {number} [options.sea=0xa9b6cc] What its seas are coloured, and how deep (`depth`, 0.5).
 * @param {number} [options.depth=0.5]
 * @param {number[][]} [options.seas] Where they lie, each `[aside, up, half its breadth, half its height, turn]`: shares of the radius, and radians. Ours, if not said.
 * @param {number} [options.halo=0x8ea6d8] The light about it, and how strong each ring of it is (`glow`, 0.075).
 * @param {number} [options.glow=0.075]
 * @param {number[]} [options.rings=[1.12, 1.35, 1.8]] How far out each ring goes, as shares of the radius.
 * @returns {{ group: Group, show: (share: number) => void }} The moon, and what makes it come up out of the dark: 0 not there, 1 as it is.
 */
export function createHungMoon({
  radius = 10,
  color = 0xdde6f5,
  sea = 0xa9b6cc,
  depth = 0.5,
  seas = SEAS,
  halo = 0x8ea6d8,
  glow = 0.075,
  rings = [1.12, 1.35, 1.8],
} = {}) {
  const group = new Group(),
    round = new CircleGeometry(1, ROUND),
    looks = [
      [createUnlitMaterial({ color, opacity: 0, fog: false }), 1],
      [createUnlitMaterial({ color: sea, opacity: 0, fog: false }), depth],
      [createUnlitMaterial({ color: halo, opacity: 0, fog: false }), glow],
    ],
    [face, dark, light] = looks.map(([material]) => material);
  light.blending = AdditiveBlending;
  const lay = (material, [aside, up, wide, high, turn = 0], ahead) => {
    const mesh = new Mesh(round, material);
    mesh.position.set(aside * radius, up * radius, ahead * radius);
    mesh.scale.set(wide * radius, high * radius, 1);
    mesh.rotation.z = turn;
    mesh.frustumCulled = false;
    group.add(mesh);
  };
  lay(face, [0, 0, 1, 1], 0);
  for (const row of seas) lay(dark, row, 0.006);
  rings.forEach((out, i) => lay(light, [0, 0, out, out], -0.012 * (i + 1)));
  const show = share => {
    group.visible = share > 0;
    for (const [material, most] of looks) material.opacity = most * share;
  };
  show(1);
  return { group, show };
}
