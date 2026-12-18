import * as THREE from 'three';

// Variants of a material: the same look drawn another way (dissolving, on its other side, handed over by distance, tinted by
// instance). Each is a clone that keeps its base's shader patch and adds its own.
// A trap for whoever adds one: a clone of a MeshStandardMaterial does not keep its base's `defines` (Three resets them to its
// own), so a variant of a base that relies on a define must be given it again.
const SCATTER = 'fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))';
// A copy of a material that draws only a share of its pixels (share.value, from 0 to 1), scattered evenly: a house built in detail dissolves in over its far version instead of jumping into place, and out again
// when it is let go. One copy to a material and share (a land's own stone has its own); all share one program.
const fadings = new WeakMap();
const rawFading = new WeakMap();
const dissolveFolds = new WeakMap();
const compileOf = base => dissolveFolds.get(base)?.compile ?? base.onBeforeCompile;
const cacheKeyOf = base => dissolveFolds.get(base)?.key ?? base.customProgramCacheKey;

// A lit material's dissolving and reaching copies draw through one program, its gate: a uniform (uGateReach) picks the reach's
// test or the dissolve's, each the same test, pixel for pixel, as a program of its own would make. A first visit then builds one
// pipeline for both where a land draws its stone dissolving into a quarter and handed over along a road. A material with no
// view position in its fragment shader (an unlit one) cannot measure a reach, and keeps a dissolving program of its own.
const GATED_TYPES = new Set([
  'MeshStandardMaterial',
  'MeshPhysicalMaterial',
  'MeshLambertMaterial',
  'MeshPhongMaterial',
  'MeshToonMaterial',
]);
const gated = material => GATED_TYPES.has(material.type);
const OFF = { value: 0 },
  ON = { value: 1 };

function addDissolve(shader, share, base) {
  if (gated(base)) {
    addGate(shader, { uShare: share, uGateReach: OFF });
    return;
  }
  shader.uniforms.uShare = share;
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uShare;')
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (${SCATTER} > uShare) discard;`);
}
// uShare: the dissolve's share of pixels drawn; uReach, uBeyond, uHalfBand: the reach's distance, side and half band (reachOf)
function addGate(shader, { uShare = ON, uGateReach, uReach = OFF, uBeyond = OFF, uHalfBand = OFF }) {
  Object.assign(shader.uniforms, { uShare, uGateReach, uReach, uBeyond, uHalfBand });
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      '#include <common>\nuniform float uShare;\nuniform float uGateReach;\nuniform float uReach;\nuniform float uBeyond;\nuniform float uHalfBand;',
    )
    .replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
if (uGateReach > 0.5) { float rwNear = 1.0 - smoothstep(uReach - uHalfBand, uReach + uHalfBand, length(vViewPosition));
${handedOver('rwNear')} }
else if (${SCATTER} > uShare) discard;`,
    );
}
const variantKey = base => (gated(base) ? ':gated' : ':dissolving');

function shareDissolveProgram(base) {
  let fold = dissolveFolds.get(base);
  if (!fold) {
    fold = { compile: base.onBeforeCompile, key: base.customProgramCacheKey, solidShare: { value: 1 }, enabled: false };
    dissolveFolds.set(base, fold);
    base.onBeforeCompile = (shader, renderer) => {
      fold.compile.call(base, shader, renderer);
      if (fold.enabled) addDissolve(shader, fold.solidShare, base);
    };
    base.customProgramCacheKey = () => fold.key.call(base) + (fold.enabled ? variantKey(base) : '');
  }
  setDissolveSharing(base, true);
}

/**
 * Switches a material between its own solid program and the dissolving twin's shared program.
 * The shared solid program has a unit dissolve share, so its pixels are unchanged but its fragment shader
 * retains the twin's discard. Intended for a measured load-time trade-off, not assumed to be free at draw time.
 *
 * @param {THREE.Material} base Solid material passed to `fadingOf` with `shareProgram`.
 * @param {boolean} enabled Share the dissolving program, or restore the original solid program.
 */
export function setDissolveSharing(base, enabled) {
  const raw = rawFading.get(base) ?? base;
  const fold = dissolveFolds.get(raw);
  if (!fold || fold.enabled === enabled) return;
  fold.enabled = enabled;
  raw.needsUpdate = true;
}

/**
 * Makes a material draw only a scattered share of its fragments, with identical output when the share reaches one.
 *
 * @param {THREE.Material} base Material whose shader and cache key the variant keeps.
 * @param {{ value: number }} share Fraction of fragments to keep, from zero to one.
 * @param {boolean} [shareProgram=false] Also give the solid base this program with a unit share, for one less program.
 * @returns {THREE.Material} The cached dissolving variant for this base and share.
 */
export function fadingOf(base, share, shareProgram = false) {
  const raw = rawFading.get(base) ?? base;
  if (shareProgram) shareDissolveProgram(raw);
  let variants = fadings.get(raw);
  if (!variants) fadings.set(raw, (variants = new Map()));
  let variant = variants.get(share);
  if (variant) return variant;
  variants.set(share, (variant = raw.clone()));
  rawFading.set(variant, raw);
  variant.onBeforeCompile = (shader, renderer) => {
    compileOf(raw).call(raw, shader, renderer);
    addDissolve(shader, share, raw);
  };
  variant.customProgramCacheKey = () => cacheKeyOf(raw).call(raw) + variantKey(raw);
  return variant;
}
// A copy of a material that draws only what lies nearer the eye than `reach.value` metres or, with `beyond`, only what lies
// further: a thing's near version and its far one hand over pixel by pixel across a band `band` metres deep about that distance,
// each drawing the pixels of the screen-fixed scatter (SCATTER) the other leaves, a share that follows the pixel's distance. No
// pixel is drawn by both, none by neither, and no stretch of the thing changes all at once. One copy to a material, reach, side
// and band; both sides and all bands share one program via `uBeyond` and `uHalfBand`.
const reaching = new WeakMap();
export function reachOf(base, reach, beyond = false, band = 1) {
  let variants = reaching.get(base);
  if (!variants) reaching.set(base, (variants = new Map()));
  const key = `${beyond}:${band}`;
  let sides = variants.get(reach);
  if (!sides) variants.set(reach, (sides = {}));
  if (sides[key]) return sides[key];
  const variant = (sides[key] = base.clone()),
    beyondUniform = { value: beyond ? 1 : 0 },
    halfBandUniform = { value: band * 0.5 };
  variant.onBeforeCompile = (shader, renderer) => {
    compileOf(base).call(base, shader, renderer);
    if (gated(base)) {
      addGate(shader, { uGateReach: ON, uReach: reach, uBeyond: beyondUniform, uHalfBand: halfBandUniform });
      return;
    }
    shader.uniforms.uReach = reach;
    shader.uniforms.uBeyond = beyondUniform;
    shader.uniforms.uHalfBand = halfBandUniform;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uReach;\nuniform float uBeyond;\nuniform float uHalfBand;')
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>\n{ float rwNear = 1.0 - smoothstep(uReach - uHalfBand, uReach + uHalfBand, length(vViewPosition));\n${handedOver('rwNear')} }`,
      );
  };
  variant.customProgramCacheKey = () => cacheKeyOf(base).call(base) + (gated(base) ? ':gated' : ':reach');
  return variant;
}
// The same for the instances of an InstancedMesh, each handed over whole and in its own time, using its geometry's `aNear` (an instanced attribute, 0 to 1) is the near version's share of the instance's
// pixels, which its builder moves from the one end to the other over a moment once the viewer comes within or goes beyond its
// reach. An instance its version does not draw at all has its vertices put out of sight. handOverShadow gives the near or far
// version's shadow body, which casts wherever its version draws anything: while an instance is handed over both cast, and their
// shadows, of one shape in two levels of detail, lie over each other. Both sides share one colour and one shadow program via `uBeyond`.
const handing = new WeakMap();
export function handOverOf(base, beyond = false) {
  let variants = handing.get(base);
  if (!variants) handing.set(base, (variants = {}));
  if (variants[beyond]) return variants[beyond];
  const variant = (variants[beyond] = base.clone()),
    beyondUniform = { value: beyond ? 1 : 0 };
  variant.onBeforeCompile = (shader, renderer) => {
    compileOf(base).call(base, shader, renderer);
    handOverVertices(shader, beyondUniform);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vNearShare;\nuniform float uBeyond;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${handedOver('vNearShare')}`);
  };
  variant.customProgramCacheKey = () => cacheKeyOf(base).call(base) + ':handed';
  return variant;
}
export function handOverShadow(beyond = false) {
  const variant = new THREE.MeshDepthMaterial(),
    beyondUniform = { value: beyond ? 1 : 0 };
  variant.onBeforeCompile = shader => handOverVertices(shader, beyondUniform);
  variant.customProgramCacheKey = () => 'handed-depth';
  return variant;
}
// The fragment's test: the near version (`uBeyond <= 0.5`) keeps the scatter's pixels under its share, the far version the rest
const handedOver = share => `if (uBeyond > 0.5 ? (${SCATTER} < ${share}) : (${SCATTER} >= ${share})) discard;`;
// Hands an instance's share (aNear) to the fragments (vNearShare), and puts the vertices of an instance its version does not draw
// at all out of sight.
function handOverVertices(shader, beyondUniform) {
  shader.uniforms.uBeyond = beyondUniform;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float aNear;\nvarying float vNearShare;\nuniform float uBeyond;')
    .replace(
      '#include <project_vertex>',
      `#include <project_vertex>\nvNearShare = aNear;\nif (uBeyond > 0.5 ? (aNear >= 1.0) : (aNear <= 0.0)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`,
    );
}
// The same material for meshes of another kind (kind: 'plain', 'instanced', or 'tinted' for instances with a colour each), drawn as
// the base is, its shader patch and cache key read from the base whenever it compiles. The renderer keeps one program state to a
// material: a material shared by meshes of different kinds has its program's parameters worked out anew each time it passes from
// one kind to the other, a few times every frame.
const twins = new WeakMap();
export function twinMaterial(base, kind) {
  let variants = twins.get(base);
  if (!variants) twins.set(base, (variants = {}));
  if (!variants[kind]) {
    const variant = (variants[kind] = base.clone());
    variant.onBeforeCompile = (shader, renderer) => compileOf(base).call(base, shader, renderer);
    variant.customProgramCacheKey = () => cacheKeyOf(base).call(base);
  }
  return variants[kind];
}

/**
 * Attach a unit-white `instanceColor` buffer `(1, 1, 1)` to an `InstancedMesh` so untinted instanced meshes
 * share `USE_INSTANCING_COLOR` WebGL programs with tinted batches of the same material without changing shading.
 *
 * @template {THREE.InstancedMesh} T
 * @param {T} mesh
 * @returns {T}
 */
export function whiteInstanceColor(mesh) {
  if (!mesh.instanceColor) {
    const count = mesh.instanceMatrix.count;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
  }
  return mesh;
}
