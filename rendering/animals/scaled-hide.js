/**
 * The scales of a great reptile, laid over any lit material: rounded plates packed unevenly, each a little proud of the crease round it
 * and of its own shade, larger along the body than across it. They are cut in the body as it stands at rest, so a neck that
 * bends or a leg that folds carries its scales with it. An old carcass shows its ribs under them. One material draws both hide
 * and bare skin: a skin has its scales shallow and small. Units are metres.
 *
 * ```js
 * const hide = scaledHide(new THREE.MeshStandardMaterial({ color: 0x4a5a3a }));
 * const body = new THREE.Mesh(restHide(new THREE.SphereGeometry(1, 24, 16)), hide);
 * ```
 *
 * @level matter
 * @need scales on the skin of a dragon, a crocodile or a snake
 * @module
 */
import * as THREE from 'three';

/** Default hide. Every entry is one a caller may give. */
export const SCALED_HIDE = Object.freeze({
  scale: 0.16, // across a scale
  long: 1.5, // how many times longer than broad, along the body (its rest z)
  raise: 0.014, // how far a scale stands out of the crease round it
  crease: 0.3, // how much light a crease keeps
  vary: 0.4, // how far a scale's shade may lie from its neighbour's
  ribs: 0, // depth of the hollows between the ribs; 0 is a body in flesh
  ribSpacing: 0.62, // from rib to rib along the body
  ribFrom: -1, // where along the body the ribs begin
  ribTo: 1, // and where they end
});

// Where faces shrink to a point (the wrist a wing's skin is gathered to), the point has no normal, and light worked out from none
// spoils the whole face: it takes the mean of the corners it shares faces with.
function lendNormals({ index, attributes: { position, normal } }) {
  const bare = i => Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) < 1e-6,
    lent = new Map(),
    corners = index ? index.count : position.count;
  for (let k = 0; k + 2 < corners; k += 3) {
    const face = [0, 1, 2].map(j => (index ? index.getX(k + j) : k + j));
    for (const i of face) {
      if (!bare(i)) continue;
      const sum = lent.get(i) ?? lent.set(i, [0, 0, 0]).get(i);
      for (const j of face) {
        sum[0] += normal.getX(j);
        sum[1] += normal.getY(j);
        sum[2] += normal.getZ(j);
      }
    }
  }
  for (const [i, [x, y, z]] of lent) {
    const length = Math.hypot(x, y, z);
    if (length > 1e-6) normal.setXYZ(i, x / length, y / length, z / length);
    else normal.setXYZ(i, 0, 1, 0); // a face of no size is never seen
  }
}

/**
 * Tells a posed or skinned geometry where its vertices lie at rest, for its scales to be cut there.
 * @param {THREE.BufferGeometry} geometry - The geometry to draw; its vertices in the same order as `rest`'s.
 * @param {THREE.BufferGeometry} [rest=geometry] - The body at rest.
 * @param {(i: number) => boolean} [bare] Whether a point, told by its number, has no scales: the skin of a wing.
 * @returns {THREE.BufferGeometry} `geometry`; a point of either without a normal is lent its neighbours'.
 */
export function restHide(geometry, rest = geometry, bare = null) {
  const { position, normal } = rest.attributes;
  if (position.count !== geometry.attributes.position.count) throw new Error('A hide at rest needs the vertices of the hide drawn');
  lendNormals(rest);
  if (rest !== geometry) lendNormals(geometry);
  geometry.setAttribute('hideAt', new THREE.BufferAttribute(Float32Array.from(position.array), 3));
  // which way the skin faces is told by the direction alone; how long it is says whether it is scaled there
  const out = new Float32Array(normal.count * 3);
  for (let i = 0; i < normal.count; i++) {
    const long = bare?.(i) ? 0.1 : 1;
    out.set([normal.getX(i) * long, normal.getY(i) * long, normal.getZ(i) * long], i * 3);
  }
  geometry.setAttribute('hideOut', new THREE.BufferAttribute(out, 3));
  return geometry;
}

const PARS = /* glsl */ `
varying vec3 vHideAt, vHideOut;
float hideRise = 0.0;
vec2 hideCell(vec2 c) { return fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453); }`;

const RIBS = /* glsl */ `
  float along = vHideAt.z + 0.35 * vHideAt.y,
    side = smoothstep(0.25, 0.75, out3.x) * smoothstep(HIDE_RIB_FROM, HIDE_RIB_FROM + 0.6, vHideAt.z) * (1.0 - smoothstep(HIDE_RIB_TO - 0.6, HIDE_RIB_TO, vHideAt.z)),
    rib = 0.5 + 0.5 * cos(6.2831853 * along / HIDE_RIB_SPACING);
  hideRise += HIDE_RIBS * rib * side;
  diffuseColor.rgb *= 1.0 - 0.55 * side * (1.0 - rib) * (1.0 - rib);`;
const SURFACE = /* glsl */ `#include <color_fragment>
{
  // the scales lie on the face the body turns outwards there: its flank, its back or its front
  vec3 out3 = abs(vHideOut);
  bool flank = out3.x >= out3.y && out3.x >= out3.z, front = !flank && out3.z > out3.y;
  vec2 at = (flank ? vHideAt.yz : front ? vHideAt.xy : vHideAt.xz) / vec2(HIDE_SCALE, HIDE_SCALE * HIDE_LONG);
  vec2 wide = fwidth(at);
  float fine = (1.0 - smoothstep(0.22, 0.7, max(wide.x, wide.y))) * smoothstep(0.2, 0.7, length(vHideOut));
  at.x += 0.5 * mod(floor(at.y), 2.0);
  vec2 home = floor(at), in2 = at - home, cell = home;
  float near = 9.0, next = 9.0;
  for (int j = -1; j <= 1; j++)
    for (int i = -1; i <= 1; i++) {
      vec2 c = vec2(float(i), float(j)), to = c + 0.5 + 0.68 * (hideCell(home + c) - 0.5) - in2;
      float d = dot(to, to);
      if (d < near) { next = near; near = d; cell = home + c; }
      else next = min(next, d);
    }
  float edge = sqrt(next) - sqrt(near), plate = smoothstep(0.02, 0.32, edge), shade = hideCell(cell + 17.0).x - 0.5;
  // a scale's hinder edge is worn paler than its root
  float tone = mix(HIDE_CREASE, 1.0, plate) * (1.0 + HIDE_VARY * shade) * (0.88 + 0.24 * plate * in2.y);
  diffuseColor.rgb *= mix(0.86, tone, fine);
  hideRise = HIDE_RAISE * plate * fine;`; // left open: the ribs come after, inside the same block

const RELIEF = /* glsl */ `#include <normal_fragment_maps>
{
  vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
  float hx = dFdx(hideRise), hy = dFdy(hideRise);
  vec3 r1 = cross(py, normal), r2 = cross(normal, px);
  float det = dot(px, r1);
  normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2));
}`;

/**
 * Lays scales over a material. The geometry it draws needs {@link restHide}'s attributes.
 * @template {THREE.Material} M
 * @param {M} material - Changed in place: a built-in lit material, or one that keeps its `color_fragment` and
 *   `normal_fragment_maps` includes.
 * @param {Partial<typeof SCALED_HIDE>} [options]
 * @returns {M}
 */
export function scaledHide(material, options = {}) {
  const settings = { ...SCALED_HIDE, ...options },
    before = material.onBeforeCompile,
    key = material.customProgramCacheKey.bind(material),
    defines = {
      HIDE_SCALE: settings.scale,
      HIDE_LONG: settings.long,
      HIDE_RAISE: settings.raise,
      HIDE_CREASE: settings.crease,
      HIDE_VARY: settings.vary,
      HIDE_RIBS: settings.ribs,
      HIDE_RIB_SPACING: settings.ribSpacing,
      HIDE_RIB_FROM: settings.ribFrom,
      HIDE_RIB_TO: settings.ribTo,
    },
    told = Object.entries(defines)
      .map(([name, value]) => `#define ${name} ${value.toFixed(5)}`)
      .join('\n'),
    own = 'scaled-hide:' + Object.values(settings).join();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 hideAt, hideOut;\nvarying vec3 vHideAt, vHideOut;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHideAt = hideAt; vHideOut = hideOut;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + told + PARS)
      .replace('#include <color_fragment>', SURFACE + (settings.ribs > 0 ? RIBS : '') + '\n}')
      .replace('#include <normal_fragment_maps>', RELIEF);
  };
  material.customProgramCacheKey = () => key() + own;
  return material;
}
