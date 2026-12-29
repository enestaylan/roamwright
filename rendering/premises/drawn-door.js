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
import { cornersOf, turnLight } from './late-light.js';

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
 * @returns {{ group: THREE.Group, door: object, motions: object[], plate?: object, isShut: () => boolean, isClosed: () => boolean, lightBy: (lights: (object | null)[]) => void, step: (dt: number, bodies: object[]) => void, dispose: () => void }}
 *   `isShut` says whether nobody sees through it now, `isClosed` whether its leaves stand in their case; `lightBy` takes the light (`drawCell`) of the room on either side of it, a and b, null for one that is not there, and for
 *   out of doors; `plate` is what `hangDoor` says of a lift's.
 */
export function drawDoor({ door, building, materials }) {
  const { still, moving, kind, plate } = hangDoor(door, building),
    group = new THREE.Group(),
    meshes = [],
    isOpenToSight = isSeenThrough(door),
    make = (parts, parent) => {
      for (const [stuff, builder] of Object.entries(parts)) {
        if (!builder.count) continue;
        const mesh = new THREE.Mesh(builder.build(), materials[stuff]);
        builder.release();
        mesh.castShadow = !UNLIT.includes(stuff);
        mesh.receiveShadow = true;
        parent.add(mesh);
        if (!UNLIT.includes(stuff)) meshes.push({ mesh, corners: cornersOf(mesh.geometry) });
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
    }
  }
  lay();

  function lightBy(lights) {
    const point = new THREE.Vector3(),
      way = new THREE.Vector3(),
      { x, z, nx, nz, wall } = door,
      out = (wall.thick ?? 0) / 2 + OUT;
    for (const { mesh, corners } of meshes) {
      const { position, normal, normalStride, normalScale, count } = corners,
        inGroup = mesh.parent === group ? null : mesh.parent,
        sides = [0, 1].map(() => ({ at: [], position: [], normal: [] })),
        [sky, lamp] = [new Float32Array(count * 4), new Float32Array(count * 3)];
      inGroup?.updateMatrix();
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
      sides.forEach((side, k) => {
        const light = lights[k];
        if (!light || !side.at.length) return;
        const baked = bakeInteriorLightBuffers({
          ...light,
          position: new Float32Array(side.position),
          normal: new Float32Array(side.normal),
          vertexCount: side.at.length,
        });
        turnLight(baked.sky, building.turn);
        side.at.forEach((i, own) => {
          for (let c = 0; c < 4; c++) sky[i * 4 + c] = baked.sky[own * 4 + c];
          for (let c = 0; c < 3; c++) lamp[i * 3 + c] = baked.lamp[own * 3 + c];
        });
      });
      mesh.geometry.setAttribute('aInteriorSky', new THREE.BufferAttribute(sky, 4));
      mesh.geometry.setAttribute('aInteriorLamp', new THREE.BufferAttribute(lamp, 3));
    }
  }
  const isClosed = () => door.barred || motions.every(({ angle }) => Math.abs(angle) < SHUT);
  return {
    ...{ group, door, motions, plate, lightBy },
    isShut: () => !isOpenToSight && isClosed(),
    isClosed,
    step(dt, bodies) {
      let hasMoved = false;
      for (const each of motions) hasMoved = each.step(dt, bodies) || hasMoved;
      if (hasMoved) lay();
    },
    dispose() {
      group.removeFromParent();
      group.traverse(({ geometry }) => geometry?.dispose());
    },
  };
}
