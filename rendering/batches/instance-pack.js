/**
 * Packing chosen copies into one instanced mesh, as the batches of scattered things do (`cell-lod.js`, `packed-wood.js`): room for
 * them, their upload, the bounds a planar mirror judges them by, and the three ways the passes other than the eye's draw them:
 * the shade that falls into view, a mirror that draws only what its water shows, and the coarse passes that see a batch in
 * another form.
 *
 * ```js
 * const near = packedMesh(geometry, material, 200, true); // room for 200, each with a colour
 * copyInstance(copiesOf(near), 0, { matrices: new THREE.Matrix4().toArray(), colours: [1, 0.9, 0.8] }, 0);
 * ```
 *
 * @level part
 * @need only the copies that are near packed into one draw
 * @module
 */
import * as THREE from 'three';
import { intersectsSphere } from './cell-lod-frustum.js';
import { RENDER_LAYERS } from '../gpu/context.js';
import { growMirrorBounds } from '../mirrors/mirror-bounds.js';
import { shadowDepthFor } from '../materials/shadow-depth.js';

const SHADE_FALL = 30, // metres below a cell's foot its shade may still fall, on falling ground
  SHADE_FARTHEST = 4, // the near map's half widths past which nothing on the ground is taken to cast into it
  SHADE_LEAST_SIN = 0.15, // the lowest light a shade is followed along: under it, shades run out past the near map anyway
  LIGHT_FROM = 36; // metres from which a twig left out of the lighter wood is about a pixel wide on the finest screens

/**
 * Tells the card that the first copies of an instanced attribute have changed and are to be uploaded.
 *
 * @param {THREE.InstancedBufferAttribute} attribute - The matrices or colours.
 * @param {number} instances - How many copies, from the first.
 */
export function flagUpload(attribute, instances) {
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0, instances * attribute.itemSize);
  attribute.needsUpdate = true;
}

/**
 * Grows a dynamic instanced mesh's matrices, and colours where it has them; what they held is lost.
 *
 * @param {THREE.InstancedMesh} mesh - The mesh.
 * @param {number} needed - How many copies it must hold at least.
 */
export function ensureInstancedCapacity(mesh, needed) {
  if (needed <= mesh.instanceMatrix.count) return;
  const cap = Math.max(needed, mesh.instanceMatrix.count * 2);
  mesh.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16).setUsage(THREE.DynamicDrawUsage);
  if (mesh.instanceColor) {
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
  }
}

/**
 * An empty instanced mesh that copies are packed into: never culled whole, hidden while it holds none, and warmed all the same.
 *
 * @param {THREE.BufferGeometry} geometry - The model.
 * @param {THREE.Material} material - What it is drawn with.
 * @param {number} capacity - How many copies it has room for at first.
 * @param {boolean} hasColor - Whether each copy has a colour of its own.
 * @returns {THREE.InstancedMesh} The mesh, in no scene yet.
 */
export function packedMesh(geometry, material, capacity, hasColor) {
  const cap = Math.max(1, capacity),
    mesh = new THREE.InstancedMesh(geometry, material, cap);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  if (hasColor) mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  // Three sorts meshes of one material by their middles, which it would reckon once, from the copies of that moment: with this one
  // for all they are drawn in the order they were made, the finest and nearest form first
  mesh.boundingSphere = new THREE.Sphere();
  mesh.matrixAutoUpdate = false;
  mesh.count = 0;
  mesh.visible = false;
  mesh.userData.warmWhenEmpty = true;
  return mesh;
}

/**
 * An instanced mesh of shade alone, on `RENDER_LAYERS.shadowOnly`: the near sun's map draws it and nothing else sees it.
 *
 * @param {THREE.BufferGeometry} geometry - The model.
 * @param {THREE.Material} material - Its material, for the shape its shade is cut to.
 * @param {number} capacity - How many copies it has room for at first.
 * @returns {THREE.InstancedMesh} The mesh, in no scene yet.
 */
export function shadeMesh(geometry, material, capacity) {
  const mesh = packedMesh(geometry, material, capacity, false);
  mesh.layers.set(RENDER_LAYERS.shadowOnly);
  mesh.castShadow = true;
  mesh.userData.partShown = true;
  mesh.userData.aroundCount = 0; // the copies all round the eye: those whose shade falls into view come first (sky-occlusion.js)
  return mesh;
}

/**
 * Sends a mesh of shade the copies packed into it.
 *
 * @param {THREE.InstancedMesh} mesh - The mesh (`shadeMesh`).
 * @param {number} seen - How many of the first are drawn: those whose shade falls into view.
 * @param {number} around - How many it holds in all, for the passes that look from above.
 */
export function commitShade(mesh, seen, around) {
  mesh.count = seen;
  mesh.userData.aroundCount = around;
  mesh.visible = around > 0;
  if (around) flagUpload(mesh.instanceMatrix, around);
}

/**
 * Where copies stand and what they are tinted by, sixteen numbers and three to a copy.
 * @typedef {{ matrices: ArrayLike<number>, colours?: ArrayLike<number> | null }} Copies
 */

/**
 * The arrays a mesh draws its copies from. They are others after `ensureInstancedCapacity`.
 *
 * @param {THREE.InstancedMesh} mesh - The mesh.
 * @returns {Copies} Its own arrays, not a copy of them.
 */
export const copiesOf = mesh => ({ matrices: mesh.instanceMatrix.array, colours: mesh.instanceColor?.array ?? null });

/**
 * Writes one copy, with its colour where the target has colours.
 *
 * @param {Copies} target - Written to.
 * @param {number} to - The copy's place there.
 * @param {Copies & { plain?: number }} source - Read from; `plain` (0 to 1, by default 1) tints a copy where it has no colours.
 * @param {number} from - The copy's place there.
 */
export function copyInstance(target, to, source, from) {
  const { matrices, colours } = target;
  for (let e = 0; e < 16; e++) matrices[to * 16 + e] = source.matrices[from * 16 + e];
  if (!colours) return;
  for (let e = 0; e < 3; e++) colours[to * 3 + e] = source.colours ? source.colours[from * 3 + e] : (source.plain ?? 1);
}

/**
 * Sets a dynamic mesh's `mirrorBounds` sphere from the box its copies were gathered into (`growBounds`).
 *
 * @param {THREE.InstancedMesh} mesh - The mesh.
 */
export function commitMirrorBounds(mesh) {
  const bounds = mesh.userData?.mirrorBounds,
    box = mesh.userData?._box;
  if (!bounds || !box) return;
  if (!(mesh.count > 0 && box[1] >= box[0])) {
    bounds.radius = -1;
    return;
  }
  bounds.center.set((box[0] + box[1]) * 0.5, (box[2] + box[3]) * 0.5, (box[4] + box[5]) * 0.5);
  bounds.radius = Math.hypot(box[1] - bounds.center.x, box[3] - bounds.center.y, box[5] - bounds.center.z);
}

/**
 * Grows a mesh's gathered box by a sphere.
 *
 * @param {THREE.InstancedMesh} mesh - The mesh.
 * @param {number} x - The sphere's middle, metres, as `y` and `z`.
 * @param {number} y
 * @param {number} z
 * @param {number} r - Its radius, metres.
 */
export const growBounds = (mesh, x, y, z, r) => growMirrorBounds(mesh, x, y - r, z, r, r * 2);

/**
 * How far from the eye a model is drawn on its lighter wood.
 *
 * @param {number} lensScale - How many times the lens magnifies; one that widens counts as 1.
 * @returns {number} Metres past which it is.
 */
export const lightWoodFrom = lensScale => LIGHT_FROM * Math.max(1, lensScale);

/** @typedef {{ x: number, y: number, z: number }} Place */

/**
 * What the near sun's map can hold: its box stands square to the light, so under a low sun it covers far more of the ground along
 * the light than across it. All within its reach of the eye on the ground are held too, for the passes that look from above.
 *
 * @returns {{ outside: (x: number, y: number, z: number) => number, aim: Function }} `outside`: the metres by which a place lies
 *   outside of what is held, negative inside. `aim`: places the box, before each round of asking.
 */
export function createNearShade() {
  let range = 0,
    lit = false,
    eyeX = 0,
    eyeZ = 0,
    midX = 0,
    midY = 0,
    midZ = 0,
    acrossX = 0,
    acrossZ = 0,
    upX = 0,
    upY = 0,
    upZ = 0;
  function outside(x, y, z) {
    const round = Math.hypot(x - eyeX, z - eyeZ) - range;
    if (!lit || round <= 0) return round;
    const dx = x - midX,
      dy = y - midY,
      dz = z - midZ;
    if (dx * dx + dz * dz > (SHADE_FARTHEST * range) ** 2) return round;
    return Math.min(round, Math.max(Math.abs(dx * acrossX + dz * acrossZ), Math.abs(dx * upX + dy * upY + dz * upZ)) - range);
  }
  return {
    outside,
    /**
     * @param {number} reach - Half the width of the near map's box, with whatever it may be moved by before the next call, metres.
     * @param {Place} eye
     * @param {Place | null | undefined} light - The unit way towards the light; none leaves only the round about the eye.
     * @param {Place | null | undefined} middle - The middle of the box; the eye where it is not given.
     */
    aim(reach, eye, light, middle) {
      range = reach;
      eyeX = eye.x;
      eyeZ = eye.z;
      const flat = light ? Math.hypot(light.x, light.z) : 0;
      lit = flat > 1e-3;
      if (!lit) return;
      ({ x: midX, y: midY, z: midZ } = middle ?? eye);
      acrossX = light.z / flat;
      acrossZ = -light.x / flat;
      upX = (-light.y * light.x) / flat;
      upY = flat;
      upZ = (-light.y * light.z) / flat;
    },
  };
}

/**
 * Whether the shade of a sphere may fall where the frustum sees: the sphere is carried away from the light, step by step, as far as
 * its shade can lie. True wherever it cannot be told.
 *
 * @param {THREE.Frustum | null} frustum - The view, or null for none to cull by.
 * @param {{ x: number, y: number, z: number } | null | undefined} light - The unit way towards the light.
 * @param {{ x: number, y: number, z: number, r: number }} sphere - Its middle and radius, metres.
 * @param {number} range - Metres about the eye that the near map covers.
 * @returns {boolean} Whether it may.
 */
export function shadeFallsIntoView(frustum, light, { x, y, z, r: radius }, range) {
  if (!frustum || !light) return true;
  const length = Math.min(2 * range, (2 * radius + SHADE_FALL) / Math.max(light.y, SHADE_LEAST_SIN)),
    steps = Math.ceil(length / radius);
  for (let k = 0; k <= steps; k++) {
    const t = (length * k) / steps;
    if (intersectsSphere(frustum, x - light.x * t, y - light.y * t, z - light.z * t, radius)) return true;
  }
  return false;
}

const corner = new THREE.Vector3();
/**
 * The box that copies of a model stand in, in the space of their matrices.
 *
 * @param {THREE.BufferGeometry} geometry - The model.
 * @param {ArrayLike<number>} matrices - The copies' matrices, sixteen numbers to each.
 * @param {number} count - How many of the first to take.
 * @returns {THREE.Box3} A new box, empty for no copies.
 */
export function placedBox(geometry, matrices, count) {
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox,
    placed = new THREE.Box3();
  for (let i = 0; i < count * 16; i += 16)
    for (let cornerIndex = 0; cornerIndex < 8; cornerIndex++) {
      const x = cornerIndex & 1 ? max.x : min.x,
        y = cornerIndex & 2 ? max.y : min.y,
        z = cornerIndex & 4 ? max.z : min.z;
      placed.expandByPoint(
        corner.set(
          matrices[i] * x + matrices[i + 4] * y + matrices[i + 8] * z + matrices[i + 12],
          matrices[i + 1] * x + matrices[i + 5] * y + matrices[i + 9] * z + matrices[i + 13],
          matrices[i + 2] * x + matrices[i + 6] * y + matrices[i + 10] * z + matrices[i + 14],
        ),
      );
    }
  return placed;
}

/**
 * Hides an eye's batch from the planar mirror and gives the mirror a mesh of its own, on `RENDER_LAYERS.mirrorOnly`, packed as the
 * mirror is drawn with the cells its water shows: one batch of a whole wood would else be drawn whole for a corner of it.
 *
 * @param {THREE.InstancedMesh} mesh - The mirror's mesh (`packedMesh`).
 * @param {(visit: (cell: object, box: THREE.Box3) => void) => void} eachCell - Visits the cells the eye sees, each with the box it
 *   stands in: a low row of trees fills a strip of the view, where a sphere round it would fill all.
 * @param {(cells: object[]) => void} pack - Packs cells into the mesh.
 * @returns {() => void} To be called when what the cells hold has changed.
 */
export function packForMirror(mesh, eachCell, pack) {
  mesh.layers.set(RENDER_LAYERS.mirrorOnly);
  mesh.receiveShadow = true;
  mesh.visible = true;
  let shown = [],
    before = [],
    stale = true;
  mesh.userData.packForMirror = shows => {
    shown.length = 0;
    eachCell((cell, box) => {
      if (shows(box)) shown.push(cell);
    });
    if (stale || shown.length !== before.length || shown.some((cell, i) => cell !== before[i])) pack(shown);
    stale = false;
    [shown, before] = [before, shown];
    return mesh.count > 0;
  };
  return () => (stale = true);
}

/**
 * For a coarse pass that draws the scene for itself (the far sun's map, `far-shadow.js`), sets a batch that casts nothing in the
 * eye's own passes to cast there in the form at `userData.coarseCaster`.
 *
 * @param {THREE.WebGLRenderer} renderer - The renderer the pass is drawn with.
 * @param {THREE.Object3D} scene - What the pass draws.
 * @returns {() => void} Puts every batch back; to be called after the pass.
 */
export function dressCoarseCasters(renderer, scene) {
  const dressed = [];
  scene.traverseVisible(object => {
    const form = object.userData?.coarseCaster;
    if (!form || !(object.count > 0)) return;
    dressed.push(object, object.geometry, object.layers.mask);
    object.geometry = form;
    object.castShadow = true;
    object.layers.enable(RENDER_LAYERS.main);
    shadowDepthFor(renderer, object); // given to it now, or its first shadow would be drawn with Three's own
  });
  return () => {
    for (let i = 0; i < dressed.length; i += 3) {
      const object = dressed[i];
      object.geometry = dressed[i + 1];
      object.layers.mask = dressed[i + 2];
      object.castShadow = false;
    }
  };
}
