/**
 * Street lamps by the hundred, instanced: a post of iron with a lantern on it (a floor and a rim under its cap, four bars between them
 * and the burner), the mantle glowing in each lantern, its sooty panes, and the points of light that carry the lamps' glow into the
 * distance. By day the mantles are ash and the panes dark glass; by night (a uniform from 0 to 1) they glow.
 *
 * ```js
 * const lamps = createStreetLamps({
 *   ...{ lamps: [{ x: 0, y: 4, z: 0 }, { x: 18, y: 4, z: 0 }], color: new THREE.Color(1, 0.74, 0.44), pointScale: { value: 600 } },
 *   uniforms: { night: { value: 1 }, time: { value: 0 }, sky: { value: new THREE.Color(0.1, 0.12, 0.2) } },
 *   ...{ shapes: createUnitShapes(), postMaterial: material },
 * });
 * scene.add(lamps.posts, lamps.mantles, lamps.panes, lamps.points);
 * ```
 *
 * @level place
 * @need street lamps by the hundred that light up at dusk
 * @module
 */

import * as THREE from 'three';
import { GB } from '../../geometry/builder/builder.js';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { indexParts } from '../../geometry/meshes/index-parts.js';
import { whiteInstanceColor } from '../../geometry/builder/instance-color.js';
import { C, TRS } from '../../geometry/builder/primitives.js';
import { litShare } from '../../math/light/lit-share.js';
import { sstep, TAU } from '../../math/numbers/scalar.js';
import { createLightPoints } from '../light/light-points.js';
import { falloffAt, pixelTexture } from '../gpu/textures.js';

/** The iron of a lamp's post and lantern, and its burner. */
export const LAMP_IRON = { post: 0x1b1f20, burner: 0x2a2622 };

/**
 * The mantle in each lantern: a sock of ash over the burner, glowing in the flame's colour where it burns in it and blue at its
 * neck. Metres above the lantern's light point, and the panes' own height of its middle (their geometry runs 0..0.44 up).
 */
export const MANTLE = { base: -0.17, height: 0.178, burner: 0.13, paneY: 0.24 };
const MANTLE_THREADS = 36, // threads round the sock, crossing on the bias
  MANTLE_R = 0.04; // metres: the sock's mean radius, so its weave is square
/**
 * The ash mantle of a gas lamp: a small dome that glows white in the flame.
 *
 * @returns {THREE.LatheGeometry} The dome, metres, its foot at the origin.
 */
function mantleGeometry() {
  const profile = [
    [0.012, 0],
    [0.03, 0.02],
    [0.041, 0.065],
    [0.044, 0.11],
    [0.037, 0.15],
    [0.02, 0.171],
    [0, MANTLE.height],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(profile, 10);
}
// Drawn as light, not lit: by day the ash of an unlit mantle, by night its glow, brightest where it faces the eye and in its
// body, with the blue of the flame at its neck, steady but for a faint flutter.
function mantleMaterial(flame, uniforms) {
  return new THREE.ShaderMaterial({
    fog: false,
    uniforms: { uNight: uniforms.night, uTime: uniforms.time, uCol: { value: flame.clone() } },
    vertexShader: `/* glsl */ varying vec3 vN, vV, vP; varying float vY, vS;
      void main(){ vP = position; vY = position.y / ${MANTLE.height.toFixed(3)}; vS = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = -mv.xyz;
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `/* glsl */ uniform float uNight, uTime; uniform vec3 uCol; varying vec3 vN, vV, vP; varying float vY, vS;
      void main(){ float face = abs(dot(normalize(vN), normalize(vV))), body = smoothstep(0.0, 0.35, vY) * (1.0 - 0.35 * smoothstep(0.75, 1.0, vY));
        float fl = 0.96 + 0.04 * sin(uTime * 11.0 + vS * 40.0 + vY * 6.0);
        // the woven sock: threads crossing on the bias; faded before they get finer than a pixel
        float turn = atan(vP.z, vP.x) * ${MANTLE_THREADS.toFixed(1)}, up = vP.y * ${(MANTLE_THREADS / MANTLE_R).toFixed(1)};
        float pitch = length(fwidth(vP)) * ${(MANTLE_THREADS / MANTLE_R).toFixed(1)}, weave = sin(turn + up) * sin(turn - up);
        float woven = mix(1.0, 0.72 + 0.4 * (0.5 + 0.5 * weave), 1.0 - smoothstep(0.5, 1.4, pitch));
        // bright enough to read as light, kept mostly under the bloom's threshold so the sock and its blue neck are seen, not a white blur
        vec3 glow = mix(mix(uCol, vec3(0.35, 0.75, 1.0), 0.4), vec3(1.0), 0.15 * body * face) * (0.45 + 1.0 * body) * (0.45 + 0.55 * face) * fl * woven;
        glow = mix(vec3(0.12, 0.4, 1.0) * 1.5, glow, smoothstep(0.1, 0.4, vY)); // the flame's blue at the neck
        vec3 ash = vec3(0.5, 0.5, 0.47) * (0.3 + 0.4 * face) * woven;
        gl_FragColor = vec4(mix(ash, glow, uNight), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
// The panes of a lantern: sooty glass the mantle is seen through, catching its light round the mantle's height and the sky's
// along its edges.
function paneMaterial(FLAME, uniforms) {
  const paneMat = new THREE.ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uNight: uniforms.night, uTime: uniforms.time, uSky: uniforms.sky, uCol: { value: FLAME.clone() } },
    vertexShader: `/* glsl */ varying vec3 vP, vN, vV; varying float vS;
      void main(){ vP = position; vS = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23; vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `/* glsl */ uniform float uNight, uTime; uniform vec3 uCol, uSky; varying vec3 vP, vN, vV; varying float vS;
      void main(){ float m = exp(-pow((vP.y - ${MANTLE.paneY.toFixed(3)}) * 5.0, 2.0)), fl = 0.95 + 0.05 * sin(uTime * 9.0 + vS * 40.0);
        float edge = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0), a = 0.16 + 0.5 * edge;
        vec3 glow = mix(uCol, vec3(1.0), 0.2 + 0.2 * m) * uNight * (0.04 + 0.3 * m) * fl;
        gl_FragColor = vec4(glow + (vec3(0.05, 0.055, 0.05) + uSky * edge * 0.8) * a, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return paneMat;
}

/**
 * A town's street lamps.
 *
 * @param {object} options
 * @param {{ x: number, y: number, z: number }[]} options.lamps - Each lamp's light point, in metres (its post stands 3.5 m under it).
 * @param {import('three').Color} options.color - The flame's colour.
 * @param {{ night: { value: number }, time: { value: number }, sky: { value: import('three').Color } }} options.uniforms - How dark it is
 * (0 to 1), the clock in seconds, and the sky's colour the panes catch along their edges.
 * @param {{ value: number }} options.pointScale - Pixels a one-metre point covers one metre away (`createLightPoints`).
 * @param {object} options.shapes - The world's unit shapes (`cyl6`, `cone6`, `box`).
 * @param {import('three').Material} options.postMaterial - The posts' material (vertex coloured).
 * @param {(i: number) => number} [options.seed] - Each lamp's flutter, 0 to 1.
 * @param {object} [options.points] - More options of the points of light (`createLightPoints`).
 * @param {object} [options.iron] - The posts' colours ({@link LAMP_IRON}).
 * @param {(mesh: THREE.InstancedMesh) => void} [options.tinted] - Called with each mesh whose copies have a colour each.
 * @returns {{ posts: import('three').InstancedMesh, mantles: import('three').InstancedMesh, panes: import('three').InstancedMesh,
 * points: import('three').Object3D }} The lamps' meshes, to be added to the scene.
 */
export function createStreetLamps({
  lamps,
  color: FLAME,
  uniforms,
  pointScale,
  shapes: shapes,
  postMaterial,
  seed = i => (i * 0.618034) % 1,
  points: more = {},
  iron = LAMP_IRON,
  tinted = false,
}) {
  const n = lamps.length;
  const post = new GB();
  post.add(shapes.cyl6, C(iron.post), TRS(0, 0, 0, 0.22, 3.3, 0.22));
  post.add(shapes.cyl6, C(iron.post), TRS(0, 0, 0, 0.5, 0.3, 0.5));
  post.add(shapes.cone6, C(iron.post), TRS(0, 3.8, 0, 0.7, 0.35, 0.7));
  post.add(shapes.cyl6, C(iron.post), TRS(0, 3.22, 0, 0.42, 0.08, 0.42));
  post.add(shapes.cyl6, C(iron.post), TRS(0, 3.72, 0, 0.5, 0.08, 0.5)); // the lantern: a floor and a rim under the cap,
  for (let k = 0; k < 4; k++) {
    const a = (k * TAU) / 4 + TAU / 8;
    post.add(shapes.box, C(iron.post), TRS(Math.cos(a) * 0.19, 3.28, Math.sin(a) * 0.19, 0.035, 0.46, 0.035));
  } // four bars between them,
  post.add(shapes.cyl6, C(iron.burner), TRS(0, 3.3, 0, 0.045, MANTLE.burner, 0.045)); // and the burner the mantle sits on
  const posts = new THREE.InstancedMesh(geometryOf(indexParts(post.flatten().parts(!post.wide))), postMaterial, n);
  if (tinted) whiteInstanceColor(posts);
  const pos = new Float32Array(n * 3),
    seeds = new Float32Array(n);
  const mantles = new THREE.InstancedMesh(mantleGeometry(), mantleMaterial(FLAME, uniforms), n);
  for (let i = 0; i < n; i++) {
    const lamp = lamps[i],
      gy = lamp.y - 3.5;
    posts.setMatrixAt(i, TRS(lamp.x, gy - 0.1, lamp.z));
    pos[i * 3] = lamp.x;
    pos[i * 3 + 1] = lamp.y + MANTLE.base + MANTLE.height / 2;
    mantles.setMatrixAt(i, TRS(lamp.x, lamp.y + MANTLE.base, lamp.z));
    pos[i * 3 + 2] = lamp.z;
    seeds[i] = seed(i);
  }
  const panes = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.17, 0.15, 0.44, 4, 1, true).rotateY(TAU / 8).translate(0, 0.22, 0),
    paneMaterial(FLAME, uniforms),
    n,
  );
  for (let i = 0; i < n; i++) {
    const l = lamps[i];
    panes.setMatrixAt(i, TRS(l.x, l.y - 0.32, l.z));
  }
  panes.matrixAutoUpdate = mantles.matrixAutoUpdate = false;
  panes.computeBoundingSphere();
  panes.computeBoundingBox();
  mantles.computeBoundingSphere();
  mantles.computeBoundingBox();
  posts.castShadow = true;
  posts.matrixAutoUpdate = false;
  posts.computeBoundingSphere();
  if (posts.geometry.boundingBox || posts.geometry.attributes?.position?.array) posts.computeBoundingBox();
  const points = createLightPoints({
    positions: pos,
    seeds,
    color: FLAME,
    intensity: uniforms.night,
    time: uniforms.time,
    pointScale,
    emitterDiameter: MANTLE.height,
    haloDiameter: 5.5,
    daytime: 0.1,
    variation: 0.06,
    distantGain: 4.5,
    ...more,
  });
  points.renderOrder = 8;
  return { posts, mantles, panes, points };
}

/** Default radial alpha falloff for a distant city sky-glow dome sprite: `[radius share, opacity]`. */
export const CITY_GLOW_FALLOFF = [
  [0, 1],
  [0.4, 0.35],
  [1, 0],
];

/**
 * Builds an additive distant sky-glow dome sprite positioned above a lit town so its night glow reads from afar.
 * @param {object} options
 * @param {THREE.Color | number} options.color - Glow tint colour.
 * @param {[number, number]} [options.size=[640, 300]] - Sprite width and height in metres.
 * @param {[number, number, number]} [options.position=[0, 78, 0]] - World position `[x, y, z]` in metres.
 * @param {number} [options.resolution=128] - Procedural texture side length in pixels.
 * @param {number} [options.middle=78/128] - Vertical centre share (`0..1`) where the dome is brightest.
 * @param {number[][]} [options.falloff=CITY_GLOW_FALLOFF] - Radial opacity falloff stops.
 * @param {number} [options.renderOrder=7] - Render order for the additive sprite.
 * @returns {THREE.Sprite} Configured glow sprite starting at opacity 0.
 */
export function createCityGlow({
  color,
  size = [640, 300],
  position = [0, 78, 0],
  resolution = 128,
  middle = 78 / 128,
  falloff = CITY_GLOW_FALLOFF,
  renderOrder = 7,
}) {
  const dome = pixelTexture(
    resolution,
    (u, v, out) => {
      out[0] = out[1] = out[2] = 255;
      out[3] = 255 * falloffAt(falloff, (Math.hypot(u - 0.5, v - middle) * resolution - 2) / (resolution / 2 - 4));
    },
    { clamp: true },
  );
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: dome,
      color,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      transparent: true,
      opacity: 0,
    }),
  );
  sprite.scale.set(size[0], size[1], 1);
  sprite.position.set(position[0], position[1], position[2]);
  sprite.renderOrder = renderOrder;
  return sprite;
}

/**
 * Creates a zero-allocation per-frame controller for street-lamp night uniforms, distant city glow fade, wall-wash
 * visibility and near-lamp mesh culling.
 * @param {object} options
 * @param {{ night: { value: number }, litShare: { value: number }, time: { value: number }, sky: { value: THREE.Color } }} options.uniforms - Shared night/window/clock/sky shader uniforms.
 * @param {THREE.Camera} options.camera - Active viewer camera.
 * @param {{ x: number, z: number }} options.center - Town centre `[x, z]` in metres for distance culling and glow fade.
 * @param {{ glow?: THREE.Sprite | null, posts?: THREE.Object3D | null, panes?: THREE.Object3D | null, mantles?: THREE.Object3D | null, wallWash?: { visible: boolean } | null }} options.lamps - Lamp object holder (fields may be populated lazily after build).
 * @param {number} [options.skyScale=0.55] - Horizon colour multiplier fed into `uniforms.sky`.
 * @param {[number, number]} [options.nightRange=[0.12, 0.75]] - Smoothstep input range converting `night + dusk * duskWeight` into `uniforms.night`.
 * @param {number} [options.duskWeight=0.35] - Contribution of dusk to the lamp night factor.
 * @param {number} [options.glowPeak=0.42] - Maximum opacity of the distant city glow sprite at full night.
 * @param {[number, number]} [options.glowFade=[240, 600]] - Distance range in metres over which the city glow fades in.
 * @param {number} [options.nearRange=420] - Distance in metres within which lamp posts, panes and mantles stay visible.
 * @returns {(night: number, dusk: number, time: number, elapsed: number, horizon: THREE.Color) => number} Zero-allocation per-frame updater returning the computed night factor in `[0, 1]`.
 */
export function createStreetLampNight({
  uniforms,
  camera,
  center,
  lamps,
  skyScale = 0.55,
  nightRange = [0.12, 0.75],
  duskWeight = 0.35,
  glowPeak = 0.42,
  glowFade = [240, 600],
  nearRange = 420,
}) {
  return function updateStreetLampNight(night, dusk, time, elapsed, horizon) {
    const nightLevel = sstep(nightRange[0], nightRange[1], night + dusk * duskWeight);
    uniforms.night.value = nightLevel;
    uniforms.litShare.value = litShare(nightLevel, time);
    uniforms.time.value = elapsed;
    uniforms.sky.value.copy(horizon).multiplyScalar(skyScale);
    if (lamps.wallWash) lamps.wallWash.visible = nightLevel > 0;
    if (lamps.glow) {
      const distance = Math.hypot(camera.position.x - center.x, camera.position.z - center.z);
      lamps.glow.material.opacity = nightLevel * glowPeak * sstep(glowFade[0], glowFade[1], distance);
      lamps.glow.visible = lamps.glow.material.opacity > 0;
      lamps.posts.visible = lamps.panes.visible = lamps.mantles.visible = distance < nearRange;
    }
    return nightLevel;
  };
}
