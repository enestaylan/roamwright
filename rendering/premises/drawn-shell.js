/**
 * The outside of a building one walks into, as meshes, with a pane in every window: painted, or clear where the room behind it is there. A pane gives way softly to the room behind it.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { fillQuadIndices } from '../../geometry/meshes/quad-parts.js';
import { keepOnPage } from '../../geometry/meshes/geometry-view.js';
import { cardOnly } from '../../geometry/rooms/card-only.js';
import { cityMesh } from '../towns/city-mesh.js';

const GIVES_WAY = 0.5; // seconds

/**
 * One mesh without a face of each kind a house's outside is drawn with, never seen: the card links their programs while workers still make the houses.
 * @param {ReturnType<import('./walk-in-kit.js').createWalkInKit>} kit
 * @returns {THREE.Group}
 */
export function shellSamples(kit) {
  const samples = new THREE.Group(),
    geometry = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(3), 3));
  geometry.setDrawRange(0, 0);
  samples.add(...[kit.outside, kit.painted, kit.window, kit.fading()].map(material => new THREE.Mesh(geometry, material)));
  samples.name = 'what houses are drawn with';
  samples.visible = false;
  return samples;
}

/**
 * @param {ReturnType<import('../../geometry/premises/house-shell.js').houseShell>} shell Of it are read `walls`, `painted`, `panes` and `lids`.
 * @param {ReturnType<import('./walk-in-kit.js').createWalkInKit>} kit
 * @returns {{ meshes: THREE.Mesh[], glaze: (isDrawn: (cell: number) => boolean, how?: { seconds?: number, isSoft?: boolean }) => void, dispose: () => void }} `glaze`, asked each frame, clears the panes before the rooms that are drawn: at once, or with
 *   `isSoft` little by little, as the `seconds` go by.
 */
export function drawShell({ walls, painted, panes, lids }, kit) {
  const outside = cityMesh(walls, kit.outside),
    behind = cityMesh(painted, kit.painted),
    above = lids.map(lid => ({ cell: lid.cell, mesh: cityMesh(lid.walls, kit.outside) }));
  for (const mesh of [outside, behind, ...above.map(lid => lid.mesh)]) cardOnly(mesh.geometry, { isOwn: true });
  // The clear panes, and those that give way, are the same faces, of which each mesh draws its own.
  function alike(material, renderOrder) {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    for (const [name, attribute] of Object.entries(behind.geometry.attributes)) mesh.geometry.setAttribute(name, attribute);
    mesh.geometry.setIndex(behind.geometry.index.clone());
    mesh.geometry.boundingSphere = behind.geometry.boundingSphere;
    mesh.castShadow = mesh.receiveShadow = false;
    mesh.renderOrder = renderOrder;
    return mesh;
  }
  const before = alike(kit.window, 2),
    fading = alike(kit.fading(), 3);
  for (const { geometry } of [behind, before, fading]) keepOnPage([geometry.index]); // written anew whenever a room is drawn or let go
  behind.castShadow = false;
  for (const { mesh } of above) mesh.castShadow = false; // the sun falls in through them
  const meshes = [outside, behind, before, fading, ...above.map(({ mesh }) => mesh)];
  function draw(mesh, own) {
    const { index } = mesh.geometry;
    own.forEach(({ first }, i) => fillQuadIndices(index.array.subarray(i * 6, i * 6 + 6), first, 1));
    mesh.geometry.setDrawRange(0, own.length * 6);
    index.needsUpdate = true;
    mesh.visible = own.length > 0;
  }
  let clear = null, // the panes one sees through
    going = [], // of them, those whose picture is not gone yet
    left = 0; // seconds until it is
  function glaze(isDrawn, { seconds = 0, isSoft = false } = {}) {
    for (const { cell, mesh } of above) mesh.visible = !isDrawn(cell);
    if (going.length && (left -= seconds) <= 0) draw(fading, (going = []));
    fading.material.opacity = left > 0 ? left / GIVES_WAY : 0;
    const known = new Set(clear),
      wanted = panes.filter(pane => pane.cells.length && pane.cells.every(isDrawn)),
      now = isSoft && going.length ? wanted.filter(pane => known.has(pane)) : wanted; // (the others have their turn when these are gone)
    if (clear && now.length === clear.length && now.every(pane => known.has(pane))) return;
    const fresh = clear ? now.filter(pane => !known.has(pane)) : [];
    if (isSoft && fresh.length) left = GIVES_WAY;
    going = isSoft ? [...going.filter(pane => now.includes(pane)), ...fresh] : [];
    fading.material.opacity = left > 0 ? left / GIVES_WAY : 0;
    clear = now;
    draw(
      behind,
      panes.filter(pane => !now.includes(pane)),
    );
    draw(
      before,
      now.filter(({ isDoor }) => !isDoor),
    );
    draw(fading, going);
  }
  glaze(() => false);
  return {
    ...{ meshes, glaze },
    dispose() {
      for (const { geometry } of meshes) geometry.dispose();
      fading.material.dispose();
    },
  };
}
