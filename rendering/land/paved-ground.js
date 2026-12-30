/**
 * Procedural paved-ground shader material: stone-by-stone ringed flagstone plazas, coursed flagstone
 * streets with central foot-wear bands, and cobblestone fills with optional beaten-earth patches and
 * after-rain standing puddles. Sub-pixel stones, joints and crowns anti-alias smoothly via `fwidth`.
 *
 * ```js
 * const paving = createPavedGroundMaterial({ rings: [{ x: 0, z: 0, r: 9, ring: 1.4 }], strips: [{ x0: -4, z0: -22, x1: 4, z1: 22, len: 1.2, course: 0.9, along: 'z', wear: 1.8 }], wet: 0.6 });
 * scene.add(new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), paving));
 * ```
 *
 * @level matter
 * @need paved streets and squares: flagstones, cobbles, puddles in the rain
 * @module
 */

import * as THREE from 'three';
import { landscapeGrainGLSL } from './landscape-grain.js';
import { createNoise } from '../../math/numbers/noise.js';
import { createHash } from '../../math/numbers/random.js';
import { createSurfaceTextures, fillPixels } from '../../math/textures/surface-textures.js';

/**
 * Default uniform slot limits for ringed squares, coursed street strips and rain puddles in
 * {@link createPavedGroundMaterial}.
 */
export const PAVED_GROUND_LIMITS = Object.freeze({
  rings: 2,
  strips: 4,
  pools: 12,
});

// Stones as they were found, each beside the next as it fits: the cells nearest to a point strewn in each square of a grid. `rockM` is how far, in
// metres, it is from here to the edge of the stone.
const ROUGH_STONES = `/* glsl */
      float rockM = 0.0;
      if (kind < 0.0) {
        vec2 g = lp / uFill.x; g += 0.16 * sin(g.yx * 1.3 + 0.7);     // no two the same size
        vec2 at = floor(g), in_ = fract(g), near = vec2(0.0), to = vec2(0.0); float best = 9.0;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
          vec2 c = vec2(float(i), float(j)), r = c + strewn(at + c) - in_; float d = dot(r, r);
          if (d < best) { best = d; to = r; near = c; }
        }
        best = 9.0;
        for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
          vec2 c = near + vec2(float(i), float(j)), r = c + strewn(at + c) - in_;
          if (dot(to - r, to - r) > 1e-5) { float d = dot(0.5 * (to + r), normalize(r - to)), h = max(0.14 - abs(best - d), 0.0) / 0.14; best = min(best, d) - h * h * 0.035; }
        }
        rockM = max(best, 0.0) * uFill.x; q = at + near + 0.5; sz = vec2(uFill.x); kind = 3.0;
      }`;
const STREWN =
  'vec2 strewn(vec2 c) { return 0.5 + 0.42 * sin(6.2832 * fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453)); }';

function buildPavingGLSL({ rings, strips, pools, rough }) {
  return `/* glsl */
      vec2 lp = vWP.xz - uPaveO;                                   // metres in the space's frame
      vec2 fw = fwidth(lp); float pxM = max(fw.x, fw.y);          // how many metres a pixel spans here
      vec2 q = vec2(0.0), sz = vec2(1.0); float edgeM = 1e3, wear = 0.0, kind = -1.0;
      for (int i = 0; i < ${rings}; i++) {                         // a square's flags in rings round its centre
        vec4 R = uRing[i]; vec2 d = lp - R.xy; float r = length(d);
        if (kind < 0.0 && R.z > 0.0 && r < R.z) {
          float ring = floor(r / R.w), n = ring < 0.5 ? 1.0 : max(6.0, floor(6.2832 * (ring + 0.5) / 1.2));   // flags about 1.2 times as long as a ring is wide
          float a = atan(d.y, d.x) / 6.2832 + 0.5;
          q = vec2(a * n + fract(ring * 0.618), r / R.w); sz = vec2(6.2832 * max(r, R.w) / n, R.w);
          edgeM = R.z - r; kind = 0.0;
        }
      }
      for (int i = 0; i < ${strips}; i++) {                        // a street's flags in courses across it, the joints broken from one course to the next
        vec4 A = uStripA[i], B = uStripB[i];
        if (kind < 0.0 && A.z > A.x && lp.x > A.x && lp.x < A.z && lp.y > A.y && lp.y < A.w) {
          vec2 st = B.z > 0.5 ? lp : lp.yx;                        // across, along
          vec2 lo = B.z > 0.5 ? A.xy : A.yx, hi = B.z > 0.5 ? A.zw : A.wz;
          float course = floor(st.y / B.y);
          q = vec2(st.x / B.x + 0.5 * mod(course, 2.0) + 0.23 * fract(course * 0.37), st.y / B.y); sz = B.xy;
          edgeM = min(min(st.x - lo.x, hi.x - st.x), min(st.y - lo.y, hi.y - st.y));
          wear = B.w > 0.0 ? 1.0 - smoothstep(0.0, B.w, abs(st.x - (lo.x + hi.x) * 0.5)) : 0.0;
          kind = 1.0;
        }
      }
${rough ? ROUGH_STONES : ''}
      if (kind < 0.0) {                                            // cobbles: rounded setts in rows, each row set its own way, each stone its own length
        float rowH = uFill.x * 0.85, row = floor(lp.y / rowH), rr = fract(sin(row * 91.7) * 4375.85), k = 0.85 + 0.3 * rr;
        float cx = lp.x / uFill.x * k + rr * 7.0;
        cx += 0.22 * sin(cx * 1.9 + rr * 6.0);                     // stones of a row longer and shorter
        q = vec2(cx, lp.y / rowH); sz = vec2(uFill.x / k, rowH); kind = 2.0;
      }
      vec2 id = floor(q), f = fract(q) - 0.5;
      bool bare = kind > 1.5 && uFill.w > 0.5;                      // trodden earth with no stones in it, so none in its grain either
      if (bare) id = vec2(0.0);
      float rnd = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453), rnd2 = fract(rnd * 17.31 + 0.13);
      // metres from the stone's outline (a rounded rectangle; cobbles round, flags nearly square-cornered) to here
      float corner = kind > 1.5 ? 0.32 * min(sz.x, sz.y) : 0.012;
      vec2 dd = abs(f * sz) - (sz * 0.5 - corner);
      float gapM = min(corner - length(max(dd, 0.0)) - min(max(dd.x, dd.y), 0.0), edgeM);
      ${rough ? 'if (kind > 2.5) gapM = min(rockM, edgeM);' : ''}
      float crack = 0.0;
      if (kind < 1.5 && rnd > 0.92) {                               // a cracked flag: a hairline across it at its own angle, kinked once
        float ca = rnd2 * 6.2832; vec2 cf = f * sz; float t = dot(cf, vec2(-sin(ca), cos(ca)));
        float dM = abs(dot(cf, vec2(cos(ca), sin(ca))) + 0.06 * abs(t - (rnd - 0.96) * 6.0) - 0.05);
        crack = 1.0 - smoothstep(0.001, 0.001 + pxM, dM);
      }
      float jointW = kind > 1.5 ? 0.012 : 0.009;                    // half a joint's width: cobbles sit in wider joints of sand
      float fade = smoothstep(0.12, 0.45, pxM / min(sz.x, sz.y));   // 1 once a stone is a few pixels across: tones and joints to their mean
      float joint = max(1.0 - smoothstep(jointW - pxM * 0.5, jointW + pxM * 0.5, gapM), crack * 0.4) * (1.0 - fade);
      float jointMean = clamp(2.0 * (jointW + corner * 0.3) * (sz.x + sz.y) / (sz.x * sz.y), 0.0, 0.5);
      // the stone: its own tone, a few warmer or greyer, mottled with patina, grimed along its arrises, darker and smoother
      // where feet have worn it, freckled close up; stains spread across many stones where people stand and water stood
      vec2 sgx = dFdx(lp), sgy = dFdy(lp);                          // graded by the ground, not by the jump in id at a joint
      float speck = textureGrad(map, lp * 0.71 + id * 0.37, sgx * 0.71, sgy * 0.71).r, mott = textureGrad(map, lp * 0.19 + id * 0.61, sgx * 0.19, sgy * 0.19).g;
      vec3 tone = vec3(0.8 + 0.34 * rnd) * mix(vec3(1.0), rnd2 < 0.5 ? vec3(1.07, 1.0, 0.9) : vec3(0.93, 0.97, 1.04), abs(rnd2 - 0.5) * 1.8);
      tone *= (0.84 + 0.32 * mott) * (0.85 + 0.3 * speck * (1.0 - smoothstep(0.004, 0.02, pxM))) * (1.0 - 0.18 * (1.0 - smoothstep(0.0, 0.07, gapM)));
      tone = mix(tone, vec3(1.0), fade) * (1.0 - 0.13 * wear) * (1.0 - 0.22 * smoothstep(0.55, 0.85, texture2D(map, lp * 0.043 + 0.5).r));
      vec3 dirt = vec3(0.5, 0.47, 0.42) * (1.0 - 0.3 * uFill.z);         // as shares of the ground's vertex colour, which three.js multiplies in next
      diffuseColor.rgb *= mix(tone, dirt, joint + fade * jointMean);
      // where the cobbles between the blocks are broken up, beaten earth shows through
      float earth = bare ? 1.0 : kind > 1.5 ? smoothstep(0.45, 0.75, texture2D(map, lp * 0.023).g + 0.4 * uFill.y) * uFill.y : 0.0;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.86, 0.76) * (0.8 + 0.4 * speck), earth);
      vec3 g1, g2;
      diffuseColor.rgb *= mix(vec3(1.0), landscapeGrain(map, vWP.xz, g1, g2), 0.55 + 0.45 * fade);
      // a stone's crown: flags flat with worn arrises, cobbles domed; the joints sit lower
      float inside = clamp(gapM / (0.5 * min(sz.x, sz.y)), 0.0, 1.0);
      float crown = kind > 1.5 ? ${rough ? 0.024 : 0.014} * (1.0 - (1.0 - inside) * (1.0 - inside)) : 0.004 * smoothstep(0.0, 0.05, gapM);
      float dist = length(vViewPosition);
      pvH = (crown - 0.006 * joint) * (1.0 - fade) * (1.0 - earth) * (1.0 - smoothstep(25.0, 60.0, dist));
      pvRough = mix(0.86 - 0.18 * wear, 0.97, max(joint, earth));
      // after rain: a film of water on the stone, water standing in the joints, in the low places and in the plan's puddles,
      // whose edges wander and which fill the joints round them; all of it glossy, the puddles a dark mirror
      if (uFill.z > 0.0) {
        float pool = smoothstep(0.6, 0.72, texture2D(map, lp * 0.031 + 0.21).b * 0.7 + texture2D(map, lp * 0.11).g * 0.3) * 0.6;
        float edge = (texture2D(map, lp * 0.37).r - 0.5) * 0.5;
        for (int i = 0; i < ${pools}; i++) {
          vec4 P = uPools[i];
          if (P.z > 0.0) pool = max(pool, 1.0 - smoothstep(0.78, 1.0, length((lp - P.xy) / (P.zw * 0.5)) + edge));
        }
        pvWet = max(max(joint, pool), 0.55 + 0.45 * (1.0 - speck)) * uFill.z;
        diffuseColor.rgb *= 1.0 - 0.45 * pvWet - 0.3 * pool;
        pvRough = mix(pvRough, mix(0.22, 0.03, max(joint, pool)), uFill.z);
        pvH *= 1.0 - pool;
        pvPool = pool;
      }
      // the crowns' many slopes, once too small to draw, widen the gloss instead of leaving a mirror (less so on wet stone,
      // whose film is smooth whatever lies under it: there a far light draws a path across the street, not a pale sheet)
      pvRough = mix(pvRough, max(pvRough, mix(0.5, 0.3, uFill.z)), max(fade, 0.7 * smoothstep(8.0, 45.0, dist)) * (1.0 - pvPool));
`;
}

// Screen-space derivative bump tilt from the procedural stone crown height `pvH`.
const PAVING_BUMP = `/* glsl */
      { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
        float det = dot(sx, r1); vec3 nb = abs(det) * normal - sign(det) * (dFdx(pvH) * r1 + dFdy(pvH) * r2);
        if (dot(nb, nb) > 1e-12) normal = normalize(nb); }`;

// Grazing Fresnel sky reflection on wet stone films and standing rain puddles.
const WET_SHEEN = `/* glsl */
      if (pvWet > 0.0) {
#ifdef USE_FOG
        vec3 sky = fogColor;
#else
        vec3 sky = vec3(0.1, 0.13, 0.2);
#endif
        float fres = 0.02 + 0.98 * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 5.0);
        outgoingLight += sky * fres * mix(0.5 * pvWet, 1.0, pvPool);
      }`;

let fallbackGrain = null;
/**
 * Return the shared default repeating ground-grain `DataTexture` (warm greyscale in sRGB) used by
 * procedural ground materials when a caller does not supply its own grain texture.
 *
 * @returns {THREE.DataTexture}
 */
export function defaultGrainTexture() {
  if (fallbackGrain) return fallbackGrain;
  const size = 256;
  const { groundGrain } = createSurfaceTextures({ noise: createNoise(41), hash2: createHash(41) });
  const data = fillPixels({ size, make: groundGrain });
  const tex = new THREE.DataTexture(data, size, size);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return (fallbackGrain = tex);
}

/**
 * Create a procedural paved-ground `MeshStandardMaterial` drawing concentric flagstone rings,
 * coursed flagstone street strips, cobblestone fills, optional beaten-earth wear and wet puddles
 * in the space's local `(x, z)` frame. Vertex colours supply each area's base stone hue.
 *
 * @param {object} [options]
 * @param {{ x: number, z: number }} [options.origin] - World-space origin `{ x, z }` of the paving plan in metres.
 * @param {import('three').Texture} [options.map] - Tileable RGB noise/grain texture (generated procedurally if omitted).
 * @param {Array<{ x: number, z: number, r: number, ring: number }>} [options.rings=[]] - Ringed flagstone plazas (`r` radius, `ring` radial width, metres).
 * @param {Array<{ x0: number, z0: number, x1: number, z1: number, len: number, course: number, along?: 'x' | 'z', wear?: number }>} [options.strips=[]] - Coursed flagstone street rectangles.
 * @param {number} [options.cobble=0.16] - Cobblestone width in metres outside rings and strips; `0` for beaten earth without a stone.
 * @param {boolean} [options.rough=false] The cobbles are stones as they were found, laid as they fit, not setts in rows.
 * @param {number} [options.earth=0] - Amount of beaten earth showing through broken cobbles (`0` to `1`).
 * @param {number} [options.wet=0] - Rain wetness factor (`0` dry, `1` wet after rain).
 * @param {Array<[number, number, number, number]>} [options.pools=[]] - Elliptical rain puddles `[x, z, across, along]` in metres.
 * @param {Partial<typeof PAVED_GROUND_LIMITS>} [options.limits] - Override uniform array capacities (`rings`, `strips`, `pools`).
 * @returns {import('three').MeshStandardMaterial}
 */
export function createPavedGroundMaterial({
  origin = { x: 0, z: 0 },
  map,
  rings = [],
  strips = [],
  cobble = 0.16,
  rough = false,
  earth = 0,
  wet = 0,
  pools = [],
  limits = PAVED_GROUND_LIMITS,
} = {}) {
  const cap = { ...PAVED_GROUND_LIMITS, ...limits };
  const ring = Array.from({ length: cap.rings }, (_, i) => {
    const r = rings[i];
    return r ? new THREE.Vector4(r.x, r.z, r.r, r.r / Math.max(1, Math.round(r.r / r.ring))) : new THREE.Vector4();
  });
  const stripA = Array.from({ length: cap.strips }, (_, i) => {
    const s = strips[i];
    return s ? new THREE.Vector4(s.x0, s.z0, s.x1, s.z1) : new THREE.Vector4();
  });
  const stripB = Array.from({ length: cap.strips }, (_, i) => {
    const s = strips[i];
    return s ? new THREE.Vector4(s.len, s.course, s.along === 'z' ? 1 : 0, s.wear ?? 0) : new THREE.Vector4();
  });
  const pool = Array.from({ length: cap.pools }, (_, i) => new THREE.Vector4(...(pools[i] ?? [0, 0, 0, 0])));
  const uniforms = {
    uPaveO: { value: new THREE.Vector2(origin.x, origin.z) },
    uRing: { value: ring },
    uStripA: { value: stripA },
    uStripB: { value: stripB },
    uPools: { value: pool },
    uFill: { value: new THREE.Vector4(cobble || 0.16, earth, wet, cobble ? 0 : 1) },
  };
  const pavingGLSL = buildPavingGLSL({ ...cap, rough });
  const isDefaultCap =
    cap.rings === PAVED_GROUND_LIMITS.rings && cap.strips === PAVED_GROUND_LIMITS.strips && cap.pools === PAVED_GROUND_LIMITS.pools;
  const cacheKey = `paved-ground${isDefaultCap ? '' : `:${cap.rings}:${cap.strips}:${cap.pools}`}${rough ? ':rough' : ''}`;
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, map: map ?? defaultGrainTexture(), roughness: 0.9, metalness: 0 });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${landscapeGrainGLSL}\nvarying vec3 vWP; uniform vec2 uPaveO; uniform vec4 uRing[${cap.rings}], uStripA[${cap.strips}], uStripB[${cap.strips}], uPools[${cap.pools}], uFill;\nfloat pvH = 0.0, pvRough = 0.9, pvWet = 0.0, pvPool = 0.0;${rough ? `\n${STREWN}` : ''}`,
      )
      .replace('#include <map_fragment>', pavingGLSL)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n      roughnessFactor = pvRough;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + PAVING_BUMP)
      .replace('#include <opaque_fragment>', WET_SHEEN + '\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => cacheKey;
  return material;
}
