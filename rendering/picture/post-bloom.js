/**
 * The bloom pass of the post-processing chain: the bright parts of the scene blurred at falling sizes, which the final pass adds
 * back over the picture.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { BLOOM_COMBINE_FS, QUAD_VS } from './post-shaders.js';
import { disposeFullScreen, fullScreen, quadCamera } from './post-quad.js';
import { packedTarget } from './post-targets.js';

/**
 * One level of the bloom: blurred across (`hMat`) into `h`, then down (`vMat`) into `v`; or both ways at once (`vMat`) into `v`, where `hMat`
 * and `h` are null.
 * @typedef {object} BloomLevel
 * @property {THREE.WebGLRenderTarget | null} h - The blur across.
 * @property {THREE.WebGLRenderTarget} v - The blur down, which the next level and the final pass read.
 * @property {THREE.ShaderMaterial | null} hMat - The blur across; at the first level it also keeps only the scene's bright part.
 * @property {THREE.ShaderMaterial} vMat - The blur down, or both ways at once.
 * @property {Array<number>} [size] - Pixels across and down, once sized.
 */

// The widest kernel blurred both ways at once: from the second level on the pictures are so small that 121 reads a pixel cost a card less than
// one more pass, which it must begin, fill and put away, and which others who draw may come between.
const AT_ONCE = 11;

// The blur of one direction, or both ways at once (`atOnce`), `kernelSize` taps to a side, with the cap on brightness shared by every level; the first keeps
// only the bright part of what it reads, so it steps texel by texel, while the linear passes pair adjacent taps in hardware.
function createBlur(shaders, kernelSize, capUniform, { first = false, atOnce = false } = {}) {
  const raw = [];
  for (let j = 0; j < kernelSize; j++) raw.push((0.39894 * Math.exp((-0.5 * j * j) / (kernelSize * kernelSize))) / kernelSize);
  const coeff = [raw[0]],
    offsets = [0];
  if (first) {
    for (let j = 1; j < kernelSize; j++) {
      coeff.push(raw[j]);
      offsets.push(j);
    }
  } else {
    for (let j = 1; j < kernelSize; j += 2) {
      if (j + 1 < kernelSize) {
        const w = raw[j] + raw[j + 1];
        coeff.push(w);
        offsets.push((j * raw[j] + (j + 1) * raw[j + 1]) / w);
      } else {
        coeff.push(raw[j]);
        offsets.push(j);
      }
    }
  }
  return new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    vertexShader: QUAD_VS,
    fragmentShader: atOnce ? shaders.SPREAD_FS : shaders.BLUR_FS,
    uniforms: {
      tSrc: { value: null },
      uStep: { value: new THREE.Vector2() },
      uK: { value: coeff },
      uOff: { value: offsets },
      uTaps: { value: coeff.length },
      ...(!atOnce && { uBright: { value: first }, uBloomCap: capUniform }),
    },
  });
}

// Each level's weight in the picture: each level's factor of the bloom's spread, at its strength.
function levelWeights(bloom) {
  return bloom.factors.map(factor => bloom.strength * THREE.MathUtils.lerp(factor, 1.2 - factor, bloom.radius));
}

/**
 * Make the bloom pass over the scene's target.
 * @param {ReturnType<import('./post-shaders.js').postShaders>} shaders - The chain's shaders and their figures: the blurs' texts
 *   (`BLUR_FS`, `SPREAD_FS`) and the bloom's `kernels`, `factors`, `strength`, `radius` and `cap`.
 * @param {THREE.WebGLRenderTarget} sceneRT - The scene's target, which the first level reads.
 * @param {object} [options]
 * @param {() => number} [options.getFrame] Returns the current frame index for cadence skipping.
 * @param {() => number} [options.getEvery] Redraws bloom every Nth frame (`1` draws every frame; first frame and resizes always draw).
 * @param {number} [options.phase=1] Frame phase offset when `every > 1`, staggered off frame 0 so bloom does not collide with paced shadows.
 * @returns {object} The pass, for the composer, with its `levels` ({@link BloomLevel}), the `weights` the final pass reads (one
 *   vector a level) and the `baseWeights` they come from, the `wide` levels added together (a target), the `cap` on brightness and the `dazzle` as uniforms, and
 *   `setDazzle(amount)`, which widens the low levels for the glare of bright daylight.
 */
export function createBloomPass(shaders, sceneRT, { getFrame = () => 0, getEvery = () => 1, phase = 1 } = {}) {
  const quad = fullScreen(null),
    mesh = quad.children[0],
    cam = quadCamera();
  let drawn = false;
  const target = () => packedTarget(2, 2, { depthBuffer: false });
  const capUniform = { value: shaders.bloom.cap };
  const startDivisor = Math.max(1, shaders.bloom.startDivisor ?? 2);
  const dazzleState = { value: 0 };
  // only the first blur across reads the scene and keeps its bright part; the others share their level's blur down
  const levels = shaders.bloom.kernels.map((kernelSize, i) => {
    const atOnce = i > 0 && kernelSize <= AT_ONCE && startDivisor > 1,
      vMat = createBlur(shaders, kernelSize, capUniform, { atOnce });
    if (atOnce) return { h: null, v: target(), hMat: null, vMat };
    return { h: target(), v: target(), hMat: i === 0 ? createBlur(shaders, kernelSize, capUniform, { first: true }) : vMat, vMat };
  });
  const baseWeights = levelWeights(shaders.bloom);
  const weights = baseWeights.map(w => new THREE.Vector3(w, w, w));
  // The wide levels are added together at the size of the finest of them, so that the full-size final pass reads two pictures of the bloom, not five.
  const wide = target();
  const combineMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    vertexShader: QUAD_VS,
    fragmentShader: shaders.BLOOM_COMBINE_FS ?? BLOOM_COMBINE_FS,
    uniforms: {
      ...Object.fromEntries(levels.slice(1).map((l, i) => ['tBloom' + (i + 1), { value: l.v.texture }])),
      uBloomW: { value: weights },
    },
  });
  return {
    enabled: true,
    needsSwap: false,
    clear: true,
    renderToScreen: false,
    levels,
    weights,
    baseWeights,
    cap: capUniform,
    dazzle: dazzleState,
    combineMat,
    wide,
    setDazzle(dazzleAmount) {
      const dz = Math.max(0, dazzleAmount);
      dazzleState.value = dz;
      // Widen low-frequency bloom octaves for veiling glare when stepping into bright daylight or facing intense glare.
      for (let i = 0; i < weights.length; i++) {
        const wideShare = i / Math.max(1, weights.length - 1);
        const w = baseWeights[i] * (1 + dz * (0.25 + 1.85 * wideShare * wideShare));
        weights[i].set(w, w, w);
      }
    },
    setSize(width, height) {
      drawn = false;
      let x = Math.max(1, Math.round(width / startDivisor)),
        y = Math.max(1, Math.round(height / startDivisor));
      for (const level of levels) {
        level.h?.setSize(x, y);
        level.v.setSize(x, y);
        level.size = [x, y];
        x = Math.max(1, Math.round(x / 2));
        y = Math.max(1, Math.round(y / 2));
      }
      wide.setSize(...levels[1].size);
    },
    render(passRenderer) {
      const every = Math.max(1, getEvery() | 0);
      if (drawn && every > 1 && getFrame() % every !== phase % every) return;
      drawn = true;
      const draw = (material, into) => {
        mesh.material = material;
        passRenderer.setRenderTarget(into);
        passRenderer.render(quad, cam);
      };
      const blur = (material, from, stepX, stepY, into) => {
        material.uniforms.tSrc.value = from.texture;
        material.uniforms.uStep.value.set(stepX, stepY);
        draw(material, into);
      };
      let from = sceneRT;
      for (const { h, v, hMat, vMat, size } of levels) {
        const [x, y] = [1 / size[0], 1 / size[1]];
        if (h) blur(hMat, from, x, 0, h);
        blur(vMat, h ?? from, h ? 0 : x, y, v);
        from = v;
      }
      draw(combineMat, wide);
    },
    dispose() {
      disposeFullScreen(quad);
      combineMat.dispose();
      wide.dispose();
      for (const level of levels) {
        level.h?.dispose();
        level.v.dispose();
        level.vMat.dispose();
        if (level.hMat !== level.vMat) level.hMat?.dispose();
      }
    },
  };
}
