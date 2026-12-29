/**
 * Render the sky and its depth mask from a cloud field and a cloud dome, sharing the coherent
 * atmosphere function with height haze, painting parallax far-ridge silhouettes with pooled foot
 * mist on open horizons, and drawing a lens-like Gaussian sun core with two atmospheric halos.
 *
 * ```js
 * const field = createCloudField(),
 *   sky = createSky({ field, dome: createCloudDome({ renderer, field }) });
 * ```
 *
 * @level world
 * @need a sky with clouds, a sun and far ridges
 * @module
 */

import * as THREE from 'three';
import { ATMOSPHERE_GLSL } from './atmosphere.js';
import { glslVec3 } from '../gpu/glsl-literal.js';

/**
 * Combine a cloud field and dome into a sky mesh and a mask for effects passes.
 * Both meshes share geometry. Call the returned `dispose()` when finished with the pair.
 *
 * @param options - Outputs from `createCloudField` and `createCloudDome`, plus optional moon angular radius in radians and moon RGB
 *   tint.
 * @param {object} options
 * @param {number} [options.moonRadius=0.02] Half the moon's breadth in the sky, radians; the real one's is 0.0045.
 * @param {number[] | string} [options.moonColor] Its linear colour, or a shader's `vec3`.
 * @returns {object} `mesh`, the sky; `mask`, the same drawn black and white for the light shafts; and `dispose`.
 */
export function createSky({ field, dome, moonRadius = 0.02, moonColor = [0.92, 0.93, 0.96] }) {
  const moonCos = Math.cos(moonRadius);
  const moonFeather = 0.125 * moonRadius * moonRadius;
  const moonDiscOuter = (moonCos - moonFeather).toFixed(5);
  const moonDiscInner = (moonCos + moonFeather).toFixed(5);
  const moonColorExpr = typeof moonColor === 'string' ? moonColor : glslVec3(moonColor);
  // The highest a far ridge can rise, as a share of its scale: ridgeNoise's four octaves sum to at most RIDGE_CEILING, so
  // above a layer's top every pixel's ridge mask is exactly zero and the ridge noise need not be read there.
  const RIDGE_CEILING = [0, 1, 2, 3].reduce((sum, octave) => sum + 0.54 * 0.46 ** octave, 0);
  const ridgeTop = (floor, height) => ((RIDGE_CEILING - floor) * height + 1e-4).toFixed(5);
  const {
    fieldGLSL: CLOUD_FIELD_PARS,
    dip: DIP,
    projection: FLARE,
    fadeStart: LOWEST,
    fadeEnd: WHOLE,
    uniforms: cloudU,
    sheetSpan: CLOUD_SHEET,
  } = field;
  const { sampleGLSL: DOME_PARS, uniforms: domeU } = dome;
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthFunc: THREE.LessEqualDepth,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSunDir: { value: new THREE.Vector3() },
      uMoonDir: { value: new THREE.Vector3() },
      uMoonLit: { value: 1 },
      uZenith: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uSunCol: { value: new THREE.Color() },
      uNight: { value: 0 },
      uDusk: { value: 0 },
      uDay: { value: 1 },
      uLow: { value: 0 },
      uTime: { value: 0 },
      uCloud: { value: 0.5 },
      uWet: { value: 0 },
      uDust: { value: 0 },
      uThin: { value: 0 },
      uGlow: { value: new THREE.Color(0, 0, 0) },
      uGlowDir: { value: new THREE.Vector3(0, -1, 0) },
      uCloudField: cloudU.uCloudField,
      // the high cloud (sky-kinds.js): how much of the light it takes where it is thickest, and how far it is flecks and not streaks
      uVeil: { value: new THREE.Vector2(0.26, 0) },
      uCloudAt: { value: new THREE.Vector2() },
      uCloudDir: { value: new THREE.Vector3(0, 1, 0) },
      uCloudLight: { value: new THREE.Color() },
      uCloudTurned: { value: 0 }, // how much of that light the clouds away from a low sun lose (`clouds.turned` of day-cycle-defaults.js)
      // Parallax far-ridge silhouette parameters: (strength [0..1], seed, elevationScale, footMistStrength).
      uRidges: { value: new THREE.Vector4(0, 0, 1, 0.55) },
      uViewerXZ: { value: new THREE.Vector2(0, 0) },
      uRidgeTint: { value: new THREE.Color(0.08, 0.085, 0.1) },
      uDip: { value: 0 }, // how far under the eye's level the land is lost in the haze, for each metre ahead: the seen horizon (far-ridges.js)
      ...domeU,
    },
    vertexShader: `/* glsl */ varying vec3 vDir, vCloudSky;
      uniform vec3 uHorizon, uZenith;
      uniform float uLow, uDusk, uWet;
      void main(){
        vCloudSky = mix(vec3(dot(uHorizon, vec3(0.3, 0.5, 0.2))), mix(uHorizon, uZenith, 0.35 + 0.35 * uLow), 0.55 + 0.2 * uLow)
          * (1.0 + 0.3 * uDusk + 0.9 * uWet);
        vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `/* glsl */
      uniform float uMoonLit;
      uniform vec3 uSunDir, uMoonDir, uZenith, uHorizon, uSunCol, uGlow, uGlowDir, uCloudDir, uCloudLight, uRidgeTint;
      uniform float uNight, uDusk, uDay, uLow, uTime, uCloud, uWet, uDust, uThin, uDip, uCloudTurned;
      uniform vec2 uCloudAt, uViewerXZ, uVeil;
      uniform vec4 uRidges;
      ${ATMOSPHERE_GLSL}
      ${CLOUD_FIELD_PARS}
      ${DOME_PARS}
      varying vec3 vDir, vCloudSky;
      const float SHEET = ${(FLARE / CLOUD_SHEET).toFixed(6)};
      const float MANY = 1.0;
      const float ONCE = 0.72;
      float hash12(vec2 samplePosition){ vec3 mixed = fract(vec3(samplePosition.xyx) * .1031); mixed += dot(mixed, mixed.yzx + 33.33); return fract((mixed.x + mixed.y) * mixed.z); }
      float hash13(vec3 samplePosition){ samplePosition = fract(samplePosition * .1031); samplePosition += dot(samplePosition, samplePosition.zyx + 31.32); return fract((samplePosition.x + samplePosition.y) * samplePosition.z); }
      float vn(vec2 samplePosition){ vec2 cell = floor(samplePosition), blend = fract(samplePosition); blend = blend*blend*(3.-2.*blend);
        return mix(mix(hash12(cell), hash12(cell+vec2(1,0)), blend.x), mix(hash12(cell+vec2(0,1)), hash12(cell+vec2(1,1)), blend.x), blend.y); }
      float ridgeNoise(float x, float seed) {
        float n = 0.0, amp = 0.54, freq = 1.0;
        for (int i = 0; i < 4; i++) {
          float v = vn(vec2(x * freq + seed * 13.7, seed * 4.3 + float(i) * 7.1));
          n += (1.0 - abs(v * 2.0 - 1.0)) * amp;
          freq *= 2.13;
          amp *= 0.46;
        }
        return n;
      }
      vec2 sheetAt(vec3 viewDirection){ return viewDirection.xz / (max(viewDirection.y, 0.0) + ${DIP}) * SHEET + uCloudAt; }
      float aloft(float y){ return smoothstep(${LOWEST}, ${WHOLE}, y); }
      float sentOn(float cosAngle, float anisotropy){ float phaseTerm = 1.0 + anisotropy * anisotropy - 2.0 * anisotropy * cosAngle; return (1.0 - anisotropy * anisotropy) / (phaseTerm * sqrt(phaseTerm)); }
      vec4 clouds(vec3 d, vec3 behind){
        if (d.y <= ${LOWEST}) return vec4(0.0);
        vec4 dome = cloudDome(d);
        float toLight = dot(d, uCloudDir);
        float once = 0.35 * sentOn(toLight, 0.75) + 0.45 * sentOn(toLight, 0.4) + 0.2 * sentOn(toLight, -0.3);
        vec3 light = mix(uCloudLight, vec3(0.62, 0.66, 0.74) * dot(uCloudLight, vec3(0.3, 0.5, 0.2)), uCloudTurned * smoothstep(0.75, -0.5, toLight));
        vec3 lit = light * (dome.r * MANY * (1.0 + 0.15 * toLight) + dome.g * ONCE * once) + vCloudSky * dome.b;
        vec3 sheet = (light * (0.55 + 0.12 * sentOn(toLight, 0.6)) + vCloudSky * 0.6) * (0.55 * dome.a + 1.1 * dome.b);
        lit = mix(lit, sheet, uThin);
        float far = exp(-d.y * 7.0);
        lit = mix(lit, behind * dome.a, far * 0.8);
        return vec4(lit, dome.a) * aloft(d.y);
      }
      // The high cloud, far over the rest: streaks drawn out along the wind aloft, a fine one within a broad one, or a field of small
      // flecks, gathered in banks with clear sky between. How much of it stands in the direction d, 0 to uVeil.x.
      float highCloud(vec3 d){
        vec2 at = sheetAt(d) * 0.45 + 0.37, wide = at * ${field.textureSize.toFixed(1)};
        float low = smoothstep(0.05, 0.2, d.y), lod = clamp(log2(max(length(dFdx(wide)), length(dFdy(wide)))), 0.0, 7.0);
        if (uVeil.x * low < 0.004) return 0.0;
        vec4 far = textureLod(uCloudField, at * 0.31 + 0.13, lod);
        float bank = smoothstep(0.3, 0.6, far.r);
        if (bank < 0.01) return 0.0; // the clear sky between the banks
        float flecked = smoothstep(0.35, 0.65, uVeil.y), streaks = 0.0, flecks = 0.0; // one or the other, and both only while a sky turns
        if (flecked < 1.0) {
          vec4 broad = textureLod(uCloudField, at, lod);
          vec2 bent = (broad.rg - 0.5) * 0.05;
          float fibre = textureLod(uCloudField, at * vec2(0.6, 2.7) + bent, lod + 1.4).b, hair = textureLod(uCloudField, at * vec2(1.7, 9.5) + bent * 3.0, lod + 3.2).b;
          streaks = smoothstep(0.42, 1.0, broad.b * 0.56 + fibre * 0.32 + hair * 0.24) * bank;
        }
        if (flecked > 0.0) { // bent and thinned by the bank they lie in, which is read already
          float lump = textureLod(uCloudField, at * 3.4 + (far.rg - 0.5) * 0.02, lod + 1.8).g;
          flecks = smoothstep(0.36, 0.86, lump * 0.8 + far.b * 0.28) * bank;
        }
        return uVeil.x * low * mix(streaks, flecks, flecked);
      }
      #ifdef SKY_MASK
      uniform sampler2D tDepth; uniform vec2 uPx;
      #endif
      vec3 skyRadiance(vec3 d){
        // Height over the horizon that is seen: the far plane ends the land there, in a line level with the picture's own.
        float over = d.y - uDip * dot(vec3(viewMatrix[0].z, viewMatrix[1].z, viewMatrix[2].z), d), up = clamp(over, 0.0, 1.0);
        float sd = max(dot(d, uSunDir), 0.0), md = max(dot(d, uMoonDir), 0.0);
        vec4 atmosState = vec4(uDay, uLow, uDusk, uDust);

        // Light from a source below the horizon (burning city or volcanic glow).
        float gw = 0.0;
        if (max(uGlow.r, max(uGlow.g, uGlow.b)) > 0.001) {
          vec3 gd = normalize(vec3(uGlowDir.x, 0.0, uGlowDir.z) + 1e-5);
          gw = pow(max(dot(normalize(vec3(d.x, 0.0, d.z) + 1e-5), gd), 0.0), 2.5) * pow(1.0 - up, 3.0);
        }
        float scaleH = uRidges.z * uRidges.x * (1.0 - 0.65 * uDust), aa = max(fwidth(d.y), 0.0009), ridgeReach = abs(scaleH);
        bool hasRidges = uRidges.x > 0.005 && over < min(0.14, ${ridgeTop(0.28, 0.078)} * ridgeReach + aa);
        vec3 horCol = vec3(0.0);
        if (over < 0.0) horCol = atmosphereHorizon(d, uSunDir, uZenith, uHorizon, uSunCol, atmosState) + uGlow * gw;
        // Below this band the final horizon blend already covers the sun, moon and ridges completely.
        if (over <= -0.02) return horCol;
        vec3 col = atmosphereSkyOver(d, up, uSunDir, uZenith, uHorizon, uSunCol, atmosState) + uGlow * gw;
        vec3 air = col;

        // Lens-like Gaussian sun core (~0.0082 rad) plus inner aureole and wide lens halo (drawn behind far ridges & clouds).
        float sunDot = dot(d, uSunDir);
        float sunFade = smoothstep(-0.045, 0.012, d.y) * (1.0 - 0.52 * uLow) * (1.0 - 0.78 * uDust) * (1.0 - 0.82 * uWet);
        if (sunFade > 0.0 && sunDot > 0.75) {
          float theta2 = max(2.0 * (1.0 - sunDot), 0.0);
          float core = exp(-theta2 / (2.0 * 0.0082 * 0.0082)) * 10.5;
          float haloInner = exp(-theta2 / (2.0 * 0.026 * 0.026)) * 1.45;
          float haloOuter = exp(-theta2 / (2.0 * 0.095 * 0.095)) * 0.24;
          col += uSunCol * (core + haloInner + haloOuter) * sunFade;
        }

        // Stars and moon (also occluded cleanly by parallax far ridges and clouds).
        if (uNight > 0.0 && d.y > 0.0) {
          vec3 sp = d * 190.0; vec3 ip = floor(sp);
          float sr = hash13(ip);
          float star = step(0.9965, sr) * smoothstep(0.42, 0.0, length(fract(sp) - 0.5));
          star *= 0.6 + 0.4 * sin(uTime * (1.5 + sr * 40.0) + sr * 90.0);
          col += vec3(0.8, 0.9, 1.0) * star * uNight * 2.2 * smoothstep(0.0, 0.2, d.y) * (1.0 - uDust);
        }
        float mdisc = smoothstep(${moonDiscOuter}, ${moonDiscInner}, md), mlit = 0.0;
        if (mdisc > 0.0) {
          vec3 mo = (d - uMoonDir * md) / ${moonRadius};
          vec3 mn = mo - uMoonDir * sqrt(max(1.0 - dot(mo, mo), 0.0));
          float mtex = 0.75 + 0.25 * vn(d.xy * 60.0 + d.z * 31.0);
          mlit = mdisc * mix(0.03, 1.0, smoothstep(-0.03, 0.09, dot(mn, uSunDir))) * mtex;
        }
        float moonHalo = md > 0.25 && uMoonLit > 0.0 ? (pow(md, 220.0) * 0.20 + pow(md, 24.0) * 0.035) * uMoonLit : 0.0;
        if (mlit > 0.0 || moonHalo > 0.0) {
          col += ${moonColorExpr} * (mlit * 2.4 + moonHalo) * (0.25 + 0.75 * uNight) * (1.0 - 0.8 * uDust);
        }

        vec4 cl = d.y > 0.0 ? clouds(d, air) : vec4(0.0);
        if (d.y > 0.0) {
          float high = uCloud < 0.95 && cl.a < 0.98 ? highCloud(d) : 0.0;
          if (high > 0.0) {
            // thin cloud is lit through: brightest round the light, and going over into the haze low down
            vec3 lit = uCloudLight * (0.8 + 1.2 * pow(sd, 6.0)) + mix(uHorizon, uZenith, 0.3) * 0.6;
            col = mix(col, mix(lit, air, exp(-d.y * 9.0) * 0.75), high * (1.0 - 0.6 * uNight) * smoothstep(0.95, 0.6, uCloud));
          }
          col = col * (1.0 - cl.a) + cl.rgb + uGlow * gw * 1.6 * cl.a;
        }

        // Parallax far-ridge silhouettes painted over the low sky, faded into the sky at their own height (haze share
        // 0.86 -> 0.58 -> 0.31). The mist pooled at a ridge's foot is whole at the horizon, where the land and sea are lost in it.
        if (hasRidges) {
          vec2 flatD = normalize(d.xz + 1e-5);
          float az = atan(flatD.y, flatD.x);
          // Tangential parallax shift as the viewer crosses the land (stronger on nearer ridges).
          float tang = dot(vec2(-flatD.y, flatD.x), uViewerXZ);
          vec3 ridgeBase = uRidgeTint * (0.18 + 0.82 * uDay + 0.12 * uMoonLit * uNight);
          float sunRim = pow(sd, 5.0) * (0.28 * uLow + 0.22 * uDusk), mistHigh = uRidges.z * (0.4 + 1.2 * uRidges.w);

          // Layer 0 (farthest, haze share 0.86), Layer 1 (middle, haze share 0.58), Layer 2 (nearest, haze share 0.31).
          // A nearer layer is read only below its own top (ridgeTop): above it its mask is exactly zero.
          float h0 = (ridgeNoise(az * 2.6 + tang * 0.14, uRidges.y + 1.1) - 0.28) * 0.078 * scaleH;
          float m0 = 1.0 - smoothstep(h0 - aa, h0 + aa, over);
          if (m0 > 0.001) {
            float foot0 = exp(-up / max(0.014 * mistHigh, 0.004));
            vec3 c0 = mix(ridgeBase + uSunCol * sunRim * 0.35, air, mix(0.86, 1.0, foot0));
            col = mix(col, c0, m0);
          }
          if (over < ${ridgeTop(0.34, 0.056)} * ridgeReach + aa) {
            float h1 = (ridgeNoise(az * 3.8 + tang * 0.34, uRidges.y + 5.7) - 0.34) * 0.056 * scaleH;
            float m1 = 1.0 - smoothstep(h1 - aa, h1 + aa, over);
            if (m1 > 0.001) {
              float foot1 = exp(-up / max(0.011 * mistHigh, 0.003));
              vec3 c1 = mix(ridgeBase + uSunCol * sunRim * 0.22, air, mix(0.58, 1.0, foot1));
              col = mix(col, c1, m1);
            }
          }
          if (over < ${ridgeTop(0.4, 0.038)} * ridgeReach + aa) {
            float h2 = (ridgeNoise(az * 5.3 + tang * 0.64, uRidges.y + 11.3) - 0.40) * 0.038 * scaleH;
            float m2 = 1.0 - smoothstep(h2 - aa, h2 + aa, over);
            if (m2 > 0.001) {
              float foot2 = exp(-up / max(0.008 * mistHigh, 0.0025));
              vec3 c2 = mix(ridgeBase + uSunCol * sunRim * 0.12, air, mix(0.31, 1.0, foot2));
              col = mix(col, c2, m2);
            }
          }
        }

        // Below the horizon that is seen, keep exact horizon colour so deep valleys/sea edges never show black void.
        if (over < 0.0) {
          col = mix(col, horCol, smoothstep(0.0, 0.02, -over));
        }

        return col;
      }
      void main(){
        vec3 d = normalize(vDir);
        #ifdef SKY_MASK
        gl_FragColor = vec4(texture2D(tDepth, gl_FragCoord.xy * uPx).x < 1.0 ? 1.0 : d.y > 0.0 ? smoothstep(0.3, 1.0, cloudDome(d).a) * aloft(d.y) * 0.75 : 0.0);
        #else
        gl_FragColor = vec4(skyRadiance(d), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #endif
      }`,
  });
  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), skyMat);
  skyMesh.frustumCulled = false;
  // Draw last in the opaque pass at far-plane depth (p.xyww with LessEqualDepth) so hardware early-Z skips pixels covered by terrain and buildings.
  skyMesh.renderOrder = 1000;

  const skyMask = new THREE.Mesh(
    skyMesh.geometry,
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthTest: false,
      depthWrite: false,
      fog: false,
      uniforms: { ...skyMat.uniforms, tDepth: { value: null }, uPx: { value: new THREE.Vector2() } },
      defines: { SKY_MASK: 1 },
      vertexShader: skyMat.vertexShader,
      fragmentShader: skyMat.fragmentShader,
    }),
  );
  skyMask.frustumCulled = false;
  return {
    mesh: skyMesh,
    mask: skyMask,
    material: skyMat,
    dispose() {
      skyMesh.geometry.dispose();
      skyMat.dispose();
      skyMask.material.dispose();
    },
  };
}
