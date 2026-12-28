/**
 * The rain that is seen under the lamps of a town by night: in the light that falls from each a cone of fine drops, brightest right under the
 * lamp and lost before it comes to the ground. One draw for all lamps, and none by day or when it is dry.
 *
 * ```js
 * const drizzle = createLampDrizzle({ lamps: [{ x: 4, y: 7.5, z: -2, high: 7.5 }], uniforms: cityUniforms() });
 * scene.add(drizzle.mesh);
 * drizzle.update(12.5, 0.8); // each frame: the clock, and how hard it rains
 * ```
 *
 * @level part
 * @need drops of rain that glitter in the light under street lamps
 * @module
 */

import * as THREE from 'three';

/** How the drops under a lamp look, as {@link createLampDrizzle} takes them. */
export const LAMP_DRIZZLE = Object.freeze({
  spread: 0.6, // how fast the cone opens, metres to each side by the metre down
  reach: 5, // metres down from the lamp to where nothing is seen of it
  strength: 0.03, // of the lamp's own colour, right under it
  falls: 5, // metres a second
  drops: 70, // side by side in a metre
  sees: 70, // metres from the eye to which it is drawn
});

const vertexShader = /* glsl */ `
attribute vec4 aLamp; // its place, and how high it hangs
uniform float uSpread, uReach, uSees;
varying vec2 vAt; varying float vAway, vOwn;
void main() {
  float down = min(uReach, aLamp.w), away = distance(cameraPosition, aLamp.xyz);
  vec2 aside = normalize(vec2(cameraPosition.z - aLamp.z, aLamp.x - cameraPosition.x) + vec2(1e-4, 0.0));
  vAt = vec2(position.x * (down * uSpread + 0.4), position.y * down);
  vAway = 1.0 - smoothstep(uSees * 0.6, uSees, away);
  vOwn = fract(aLamp.x * 0.37 + aLamp.z * 0.71);
  vec3 at = aLamp.xyz + vec3(aside.x * vAt.x, -vAt.y, aside.y * vAt.x);
  gl_Position = vAway > 0.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;

const fragmentShader = /* glsl */ `
uniform vec3 uLampColour; uniform float uReach, uSpread, uStrength, uFalls, uDrops, uTime, uRain, uNight;
varying vec2 vAt; varying float vAway, vOwn;
float hashed(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// fine drops side by side, each row falling at a pace of its own
float falling(float dense, float layer) {
  float x = vAt.x * dense, row = floor(x), own = hashed(vec2(row, layer + vOwn * 91.0));
  float y = vAt.y * 3.0 - uTime * uFalls * 3.0 * (0.8 + 0.4 * own) + own * 37.0, which = hashed(vec2(row, floor(y) + layer * 13.0));
  float streak = smoothstep(0.0, 0.3, fract(y)) * smoothstep(0.62, 0.4, fract(y)), wide = 1.0 - abs(fract(x) * 2.0 - 1.0);
  // farther off than the drops can be told apart, their mean
  return mix(streak * wide * step(1.0 - 0.55 * uRain, which) * 4.0, 0.42 * uRain, smoothstep(0.35, 1.2, fwidth(x)));
}
void main() {
  float turn = vAt.x / ((vAt.y + 0.25) * uSpread), cone = exp(-turn * turn * 2.2) * smoothstep(0.0, 0.25, vAt.y);
  float light = cone * (1.0 - smoothstep(0.45, 1.0, vAt.y / uReach)) / (1.0 + vAt.y * vAt.y * 0.16);
  float drops = 0.3 * uRain + falling(uDrops, 1.0) + 0.7 * falling(uDrops * 1.7, 2.0);
  gl_FragColor = vec4(uLampColour * light * drops * uStrength * uNight * vAway, 1.0);
}`;

/**
 * Hangs the drops under the lamps.
 *
 * @param {object} options
 * @param {readonly { x: number, y: number, z: number, high?: number }[]} options.lamps Where each lamp shines, metres, and how `high` over the ground (7).
 * @param {ReturnType<typeof import('./city-material.js').cityUniforms>} options.uniforms What the town's surfaces share: the lamps' colour and the night.
 * @param {Partial<typeof LAMP_DRIZZLE>} [options.look] Figures over {@link LAMP_DRIZZLE}: a drizzle, a downpour, snow in the light of a gate.
 * @returns {{ mesh: THREE.Mesh, update: (seconds: number, rain: number) => void, dispose: () => void }} `update`, once a frame: the clock, and how hard it
 *   rains, 0 to 1.
 */
export function createLampDrizzle({ lamps, uniforms, look = {} }) {
  const { spread, reach, strength, falls, drops, sees } = { ...LAMP_DRIZZLE, ...look },
    geometry = new THREE.InstancedBufferGeometry(),
    uTime = { value: 0 },
    uRain = { value: 0 };
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 1, 3, 2]);
  geometry.setAttribute(
    'aLamp',
    new THREE.InstancedBufferAttribute(new Float32Array(lamps.flatMap(({ x, y, z, high = 7 }) => [x, y, z, high])), 4),
  );
  geometry.instanceCount = lamps.length;
  const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        ...{ uLampColour: uniforms.uLampColour, uNight: uniforms.uNight, uTime, uRain },
        ...{ uSpread: { value: spread }, uReach: { value: reach }, uStrength: { value: strength } },
        ...{ uFalls: { value: falls }, uDrops: { value: drops }, uSees: { value: sees } },
      },
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Rain under the lamps';
  mesh.frustumCulled = false;
  mesh.visible = false;
  return {
    mesh,
    update(seconds, rain) {
      mesh.visible = lamps.length > 0 && rain > 0.01 && uniforms.uNight.value > 0;
      uTime.value = seconds;
      uRain.value = rain;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
