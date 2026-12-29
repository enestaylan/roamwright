/**
 * Finishing a room laid out with the room kit (`createRoomKit`): its builders meshed with the room's light baked in, its glass
 * and flames, the dust in its air, and the space a visitor enters (where they may walk and fly, its floors and ceilings, its
 * ways in, what bars the way, and the room's light following the hour while it is ticked), handed to the world to register.
 *
 * ```js
 * const kit = createRoomKit({ shapes: createUnitShapes(), hash: createHash(5) });
 * const cell = kit.startRoom('cell', { x: 100, z: -40 });
 * kit.boards(cell, -2, 2, -2, 2);
 * kit.wallRun(cell, [-2, -2], [2, -2], 3);
 * const world = { materials: createRoomMaterials(), register: space => space, warm: async () => {}, updateLight() {} };
 * const space = await finishRoom(cell, { name: 'A cell', spawn: { x: 0, z: 1, yaw: 0 }, bx: 2, bz: 2, ceiling: () => 3 }, world);
 * ```
 *
 * @level place
 * @need a room that can be walked into: its walls, lamps and light finished and ready
 * @module
 */

import * as THREE from 'three';
import { measureRoomAir } from '../../motion/rooms/room-air.js';
import { nextFrameOrTurn } from '../../runtime/frames/frame-yield.js';
import { createRoomDoors } from './room-doors.js';
import { bakeRoomMeshesAsync, computeIndoorBounds, createRoomLightRuntime, seedOfId } from './room-light.js';

/** The share of the open sky's light a room gets by its windows, unless it says otherwise (`indoor`). */
export const INDOOR_SKY = 0.55;

/**
 * Finishes a room and registers it as a space without holding a frame.
 * Light baking runs in parallel across `world.bakeWorker` when supplied, or time-sliced across frames
 * on the main thread otherwise; the room group stays hidden until baking and shader warm-up finish.
 *
 * The space handed to `register`: `{ id, name, intro, group, origin, ground(x, z), cx, cz, bx, bz, env, roofHeight(x, z),
 * ceiling(x, z), flyInside, air, particleBounds(x, y, z, out), flightRoom, spawn, spawns, arrive(name), tick(dt), solid, ...fields }`, in world
 * coordinates: `ceiling` is the height a flyer may rise to over the floor, `roofHeight` the room's roof over it,
 * `doors` works its doors where it has any (`createRoomDoors`), `particleBounds` holds smoke under a hearth's mantel (`out.set(floor, top)`, true where it applies), `env` the world's
 * environment for the space with `indoor` (the share of the sky's light it gets) added.
 *
 * @param {object} room - The room, laid out.
 * @param {object} def - The room's definition, in its own frame: `name`, `intro`, `spawn` `{ x, z, yaw }` (and optionally `up`,
 * `pitch`), `spawns` (its other ways in, by name), the half extents a visitor may move in (`bx`, `bz` round `cx`, `cz`),
 * `ceiling(x, z)` (metres over the floor), `ground(x, z)` (a floor at 0 if none), `flight` (an outdoor yard with a flight floor over the roof),
 * `indoor`, `linen` (its cloth drawn as woven cloth rather than plain), and `arrive(name)` and `tick(dt)` of its own.
 * @param {object} world - What the world binds: `materials` (`createRoomMaterials`, made once), `register(space)` (returns the
 * space as the world keeps it), `warm(group)` (a promise kept once the group's shaders are compiled), `updateLight(runtime, dt)`
 * (the world's sky bound to `updateRoomLight`), `env` (the space's environment), `flightRoom` (metres a flyer keeps under a
 * ceiling), `pointScale` (the dust's shared uniform), `indoorSky` ({@link INDOOR_SKY}), optional `bakeWorker` (off-thread light
 * baker taking `(chunkInput, transfer)`), optional `bakeBudgetMs` (main-thread slice budget), optional `yieldFrame` (async frame
 * yield between steps), `bodies(dt)` (who is in the space being shown, for its doors: `createRoomDoors`), `onDoor(swing, dt)` (a door
 * that is opening for someone or stands open), and `fields` (more of the world's own).
 * @returns {Promise<object>} The registered space, once its light is baked and its shaders are warm, so entering never stalls.
 */
export async function finishRoom(room, def, world) {
  const {
      materials: materials,
      register,
      warm,
      updateLight,
      env = {},
      flightRoom = 0,
      pointScale,
      indoorSky = INDOOR_SKY,
      bakeWorker,
      bakeBudgetMs,
      yieldFrame = nextFrameOrTurn,
      fields = {},
    } = world,
    { B: builders, O: origin } = room,
    group = room.g ?? (room.g = new THREE.Group()),
    wasVisible = group.visible;

  // Keep the room hidden while its surfaces bake and its shaders compile.
  group.visible = false;

  const bounds = computeIndoorBounds(room, def),
    bakeConfig = {
      bounds,
      occluders: room.occluders,
      windows: room.windows,
      lamps: room.lamps,
      releaseOnUpload: true,
      bakeWorker,
      budgetMs: bakeBudgetMs,
      yieldFrame,
    };

  const leafed = {}; // the meshes the room's doors are part of
  await bakeRoomMeshesAsync(
    [
      { gb: builders.stone, material: materials.stone },
      { gb: builders.rock, material: materials.rock ?? materials.stone },
      { gb: builders.wood, material: materials.wood, onMesh: mesh => (leafed.wood = mesh) },
      { gb: builders.plaster, material: materials.plaster },
      { gb: builders.cloth, material: def.linen ? materials.cloth : materials.plain },
      { gb: builders.metal, material: materials.metal, onMesh: mesh => (leafed.metal = mesh) },
      { gb: builders.polished, material: materials.polished },
    ],
    group,
    bakeConfig,
  );
  builders.glass.mesh(materials.glass, group, false);
  builders.flame.mesh(materials.flame, group, false);

  await yieldFrame();

  const runtime = createRoomLightRuntime({
    id: room.id,
    bounds,
    uniforms: materials.uniforms,
    windows: room.windows,
    occluders: room.occluders,
    seed: seedOfId(room.id),
    pointScale,
  });
  if (runtime.motes) group.add(runtime.motes.points);

  const roofHeight = (x, z) => def.ceiling(x - origin.x, z - origin.z),
    ground = def.ground ? (x, z) => def.ground(x - origin.x, z - origin.z) : () => 0,
    inRoom = s => ({ x: origin.x + s.x, z: origin.z + s.z, yaw: s.yaw, up: s.up, pitch: s.pitch });
  group.visible = wasVisible;
  // measured now, while the page still holds the shapes that the card takes over
  const air = def.flight
    ? null
    : measureRoomAir(group, { cx: origin.x + (def.cx ?? 0), cz: origin.z + (def.cz ?? 0), bx: def.bx, bz: def.bz }, { ground });
  const doors = createRoomDoors({ doors: room.doors, meshes: leafed, solid: room.solid, bodies: world.bodies, onSwing: world.onDoor });
  const space = register({
    ...fields,
    ...(doors && { doors }),
    id: room.id,
    name: def.name,
    group: group,
    origin: { x: origin.x, y: 0, z: origin.z },
    ground,
    cx: origin.x + (def.cx ?? 0),
    cz: origin.z + (def.cz ?? 0),
    bx: def.bx,
    bz: def.bz,
    env: { ...env, indoor: def.indoor ?? indoorSky },
    roofHeight,
    particleBounds(x, y, z, out) {
      for (let i = 0; i < room.fireboxes.length; i++) {
        const box = room.fireboxes[i],
          dx = x - box.x,
          dz = z - box.z;
        if (y <= box.top && Math.abs(dx * box.ux + dz * box.uz) <= box.halfWidth && Math.abs(dz * box.ux - dx * box.uz) <= box.depth) {
          out.set(0.02, box.top);
          return true;
        }
      }
      return false;
    },
    // A yard and its building share one space. The roof limits jumps inside and supports
    // flight above the building. Never pull a passing flyer down into the room.
    ...(def.flight ? { flyable: true, flight: def.flight } : { ceiling: roofHeight, flyInside: true, air }),
    flightRoom,
    spawn: inRoom(def.spawn),
    spawns: def.spawns && Object.fromEntries(Object.entries(def.spawns).map(([k, s]) => [k, inRoom(s)])), // its other ways in
    arrive(name) {
      updateLight(runtime, 0);
      doors?.settle();
      def.arrive?.(name);
    },
    intro: def.intro,
    tick(dt) {
      updateLight(runtime, dt);
      doors?.step(dt);
      def.tick?.(dt);
    },
    solid: room.solid,
    tops: room.tops,
  });
  const registeredVisible = group.visible;
  group.visible = false;
  await warm(group);
  group.visible = registeredVisible;
  return space;
}
