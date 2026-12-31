/**
 * What stands outside a building and belongs to it, as meshes: its porches, decks, colonnades and bridges, drawn at once with its walls, and its things (canopies,
 * letters, lamps, tables and their chairs), which the workers make and which come whole, with whoever sits at them.
 *
 * @level place
 * @module
 */
import * as THREE from 'three';
import { CityFaces } from '../../geometry/builder/city-surface.js';
import { layAround } from '../../geometry/premises/around-house.js';
import { furnitureMeshes, openSteps } from '../../geometry/premises/room-furniture.js';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { nextFrameOrTurn } from '../../runtime/frames/frame-yield.js';
import { cityMesh } from '../towns/city-mesh.js';
import { comeIn } from './coming-in.js';
import { byThings } from '../../motion/visitor/places-laid.js';

/** Metres to a house within which what stands outside it is made before all else, and waited for by whoever is set down there: nobody sees it without its porch. */
export const AROUND_AWAITED = 60;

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
 * @param {object | null} [o.places] The world's `createPlacesLaid`, and @param {object | null} [o.place] what of it waits for these things (`waitAround`).
 * @returns {{ group: THREE.Group, solids: object[], make: () => Promise<object | null>, bring: (made: object, place?: object, isAwaited?: boolean) => Promise<void>, isFurnished: boolean, stands: (onSolids: (solids: object[]) => void) => Promise<void>, dispose: () => void }} `group` stands in the world; `solids` are prisms of the plan's
 *   frame; `stands` builds the things and tells what of them bars the way: `make` and then `bring`, for who does each at its time; `isAwaited` has them there whole, for one who sees none of it yet.
 */
export function drawAround({ building, around, kit, matrix, list, yieldFrame = nextFrameOrTurn, places = null, place = null }) {
  const { furnisher } = kit,
    group = new THREE.Group(),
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

  const open = { name: building.name, style: building.style, things };
  async function asked() {
    try {
      return await furnisher({ open });
    } catch {
      return null; // a world whose things are told by functions of its own
    }
  }
  // Here, a little a frame; null once nobody wants it any more.
  async function makeHere(isOver) {
    const furnished = await overTurns(openSteps(open, { list }), yieldFrame, isOver);
    if (isOver()) return null;
    const meshes = await overTurns(furnitureMeshes(furnished.fits), yieldFrame, isOver);
    return isOver() ? null : { solids: furnished.solids, meshes };
  }
  // By a worker, all of one stuff in one mesh. On a slow device all of them may be seconds deep in work they began before: people wait for these
  // things, so the page then begins as well, and what is ready first is taken.
  async function make() {
    if (!furnisher || list) return makeHere(() => isGone);
    let hasCome = false;
    const answer = asked().then(made => {
        hasCome = !!made;
        return made;
      }),
      soon = await Promise.race([answer, new Promise(resolve => setTimeout(resolve, PATIENCE, 'nobody'))]);
    if (isGone) return null;
    if (soon && soon !== 'nobody') return soon;
    return (await makeHere(() => isGone || hasCome)) ?? (isGone ? null : answer);
  }
  async function bring(made, waiting = place, isAwaited = false) {
    if (isGone || !made?.meshes) return;
    const meshes = made.meshes.map(({ stuff, parts, geometry = geometryOf(parts) }) => {
      const mesh = new THREE.Mesh(geometry, kit.inside[stuff === 'flame' ? 'flameOpen' : stuff]);
      mesh.matrix.copy(matrix);
      mesh.matrixWorld.copy(matrix); // (the group stands in the world as it is)
      mesh.matrixWorldNeedsUpdate = true;
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = stuff !== 'clear' && stuff !== 'flame';
      mesh.receiveShadow = true;
      if (!mesh.castShadow) mesh.renderOrder = 2;
      return mesh;
    });
    await comeIn(meshes, {
      ...{ toCard: kit.toCard, places, isAwaited, isGone: () => isGone },
      add: mesh => group.add(mesh),
      come: share => waiting?.come(share),
    });
  }
  async function stands(onSolids) {
    if (!things.length) return;
    const made = await make();
    if (isGone || !made) return;
    onSolids(made.solids);
    await bring(made);
  }
  return {
    ...{ group, solids, stands, make, bring, isFurnished: things.length > 0 },
    dispose() {
      isGone = true;
      group.removeFromParent();
      group.traverse(({ geometry }) => geometry?.dispose());
    },
  };
}

const SPAN = 4, // milliseconds a turn of a frame
  PATIENCE = 250; // milliseconds for which a worker is waited for alone

async function overTurns(steps, yieldFrame, isGone) {
  let step = steps.next(),
    began = performance.now();
  while (!step.done) {
    if (performance.now() - began > SPAN) {
      await yieldFrame();
      if (isGone()) return [];
      began = performance.now();
    }
    step = steps.next();
  }
  return step.value;
}

/**
 * Where the things stand that are told round a house, in the world.
 *
 * @param {object} plan Of it are read `at`, `y` and `turn`. @param {object} around
 * @returns {{ x: number, y: number, z: number }[]}
 */
export function thingsAround({ at = [0, 0], y = 0, turn = 0 }, around) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return (around?.things ?? []).flatMap(({ places = [{}], x = 0, z = 0, y: level = 0 }) =>
    places.flatMap(place => {
      const [px = x, pz = z] = Array.isArray(place) ? place : [place.x, place.z];
      if (!Number.isFinite(px) || !Number.isFinite(pz)) return [];
      return [{ x: at[0] + px * cos + pz * sin, y: y + (place.y ?? level), z: at[1] - px * sin + pz * cos }];
    }),
  );
}

/**
 * Tells the world that these things are still to come: whoever sits at them waits for them.
 *
 * @param {ReturnType<import('../../motion/visitor/places-laid.js').createPlacesLaid> | null | undefined} places
 * @param {object} plan @param {object} around
 * @returns {{ x: number, y: number, z: number, radius: number, holds: Function, place: object } | null} The round they stand in; null where there are none, or nobody asks.
 */
export function waitAround(places, plan, around) {
  const things = thingsAround(plan, around);
  if (!places || !things.length) return null;
  const mean = name => things.reduce((sum, thing) => sum + thing[name], 0) / things.length,
    [x, y, z] = [mean('x'), mean('y'), mean('z')],
    radius = Math.max(...things.map(thing => Math.hypot(thing.x - x, thing.z - z))) + 2,
    ball = { x, y, z, radius, holds: byThings(things) };
  return { ...ball, place: places.wait(ball) };
}
