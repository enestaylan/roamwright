/**
 * The vessels moored in a harbour, drawn as instances of their kinds: near the viewer each in full, plank by plank, further off
 * as her light hull, all in a few draw calls. Each rides the water at her berth, lifting, rolling and snubbing at her lines, each
 * in her own time. A fishing boat puts out to her ground offshore and lies there at anchor through her hours, home after: she
 * goes, and comes back, while neither her berth nor her ground is in sight, or when the clock is turned.
 * @module
 */
import * as THREE from 'three';
import { geometryOf } from '../geometry/builder.js';
import { oneOf } from '../geometry/ship-kit.js';
import { mulberry32 } from '../math/random.js';
import { twinMaterial } from './material-lod.js';

const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  _c = new THREE.Color(),
  GROUND = [320, 480], // metres out from her quay to a fishing boat's ground: the least, and how much further it may lie
  ABREAST = 260, // metres either way along the shore her ground may lie off her berth
  SOUNDING = 25, // metres between the soundings on her way out, which must all find deep water
  TRIES = 8; // grounds tried for a boat before she is kept at her quay

// A fishing boat's ground: open water out from her berth, reached on a straight way over deep water (`deep(x, z)`), with her
// day's rank (when she puts out and comes home among the others); null if none is found.
function groundOf(b, deep) {
  const R = mulberry32(Math.round(b.x * 7 + b.z * 13)),
    [ox, oz] = b.out;
  for (let t = 0; t < TRIES; t++) {
    const out = GROUND[0] + R() * GROUND[1],
      along = (R() - 0.5) * 2 * ABREAST,
      x = b.x + ox * out - oz * along,
      z = b.z + oz * out + ox * along,
      steps = Math.ceil(Math.hypot(x - b.x, z - b.z) / SOUNDING);
    let open = true;
    for (let i = 2; i <= steps && open; i++) open = deep(b.x + ((x - b.x) * i) / steps, b.z + ((z - b.z) * i) / steps);
    if (open) return { x, z, ry: R() * Math.PI * 2, rank: R() };
  }
  return null;
}
// Shows `count` instances of one level of a fleet's meshes (they share their matrices and tints), bounded where they lie now
function showLevel(meshes, count) {
  for (const m of meshes) {
    m.count = count;
    m.visible = count > 0;
    if (count) {
      m.computeBoundingSphere();
      if (m.geometry.boundingBox || m.geometry.attributes?.position?.array) m.computeBoundingBox();
    }
  }
  meshes[0].instanceMatrix.needsUpdate = meshes[0].instanceColor.needsUpdate = true;
}
// Runs the work on the page, when no worker pool is given.
const runHere = (job, inputOf, here) => Promise.resolve().then(here);

/**
 * Makes a harbour's fleet: the vessels moored (motion/moorings.js) raised as instances, and ridden each frame.
 *
 * @param {object} options
 * @param {ReturnType<typeof import('../geometry/ship-kit.js').createShipKit>} options.kit - The ship kit.
 * @param {ReturnType<typeof import('../motion/moorings.js').createMoorings>} options.moorings - Where the berths are noted.
 * @param {{ wood: THREE.Material, glass: THREE.Material }} options.materials - Her timber (and rope) and her lanterns' panes,
 *   read when the fleet is raised; their tinted twins are drawn. Her canvas has a plain material of its own.
 * @param {(job: string, inputOf: () => object, here: () => object) => Promise<object>} [options.runOrHere] - Runs a job on a
 *   worker pool, or `here()` on the page (as `createPool().runOrHere`). The page by default.
 * @param {string} [options.job] - The pool's job that answers `{ spec, far }` with `kit.fleetShipParts(spec, far)`.
 * @param {(rank: number) => boolean} [options.isOut] - Whether a fishing boat of the rank (0 first out and first home) is out
 *   now. Never, by default.
 * @param {(x: number, y: number, z: number, size: number) => boolean} [options.inSight] - Whether a vessel there, `size` metres
 *   long, may be in sight: she only puts out or comes home unseen.
 * @param {number} [options.near] - Metres within which a vessel is drawn in full.
 * @param {number} [options.still] - Metres beyond which she is drawn lying still.
 * @returns {{ raise: (parent: THREE.Object3D, R: () => number, deep?: (x: number, z: number) => boolean) => Promise<void>,
 *   update: (time: number, cameraX: number, cameraZ: number, turned: boolean) => void,
 *   release: (parent: THREE.Object3D) => void }} raise puts every vessel moored so far
 *   into `parent` as instances, two shades of each kind drawn from R, and clears the moorings (deep(x, z): whether water there
 *   is deep enough for a fishing boat's ground; without it, every boat stays at her berth); the promise is kept once they ride
 *   at their berths. update places each this frame: `time` in seconds, `turned` when the clock has jumped.
 */
export function createMooredFleet({
  kit,
  moorings,
  materials,
  runOrHere = runHere,
  job = 'fleet ship',
  isOut = () => false,
  inSight = () => true,
  near: NEAR = 170,
  still: STILL = 400,
}) {
  let sailcloth = null; // canvas for instances: a plain cloth, since one shaded by where its vertices lie would not follow them
  const clothMaterial = () => (sailcloth ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }));
  const fleets = [], // what has been raised: { near: meshes, far: meshes, berths }
    releasedParents = new WeakSet();

  // One level of detail of a kind as instanced meshes sharing one set of matrices and tints: timber, rope and iron, canvas,
  // and her lanterns' panes (lit at night, near and far alike: what shows of a harbour after dark).
  function instances(parts, far, count, parent) {
    const matrices = new THREE.InstancedBufferAttribute(new Float32Array(count * 16), 16),
      tints = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3),
      out = [];
    for (const [arrays, mat, shadow] of [
      [parts.wood, twinMaterial(materials.wood, 'tinted'), !far],
      [parts.rope, twinMaterial(materials.wood, 'tinted'), false],
      [parts.furl, clothMaterial(), !far],
      [parts.glass, twinMaterial(materials.glass, 'tinted'), false],
    ]) {
      if (!arrays) continue;
      const m = new THREE.InstancedMesh(geometryOf(arrays), mat, count);
      m.instanceMatrix = matrices;
      m.instanceColor = tints;
      m.castShadow = shadow;
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      m.count = 0;
      m.name = far ? 'fleet far' : 'fleet near';
      if (arrays === parts.rope) m.layers.set(1); // a water mirror on layer 0 leaves out the rigging
      parent.add(m);
      out.push(m);
    }
    return out;
  }
  // A vessel of the spec moored in a fleet, near or `far`, as arrays: the promise of them, from the pool's workers or the page.
  const shipArrays = (spec, far) =>
    runOrHere(
      job,
      () => ({ spec, far }),
      () => kit.fleetShipParts(spec, far),
    );
  function raise(parent, R, deep = null) {
    const kinds = [];
    for (const { spec, berths } of moorings.moored.values()) {
      for (const b of berths) {
        b.sea = deep && b.out ? groundOf(b, deep) : null;
        b.atSea = false;
      }
      const near = shipArrays(oneOf(spec, R), false),
        far = shipArrays(oneOf(spec, R), true);
      kinds.push(Promise.all([near, far]).then(([nearParts, farParts]) => ({ berths, nearParts, farParts })));
    }
    moorings.moored.clear();
    return Promise.all(kinds).then(raised => {
      if (releasedParents.has(parent)) return;
      for (const { berths, nearParts, farParts } of raised)
        fleets.push({
          near: instances(nearParts, false, berths.length, parent),
          far: instances(farParts, true, berths.length, parent),
          berths,
        });
    });
  }
  // Puts a fishing boat out or brings her home as the hour has it, out of sight.
  function keepHours(b, turned) {
    const out = isOut(b.sea.rank);
    if (out === b.atSea) return;
    const size = 12 * b.k;
    if (turned || (!inSight(b.x, b.y, b.z, size) && !inSight(b.sea.x, b.y, b.sea.z, size))) b.atSea = out;
  }
  function update(t, cx, cz, turned) {
    for (let i = 0; i < fleets.length; i++) {
      const f = fleets[i];
      let near = 0,
        far = 0;
      for (let k = 0; k < f.berths.length; k++) {
        const b = f.berths[k];
        if (b.sea) keepHours(b, turned);
        const at = b.atSea ? b.sea : b, // where she lies: her berth, or her ground
          d2 = (at.x - cx) ** 2 + (at.z - cz) ** 2,
          full = d2 < NEAR * NEAR,
          meshes = full ? f.near : f.far,
          index = full ? near++ : far++,
          ride = d2 < STILL * STILL ? 1 : 0,
          w = t * 0.8 + b.ph;
        // she lifts to the swell, rolls a little more than she pitches, and her lines check her as she swings
        _e.set(
          ride * Math.sin(w * 1.3) * 0.008,
          at.ry + ride * Math.sin(w * 0.23) * 0.02,
          ride * (Math.sin(w) * 0.022 + Math.sin(w * 1.9 + 1) * 0.008),
          'YXZ',
        );
        _m.compose(_p.set(at.x, b.y + ride * Math.sin(w * 1.1 + 2) * 0.045, at.z), _q.setFromEuler(_e), _s.setScalar(b.k));
        meshes[0].setMatrixAt(index, _m);
        meshes[0].setColorAt(index, _c.setScalar(b.tone));
      }
      showLevel(f.near, near);
      showLevel(f.far, far);
    }
  }

  // A harbour's own meshes and berth records are released with its parent; shared ship materials stay for other fleets.
  function release(parent) {
    releasedParents.add(parent);
    for (let i = fleets.length - 1; i >= 0; i--) {
      const fleet = fleets[i];
      if (fleet.near[0]?.parent !== parent && fleet.far[0]?.parent !== parent) continue;
      for (const mesh of [...fleet.near, ...fleet.far]) {
        mesh.removeFromParent();
        mesh.dispose();
        mesh.geometry.dispose();
      }
      fleets.splice(i, 1);
    }
  }

  return { raise, update, release };
}
