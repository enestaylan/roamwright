/**
 * Incremental sky and cloud-dome PMREM baker.
 * Allocates one persistent cube PMREM render target at boot so `scene.environment` is bound once
 * (zero shader recompiles) and updates in place every few simulated minutes or smoothly across
 * scripted `hour` glides (zero pops and zero runtime render-target allocations).
 *
 * ```js
 * const light = createSkyPMREM({ renderer, skyMaterial, dome });
 * ```
 *
 * @level world
 * @need the light of the sky on everything, without a stall as the hours pass
 * @module
 */

import * as THREE from 'three';
import { ATMOSPHERE_GLSL } from './atmosphere.js';
import { RETURNED_LIGHT_GLSL } from '../materials/returned-light.js';

/**
 * Creates a reusable sky + cloud dome + ground-bounce PMREM environment probe.
 * Pass linear `zenith` and `horizon` colours to its `update` for light different from the visible sky.
 *
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer
 * @param {THREE.ShaderMaterial} options.skyMaterial Live sky material from `createSky`.
 * @param {object} options.dome Cloud dome `{ sampleGLSL, uniforms }` from `createCloudDome`.
 * @param {number} [options.cubeSize=32] Per-face cubemap resolution before PMREM filtering.
 */
export function createSkyPMREM({ renderer, skyMaterial, dome, cubeSize = 32 }) {
  const cubeRT = new THREE.WebGLCubeRenderTarget(cubeSize, {
    type: THREE.HalfFloatType,
    magFilter: THREE.LinearFilter,
    minFilter: THREE.LinearFilter,
    generateMipmaps: false,
    depthBuffer: false,
  });
  const cubeCam = new THREE.CubeCamera(0.1, 10, cubeRT);
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileCubemapShader();

  const groundBounce = { value: new THREE.Color(0.18, 0.15, 0.12) };
  const groundShade = { value: groundBounce.value.clone() }; // the ground a face sees that is turned from the sun
  const indoorTint = { value: new THREE.Vector4(0, 0, 0, 0) }; // rgb = indoor warm fill, w = indoor blend [0..1]
  const returned = { value: new THREE.Vector4(0, 0, 0, 0) }; // what sunlit ground throws back into the shade (returned-light.js)
  const uSky = skyMaterial.uniforms;

  const probe = {
    side: THREE.BackSide,
    depthTest: false,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSunDir: uSky.uSunDir,
      uZenith: { value: uSky.uZenith.value },
      uHorizon: { value: uSky.uHorizon.value },
      uSunCol: uSky.uSunCol,
      uDay: uSky.uDay,
      uLow: uSky.uLow,
      uDusk: uSky.uDusk,
      uDust: uSky.uDust,
      uWet: uSky.uWet,
      uThin: uSky.uThin,
      uGlow: uSky.uGlow,
      uGlowDir: uSky.uGlowDir,
      uCloudDir: uSky.uCloudDir,
      uCloudLight: uSky.uCloudLight,
      uGroundBounce: groundBounce,
      uGroundShade: groundShade,
      uIndoorTint: indoorTint,
      uReturned: returned,
      ...dome.uniforms,
    },
    vertexShader: `/* glsl */
      varying vec3 vDir;
      void main() {
        vDir = position;
        #ifdef WHOLE_SKY
          gl_Position = vec4(position.xy, 0.0, 1.0);
        #else
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #endif
      }`,
    fragmentShader: `/* glsl */
      uniform vec3 uSunDir, uZenith, uHorizon, uSunCol, uGlow, uGlowDir, uCloudDir, uCloudLight, uGroundBounce, uGroundShade;
      uniform float uDay, uLow, uDusk, uDust, uWet, uThin;
      uniform vec4 uIndoorTint, uReturned;
      ${ATMOSPHERE_GLSL}
      ${RETURNED_LIGHT_GLSL}
      ${dome.sampleGLSL}
      varying vec3 vDir;
      float sentOn(float cosAngle, float anisotropy) {
        float phaseTerm = 1.0 + anisotropy * anisotropy - 2.0 * anisotropy * cosAngle;
        return (1.0 - anisotropy * anisotropy) / (phaseTerm * sqrt(phaseTerm));
      }
      void main() {
        #ifdef WHOLE_SKY
          vec2 at = vDir.xy * vec2(3.14159265, 1.57079633); // round the sky, and up it
          vec3 d = vec3(cos(at.x) * cos(at.y), sin(at.y), sin(at.x) * cos(at.y));
        #else
          vec3 d = normalize(vDir);
        #endif
        vec4 state = vec4(uDay, uLow, uDusk, uDust);
        vec3 hor = atmosphereHorizon(d, uSunDir, uZenith, uHorizon, uSunCol, state);
        vec3 col;
        if (d.y >= 0.0) {
          col = atmosphereSky(d, uSunDir, uZenith, uHorizon, uSunCol, state);
          vec3 gd = normalize(vec3(uGlowDir.x, 0.0, uGlowDir.z) + 1e-5);
          float gw = pow(max(dot(normalize(vec3(d.x, 0.0, d.z) + 1e-5), gd), 0.0), 2.5) * pow(1.0 - d.y, 3.0);
          col += uGlow * gw;
          // Broad cloud dome bounce without the direct sun disc (sun DirectionalLight supplies direct irradiance).
          vec4 cd = cloudDome(d);
          vec3 skyFill = mix(vec3(dot(uHorizon, vec3(0.3, 0.5, 0.2))), mix(uHorizon, uZenith, 0.35 + 0.35 * uLow), 0.55 + 0.2 * uLow);
          skyFill *= 1.0 + 0.3 * uDusk + 0.9 * uWet;
          float toLight = dot(d, uCloudDir);
          float once = 0.35 * sentOn(toLight, 0.65) + 0.45 * sentOn(toLight, 0.3) + 0.2 * sentOn(toLight, -0.25);
          vec3 clLit = uCloudLight * (cd.r * 0.86 + cd.g * 0.42 * once) + skyFill * cd.b;
          vec3 clSheet = (uCloudLight * 0.55 + skyFill * 0.6) * (0.55 * cd.a + 1.1 * cd.b);
          clLit = mix(clLit, clSheet, uThin);
          float aloft = smoothstep(0.03, 0.22, d.y);
          float ca = cd.a * aloft;
          col = withReturnedLight(col * (1.0 - ca) + clLit * aloft, uReturned);
        } else {
          // Lower hemisphere: diffuse ground/water bounce meeting the horizon smoothly at d.y = 0.
          // Away from the sun it is the shadow of what stands there; to its sides and before it the ground is sunlit.
          float fromSun = -dot(normalize(d.xz + 1e-5), normalize(uSunDir.xz + 1e-5));
          col = mix(hor * 0.65, mix(uGroundBounce, uGroundShade, smoothstep(0.0, 0.7, fromSun)), smoothstep(0.0, -0.55, d.y));
        }
        // Indoor/firelit spaces blend smoothly toward warm room bounce without unbinding scene.environment.
        if (uIndoorTint.w > 0.001) {
          vec3 roomDir = uIndoorTint.rgb * (0.75 + 0.25 * d.y);
          col = mix(col, roomDir, uIndoorTint.w);
        }
        gl_FragColor = vec4(min(col, vec3(6.0)), 1.0);
      }`,
  };
  const probeMat = new THREE.ShaderMaterial(probe);

  const probeMesh = new THREE.Mesh(new THREE.SphereGeometry(2, 20, 12), probeMat);
  probeMesh.frustumCulled = false;
  const probeScene = new THREE.Scene();
  probeScene.add(probeMesh);

  let pmremRT = null,
    whole = null; // the sky in one picture, once somebody has asked for it: `{ target, scene, camera }`
  let lastBakeElapsed = -1e9;
  const lastState = {
    sunX: NaN,
    sunY: NaN,
    sunZ: NaN,
    cloud: NaN,
    wet: NaN,
    dust: NaN,
    indoorW: NaN,
    bounceR: NaN,
  };

  function paintWhole() {
    renderer.setRenderTarget(whole.target);
    renderer.render(whole.scene, whole.camera);
  }

  /**
   * The sky with its clouds as one equirectangular picture, linear, with its smaller copies for what mirrors it dimly. It is made when it is
   * first asked for and kept up to date with the light from then on. The sun's disc is not in it: a lit surface has its glint already.
   *
   * @param {number} [width=512] Points round the sky; half as many up it. The first to ask settles it.
   * @returns {THREE.Texture} The same one each time.
   */
  function picture(width = 512) {
    if (whole) return whole.target.texture;
    const target = new THREE.WebGLRenderTarget(width, width / 2, {
        type: THREE.HalfFloatType,
        wrapS: THREE.RepeatWrapping,
        magFilter: THREE.LinearFilter,
        minFilter: THREE.LinearMipmapLinearFilter,
        generateMipmaps: true,
        depthBuffer: false,
      }),
      sheet = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({ ...probe, side: THREE.DoubleSide, defines: { WHOLE_SKY: '' } }),
      );
    target.texture.mapping = THREE.EquirectangularReflectionMapping;
    sheet.frustumCulled = false;
    whole = { target, sheet, scene: new THREE.Scene().add(sheet), camera: new THREE.Camera() };
    bakeNow();
    return target.texture;
  }

  function bakeNow() {
    const prevTarget = renderer.getRenderTarget(),
      prevFace = renderer.getActiveCubeFace(),
      prevMip = renderer.getActiveMipmapLevel(),
      prevAutoClear = renderer.autoClear,
      prevToneMapping = renderer.toneMapping,
      prevShadowAuto = renderer.shadowMap.autoUpdate;
    try {
      renderer.autoClear = true;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.shadowMap.autoUpdate = false;
      cubeCam.update(renderer, probeScene);
      pmremRT = pmrem.fromCubemap(cubeRT.texture, pmremRT);
      if (whole) paintWhole();
    } finally {
      renderer.toneMapping = prevToneMapping;
      renderer.autoClear = prevAutoClear;
      renderer.shadowMap.autoUpdate = prevShadowAuto;
      renderer.setRenderTarget(prevTarget, prevFace, prevMip);
    }
  }

  /** Initializes and returns the persistent PMREM cube texture so callers bind `scene.environment` once at boot. */
  function init() {
    if (!pmremRT) bakeNow();
    return pmremRT.texture;
  }

  /**
   * Conditionally re-bakes the sky PMREM in-place when sky state drifts (~every few game-minutes in free roam,
   * or smoothly throttled at ~10 Hz during rapid `hour` glides so scenes never pop mid-shot).
   * `bounceColor` is the radiance of the sunlit ground, `shadeColor` that of the ground in the shadow of what stands on it (the same unless given).
   */
  function update({
    elapsedSeconds,
    zenith = uSky.uZenith.value,
    horizon = uSky.uHorizon.value,
    sunDir,
    cloud,
    wet,
    dust,
    bounceColor,
    shadeColor = bounceColor,
    returnedLight = null,
    indoorColor = null,
    indoorBlend = 0,
    force = false,
  }) {
    probe.uniforms.uZenith.value = zenith;
    probe.uniforms.uHorizon.value = horizon;
    groundBounce.value.copy(bounceColor);
    groundShade.value.copy(shadeColor);
    if (returnedLight) returned.value.copy(returnedLight);
    if (indoorColor && indoorBlend > 0) {
      indoorTint.value.set(indoorColor.r, indoorColor.g, indoorColor.b, indoorBlend);
    } else {
      indoorTint.value.set(0, 0, 0, 0);
    }

    if (!pmremRT) {
      bakeNow();
    } else {
      const dSun = Math.hypot(sunDir.x - lastState.sunX, sunDir.y - lastState.sunY, sunDir.z - lastState.sunZ),
        dAtm =
          Math.abs(cloud - lastState.cloud) +
          Math.abs(wet - lastState.wet) +
          Math.abs(dust - lastState.dust) +
          Math.abs(indoorBlend - lastState.indoorW) +
          Math.abs(bounceColor.r - lastState.bounceR),
        fastChange = dSun > 0.025 || dAtm > 0.06,
        minInterval = fastChange ? 0.08 : 0.45,
        needed = force || Number.isNaN(lastState.sunX) || dSun > 0.005 || dAtm > 0.015;
      if (!needed || elapsedSeconds - lastBakeElapsed < minInterval) return pmremRT.texture;
      bakeNow();
    }

    lastBakeElapsed = elapsedSeconds;
    lastState.sunX = sunDir.x;
    lastState.sunY = sunDir.y;
    lastState.sunZ = sunDir.z;
    lastState.cloud = cloud;
    lastState.wet = wet;
    lastState.dust = dust;
    lastState.indoorW = indoorBlend;
    lastState.bounceR = bounceColor.r;
    return pmremRT.texture;
  }

  function dispose() {
    pmremRT?.dispose();
    cubeRT.dispose();
    pmrem.dispose();
    probeMesh.geometry.dispose();
    probeMat.dispose();
    pmremRT = null;
    whole?.target.dispose();
    whole?.sheet.geometry.dispose();
    whole?.sheet.material.dispose();
    whole = null;
  }

  return {
    init,
    update,
    picture,
    dispose,
    get texture() {
      return pmremRT?.texture ?? null;
    },
  };
}
