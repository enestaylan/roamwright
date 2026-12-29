/**
 * A ball of fire that falls slantwise out of the sky: its glare and the smoke of its track, which widens and thins the longer
 * it hangs, and the cloud of steam (or dust) that climbs from where it goes in. Every moment is worked out from the seconds
 * since it was first seen, so a scene may be sought or shown again.
 *
 * ```js
 * const meteor = createFallingFire({ from: [0, 100, 0], to: [50, 0, 0], seconds: 3 });
 * scene.add(meteor.group);
 * meteor.update(seconds); // since it was let go
 * ```
 *
 * @level part
 * @need a meteor, or a ball of fire that falls out of the sky
 * @module
 */
import * as THREE from 'three';

/** Default ends of the fall (metres, in the frame of the group), its seconds, sizes (metres) and colours. */
export const FALLING_FIRE_DEFAULTS = Object.freeze({
  from: Object.freeze([-260, 640, 520]),
  to: Object.freeze([860, -2, -300]),
  seconds: 4.6,
  size: Object.freeze([90, 170]),
  cloud: Object.freeze([280, 242]),
  smoke: 0x6c788e,
  steam: 0xbbc2cc,
});

const NOISE = /* glsl */ `
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  float cloud(vec2 p){ return 0.5 * n(p) + 0.28 * n(p * 2.1 + 3.1) + 0.15 * n(p * 4.3 + 7.7) + 0.07 * n(p * 8.9); }`;
/**
 * @param {object} [options] See {@link FALLING_FIRE_DEFAULTS}.
 * @param {[number, number, number]} [options.from] Where it is first seen.
 * @param {[number, number, number]} [options.to] Where it goes in.
 * @param {number} [options.seconds] How long it falls.
 * @param {[number, number]} [options.size] How wide its glare is at first and at the end.
 * @param {[number, number]} [options.cloud] How wide and how high the cloud grows.
 * @param {number} [options.smoke] sRGB hex of the track.
 * @param {number} [options.steam] sRGB hex of the cloud.
 * @returns {{ group: THREE.Group, update: (seconds: number) => void, dispose: () => void }} `update` takes the seconds since it
 *   was first seen.
 */
export function createFallingFire(options = {}) {
  const { from, to, seconds, size, cloud, smoke, steam } = { ...FALLING_FIRE_DEFAULTS, ...options },
    group = new THREE.Group(),
    uniforms = {
      uT: { value: 0 },
      uFrom: { value: new THREE.Vector3(...from) },
      uTo: { value: new THREE.Vector3(...to) },
      uSmoke: { value: new THREE.Color(smoke) },
      uSteam: { value: new THREE.Color(steam) },
    },
    FALL = seconds.toFixed(2),
    metres = v => v.toFixed(1),
    sheet = (vertex, fragment, blending, order, strips = 1) => {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1, strips, 1),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending,
          uniforms,
          vertexShader: `varying vec2 vUv; uniform float uT; uniform vec3 uFrom, uTo;
            const float FALL = ${FALL};
            void main(){ vUv = uv; float fallen = min(1.0, uT / FALL); ${vertex} }`,
          fragmentShader: `varying vec2 vUv; uniform float uT; uniform vec3 uSmoke, uSteam; const float FALL = ${FALL}; ${NOISE} void main(){ ${fragment} }`,
        }),
      );
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      group.add(mesh);
    };
  // the track: a band along the fall that always shows its face, wider and thinner the longer it has hung there
  sheet(
    `float along = uv.x * fallen, age = max(0.0, uT - along * FALL);
     vec3 a = (modelViewMatrix * vec4(uFrom, 1.0)).xyz, b = (modelViewMatrix * vec4(uTo, 1.0)).xyz, m = mix(a, b, along),
       side = normalize(cross(b - a, m));
     gl_Position = projectionMatrix * vec4(m + side * (uv.y - 0.5) * (12.0 + 7.0 * age), 1.0);`,
    `float along = vUv.x * min(1.0, uT / FALL), age = max(0.0, uT - along * FALL), edge = abs(vUv.y - 0.5) * 2.0,
       body = smoothstep(1.0, 0.25, edge + 0.7 * (cloud(vec2(along * 46.0, vUv.y * 2.4 + uT * 0.12)) - 0.35)),
       hot = exp(-age * 2.6);
     vec3 c = mix(uSmoke, vec3(2.6, 1.1, 0.3), hot);
     gl_FragColor = vec4(c, body * (0.75 * exp(-age * 0.13)) * smoothstep(0.0, 0.12, along));`,
    THREE.NormalBlending,
    2,
    90,
  );
  // the ball itself and its glare
  sheet(
    `vec4 m = modelViewMatrix * vec4(mix(uFrom, uTo, fallen), 1.0);
     m.xy += (uv - 0.5) * mix(${metres(size[0])}, ${metres(size[1])}, fallen);
     gl_Position = projectionMatrix * m;`,
    `float r = length(vUv - 0.5) * 2.0, lit = step(uT, FALL),
       core = smoothstep(0.17, 0.09, r + 0.05 * (n(vUv * 40.0 + uT * 9.0) - 0.5));
     gl_FragColor = vec4((vec3(1.0, 0.46, 0.13) * pow(max(0.0, 1.0 - r), 3.2) + vec3(3.0, 2.1, 1.0) * core) * lit, 1.0);`,
    THREE.AdditiveBlending,
    3,
  );
  // steam
  sheet(
    `float age = max(0.0, uT - FALL), grown = 1.0 - exp(-age * 0.22);
     vec4 m = modelViewMatrix * vec4(uTo, 1.0);
     m.xy += vec2((uv.x - 0.5) * ${metres(cloud[0])} * (0.25 + 0.75 * grown), uv.y * ${metres(cloud[1])} * (0.05 + 0.95 * grown));
     gl_Position = projectionMatrix * m;`,
    `float age = max(0.0, uT - FALL), wide = mix(0.34, 0.8, smoothstep(0.0, 0.75, vUv.y)),
       r = length(vec2((vUv.x - 0.5) * 2.0 / wide, max(0.0, vUv.y - 0.55) / 0.42)),
       puff = cloud(vec2(vUv.x * 5.0, vUv.y * 5.0 - age * 0.32)),
       body = smoothstep(0.62, 0.2, r - 0.75 * (puff - 0.25));
     vec3 c = uSteam * mix(0.42, 1.0, puff) + vec3(1.6, 0.7, 0.2) * exp(-age * 2.2);
     gl_FragColor = vec4(c, body * 0.85 * smoothstep(0.0, 0.5, age) * exp(-age * 0.03));`,
    THREE.NormalBlending,
    1,
  );
  group.name = 'Falling fire';
  return {
    group,
    update(t) {
      uniforms.uT.value = t;
    },
    dispose() {
      for (const mesh of group.children) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
