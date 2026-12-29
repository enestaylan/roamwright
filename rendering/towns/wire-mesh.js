/**
 * Mesh one sees through: the wire of a fence, a cage about bins, the net across a court. A wire is thinner than a pixel from a few metres on, so how much of each pixel it covers is worked out and
 * not sampled: from afar the mesh is an even haze and never a shimmer of dots.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildMeshFence } from 'roamwright/geometry/towns/mesh-fence.js';
 * import { createWireMesh } from 'roamwright/rendering/towns/wire-mesh.js';
 *
 * const faces = new CityFaces(),
 *   { panels } = buildMeshFence(faces, { line: [[0, 0], [36, 0], [36, 18], [0, 18]], closed: true }),
 *   cage = buildMeshFence(faces, { line: [[40, 0], [43, 0], [43, 2], [40, 2]], closed: true }).panels;
 * scene.add(createWireMesh(panels)); // chain link, galvanised
 * scene.add(createWireMesh(cage, { weave: 'square', cell: [0.05, 0.05], colour: 0x3f6b4a, uniforms }));
 * ```
 *
 * @level matter
 * @need chain link, a welded mesh, a court's net or any wire one sees through
 * @module
 */
import * as THREE from 'three';
import { checkOptions } from '../../runtime/kinds/check-options.js';
import { putUnderLamps } from '../light/lamp-light.js';

/** Metres and a colour, for {@link createWireMesh}. */
export const WIRE_MESH = Object.freeze({
  weave: 'diamond', // chain link's; or `square`, as of welded mesh and nets
  cell: Object.freeze([0.075, 0.075]), // of one mesh across and up
  wire: 0.0035, // how thick a wire is
  colour: 0x9aa09d,
  roughness: 0.55,
  metalness: 0.4,
  uniforms: null, // the lamps' (`cityUniforms`), which light it by night
});

// The share of a pixel that wires each one apart from the next cover: `at` in wires, `wide` a wire's own breadth, both in the same measure.
const COVER = /* glsl */ `
float wiresOver(float at, float wide, float seen) {
  float from = at - 0.5 * seen + 0.5 * wide, to = from + seen;
  return clamp(((floor(to) - floor(from)) * wide + min(fract(to), wide) - min(fract(from), wide)) / seen, 0.0, 1.0);
}`;

/**
 * The panels of a fence or a glasshouse as one body, with `aAlong`: metres along each and its height.
 * @param {import('../../geometry/towns/mesh-fence.js').MeshPanel[]} panels
 * @returns {THREE.BufferGeometry}
 */
export function panelGeometry(panels) {
  const position = new Float32Array(panels.length * 12),
    along = new Float32Array(panels.length * 8),
    index = new Uint32Array(panels.length * 6);
  panels.forEach(({ foot: [a, b], top: [c, d] }, i) => {
    position.set([...a, ...b, ...c, ...d], i * 12);
    const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
    along.set([0, a[1], long, b[1], 0, c[1], long, d[1]], i * 8);
    index.set([0, 1, 2, 2, 1, 3].map(corner => corner + i * 4), i * 6); // prettier-ignore
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('aAlong', new THREE.BufferAttribute(along, 2));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * @param {import('../../geometry/towns/mesh-fence.js').MeshPanel[]} panels
 * @param {Partial<typeof WIRE_MESH>} [options]
 * @returns {THREE.Mesh} One mesh of them all.
 */
export function createWireMesh(panels, options = {}) {
  checkOptions('createWireMesh', options, Object.keys(WIRE_MESH));
  const { weave, cell, wire, colour, roughness, metalness, uniforms } = { ...WIRE_MESH, ...options };
  if (weave !== 'diamond' && weave !== 'square')
    throw new TypeError(`createWireMesh: there is no weave "${weave}". It is diamond or square.`);
  const material = new THREE.MeshStandardMaterial({
      ...{ color: colour, roughness, metalness },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    isDiamond = weave === 'diamond',
    // the two ways its wires run, counted in wires, and how broad one is in that measure
    across = isDiamond ? 'vec2(vAlong.x / uCell.x + vAlong.y / uCell.y, vAlong.x / uCell.x - vAlong.y / uCell.y)' : 'vAlong / uCell',
    wide = isDiamond ? [0, 1].map(() => wire * Math.hypot(1 / cell[0], 1 / cell[1])) : [wire / cell[0], wire / cell[1]];
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uCell: { value: new THREE.Vector2(...cell) }, uWide: { value: new THREE.Vector2(...wide) } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aAlong; varying vec2 vAlong;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlong = aAlong;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vAlong; uniform vec2 uCell; uniform vec2 uWide;${COVER}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 atWire = ${across}, seenWires = max(fwidth(atWire), vec2(1e-4));
        diffuseColor.a = 1.0 - (1.0 - wiresOver(atWire.x, uWide.x, seenWires.x)) * (1.0 - wiresOver(atWire.y, uWide.y, seenWires.y));`,
      );
  };
  material.customProgramCacheKey = () => `wire-mesh:${weave}`;
  if (uniforms) putUnderLamps(material, uniforms);
  const mesh = new THREE.Mesh(panelGeometry(panels), material);
  mesh.receiveShadow = true;
  mesh.name = 'wire mesh';
  return mesh;
}
