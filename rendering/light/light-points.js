/**
 * Lamps and windows seen from afar as points of light with a soft halo: a whole town at night in one draw.
 *
 * ```js
 * const lights = createLightPoints({
 *   ...{ positions: new Float32Array([0, 4, -200, 12, 6, -210]), color: new THREE.Color(1, 0.6, 0.3), intensity: { value: 1 } },
 *   ...{ pointScale: { value: 700 }, emitterDiameter: 0.2, haloDiameter: 2 },
 * });
 * scene.add(lights);
 * ```
 *
 * @level place
 * @need the lights of a town far off at night
 * @module
 */

import * as THREE from 'three';

/**
 * Positions are local XYZ triples. Supply shared uniforms for animated intensity, time and the perspective pixel scale so all batches
 * follow one camera and exposure.
 *
 * @param {object} options
 * @param {Float32Array} options.positions Where they are, metres: x, y, z for each.
 * @param {Float32Array} [options.seeds] A number from 0 to 1 for each, so that they do not flicker together; without it they are steady.
 * @param {THREE.Color} options.color The light's colour.
 * @param {{ value: number }} options.intensity How bright they are now, shared: 0 by day.
 * @param {{ value: number }} options.pointScale Pixels one metre covers one metre from the eye (`perspectivePointScale`).
 * @param {{ value: number }} [options.time] The clock, seconds.
 * @param {number} options.emitterDiameter The flame's or the pane's breadth, metres; 0 for a halo alone.
 * @param {number} options.haloDiameter The halo's breadth, metres.
 * @param {number} [options.minPixels=3.5] The least a point covers, so that a far one stays in sight.
 * @param {number} [options.daytime=0] The share of its light it keeps whatever `intensity` says.
 * @param {number} [options.variation=0] How far each flickers, 0 to 1.
 * @param {number} [options.distantGain=1] How much brighter a point far off is drawn (200 to 900 m).
 * @param {[number, number]} [options.fadeIn] Metres at which it begins to show and is whole, for a point that takes over from a real lamp.
 * @param {[number, number]} [options.fadeOut] Metres at which it begins to go and is gone.
 * @returns {THREE.Points} The points, to add to the scene.
 */
export function createLightPoints({
  positions,
  seeds,
  color,
  intensity,
  pointScale,
  time = { value: 0 },
  emitterDiameter,
  haloDiameter,
  minPixels = 3.5,
  daytime = 0,
  variation = 0,
  distantGain = 1,
  fadeIn,
  fadeOut,
}) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  if (seeds) geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geometry.computeBoundingSphere();
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: color },
      uIntensity: intensity,
      uTime: time,
      uScale: pointScale,
      ...(fadeIn && { uFadeIn: { value: new THREE.Vector2(...fadeIn) } }),
      ...(fadeOut && { uFadeOut: { value: new THREE.Vector2(...fadeOut) } }),
    },
    vertexShader: `/* glsl */ uniform float uIntensity, uTime, uScale;
      ${seeds ? 'attribute float aSeed;' : ''}
      ${fadeIn ? 'uniform vec2 uFadeIn;' : ''}
      ${fadeOut ? 'uniform vec2 uFadeOut;' : ''}
      varying float vStrength, vCore, vRadius;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float depth = -mv.z;
        float emitter = uScale * ${emitterDiameter.toFixed(6)} / depth;
        gl_PointSize = clamp(uScale * ${haloDiameter.toFixed(6)} / depth, ${minPixels.toFixed(6)}, 240.0);
        vCore = 1.0 - smoothstep(1.5, 4.0, emitter);
        vRadius = max(emitter, 1.2) / gl_PointSize;
        float modulation = ${seeds ? `${(1 - variation).toFixed(6)} + ${variation.toFixed(6)} * sin(uTime * (6.0 + aSeed * 7.0) + aSeed * 50.0)` : '1.0'};
        vStrength = (${daytime.toFixed(6)} + ${(1 - daytime).toFixed(6)} * uIntensity) * modulation * mix(1.0, ${distantGain.toFixed(6)}, smoothstep(200.0, 900.0, depth));
        ${fadeIn ? 'vStrength *= smoothstep(uFadeIn.x, uFadeIn.y, length(mv.xyz));' : ''}
        ${fadeOut ? 'vStrength *= 1.0 - smoothstep(uFadeOut.x, uFadeOut.y, length(mv.xyz));' : ''}
      }`,
    fragmentShader: `/* glsl */ uniform vec3 uColor;
      varying float vStrength, vCore, vRadius;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float halo = exp(-r*r*14.0)*0.62 + exp(-r*r*3.2)*0.16;
        float core = ${emitterDiameter > 0 ? 'exp(-pow(r/vRadius, 2.0)*2.0)*5.0*vCore' : '0.0'};
        gl_FragColor = vec4((uColor*halo + mix(uColor, vec3(1.0), 0.45)*core) * vStrength * (1.0 - smoothstep(0.85, 1.0, r)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.Points(geometry, material);
}
