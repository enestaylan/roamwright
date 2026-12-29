/**
 * Things put together of many parts that come down in those parts: the beams and boards of a roof, the courses of a wall, the tiles over
 * them. Each part is let go when its turn comes, falls and tumbles as the box it fills, strikes and stays where it comes to lie, and what
 * lies bears what comes after it (motion/physics/broken-fall.js). The frame's step allocates nothing.
 *
 * ```js
 * const beams = [0, 1, 2].map(z => new THREE.Mesh(new THREE.BoxGeometry(4, 0.2, 0.2).translate(0, 3, z), material));
 * scene.add(...beams);
 * const roof = createLoosePieces({ meshes: beams, ground: groundAt });
 * roof.go(i => ({ after: 0.1 * i, spin: [0.6, 0, 0] }));
 * roof.step(dt); // each frame
 * ```
 *
 * @level part
 * @need a roof or a wall that falls in, beam by beam and stone by stone
 * @module
 */
import * as THREE from 'three';
import { BrokenFall } from '../../motion/physics/broken-fall.js';

const SETTLES = 1 / 30, // seconds a step, and
  SETTLES_IN = 12; // seconds at most, as they are laid down that fell before anybody looked
const _box = new THREE.Box3(),
  _middle = new THREE.Vector3(),
  _half = new THREE.Vector3(),
  _at = new THREE.Vector3(),
  _turn = new THREE.Quaternion();

/**
 * Makes ready to bring down a thing in its own parts.
 * @param {object} options
 * @param {THREE.Mesh[]} options.meshes The parts, children of one parent with no scale of their own: each falls as the box round it.
 * @param {(x: number, z: number) => number} options.ground The height of what they come down on, in that parent's frame.
 * @param {number} [options.reach] Metres to each side in which they heap: as far as they stand high, at least 3.
 * @param {(blow: { x: number, y: number, z: number, speed: number, bulk: number, part: number }) => void} [options.struck] Told as a part
 *   strikes: where, at how many metres a second, how many cubic metres it fills, and which it is.
 * @returns {{ go: (how?: (part: number) => { after?: number, speed?: number[], spin?: number[] }) => void, step: (dt: number) => boolean,
 *   settle: (how?: (part: number) => object) => void, reset: () => void }} `go` lets them fall: `how` says of each part how many
 *   seconds after the first it goes (0), and at what speed (x, y, z in metres a second) and spin (radians a second); `step` moves them
 *   on and answers whether any still moves; `settle` lays them as they would come to lie; `reset` puts them back.
 */
export function createLoosePieces({ meshes, ground, reach, struck = null }) {
  const parts = meshes.map(mesh => {
      mesh.geometry.computeBoundingBox();
      _box.copy(mesh.geometry.boundingBox).getCenter(_middle);
      _box.getSize(_half).multiplyScalar(0.5);
      return {
        mesh,
        middle: _middle.toArray(),
        half: _half.toArray().map(v => Math.max(v, 0.015)),
        home: mesh.position.clone(),
        turned: mesh.quaternion.clone(),
        after: 0,
        piece: -1,
        how: null,
      };
    }),
    order = new Int32Array(parts.length); // which part each of the fall's pieces is
  let elapsed = 0,
    waits = 0,
    told = struck;
  const fall = new BrokenFall(parts.length, {
    struck(piece, speed) {
      const j = 3 * piece;
      told?.({ x: fall.at[j], y: fall.at[j + 1], z: fall.at[j + 2], speed, bulk: fall.weight[piece], part: order[piece] });
    },
  });
  const middleOf = ({ mesh, middle }) => _at.fromArray(middle).applyQuaternion(mesh.quaternion).add(mesh.position);
  function reset() {
    waits = 0;
    fall.count = fall.moving = 0;
    for (const { mesh, home, turned } of parts) {
      mesh.position.copy(home);
      mesh.quaternion.copy(turned);
    }
  }
  function letGo(part, i) {
    const { mesh, half, how } = part;
    part.piece = fall.add({ at: middleOf(part).toArray(), half, turn: mesh.quaternion.toArray(), speed: how.speed, spin: how.spin });
    order[part.piece] = i;
    waits--;
  }
  function go(how = () => ({})) {
    reset();
    elapsed = 0;
    const box = new THREE.Box3();
    parts.forEach((part, i) => {
      part.how = how(i) ?? {};
      part.after = part.how.after ?? 0;
      part.piece = -1;
      box.expandByPoint(middleOf(part));
    });
    waits = parts.length;
    fall.begin({
      x: (box.min.x + box.max.x) / 2,
      z: (box.min.z + box.max.z) / 2,
      reach: reach ?? Math.max(3, box.max.y - box.min.y, box.max.x - box.min.x, box.max.z - box.min.z),
      ground,
    });
  }
  function step(dt) {
    if (!waits && !fall.moving) return false;
    elapsed += dt;
    if (waits) for (let i = 0; i < parts.length; i++) if (parts[i].piece < 0 && parts[i].after <= elapsed) letGo(parts[i], i);
    fall.step(dt);
    for (const { mesh, middle, piece } of parts) {
      if (piece < 0) continue;
      mesh.quaternion.copy(_turn.fromArray(fall.turn, 4 * piece));
      mesh.position.fromArray(fall.at, 3 * piece).sub(_at.fromArray(middle).applyQuaternion(_turn));
    }
    return waits > 0 || fall.moving > 0;
  }
  return {
    go,
    step,
    settle(how) {
      told = null;
      go(how);
      for (let t = 0; t < SETTLES_IN && step(SETTLES); t += SETTLES);
      told = struck;
    },
    reset,
  };
}
