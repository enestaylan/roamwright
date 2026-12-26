/**
 * Packed instanced wood for stands without a land-wide cell LOD (`standTreeCells` in `plant-cells.js`): the trees are parted into
 * light cells, no mesh to a cell, and the trees in view are packed into one dynamic instanced mesh to a form for the eye, the cells
 * whose shade falls into view into meshes of shade alone, and those a planar mirror's water shows into a mesh of the mirror's own.
 * For the eye each tree changes its form by its own distance, over a moment (`packed-forms.js`).
 *
 * Buffers are uploaded at most once per frame before shadow, mirror and eye passes run (`updatePackedWoods`).
 *
 * ```js
 * const matrices = new Float32Array(3 * 16),
 *   colours = new Float32Array(3 * 3).fill(1),
 *   at = new THREE.Matrix4();
 * for (let i = 0; i < 3; i++) at.makeTranslation(i * 9, 0, -20).toArray(matrices, i * 16);
 * const grove = new THREE.Group();
 * createPackedWood({ matrices, colours }, [geometry, geometry.clone()], { material, group: grove, cell: 60, reach: [40] });
 * updatePackedWoods(grove, camera); // each frame, before it is drawn
 * ```
 *
 * @level whole
 * @need a wood of many trees, in few draws, each tree lighter as it is farther
 * @module
 */
import * as THREE from 'three';
import { lighterTwin } from '../../geometry/meshes/geometry-view.js';
import { partitionInstances } from '../../geometry/builder/instances.js';
import { createPaddedFrustum, FRUSTUM_OUTSIDE, testSphere } from '../batches/cell-lod-frustum.js';
import { noteFarForm, noteStanding } from '../../runtime/frames/detail-forms.js';
import { createEyeForms } from './packed-forms.js';
import { changing } from '../materials/material-lod.js';
import {
  commitShade,
  createNearShade,
  ensureInstancedCapacity,
  flagUpload,
  lightWoodFrom,
  packedMesh,
  packForMirror,
  placedBox,
  shadeFallsIntoView,
  shadeMesh,
} from '../batches/instance-pack.js';

const HYSTERESIS = 2.5, // metres of dead-band at form boundaries so a cell's shade and reflection never flicker in motion
  MOVE = 1, // metres of camera motion before repacking
  TURN_COS = Math.cos((1.5 * Math.PI) / 180), // camera turn cosine before repacking
  FOV_DELTA = 1.0, // degrees of FOV change before repacking
  LIGHT_SPAN = 1.4, // the lighter wood is drawn where it serves to this many times the distance it begins at, or farther
  JUMP = 20, // metres the eye goes between two packings that no visitor goes: a cut or a jump to a place, after which nothing dissolves
  JUMP_FOV = 5, // and degrees of its lens
  SHADE_CAPACITY = 512; // copies a mesh of shade has room for at first

const woodsByGroup = new WeakMap();

function cellBounds(geometry, matrices, count) {
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const center = geometry.boundingSphere?.center,
    gx = center ? center.x : 0,
    gy = center ? center.y : 0,
    gz = center ? center.z : 0,
    geoR = geometry.boundingSphere?.radius ?? 8;
  let minX = Infinity,
    minY = Infinity,
    minZ = Infinity,
    maxX = -Infinity,
    maxY = -Infinity,
    maxZ = -Infinity,
    maxScale = 1;
  for (let i = 0; i < count * 16; i += 16) {
    const x = matrices[i + 12] + matrices[i] * gx + matrices[i + 4] * gy + matrices[i + 8] * gz,
      y = matrices[i + 13] + matrices[i + 1] * gx + matrices[i + 5] * gy + matrices[i + 9] * gz,
      z = matrices[i + 14] + matrices[i + 2] * gx + matrices[i + 6] * gy + matrices[i + 10] * gz,
      scale = Math.max(
        Math.hypot(matrices[i], matrices[i + 1], matrices[i + 2]),
        Math.hypot(matrices[i + 4], matrices[i + 5], matrices[i + 6]),
        Math.hypot(matrices[i + 8], matrices[i + 9], matrices[i + 10]),
      );
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
    if (scale > maxScale) maxScale = scale;
  }
  const cx = (minX + maxX) * 0.5,
    cy = (minY + maxY) * 0.5,
    cz = (minZ + maxZ) * 0.5;
  return { cx, cy, cz, r: Math.hypot(maxX - cx, maxY - cy, maxZ - cz) + geoR * maxScale };
}

/**
 * Create a packed wood of several forms in `group`: one dynamic instanced mesh to a form for the eye (and one more for the finest
 * form's copies a little way off, on lighter wood, where the model has a lighter twin), and to each lighter form one of shade alone on
 * `RENDER_LAYERS.shadowOnly` and one for a planar mirror on `RENDER_LAYERS.mirrorOnly`.
 *
 * @param {{ matrices: Float32Array, colours: Float32Array }} arrays - Tree transforms and linear colours.
 * @param {Array<THREE.BufferGeometry>} forms - Tree geometries, finest first.
 * @param {object} options
 * @param {THREE.Material} options.material - Material shared by every mesh.
 * @param {THREE.Object3D} options.group - Parent group receiving the meshes.
 * @param {THREE.Object3D} [options.updatedWith=options.group] - The group `updatePackedWoods` is called for, where `group` is a part of it that is shown and hidden by itself.
 * @param {number} options.cell - Spatial cell side in metres.
 * @param {number[]} options.reach - Metres from a cell's edge at which each form before the last gives way to the next; a tree does so
 *   that far and a cell's mean radius from the eye.
 * @returns {{ eyeMeshes: THREE.InstancedMesh[], lightMesh: THREE.InstancedMesh | null, shadeMeshes: THREE.InstancedMesh[], mirrorMeshes: THREE.InstancedMesh[], update: Function }}
 */
export function createPackedWood(arrays, forms, { material, group, updatedWith = group, cell, reach }) {
  const total = Math.floor(arrays.matrices.length / 16),
    hasColor = Boolean(arrays.colours?.length),
    cells = partitionInstances(arrays, cell).map(placed => {
      const count = Math.floor(placed.matrices.length / 16);
      return { matrices: placed.matrices, colours: placed.colours, count, ...cellBounds(forms[0], placed.matrices, count), form: -1 };
    }),
    lighterForm = k => Math.min(k + 1, forms.length - 1), // a crown's shade is as good from its next lighter form
    addMesh = (make, ...of) => {
      const mesh = make(...of);
      group.add(mesh);
      return mesh;
    },
    lighter = lighterTwin(forms[0]),
    shown = forms.map((geometry, form) => ({ geometry, caster: forms[lighterForm(form)] })),
    eyeForms = createEyeForms(lighter ? [shown[0], { ...shown[0], geometry: lighter }, ...shown.slice(1)] : shown, {
      material,
      total,
      hasColor,
    }),
    lightMesh = lighter ? eyeForms.meshes[1] : null,
    eyeMeshes = eyeForms.meshes.filter(mesh => mesh !== lightMesh),
    shadeForms = forms.length > 1 ? forms.slice(1) : forms, // what a cell casts and is mirrored in
    shadeOf = c => Math.max(0, lighterForm(c.form) - 1),
    shadeMeshes = shadeForms.map(form => addMesh(shadeMesh, form, material, Math.min(total, SHADE_CAPACITY))),
    mirrorMeshes = shadeForms.map(form => addMesh(packedMesh, form, material, 1, hasColor));

  group.add(...eyeForms.meshes);
  eyeForms.meshes.forEach((mesh, form) => (form ? noteFarForm(mesh) : noteStanding(mesh, () => cells)));
  updatedWith.userData.fitToCamera ??= camera => updatePackedWoods(updatedWith, camera); // for whoever asks what a camera sees and draws no frame

  const buildFrustum = createPaddedFrustum(10),
    nearShade = createNearShade(),
    dir = new THREE.Vector3(),
    lastDir = new THREE.Vector3(),
    lastPos = new THREE.Vector3(),
    worldCenter = new THREE.Vector3(),
    lastLight = new THREE.Vector3(),
    seen = [],
    cellRadius = cells.reduce((sum, { r, count }) => sum + r * count, 0) / Math.max(1, total),
    shades = shadeForms.map(() => ({ inView: [], around: [] }));
  let initialized = false,
    lastFov = 0,
    lastShadow = -1;

  function commit(mesh, count) {
    mesh.count = count;
    mesh.visible = count > 0;
    if (!count) return;
    flagUpload(mesh.instanceMatrix, count);
    if (mesh.instanceColor) flagUpload(mesh.instanceColor, count);
  }
  // Writes whole cells into a mesh from slot `at`; returns the slot after the last.
  function writeCells(mesh, list, at) {
    for (const cell of list) {
      mesh.instanceMatrix.array.set(cell.matrices, at * 16);
      if (cell.colours) mesh.instanceColor?.array.set(cell.colours, at * 3);
      at += cell.count;
    }
    return at;
  }
  const held = list => list.reduce((sum, c) => sum + c.count, 0);
  function packCells(mesh, list) {
    ensureInstancedCapacity(mesh, held(list));
    commit(mesh, writeCells(mesh, list, 0));
  }
  // The distances from the eye at which its forms give way, under the lens of the moment.
  function formEnds(lensScale) {
    const ends = reach.map(metres => (metres + cellRadius) * lensScale);
    if (lightMesh) {
      const light = lightWoodFrom(lensScale),
        next = ends[0] ?? Infinity;
      ends.unshift(light * LIGHT_SPAN < next ? light : next); // not at all where the next form follows it too soon
    }
    return ends;
  }
  const mirrorsStale = mirrorMeshes.map((mesh, k) =>
    packForMirror(
      mesh,
      visit => {
        const moved = !group.matrixWorld.equals(IDENTITY);
        for (const cell of seen) {
          if (shadeOf(cell) !== k) continue;
          cell.box ??= placedBox(forms[0], cell.matrices, cell.count);
          visit(cell, moved ? standing.copy(cell.box).applyMatrix4(group.matrixWorld) : cell.box);
        }
      },
      list => {
        packCells(mesh, list);
        mesh.visible = true; // asked again each time the mirror is drawn
      },
    ),
  );

  function update(
    camera,
    {
      shadowRange = 95,
      lensScale = 1,
      cull = true,
      force = false,
      lightDirection = null,
      shadowMiddle = null,
      now = performance.now() / 1000,
    } = {},
  ) {
    if (!camera) return;
    const fov = camera.fov ?? 68,
      gone = camera.position.distanceTo(lastPos);
    changing.now.value = now;
    dir.set(0, 0, -1).applyQuaternion(camera.quaternion);
    if (
      initialized &&
      !force &&
      gone < MOVE &&
      !eyeForms.unsettled(now) &&
      dir.dot(lastDir) >= TURN_COS &&
      Math.abs(fov - lastFov) < FOV_DELTA &&
      Math.abs(shadowRange - lastShadow) < 1 &&
      (!lightDirection || lastLight.dot(lightDirection) >= TURN_COS)
    ) {
      return;
    }
    const jumped = !initialized || gone > JUMP || Math.abs(fov - lastFov) > JUMP_FOV;
    initialized = true;
    lastPos.copy(camera.position);
    lastDir.copy(dir);
    lastFov = fov;
    lastShadow = shadowRange;
    if (lightDirection) lastLight.copy(lightDirection);
    nearShade.aim(shadowRange, camera.position, lightDirection, shadowMiddle);

    const frustum = cull && camera.isPerspectiveCamera && camera.aspect > 0 ? buildFrustum(camera) : null,
      moved = !group.matrixWorld.equals(IDENTITY);
    seen.length = 0;
    for (const { inView, around } of shades) inView.length = around.length = 0;

    for (const cell of cells) {
      worldCenter.set(cell.cx, cell.cy, cell.cz);
      if (moved) worldCenter.applyMatrix4(group.matrixWorld);
      const { x, y, z } = worldCenter;
      const away = worldCenter.distanceTo(camera.position) - cell.r,
        casts = shadowRange > 0 && nearShade.outside(x, y, z) <= cell.r,
        inView = !frustum || testSphere(frustum, x, y, z, cell.r) !== FRUSTUM_OUTSIDE;
      if (!casts && !inView) continue;
      let form = 0;
      while (form < reach.length && away >= reach[form] * lensScale + (cell.form >= 0 && cell.form <= form ? HYSTERESIS : -HYSTERESIS))
        form++;
      cell.form = form;
      cell.away = away;
      if (casts) {
        const shade = shades[shadeOf(cell)];
        (shadeFallsIntoView(frustum, lightDirection, { x, y, z, r: cell.r }, shadowRange) ? shade.inView : shade.around).push(cell);
      }
      if (inView) seen.push(cell);
    }
    seen.sort((a, b) => a.away - b.away); // the nearest first: they hide what is behind them before it is drawn
    worldCenter.copy(camera.position);
    if (moved) worldCenter.applyMatrix4(toGroup.copy(group.matrixWorld).invert()); // the trees' own places lie in the group's space
    eyeForms.pack(seen, worldCenter, formEnds(lensScale), { now, jumped });
    shades.forEach(({ inView, around }, k) => {
      const mesh = shadeMeshes[k];
      ensureInstancedCapacity(mesh, held(inView) + held(around));
      const drawn = writeCells(mesh, inView, 0);
      commitShade(mesh, drawn, writeCells(mesh, around, drawn));
    });
    for (const markStale of mirrorsStale) markStale();
  }

  const wood = { eyeMeshes, lightMesh, shadeMeshes, mirrorMeshes, update };
  let list = woodsByGroup.get(updatedWith);
  if (!list) {
    list = [];
    woodsByGroup.set(updatedWith, list);
  }
  list.push(wood);
  return wood;
}

const IDENTITY = new THREE.Matrix4(),
  standing = new THREE.Box3(),
  toGroup = new THREE.Matrix4();

/**
 * Updates every packed wood registered in `group` before a frame's mirror, shadow and eye passes run.
 *
 * @param {THREE.Object3D | null} group - Space or scene group passed to `standTreeCells`.
 * @param {THREE.Camera} camera - Active viewer camera.
 * @param {{ shadowRange?: number, lensScale?: number, cull?: boolean, force?: boolean, lightDirection?: { x: number, y: number, z: number } | null, shadowMiddle?: { x: number, y: number, z: number } | null, now?: number }} [options] `now` in seconds,
 *   by the page's clock when left out.
 */
export function updatePackedWoods(group, camera, options) {
  const list = group ? woodsByGroup.get(group) : null;
  if (!list) return;
  for (let i = 0; i < list.length; i++) list[i].update(camera, options);
}
