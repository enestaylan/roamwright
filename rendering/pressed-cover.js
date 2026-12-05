import { Vector3 } from 'three';

/**
 * Ground cover pressed flat, or cleared, inside a few discs on the ground. Grass that stands between a camera and the people it
 * watches hides them behind a screen of blades, and a bush hides them whole; where people stand and where a camera looks through
 * to them, the cover gives way. A handful of discs `[x, z, radius]` (world units) are shared by every cover material as two
 * uniforms, and each material's vertex shader asks how far a plant rooted at a point still stands: 1 outside every disc, 0 at a
 * disc's middle. With no disc set the shader's loop runs no round at all, so the materials cost nothing where nothing is pressed.
 */

/** GLSL names of the two uniforms every pressed-cover shader declares. */
const DISCS = 'uPressed',
  COUNT = 'uPressedCount';

/**
 * A set of at most `most` discs and the uniforms that carry them. Write the discs you need into `discs` as
 * `set(x, z, radius)` and then call `count(n)`; `count(0)` lets the cover stand again. `most` is compiled into the shaders,
 * so make one set and share it.
 * @param {number} [most=8] the most discs a shader reads
 * @returns {{ most: number, discs: Vector3[], uniforms: Record<string, { value: unknown }>, count: (n: number) => Vector3[] }}
 */
export function createPressedDiscs(most = 8) {
  const discs = Array.from({ length: most }, () => new Vector3());
  const uniforms = { [DISCS]: { value: discs }, [COUNT]: { value: 0 } };
  return {
    most,
    discs,
    uniforms,
    count(n) {
      uniforms[COUNT].value = Math.max(0, Math.min(n, most));
      return discs;
    },
  };
}

/** The uniform declarations for a shader that reads `pressed` (put them after `#include <common>`). */
export function pressedDiscsPars(pressed) {
  return `uniform vec3 ${DISCS}[${pressed.most}]; uniform int ${COUNT};`;
}

/**
 * GLSL statements that leave in `float <into>` how far a plant rooted at `rootXZ` (a `vec2` expression in world units) still
 * stands: 0 within `fromRadii` of a disc's middle, 1 beyond `toRadii`, both as shares of the disc's radius. A blade is pressed
 * inside the disc itself (0.55 to 1); something broader than a blade is cleared a little beyond it (1.2 to 1.7).
 */
export function pressedStandingGLSL(pressed, rootXZ, into = 'stands', fromRadii = 0.55, toRadii = 1) {
  const from = fromRadii.toFixed(3),
    to = toRadii.toFixed(3);
  return /* glsl */ `float ${into} = 1.0;
        for (int k = 0; k < ${pressed.most}; k++) {
          if (k >= ${COUNT}) break;
          ${into} = min(${into}, smoothstep(${DISCS}[k].z * ${from}, ${DISCS}[k].z * ${to}, length(${rootXZ} - ${DISCS}[k].xy)));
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
 * @param {number} eyeX
 * @param {number} eyeZ
 * @param {number} lookX
 * @param {number} lookZ
 * @param {ArrayLike<{ x: number, z: number, spread?: number }>} subjects those watched; `spread` widens one's disc (a rider's horse)
 * @param {number} [subjectCount=subjects.length] how many of `subjects` count
 * @param {{ atEye?: number, along?: number, alongStep?: number, onLine?: number, underFoot?: number }} [radii] disc radii and spacing, world units
 */
export function sightlineDiscs(pressed, eyeX, eyeZ, lookX, lookZ, subjects, subjectCount = subjects.length, radii = SIGHTLINE) {
  const discs = pressed.discs,
    most = pressed.most,
    atEye = radii.atEye ?? SIGHTLINE.atEye,
    along = radii.along ?? SIGHTLINE.along,
    alongStep = radii.alongStep ?? SIGHTLINE.alongStep,
    underFoot = radii.underFoot ?? SIGHTLINE.underFoot,
    far = Math.hypot(lookX - eyeX, lookZ - eyeZ),
    onLine = Math.min(radii.onLine ?? SIGHTLINE.onLine, Math.max(0, Math.floor(far / alongStep)), Math.max(0, most - 1));
  let n = 0;
  if (most > 0) discs[n++].set(eyeX, eyeZ, atEye);
  for (let k = 1; k <= onLine; k++) {
    const share = k / (onLine + 1);
    discs[n++].set(eyeX + (lookX - eyeX) * share, eyeZ + (lookZ - eyeZ) * share, along);
  }
  // the subjects nearest the looked-at point first, picked one at a time: there are few discs, so no list is sorted
  if (taken.length < subjectCount) taken = new Uint8Array(subjectCount);
  else taken.fill(0, 0, subjectCount);
  while (n < most) {
    let nearest = -1,
      least = Infinity;
    for (let i = 0; i < subjectCount; i++) {
      if (taken[i]) continue;
      const d = Math.hypot(subjects[i].x - lookX, subjects[i].z - lookZ);
      if (d < least) {
        least = d;
        nearest = i;
      }
    }
    if (nearest < 0) break;
    taken[nearest] = 1;
    discs[n++].set(subjects[nearest].x, subjects[nearest].z, underFoot * (subjects[nearest].spread ?? 1));
  }
  pressed.count(n);
  return n;
}
