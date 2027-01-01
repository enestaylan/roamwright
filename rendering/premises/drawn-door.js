/**
 * A door of a building as meshes, moved by whoever comes to it: hinged, sliding or revolving.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { hangDoor, isSeenThrough } from '../../geometry/premises/hung-ways.js';
import { bakeInteriorLightBuffers } from '../../math/light/interior-bake.js';
import { createDoorRevolving } from '../../motion/rooms/door-revolving.js';
import { createDoorSliding } from '../../motion/rooms/door-sliding.js';
import { createDoorSwing } from '../../motion/rooms/door-swing.js';
import { bakeInteriorLightAsync } from '../light/interior-bake.js';
import { cornersOf, lightEvenly, turnLight } from './late-light.js';

const SHUT = 0.02, // radians, or shares of its way
  OUT = 0.25, // metres before the wall at which a door's face is asked for its light, so that the wall does not hide it
  MOTIONS = { hinged: createDoorSwing, sliding: createDoorSliding, revolving: createDoorRevolving },
  UNLIT = ['clear', 'tinted', 'flame'];

/**
 * Hangs a door.
 *
 * @param {object} o
 * @param {object} o.door Of `readBuilding`.
 * @param {ReturnType<import('../../geometry/premises/building-plan.js').readBuilding>} o.building
 * @param {Record<string, THREE.Material>} o.materials `inside` of `createWalkInKit`.
 * @param {ReturnType<import('./door-batches.js').createDoorBatches>} [o.batches] The building's opaque door materials.
 * @returns {{ group: THREE.Group, show: (visible: boolean) => void, door: object, motions: object[], plate?: object, isShut: () => boolean, isClosed: () => boolean, lightBy: (lights: (object | null)[]) => void, lightSoon: (lights: (object | null)[], how: { yieldFrame: () => Promise<void>, bakeWorker?: Function }) => Promise<void>, step: (dt: number, bodies: object[]) => void, dispose: () => void }}
 *   `show` sets visibility for the group and its batched parts together. `isShut` says whether nobody sees through it now, `isClosed` whether its leaves stand in their case; `lightBy` takes the light (`drawCell`) of the room on either side of it, a and b, null for one that is not there, and for
 *   out of doors; `lightSoon` does the same over some frames, and until then it keeps the light it has; `plate` is what `hangDoor` says of a lift's.
 */
export function drawDoor({ door, building, materials, batches }) {
  const { still, moving, kind, plate } = hangDoor(door, building),
    group = new THREE.Group(),
    meshes = [],
    isOpenToSight = isSeenThrough(door),
    make = (parts, parent) => {
      for (const [stuff, builder] of Object.entries(parts)) {
        if (!builder.count) continue;
        const geometry = builder.build(),
          material = materials[stuff],
          lit = !UNLIT.includes(stuff),
          joint = parent === group ? null : parent;
        builder.release();
        if (lit && batches && material.isMeshStandardMaterial && !material.transparent && geometry.index) {
          const { geometry: _source, ...corners } = cornersOf(geometry);
          meshes.push({ joint, corners, part: batches.add(geometry, material) });
          geometry.dispose();
        } else {
          const mesh = new THREE.Mesh(geometry, material);
          mesh.castShadow = lit;
          mesh.receiveShadow = true;
          parent.add(mesh);
          if (lit) meshes.push({ mesh, joint, corners: cornersOf(geometry) });
        }
      }
    };
  group.name = `door ${door.id}`;
  make(still, group);
  const leaves = moving.map(({ x, y, z, yaw, hand, wide, parts, motion }) => {
    const joint = new THREE.Group();
    joint.position.set(x, y, z);
    joint.rotation.y = yaw;
    make(parts, joint);
    group.add(joint);
    return { joint, x, z, yaw, hand, wide, motion };
  });
  const motions = [];
  for (const leaf of leaves) {
    // the two leaves of a sliding door are one way
    leaf.moves = kind === 'sliding' ? motions.find(each => each.door.x === leaf.motion.x && each.door.z === leaf.motion.z) : undefined;
    if (!leaf.moves) motions.push((leaf.moves = MOTIONS[kind](leaf.motion)));
  }

  function lay() {
    for (const { joint, moves, x, z, yaw, hand, wide } of leaves) {
      if (kind === 'revolving') joint.rotation.y = moves.angle - building.turn;
      else if (kind === 'sliding') {
        // into the wall beside it, and out before its face
        const off = -hand * moves.angle * wide * 0.94;
        joint.position.x = x + Math.cos(yaw) * off;
        joint.position.z = z - Math.sin(yaw) * off;
      } else joint.rotation.y = yaw - moves.angle * hand;
      joint.updateMatrix();
    }
    for (const { joint, part } of meshes) if (part && joint) part.move(joint.matrix);
  }
  lay();

  // The corners of a mesh by the room they are lit from, a hand's breadth into it.
  function cornersBySide({ joint: inGroup, corners }) {
    const point = new THREE.Vector3(),
      way = new THREE.Vector3(),
      { x, z, nx, nz, wall } = door,
      out = (wall.thick ?? 0) / 2 + OUT,
      { position, normal, normalStride, normalScale, count } = corners,
      sides = [0, 1].map(() => ({ at: [], position: [], normal: [] }));
    for (let i = 0; i < count; i++) {
      point.fromArray(position, i * 3);
      way.fromArray(normal, i * normalStride).multiplyScalar(normalScale);
      if (inGroup) {
        point.applyMatrix4(inGroup.matrix);
        way.transformDirection(inGroup.matrix);
      }
      const off = (point.x - x) * nx + (point.z - z) * nz + (way.x * nx + way.z * nz) * 0.1,
        side = sides[off > 0 ? 1 : 0],
        shift = off > 0 ? out : -out;
      side.at.push(i);
      side.position.push(point.x + nx * shift, point.y, point.z + nz * shift);
      side.normal.push(way.x, way.y, way.z);
    }
    return sides.map(({ at, position: p, normal: n }) => ({ at, position: new Float32Array(p), normal: new Float32Array(n) }));
  }
  function layLight({ mesh, part }, count, sides, baked) {
    const [sky, lamp] = [new Float32Array(count * 4), new Float32Array(count * 3)];
    sides.forEach(({ at }, k) => {
      if (!baked[k]) return;
      turnLight(baked[k].sky, building.turn);
      at.forEach((i, own) => {
        for (let c = 0; c < 4; c++) sky[i * 4 + c] = baked[k].sky[own * 4 + c];
        for (let c = 0; c < 3; c++) lamp[i * 3 + c] = baked[k].lamp[own * 3 + c];
      });
    });
    for (const [name, values, size] of [
      ['aInteriorSky', sky, 4],
      ['aInteriorLamp', lamp, 3],
    ]) {
      if (part) {
        part.light(name, values);
        continue;
      }
      const own = mesh.geometry.getAttribute(name);
      if (own) own.copyArray(values).needsUpdate = true;
      else mesh.geometry.setAttribute(name, new THREE.BufferAttribute(values, size));
    }
  }
  let lit = 0; // how often it was lit: what comes later than the next is let go
  function lightBy(lights) {
    lit++;
    for (const each of meshes) {
      const sides = cornersBySide(each),
        baked = sides.map((side, k) => {
          const { at, position, normal } = side;
          return lights[k] && at.length ? bakeInteriorLightBuffers({ ...lights[k], position, normal, vertexCount: at.length }) : null;
        });
      layLight(each, each.corners.count, sides, baked);
    }
  }
  // The same, by workers or a little in each frame: until then it keeps the light it has.
  async function lightSoon(lights, { yieldFrame, bakeWorker }) {
    const own = ++lit;
    for (const { mesh } of meshes) if (mesh && !mesh.geometry.getAttribute('aInteriorSky')) lightEvenly(mesh.geometry);
    for (const each of meshes) {
      await yieldFrame();
      if (own !== lit) return;
      const sides = cornersBySide(each),
        baked = [];
      for (const [k, { at, position, normal }] of sides.entries())
        baked.push(
          lights[k] && at.length ? await bakeInteriorLightAsync({ position, normal }, { ...lights[k], yieldFrame, bakeWorker }) : null,
        );
      if (own !== lit) return;
      layLight(each, each.corners.count, sides, baked);
    }
  }
  const isClosed = () => door.barred || motions.every(({ angle }) => Math.abs(angle) < SHUT);
  return {
    ...{ group, door, motions, plate, lightBy, lightSoon },
    isShut: () => !isOpenToSight && isClosed(),
    isClosed,
    show(visible) {
      if (group.visible === visible) return;
      group.visible = visible;
      for (const { part } of meshes) part?.show(visible);
    },
    step(dt, bodies) {
      let hasMoved = false;
      for (const each of motions) hasMoved = each.step(dt, bodies) || hasMoved;
      if (hasMoved) lay();
    },
    dispose() {
      lit++;
      group.removeFromParent();
      group.traverse(({ geometry }) => geometry?.dispose());
    },
  };
}
