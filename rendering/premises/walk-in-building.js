/**
 * A building one walks into, out of a plan as data: its outside stands at once; its rooms are built as somebody comes near, behind the very doors and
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
import { keepOnPage } from '../../geometry/meshes/geometry-view.js';
import { cardOnly } from '../../geometry/rooms/card-only.js';
import { buildOutside } from '../../geometry/premises/building-outside.js';
import { readBuilding } from '../../geometry/premises/building-plan.js';
import { buildingSolids, placePrism } from '../../geometry/premises/building-solids.js';
import { createRoomSight } from '../../geometry/premises/room-sight.js';
import { fillQuadIndices } from '../../geometry/meshes/quad-parts.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { createPrismField } from '../../motion/solids/prism-field.js';
import { cityMesh } from '../towns/city-mesh.js';
import { comersOf } from '../../motion/visitor/world-comers.js';
import { isFitted } from '../../geometry/premises/room-fittings.js';
import { drawAround, waitAround } from './drawn-around.js';
import { drawCell } from './drawn-cell.js';
import { drawDoor } from './drawn-door.js';
import { drawLift } from './drawn-lift.js';
import { isInReach } from '../../math/numbers/kept-in-reach.js';

const NONE = new Set(),
  THERE = Object.freeze({ value: 1 }),
  ON_FLOOR = 0.5, // metres above their feet by which one tells what floor somebody is on
  AWAITED = 45; // metres to the things round a house for which one waits who is set down there

/** How far off things are done, metres. */
export const WALK_IN = Object.freeze({
  builds: 55, // its first rooms are built when somebody is so near to it
  seesIn: 38, // farther off its windows are painted
  forgets: 95, // and its rooms are let go
  doors: 60, // its doors are drawn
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
 * @returns {{ building: object, group: THREE.Group, field: object, doors: object[], lifts: object[], update: (dt: number, frame: { camera: THREE.Camera, bodies?: object[], visitor?: object, soon?: number[][] }) => void,
 *   settle: () => Promise<void>, told: { seen: number, built: number, shells: number, within: boolean, furnished: boolean }, dispose: () => void }} `update` takes who is near its doors as `bodies` (`{ x, y, z, vx, vz, radius }`, y
 *   their feet), and as `visitor` the one of them whose `vx` and `vz` a revolving door may turn, whose `y` a lift raises, as it does that of all who stand in it, and whose look the camera's is, and as `lightDir` where the sun or moon stands, a unit; `soon` tells where the eye will be in a moment (`createForesight`), and what one is making for is built before they are there; `settle` waits for the rooms begun; `told` counts the rooms drawn now, those built,
 *   those whose walls had to be built in the frame that showed them, whether the eye is in one of them and whether the first rooms seen on this approach have been furnished.
 */
export function createWalkInBuilding({ plan, around = plan.around, kit, parent, spaces = null, list, reach = {}, yieldFrame }) {
  const building = readBuilding(plan),
    { cells, doors, at, y, turn, outline, base, top } = building,
    far = { ...WALK_IN, ...reach },
    group = new THREE.Group(), // in the world, as the materials of a town's outside take it
    stands = new THREE.Group(), // in the plan's frame
    sight = createRoomSight(building),
    field = createPrismField(buildingSolids(building)),
    courts = cells.filter(({ isSky, rooms }) => isSky && rooms.some(room => room.told.things)).map(({ id }) => id), // what stands in them is seen from all round
    built = new Map(), // the rooms there are, by their numbers, the last seen at the end
    hung = new Map(), // the doors, likewise
    raised = new Map(), // the lifts one has come near to, by their names
    takeAway = [],
    told = { seen: 0, built: 0, shells: 0, within: false, furnished: false },
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    toPlan = ([x, z]) => [(x - at[0]) * cos - (z - at[1]) * sin, (x - at[0]) * sin + (z - at[1]) * cos],
    toWorld = ([x, z]) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos],
    [xs, zs] = [outline.map(point => point[0]), outline.map(point => point[1])],
    [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const works = new Set(), // the rooms being furnished and lit
    comers = comersOf(parent),
    places = comers?.places ?? null,
    laid = new Map(); // the rooms whose furniture stands or comes: how much of it is seen
  let isGone = false,
    isRoundBegun = false; // the things that stand round it
  group.name = building.name;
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
  hold(field, takeAway);
  const place = placePrism(building),
    prismsOf = solids => createPrismField(solids.map(place)),
    beside = around
      ? drawAround({ building, around, kit, matrix: stands.matrix, list, yieldFrame: yieldFrame ?? kit.turns.join(), places })
      : null;
  if (beside) {
    group.add(beside.group);
    if (beside.solids.length) hold(prismsOf(beside.solids), takeAway);
  }
  // The world's keeper has what stands round it made as somebody comes, the nearest first of all that is near, and whoever is set down here waits for it.
  const comer = beside?.isFurnished && !yieldFrame && comers ? aboutThings() : null;
  if (comer) takeAway.push(comers.add([comer]).drop);
  function aboutThings() {
    const { place, ...ball } = waitAround(places, plan, around) ?? { x: at[0], y, z: at[1], radius: Math.max(x1 - x0, z1 - z0) };
    place?.drop(); // (the keeper has one of its own for it)
    return {
      ...ball,
      ...{ reach: () => far.around, awaited: AWAITED, stays: true, make: beside.make },
      stand(made, _isShown, own) {
        if (made?.solids?.length) hold(prismsOf(made.solids), takeAway);
        void beside.bring(made, own);
        return { comes: true, show() {}, letGo() {} };
      },
    };
  }

  // ── Its outside, with a pane in every window: painted, or clear where the room behind it is there ──
  const { faces, painted, panes, lids } = buildOutside(building),
    outside = cityMesh(faces, kit.outside),
    behind = cityMesh(painted, kit.painted),
    before = new THREE.Mesh(new THREE.BufferGeometry(), kit.window),
    above = lids.map(lid => ({ cell: lid.cell, mesh: cityMesh(lid.faces, kit.outside) }));
  for (const { geometry } of [outside, behind]) cardOnly(geometry.applyMatrix4(stands.matrix), { isOwn: true });
  // the clear panes are the same faces, of which each mesh draws its own
  for (const [name, attribute] of Object.entries(behind.geometry.attributes)) before.geometry.setAttribute(name, attribute);
  before.geometry.setIndex(behind.geometry.index.clone());
  for (const { geometry } of [behind, before]) keepOnPage([geometry.index]); // written anew whenever a room is drawn or let go
  before.geometry.boundingSphere = behind.geometry.boundingSphere;
  behind.castShadow = before.castShadow = before.receiveShadow = false;
  before.renderOrder = 2;
  for (const { mesh } of above) {
    mesh.geometry.applyMatrix4(stands.matrix);
    mesh.castShadow = false; // the sun falls in through them
  }
  group.add(outside, behind, before, ...above.map(({ mesh }) => mesh));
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

  // ── Its rooms ──
  const cellOf = id => cells.find(each => each.id === id),
    fitted = new Set(building.rooms.filter(room => isFitted(building, room)).map(({ id }) => id)),
    isLaid = id => cellOf(id).rooms.every(room => !fitted.has(room.id) || laid.has(room.id));
  // Whoever sits in a room is seen with its furniture, and not before.
  const seats =
    fitted.size && places
      ? places.keep({
          ...{ x: toWorld([(x0 + x1) / 2, (z0 + z1) / 2])[0], z: toWorld([(x0 + x1) / 2, (z0 + z1) / 2])[1] },
          radius: Math.hypot(x1 - x0, z1 - z0) / 2 + 1,
          holds(px, py, pz) {
            const [u, v] = toPlan([px, pz]),
              foot = py - y + ON_FLOOR,
              room = building.rooms.find(
                each => foot >= each.y && foot < each.y + each.height && each.parts.some(part => insidePolygon(part, u, v)),
              );
            return room && fitted.has(room.id) ? (laid.get(room.id)?.value ?? 0) : 1;
          },
        })
      : null;
  if (seats) takeAway.push(seats.drop);
  function buildRoom(id) {
    const removals = [],
      cell = cellOf(id),
      drawn = drawCell({
        ...{ building, cell, materials: kit.inside, whole: kit.whole, stock: kit.stock, frame: stands.matrix, list },
        ...{ yieldFrame: yieldFrame ?? kit.turns.join(), bakeWorker: kit.bakeWorker, toCard: kit.toCard },
        furnisher: kit.furnisher && ((room, within, own) => kit.furnisher({ ...own, plan, id: room, within })),
        onSolids(solids) {
          if (solids.length) hold(prismsOf(solids), removals);
        },
        places,
        async onFurnished(room, share) {
          laid.set(room, share ?? THERE);
          await seats?.come(share);
          if (laid.get(room) === share) laid.set(room, THERE); // (the share is somebody else's next)
        },
      });
    if (kit.stock && !kit.stock.near.parent) parent.add(kit.stock.near);
    drawn.group.visible = false;
    stands.add(drawn.group);
    built.set(id, { ...drawn, removals });
    const work = drawn.ready
      .then(() => {
        for (const each of hung.values()) if (sidesOf(each.door).includes(id)) lightDoor(each);
      })
      .finally(() => works.delete(work));
    works.add(work);
  }
  function letGo(id) {
    const drawn = built.get(id);
    drawn.dispose();
    for (const remove of drawn.removals) remove();
    built.delete(id);
    for (const room of cellOf(id).rooms) laid.delete(room.id);
    seats?.changed();
  }
  const sidesOf = door => [door.a, door.b].map(room => (room === null || building.rooms[room].isSky ? null : building.rooms[room].cell)),
    lightDoor = each =>
      each.lightBy(sidesOf(each.door).map(id => (id === null ? null : built.get(id)?.light.context ? built.get(id).light : null)));
  function hang(door) {
    const each = drawDoor({ door, building, materials: kit.inside });
    lightDoor(each);
    stands.add(each.group);
    hung.set(door.id, each);
    if (door.lift) liftOf(door.lift).dress(each);
    return each;
  }
  function liftOf(name) {
    if (!raised.has(name)) {
      const lift = building.lifts.find(each => each.name === name),
        drawn = drawLift({ lift, materials: kit.inside, base: y, toWorld });
      stands.add(drawn.group);
      for (const each of drawn.fields) hold(each, takeAway);
      raised.set(name, { ...drawn, cell: building.rooms.find(room => room.name === name).cell });
    }
    return raised.get(name);
  }
  const looks = { from: [0, 0, 0], way: [0, 0, 0] },
    ahead = new THREE.Vector3();
  // The lifts run, and bear up whoever stands in them.
  function runLifts(dt, bodies, visitor, camera) {
    const people = bodies.map(({ x, y: up, z, vx, vz, radius }) => {
      const [px, pz] = toPlan([x, z]);
      return { x: px, y: up - y, z: pz, vx: vx * cos - vz * sin, vz: vx * sin + vz * cos, radius };
    });
    camera.getWorldDirection(ahead);
    [looks.way[0], looks.way[1], looks.way[2]] = [ahead.x * cos - ahead.z * sin, ahead.y, ahead.x * sin + ahead.z * cos];
    for (const lift of raised.values()) {
      const { rose, aboard } = lift.step(dt, people, visitor && looks);
      if (rose) for (const person of aboard) bodies[people.indexOf(person)].y += rose;
    }
  }

  const eye = new THREE.Vector3(),
    matrix = new THREE.Matrix4(),
    turned = { vx: 0, vz: 0 },
    sun = new THREE.Vector3(),
    isShut = door => hung.get(door.id)?.isShut() ?? false,
    isClosed = door => hung.get(door.id)?.isClosed() ?? false,
    ask = { eye: [0, 0, 0], matrix: matrix.elements, reach: far.seesIn, isShut, isClosed };
  const awayFrom = (ex, ey, ez) =>
    Math.hypot(Math.max(x0 - ex, 0, ex - x1), Math.max(base - ey, 0, ey - top), Math.max(z0 - ez, 0, ez - z1));
  // Where one who makes for this house will be when they come to it, in the plan's frame; null for whoever goes by.
  function comingTo(soon) {
    for (const [x, up, z] of soon) {
      const [px, pz] = toPlan([x, z]);
      if (awayFrom(px, up - y, pz) < far.meant) return [px, up - y, pz];
    }
    return null;
  }
  function buildNext(seen, home, from, coming) {
    if (works.size || isGone) return;
    const missing = nextToBuild(seen, home, from, coming);
    if (missing !== null) buildRoom(missing);
  }
  let isNear = false;
  function update(dt, { camera, bodies = [], visitor = null, soon = [], lightDir = null }) {
    eye.setFromMatrixPosition(camera.matrixWorld);
    const [ex, ez] = toPlan([eye.x, eye.z]),
      ey = eye.y - y,
      away = awayFrom(ex, ey, ez),
      coming = comingTo(soon);
    if (away > far.forgets && !coming) for (const id of [...built.keys()]) letGo(id);
    if (beside && !comer && !isRoundBegun && away < far.around) {
      isRoundBegun = true;
      const work = beside.stands(solids => solids.length && hold(prismsOf(solids), takeAway)).finally(() => works.delete(work));
      works.add(work);
    }
    isNear = isInReach(isNear, away, far.doors);
    for (const door of doors) if (door.isOuter && (isNear || coming) && !hung.has(door.id)) hang(door);
    if (!isNear) {
      for (const each of hung.values()) each.group.visible = false;
      glaze(() => false);
      for (const each of built.values()) each.group.visible = false;
      told.seen = 0;
      told.within = false;
      told.furnished = false;
      if (coming) buildNext(NONE, null, [ex, ey, ez], coming);
      told.built = built.size;
      return;
    }
    if (raised.size) {
      [looks.from[0], looks.from[1], looks.from[2]] = [ex, ey, ez];
      runLifts(dt, bodies, visitor, camera);
    }
    for (const each of hung.values()) each.step(dt, bodies);
    if (visitor)
      for (const { motions } of hung.values())
        for (const motion of motions)
          if (motion.carry?.(visitor, turned)) {
            visitor.vx = turned.vx;
            visitor.vz = turned.vz;
          }
    [ask.eye[0], ask.eye[1], ask.eye[2]] = [ex, ey, ez];
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(stands.matrix);
    const seen = sight.look(ask),
      home = sight.cellAt(ex, ey, ez);
    told.within = home !== null;
    // from within, a room that is seen and not there would be a hole: its walls are built at once
    if (home !== null)
      for (const id of seen)
        if (!built.has(id)) {
          buildRoom(id);
          told.shells++;
        }
    // At a direct arrival the walls can precede the chairs. Once the first view is furnished,
    // building the next room must never make those already seated disappear.
    if (plan.peopleAtDoors != null && !told.furnished && told.seen && !works.size) told.furnished = true;
    if (away < far.builds || coming) buildNext(seen, home, [ex, ey, ez], coming);
    if (lightDir) sun.set(lightDir.x * cos - lightDir.z * sin, lightDir.y, lightDir.x * sin + lightDir.z * cos);
    for (const [id, each] of built) {
      each.group.visible = seen.has(id) || courts.includes(id);
      if (lightDir && each.group.visible) each.follow(sun);
    }
    // a pane is clear once the rooms one sees by it stand, those behind an open side too: else the sky would show through the house
    // (from outside, once its furniture does too: nobody sees a hall fill up. From within one looks out by them at once)
    const isReady = id => built.has(id) && (home !== null || isLaid(id)),
      isThere = id => isReady(id) || !seen.has(id);
    glaze(
      id => isReady(id) && seen.has(id) && [...sight.wide.get(id)].every(next => isThere(next) && [...sight.wide.get(next)].every(isThere)),
    );
    for (const door of doors) {
      const isSeen = sidesOf(door).some(id => id !== null && seen.has(id) && built.has(id));
      if (isSeen && !hung.has(door.id)) hang(door);
      const each = hung.get(door.id);
      if (each) each.group.visible = isSeen || (door.isOuter && home === null);
    }
    for (const { group: cabin, cell } of raised.values()) cabin.visible = seen.has(cell);
    keepFew(seen);
    told.seen = [...seen].filter(id => built.has(id)).length;
    told.built = built.size;
  }
  // What is seen comes first, then what lies next to it, the nearest first of each.
  function nextToBuild(seen, home, eyeAt, coming) {
    const [ex, , ez] = eyeAt,
      farTo = (id, [fx, fy, fz] = eyeAt) => {
        const { rooms, y0, y1 } = cells.find(cell => cell.id === id);
        return (
          Math.min(...rooms.flatMap(room => room.parts.flat().map(([x, z]) => Math.hypot(x - fx, z - fz)))) + Math.abs((y0 + y1) / 2 - fy)
        );
      },
      nearest = (ids, from) => ids.filter(id => !built.has(id)).sort((a, b) => farTo(a, from) - farTo(b, from))[0] ?? null,
      // a pane is painted until what lies behind the open sides of its room stands too: that comes before a room of its own farther in
      waitedFor = [...seen]
        .filter(id => built.has(id))
        .flatMap(id => [...sight.wide.get(id)].flatMap(next => [next, ...sight.wide.get(next)])),
      first = nearest(waitedFor.filter(id => seen.has(id))) ?? nearest([...seen]);
    if (home === null) {
      const here = courts.find(
        id => !built.has(id) && cells.find(cell => cell.id === id).rooms.some(room => room.parts.some(part => insidePolygon(part, ex, ez))),
      );
      if (here !== undefined) return here; // one stands in it, and would see people sit on nothing until all behind its glass is there
    }
    if (first !== null) return first;
    // a court is looked into from every side of the house: what stands there comes before the rooms next door
    const court = nearest(courts);
    if (court !== null) return court;
    if (built.size > seen.size + far.most) return null;
    const beside = nearest([...seen].flatMap(id => [...sight.next.get(id)]));
    if (beside !== null) return beside;
    if (home !== null) return null;
    // behind the door they make for first
    return nearest(
      doors.filter(door => door.isOuter && door.b === null).map(door => building.rooms[door.a].cell),
      coming ?? eyeAt,
    );
  }
  function keepFew(seen) {
    for (const id of seen) {
      const each = built.get(id);
      if (!each) continue;
      built.delete(id);
      built.set(id, each);
    }
    if (built.size <= seen.size + far.most * 2) return;
    const oldest = built.keys().next().value;
    if (!seen.has(oldest) && !courts.includes(oldest)) letGo(oldest);
  }
  return {
    ...{ building, group, field, update, told },
    get doors() {
      return [...hung.values()];
    },
    get lifts() {
      return [...raised.values()];
    },
    async settle() {
      while (works.size) await Promise.all(works);
    },
    dispose() {
      isGone = true;
      for (const id of [...built.keys()]) letGo(id);
      for (const each of [...hung.values(), ...raised.values()]) each.dispose();
      for (const remove of takeAway) remove();
      beside?.dispose();
      for (const mesh of [outside, behind, before, ...above.map(({ mesh }) => mesh)]) mesh.geometry.dispose();
      group.removeFromParent();
    },
  };
}
