/**
 * The graphics pipelines of what a world shows later, built behind its loading bar. A set raised as the visitor nears it draws
 * some materials in vertex layouts, blends or passes that nothing drew before, and the driver builds each such pipeline at its
 * first draw, 50 to 130 ms on a first visit, in the frame the set appears. Here each is drawn once beforehand, by a triangle with
 * no area laid out as the set's builder lays out its parts.
 *
 * A table lists them, one row a pipeline: `[() => material, () => geometry, options]`, made only when the table is drawn, once
 * the shared materials exist, with `createPackedMaterialWarmer`'s options.
 *
 * ```js
 * const early = new THREE.Mesh(standInGeometry('kit'), standInMaterial({ vc: true })); // the layout of a house's walls, and what draws them
 * ```
 *
 * @level place
 * @need no hitch when something is shown for the first time: its shader is built before
 * @module
 */
import * as THREE from 'three';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { createPackedMaterialWarmer } from './settlement-quarter-warm.js';

// One stand-in is shown each this many milliseconds, so the driver builds the pipelines one at a time through the waits a load
// already has (workers, fetches, decodes) rather than all at the bar's end, where each would add to the load.
const DRIP_MS = 60;

// The layouts builders' parts are made in (geometry/meshes/geometry-view.js): the arrays of the normals and the colours, and their width.
const LAYOUTS = {
  kit: [Int8Array, Uint8Array, 3], // bytes for both
  padded: [Int8Array, Uint8Array, 4], // the same, four to a vertex: houses and ground
  floats: [Float32Array, Float32Array, 3],
  plain: [Float32Array, null, 3], // no colour
  bare: [null, null, 3], // positions alone: a sheet of water
  glow: [null, Float32Array, 3], // positions and colours: embers
};

/**
 * A triangle with no area in a builder's layout.
 * @param {'kit' | 'padded' | 'floats' | 'plain' | 'bare' | 'glow'} layout The arrays of its normals and colours.
 * @param {{ tag?: boolean, uv?: boolean, welded?: boolean, vertex?: Record<string, number>, instance?: Record<string, number> }} [extra]
 *   `tag`: the kit's garment tag; `uv`: texture coordinates; `welded`: the colours three bytes of a row of four, as a welded body
 *   lays them (with `padded`); `vertex`, `instance`: the sizes of other attributes a vertex or an instance has.
 * @returns {THREE.BufferGeometry}
 */
export function standInGeometry(layout, { tag = false, uv = false, welded = false, vertex = {}, instance = {} } = {}) {
  const [Normal, Colour, width] = LAYOUTS[layout],
    parts = { position: new Float32Array(9) };
  if (Normal) parts.normal = new Normal(width * 3);
  if (Colour) parts.color = new Colour(width * 3);
  if (tag) parts.aTag = new Float32Array(3);
  const geometry = geometryOf(parts);
  if (welded)
    geometry.setAttribute('color', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Uint8Array(12), 4), 3, 0, true));
  if (uv) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(6, 2));
  for (const [name, size] of Object.entries(vertex)) geometry.setAttribute(name, new THREE.Float32BufferAttribute(3 * size, size));
  for (const [name, size] of Object.entries(instance))
    geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(size), size));
  return geometry;
}

const made = new Map();
/**
 * Three.js's own standard material as a set makes it for itself. A program is shared by every material of the same make, so one
 * of each make stands for them all.
 * @param {{ vc?: boolean, double?: boolean, blend?: boolean }} [make] `vc`: draws the vertices' colours; `double`: both faces;
 *   `blend`: in the transparent pass.
 * @returns {THREE.MeshStandardMaterial}
 */
export function standInMaterial({ vc = false, double = false, blend = false } = {}) {
  const key = `${vc}${double}${blend}`;
  if (!made.has(key))
    made.set(
      key,
      new THREE.MeshStandardMaterial({ vertexColors: vc, side: double ? THREE.DoubleSide : THREE.FrontSide, transparent: blend }),
    );
  return made.get(key);
}

/**
 * Makes a function that draws a table's stand-ins in a group, one at a time while the loading bar is up. Those not shown by the
 * time the bar goes are left: the set builds them as it is raised.
 * @param {{ loading: () => boolean, onShown?: () => void }} options `onShown`: told as each is shown.
 * @returns {(group: THREE.Object3D, table: Array<[Function, Function, object?]>) => (material: THREE.Material, options: object) => void}
 *   Gives the group's own warmer, for a pipeline of another make.
 */
export function createTableWarmer({ loading, onShown = () => {} }) {
  return (group, table) => {
    const warmer = createPackedMaterialWarmer({ loading }),
      waiting = [];
    let timer = 0;
    const drip = () => {
      if (!loading() || !waiting.length) {
        clearInterval(timer);
        timer = 0;
        return;
      }
      waiting.shift().visible = true;
      onShown();
    };
    const warm = (material, options) => {
      const before = group.children.length;
      warmer(group, material, options);
      for (let i = before; i < group.children.length; i++) {
        group.children[i].visible = false;
        waiting.push(group.children[i]);
      }
      timer ||= setInterval(drip, DRIP_MS);
    };
    for (const [material, geometry, options] of table) warm(material(), { geometry: geometry(), ...options });
    return warm;
  };
}

/**
 * Draws a table's stand-ins once and now, hidden, for a set about to be raised behind a scene's curtain.
 * @param {Array<[Function, Function, object?]>} table
 * @param {object} options
 * @param {THREE.Object3D} options.parent A group of the drawn world, whose lights the stand-ins are drawn in.
 * @param {(holder: THREE.Group) => any} options.draw Compiles and draws the group's meshes into a pixel, and resolves once the card
 *   has passed them.
 * @returns {Promise<void>}
 */
export async function drawTableOnce(table, { parent, draw }) {
  const holder = new THREE.Group(),
    warmer = createPackedMaterialWarmer();
  holder.visible = false;
  parent.add(holder);
  for (const [material, geometry, options] of table) warmer(holder, material(), { geometry: geometry(), ...options });
  await draw(holder);
  holder.removeFromParent();
  holder.traverse(object => object.geometry?.dispose());
}
