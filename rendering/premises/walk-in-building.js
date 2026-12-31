/**
 * A building one walks into, out of a plan as data: its outside stands at once, made by a worker where there is one; the plan of its rooms is read and they are built as somebody comes near, behind the very doors and
 * windows one sees them by, and only those that can be seen are drawn. There is no loading and no other scene: a walker goes in at the door.
 *
 * ```js
 * const plan = {
 *   name: 'Reading room',
 *   outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *   storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
 * };
 * const kit = createWalkInKit({ mirrored: skyTexture }),
 *   building = createWalkInBuilding({ plan, kit, parent: scene, spaces });
 * // each frame:
 * kit.update(dt, daylight); // the sky's light now, as `updateRoomLight` takes it
 * building.update(dt, { camera, bodies: [visitor] });
 * ```
 *
 * The form of a plan is in docs/walk-in-buildings.md.
 *
 * @level place
 * @need a building one walks into through its own door, with rooms, stairs and furniture
 * @module
 */
import * as THREE from 'three';
import { fillQuadIndices } from '../../geometry/meshes/quad-parts.js';
import { keepOnPage } from '../../geometry/meshes/geometry-view.js';
import { buildingSteps, readBuilding } from '../../geometry/premises/building-plan.js';
import { placePrism } from '../../geometry/premises/building-solids.js';
import { houseShell } from '../../geometry/premises/house-shell.js';
import { cardOnly } from '../../geometry/rooms/card-only.js';
import { isInReach } from '../../math/numbers/kept-in-reach.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { createPrismField } from '../../motion/solids/prism-field.js';
import { comersOf } from '../../motion/visitor/world-comers.js';
import { cityMesh } from '../towns/city-mesh.js';
import { AROUND_AWAITED, drawAround, waitAround } from './drawn-around.js';
import { createWalkInRooms } from './walk-in-rooms.js';

const ON_FLOOR = 0.5, // metres above their feet by which one tells what floor somebody is on
  AT_THE_DOOR = 12, // metres from a house at which its plan is read there and then, if it has not come
  SLICE = 2; // milliseconds of reading in one turn of a frame

/** How far off things are done, metres. */
export const WALK_IN = Object.freeze({
  builds: 55, // its first rooms are built when somebody is so near to it
  seesIn: 38, // farther off its windows are painted
  forgets: 95, // and its rooms are let go
  doors: 60, // its doors are drawn
  reads: 60, // the plan of its rooms is read, begun well before that
  around: 160, // the canopies, letters and lamps outside it are built, and stay
  most: 14, // rooms kept beside those that are seen
  meant: 12, // who will be so near to it in a moment is coming here: its first rooms are begun, however far off they are yet
});

/**
 * Stands a building.
 *
 * @param {object} o
 * @param {object} o.plan As docs/walk-in-buildings.md has it.
 * @param {object} [o.around] What stands outside it and belongs to it, in the same chapter; the plan's own word `around` unless given. Its steps, ramps and paving are laid with the ground (`groundAround`).
 * @param {ReturnType<import('./walk-in-kit.js').createWalkInKit>} o.kit What all buildings share.
 * @param {THREE.Object3D} o.parent
 * @param {ReturnType<import('../../motion/solids/spaces.js').createSpaces>} [o.spaces] The walker's, to be told its floors and walls.
 * @param {object} [o.list] The world's own kinds of things.
 * @param {Partial<typeof WALK_IN>} [o.reach] Of {@link WALK_IN}, what is otherwise.
 * @param {() => Promise<void>} [o.yieldFrame] Waits for the next frame, while a room is built; else all rooms of a kit share one budget of each frame.
 * @returns {{ building: object | null, whole: () => ReturnType<typeof readBuilding>, ready: Promise<void>, group: THREE.Group, field: object | null, doors: object[], lifts: object[], update: (dt: number, frame: { camera: THREE.Camera, bodies?: object[], visitor?: object, soon?: number[][] }) => void,
 *   settle: () => Promise<void>, told: { seen: number, built: number, shells: number, within: boolean, furnished: boolean }, dispose: () => void }} `ready` once its outside stands and bars the way: at once without workers.
 *   `building` is what is known of it: from then on what is `told` of a `houseShell`, and once somebody has come near the building as `readBuilding` gives it, which `whole` reads there and then for whoever
 *   cannot wait. `update` takes who is near its doors as `bodies` (`{ x, y, z, vx, vz, radius }`, y
 *   their feet), and as `visitor` the one of them whose `vx` and `vz` a revolving door may turn, whose `y` a lift raises, as it does that of all who stand in it, and whose look the camera's is, and as `lightDir` where the sun or moon stands, a unit; `soon` tells where the eye will be in a moment (`createForesight`), and what one is making for is built before they are there; `settle` waits for the rooms begun; `told` counts the rooms drawn now, those built,
 *   those whose walls had to be built in the frame that showed them, whether the eye is in one of them and whether the first rooms seen on this approach have been furnished.
 */
export function createWalkInBuilding({ plan, around = plan.around, kit, parent, spaces = null, list, reach = {}, yieldFrame }) {
  const { at = [0, 0], y = 0, turn = 0 } = plan,
    far = { ...WALK_IN, ...reach },
    group = new THREE.Group(), // in the world, as the materials of a town's outside take it
    stands = new THREE.Group(), // in the plan's frame
    takeAway = [],
    told = { seen: 0, built: 0, shells: 0, within: false, furnished: false },
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    toPlan = ([x, z]) => [(x - at[0]) * cos - (z - at[1]) * sin, (x - at[0]) * sin + (z - at[1]) * cos],
    toWorld = ([x, z]) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos],
    [xs, zs] = [plan.outline.map(point => point[0]), plan.outline.map(point => point[1])],
    [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)],
    [middleX, middleZ] = toWorld([(x0 + x1) / 2, (z0 + z1) / 2]),
    ball = { x: middleX, z: middleZ, radius: Math.hypot(x1 - x0, z1 - z0) / 2 + 1 },
    comers = comersOf(parent),
    places = comers?.places ?? null,
    place = placePrism({ at, y, turn }),
    prismsOf = solids => createPrismField(solids.map(place));
  let shell = null,
    whole = null, // its plan, once read
    rooms = null,
    isGone = false;
  group.name = plan.name;
  stands.position.set(at[0], y, at[1]);
  stands.rotation.y = turn;
  stands.updateMatrix();
  group.add(stands);
  parent.add(group);
  function hold(prisms, removals) {
    if (!spaces) return;
    removals.push(spaces.addOverhead(prisms));
    removals.push(spaces.solids.add(prisms));
  }

  // ── Its outside ──
  function standShell(made) {
    if (isGone) return;
    const field = createPrismField(made.solids),
      beside = made.around
        ? drawAround({ laid: made.around, kit, matrix: stands.matrix, list, yieldFrame: yieldFrame ?? kit.turns.join(), places })
        : null,
      outside = drawOutside(made, kit);
    hold(field, takeAway);
    group.add(...outside.meshes);
    if (beside) {
      group.add(beside.group);
      if (beside.solids.length) hold(prismsOf(beside.solids), takeAway);
    }
    // The world's keeper has what stands round it made as somebody comes, the nearest first of all that is near, and whoever is set down here waits for it.
    const isKept = beside?.isFurnished && !yieldFrame && !!comers;
    if (isKept) takeAway.push(comers.add([aboutThings(beside)]).drop);
    shell = { ...{ told: made.told, field, beside, outside }, isRoundBegun: !beside || isKept };
  }
  function aboutThings(beside) {
    const { place: waits, ...about } = waitAround(places, plan, around) ?? { x: at[0], y, z: at[1], radius: Math.max(x1 - x0, z1 - z0) };
    waits?.drop(); // (the keeper has one of its own for it)
    return {
      ...about,
      ...{ reach: () => far.around, awaited: AROUND_AWAITED, stays: true, make: beside.make },
      stand(made, _isShown, own, isAwaited) {
        if (made?.solids?.length) hold(prismsOf(made.solids), takeAway);
        return { comes: true, ready: beside.bring(made, own, isAwaited), show() {}, letGo() {} };
      },
    };
  }
  const readNow = () => (whole ??= readBuilding(plan)),
    makeHere = () => houseShell({ plan, around, building: readNow() }),
    asked = kit.sheller?.({ plan, around }).catch(() => null), // (one told by functions of its own goes to no worker)
    ready = asked ? asked.then(made => isGone || standShell(made ?? makeHere())) : Promise.resolve();
  if (!asked) standShell(makeHere());

  // ── Its rooms, once somebody comes near ──
  // Whoever sits in a room is seen with its furniture, and not before.
  const seats =
    places?.keep({
      ...ball,
      holds(px, py, pz) {
        const [u, v] = toPlan([px, pz]),
          foot = py - y + ON_FLOOR;
        if (rooms) return rooms.shareAt(u, v, foot);
        return shell && foot >= shell.told.base && foot < shell.told.top && insidePolygon(shell.told.outline, u, v) ? 0 : 1;
      },
    }) ?? null;
  if (seats) takeAway.push(seats.drop);
  function openUp(building) {
    if (rooms || isGone) return;
    whole = building;
    rooms = createWalkInRooms({
      ...{ building, plan, kit, parent, stands, list, places, far, yieldFrame },
      house: {
        ...{ frame: { toPlan, toWorld, cos, sin }, hold, prismsOf, told, glaze: shell.outside.glaze },
        onSeats: { come: async share => void (await seats?.come(share)), changed: () => seats?.changed() },
      },
    });
    seats?.changed();
  }
  // A little of each frame, for a great house is read in a tenth of a second.
  async function readSlowly() {
    const steps = buildingSteps(plan),
      turnOf = kit.turns.join();
    for (let step = steps.next(), began = performance.now(); ; step = steps.next()) {
      if (whole || isGone) return whole;
      if (step.done) return step.value;
      if (performance.now() - began < SLICE) continue;
      await turnOf();
      began = performance.now();
    }
  }
  const isRead = !yieldFrame && !!comers; // by the keeper, who has it there before one can be at the door, and before one is set down here
  if (isRead)
    takeAway.push(
      comers.add([
        {
          ...{ ...ball, y },
          ...{ reach: () => far.reads, awaited: far.doors, stays: true, make: readSlowly },
          stand(building) {
            if (!shell) return null;
            if (building) openUp(building);
            return { show() {}, letGo() {} };
          },
        },
      ]).drop,
    );

  const eye = new THREE.Vector3(),
    awayFrom = (ex, ey, ez) => {
      const { base, top } = shell.told;
      return Math.hypot(Math.max(x0 - ex, 0, ex - x1), Math.max(base - ey, 0, ey - top), Math.max(z0 - ez, 0, ez - z1));
    };
  // Where one who makes for this house will be when they come to it, in the plan's frame; null for whoever goes by.
  function comingTo(soon) {
    for (const [x, up, z] of soon) {
      const [px, pz] = toPlan([x, z]);
      if (awayFrom(px, up - y, pz) < far.meant) return [px, up - y, pz];
    }
    return null;
  }
  let isNear = false,
    round = null; // the things round it being made, where no keeper does it
  function update(dt, { camera, bodies = [], visitor = null, soon = [], lightDir = null }) {
    if (!shell) return;
    eye.setFromMatrixPosition(camera.matrixWorld);
    const [ex, ez] = toPlan([eye.x, eye.z]),
      ey = eye.y - y,
      away = awayFrom(ex, ey, ez),
      coming = comingTo(soon);
    if (!shell.isRoundBegun && away < far.around) {
      shell.isRoundBegun = true;
      round = shell.beside.stands(solids => solids.length && hold(prismsOf(solids), takeAway)).finally(() => (round = null));
    }
    isNear = isInReach(isNear, away, far.doors);
    if (!rooms && (isRead && !whole ? away < AT_THE_DOOR : isNear || coming)) openUp(readNow());
    rooms?.update(dt, { camera, bodies, visitor, lightDir }, { eye: [ex, ey, ez], away, isNear, coming });
  }
  return {
    ...{ group, update, told, ready },
    whole: readNow,
    get building() {
      return whole ?? shell?.told ?? null;
    },
    get field() {
      return shell?.field ?? null;
    },
    get doors() {
      return rooms?.doors() ?? [];
    },
    get lifts() {
      return rooms?.lifts() ?? [];
    },
    async settle() {
      await ready;
      await round;
      await rooms?.settle();
    },
    dispose() {
      isGone = true;
      rooms?.dispose();
      for (const remove of takeAway) remove();
      shell?.beside?.dispose();
      shell?.outside.dispose();
      group.removeFromParent();
    },
  };
}

// Its walls, with a pane in every window: painted, or clear where the room behind it is there.
function drawOutside({ walls, painted, panes, lids }, kit) {
  const outside = cityMesh(walls, kit.outside),
    behind = cityMesh(painted, kit.painted),
    before = new THREE.Mesh(new THREE.BufferGeometry(), kit.window),
    above = lids.map(lid => ({ cell: lid.cell, mesh: cityMesh(lid.walls, kit.outside) }));
  for (const mesh of [outside, behind, ...above.map(lid => lid.mesh)]) cardOnly(mesh.geometry, { isOwn: true });
  // the clear panes are the same faces, of which each mesh draws its own
  for (const [name, attribute] of Object.entries(behind.geometry.attributes)) before.geometry.setAttribute(name, attribute);
  before.geometry.setIndex(behind.geometry.index.clone());
  for (const { geometry } of [behind, before]) keepOnPage([geometry.index]); // written anew whenever a room is drawn or let go
  before.geometry.boundingSphere = behind.geometry.boundingSphere;
  behind.castShadow = before.castShadow = before.receiveShadow = false;
  before.renderOrder = 2;
  for (const { mesh } of above) mesh.castShadow = false; // the sun falls in through them
  const meshes = [outside, behind, before, ...above.map(({ mesh }) => mesh)];
  let shownPanes = null;
  function glaze(isDrawn) {
    for (const { cell, mesh } of above) mesh.visible = !isDrawn(cell);
    const clear = panes.filter(pane => pane.cells.length && pane.cells.every(isDrawn)),
      key = clear.map(({ first }) => first).join();
    if (key === shownPanes) return;
    shownPanes = key;
    for (const [mesh, own] of [
      [behind, panes.filter(pane => !clear.includes(pane))],
      [before, clear.filter(({ isDoor }) => !isDoor)],
    ]) {
      const { index } = mesh.geometry;
      own.forEach(({ first }, i) => fillQuadIndices(index.array.subarray(i * 6, i * 6 + 6), first, 1));
      mesh.geometry.setDrawRange(0, own.length * 6);
      index.needsUpdate = true;
      mesh.visible = own.length > 0;
    }
  }
  glaze(() => false);
  return {
    ...{ meshes, glaze },
    dispose() {
      for (const { geometry } of meshes) geometry.dispose();
    },
  };
}
