/**
 * Falling rain round the viewer, in one draw.
 *
 * ```js
 * const rain = createRainStreaks({
 *   capacity: 4000,
 *   windUniforms: { uWind: { value: new THREE.Vector3() }, uWindDrift: { value: new THREE.Vector2() } },
 * });
 * scene.add(rain.mesh);
 * rain.update(camera.position, 0, 0.7);
 * ```
 *
 * @level world
 * @need rain that slants with the wind
 * @module
 */

import * as THREE from 'three';

const DEFAULT_BOX = Object.freeze([16, 12, 16]); // camera-centred volume of the near drops in metres (x, y, z)
const DEFAULT_OPACITY = 0.5; // of a drop near enough to be wider than a pixel
const DEFAULT_WIND_SCALE = 1.4; // slant factor applied to horizontal wind velocity
const NEAR_SHARE = 0.7, // of the drops fall in the near volume; the rest stand for the far rain
  FAR_SPREAD = 3.2, // times the near volume's size, for the far rain's
  SHUTTER = 1 / 28, // seconds a drop is seen for: its streak is as long as it falls in that time
  DROP_WIDTH = 0.004, // metres
  // a streak is never drawn narrower, edge to faint edge: a finer one is drawn fainter instead. Its strength falls evenly from its
  // middle, so over this many pixels a slanting one adds up to the same in every row; a narrower or a harder one breaks into rungs
  LEAST_PIXELS = 2,
  FAR_LENGTH = 2.2, // times a near streak's: a far one stands for a handful of drops falling together
  FAR_STRENGTH = 0.8, // of a near drop's opacity
  FOCUS = [1.2, 3.4]; // metres from the eye between which a drop comes in: nearer ones pass out of focus, or they are white bars

/** What falling rain takes its colour from: the shares of haze and lamplight, and by night a sheen (linear) that shows it before a dark wall. */
export const RAIN_LIGHT = Object.freeze({ haze: 0.4, lamps: 0.09, sheen: Object.freeze([0.2464, 0.266, 0.3024]) });

/**
 * Colours falling rain by the sky it falls from, the haze it falls through and the lamps it falls past.
 * @param {THREE.Color} color The streaks' own (`createRainStreaks().color`), which takes it.
 * @param {THREE.Color} sky The light of the sky.
 * @param {{ day: number, night: number, fog: THREE.Color }} hour How much of a day and of a night it is, 0 to 1, and the haze's colour.
 * @param {THREE.Color} lamps The light of the town's lamps.
 * @param {typeof RAIN_LIGHT} [by=RAIN_LIGHT] How much of each it takes.
 * @returns {THREE.Color} `color`.
 */
export function colourRain(color, sky, { day, night, fog }, lamps, { haze, lamps: lit, sheen } = RAIN_LIGHT) {
  color
    .copy(sky)
    .multiplyScalar(0.35 + 0.65 * day)
    .lerp(fog, haze)
    .multiplyScalar(0.55 + 0.9 * day);
  const share = lit * night,
    dark = 1 - day;
  color.r = Math.max(color.r + lamps.r * share, sheen[0] * dark);
  color.g = Math.max(color.g + lamps.g * share, sheen[1] * dark);
  color.b = Math.max(color.b + lamps.b * share, sheen[2] * dark);
  return color;
}

/**
 * One camera-centred instanced draw for falling rain: near drops as fine short streaks, and round them, in a volume some three
 * times as wide, fainter and longer ones that stand for the rain beyond. The shared wind velocity tilts the streaks, while its
 * accumulated displacement carries them smoothly through changes of wind.
 *
 * @param {object} options
 * @param {number} options.capacity - Positive integer maximum number of concurrent streaks.
 * @param {{ uWind: { value: THREE.Vector3 }, uWindDrift: { value: THREE.Vector2 } }} options.windUniforms - Shared wind shader uniforms.
 * @param {() => number} [options.random=Math.random] - Uniform [0, 1) generator for deterministic drop distribution.
 * @param {[number, number, number]} [options.box=[16, 12, 16]] - Wrapping volume (metres) of the near drops around the camera.
 * @param {number} [options.opacity=0.5] - Opacity of the nearest streaks (0–1).
 * @param {number} [options.windScale=1.4] - Multiplier on horizontal wind velocity when slanting streaks.
 * @returns {{ mesh: THREE.Mesh, color: THREE.Color, update: (eye: THREE.Vector3, seconds: number, intensity: number, density?: number) => void }}
 */
export function createRainStreaks({
  capacity,
  windUniforms,
  random = Math.random,
  box = DEFAULT_BOX,
  opacity = DEFAULT_OPACITY,
  windScale = DEFAULT_WIND_SCALE,
}) {
  if (!(Number.isSafeInteger(capacity) && capacity > 0)) throw new RangeError('Rain capacity must be a positive integer');
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  {
    const off = new Float32Array(capacity * 4);
    for (let i = 0; i < off.length; i++) off[i] = random();
    geometry.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4));
  }
  geometry.instanceCount = capacity;
  const rainU = {
    uCam: { value: new THREE.Vector3() },
    uTime: { value: 0 },
    uRain: { value: 0 },
    uCol: { value: new THREE.Color() },
    uBox: { value: new THREE.Vector3(box[0], box[1], box[2]) },
    uOpacity: { value: opacity },
    uWindScale: { value: windScale },
    uHigh: { value: 1080 }, // pixels up the picture being drawn
    uWind: windUniforms.uWind,
    uWindDrift: windUniforms.uWindDrift,
  };
  const rainMat = new THREE.ShaderMaterial({
    uniforms: rainU,
    transparent: true,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      uniform vec3 uCam, uBox; uniform float uTime, uRain, uWindScale, uHigh; uniform vec3 uWind; uniform vec2 uWindDrift;
      attribute vec4 aOff; varying float vA; varying vec2 vUv;
      void main(){
        float kind = fract(aOff.w * 57.7), distant = step(${NEAR_SHARE.toFixed(2)}, fract(aOff.w * 91.3));
        vec3 box = uBox * mix(1.0, ${FAR_SPREAD.toFixed(1)}, distant);
        float speed = 6.6 + 2.6 * kind; // metres a second: a great drop falls faster than a small one
        vec3 fall = vec3(uWind.x * uWindScale, -speed, uWind.y * uWindScale);
        vec3 rel = mod(aOff.xyz * box + vec3(uWindDrift.x, -speed * uTime, uWindDrift.y) - uCam + box * 0.5, box) - box * 0.5;
        vec3 c = uCam + rel, dir = normalize(fall);
        vec3 side = normalize(cross(dir, normalize(-rel + vec3(0.0, 0.0, 0.001))));
        float d = length(rel);
        // a far streak is as wide as the picture can show at whatever distance; a drop has its own width
        float wide = ${DROP_WIDTH.toFixed(4)} * (0.6 + 0.8 * kind),
          least = ${LEAST_PIXELS.toFixed(2)} * 2.0 * d / (projectionMatrix[1][1] * uHigh),
          w = mix(max(wide, least), least, distant);
        float len = length(fall) * ${SHUTTER.toFixed(5)} * mix(1.0, ${FAR_LENGTH.toFixed(1)}, distant);
        vec3 wp = c + side * position.x * w + dir * position.y * len;
        float across = length(rel.xz) / (box.x * 0.5), up = abs(rel.y) / (box.y * 0.5);
        vA = step(aOff.w, uRain * 1.05) * mix(sqrt(wide / w), ${FAR_STRENGTH.toFixed(2)}, distant)
          * (1.0 - smoothstep(0.7, 1.0, across)) * (1.0 - smoothstep(0.7, 1.0, up))
          * mix(smoothstep(${FOCUS[0].toFixed(1)}, ${FOCUS[1].toFixed(1)}, d), smoothstep(0.24, 0.45, across), distant);
        vUv = position.xy + vec2(0.5, 0.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCol; uniform float uOpacity; varying float vA; varying vec2 vUv;
      void main(){
        float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
        float along = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));
        float a = vA * across * along;
        if (a < 0.003) discard;
        gl_FragColor = vec4(uCol, a * uOpacity);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, rainMat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.onBeforeRender = renderer => {
    const target = renderer.getRenderTarget();
    rainU.uHigh.value = target ? target.height : renderer.domElement.height;
  };

  // Camera position in world space, elapsed seconds, shower intensity and fraction of capacity.
  function update(eye, seconds, intensity, density = 1) {
    geometry.instanceCount = Math.round(capacity * THREE.MathUtils.clamp(density, 0, 1));
    mesh.visible = intensity > 0 && geometry.instanceCount > 0;
    if (!mesh.visible) return;
    rainU.uCam.value.copy(eye);
    rainU.uTime.value = seconds;
    rainU.uRain.value = intensity;
  }
  return { mesh, color: rainU.uCol.value, update };
}
