/**
 * The screens of a square in one call: drawn, moving, and lighting the ground, the fronts, the cars and the people round them. By day they are as
 * bright as a white wall in the shade and hardly light anything; at dusk they take over, and by night the place has its light from them.
 *
 * ```js
 * import { createLitScreens } from 'roamwright/rendering/light/lit-screens.js';
 * import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
 *
 * const uniforms = cityUniforms(); // of the materials round them
 * const screens = createLitScreens([{ line: [[0, 0], [14, 0]], up: [5, 13] }, { line: [[20, -8], [20, 0], [34, 0]], up: [5, 18] }], {
 *   ...{ words: ['OROLO', 'Tansy'], lines: ['Rain by nightfall'], renderer, uniforms, bounds: { x0: -40, x1: 60, z0: -40, z1: 60 } },
 * });
 * scene.add(screens.mesh);
 * onFrame(seconds => screens.update(seconds, 0.2)); // the day, from 1 at noon to 0 by night
 * ```
 *
 * @level part
 * @need a square lit by its screens and advertisements, by day, at dusk and by night
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';
import { createScreenLight } from './screen-light.js';
import { createScreens } from './screens.js';

/** How bright screens are, and how strong the light they throw, at noon and by night: an eye used to the dark sees both by other measures. */
export const SCREEN_HOURS = Object.freeze({ level: [0.66, 1.3], strength: [0.5, 10] });

const REACH = 45; // metres round the outermost screens to which their light goes

/**
 * @param {readonly import('../../geometry/towns/screen-walls.js').ScreenRow[]} rows Where they are and what they show.
 * @param {object} o
 * @param {THREE.WebGLRenderer} o.renderer
 * @param {object} o.uniforms Those that the materials round them share: `cityUniforms()`, or any with `screenLightUniforms()` among them.
 * @param {{ x0: number, x1: number, z0: number, z1: number }} [o.bounds] The part of the place they light, metres; so far round them as their light goes if not given.
 * @param {number} [o.foot=0] The ground's height.
 * @param {number} [o.hue] How much of its own colour the light of each keeps, as `createScreenLight` takes it.
 * @param {Partial<typeof SCREEN_HOURS>} [o.hours] Other brightness, `[at noon, by night]`.
 * @param {readonly string[]} o.words @param {readonly string[]} [o.lines] @param {readonly (readonly number[])[]} [o.palettes] As `createScreens` takes them.
 * @param {import('../../geometry/builder/city-surface.js').CityFaces} [o.faces] Takes their rims and frames.
 * @returns {ReturnType<typeof createScreens> & { update: (seconds: number, day?: number) => void }} The screens. `update` once a frame: at which second, and how much day there is, 1 to 0;
 *   it films the cast it was given by `setCast` too.
 */
export function createLitScreens(rows, { renderer, uniforms, bounds, foot = 0, hours, hue, ...given }) {
  const { level, strength } = { ...SCREEN_HOURS, ...hours },
    screens = createScreens(rows, given),
    light = createScreenLight(screens, { bounds: bounds ?? boundsOf(screens.lights), uniforms, foot, hue });
  let cast = null;
  return {
    ...screens,
    setCast(to) {
      cast = to;
      screens.setCast(to);
    },
    update(seconds, day = 0) {
      cast?.update(renderer, seconds);
      screens.update(seconds);
      screens.setLevel(lerp(level[1], level[0], day));
      light.setStrength(lerp(strength[1], strength[0], Math.sqrt(day)));
      light.update(renderer);
    },
    dispose() {
      light.dispose();
      screens.dispose();
    },
  };
}

function boundsOf(lights) {
  const [xs, zs] = [0, 2].map(axis => lights.map(({ middle }) => middle[axis]));
  return { x0: Math.min(...xs) - REACH, x1: Math.max(...xs) + REACH, z0: Math.min(...zs) - REACH, z1: Math.max(...zs) + REACH };
}
