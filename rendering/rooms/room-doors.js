/**
 * A room's doors at work: every leaf its builders hung (`R.doors`) swings for whoever comes to it (`motion/rooms/door-swing.js`),
 * and is drawn where it stands. A leaf is built into the room's own meshes, so while every door is as it was built nothing is
 * drawn, uploaded or placed for them that the room does not draw anyway. While one stands elsewhere, the meshes it is part of
 * are drawn as what lies before and after it, still, and the leaf on its hinge, all from the same buffers and with the same
 * materials: nothing is made on the card and no shader is compiled.
 *
 * ```js
 * const door = { x: 0, y: 0, z: 0, ux: 1, uz: 0, nx: 0, nz: 1, width: 1, height: 2, parts: {} }; // as `R.doors` holds them
 * const here = { list: [], count: 0 }; // who is about: `{ x, y, z, vx, vz, radius }` each
 * const doors = createRoomDoors({ doors: [door], meshes: {}, bodies: () => here });
 * doors.step(dt); // each frame
 * ```
 *
 * @level part
 * @need the doors of a room that open for whoever comes
 * @module
 */

import * as THREE from 'three';
import { markStill } from '../../geometry/meshes/still-mark.js';
import { createDoorSwing } from '../../motion/rooms/door-swing.js';
import { isStill } from '../materials/still-casters.js';

const WAY = 0.7, // metres before and behind a doorway's middle that must be free for the visitor to walk through
  SLIM = 0.15; // and round that line

// Whether something a walker cannot pass stands across a doorway: a way out of the room, say, which is left another way.
function barredBy(door, solid) {
  const x = door.x + door.ux * door.width * 0.5,
    z = door.z + door.uz * door.width * 0.5;
  for (let distance = -WAY; distance <= WAY; distance += 0.1)
    for (const obstacle of solid) {
      const dx = x + door.nx * distance - obstacle.x,
        dz = z + door.nz * distance - obstacle.z;
      if (obstacle.r !== undefined) {
        if (Math.hypot(dx, dz) < obstacle.r + SLIM) return true;
        continue;
      }
      const c = Math.cos(obstacle.rot ?? 0),
        k = Math.sin(obstacle.rot ?? 0);
      if (Math.abs(dx * c - dz * k) < obstacle.hx + SLIM && Math.abs(dx * k + dz * c) < obstacle.hz + SLIM) return true;
    }
  return false;
}

// A mesh that draws a run of another's elements: the same buffers, a range of its own.
function runOf(mesh, still) {
  const whole = mesh.geometry,
    geometry = new THREE.BufferGeometry();
  for (const name in whole.attributes) geometry.setAttribute(name, whole.attributes[name]);
  geometry.setIndex(whole.index);
  if (!whole.boundingSphere) whole.computeBoundingSphere();
  geometry.boundingSphere = whole.boundingSphere;
  const run = new THREE.Mesh(geometry, mesh.material);
  run.name = still ? 'room round its doors' : 'door leaf';
  run.castShadow = mesh.castShadow;
  run.receiveShadow = mesh.receiveShadow;
  run.renderOrder = mesh.renderOrder;
  run.matrixAutoUpdate = false;
  run.matrix.copy(mesh.matrix);
  if (still && isStill(mesh)) markStill(run);
  run.visible = false;
  mesh.parent.add(run);
  return run;
}

/**
 * Sets a finished room's doors to work.
 * @param {object} options
 * @param {object[]} options.doors - The room's doors (`R.doors`), each with `parts`: by surface, the elements of its builder that
 * are the leaf, `[from, to]`.
 * @param {Record<string, THREE.Mesh>} options.meshes - The room's meshes by surface.
 * @param {object[]} [options.solid] - What a walker cannot pass: a door it stands across is barred to the visitor.
 * @param {(dt: number) => { list: object[], count: number }} [options.bodies] - Who is in the room now, as `motion/rooms/door-swing.js` takes a body.
 * @param {(swing: object, dt: number) => void} [options.onSwing] - Called each step for a door that opens for someone or stands
 * elsewhere than it was built (a hand is laid on it, a hinge creaks).
 * @param {object} [options.tuning] - Of the swing (`DOOR_SWING`).
 * @returns {{ list: object[], at: (x: number, z: number) => object, bars: (x: number, z: number, radius: number) => boolean, step: (dt: number) => void, settle: () => void } | null} The doors'
 * swings, the one nearest a place (which a script may `hold`), whether a leaf is in the way of a body
 * that opens none, what moves them each frame, and what puts them all back as they were built, at once (a scene's cut, an arrival). Null for a room without a door.
 */
export function createRoomDoors({ doors, meshes, solid = [], bodies, onSwing, tuning }) {
  if (!doors?.length) return null;
  const list = doors.map(door => {
      door.barred = barredBy(door, solid);
      return createDoorSwing(door, tuning);
    }),
    moved = new Uint8Array(doors.length),
    surfaces = [];

  // Each surface with leaves in it: the leaves' runs in the order they are drawn, and, made when first needed, the meshes that
  // draw the room round them and each leaf.
  for (const name in meshes) {
    const runs = [];
    for (let i = 0; i < doors.length; i++) {
      const part = doors[i].parts?.[name];
      if (part && part[1] > part[0]) runs.push({ door: i, from: part[0], to: part[1], leaf: null });
    }
    if (runs.length) surfaces.push({ mesh: meshes[name], runs: runs.sort((a, b) => a.from - b.from), round: [] });
  }

  function showRound(surface, at, from, to) {
    const run = (surface.round[at] ??= runOf(surface.mesh, true));
    run.visible = to > from;
    run.geometry.setDrawRange(from, to - from);
    run.keptIn = -1; // it casts another shape now: the still shadows that held it are taken again
  }

  // Which leaves are drawn on their own has changed: the room is drawn round them, or whole where none is.
  function cut(surface) {
    const { mesh, runs, round } = surface,
      last = mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.attributes.position.count;
    let at = 0,
      from = 0;
    for (const run of runs) {
      const own = moved[run.door] === 1;
      if (own) {
        run.leaf ??= leafOf(mesh, run, doors[run.door]);
        showRound(surface, at++, from, run.from);
        from = run.to;
      }
      if (run.leaf) run.leaf.visible = own;
    }
    mesh.visible = at === 0;
    if (at) showRound(surface, at++, from, last);
    for (; at < round.length; at++) round[at].visible = false;
  }

  function leafOf(mesh, { from, to }, door) {
    const leaf = runOf(mesh, false),
      cosRest = Math.cos(door.rest) * door.width * 0.5,
      sinRest = Math.sin(door.rest) * door.width * 0.5;
    leaf.geometry.setDrawRange(from, to - from);
    leaf.geometry.boundingSphere = new THREE.Sphere(
      new THREE.Vector3(
        door.x + door.ux * cosRest + door.nx * sinRest,
        door.y + door.height * 0.5,
        door.z + door.uz * cosRest + door.nz * sinRest,
      ),
      Math.hypot(door.width, door.height) * 0.5 + 0.15,
    );
    return leaf;
  }

  // The leaf turned about its hinge from where it was built.
  function place(i) {
    const door = doors[i],
      turned = (door.ux * door.nz - door.uz * door.nx > 0 ? -1 : 1) * (list[i].angle - door.rest),
      cosTurned = Math.cos(turned),
      sinTurned = Math.sin(turned),
      x = door.x - door.x * cosTurned - door.z * sinTurned,
      z = door.z + door.x * sinTurned - door.z * cosTurned;
    for (let j = 0; j < surfaces.length; j++) {
      const { mesh, runs } = surfaces[j];
      for (let k = 0; k < runs.length; k++) {
        const { leaf } = runs[k];
        if (runs[k].door !== i || !leaf) continue;
        leaf.matrix.set(cosTurned, 0, sinTurned, x, 0, 1, 0, 0, -sinTurned, 0, cosTurned, z, 0, 0, 0, 1).premultiply(mesh.matrix);
        leaf.matrixWorldNeedsUpdate = true;
      }
    }
  }

  function redraw() {
    let changed = false;
    for (let i = 0; i < list.length; i++) {
      const apart = list[i].angle === doors[i].rest ? 0 : 1;
      if (moved[i] === apart) continue;
      moved[i] = apart;
      changed = true;
    }
    if (changed) for (let j = 0; j < surfaces.length; j++) cut(surfaces[j]);
  }

  // The leaf whose middle, shut, is nearest a point of the floor: which door a script means.
  function at(x, z) {
    let nearest = null,
      least = Infinity;
    for (const swing of list) {
      const { door } = swing,
        far = Math.hypot(door.x + door.ux * door.width * 0.5 - x, door.z + door.uz * door.width * 0.5 - z);
      if (far < least) {
        least = far;
        nearest = swing;
      }
    }
    return nearest;
  }

  // Whether a leaf, where it stands, is in the way of a body that opens none: one thrown back or startled.
  function bars(x, z, radius) {
    for (let i = 0; i < list.length; i++) if (list[i].bars(x, z, radius)) return true;
    return false;
  }

  return {
    list,
    at,
    bars,
    step(dt) {
      const who = bodies?.(dt);
      let any = false;
      for (let i = 0; i < list.length; i++) any = list[i].step(dt, who?.list ?? [], who?.count) || any;
      if (any) {
        redraw();
        for (let i = 0; i < list.length; i++) if (moved[i]) place(i);
      }
      if (onSwing) for (let i = 0; i < list.length; i++) if (moved[i] || list[i].by) onSwing(list[i], dt);
    },
    settle() {
      for (let i = 0; i < list.length; i++) list[i].settle();
      redraw();
    },
  };
}
