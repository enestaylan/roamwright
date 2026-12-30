/**
 * What stands outside a building and belongs to it, as meshes: its porches, decks, colonnades and bridges, drawn at once with its walls, and its things (canopies,
 * letters, lamps), built one by one over the next frames.
 *
 * @level place
 * @module
 */
import * as THREE from 'three';
import { CityFaces } from '../../geometry/builder/city-surface.js';
import { layAround } from '../../geometry/premises/around-house.js';
import { fittingSteps } from '../../geometry/premises/room-fittings.js';
import { nextFrameOrTurn } from '../../runtime/frames/frame-yield.js';
import { cityMesh } from '../towns/city-mesh.js';

/**
 * Draws it.
 *
 * @param {object} o
 * @param {ReturnType<import('../../geometry/premises/building-plan.js').readBuilding>} o.building
 * @param {object} o.around Its words, as docs/walk-in-buildings.md has them ("Around a house").
 * @param {object} o.kit Of `createWalkInKit`.
 * @param {THREE.Matrix4} o.matrix Lays the plan's frame in the world.
 * @param {object} [o.list] The world's own kinds of things.
 * @param {() => Promise<void>} [o.yieldFrame] Waits for the next frame.
 * @returns {{ group: THREE.Group, solids: object[], stands: (onSolids: (solids: object[]) => void) => Promise<void>, dispose: () => void }} `group` stands in the world; `solids` are prisms of the plan's
 *   frame; `stands` builds the things and tells what of them bars the way.
 */
export function drawAround({ building, around, kit, matrix, list, yieldFrame = nextFrameOrTurn }) {
  const group = new THREE.Group(),
    { solids, things, build } = layAround(building, around),
    [faces, panes] = [new CityFaces(), new CityFaces({ panes: true })];
  let isGone = false;
  group.name = `around ${building.name}`;
  function drawn(geometry, lies, material, isSolid) {
    const mesh = new THREE.Mesh(geometry.applyMatrix4(lies), material);
    mesh.castShadow = isSolid;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    if (!isSolid) mesh.renderOrder = 2;
    return mesh;
  }
  build(faces, panes);
  if (faces.faces) group.add(drawn(cityMesh(faces, kit.outside).geometry, matrix, kit.outside, true));
  if (panes.faces) group.add(drawn(cityMesh(panes, kit.clear).geometry, matrix, kit.clear, false));

  async function stands(onSolids) {
    if (!things.length) return;
    const room = { id: null, name: building.name, y: 0, told: { things, dressing: null } }, // the open round it, as a room without walls that nothing dresses
      steps = fittingSteps({ ...building, stairs: [], walls: [] }, room, [], { list });
    let step = steps.next();
    while (!step.done) {
      await yieldFrame();
      if (isGone) return;
      step = steps.next();
    }
    const made = []; // one to a frame, and all of them shown together
    for (const { builders, matrix: own } of step.value.fits) {
      const lies = new THREE.Matrix4().multiplyMatrices(matrix, own);
      for (const [stuff, builder] of Object.entries(builders)) {
        if (builder.count && !isGone) {
          made.push(
            drawn(builder.build(), lies, kit.inside[stuff === 'flame' ? 'flameOpen' : stuff], stuff !== 'clear' && stuff !== 'flame'),
          );
          await yieldFrame();
        }
        builder.release();
      }
    }
    if (isGone) {
      for (const { geometry } of made) geometry.dispose();
      return;
    }
    if (made.length) group.add(...made);
    onSolids(step.value.solids);
  }
  return {
    ...{ group, solids, stands },
    dispose() {
      isGone = true;
      group.removeFromParent();
      group.traverse(({ geometry }) => geometry?.dispose());
    },
  };
}
