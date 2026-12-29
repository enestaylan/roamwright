/**
 * A sky of strange stars (`createStarSphere`): a sphere drawn round the viewer behind everything, with stars in two sizes, glowing
 * swirls of nebula, and optional suns and worlds drawn as discs in the same pass (no mesh per body): the night of an alien world,
 * a void between worlds, the sky seen through a hole in a warren.
 *
 * ```js
 * const sky = createStarSphere();
 * scene.add(sky.mesh);
 * sky.update(seconds);
 * ```
 *
 * @level part
 * @need a strange sky of stars, suns and clouds of light
 * @module
 */

import * as THREE from 'three';

/** Default look of a star sphere. Colours are linear RGB; values over 1 are light. */
export const STAR_SPHERE_DEFAULTS = Object.freeze({
  radius: 3000, // metres: keep it inside the camera's far plane
  base: Object.freeze([0.002, 0.002, 0.004]), // the colour of the dark between the stars
  starColor: Object.freeze([0.85, 0.9, 1.0]),
  starLight: 2.4, // how bright the brightest stars are
  stars: 0.012, // the share of the sky's cells that hold a small star
  bright: 0.0016, // the share that hold a large one
  starScale: 260, // cells across the sky for the small stars; the large ones take a fifth of it
  nebula: Object.freeze([Object.freeze([0.32, 0.1, 0.42]), Object.freeze([0.08, 0.26, 0.42])]), // the swirls' two colours
  nebulaLight: 0.55, // how bright the swirls are at their thickest
  nebulaScale: 1.8, // swirls across a unit of direction: larger is smaller swirls
  nebulaCover: 0.45, // how much of the sky the swirls fill (0 to 1)
  seed: 1,
  twinkle: 0.35, // how much the stars flicker (0 still)
});

/** The most suns and worlds one star sphere draws. */
export const MOST_SKY_BODIES = 8;

/**
 * A sun or a world on a star sphere.
 * @typedef {object} SkyBody
 * @property {number[]} direction - Where it stands from the viewer, [x, y, z] (any length).
 * @property {number} size - Its angular radius in radians.
 * @property {number[]} color - Its colour, linear RGB.
 * @property {number} [glow=0] - 1 for a sun (a burning disc and a halo), 0 for a world (lit on the side towards the first sun).
 */

/**
 * Packs suns and worlds into the arrays the star sphere's shader reads: per body, its unit direction and the cosine of its
 * angular radius, and its colour and glow. Pure: a worker or a test can run it.
 * @param {SkyBody[]} bodies - At most {@link MOST_SKY_BODIES}; more are left out.
 * @param {Float32Array} [where] - `MOST_SKY_BODIES * 4` floats of directions and sizes, filled in place.
 * @param {Float32Array} [looks] - `MOST_SKY_BODIES * 4` floats of colours and glows, filled in place.
 * @returns {{ count: number, where: Float32Array, looks: Float32Array, sun: number[] }} How many were packed, the arrays, and
 *   the unit direction of the first sun ([0, 1, 0] when there is none), which lights the worlds.
 */
export function packSkyBodies(bodies, where = new Float32Array(MOST_SKY_BODIES * 4), looks = new Float32Array(MOST_SKY_BODIES * 4)) {
  const count = Math.min(bodies.length, MOST_SKY_BODIES);
  let sun = null;
  where.fill(0);
  looks.fill(0);
  for (let i = 0; i < count; i++) {
    const body = bodies[i],
      [x, y, z] = body.direction,
      length = Math.hypot(x, y, z) || 1,
      glow = body.glow ?? 0;
    where[i * 4] = x / length;
    where[i * 4 + 1] = y / length;
    where[i * 4 + 2] = z / length;
    where[i * 4 + 3] = Math.cos(body.size);
    looks[i * 4] = body.color[0];
    looks[i * 4 + 1] = body.color[1];
    looks[i * 4 + 2] = body.color[2];
    looks[i * 4 + 3] = glow;
    if (!sun && glow > 0.5) sun = [x / length, y / length, z / length];
  }
  return { count, where, looks, sun: sun ?? [0, 1, 0] };
}

const vertexShader = /* glsl */ `
varying vec3 vDirection;
void main() {
  vDirection = position;
  // the sphere goes where the viewer goes, so its stars are at no distance at all
  vec4 world = vec4(position + cameraPosition, 1.0);
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const fragmentShader = /* glsl */ `
#define MOST_BODIES ${MOST_SKY_BODIES}
uniform vec3 uBase, uStarColor, uNebulaA, uNebulaB, uSun;
uniform float uStarLight, uStars, uBright, uStarScale, uNebulaLight, uNebulaScale, uNebulaCover, uSeed, uTwinkle, uTime;
uniform int uCount;
uniform vec4 uWhere[MOST_BODIES], uLooks[MOST_BODIES];
varying vec3 vDirection;

float hash3(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419) + uSeed * 0.0137);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float fbm3(vec3 p) {
  float sum = 0.0, weight = 0.5;
  for (int i = 0; i < 3; i++) {
    sum += weight * noise3(p);
    p = p * 2.07 + vec3(3.1, 1.7, 5.3);
    weight *= 0.5;
  }
  return sum;
}
// One star per lit cell of a grid laid through the sky, at a point of its own inside the cell; fwidth keeps a star a pixel wide
// however far the grid is magnified, so none shimmers away to nothing.
float starField(vec3 direction, float scale, float share, float size) {
  vec3 p = direction * scale, cell = floor(p);
  float lit = hash3(cell + 11.0);
  if (lit > share) return 0.0;
  vec3 at = cell + 0.25 + 0.5 * vec3(hash3(cell + 3.0), hash3(cell + 5.0), hash3(cell + 7.0));
  float d = length(p - at), pixel = max(fwidth(p.x) + fwidth(p.y), 1e-4);
  float glint = 0.6 + 0.4 * sin(uTime * (1.3 + lit * 37.0) + lit * 91.0) * uTwinkle;
  return smoothstep(size + pixel, 0.0, d) * (0.35 + 0.65 * lit / share) * glint;
}
void main() {
  vec3 direction = normalize(vDirection);
  // the swirls: noise bent by noise, so its folds curl round each other
  vec3 q = direction * uNebulaScale;
  vec3 warp = vec3(fbm3(q + 1.3), fbm3(q + 7.1), fbm3(q + 4.4));
  float cloud = fbm3(q * 1.6 + warp * 1.9);
  float thick = smoothstep(1.0 - uNebulaCover, 1.0 - uNebulaCover * 0.35, cloud);
  vec3 colour = uBase + mix(uNebulaA, uNebulaB, smoothstep(0.35, 0.65, warp.x)) * thick * uNebulaLight;
  float stars = starField(direction, uStarScale, uStars, 0.08) + starField(direction, uStarScale * 0.2, uBright, 0.06) * 1.8;
  colour += uStarColor * stars * uStarLight * (1.0 - 0.5 * thick);
  for (int i = 0; i < MOST_BODIES; i++) {
    if (i >= uCount) break;
    vec3 toward = uWhere[i].xyz;
    float facing = dot(direction, toward), rim = uWhere[i].w, glow = uLooks[i].w;
    float across = clamp((1.0 - facing) / max(1.0 - rim, 1e-6), 0.0, 4.0); // 0 at its middle, 1 at its edge
    float disc = smoothstep(1.0, 0.94, across);
    if (glow > 0.5) {
      colour += uLooks[i].rgb * (disc * 3.5 + exp(-across * 1.6) * 0.9 * glow);
    } else {
      // a world lit on its side towards the sun: the side of the disc the sun's direction points to
      vec3 side = normalize(direction - toward * facing + 1e-6);
      float day = smoothstep(-0.35, 0.45, dot(side, normalize(uSun - toward * dot(uSun, toward) + 1e-6)) * sqrt(across));
      float limb = sqrt(max(0.0, 1.0 - across * across));
      colour = mix(colour, uLooks[i].rgb * (0.04 + 0.96 * day) * (0.45 + 0.55 * limb), disc);
    }
  }
  gl_FragColor = vec4(colour, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * The bodies' numbers as the shader is given them.
 * @param {ArrayLike<number>} packed - One of the arrays of {@link packSkyBodies}, four numbers a body.
 * @returns {THREE.Vector4[]}
 */
export const skyVectors = packed => Array.from({ length: MOST_SKY_BODIES }, (_, i) => new THREE.Vector4().fromArray(packed, i * 4));

/**
 * Creates a sky of strange stars round the viewer. Add its `mesh` to the scene; it draws first, behind everything, and needs no
 * update but the clock (`update(seconds)`) for its twinkling.
 *
 * @param {object} [options]
 * @param {number} [options.radius=STAR_SPHERE_DEFAULTS.radius] - Metres, inside the camera's far plane.
 * @param {number[]} [options.base] - The dark between the stars, linear RGB.
 * @param {number[]} [options.starColor] - The stars' colour, linear RGB.
 * @param {number} [options.starLight] - How bright the brightest stars are.
 * @param {number} [options.stars] - The share of the sky's cells that hold a small star.
 * @param {number} [options.bright] - The share that hold a large star.
 * @param {number} [options.starScale] - Cells across the sky for the small stars.
 * @param {number[][]} [options.nebula] - The swirls' two colours, linear RGB.
 * @param {number} [options.nebulaLight] - How bright the swirls are at their thickest (0 for none).
 * @param {number} [options.nebulaScale] - Larger is smaller swirls.
 * @param {number} [options.nebulaCover] - How much of the sky the swirls fill, 0 to 1.
 * @param {number} [options.seed] - Another seed makes another sky.
 * @param {number} [options.twinkle] - How much the stars flicker, 0 to 1.
 * @param {SkyBody[]} [options.bodies=[]] - Suns and worlds, at most {@link MOST_SKY_BODIES}.
 * @param {THREE.Object3D | null} [options.parent=null] - Where to add the mesh.
 * @returns {{ mesh: THREE.Mesh, material: THREE.ShaderMaterial, update: (seconds: number) => void, dispose: () => void }}
 */
export function createStarSphere(options = {}) {
  const look = { ...STAR_SPHERE_DEFAULTS, ...options },
    packed = packSkyBodies(options.bodies ?? []),
    vec3 = c => new THREE.Vector3(c[0], c[1], c[2]);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uBase: { value: vec3(look.base) },
      uStarColor: { value: vec3(look.starColor) },
      uNebulaA: { value: vec3(look.nebula[0]) },
      uNebulaB: { value: vec3(look.nebula[1]) },
      uSun: { value: vec3(packed.sun) },
      uStarLight: { value: look.starLight },
      uStars: { value: look.stars },
      uBright: { value: look.bright },
      uStarScale: { value: look.starScale },
      uNebulaLight: { value: look.nebulaLight },
      uNebulaScale: { value: look.nebulaScale },
      uNebulaCover: { value: look.nebulaCover },
      uSeed: { value: look.seed },
      uTwinkle: { value: look.twinkle },
      uTime: { value: 0 },
      uCount: { value: packed.count },
      uWhere: { value: skyVectors(packed.where) },
      uLooks: { value: skyVectors(packed.looks) },
    },
    vertexShader,
    fragmentShader,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const geometry = new THREE.SphereGeometry(look.radius, 48, 24),
    mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false; // it is always round the viewer, wherever its own origin lies
  mesh.renderOrder = -10; // drawn first, so everything else is drawn over it
  mesh.castShadow = mesh.receiveShadow = false;
  if (options.parent) options.parent.add(mesh);
  return {
    mesh,
    material,
    update: seconds => (material.uniforms.uTime.value = seconds),
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
