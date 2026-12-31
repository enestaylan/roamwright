/**
 * Whoever of a crowd rests at something that is still to be laid is not drawn, and then comes into view along with it: scattered pixels, more and more, by the
 * share by which their chairs do (motion/visitor/places-laid.js). Only while somebody comes is their batch drawn with a material that can do so; it is linked
 * beforehand, soon after the world has opened.
 *
 * @level matter
 * @module
 */
import * as THREE from 'three';
import { SCATTER } from '../materials/material-lod.js';

const MOST = 0.96, // of a row's number, how much says how little is seen: the number itself is the whole part of it
  AFTER = 90, // frames from the first on, when nobody waits for a program any more
  APART = 20, // frames from one to the next
  DRAWN = 3; // frames a program is drawn with no size before it is used

function comingOf(base) {
  const own = base.clone();
  own.onBeforeCompile = (shader, renderer) => {
    base.onBeforeCompile.call(base, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nflat varying float vSeen;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSeen = 1.0 - fract(aCrowdRows.y);');
    if (!shader.vertexShader.includes('vSeen = '))
      shader.vertexShader = shader.vertexShader.replace(/void main\(\)\s*\{/, '$&\nvSeen = 1.0 - fract(aCrowdRows.y);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nflat varying float vSeen;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (${SCATTER} > vSeen) discard;`);
  };
  own.customProgramCacheKey = () => base.customProgramCacheKey.call(base) + ':coming';
  return own;
}

/**
 * The number of a member's row, with how much of them is seen in what follows the point.
 *
 * @param {object} batch The crowd batch the member is drawn in: noted as one that somebody comes in.
 * @param {{ row: number, share: number }} member Their row of the crowd's own values, and how much of them is seen, 0 to 1.
 * @returns {number} What the batch's rows carry for them.
 */
export function comingRow(batch, { row, share }) {
  batch.isComing = true;
  return row + (1 - share) * MOST;
}

/**
 * @param {{ places: ReturnType<import('../../motion/visitor/places-laid.js').createPlacesLaid> }} o Where something is still to be laid.
 * @returns {{ shareOf: (member: object, here: { x: number, y: number, z: number, speed: number }) => number, dress: (batch: object) => boolean }}
 *   `shareOf`: how much of a member is to be seen now; `dress` gives a batch the material it needs in this frame, and says whether somebody in it comes.
 */
export function createComing({ places }) {
  const coming = new Map(); // by material, what it is while somebody comes
  let frames = 0,
    next = AFTER;

  function shareOf(member, { x, y, z, speed }) {
    if (speed) {
      member.isWalker = true;
      member.askedAt = -1;
      return 1;
    }
    if (member.askedAt === places.changes && (member.share === 0 || member.share === 1)) return member.share;
    member.askedAt = places.changes;
    const share = places.shareAt(x, y, z);
    if (share === 1) member.isWalker = false;
    return member.isWalker ? 1 : share; // whoever walked there under one's eyes does not vanish
  }

  // Has the program linked and drawn once, unseen, by a mesh of no size.
  function prepare({ mesh }) {
    const own = { material: comingOf(mesh.material), base: mesh.material, isReady: false },
      stand = new THREE.InstancedMesh(mesh.geometry, own.material, 1);
    coming.set(mesh.material, own);
    let left = DRAWN;
    stand.instanceMatrix.array.fill(0);
    Object.assign(stand, { frustumCulled: false, castShadow: false, receiveShadow: mesh.receiveShadow, name: `${mesh.name} coming` });
    stand.onAfterRender = () => void left--;
    own.look = () => {
      if (left > 0) return;
      stand.removeFromParent();
      stand.dispose();
      own.isReady = true;
      own.look = null;
    };
    mesh.parent.add(stand);
  }
  return {
    shareOf,
    dress(batch) {
      const { mesh, isComing = false } = batch,
        own = coming.get(batch.whole ?? mesh.material);
      batch.isComing = false;
      if (!own) {
        if (++frames > next && batch.count && mesh.parent && mesh.isInstancedMesh) {
          next = frames + APART;
          prepare(batch);
        }
        return false;
      }
      own.look?.();
      if (isComing && own.isReady) {
        batch.whole ??= mesh.material;
        mesh.material = own.material;
        return true;
      }
      if (batch.whole) {
        mesh.material = batch.whole;
        batch.whole = null;
      }
      return false;
    },
  };
}
