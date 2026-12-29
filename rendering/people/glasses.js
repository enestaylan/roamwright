/**
 * Glasses whose lenses are looked through: the engine's part (geometry/people/glasses-part.js) with a frame that shines, metal that is polished and tinted glass
 * that colours what is behind it, mirrors the sky faintly and throws a thinner shadow than its frame.
 *
 * ```js
 * import { createPerson } from 'roamwright/rendering/people/person.js';
 * import { createGlasses, wearGlasses } from 'roamwright/rendering/people/glasses.js';
 *
 * const pair = createGlasses({ tint: 0xc8641e, tintAbove: 0x6a3a1c, inlay: 0xd0d4d8 });
 * scene.add(pair.group);
 * const reader = createPerson({ age: 60 });
 * wearGlasses(reader, { frame: 0x141210 }); // or on a person of createPerson, fitted to their nose and ears
 * ```
 *
 * @level part
 * @need glasses with real lenses, on somebody's face or on a table
 * @module
 */
import * as THREE from 'three';
import { GeometryBuilder } from '../../geometry/builder/builder.js';
import { glasses } from '../../geometry/people/glasses-part.js';

let shared = null;
const mirrors = new Map();
// What a lens throws back, by how much of the light before it that is.
function mirrorOf(share) {
  if (!mirrors.has(share)) {
    const root = Math.sqrt(share),
      mirror = new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.03,
        ior: (1 + root) / (1 - root),
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      });
    mirror.color.setScalar(0.1); // the coloured glass itself is lit a little
    mirrors.set(share, mirror);
  }
  return mirrors.get(share);
}
// What every pair is drawn with, made for the first.
function materials() {
  if (shared) return shared;
  const frame = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.5,
      specularIntensity: 0.3,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
    }),
    metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 1 }),
    // what is seen through the lens takes its colour; what the lens throws back is laid over that
    tint = new THREE.MeshBasicMaterial({
      vertexColors: true,
      blending: THREE.MultiplyBlending,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    }),
    shade = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  // most of the light goes through: of four points of its shadow three are left out, and the shadow's soft edge evens them
  shade.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',
      '#include <clipping_planes_fragment>\n if (mod(floor(gl_FragCoord.x), 2.0) + mod(floor(gl_FragCoord.y), 2.0) > 0.5) discard;',
    );
  };
  shade.customProgramCacheKey = () => 'thin shade of a lens';
  shared = { frame, metal, tint, shade };
  return shared;
}

/**
 * Makes a pair.
 *
 * @param {object} [options] As the part `glasses` takes them: `lens`, `bridge`, `square`, `raise`, `rim`, `heavy`, `frame`, `inlay`, `tint`, `tintAbove`, `wrap`, `ears`, `hook` …, and
 *   `mirror`, how much of the light before a lens it throws back: 0.045 plain glass, up to 0.16 a coated one
 * @returns {{ group: THREE.Group, joints: object, dispose: () => void }} The pair, resting with its bridge on the origin and looking along +z.
 */
export function createGlasses({ mirror = 0.045, ...options } = {}) {
  const into = { frame: new GeometryBuilder(), metal: new GeometryBuilder(), lens: new GeometryBuilder() },
    joints = glasses(into, options),
    { frame, metal, tint, shade } = materials(),
    group = new THREE.Group(),
    held = [],
    put = (geometry, material, order, casts) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.renderOrder = order;
      mesh.castShadow = casts;
      mesh.receiveShadow = !order;
      group.add(mesh);
      return mesh;
    };
  for (const [name, material] of [
    ['frame', frame],
    ['metal', metal],
  ]) {
    if (!into[name].count) continue;
    held.push(into[name].build());
    put(held.at(-1), material, 0, true);
  }
  if (into.lens.count) {
    held.push(into.lens.build());
    put(held.at(-1), tint, 1, true).customDepthMaterial = shade;
    put(held.at(-1), mirrorOf(mirror), 2, false);
  }
  group.name = 'glasses';
  return { group, joints, dispose: () => held.forEach(geometry => geometry.dispose()) };
}

/**
 * Puts a pair on somebody, fitted to their nose and ears.
 *
 * @param {import('./person.js').Person} person
 * @param {object} [options] As `createGlasses` takes them.
 * @returns {{ group: THREE.Group, joints: object, dispose: () => void }} The pair.
 */
export function wearGlasses(person, options = {}) {
  const { ears, hook } = person.parts.head.bridge,
    pair = createGlasses({ ears, hook, ...options });
  person.hang(pair.group, 'head.bridge');
  return pair;
}
