import * as THREE from 'three';

const DEFAULT_BOX = Object.freeze([30, 20, 30]); // camera-centred rain volume in metres (x, y, z)
const DEFAULT_OPACITY = 0.58; // peak streak opacity so hard rain reads cleanly against dark or bright skies
const DEFAULT_WIND_SCALE = 1.4; // slant factor applied to horizontal wind velocity

/**
 * One camera-centred instanced draw for falling rain streaks. The shared wind velocity tilts the streaks,
 * while its accumulated displacement carries them smoothly through changes of wind.
 *
 * @param {object} options
 * @param {number} options.capacity - Positive integer maximum number of concurrent streaks.
 * @param {{ uWind: { value: THREE.Vector3 }, uWindDrift: { value: THREE.Vector2 } }} options.windUniforms - Shared wind shader uniforms.
 * @param {() => number} [options.random=Math.random] - Uniform [0, 1) generator for deterministic drop distribution.
 * @param {[number, number, number]} [options.box=[30, 20, 30]] - Wrapping volume dimensions (metres) around the camera.
 * @param {number} [options.opacity=0.58] - Peak streak opacity at full rain intensity (0–1).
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
    uWind: windUniforms.uWind,
    uWindDrift: windUniforms.uWindDrift,
  };
  const rainMat = new THREE.ShaderMaterial({
    uniforms: rainU,
    transparent: true,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      uniform vec3 uCam, uBox; uniform float uTime, uRain, uWindScale; uniform vec3 uWind; uniform vec2 uWindDrift;
      attribute vec4 aOff; varying float vA; varying vec2 vUv;
      void main(){
        float speed = 9.0 + 3.0 * aOff.w;
        vec3 fall = vec3(uWind.x * uWindScale, -speed, uWind.y * uWindScale);
        vec3 rel = mod(aOff.xyz * uBox + vec3(uWindDrift.x, -speed * uTime, uWindDrift.y) - uCam + uBox * 0.5, uBox) - uBox * 0.5;
        vec3 c = uCam + rel, dir = normalize(fall);
        vec3 side = normalize(cross(dir, normalize(-rel + vec3(0.0, 0.0, 0.001))));
        float d = length(rel);
        float w = 0.016 + d * 0.0016;
        float len = (0.85 + 0.55 * aOff.w) * (0.75 + 0.35 * uRain);
        vec3 wp = c + side * position.x * w + dir * position.y * len;
        float rMax = uBox.x * 0.5;
        float yMax = uBox.y * 0.5;
        vA = step(fract(aOff.w * 7.31), uRain * 1.05)
          * (1.0 - smoothstep(rMax * 0.58, rMax, length(rel.xz)))
          * (1.0 - smoothstep(yMax * 0.62, yMax, abs(rel.y)))
          * smoothstep(0.55, 1.8, d);
        vUv = position.xy + vec2(0.5, 0.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCol; uniform float uOpacity; varying float vA; varying vec2 vUv;
      void main(){
        float across = smoothstep(0.0, 0.72, 1.0 - abs(vUv.x * 2.0 - 1.0));
        float along = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));
        float a = vA * across * along;
        if (a < 0.003) discard;
        gl_FragColor = vec4(uCol, a * uOpacity);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, rainMat);
  mesh.frustumCulled = false;
  mesh.visible = false;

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
