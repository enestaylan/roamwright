/**
 * Chains that hold somebody who walks: from a beam, a wall or a post to the collar of a captive, a hound or a mooring that moves, sagging as
 * much as their slack lets them. Each is one instanced mesh of one link, and only a chain whose captive has moved is laid anew, so that a dozen
 * of them cost a frame next to nothing. (One between two things that both move is `createHangingChain`, hanging-chain.js.) What stands still (irons on a wall) is `chainLinks` (geometry/shapes/chain-links.js).
 *
 * ```js
 * import * as THREE from 'three';
 * import { createBoundChains } from 'roamwright/rendering/props/bound-chains.js';
 *
 * const yard = new THREE.Group(),
 *   iron = new THREE.MeshStandardMaterial({ color: 0x6c6974, metalness: 0.6, roughness: 0.5 }),
 *   chains = createBoundChains({ parent: yard, material: iron, bonds: [{ hold: [0, 2.2, 0], reach: 6 }] });
 * // each frame, with where the hound's neck is, in the yard's space
 * chains.bind(0, 3, 0.7, 2, { round: 0.14, tilt: 0.45 });
 * ```
 *
 * @level part
 * @need a chain to a collar or a wrist of somebody who walks about, a hound on its chain, captives before a wagon
 * @module
 */
import { DynamicDrawUsage, InstancedMesh, Object3D, TorusGeometry, Vector3 } from 'three';
import { layLinks } from './hanging-chain.js';

const collar = new Object3D(),
  QUARTER = Math.PI / 2,
  TAUT = 0.2, // metres a chain hangs that runs on behind its hold
  STILL = 0.01, // metres a captive may stray before their chain is laid anew
  NO_COLLAR = Object.freeze({});

/**
 * @typedef {object} Bond One chain.
 * @property {number[]} hold Where it is made fast, `[x, y, z]` in `parent`'s space, metres.
 * @property {number} reach How far off its captive may go at most: as many links are made for it.
 * @property {number[]} [through] Where it runs on to behind its hold, which never moves: a windlass, a hole in a wall, the dark.
 * @property {string} [name] Of its mesh.
 */

/**
 * @param {object} options
 * @param {import('three').Object3D} options.parent What they are added to and move with: a wagon, or the scene.
 * @param {import('three').Material} options.material
 * @param {Bond[]} options.bonds
 * @param {number} [options.pitch=0.32] From one link to the next, metres.
 * @param {{ round?: number, bar?: number, long?: number, narrow?: number }} [options.link] A link: from its middle to the middle of its bar
 *   (0.18 m), how thick its bar is (0.038 m), and how much longer than round and how much narrower it is (1.35 and 0.77).
 * @param {number} [options.slack=1.1] How far under the straight line its middle hangs at most, metres; it never sinks into the ground.
 * @param {number} [options.over=0.25] How high over the ground it stays.
 * @returns {{ meshes: InstancedMesh[], bind: Function, free: Function, dispose: () => void }} `bind(i, x, y, z, collar)` lays the chain `i` to a
 *   place in `parent`'s space, its ring there turned by `collar`: `{ round, yaw, tilt }`, times a link's size and radians. `free(i)` leaves of it
 *   only what runs on behind its hold.
 */
export function createBoundChains({ parent, material, bonds, pitch = 0.32, link = {}, slack = 1.1, over = 0.25 }) {
  const { round = 0.18, bar = 0.038, narrow = 0.77, long = 1.35 } = link,
    shape = new TorusGeometry(round, bar, 6, 12).scale(narrow, 1, 1),
    from = new Vector3(),
    to = new Vector3(),
    outer = { from, to, drop: 0, stretch: long }, // the span to a captive, told afresh for each and never made anew
    linksOver = metres => Math.max(2, Math.ceil(metres / pitch));

  const chains = bonds.map(({ hold, through, reach, name = 'Chain' }) => {
    const behind = through ? linksOver(Math.hypot(hold[0] - through[0], hold[1] - through[1], hold[2] - through[2])) : 0,
      before = linksOver(reach),
      mesh = new InstancedMesh(shape, material, behind + before + 1);
    mesh.name = name;
    mesh.frustumCulled = false; // it goes where its captive goes
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    if (through) layLinks(mesh, 0, behind, { from: from.fromArray(hold), to: to.fromArray(through), drop: TAUT, stretch: long });
    mesh.count = behind;
    parent.add(mesh);
    return { mesh, hold, behind, before, last: new Vector3(Infinity, 0, 0) };
  });

  return {
    meshes: chains.map(({ mesh }) => mesh),
    bind(i, x, y, z, { round: ring = 1, yaw = 0, tilt = QUARTER } = NO_COLLAR) {
      const { mesh, hold, behind, before, last } = chains[i];
      mesh.count = behind + before + 1;
      const dx = last.x - x,
        dy = last.y - y,
        dz = last.z - z;
      if (dx * dx + dy * dy + dz * dz < STILL * STILL) return;
      last.set(x, y, z);
      outer.from.fromArray(hold);
      outer.to = last;
      outer.drop = Math.min(slack, Math.max(0, y - over));
      layLinks(mesh, behind, before, outer);
      collar.position.copy(last);
      collar.rotation.set(tilt, yaw, 0, 'YXZ');
      collar.scale.set(ring / narrow, ring, ring); // round again
      collar.updateMatrix();
      mesh.setMatrixAt(behind + before, collar.matrix);
      mesh.instanceMatrix.needsUpdate = true;
    },
    free(i) {
      const { mesh, behind, last } = chains[i];
      mesh.count = behind;
      last.x = Infinity;
    },
    dispose() {
      shape.dispose();
      for (const { mesh } of chains) {
        mesh.removeFromParent();
        mesh.dispose();
      }
    },
  };
}
