/**
 * One room of a building as meshes, with what lies open over it: its walls at once, under an even light, then its furniture and the light its windows
 * and lamps give, piece by piece over the next frames.
 *
 * @level place
 * @module
 */
import * as THREE from 'three';
import { geometryOf, releaseArray } from '../../geometry/meshes/geometry-view.js';
import { fittingSteps, isFitted } from '../../geometry/premises/room-fittings.js';
import { furnitureMeshes } from '../../geometry/premises/room-furniture.js';
import { buildCell } from '../../geometry/premises/room-faces.js';
import { walkedLines } from '../../geometry/premises/walked-lines.js';
import { prepareInteriorBake } from '../../math/light/interior-bake.js';
import { nextFrameOrTurn } from '../../runtime/frames/frame-yield.js';
import { bakeInteriorLightAsync } from '../light/interior-bake.js';
import { footShades, wornWays } from '../shadows/foot-shades.js';
import { cityMesh } from '../towns/city-mesh.js';
import { cornersOf, turnLight } from './late-light.js';
import { thinWithDistance } from './thin-with-distance.js';

const CORNERS = { aoRadius: 1.1, aoStrength: 0.4, aoMin: 0.5 }; // how the bare light walls of a room of today darken towards each other and round what hangs on them
const WORN = { each: 0.8, least: 0.05, most: 0.26 }; // of a floor's wear: how much light its busiest path takes for it, from where on, and at the most
const UNLIT = ['clear', 'tinted', 'flame']; // stuffs that take no light worked out beforehand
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

/**
 * Builds the walls, and goes on with the rest by itself.
 *
 * @param {object} o
 * @param {ReturnType<import('../../geometry/premises/building-plan.js').readBuilding>} o.building
 * @param {object} o.cell One of its `cells`.
 * @param {Record<string, THREE.Material>} o.materials `inside` of `createWalkInKit`.
 * @param {ReturnType<import('../props/goods-stock.js').createGoodsStock>} [o.stock] Who paints the goods on its shelves, and @param {THREE.Matrix4} [o.frame] what leads from the building's frame to the world.
 * @param {boolean} [o.whole=false] Keep the full detail of the leaves in this room at every distance.
 * @param {object} [o.list] The world's own kinds of things.
 * @param {(solids: object[]) => void} [o.onSolids] Told once what of its furniture stands in the way, as prisms of the building's frame.
 * @param {() => Promise<void>} [o.yieldFrame] Waits for the next frame, or its next turn of one.
 * @param {(input: object, transfer: ArrayBuffer[]) => Promise<{ sky: Float32Array, lamp: Float32Array }>} [o.bakeWorker] Works out its light off the page (`bakeInteriorLightAsync`); without one the page does it, a slice at a time.
 * @param {(id: number, within: number[][][]) => Promise<object>} [o.furnisher] Furnishes a room off the page (`furnishedRoom`); without one, or where it fails, the page does it, a thing at a time. Not asked for a room with goods on
 *   its shelves or a world's own kinds of things.
 * @returns {{ group: THREE.Group, light: { context: object, bounds: object }, ready: Promise<void>, dispose: () => void }} `light` is what its baked light is worked out from.
 */
export function drawCell({
  building,
  cell,
  materials,
  whole = false,
  stock = null,
  frame,
  list,
  onSolids,
  yieldFrame = nextFrameOrTurn,
  bakeWorker,
  furnisher,
}) {
  const group = new THREE.Group(),
    { faces, panes, windows, lamps, occluders, bounds, floors } = cell.isSky ? courtOf(cell) : buildCell(building, cell),
    light = { bounds, windows, lamps: [...lamps], occluders: [...occluders], ...CORNERS },
    lit = [],
    goods = []; // the rows of its shelves, a set to each frame they were told in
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
  // where most feet have gone, by how worn the floor is
  for (const room of cell.isSky ? [] : cell.rooms) {
    const dark = Math.min(WORN.most, (room.floor?.wear ?? 0) * WORN.each),
      worn = dark > WORN.least && wornWays(walkedLines(building, room, floors.get(room.id) ?? []), { floor: room.y, dark });
    if (worn) add(new THREE.Mesh(worn, materials.footShade), false).receiveShadow = false;
  }

  // Long work a few milliseconds of each frame; null once the room is gone.
  async function inTurns(steps) {
    let step = steps.next(),
      began = performance.now();
    while (!step.done) {
      if (performance.now() - began > SLICE) {
        await yieldFrame();
        if (isGone) return null;
        began = performance.now();
      }
      step = steps.next();
    }
    return step.value;
  }
  async function furnished(room) {
    const within = floors.get(room.id),
      made = furnisher && !stock && !list ? await furnisher(room.id, within).catch(() => null) : null;
    if (made) return { ...made, fits: [] };
    if (isGone) return null;
    const fitted = await inTurns(fittingSteps(building, room, within, { list, isStocked: Boolean(stock) }));
    return fitted && { ...fitted, meshes: await inTurns(furnitureMeshes(fitted.fits)) };
  }

  async function goOn() {
    for (const room of cell.rooms) {
      if (!isFitted(building, room)) continue;
      await yieldFrame();
      if (isGone) return;
      const fitted = await furnished(room);
      if (isGone || !fitted) return;
      if (furnisher) await yieldFrame(); // what a worker gives comes in the middle of a frame
      if (isGone) return;
      onSolids?.(fitted.solids);
      light.occluders.push(...fitted.occluders);
      light.lamps.push(...fitted.lamps);
      const shades = !cell.isSky && footShades(fitted.occluders.map(box => ({ ...box, floor: room.y })));
      if (shades) add(new THREE.Mesh(shades, materials.footShade), false);
      for (const { stock: rows, matrix } of fitted.fits) {
        if (!rows.length) continue;
        const set = stock.stand(rows, { matrix, world: frame });
        goods.push(set);
        add(set.mesh, false);
      }
      for (const { stuff, thins, parts, geometry = geometryOf(parts) } of fitted.meshes) {
        const isBaked = !UNLIT.includes(stuff);
        if (isBaked) {
          // what stands in a court has the light of the open sky, and that of the court's own lamps
          if (cell.isSky)
            geometry.setAttribute(
              'aInteriorLamp',
              new THREE.BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 3), 3),
            );
          else lightEvenly(geometry);
          lit.push(cornersOf(geometry));
        }
        const mesh = add(new THREE.Mesh(geometry, materials[stuff]), isBaked);
        if (thins && stuff === 'leaf') thinWithDistance(mesh, { whole });
      }
    }
    await yieldFrame();
    if (isGone || (cell.isSky && !light.lamps.length)) return;
    const context = prepareInteriorBake(light);
    light.context = context;
    for (const { geometry, position, normal } of lit) {
      await yieldFrame(); // the small ones are done here at once, and there are many
      const { sky, lamp } = await bakeInteriorLightAsync(
        { position, normal },
        { ...light, context, yieldFrame, budgetMs: SLICE, bakeWorker },
      );
      if (isGone) return;
      turnLight(sky, building.turn);
      for (const [name, values] of [...(cell.isSky ? [] : [['aInteriorSky', sky]]), ['aInteriorLamp', lamp]]) {
        // prettier-ignore
        geometry.attributes[name].array.set(values);
        geometry.attributes[name].onUpload(releaseArray).needsUpdate = true;
      }
    }
    lit.length = 0; // whose corners were held for this alone
    for (const set of goods) {
      const { sky, lamp } = await bakeInteriorLightAsync(set.corners, { ...light, context, yieldFrame });
      if (isGone) return;
      turnLight(sky, building.turn);
      set.light(sky, lamp);
    }
  }
  return {
    group,
    light,
    ready: goOn(),
    dispose() {
      isGone = true;
      group.removeFromParent();
      for (const set of goods) set.dispose();
      group.traverse(({ geometry }) => geometry?.dispose());
    },
  };
}
