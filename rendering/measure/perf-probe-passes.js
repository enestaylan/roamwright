/**
 * Measures which pass of the picture (the view, its shadows, a mirror, the full-screen passes) takes the page's time.
 *
 * @level page
 * @module
 */

import * as THREE from 'three';
import { shaderCutVariants } from './perf-probe-cuts.js';

const _ahead = new THREE.Vector3();
const _triPos = [0, 0, 0, 0.001, 0, 0, 0, 0.001, 0];
const _triNorm = [0, 0, 1, 0, 0, 1, 0, 0, 1];
const DUMMY_COLORS = [0x808080, 0x806040, 0x406080, 0x608040];

/**
 * Measures where main-thread script time goes across rendering passes (`the view`, `the shadow maps`,
 * `the mirror`, `full-screen passes`) over `timedFrames` frames of the live animation loop.
 *
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer Active renderer.
 * @param {THREE.Scene} options.scene Main world scene.
 * @param {THREE.Camera} options.camera Active view camera.
 * @param {() => number} options.getFrame Returns current frame counter.
 * @param {(ms: number) => Promise<void>} options.wait Async sleep helper.
 * @param {() => number} [options.clock] Monotonic clock in milliseconds.
 * @param {number} [options.timedFrames=60] Number of rendered frames to accumulate.
 * @returns {Promise<string>}
 */
export async function measureScriptShares({ renderer, scene, camera, getFrame, wait, clock = () => performance.now(), timedFrames = 60 }) {
  const drawScene = renderer.render,
    drawShadows = renderer.shadowMap.render,
    spent = {},
    from = getFrame();
  let inShadows = 0;
  renderer.shadowMap.render = function (...args) {
    const began = clock();
    drawShadows.apply(this, args);
    inShadows += clock() - began;
  };
  renderer.render = function (drawn, lens) {
    const target = renderer.getRenderTarget(),
      kind =
        lens === camera
          ? drawn === scene
            ? 'the view'
            : 'over the view'
          : lens.isOrthographicCamera
            ? 'full-screen passes'
            : 'the mirror',
      began = clock(),
      shadowsBefore = inShadows;
    drawScene.call(this, drawn, lens);
    spent[kind] = (spent[kind] || 0) + clock() - began - (inShadows - shadowsBefore);
    if (!target && kind === 'the view') spent.direct = true;
  };
  while (getFrame() - from < timedFrames) await wait(50);
  renderer.render = drawScene;
  renderer.shadowMap.render = drawShadows;
  const frames = getFrame() - from,
    each = ms => +(ms / frames).toFixed(2);
  return `the view ${each(spent['the view'] || 0)} ms, the shadow maps ${each(inShadows)} ms, the mirror ${each(spent['the mirror'] || 0)} ms, the full-screen passes ${each(spent['full-screen passes'] || 0)} ms`;
}

/**
 * Adds `count` sub-pixel dummy triangles 60 m ahead of the camera cycling across four materials so
 * each draws with a material switch and negligible fragment cost. Returns a cleanup callback.
 *
 * @param {object} options
 * @param {THREE.Scene} options.scene Scene receiving the temporary meshes.
 * @param {THREE.Camera} options.camera Active camera.
 * @param {number} options.count Number of draw calls to add.
 * @returns {() => void}
 */
function addDummyDrawCalls({ scene, camera, count }) {
  const group = new THREE.Group(),
    triangle = new THREE.BufferGeometry(),
    materials = DUMMY_COLORS.map(color => new THREE.MeshStandardMaterial({ color }));
  camera.getWorldDirection(_ahead).multiplyScalar(60).add(camera.position);
  triangle.setAttribute('position', new THREE.Float32BufferAttribute(_triPos, 3));
  triangle.setAttribute('normal', new THREE.Float32BufferAttribute(_triNorm, 3));
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(triangle, materials[i % materials.length]);
    mesh.position.copy(_ahead);
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  scene.add(group);
  return () => {
    scene.remove(group);
    triangle.dispose();
    for (const material of materials) material.dispose();
  };
}

/**
 * Measures displayed FPS with `count` extra draw calls added, letting their shader compile first.
 *
 * @param {{ shown: () => Promise<number> }} sampler Frame sampler from `createFrameSampler`.
 * @param {object} options
 * @param {THREE.Scene} options.scene
 * @param {THREE.Camera} options.camera
 * @param {number} options.count
 * @param {(ms: number) => Promise<void>} options.wait
 * @param {number} [options.rebuiltMs=2000]
 * @returns {Promise<number>}
 */
export async function measureWithMoreCalls(sampler, { scene, camera, count, wait, rebuiltMs = 2000 }) {
  const away = addDummyDrawCalls({ scene, camera, count });
  await wait(rebuiltMs);
  const frames = await sampler.shown();
  away();
  return frames;
}

/**
 * Measures ground draw-order sensitivity by turns: resetting ground `renderOrder` to `0`, and
 * switching Three.js opaque sorting to strict near-to-far order.
 *
 * @param {{ byTurns: (change: () => void, back: () => void, settleMs?: number) => Promise<string> }} sampler
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer
 * @param {THREE.Object3D[]} options.ground
 * @returns {Promise<string[]>}
 */
async function measureGroundOrder(sampler, { renderer, ground }) {
  const nearFirst = (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id;
  const order = ground.map(piece => piece.renderOrder);
  return [
    `drawn in the first place of the frame's order, as a desk draws it ${await sampler.byTurns(
      () => ground.forEach(piece => (piece.renderOrder = 0)),
      () => ground.forEach((piece, at) => (piece.renderOrder = order[at])),
    )}`,
    `with all that hides drawn from the near to the far ${await sampler.byTurns(
      () => renderer.setOpaqueSort(nearFirst),
      () => renderer.setOpaqueSort(null),
    )}`,
  ];
}

/**
 * A shader's text with the sun's shadow left out of its light: every call of `sunShadow()` stands at fully lit. The function's
 * own definition (`float sunShadow(){`) is left as it is: cutting it too would be a shader that does not compile.
 *
 * @param {string} text The fragment shader's text.
 * @returns {string}
 */
export function withoutSunShadows(text) {
  return text.replace(/(?<!float )sunShadow\(\)/g, '1.0');
}

/**
 * Measures terrain shader cost by turns against cloned materials (carrying all defines so comparisons
 * against `a copy of itself` isolate shader cost from Three.js opaque program order).
 *
 * @param {{ byTurns: (change: () => void, back: () => void, settleMs?: number) => Promise<string> }} sampler
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer
 * @param {THREE.Mesh[]} options.ground Ground meshes.
 * @param {THREE.Material[]} options.worn Original materials of `ground`.
 * @param {boolean} [options.lightAlone=false] When true, breaks down lighting sub-stages instead of draw order and defines.
 * @param {(ms: number) => Promise<void>} options.wait
 * @param {number} [options.rebuiltMs=2000]
 * @param {Array<[string, string, string]>} [options.defineCuts=[]] Optional `[defineName, cacheKey, label]` tuples stripped when present.
 * @param {string} [options.label='the ground'] Subject used in the report.
 * @param {boolean} [options.detailCuts=true] Whether light-alone mode includes terrain relief and cloud-shadow cuts.
 * @param {Array<[string, string, (text: string) => string]>} [options.extraCuts=[]] Additional `[label, cacheKey, shaderCut]` trials.
 * @returns {Promise<string>}
 */
export async function measureGroundParts(
  sampler,
  {
    renderer,
    ground,
    worn,
    lightAlone = false,
    wait,
    rebuiltMs = 2000,
    defineCuts = [],
    label = 'the ground',
    detailCuts = true,
    extraCuts = [],
  },
) {
  const groundCut = (key, cut = undefined, without = []) =>
    shaderCutVariants(ground, key, {
      after: cut,
      change: copy => without.forEach(define => delete copy.defines[define]),
    });
  const wear = materials => () => ground.forEach((piece, at) => (piece.material = materials[at]));
  const has = define => worn.some(material => define in (material.defines || {}));
  const SKY_READS = [['#include <lights_fragment_maps>', '']];
  const parts = [
    ['a copy of itself (the check: the same)', groundCut('same')],
    [
      'without its light',
      groundCut('unlit', text =>
        text.replace(
          '#include <roughnessmap_fragment>',
          'gl_FragColor = vec4(diffuseColor.rgb, 1.0); return;\n#include <roughnessmap_fragment>',
        ),
      ),
    ],
    [
      "without the sky's reads in its light",
      groundCut('skyless', text => SKY_READS.reduce((cut, [from, to]) => cut.replaceAll(from, to), text)),
    ],
  ];
  if (lightAlone) {
    const lights = text => text.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin);
    parts.length = 3; // the copy, the subject without its light, and the same subject without its environment reads
    parts.push(
      ["without the sun's shadows", groundCut('shadowless', text => withoutSunShadows(lights(text)))],
      ['without the haze and fog', groundCut('fogless', text => text.replaceAll('#include <fog_fragment>', ''))],
    );
    if (detailCuts)
      parts.push(
        ['without its relief', groundCut('flat-relief', text => text.replace(/normal = terrainReliefNormal\([^;]*;/, ''))],
        ["without the clouds' shadows", groundCut('cloudless', text => text.replace('diffuseColor.rgb *= cloudShade(vWP.xz);', ''))],
      );
    for (const [what, key, cut] of extraCuts) parts.push([what, groundCut(key, cut)]);
  } else {
    for (const [define, key, label] of defineCuts) {
      if (has(define)) parts.push([label, groundCut(key, undefined, [define])]);
    }
  }
  for (const [, materials] of parts) {
    wear(materials)(); // compile variants before starting turn-about trials
    await wait(rebuiltMs);
  }
  wear(worn)();
  const told = lightAlone ? [] : await measureGroundOrder(sampler, { renderer, ground });
  for (const [what, materials] of parts) told.push(`${what} ${await sampler.byTurns(wear(materials), wear(worn))}`);
  return `${label} ${told.join('; ')}`;
}

/**
 * Measures the cost of anisotropic texture filtering across currently visible materials by turns.
 *
 * @param {{ byTurns: (change: () => void, back: () => void, settleMs?: number) => Promise<string> }} sampler
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer
 * @param {THREE.Scene} options.scene
 * @returns {Promise<string>}
 */
export async function measureAnisotropicReads(sampler, { renderer, scene }) {
  const anisotropic = renderer.extensions.get('EXT_texture_filter_anisotropic'),
    filtered = new Set();
  scene.traverseVisible(object => {
    for (const material of [].concat(object.material || [])) {
      const uniforms = renderer.properties.get(material).uniforms || {};
      for (const name in uniforms) {
        const texture = uniforms[name]?.value;
        if (texture?.isTexture && texture.anisotropy > 1 && renderer.properties.get(texture).__webglTexture) filtered.add(texture);
      }
    }
  });
  const readAlong = most => {
    const gl = renderer.getContext();
    for (const texture of filtered) {
      renderer.state.bindTexture(gl.TEXTURE_2D, renderer.properties.get(texture).__webglTexture);
      gl.texParameterf(gl.TEXTURE_2D, anisotropic.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(most, texture.anisotropy));
    }
  };
  const along = [];
  if (anisotropic && filtered.size) {
    along.push(
      `at 1 ${await sampler.byTurns(
        () => readAlong(1),
        () => readAlong(Infinity),
      )}`,
    );
  }
  return `${filtered.size} textures read along their long axis: ${along.join('; ') || 'none'}`;
}

/**
 * Measures the upper-bound cost of evaluating every point and spot light at every lit pixel by turns.
 *
 * @param {{ byTurns: (change: () => void, back: () => void, settleMs?: number) => Promise<string> }} sampler
 * @param {object} options
 * @param {THREE.Scene} options.scene
 * @returns {Promise<string>}
 */
export async function measureDimmedLights(sampler, { scene }) {
  let reaching = false;
  const dimmed = [];
  scene.traverse(light => {
    if (!light.isPointLight && !light.isSpotLight) return;
    dimmed.push(light);
    let { intensity, distance, angle } = light;
    Object.defineProperties(light, {
      intensity: { configurable: true, get: () => (reaching ? Math.max(intensity, 1e-4) : intensity), set: to => (intensity = to) },
      distance: { configurable: true, get: () => (reaching ? 0 : distance), set: to => (distance = to) },
    });
    if (light.isSpotLight) {
      Object.defineProperty(light, 'angle', { configurable: true, get: () => (reaching ? Math.PI / 2 : angle), set: to => (angle = to) });
    }
  });
  return `${dimmed.length} dimmed lights worked out at every pixel ${await sampler.byTurns(
    () => (reaching = true),
    () => (reaching = false),
  )}`;
}

/**
 * Measures planar mirror reflection cost: disabled, drawn with an empty layer mask, and quarter-sized.
 *
 * @param {{ shown: () => Promise<number>, shownWithout: (off: () => void, back: () => void) => Promise<number> }} sampler
 * @param {object} options
 * @param {{ mirror?: boolean }} options.quality
 * @param {{ off: boolean, cam: THREE.Camera, rt: THREE.WebGLRenderTarget | null }} options.mirror
 * @returns {Promise<string>}
 */
export async function measureMirror(sampler, { quality, mirror }) {
  if (!quality.mirror || !mirror?.rt) return 'this preset has no mirror';
  const off = await sampler.shownWithout(
    () => (mirror.off = true),
    () => (mirror.off = false),
  );
  const seen = mirror.cam.layers.mask;
  mirror.cam.layers.set(31);
  const empty = await sampler.shown();
  mirror.cam.layers.mask = seen;
  const wide = mirror.rt.width,
    high = mirror.rt.height;
  mirror.rt.setSize(Math.round(wide / 4), Math.round(high / 4));
  const small = await sampler.shown();
  mirror.rt.setSize(wide, high);
  return `without the mirror ${off}, with its pass empty ${empty}, with its picture a quarter the size ${small}`;
}

/**
 * Measures, by turns, frames shown with a pass of the chain drawn every other frame (its result from the frame before read in
 * between): the bloom so, as the shadows of a phone's preset already are.
 *
 * @param {{ byTurns: Function }} sampler Frame sampler from `createFrameSampler`.
 * @param {object} options
 * @param {{ enabled: boolean }} options.pass The pass of a chain, switched off and on.
 * @param {object} [options.page=globalThis]
 * @returns {Promise<string>}
 */
export async function measurePassEveryOther(sampler, { pass, page = globalThis }) {
  let alternately = false,
    shown = true,
    handle = 0;
  const tick = () => {
    handle = page.requestAnimationFrame(tick);
    if (!alternately) return;
    shown = !shown;
    pass.enabled = shown;
  };
  handle = page.requestAnimationFrame(tick);
  const text = await sampler.byTurns(
    () => {
      shown = true;
      alternately = true;
    },
    () => {
      alternately = false;
      pass.enabled = true;
    },
  );
  page.cancelAnimationFrame?.(handle);
  pass.enabled = true;
  return text;
}

/**
 * Measures full-screen post-processing cost: without TAA smoothing and drawing straight to the screen.
 *
 * @param {{ shown: Function, byTurns: Function }} sampler
 * @param {object} options
 * @param {{ on: boolean, samples: number, taa: boolean }} options.post
 * @param {(on: boolean, samples: number, taa: boolean) => void} options.setPost
 * @param {() => void} options.resize
 * @param {number} options.frames Baseline FPS with current post settings.
 * @param {(ms: number) => Promise<void>} options.wait
 * @param {number} [options.rebuiltMs=2000]
 * @returns {Promise<string>}
 */
export async function measurePostPasses(sampler, { post, setPost, resize, frames, wait, rebuiltMs = 2000 }) {
  if (!post.on) return 'this preset draws straight to the screen';
  const { samples, taa } = post,
    drawnAs = async (on, smoothed) => {
      setPost(on, samples, smoothed);
      resize();
      await wait(rebuiltMs);
      return sampler.shown();
    };
  const unsmoothed = taa ? await drawnAs(true, false) : frames,
    straight = await drawnAs(false, false);
  setPost(true, samples, taa);
  resize();
  return `without the smoothing over frames ${unsmoothed}, drawn straight to the screen ${straight}`;
}

/**
 * Measures preset-key trial groups (`probe=lows`) sequentially or by alternating turns when `byTurnsMode` is true.
 *
 * @param {{ shown: Function, byTurns: Function }} sampler
 * @param {object} options
 * @param {Record<string, unknown>} options.own Active preset object to temporarily mutate and restore.
 * @param {string} options.qualityName Active quality preset name.
 * @param {Array<[string[], unknown[]]>} options.trials Parsed `[keys, values]` pairs.
 * @param {(name: string) => void} options.applyQuality Re-applies the active quality preset.
 * @param {(size: number) => void} [options.setFarShadow] Optional far-shadow size setter.
 * @param {(ms: number) => Promise<void>} options.wait
 * @param {number} options.settleMs
 * @param {number} options.rebuiltMs
 * @param {number} options.recompiledMs
 * @param {boolean} [options.byTurnsMode=false] When true, prices each trial by alternating turns against the baseline.
 * @returns {Promise<string[]>}
 */
export async function measureLowTrials(
  sampler,
  { own, qualityName, trials, applyQuality, setFarShadow, wait, settleMs, rebuiltMs, recompiledMs, byTurnsMode = false },
) {
  const counts = async () => [await sampler.shown(), await sampler.shown(), await sampler.shown()].join(' '),
    told = byTurnsMode ? [] : [`as it is ${await counts()}`];
  for (const [keys, values] of trials) {
    const kept = keys.map(key => own[key]),
      label = `with ${keys.map((key, at) => `${key} ${values[at]}`).join(', ')}`,
      applyVals = vals => {
        keys.forEach((key, at) => (own[key] = vals[at]));
        applyQuality(qualityName);
        if (keys[0] === 'farShadow' && setFarShadow) setFarShadow(vals[0]);
      };
    if (byTurnsMode) {
      const waitMs = keys[0] === 'farShadow' ? recompiledMs : rebuiltMs;
      told.push(
        `${label} ${await sampler.byTurns(
          () => applyVals(values),
          () => applyVals(kept),
          waitMs,
        )}`,
      );
    } else {
      applyVals(values);
      await wait(keys[0] === 'farShadow' ? recompiledMs + settleMs : settleMs);
      told.push(`${label} ${await counts()}`);
      keys.forEach((key, at) => (own[key] = kept[at]));
    }
  }
  if (!byTurnsMode) {
    applyQuality(qualityName);
    await wait(settleMs);
    told.push(`as it is again ${await counts()}`);
  }
  return told;
}
