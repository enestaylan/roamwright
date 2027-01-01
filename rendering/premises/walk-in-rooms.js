/**
 * The rooms of a building one walks into, with their doors and lifts: built as somebody comes near, behind the very doors and windows one sees them by, and only those that can be seen are drawn.
 * `createWalkInBuilding` opens them once its plan has been read.
 *
 * @level place
 * @module
 */
import * as THREE from 'three';
import { isFitted } from '../../geometry/premises/room-fittings.js';
import { createRoomSight } from '../../geometry/premises/room-sight.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { pageShare } from '../../runtime/frames/frame-share.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { drawCell, shellInSteps } from './drawn-cell.js';
import { drawDoor } from './drawn-door.js';
import { drawLift } from './drawn-lift.js';

const AWAITED = 6, // rooms in the making at once for whoever is about to be set down before them
  SHELLS = 2, //   so many begun in one frame
  SLICE = 3, // milliseconds of a frame that the walls of one take which nobody waits for
  EXPECTED = 3, // seconds they are kept for them, while the eye is still elsewhere
  NONE = new Set(),
  THERE = Object.freeze({ value: 1 });

/**
 * @param {object} o
 * @param {ReturnType<import('../../geometry/premises/building-plan.js').readBuilding>} o.building @param {object} o.plan What it was read from.
 * @param {ReturnType<import('./walk-in-kit.js').createWalkInKit>} o.kit
 * @param {THREE.Object3D} o.parent The world's. @param {THREE.Group} o.stands What stands in the plan's frame.
 * @param {object} [o.list] The world's own kinds of things. @param {object | null} o.places The world's `createPlacesLaid`.
 * @param {typeof import('./walk-in-building.js').WALK_IN} o.far How far off things are done.
 * @param {() => Promise<void>} [o.yieldFrame] Waits for the next frame, while a room is built.
 * @param {{ frame: { toPlan: Function, toWorld: Function, cos: number, sin: number }, hold: (field: object, removals: Function[]) => void, prismsOf: (solids: object[]) => object, glaze: (isDrawn: (cell: number) => boolean) => void, onSeats: { come: (share: object | null) => Promise<void>, changed: () => void }, told: object }} o.house What the building
 *   does for them: leads between its frame and the world, takes what bars the way, clears the panes before the rooms that are drawn and is told whose seats have come; `told` is counted in.
 */
export function createWalkInRooms({ building, plan, kit, parent, stands, list, places, far, yieldFrame, house }) {
  const { cells, doors, y } = building,
    { hold, prismsOf, glaze, onSeats, told } = house,
    { toPlan, toWorld, cos, sin } = house.frame,
    sight = createRoomSight(building),
    courts = cells.filter(({ isSky, rooms }) => isSky && rooms.some(room => room.told.things)).map(({ id }) => id), // what stands in them is seen from all round
    built = new Map(), // the rooms there are, by their numbers, the last seen at the end
    hung = new Map(), // the doors, likewise
    raised = new Map(), // the lifts one has come near to, by their names
    works = new Set(), // the rooms being furnished and lit
    takeAway = [],
    laid = new Map(); // the rooms whose furniture stands or comes: how much of it is seen
  let isGone = false,
    begun = null; // the room whose walls are being made: `{ id, steps }`, and its `shell` once they are
  const cellOf = id => cells.find(each => each.id === id),
    fitted = new Set(building.rooms.filter(room => isFitted(building, room)).map(({ id }) => id)),
    isLit = id => built.get(id)?.isLit;
  // How much is seen of whoever is at a place of the plan: they come with the furniture of their room, and not before.
  function shareAt(u, v, foot) {
    const room = building.rooms.find(
      each => foot >= each.y && foot < each.y + each.height && each.parts.some(part => insidePolygon(part, u, v)),
    );
    return room && fitted.has(room.id) ? (laid.get(room.id)?.value ?? 0) : 1;
  }
  function buildRoom(id) {
    const removals = [],
      cell = cellOf(id),
      own = begun?.id === id ? begun : { steps: shellInSteps(building, cell) },
      shell = own.shell ?? atOnce(own.steps);
    if (own === begun) begun = null;
    const drawn = drawCell({
      ...{ building, cell, shell, materials: kit.inside, whole: kit.whole, stock: kit.stock, frame: stands.matrix, list },
      ...{ yieldFrame: yieldFrame ?? kit.turns.join(), toCard: kit.toCard },
      bakeWorker: kit.bakeWorker && ((input, transfer) => kit.bakeWorker(input, transfer, kit.awaited.has(told))),
      furnisher: kit.furnisher && ((room, within, own) => kit.furnisher({ ...own, plan, id: room, within })),
      onSolids(solids) {
        if (solids.length) hold(prismsOf(solids), removals);
      },
      places,
      isAwaited: () => kit.awaited.has(told),
      async onFurnished(room, share) {
        laid.set(room, share ?? THERE);
        await onSeats.come(share);
        if (laid.get(room) === share) laid.set(room, THERE); // (the share is somebody else's next)
      },
    });
    if (kit.stock && !kit.stock.near.parent) parent.add(kit.stock.near);
    drawn.group.visible = false;
    stands.add(drawn.group);
    const room = { ...drawn, removals, isLit: false };
    built.set(id, room);
    const work = drawn.ready
      .then(() => {
        if (built.get(id) !== room) return; // it may already be another visit to the same room
        room.isLit = true;
        for (const each of hung.values()) if (sidesOf(each.door).includes(id)) lightSoon(each);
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
    onSeats.changed();
  }
  const sidesOf = door => [door.a, door.b].map(room => (room === null || building.rooms[room].isSky ? null : building.rooms[room].cell)),
    lightsOf = ({ door }) => sidesOf(door).map(id => (id === null ? null : built.get(id)?.light.context ? built.get(id).light : null)),
    lightSoon = each => void each.lightSoon(lightsOf(each), { yieldFrame: yieldFrame ?? kit.turns.join(), bakeWorker: kit.bakeWorker });
  // `isFar`: it is seen from out of doors, and may be lit over the next frames.
  function hang(door, isFar) {
    const each = drawDoor({ door, building, materials: kit.inside });
    if (isFar) lightSoon(each);
    else each.lightBy(lightsOf(each));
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
      raised.set(name, { ...drawn, lift, cell: building.rooms.find(room => room.name === name).cell });
    }
    return raised.get(name);
  }
  const looks = { from: [0, 0, 0], way: [0, 0, 0] },
    ahead = new THREE.Vector3();
  // The lifts run, and bear up whoever stands in them.
  function runLifts(dt, bodies, visitor, camera) {
    // A passenger sees the same open doorway and moving cabin as the visitor.
    for (const { ride } of bodies) {
      if (!ride || ride.house !== building.name) continue;
      const car = raised.get(ride.lift);
      if (car) ride.step(dt, car.lift, car.run);
    }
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

  const matrix = new THREE.Matrix4(),
    turned = { vx: 0, vz: 0 },
    sun = new THREE.Vector3(),
    isShut = door => hung.get(door.id)?.isShut() ?? false,
    isClosed = door => hung.get(door.id)?.isClosed() ?? false,
    ask = { eye: [0, 0, 0], matrix: matrix.elements, reach: far.seesIn, isShut, isClosed };
  function buildNext(seen, home, from, coming, most = 1) {
    if (works.size >= most || isGone) return;
    const missing = (most === 1 ? begun?.id : null) ?? nextToBuild(seen, home, from, coming);
    if (missing === null) return;
    if (most === 1 && !hasWalls(missing)) return;
    buildRoom(missing);
  }
  // Build a few milliseconds of the walls in this frame. The painted panes still cover them.
  function hasWalls(id) {
    begun ??= { id, steps: shellInSteps(building, cellOf(id)), shell: null };
    const began = performance.now(),
      until = began + SLICE;
    let step;
    do step = begun.steps.next();
    while (!step.done && performance.now() < until);
    pageShare.took(performance.now() - began); // work that can wait then leaves this frame alone
    if (step.done) begun.shell = step.value;
    return step.done;
  }
  const beforehand = new THREE.Matrix4();
  let expected = 0; // seconds for which somebody is about to be here
  function expect(seconds) {
    expected = seconds;
    if (seconds > 0) kit.awaited.add(told);
    else kit.awaited.delete(told);
  }
  /**
   * Whether the rooms stand that one will look into from a place; begins with those that lack.
   * @param {THREE.Camera} camera Set there. @param {number[]} from Where that is in the plan's frame.
   */
  function readyFor(camera, from) {
    expect(EXPECTED);
    beforehand.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(stands.matrix);
    const seen = sight.look({ ...ask, eye: from, matrix: beforehand.elements });
    for (let i = 0; i < SHELLS && [...seen].some(id => !built.has(id)); i++) buildNext(seen, sight.cellAt(...from), from, null, AWAITED);
    for (const id of seen) if (!isLit(id)) return false;
    return true;
  }
  /**
   * Once a frame.
   * @param {number} dt @param {{ camera: THREE.Camera, bodies: object[], visitor: object | null, lightDir: object | null }} frame As the building's own `update` takes it.
   * @param {{ eye: number[], away: number, isNear: boolean, coming: number[] | null, hasLeapt: boolean }} from Where the eye is in the plan's frame, how far that is from the house, where in it one who makes for it will be, and whether they were set down this very frame.
   */
  function update(dt, { camera, bodies, visitor, lightDir }, { eye: [ex, ey, ez], away, isNear, coming, hasLeapt }) {
    if (expected > 0) expect(isNear && hasLeapt ? 0 : expected - dt);
    if (away > far.forgets && !coming && expected <= 0) for (const id of [...built.keys()]) letGo(id);
    for (const door of doors) if (door.isOuter && (isNear || coming) && !hung.has(door.id)) hang(door, true);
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
    // (from outside, once its furniture and light are there: nobody sees a hall fill up. From within one looks out by them at once)
    const isReady = id => (home !== null ? built.has(id) : isLit(id)),
      isThere = id => isReady(id) || !seen.has(id);
    const isSoft = home === null && !hasLeapt;
    glaze(
      id => isReady(id) && seen.has(id) && [...sight.wide.get(id)].every(next => isThere(next) && [...sight.wide.get(next)].every(isThere)),
      { seconds: dt, isSoft },
    );
    for (const door of doors) {
      const isSeen = sidesOf(door).some(id => id !== null && seen.has(id) && built.has(id));
      if (isSeen && !hung.has(door.id)) hang(door, home === null);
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
    ...{ update, shareAt, readyFor },
    doors: () => [...hung.values()],
    lifts: () => [...raised.values()],
    async settle() {
      while (works.size) await Promise.all(works);
    },
    dispose() {
      isGone = true;
      expect(0);
      for (const id of [...built.keys()]) letGo(id);
      for (const each of [...hung.values(), ...raised.values()]) each.dispose();
      for (const remove of takeAway) remove();
    },
  };
}
