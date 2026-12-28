/**
 * One room of a building as meshes, with what lies open over it: its walls at once, under an even light, then its furniture and the light its windows
 * and lamps give, piece by piece over the next frames.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { fittingSteps } from '../../geometry/premises/room-fittings.js';
import { buildCell } from '../../geometry/premises/room-faces.js';
import { prepareInteriorBake } from '../../math/light/interior-bake.js';
import { nextFrameOrTurn } from '../../runtime/frames/frame-yield.js';
import { bakeInteriorLightAsync } from '../light/interior-bake.js';
import { cityMesh } from '../towns/city-mesh.js';

const SLICE = 3; // milliseconds of a frame that furnishing may take
const EVEN = { sky: [0.8, 0.06, 0, 0], lamp: [0.32, 0.3, 0.26] }; // what a room is lit by until its own light is worked out

// A court has no walls of its own: they are the building's outside.
const courtOf = ({ rooms }) => ({
  faces: null,
  panes: { faces: 0 },
  windows: [],
  lamps: [],
  occluders: [],
  bounds: null,
  floors: new Map(rooms.map(room => [room.id, room.parts])),
});

function lightEvenly(geometry) {
  const count = geometry.getAttribute('position').count,
    [sky, lamp] = [new Float32Array(count * 4), new Float32Array(count * 3)];
  for (let i = 0; i < count; i++) {
    sky.set(EVEN.sky, i * 4);
    lamp.set(EVEN.lamp, i * 3);
  }
  geometry.setAttribute('aInteriorSky', new THREE.BufferAttribute(sky, 4));
  geometry.setAttribute('aInteriorLamp', new THREE.BufferAttribute(lamp, 3));
}

/** Turns the side the light of windows comes from, worked out in a building's frame, into the world's. @param {Float32Array} sky `aInteriorSky`. @param {number} turn Radians. */
export function turnLight(sky, turn) {
  if (!turn) return;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  for (let i = 0; i < sky.length; i += 4) {
    const [x, z] = [sky[i + 2], sky[i + 3]];
    sky[i + 2] = x * cos + z * sin;
    sky[i + 3] = -x * sin + z * cos;
  }
}

/**
 * A geometry's corners, held for a light that is worked out later: its own arrays may be let go once the card has them.
 *
 * @param {THREE.BufferGeometry} geometry
 * @returns {{ geometry: THREE.BufferGeometry, position: ArrayLike<number>, normal: ArrayLike<number>, normalStride: number, normalScale: number, count: number }} `normalScale` is what a number of its
 *   normals is multiplied by to be a share of one.
 */
export function cornersOf(geometry) {
  const { position, normal } = geometry.attributes;
  return {
    ...{ geometry, position: position.array, normal: normal.array, count: position.count, normalStride: normal.itemSize },
    normalScale: normal.normalized ? 1 / (2 ** (normal.array.BYTES_PER_ELEMENT * 8 - 1) - 1) : 1,
  };
}

/**
 * Builds the walls, and goes on with the rest by itself.
 *
 * @param {object} o
 * @param {ReturnType<import('../../geometry/premises/building-plan.js').readBuilding>} o.building
 * @param {object} o.cell One of its `cells`.
 * @param {Record<string, THREE.Material>} o.materials `inside` of `createWalkInKit`.
 * @param {object} [o.list] The world's own kinds of things.
 * @param {(solids: object[]) => void} [o.onSolids] Told once what of its furniture stands in the way, as prisms of the building's frame.
 * @param {() => Promise<void>} [o.yieldFrame] Waits for the next frame.
 * @returns {{ group: THREE.Group, light: { context: object, bounds: object }, ready: Promise<void>, dispose: () => void }} `light` is what its baked light is worked out from.
 */
export function drawCell({ building, cell, materials, list, onSolids, yieldFrame = nextFrameOrTurn }) {
  const group = new THREE.Group(),
    { faces, panes, windows, lamps, occluders, bounds, floors } = cell.isSky ? courtOf(cell) : buildCell(building, cell),
    light = { bounds, windows, lamps: [...lamps], occluders: [...occluders] },
    lit = [];
  let isGone = false;
  group.name = cell.rooms[0].name;
  const add = (mesh, casts = true) => {
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    return mesh;
  };
  if (!cell.isSky) {
    const shell = add(cityMesh(faces, materials.city));
    lightEvenly(shell.geometry);
    lit.push(cornersOf(shell.geometry));
  }
  if (panes.faces) add(cityMesh(panes, materials.clear), false);

  async function goOn() {
    for (const room of cell.rooms) {
      const { use, things, hall } = room.told;
      if (!use && !things && !hall) continue;
      await yieldFrame();
      if (isGone) return;
      const steps = fittingSteps(building, room, floors.get(room.id), { list });
      let step = steps.next(),
        began = performance.now();
      while (!step.done) {
        if (performance.now() - began > SLICE) {
          await yieldFrame();
          if (isGone) return;
          began = performance.now();
        }
        step = steps.next();
      }
      const fitted = step.value;
      onSolids?.(fitted.solids);
      light.occluders.push(...fitted.occluders);
      light.lamps.push(...fitted.lamps);
      for (const { builders, matrix } of fitted.fits)
        for (const [stuff, builder] of Object.entries(builders)) {
          if (!builder.count) continue;
          const geometry = builder.build().applyMatrix4(matrix),
            isBaked = stuff !== 'clear' && stuff !== 'flame';
          builder.release();
          // what stands in a court has the light of the open sky
          if (isBaked && !cell.isSky) {
            lightEvenly(geometry);
            lit.push(cornersOf(geometry));
          }
          add(new THREE.Mesh(geometry, materials[stuff]), isBaked);
        }
    }
    await yieldFrame();
    if (isGone || cell.isSky) return;
    const context = prepareInteriorBake(light);
    light.context = context;
    for (const { geometry, position, normal } of lit) {
      const { sky, lamp } = await bakeInteriorLightAsync({ position, normal }, { ...light, context, yieldFrame });
      if (isGone) return;
      turnLight(sky, building.turn);
      for (const [name, values] of [
        ['aInteriorSky', sky],
        ['aInteriorLamp', lamp],
      ]) {
        // prettier-ignore
        geometry.attributes[name].array.set(values);
        geometry.attributes[name].needsUpdate = true;
      }
    }
  }
  return {
    group,
    light,
    ready: goOn(),
    dispose() {
      isGone = true;
      group.removeFromParent();
      group.traverse(({ geometry }) => geometry?.dispose());
    },
  };
}
