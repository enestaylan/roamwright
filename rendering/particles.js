import * as THREE from 'three';
import { createNoise } from '../math/noise.js';
import { particleNoise } from '../math/particle-noise.js';
import { ATMOSPHERE_GLSL } from './atmosphere.js';
import { glslFloat, glslVec3 } from './glsl-literal.js';

const DEFAULT_PARTICLE_NOISE_SIZE = 128;

/**
 * Generates the seamless 4-channel procedural noise `DataTexture` consumed by `createParticleSystem` and its ember
 * shaders: `R` carries billowing ridge height, `G`/`B` carry its horizontal/vertical slope for relief shading, and `A`
 * carries soft cloud turbulence that frays smoke edges and drives flame flicker.
 *
 * @param {object} [options] - Noise sheet options.
 * @param {{ tfbm: Function, tnoise: Function }} [options.noise] - Seeded noise (`createNoise()` by default).
 * @param {number} [options.size=128] - Square texture width and height in pixels (positive integer).
 * @param {number} [options.ridgeSeed=311] - Seed for the billowing ridge channel.
 * @param {number} [options.cloudSeed=733] - Seed for the alpha turbulence channel.
 * @returns {THREE.DataTexture} Seamless repeating RGBA `DataTexture` with mipmaps enabled.
 */
export function createParticleNoiseTexture({
  noise = createNoise(),
  size = DEFAULT_PARTICLE_NOISE_SIZE,
  ridgeSeed = 311,
  cloudSeed = 733,
} = {}) {
  if (!Number.isInteger(size) || size < 1) throw new RangeError('size must be a positive integer');
  const sheetAt = particleNoise({ size, ridgeSeed, cloudSeed, noise });
  const sheet = new Uint8Array(size * size * 4);
  const texel = [0, 0, 0, 0];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      sheetAt((x + 0.5) / size, (size - 1 - y + 0.5) / size, texel);
      const offset = (y * size + x) * 4;
      sheet[offset] = texel[0];
      sheet[offset + 1] = texel[1];
      sheet[offset + 2] = texel[2];
      sheet[offset + 3] = texel[3];
    }
  }
  const texture = new THREE.DataTexture(sheet, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Default visual and motion parameters for `createParticleSystem`:
 * `wind` (`[wx, wz]` horizontal drift in m/s), `hazeNear` (`{ offset, start, end }` distance fade in metres),
 * `emberColors` (`{ glow, core }` linear RGB), `fireColors` (`{ tip, core, underglow }` linear RGB), and `vapourFloor`, the
 * least light vapour is drawn in as a share of its albedo: the fires and lamps that light a night scene light no particle, so
 * without it pale steam reads darker than the firelit ground behind it.
 */
export const DEFAULT_PARTICLE_LOOK = Object.freeze({
  wind: [0, 0],
  hazeNear: { offset: 0, start: 0, end: 30 },
  emberColors: { glow: [2.2, 0.6, 0.12], core: [1.0, 0.6, 0.2] },
  fireColors: { tip: [1.0, 0.5, 0.22], core: [1.0, 0.8, 0.4], underglow: [1.0, 0.35, 0.08] },
  vapourFloor: 0.1,
});

/**
 * Creates a GPU-animated instanced particle and ember material system (alpha smoke/dust/shadow pool and additive
 * glow/flame/ember pool). When `noiseTexture` is omitted, a seamless noise `DataTexture` is generated on first pool
 * creation via {@link createParticleNoiseTexture}.
 *
 * @param {object} options - Scene, clock, depth, noise and visual look bindings.
 * @param {THREE.Object3D} options.scene - Scene or group receiving the particle pool meshes.
 * @param {{ value: number }} options.pointScale - Uniform holding viewport height-derived sprite scale.
 * @param {{ uDepth: { value: THREE.Texture | null }, uDepthPx: { value: THREE.Vector2 }, uSoft: { value: number } }} options.sceneDepth - Soft-particle depth uniforms.
 * @param {() => number} options.elapsed - Current simulation time in seconds.
 * @param {THREE.Texture | (() => THREE.Texture)} [options.noiseTexture] - 4-channel particle noise texture or lazy factory; defaults to `createParticleNoiseTexture({ noise, size: noiseSize })`.
 * @param {{ tfbm: Function, tnoise: Function }} [options.noise] - Seeded noise used when creating the default noise texture.
 * @param {number} [options.noiseSize=128] - Resolution in pixels of the default noise texture when `noiseTexture` is omitted.
 * @param {(particle: object, out: THREE.Vector2) => boolean} [options.verticalBounds] - Optional enclosure sampler writing `[floorY, ceilingY]` in metres.
 * @param {() => number} [options.random=Math.random] - PRNG for per-particle seed attributes.
 * @param {number} [options.layer=0] - Render layer assigned to particle pool meshes.
 * @param {number} [options.alphaOrder=0] - `renderOrder` for alpha-blended pools.
 * @param {number} [options.additiveOrder=1] - `renderOrder` for additive-blended pools.
 * @param {[number, number]} [options.wind] - Horizontal wind drift `[wx, wz]` in m/s.
 * @param {{ offset?: number, start?: number, end?: number }} [options.hazeNear] - Near-distance haze fade in metres.
 * @param {{ glow?: number[], core?: number[] }} [options.emberColors] - Linear RGB colours for ember shaders.
 * @param {{ tip?: number[], core?: number[], underglow?: number[] }} [options.fireColors] - Linear RGB colours for flame shaders.
 * @param {number} [options.vapourFloor=0.1] - Least light vapour is drawn in, as a share of its albedo.
 * @returns {{ emberMaterial: Function, fxU: object, makeParticles: Function, pFlush: Function, pSpawn: Function, spawn: object }}
 */
export function createParticleSystem({
  scene,
  pointScale,
  sceneDepth,
  elapsed,
  noiseTexture,
  noise,
  noiseSize = DEFAULT_PARTICLE_NOISE_SIZE,
  // Optional sampler at emission. Write absolute floor and ceiling heights (metres) to out.x/y
  // and return true for an enclosed particle. Returning false leaves its flight unrestricted.
  verticalBounds,
  random = Math.random,
  layer = 0,
  alphaOrder = 0,
  additiveOrder = 1,
  wind = DEFAULT_PARTICLE_LOOK.wind,
  hazeNear = DEFAULT_PARTICLE_LOOK.hazeNear,
  emberColors = DEFAULT_PARTICLE_LOOK.emberColors,
  fireColors = DEFAULT_PARTICLE_LOOK.fireColors,
  vapourFloor = DEFAULT_PARTICLE_LOOK.vapourFloor,
}) {
  const resolveNoiseTexture =
    typeof noiseTexture === 'function'
      ? noiseTexture
      : noiseTexture
        ? () => noiseTexture
        : () => createParticleNoiseTexture({ noise, size: noiseSize });
  const haze = { ...DEFAULT_PARTICLE_LOOK.hazeNear, ...hazeNear };
  const embers = { ...DEFAULT_PARTICLE_LOOK.emberColors, ...emberColors };
  const fire = { ...DEFAULT_PARTICLE_LOOK.fireColors, ...fireColors };
  const interval = new THREE.Vector2();
  const fxU = {
    uTime: { value: 0 },
    uScale: pointScale,
    uFog: { value: new THREE.Color() },
    uFogD: { value: 0.001 },
    uLight: { value: 1 },
    uNoise: { value: null },
    uSunW: { value: new THREE.Vector3(0, 1, 0) },
    uSunC: { value: new THREE.Color() },
    uSkyC: { value: new THREE.Color() },
    uGndC: { value: new THREE.Color() },
    uWind: { value: new THREE.Vector2(wind[0], wind[1]) },
  };
  // How far a particle stands in front of what the scene drew under it, as a share of its soft length (vSoft: its own distance, that
  // length): it fades where it meets the ground or a wall instead of cutting a line through it. The distance is the occlusion pass's,
  // at half size: of the four half-size pixels round this one the farthest is taken, so a puff behind a near roof is not thinned
  // along the roof's edge (the depth test still hides it there).
  const MEET = /* glsl */ `uniform sampler2D uDepth; uniform vec2 uDepthPx; uniform float uSoft; varying vec2 vSoft;
  float meet(){
    if (uSoft < 0.5) return 1.0;
    if (uSoft > 1.5) {
      ivec2 p = clamp(ivec2(gl_FragCoord.xy), ivec2(0), ivec2(1.0 / uDepthPx) - 1);
      float d = texelFetch(uDepth, p, 0).g;
      return vSoft.y <= 0.0 ? step(vSoft.x, d + 0.15) : clamp((d - vSoft.x) / vSoft.y, 0.0, 1.0);
    }
    if (vSoft.y <= 0.0) return 1.0;
    ivec2 b = ivec2(floor(gl_FragCoord.xy * 0.5 - 0.5)), hi = ivec2(1.0 / uDepthPx) - 1;
    float d = max(max(texelFetch(uDepth, clamp(b, ivec2(0), hi), 0).g, texelFetch(uDepth, clamp(b + ivec2(1, 0), ivec2(0), hi), 0).g),
                  max(texelFetch(uDepth, clamp(b + ivec2(0, 1), ivec2(0), hi), 0).g, texelFetch(uDepth, clamp(b + 1, ivec2(0), hi), 0).g));
    return clamp((d - vSoft.x) / vSoft.y, 0.0, 1.0);
  }`;
  // Embers and coals: bright and dark crawling slowly over a surface. The mesh's colour attribute carries (phase, intensity, -).
  // over: laid as a glow over a surface of its own (a heap of rubble) rather than as the surface itself.
  function emberMaterial(scale, over = false) {
    return new THREE.ShaderMaterial({
      // over the ash the glow is added to the picture, so in haze it fades rather than taking the haze's colour
      ...(over && { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, defines: { EMBER_OVER: 1, FOG_FADES: '' } }),
      fog: true,
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        uTime: fxU.uTime,
        uNoise: fxU.uNoise,
        uLight: fxU.uLight,
        uS: { value: scale },
      },
      vertexShader: `/* glsl */ uniform float uTime, uS; attribute vec3 color; varying vec2 vW; varying vec3 vE;
      #include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = (w.xz + w.y * 0.71) * uS; vE = vec3(color.x, color.y * (0.78 + 0.22 * sin(uTime * (2.0 + color.x * 3.0) + color.x * 40.0)), fract(uTime * 0.02));
        vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
      fragmentShader: `/* glsl */ uniform sampler2D uNoise; uniform float uLight; varying vec2 vW; varying vec3 vE;
      #include <fog_pars_fragment>
      void main(){ float n = texture2D(uNoise, vW + vE.x * 3.0).r, m = texture2D(uNoise, vW * 2.7 + vec2(vE.z, vE.x)).a;
        #ifdef EMBER_OVER
          float f = smoothstep(0.7, 0.98, n * 0.65 + m * 0.6);                                       // only the hottest specks show over the ash
          gl_FragColor = vec4((${glslVec3(embers.glow)} * 1.5 * f * f + ${glslVec3(embers.core)} * pow(f, 6.0)) * vE.y * (1.22 - uLight), 1.0);   // by day the glow is lost in the light
        #else
          float f = smoothstep(0.2, 0.85, n * 0.65 + m * 0.6);
          gl_FragColor = vec4(${glslVec3(embers.glow)} * vE.y * (0.06 + 1.5 * f * f) + ${glslVec3(embers.core)} * vE.y * pow(f, 6.0), 1.0);
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    });
  }
  // Each particle is one camera-facing quad (instanced), moved entirely in the vertex shader from its spawn data.
  // The alpha pool draws smoke, dust and shadow as lit, billowing puffs; the additive pool draws glows (kind 0),
  // flame tongues that stand upright and lick upward (kind 1) and embers (kind 2).
  function makeParticles(capacity, additive) {
    if (!Number.isInteger(capacity) || capacity < 1) throw new RangeError('Particle capacity must be a positive integer');
    if (!fxU.uNoise.value) fxU.uNoise.value = resolveNoiseTexture();
    const particleGeometry = new THREE.InstancedBufferGeometry(),
      quadGeometry = new THREE.PlaneGeometry(1, 1);
    particleGeometry.setIndex(quadGeometry.index);
    particleGeometry.setAttribute('position', quadGeometry.attributes.position);
    const mk = itemSize => {
      const attribute = new THREE.InstancedBufferAttribute(new Float32Array(capacity * itemSize), itemSize);
      attribute.setUsage(THREE.DynamicDrawUsage);
      return attribute;
    };
    const pos = mk(3),
      vel = mk(3),
      dat = mk(4),
      col = mk(4),
      sed = mk(4);
    for (let i = 0; i < capacity; i++) {
      dat.array[i * 4] = -1e5;
      dat.array[i * 4 + 1] = 1;
    }
    particleGeometry.setAttribute('aPos', pos);
    particleGeometry.setAttribute('aVel', vel);
    particleGeometry.setAttribute('aData', dat);
    particleGeometry.setAttribute('aCol', col);
    particleGeometry.setAttribute('aSeed', sed);
    const attrs = [pos, vel, dat, col, sed];
    const bounds = verticalBounds ? mk(2) : null;
    if (bounds) {
      particleGeometry.setAttribute('aBounds', bounds);
      attrs.push(bounds);
    }
    particleGeometry.instanceCount = 0;
    particleGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      fog: false,
      side: THREE.DoubleSide,
      defines: { ...(additive && { FX_ADD: 1 }), ...(bounds && { FX_BOUNDS: 1 }) },
      uniforms: {
        uTime: fxU.uTime,
        uFog: fxU.uFog,
        uFogD: fxU.uFogD,
        uNoise: fxU.uNoise,
        uSunW: fxU.uSunW,
        uSunC: fxU.uSunC,
        uSkyC: fxU.uSkyC,
        uGndC: fxU.uGndC,
        uWind: fxU.uWind,
        uGrow: { value: additive ? 1.0 : 4.0 },
        ...sceneDepth,
      },
      vertexShader: `/* glsl */ uniform float uTime, uGrow, uFogD; uniform vec2 uWind; uniform vec3 uSunW;
      #ifdef FX_BOUNDS
      attribute vec2 aBounds;
      #endif
      attribute vec3 aPos, aVel; attribute vec4 aData, aCol, aSeed;
      varying vec4 vCol, vP, vRot; varying float vFogF; varying vec2 vUv, vSoft; varying vec3 vLd, vUd, vViewRay;
      void main(){
        float age = uTime - aData.x, k = age / aData.y;
        vUv = position.xy * 2.0; vLd = vUd = vec3(0.0, 1.0, 0.0); vViewRay = vec3(0.0, 0.0, -1.0); vSoft = vec2(0.0);
        if (k < 0.0 || k >= 1.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); vCol = vP = vRot = vec4(0.0); vFogF = 0.0; return; }
        float drag = aCol.w, tt = drag > 0.01 ? (1.0 - exp(-drag * age)) / drag : age, seed = aSeed.x;
        float still = aSeed.z < -0.5 ? 0.0 : 1.0;                                                     // 0: a drop (blood), which neither swells nor drifts
        vec3 p = aPos + aVel * tt; p.y += aData.w * age * age * 0.5;
        p.xz += uWind * (abs(aSeed.w) * age * age / (age + 2.5));                                          // the wind takes hold as the puff climbs: columns lean and trail
        p.xz += sin(vec2(age * 1.9 + aPos.z, age * 1.6 + aPos.x) + seed * 6.283) * min(age, 5.0) * (uGrow > 1.5 ? 0.24 : 0.1) * still;
        float contactFade = 1.0;
        #ifdef FX_BOUNDS
          bool enclosed = aBounds.y > aBounds.x;
          if (enclosed) {
            float stopped = p.y - clamp(p.y, aBounds.x, aBounds.y);
            // A rising puff turns along the ceiling, then disperses. Attenuate the outdoor wind indoors.
            p.xz = mix(aPos.xz + aVel.xz * tt, p.xz, 0.16);
            p.xz += vec2(cos(seed * 6.283), sin(seed * 6.283)) * min(abs(stopped), 0.38);
            p.y -= stopped;
            contactFade = 1.0 - smoothstep(0.0, max(0.3, aData.z), abs(stopped));
          }
        #endif
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float dist = max(-mv.z, 0.1), gk = k * (1.7 - 0.7 * k) * still;
        float sz = min(aData.z * mix(1.0, uGrow, gk), dist * 1.3);
        #ifdef FX_BOUNDS
          if (enclosed) sz = min(sz, aBounds.y - aBounds.x);
          vec3 center = mv.xyz;
        #endif
        vSoft.x = dist;
        vec2 c = position.xy;
        vUd = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz; vLd = (viewMatrix * vec4(uSunW, 0.0)).xyz;
        float fade = (1.0 - smoothstep(0.45, 1.0, k));
        #ifdef FX_ADD
          float kind = aSeed.y;
          if (aSeed.z > 0.5) {
            // A large burst close to the lens spreads its energy over more of the image.
            float coverage = sz / dist;
            fade *= (1.0 - 0.88 * smoothstep(0.035, 0.4, coverage)) * smoothstep(0.3, 1.6, dist);
            sz = min(sz, dist * 0.32);
            c.x *= 0.55 + 0.4 * seed;
          }
          vRot = vec4(1.0, 0.0, age, 0.0);
          if (kind > 0.5 && kind < 1.5) {                                                             // a flame: upright whatever the camera does, narrowing and stretching as it rises
            vec2 up2 = vUd.xy; float ul = length(up2); up2 = ul > 0.05 ? up2 / ul : vec2(0.0, 1.0); vec2 rt2 = vec2(up2.y, -up2.x);
            float w = sz * (1.0 - 0.3 * k), h = sz * 1.5 * (0.45 + 0.55 * smoothstep(0.0, 0.4, k)), sway = sin(age * (7.0 + seed * 5.0) + seed * 40.0) * 0.22 * w;
            mv.xy += rt2 * (c.x * w + (c.y + 0.5) * sway) + up2 * ((c.y + 0.4) * h);
            fade *= smoothstep(0.0, 0.06, k); vSoft.y = 0.15 * w;                                    // a tongue's root meets the logs softly
          } else {
            if (kind > 1.5) sz = max(sz, dist * 0.0022);                                              // an ember never shrinks below a pixel or two
            else vSoft.y = 0.5 * sz;
            mv.xy += c * sz; fade *= smoothstep(0.0, 0.1, k);
          }
          fade *= kind > 0.5 ? smoothstep(0.25, 1.2, dist) : smoothstep(0.7, 4.0, dist);                // a flame stays lit when you sit beside it; the big soft glows fade before they fill the eye
          vP = vec4(seed, kind, k, 0.0);
        #else
          float ang = seed * 6.283 + (seed - 0.5) * age * 0.22; vRot = vec4(cos(ang), sin(ang), age, step(aSeed.y, 0.0) * (aSeed.w < 0.0 ? 2.0 : 1.0));   // w: 1 dust (a negative opacity), lit evenly; 2 vapour (and a negative wind hold), not below its floor
          if (still < 0.5) {                                                                          // a drop: never below a pixel or so, streaked along its flight
            sz = max(sz, dist * 0.0016);
            vec2 v = (viewMatrix * vec4(aVel * exp(-drag * age) + vec3(0.0, aData.w * age, 0.0), 0.0)).xy;
            float vl = length(v); vec2 d = vl > 1e-3 ? v / vl : vec2(0.0, 1.0);
            mv.xy += d * (c.y * (sz + vl * 0.02)) + vec2(-d.y, d.x) * (c.x * sz);
            fade *= smoothstep(0.15, 0.5, dist) * aSeed.y;
          } else {
            mv.xy += c * sz; vSoft.y = 0.5 * sz;                                                      // a puff fades over its radius into what it meets
            fade *= smoothstep(0.0, 0.1, k) * smoothstep(0.7, max(4.0, sz * 0.7), dist) * abs(aSeed.y);
          }
          vP = vec4(seed, 1.0 - still, k, still * aSeed.z * exp(-max(p.y - aPos.y, 0.0) / (aData.z * 1.6 + 0.5)));      // the glow of the fire below dies away as the smoke climbs, sooner over a small fire
        #endif
        #ifdef FX_BOUNDS
          if (enclosed) {
            // Clip the actual billboard corners, including stretched flames and falling drops.
            float cornerY = p.y + dot(mv.xyz - center, vUd);
            mv.xyz += vUd * (clamp(cornerY, aBounds.x, aBounds.y) - cornerY);
          }
        #endif
        vCol = vec4(aCol.rgb, fade * contactFade);
        vViewRay = mv.xyz;
        gl_Position = vCol.a == 0.0 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * mv;
        float fogReach = max(dist - ${glslFloat(haze.offset)}, 0.0) * smoothstep(${glslFloat(haze.start)}, ${glslFloat(haze.end)}, dist);
        float fd = uFogD * fogReach;
        vFogF = fd * fd * 0.65;
      }`,
      fragmentShader:
        (additive
          ? `/* glsl */ uniform sampler2D uNoise; varying vec4 vCol, vP, vRot; varying float vFogF; varying vec2 vUv; varying vec3 vLd, vUd, vViewRay; ${ATMOSPHERE_GLSL} ${MEET}
      void main(){
        float kind = vP.y, seed = vP.x; vec3 c;
        if (kind < 0.5) { float a = max(1.0 - length(vUv), 0.0); a = a * a * (0.5 + 2.2 * a * a); c = vCol.rgb * a; }
        else if (kind < 1.5) {
          float y = vUv.y * 0.5 + 0.5;
          vec4 n = texture2D(uNoise, vec2(vUv.x * 0.13 + seed * 5.3, y * 0.2 - vRot.z * 0.42 + seed * 3.1));
          float x = vUv.x + (n.g - 0.5) * 1.1 * y, wd = (0.3 + 0.48 * smoothstep(0.0, 0.25, y)) * pow(1.0 - y, 1.15) + 0.04;
          float f = clamp(1.0 - abs(x) / wd, 0.0, 1.0) * smoothstep(0.0, 0.1, y);
          f = clamp(f * 1.7 - (0.1 + 0.95 * y) * (1.0 - n.r) * 1.25 - (1.0 - n.a) * 0.35 * y, 0.0, 1.0);
          c = vCol.rgb * f * (0.35 + 1.25 * f) * mix(vec3(1.0), ${glslVec3(fire.tip)}, y * y) + ${glslVec3(fire.core)} * vCol.r * 0.42 * f * f * f * (1.0 - y);
        } else { float a = smoothstep(1.0, 0.0, length(vUv)); c = vCol.rgb * a * a * (0.6 + 0.4 * sin(vRot.z * (9.0 + seed * 14.0) + seed * 40.0)); }
        vec3 fogT = atmosphereTransmittance(vFogF);
        gl_FragColor = vec4(c * fogT * (vCol.a * meet()), 1.0);`
          : `/* glsl */ uniform sampler2D uNoise; uniform vec3 uFog, uSunC, uSkyC, uGndC; varying vec4 vCol, vP, vRot; varying float vFogF; varying vec2 vUv; varying vec3 vLd, vUd, vViewRay; ${ATMOSPHERE_GLSL} ${MEET}
      void main(){
        float r2 = dot(vUv, vUv); if (r2 >= 1.0) discard;
        vec3 fogT = atmosphereTransmittance(vFogF);
        if (vP.y > 0.5) {
          vec3 N = vec3(vUv, sqrt(1.0 - r2)), L = normalize(vLd);
          float sunw = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0), spec = pow(max(dot(N, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 40.0);
          vec3 col = vCol.rgb * 0.5 * (uSunC * sunw + uSkyC * (0.6 + 0.4 * dot(N, vUd))) + uSunC * spec * 0.12;
          gl_FragColor = vec4(col * fogT + uFog * (vec3(1.0) - fogT), vCol.a * smoothstep(1.0, 0.6, r2) * (uSoft > 1.5 ? meet() : 1.0));
        } else {
        float r = sqrt(r2), seed = vP.x, k = vP.z, age = vRot.z;
        vec2 q = vec2(vUv.x * vRot.x - vUv.y * vRot.y, vUv.x * vRot.y + vUv.y * vRot.x);
        vec2 nuv = q * 0.2 + vec2(seed * 7.13, fract(seed * 13.7) * 5.1);
        // 3D-like multi-slice noise erosion: coupled scrolling slices shear across puff depth as it billows and ages.
        float zSlice = sqrt(max(1.0 - r2, 0.0)) * 0.28 + age * 0.045;
        vec4 n = texture2D(uNoise, nuv + vec2(zSlice * 0.37, -zSlice * 0.51));
        vec4 n3d = texture2D(uNoise, nuv * 2.35 + vec2(-zSlice * 0.83 + 0.19, zSlice * 0.67 + 0.41));
        float w = n3d.a;
        float erosion = (n.r - 0.5) * 0.78 + (n3d.g - 0.5) * 0.42 + (w - 0.5) * 0.28;
        float body = 1.0 - r, e = 0.08 + 0.44 * k;
        float den = smoothstep(e, e + 0.46, body + erosion) * smoothstep(0.0, 0.16, body);
        if (den == 0.0) discard;
        vec2 gr = (n.gb - 0.5) * 1.6 + (n3d.rb - 0.5) * 0.85;
        gr = vec2(gr.x * vRot.x + gr.y * vRot.y, gr.y * vRot.x - gr.x * vRot.y);
        vec3 N = normalize(vec3(vUv * 0.9 - gr * 0.8, sqrt(max(1.0 - r2 * 0.81, 0.04))));
        vec3 L = normalize(vLd);
        float up = dot(N, vUd), sunw = clamp(dot(N, L) * 0.62 + 0.38, 0.0, 1.0), cav = 0.46 + 0.54 * smoothstep(0.1, 0.58, n.r);
        vec3 alb = vCol.rgb, col;
        if (vRot.w > 0.5)
          col = alb * 0.3183 * (uSunC * max(dot(L, vUd), 0.0) * (1.0 + 0.7 * clamp(dot(N, L), 0.0, 1.0) * cav) + uSkyC);
        if (vRot.w > 1.5) col = max(col, alb * ${glslFloat(vapourFloor)});
        else {
          alb *= mix(0.48, 1.0, smoothstep(0.0, 0.42, k));
          col = alb * 0.5 * (uSunC * sunw * sunw * cav + uSkyC * (0.5 + 0.5 * up) * (0.6 + 0.4 * cav) + uGndC * (0.5 - 0.5 * up));
        }
        // Henyey-Greenstein forward scattering (g = 0.55) with Beer-Powder rim transmittance toward the sun.
        float cosTheta = dot(normalize(vViewRay), L);
        const float HG_G = 0.55;
        const float HG_G2 = HG_G * HG_G;
        float hgPhase = (1.0 - HG_G2) / (4.0 * 3.14159265 * pow(max(1.0 + HG_G2 - 2.0 * HG_G * cosTheta, 0.08), 1.5));
        float powder = (1.0 - exp(-den * 3.2)) * exp(-den * 1.35);
        col += alb * uSunC * (hgPhase * powder * 2.6 + (1.0 - den) * max(cosTheta, 0.0) * 0.14);
        col += ${glslVec3(fire.underglow)} * vP.w * (0.2 + 0.8 * clamp(0.5 - 0.75 * up, 0.0, 1.0)) * (0.45 + 0.9 * w);
        gl_FragColor = vec4(col * fogT + uFog * (vec3(1.0) - fogT), den * vCol.a * meet());
        }`) +
        `/* glsl */
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    });
    const mesh = new THREE.Mesh(particleGeometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = additive ? additiveOrder : alphaOrder;
    mesh.layers.set(layer);
    mesh.userData.warmWhenEmpty = true;
    scene.add(mesh);
    return {
      cap: capacity,
      add: additive,
      head: 0,
      cycleEnd: -Infinity,
      previousCycleEnd: -Infinity,
      pos: pos.array,
      vel: vel.array,
      dat: dat.array,
      col: col.array,
      sed: sed.array,
      attrs,
      bounds: bounds?.array,
      lo: 1e9,
      hi: -1,
      dirty: false,
      wrapped: false,
      until: 0, // when the last particle sent out dies: until then the pool is drawn
      pts: mesh,
    };
  }
  // The particle pSpawn sends out next, set field by field by its caller: pSpawn is too long for the engine to take into its callers,
  // and the numbers it was passed as arguments were made anew at every call, sixteen a particle. Place, velocity, life (seconds),
  // size, colour, drag and gravity are set for every particle; e1, e2 and e3 only where they differ from what pSpawn puts back:
  // additive pool: kind (0 glow, 1 flame, 2 ember), large burst glare reduction (1 on), how hard the wind pushes it;
  // alpha pool: opacity (negative for dust and vapour, lit evenly as the ground is, without smoke's dark heart), heat (orange light from a fire beneath), how
  // hard the wind pushes it (negative, with a negative opacity, for vapour, which is never drawn below `vapourFloor`).
  const spawn = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, size: 0, r: 0, g: 0, b: 0, drag: 0, grav: 0, e1: NaN, e2: 0, e3: 0 };
  // Sends out the particle set in `spawn` from pool s, and puts its e1 (NaN: the pool's own, 0 additive, 0.5 alpha), e2 and e3 back.
  function pSpawn(system) {
    const particle = spawn,
      i = system.head,
      i3 = i * 3,
      i4 = i * 4;
    system.head = i + 1 === system.cap ? 0 : i + 1;
    if (system.head === 0) system.wrapped = true;
    if (system.bounds) {
      const enclosed = verticalBounds(particle, interval);
      system.bounds[2 * i] = enclosed ? interval.x : 0;
      system.bounds[2 * i + 1] = enclosed ? interval.y : 0;
    }
    system.pos[i3] = particle.x;
    system.pos[i3 + 1] = particle.y;
    system.pos[i3 + 2] = particle.z;
    system.vel[i3] = particle.vx;
    system.vel[i3 + 1] = particle.vy;
    system.vel[i3 + 2] = particle.vz;
    const time = elapsed();
    system.dat[i4] = time;
    system.dat[i4 + 1] = particle.life;
    // Use the birth and lifetime the shader receives, including float32 rounding.
    system.cycleEnd = Math.max(system.cycleEnd, system.dat[i4] + system.dat[i4 + 1]);
    if (system.head === 0) {
      system.previousCycleEnd = system.cycleEnd;
      system.cycleEnd = -Infinity;
    }
    if (time + particle.life > system.until) system.until = time + particle.life;
    system.dat[i4 + 2] = particle.size;
    system.dat[i4 + 3] = particle.grav;
    system.col[i4] = particle.r;
    system.col[i4 + 1] = particle.g;
    system.col[i4 + 2] = particle.b;
    system.col[i4 + 3] = particle.drag;
    system.sed[i4] = random();
    system.sed[i4 + 1] = Number.isNaN(particle.e1) ? (system.add ? 0 : 0.5) : particle.e1;
    system.sed[i4 + 2] = particle.e2;
    system.sed[i4 + 3] = particle.e3;
    particle.e1 = NaN;
    particle.e2 = particle.e3 = 0;
    if (i < system.lo) system.lo = i;
    if (i > system.hi) system.hi = i;
    system.dirty = true;
  }
  // Uploads the parts of a particle system's buffers that changed this frame, and draws the system only while a particle lives.
  function pFlush(system) {
    system.pts.visible = elapsed() < system.until;
    // All slots at or beyond the write head are from the previous lap of the ring.
    // Keep their original blend order until even its longest-lived particle has expired.
    system.pts.geometry.instanceCount = Math.fround(fxU.uTime.value) <= system.previousCycleEnd ? system.cap : system.head;
    if (!system.dirty) return;
    for (let k = 0; k < system.attrs.length; k++) {
      const attribute = system.attrs[k];
      attribute.clearUpdateRanges();
      if (!system.wrapped) attribute.addUpdateRange(system.lo * attribute.itemSize, (system.hi - system.lo + 1) * attribute.itemSize);
      attribute.needsUpdate = true;
    }
    system.dirty = false;
    system.wrapped = false;
    system.lo = 1e9;
    system.hi = -1;
  }

  return { emberMaterial, fxU, makeParticles, pFlush, pSpawn, spawn };
}
