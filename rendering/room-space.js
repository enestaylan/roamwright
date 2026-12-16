/**
 * Finishing a room laid out with the room kit (`createRoomKit`): its builders meshed with the room's light baked in, its glass
 * and flames, the dust in its air, and the space a visitor enters (where they may walk and fly, its floors and ceilings, its
 * ways in, what bars the way, and the room's light following the hour while it is ticked), handed to the world to register.
 * @module
 */

import * as THREE from 'three';
import { nextFrame } from '../runtime/frame-yield.js';
import { bakeRoomMeshesAsync, computeIndoorBounds, createRoomLightRuntime, seedOfId } from './room-light.js';

/** The share of the open sky's light a room gets by its windows, unless it says otherwise (`indoor`). */
export const INDOOR_SKY = 0.55;

const defaultFrameYield = () =>
  typeof requestAnimationFrame === 'function' ? nextFrame() : new Promise(resolve => setTimeout(resolve, 0));

/**
 * Finishes a room and registers it as a space without holding a frame.
 * Light baking runs in parallel across `world.bakeWorker` when supplied, or time-sliced across frames
 * on the main thread otherwise; the room group stays hidden until baking and shader warm-up finish.
 *
 * The space handed to `register`: `{ id, name, intro, group, origin, ground(x, z), cx, cz, bx, bz, env, roofHeight(x, z),
 * ceiling(x, z), particleBounds(x, y, z, out), flightRoom, spawn, spawns, arrive(name), tick(dt), solid, ...fields }`, in world
 * coordinates: `ceiling` is the height a flyer may rise to over the floor, `roofHeight` the room's roof over it,
 * `particleBounds` holds smoke under a hearth's mantel (`out.set(floor, top)`, true where it applies), `env` the world's
 * environment for the space with `indoor` (the share of the sky's light it gets) added.
 *
 * @param {object} R - The room, laid out.
 * @param {object} def - The room's definition, in its own frame: `name`, `intro`, `spawn` `{ x, z, yaw }` (and optionally `up`,
 * `pitch`), `spawns` (its other ways in, by name), the half extents a visitor may move in (`bx`, `bz` round `cx`, `cz`),
 * `ceiling(x, z)` (metres over the floor), `ground(x, z)` (a floor at 0 if none), `flight` (an outdoor yard with a flight floor over the roof),
 * `indoor`, `linen` (its cloth drawn as woven cloth rather than plain), and `arrive(name)` and `tick(dt)` of its own.
 * @param {object} world - What the world binds: `materials` (`createRoomMaterials`, made once), `register(space)` (returns the
 * space as the world keeps it), `warm(group)` (a promise kept once the group's shaders are compiled), `updateLight(runtime, dt)`
 * (the world's sky bound to `updateRoomLight`), `env` (the space's environment), `flightRoom` (metres a flyer keeps under a
 * ceiling), `pointScale` (the dust's shared uniform), `indoorSky` ({@link INDOOR_SKY}), optional `bakeWorker` (off-thread light
 * baker taking `(chunkInput, transfer)`), optional `bakeBudgetMs` (main-thread slice budget), optional `yieldFrame` (async frame
 * yield between steps), and `fields` (more of the world's own).
 * @returns {Promise<object>} The registered space, once its light is baked and its shaders are warm, so entering never stalls.
 */
export async function finishRoom(R, def, world) {
  const {
      materials: M,
      register,
      warm,
      updateLight,
      env = {},
      flightRoom = 0,
      pointScale,
      indoorSky = INDOOR_SKY,
      bakeWorker,
      bakeBudgetMs,
      yieldFrame = defaultFrameYield,
      fields = {},
    } = world,
    { B, O } = R,
    g = R.g ?? (R.g = new THREE.Group()),
    wasVisible = g.visible;

  // Keep the room hidden while its surfaces bake and its shaders compile.
  g.visible = false;

  const bounds = computeIndoorBounds(R, def),
    bakeConfig = {
      bounds,
      occluders: R.occluders,
      windows: R.windows,
      lamps: R.lamps,
      releaseOnUpload: true,
      bakeWorker,
      budgetMs: bakeBudgetMs,
      yieldFrame,
    };

  await bakeRoomMeshesAsync(
    [
      { gb: B.stone, material: M.stone },
      { gb: B.rock, material: M.rock ?? M.stone },
      { gb: B.wood, material: M.wood },
      { gb: B.plaster, material: M.plaster },
      { gb: B.cloth, material: def.linen ? M.cloth : M.plain },
      { gb: B.metal, material: M.metal },
      { gb: B.polished, material: M.polished },
    ],
    g,
    bakeConfig,
  );
  B.glass.mesh(M.glass, g, false);
  B.flame.mesh(M.flame, g, false);

  await yieldFrame();

  const runtime = createRoomLightRuntime({
    id: R.id,
    bounds,
    uniforms: M.uniforms,
    windows: R.windows,
    occluders: R.occluders,
    seed: seedOfId(R.id),
    pointScale,
  });
  if (runtime.motes) g.add(runtime.motes.points);

  const roofHeight = (x, z) => def.ceiling(x - O.x, z - O.z),
    inRoom = s => ({ x: O.x + s.x, z: O.z + s.z, yaw: s.yaw, up: s.up, pitch: s.pitch });
  g.visible = wasVisible;
  const space = register({
    ...fields,
    id: R.id,
    name: def.name,
    group: g,
    origin: { x: O.x, y: 0, z: O.z },
    ground: def.ground ? (x, z) => def.ground(x - O.x, z - O.z) : () => 0,
    cx: O.x + (def.cx ?? 0),
    cz: O.z + (def.cz ?? 0),
    bx: def.bx,
    bz: def.bz,
    env: { ...env, indoor: def.indoor ?? indoorSky },
    roofHeight,
    particleBounds(x, y, z, out) {
      for (let i = 0; i < R.fireboxes.length; i++) {
        const box = R.fireboxes[i],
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
    ...(def.flight ? { flyable: true, flight: def.flight } : { ceiling: roofHeight }),
    flightRoom,
    spawn: inRoom(def.spawn),
    spawns: def.spawns && Object.fromEntries(Object.entries(def.spawns).map(([k, s]) => [k, inRoom(s)])), // its other ways in
    arrive(name) {
      updateLight(runtime, 0);
      def.arrive?.(name);
    },
    intro: def.intro,
    tick(dt) {
      updateLight(runtime, dt);
      def.tick?.(dt);
    },
    solid: R.solid,
  });
  const registeredVisible = g.visible;
  g.visible = false;
  await warm(g);
  g.visible = registeredVisible;
  return space;
}
