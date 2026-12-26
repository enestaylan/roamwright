/**
 * Grass and low plants pressed flat where somebody lies, camps or stands, or a camera looks through them; and, by the trodden cover
 * that comes with them, where anyone walks.
 *
 * @level part
 * @module
 */

import { Vector4 } from 'three';
import { TRODDEN_COVER_ANY, TRODDEN_COVER_PARS, createTroddenCover, troddenCoverGLSL } from './trodden-cover.js';

/**
 * Ground cover pressed flat, or cleared, inside a few discs on the ground. Grass that stands between a camera and the people it
 * watches hides them behind a screen of blades, and a bush hides them whole; where people stand and where a camera looks through
 * to them, the cover gives way. A handful of discs `[x, z, radius, hold]` (world units) are shared by every cover material as two
 * uniforms, and each material's vertex shader asks how far a plant rooted at a point still stands: 1 outside every disc, 0 at a
 * disc's middle. `hold` is how hard it is pressed, 1 wholly. With no disc set the shader's loop runs no round at all, so the materials
 * cost nothing where nothing is pressed. Feet leave no disc: they tread the ground's own picture (`trodden`, `trodden-cover.js`),
 * where grass lies down and a bush gives a little, and nothing is cleared away.
 */

/** GLSL names of the two uniforms every pressed-cover shader declares. */
const DISCS = 'uPressed',
  COUNT = 'uPressedCount';

/**
 * A set of at most `most` discs and the uniforms that carry them. Write the discs you need into `discs` as
 * `set(x, z, radius, 1)` and then call `count(n)`; `count(0)` lets the cover stand again. `most` is compiled into the shaders,
 * so make one set and share it.
 * @param {number} [most=8] the most discs a shader reads
 * @returns {{ most: number, discs: Vector4[], uniforms: Record<string, { value: unknown }>, count: (n: number) => Vector4[],
 *   trodden: ReturnType<typeof createTroddenCover> }}
 */
export function createPressedDiscs(most = 8) {
  const discs = Array.from({ length: most }, () => new Vector4(0, 0, 0, 1));
  const trodden = createTroddenCover(),
    uniforms = { [DISCS]: { value: discs }, [COUNT]: { value: 0 }, ...trodden.uniforms };
  return {
    most,
    trodden,
    discs,
    uniforms,
    count(n) {
      uniforms[COUNT].value = Math.max(0, Math.min(n, most));
      return discs;
    },
  };
}

/** The uniform declarations for a shader that reads `pressed` and what is trodden (put them after `#include <common>`). */
export function pressedDiscsPars(pressed) {
  return `uniform vec4 ${DISCS}[${pressed.most}]; uniform int ${COUNT}; ${TRODDEN_COVER_PARS}`;
}

/** A GLSL condition: whether anything is pressed or trodden at all. */
export const PRESSED_ANY = `${COUNT} > 0 || ${TRODDEN_COVER_ANY}`;

/**
 * GLSL statements that leave in `vec3 <into>` how a plant rooted at `rootXZ` is pushed over: xy the way it falls, out from the middle
 * of the disc that presses it hardest or away from the foot that trod it, z how far over it goes, 0 to 1.
 * @param {{ most: number }} pressed The discs (`createPressedDiscs`).
 * @param {string} rootXZ The expression for where the plant is rooted.
 * @param {string} into The name of the variable it makes.
 * @returns {string} Shader statements.
 */
export function pressedOverGLSL(pressed, rootXZ, into) {
  return /* glsl */ `vec3 ${into} = vec3(1.0, 0.0, 0.0);
        for (int k = 0; k < ${pressed.most}; k++) {
          if (k >= ${COUNT}) break;
          vec2 off = ${rootXZ} - ${DISCS}[k].xy;
          float far = length(off), hard = ${DISCS}[k].w * (1.0 - smoothstep(${DISCS}[k].z * 0.55, ${DISCS}[k].z, far));
          if (hard > ${into}.z) ${into} = vec3(off / max(far, 0.01), hard);
        }
        ${troddenCoverGLSL(rootXZ, into)}`;
}

/**
 * GLSL statements that leave in `float <into>` how far a plant rooted at `rootXZ` (a `vec2` expression in world units) still
 * stands: 0 within `fromRadii` of a disc's middle, 1 beyond `toRadii`, both as shares of the disc's radius: a bush is cleared a
 * little beyond the disc itself (1.2 to 1.7).
 *
 * @param {{ most: number }} pressed The discs (`createPressedDiscs`).
 * @param {string} rootXZ The expression for where the plant is rooted.
 * @param {string} [into='stands'] The name of the variable it makes.
 * @param {number} [fromRadii=1.2] Where a plant is gone, as a share of the disc's radius.
 * @param {number} [toRadii=1.7] Where it stands whole.
 * @returns {string} Shader statements.
 */
export function pressedStandingGLSL(pressed, rootXZ, into = 'stands', fromRadii = 1.2, toRadii = 1.7) {
  const from = fromRadii.toFixed(3),
    to = toRadii.toFixed(3);
  return /* glsl */ `float ${into} = 1.0;
        for (int k = 0; k < ${pressed.most}; k++) {
          if (k >= ${COUNT}) break;
          ${into} = min(${into}, 1.0 - ${DISCS}[k].w * (1.0 - smoothstep(${DISCS}[k].z * ${from}, ${DISCS}[k].z * ${to}, length(${rootXZ} - ${DISCS}[k].xy))));
        }`;
}

/**
 * Patches an instanced material so that each instance rooted inside a disc shrinks to nothing: a bush, a hedge, a tussock.
 * The material keeps its own `onBeforeCompile`, which runs first, and gets a cache key of its own. Meshes that are not
 * instanced are left as they are. Returns the material.
 * @param {import('three').Material} material
 * @param {ReturnType<typeof createPressedDiscs>} pressed
 * @param {{ fromRadii?: number, toRadii?: number }} [options] where an instance is gone and where it stands whole, as shares of a disc's radius
 */
export function clearInstancesInDiscs(material, pressed, { fromRadii = 1.2, toRadii = 1.7 } = {}) {
  const compile = material.onBeforeCompile,
    key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    Object.assign(shader.uniforms, pressed.uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${pressedDiscsPars(pressed)}`).replace(
      '#include <project_vertex>',
      /* glsl */ `
        #ifdef USE_INSTANCING
        { ${pressedStandingGLSL(pressed, 'instanceMatrix[3].xz', 'stands', fromRadii, toRadii)}
          transformed *= stands; }
        #endif
        #include <project_vertex>`,
    );
  };
  material.customProgramCacheKey = () => `${key}:cleared-in-discs:${pressed.most}:${fromRadii}:${toRadii}`;
  return material;
}

const SIGHTLINE = { atEye: 2.4, along: 1.7, alongStep: 2.6, onLine: 3, underFoot: 1.3 };
let taken = new Uint8Array(0);

/**
 * Presses the cover for a camera watching people: one disc at the eye, up to `onLine` along its line to the point it looks at
 * (no nearer each other than `alongStep`), and the rest under the subjects nearest that point. Call it each frame while the
 * camera watches; it allocates nothing. Returns how many discs it set (already passed to `pressed.count`).
 * @param {ReturnType<typeof createPressedDiscs>} pressed
 * @param {{ x: number, z: number }} eye where the camera is
 * @param {{ x: number, z: number }} look the point it looks at
 * @param {ArrayLike<{ x: number, z: number, spread?: number }>} subjects those watched; `spread` widens one's disc (a rider's horse)
 * @param {{ count?: number, atEye?: number, along?: number, alongStep?: number, onLine?: number, underFoot?: number }} [radii] how many of
 *   `subjects` count (all of them), and disc radii and spacing, world units
 */
export function sightlineDiscs(pressed, { x: eyeX, z: eyeZ }, { x: lookX, z: lookZ }, subjects, radii = SIGHTLINE) {
  const { count = subjects.length } = radii,
    discs = pressed.discs,
    most = pressed.most,
    atEye = radii.atEye ?? SIGHTLINE.atEye,
    along = radii.along ?? SIGHTLINE.along,
    alongStep = radii.alongStep ?? SIGHTLINE.alongStep,
    underFoot = radii.underFoot ?? SIGHTLINE.underFoot,
    far = Math.hypot(lookX - eyeX, lookZ - eyeZ),
    onLine = Math.min(radii.onLine ?? SIGHTLINE.onLine, Math.max(0, Math.floor(far / alongStep)), Math.max(0, most - 1));
  let n = 0;
  if (most > 0) discs[n++].set(eyeX, eyeZ, atEye, 1);
  for (let k = 1; k <= onLine; k++) {
    const share = k / (onLine + 1);
    discs[n++].set(eyeX + (lookX - eyeX) * share, eyeZ + (lookZ - eyeZ) * share, along, 1);
  }
  // the subjects nearest the looked-at point first, picked one at a time: there are few discs, so no list is sorted
  if (taken.length < count) taken = new Uint8Array(count);
  else taken.fill(0, 0, count);
  while (n < most) {
    let nearest = -1,
      least = Infinity;
    for (let i = 0; i < count; i++) {
      if (taken[i]) continue;
      const d = Math.hypot(subjects[i].x - lookX, subjects[i].z - lookZ);
      if (d < least) {
        least = d;
        nearest = i;
      }
    }
    if (nearest < 0) break;
    taken[nearest] = 1;
    discs[n++].set(subjects[nearest].x, subjects[nearest].z, underFoot * (subjects[nearest].spread ?? 1), 1);
  }
  pressed.count(n);
  return n;
}
