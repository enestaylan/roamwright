/**
 * One room of a building as meshes, with what lies open over it: its walls at once, under an even light, then its furniture and the light its windows
 * and lamps give, piece by piece over the next frames.
 *
 * @level place
 * @module
 */
import * as THREE from 'three';
import { letGo } from '../../math/numbers/array-room.js';
import { geometryOf, holdAlone, releaseArray } from '../../geometry/meshes/geometry-view.js';
import { fittingSteps, isFitted } from '../../geometry/premises/room-fittings.js';
import { furnitureMeshes, goodsOf } from '../../geometry/premises/room-furniture.js';
import { floorGleams } from '../../geometry/premises/floor-gleams.js';
import { lampsOverRows } from '../../geometry/premises/room-ceiling.js';
import { cellInSteps } from '../../geometry/premises/room-faces.js';
import { walkedLines } from '../../geometry/premises/walked-lines.js';
import { prepareInteriorBake } from '../../math/light/interior-bake.js';
import { nextFrameOrTurn } from '../../runtime/frames/frame-yield.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { bakeInteriorLightAsync } from '../light/interior-bake.js';
import { footShades, wornWays } from '../shadows/foot-shades.js';
import { cityMesh } from '../towns/city-mesh.js';
import { comeIn } from './coming-in.js';
import { gleamMesh } from './gleam-material.js';
import { cornersOf, turnLight, lightEvenly } from './late-light.js';
import { createSunlitThings } from './sunlit-things.js';
import { thinWithDistance } from './thin-with-distance.js';

const CORNERS = { aoRadius: 1.1, aoStrength: 0.4, aoMin: 0.5 }; // how the bare light walls of a room of today darken towards each other and round what hangs on them
const WORN = { each: 0.8, least: 0.05, most: 0.26 }; // of a floor's wear: how much light its busiest path takes for it, from where on, and at the most
const UNLIT = ['clear', 'tinted', 'flame']; // stuffs that take no light worked out beforehand
const SLICE = 3; // milliseconds of a frame that furnishing may take

// What says of a thing that it stands in the open (`createInteriorLightUniforms`).
function openTo(geometry) {
  const { count } = geometry.getAttribute('position'),
    open = new Int8Array(count * 4);
  for (let i = 0; i < count; i++) open[i * 4 + 1] = -1;
  return new THREE.BufferAttribute(open, 4);
}

/**
 * What stands of a room at once, made a piece at a time: its walls, floor and ceiling, and where most feet have gone, by how worn the floor is.
 * @param {object} building @param {object} cell As {@link drawCell} takes them.
 * @returns {Generator<void, object>} What `drawCell` takes as `shell`.
 */
export function* shellInSteps(building, cell) {
  if (cell.isSky) return { ...courtOf(cell), worn: [] };
  const made = yield* cellInSteps(building, cell),
    worn = [];
  for (const room of cell.rooms) {
    const dark = Math.min(WORN.most, (room.floor?.wear ?? 0) * WORN.each);
    if (dark <= WORN.least) continue;
    yield;
    worn.push(wornWays(walkedLines(building, room, made.floors.get(room.id) ?? []), { floor: room.y, dark }));
  }
  return { ...made, worn: worn.filter(Boolean) };
}

const doorsOf = ({ doors, rooms }, { id }) => doors.filter(({ a, b }) => [a, b].some(room => room !== null && rooms[room].cell === id));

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

/**
 * Builds the walls, and goes on with the rest by itself.
 *
 * @param {object} o
 * @param {ReturnType<import('../../geometry/premises/building-plan.js').readBuilding>} o.building
 * @param {object} o.cell One of its `cells`.
 * @param {object} [o.shell] Its walls, where they were made over the frames before (`shellInSteps`).
 * @param {Record<string, THREE.Material>} o.materials `inside` of `createWalkInKit`.
 * @param {ReturnType<import('../props/goods-stock.js').createGoodsStock>} [o.stock] Who paints the goods on its shelves, and @param {THREE.Matrix4} [o.frame] what leads from the building's frame to the world.
 * @param {boolean} [o.whole=false] Keep the full detail of the leaves in this room at every distance.
 * @param {object} [o.list] The world's own kinds of things.
 * @param {(solids: object[]) => void} [o.onSolids] Told once what of its furniture stands in the way, as prisms of the building's frame.
 * @param {(id: number, share: { value: number } | null) => Promise<void> | void} [o.onFurnished] Told of each of its rooms (`id`) as its furniture stands, and with `places` (the world's `createPlacesLaid`) by what `share` it is seen while it comes; its light is still worked out then.
 * @param {() => Promise<void>} [o.yieldFrame] Waits for the next frame, or its next turn of one.
 * @param {(input: object, transfer: ArrayBuffer[]) => Promise<{ sky: Float32Array, lamp: Float32Array }>} [o.bakeWorker] Works out its light off the page (`bakeInteriorLightAsync`); without one the page does it, a slice at a time.
 * @param {((meshes: THREE.Mesh[]) => Promise<void> | undefined) | null} [o.toCard] Sends furniture to the card, which stays hidden until it is there: that of a hall is a hundred megabytes, too much for the frame that shows it.
 * @param {(id: number, within: number[][][], own: { isStocked: boolean }) => Promise<object>} [o.furnisher] Furnishes a room off the page (`furnishedRoom`); without one, or where it fails, the page does it, a thing at a time. Not asked where a world
 *   has its own kinds of things.
 * @param {() => boolean} [o.isAwaited] Whether somebody waits for it who sees none of it yet: its furniture need not come little by little. Workers can light the walls during the final upload once every lamp and occluder is known.
 * @returns {{ group: THREE.Group, light: { context: object, bounds: object }, ready: Promise<void>, follow: (to: THREE.Vector3) => void, dispose: () => void }} `light` is what its baked light is worked out from; `follow` is told
 *   where the sun or the moon stands, a unit in the building's frame: only what that reaches throws a shadow.
 */
export function drawCell({
  building,
  cell,
  shell = atOnce(shellInSteps(building, cell)),
  materials,
  whole = false,
  stock = null,
  frame,
  list,
  onSolids,
  onFurnished = () => {},
  places = null,
  yieldFrame = nextFrameOrTurn,
  bakeWorker,
  furnisher,
  isAwaited = () => false,
  toCard = null,
}) {
  const group = new THREE.Group(),
    { faces, panes, windows, lamps, occluders, bounds, floors, worn, gleams = [] } = shell,
    light = { bounds, windows, lamps: [...lamps], occluders: [...occluders], ...CORNERS },
    lit = [],
    goods = [], // the rows of its shelves, a set to each frame they were told in
    sunlit = cell.isSky ? null : createSunlitThings(windows, doorsOf(building, cell));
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
    const { geometry } = add(cityMesh(faces, materials.city));
    lightEvenly(geometry);
    lit.push({ ...cornersOf(geometry), isOwn: true });
    holdAlone([geometry.attributes.position, geometry.attributes.normal], false); // its light is read from them after the card has them
  }
  if (panes.faces) add(cityMesh(panes, materials.clear), false);
  const mirrored = gleamMesh(floorGleams(gleams), materials.gleam);
  if (mirrored) add(mirrored, false).receiveShadow = false;
  for (const each of worn) add(new THREE.Mesh(each, materials.footShade), false).receiveShadow = false;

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
      isStocked = Boolean(stock),
      made = furnisher && !list ? await furnisher(room.id, within, { isStocked, isAwaited: isAwaited() }).catch(() => null) : null;
    if (made) return made;
    if (isGone) return null;
    const fitted = await inTurns(fittingSteps(building, room, within, { list, isStocked }));
    return fitted && { ...fitted, goods: goodsOf(fitted.fits), meshes: await inTurns(furnitureMeshes(fitted.fits)) };
  }

  async function goOn() {
    const furnishedRooms = cell.rooms.filter(room => isFitted(building, room));
    for (const room of furnishedRooms) {
      if (!isAwaited()) await yieldFrame();
      if (isGone) return;
      const fitted = await furnished(room);
      if (isGone || !fitted) return;
      if (furnisher) await yieldFrame(); // what a worker gives comes in the middle of a frame
      if (isGone) return;
      if (room.told.hall && lamps.length) {
        const grid = lampsOverRows(lamps, room.y, fitted.solids);
        for (let i = 0; i < grid.length; i++) light.lamps[i] = grid[i];
      }
      onSolids?.(fitted.solids);
      light.occluders.push(...fitted.occluders);
      light.lamps.push(...fitted.lamps);
      const shades = !cell.isSky && footShades(fitted.occluders.map(box => ({ ...box, floor: room.y })));
      if (shades) add(new THREE.Mesh(shades, materials.footShade), false);
      for (const { rows, matrix } of fitted.goods) {
        const set = stock.stand(rows, { matrix, world: frame });
        goods.push(set);
        add(set.mesh, false);
      }
      const brought = [];
      let began = performance.now();
      for (const { stuff, thins, parts, geometry = geometryOf(parts) } of fitted.meshes) {
        const isBaked = !UNLIT.includes(stuff);
        if (isBaked) {
          // what stands in a court has the light of the open sky, and that of the court's own lamps
          if (cell.isSky) {
            geometry.setAttribute('aInteriorSky', openTo(geometry));
            geometry.setAttribute(
              'aInteriorLamp',
              new THREE.BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 3), 3),
            );
          } else lightEvenly(geometry);
          lit.push({ ...cornersOf(geometry), isOwn: !!parts });
        }
        // what a worker made is nobody else's; the corners are first lit by
        if (parts)
          for (const [name, each] of Object.entries({ ...geometry.attributes, index: geometry.index }))
            holdAlone([each], !isBaked || (name !== 'position' && name !== 'normal'));
        const mesh = new THREE.Mesh(geometry, materials[stuff === 'flame' && cell.isSky ? 'flameOpen' : stuff]);
        if (thins && stuff === 'leaf') thinWithDistance(mesh, { whole });
        mesh.castShadow = isBaked;
        if (isBaked) sunlit?.add(mesh); // (which may find that no sun reaches it)
        brought.push(mesh);
        // a full room is tens of thousands of corners: a frame between two of its meshes, unless somebody waits for it
        if (isAwaited() || performance.now() - began <= SLICE) continue;
        await yieldFrame();
        if (isGone) return;
        began = performance.now();
      }
      const standing = comeIn(brought, {
        ...{ toCard, places, isAwaited: isAwaited(), isGone: () => isGone },
        add: mesh => add(mesh, mesh.castShadow),
        come: share => onFurnished(room.id, share),
      });
      // Only the walls can be lit while the last load of furniture goes to the card.
      // Earlier rooms may still lack the lamps or shadows of a later one.
      if (room === furnishedRooms.at(-1) && !cell.isSky && bakeWorker && isAwaited()) {
        await Promise.all([standing, lightRoom(standing)]);
        return;
      }
      await standing;
      if (isGone) return;
    }
    await lightRoom();
  }

  async function lightRoom(standing) {
    await yieldFrame();
    if (isGone || (cell.isSky && !light.lamps.length)) return;
    const context = prepareInteriorBake(light);
    light.context = context;
    async function lightMesh({ geometry, position, normal, isOwn }) {
      await yieldFrame(); // the small ones are done here at once, and there are many
      if (isGone) return;
      const { sky, lamp } = await bakeInteriorLightAsync(
        { position, normal },
        { ...light, context, yieldFrame, budgetMs: SLICE, bakeWorker },
      );
      if (isGone) return;
      turnLight(sky, building.turn);
      for (const [name, values] of [...(cell.isSky ? [] : [['aInteriorSky', sky]]), ['aInteriorLamp', lamp]]) {
        // prettier-ignore
        const attribute = geometry.attributes[name];
        letGo(attribute.array);
        attribute.array = values; // as many, and nobody else's
        holdAlone([attribute]);
        attribute.onUpload(releaseArray).needsUpdate = true;
      }
      if (isOwn && !geometry.attributes.position.array) letGo(position, normal);
    }
    async function lightRest(from) {
      for (let i = from; i < lit.length && !isGone; i++) await lightMesh(lit[i]);
    }
    // Each large mesh already occupies several workers. Keep only one such furnishing in flight.
    if (standing) await Promise.all([lightMesh(lit[0]), standing.then(() => lightRest(1))]);
    else await lightRest(0);
    if (isGone) return;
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
    follow: to => sunlit?.follow(to),
    dispose() {
      isGone = true;
      group.removeFromParent();
      for (const set of goods) set.dispose();
      group.traverse(({ geometry }) => geometry?.dispose());
    },
  };
}
