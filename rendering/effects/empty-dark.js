/**
 * A place with no ground, no sky and no walls: the deep of a sea, a void, a dream. A dark that closes round it on every side, and a scatter of drifting
 * motes in it, by which one sees that one moves.
 *
 * ```js
 * import { Scene } from 'three';
 * import { createEmptyDark } from 'roamwright/rendering/effects/empty-dark.js';
 *
 * const scene = new Scene();
 * const deep = createEmptyDark({ reach: 80, color: 0x04121e, motes: { count: 3400, wide: 23, high: [-12, 22], color: 0x68bbca }, pointScale: { value: 800 }, parent: scene });
 * deep.motes.rotation.y = 0.1; // they drift as the world says
 * ```
 *
 * @level place
 * @need the deep of the sea, a void or a dream with nothing in it to stand on
 * @module
 */
import { BackSide, Color, Mesh, MeshBasicMaterial, SphereGeometry } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { createLightPoints } from '../light/light-points.js';

/**
 * Makes it about the origin of `parent`.
 *
 * @param {object} options Metres.
 * @param {number} options.reach How far off the dark is.
 * @param {number} options.color Its colour, sRGB hex.
 * @param {object} options.motes
 * @param {number} options.motes.count
 * @param {number} options.motes.color sRGB hex.
 * @param {number} [options.motes.wide] How far from the middle they lie, as many near it as further out; or
 * @param {[number, number]} [options.motes.high] and between which heights; or in place of both
 * @param {(chance: () => number, i: number) => [number, number, number]} [options.motes.spot] where the next one is.
 * @param {number} [options.motes.bright=0.12] How bright they are.
 * @param {number} [options.motes.size=0.005] How large one is, and `halo` its glow.
 * @param {number} [options.motes.halo=0.07]
 * @param {[number, number]} [options.motes.fadeIn=[0.25, 1]] How far from the eye one begins to show and is whole.
 * @param {[number, number]} [options.motes.fadeOut] And where it begins to go and is gone; by itself between a quarter and nine tenths of `wide`.
 * @param {{ value: number }} options.pointScale Pixels one metre covers one metre from the eye (`perspectivePointScale`).
 * @param {number} [options.seed=1]
 * @param {import('three').Object3D} [options.parent] What both are added to.
 * @returns {{ dark: Mesh, motes: import('three').Points, dispose: () => void }}
 */
export function createEmptyDark({ reach, color, motes: told, pointScale, seed = 1, parent }) {
  const { count, wide = reach / 4, high = [-wide / 2, wide / 2], spot, fadeOut = [wide * 0.26, wide * 0.91] } = told,
    chance = mulberry32(seed),
    positions = new Float32Array(count * 3),
    dark = new Mesh(new SphereGeometry(reach, 32, 20), new MeshBasicMaterial({ side: BackSide, color, fog: false }));
  for (let i = 0; i < count; i++) {
    if (spot) positions.set(spot(chance, i), i * 3);
    else {
      const round = chance() * TAU,
        out = wide * Math.sqrt(chance());
      positions.set([Math.cos(round) * out, lerp(high[0], high[1], chance()), Math.sin(round) * out], i * 3);
    }
  }
  const motes = createLightPoints({
    positions,
    color: new Color(told.color),
    intensity: { value: told.bright ?? 0.12 },
    pointScale,
    emitterDiameter: told.size ?? 0.005,
    haloDiameter: told.halo ?? 0.07,
    fadeIn: told.fadeIn ?? [0.25, 1],
    fadeOut,
  });
  dark.name = 'The dark';
  parent?.add(dark, motes);
  return {
    dark,
    motes,
    dispose() {
      for (const thing of [dark, motes]) {
        thing.removeFromParent();
        thing.geometry.dispose();
        thing.material.dispose();
      }
    },
  };
}
