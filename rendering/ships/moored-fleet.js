/**
 * The vessels moored in a harbour, drawn as instances of their kinds: near the viewer each in full, plank by plank, further off
 * as her light hull, all in a few draw calls. Each rides the water at her berth, lifting, rolling and snubbing at her lines, each
 * in her own time. A fishing boat puts out to her ground offshore and lies there at anchor through her hours, home after: she
 * goes, and comes back, while neither her berth nor her ground is in sight, or when the clock is turned. A vessel given a course sails it.
 *
 * ```js
 * const berth = { x: 40, y: 0, z: 8, ry: 0.2, ph: 0.4, k: 1, len: 12, beam: 4 };
 * const hull = mooredMatrix(new THREE.Matrix4(), berth, seconds); // where she lies this moment
 * ```
 *
 * @level place
 * @need a harbour full of ships that ride at their moorings
 * @module
 */
import * as THREE from 'three';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { hullOutline } from '../../geometry/people/hull-collar.js';
import { canBeSent, shipKind, shipNumbers } from '../../geometry/ships/ship-kinds.js';
import { shipLines } from '../../geometry/ships/ship-lines.js';
import { braceFor } from '../../geometry/ships/ship-trim.js';
import { hullPeriods } from '../../motion/ships/hull-hydrostatics.js';
import { createWaterRide } from '../../motion/ships/water-ride.js';
import { oneOf } from '../../geometry/ships/ship-kit.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { along as pointAlong } from '../../math/plane/ways.js';
import { twinMaterial } from '../materials/material-lod.js';
import { runHere } from '../../runtime/workers/run-here.js';

const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  _c = new THREE.Color(),
  _ride = { heave: 0, surge: 0, pitch: 0, roll: 0, yaw: 0 },
  _hulls = new Map(), // the hull of every size of vessel moored, by its dimensions to the centimetre
  _extra = { moored: true, ashore: false, phaseOffset: 0, maxYaw: 0.025 },
  DEFAULT_WATER = createWaterRide(),
  SNUBBED = 0.4, // how much of the open water's waves a hull is let take in a harbour, held by her lines
  GROUND = [320, 480], // metres out from her quay to a fishing boat's ground: the least, and how much further it may lie
  ABREAST = 260, // metres either way along the shore her ground may lie off her berth
  SOUNDING = 25, // metres between the soundings on her way out, which must all find deep water
  TRIES = 8; // grounds tried for a boat before she is kept at her quay

// A fishing boat's ground: open water out from her berth, reached on a straight way over deep water (`deep(x, z)`), with her
// day's rank (when she puts out and comes home among the others); null if none is found.
function groundOf(boat, deep) {
  const random = mulberry32(Math.round(boat.x * 7 + boat.z * 13)),
    [ox, oz] = boat.out;
  for (let t = 0; t < TRIES; t++) {
    const out = GROUND[0] + random() * GROUND[1],
      along = (random() - 0.5) * 2 * ABREAST,
      x = boat.x + ox * out - oz * along,
      z = boat.z + oz * out + ox * along,
      steps = Math.ceil(Math.hypot(x - boat.x, z - boat.z) / SOUNDING);
    let open = true;
    for (let i = 2; i <= steps && open; i++) open = deep(boat.x + ((x - boat.x) * i) / steps, boat.z + ((z - boat.z) * i) / steps);
    if (open) return { x, z, ry: random() * Math.PI * 2, rank: random() };
  }
  return null;
}
// Where a vessel is now: on her course, on her fishing ground, or at her berth.
function placeOf(boat, time) {
  const { course } = boat;
  if (!course) return boat.atSea ? boat.sea : boat;
  const now = pointAlong(course.way, (course.from ?? 0) + time * course.speed, (boat.now ??= {}));
  now.ry = Math.atan2(-now.dx, -now.dz); // her bow is to -z in her own frame
  return now;
}
// Shows `count` instances of one level of a fleet's meshes (they share their matrices and tints), bounded where they lie now
function showLevel(meshes, count) {
  for (const mesh of meshes) {
    mesh.count = count;
    mesh.visible = count > 0;
    if (count) {
      mesh.computeBoundingSphere();
      if (mesh.geometry.boundingBox || mesh.geometry.attributes?.position?.array) mesh.computeBoundingBox();
    }
  }
  meshes[0].instanceMatrix.needsUpdate = meshes[0].instanceColor.needsUpdate = true;
}

/**
 * Makes a harbour's fleet: the vessels moored (motion/ships/moorings.js) raised as instances, and ridden each frame.
 *
 * @param {object} options
 * @param {ReturnType<typeof import('../../geometry/ships/ship-kit.js').createShipKit>} options.kit - The ship kit.
 * @param {ReturnType<typeof import('../../motion/ships/moorings.js').createMoorings>} options.moorings - Where the berths are noted.
 * @param {{ wood: THREE.Material, glass: THREE.Material, cloth?: THREE.Material }} options.materials - Her timber (and rope), her
 *   lanterns' panes and her canvas (`createClothMaterial`, with the wind her sails fill with), read when the fleet is raised; their
 *   tinted twins are drawn. Without a cloth her canvas is a plain material's, and stands still.
 * @param {{ x: number, z: number } | null} [options.wind=null] - The way the wind mostly blows: a fleet under way has her yards braced
 *   for it.
 * @param {(job: string, inputOf: () => object, here: () => object) => Promise<object>} [options.runOrHere] - Runs a job on a
 *   worker pool, or `here()` on the page (as `createPool().runOrHere`). The page by default.
 * @param {string} [options.job] - The pool's job that answers `{ spec, far }` with `kit.fleetShipParts(spec, far)`.
 * @param {(rank: number) => boolean} [options.isOut] - Whether a fishing boat of the rank (0 first out and first home) is out
 *   now. Never, by default.
 * @param {(x: number, y: number, z: number, size: number) => boolean} [options.inSight] - Whether a vessel there, `size` metres
 *   long, may be in sight: she only puts out or comes home unseen.
 * @param {ReturnType<typeof createWaterRide>} [options.water] - How the water drawn lifts and tilts a hull.
 * @param {(ship: object | string) => ({ near: object, far: object } | null | Promise<object | null>)} [options.aboard] - Who sits in every vessel moored
 *   as `ship`, in her own frame (`boatCrew`, rendering/people/boat-crew.js); null, nobody.
 * @param {number} [options.near] - Metres within which a vessel is drawn in full.
 * @param {number} [options.still] - Metres beyond which she is drawn lying still.
 * @returns {{ raise: (parent: THREE.Object3D, R: () => number, deep?: (x: number, z: number) => boolean) => Promise<void>,
 *   update: (time: number, cameraX: number, cameraZ: number, turned: boolean) => void,
 *   release: (parent: THREE.Object3D) => void, nearest: (within: THREE.Object3D, x: number, z: number, reach?: number) =>
 *   { x: number, z: number, len: number } | null }} raise puts every vessel moored so far
 *   into `parent` as instances, two shades of each kind drawn from R, and clears the moorings (deep(x, z): whether water there
 *   is deep enough for a fishing boat's ground; without it, every boat stays at her berth); the promise is kept once they ride
 *   at their berths. update places each this frame: `time` in seconds, `turned` when the clock has jumped. A berth whose `course` is set
 *   before that, `{ way, speed, from }` (a way of `math/plane/ways.js`, metres a second, and metres along it at time 0), is a vessel
 *   that sails it, round and round where the way is closed: moor her of a ship that is `underway`, and she carries sail.
 */
export function createMooredFleet({
  kit,
  moorings,
  materials,
  runOrHere = runHere,
  job = 'fleet ship',
  isOut = () => false,
  inSight = () => true,
  water = DEFAULT_WATER,
  wind = null,
  aboard = () => null,
  near: NEAR = 170,
  still: STILL = 400,
}) {
  let plain = null,
    skin = null;
  const peopleMaterial = () => (skin ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  const clothMaterial = () =>
    materials.cloth
      ? twinMaterial(materials.cloth, 'tinted')
      : (plain ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }));
  const fleets = [], // what has been raised: { near: meshes, far: meshes, berths }
    releasedParents = new WeakSet();

  // One level of detail of a kind as instanced meshes sharing one set of matrices and tints: timber, rope and iron, canvas,
  // and her lanterns' panes (lit at night, near and far alike: what shows of a harbour after dark).
  function instances(parts, far, count, parent, crew) {
    const matrices = new THREE.InstancedBufferAttribute(new Float32Array(count * 16), 16),
      tints = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3),
      out = [];
    for (const [arrays, mat, shadow] of [
      [parts.wood, twinMaterial(materials.wood, 'tinted'), !far],
      [parts.rope, twinMaterial(materials.wood, 'tinted'), false],
      [parts.set ?? parts.furl, clothMaterial(), !far],
      [parts.glass, twinMaterial(materials.glass, 'tinted'), false],
      [crew, peopleMaterial(), !far],
    ]) {
      if (!arrays) continue;
      const mesh = new THREE.InstancedMesh(geometryOf(arrays), mat, count);
      mesh.instanceMatrix = matrices;
      mesh.instanceColor = tints;
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.count = 0;
      mesh.name = far ? 'fleet far' : 'fleet near';
      if (arrays === parts.rope) mesh.layers.set(1); // a water mirror on layer 0 leaves out the rigging
      parent.add(mesh);
      out.push(mesh);
    }
    return out;
  }
  // A vessel of the spec moored in a fleet, near or `far`, as arrays: the promise of them, from the pool's workers or the page.
  const shipArrays = (spec, far) =>
    (canBeSent(spec) ? runOrHere : runHere)(
      job,
      () => ({ spec, far }),
      () => kit.fleetShipParts(spec, far),
    );
  // Vessels in company steer one course: the first one's trim is every one's.
  const trimOf = (ship, first) => {
    const { underway, brace } = shipKind(ship, kit.kinds);
    return wind && underway && brace === undefined
      ? { ...(typeof ship === 'string' ? { kind: ship } : ship), brace: braceFor(first.ry, wind) }
      : ship;
  };
  function raise(parent, random, deep = null) {
    const kinds = [];
    for (const { spec, berths } of moorings.moored.values()) {
      for (const b of berths) {
        b.sea = deep && b.out ? groundOf(b, deep) : null;
        b.atSea = false;
      }
      const trimmed = trimOf(spec, berths[0]),
        near = shipArrays(oneOf(trimmed, random, kit.kinds), false),
        far = shipArrays(oneOf(trimmed, random, kit.kinds), true);
      kinds.push(
        Promise.all([near, far, aboard(spec)]).then(([nearParts, farParts, crew]) => ({ spec, berths, nearParts, farParts, crew })),
      );
    }
    moorings.moored.clear();
    return Promise.all(kinds).then(raised => {
      if (releasedParents.has(parent)) return;
      for (const { spec, berths, nearParts, farParts, crew } of raised) {
        const near = instances(nearParts, false, berths.length, parent, crew?.near);
        near[0].userData.afloat = { outline: hullOutline(shipLines(shipNumbers(spec, kit.kinds))) }; // what the water about each is laid by (hull-water.js)
        fleets.push({ near, far: instances(farParts, true, berths.length, parent, crew?.far), berths });
      }
    });
  }
  // Puts a fishing boat out or brings her home as the hour has it, out of sight.
  function keepHours(boat, turned) {
    const out = isOut(boat.sea.rank);
    if (out === boat.atSea) return;
    const size = 12 * boat.k;
    if (turned || (!inSight(boat.x, boat.y, boat.z, size) && !inSight(boat.sea.x, boat.y, boat.sea.z, size))) boat.atSea = out;
  }
  function update(t, cx, cz, turned) {
    for (let i = 0; i < fleets.length; i++) {
      const fleet = fleets[i];
      let near = 0,
        far = 0;
      for (let k = 0; k < fleet.berths.length; k++) {
        const boat = fleet.berths[k];
        if (boat.sea) keepHours(boat, turned);
        const at = placeOf(boat, t),
          squared = (at.x - cx) ** 2 + (at.z - cz) ** 2,
          full = squared < NEAR * NEAR,
          meshes = full ? fleet.near : fleet.far,
          index = full ? near++ : far++,
          ride = squared < STILL * STILL ? 1 : 0;
        mooredMatrix(_m, boat, t, ride, at, water);
        meshes[0].setMatrixAt(index, _m);
        meshes[0].setColorAt(index, _c.setScalar(boat.tone));
      }
      showLevel(fleet.near, near);
      showLevel(fleet.far, far);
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

  /** The vessel that lies nearest to (x, z) now, at her berth or her ground, of those raised in `within` or in a part of it. */
  function nearest(within, x, z, reach = Infinity) {
    let best = null,
      least = reach;
    for (const { near, berths } of fleets) {
      let parent = near[0].parent;
      while (parent && parent !== within) parent = parent.parent;
      if (!parent) continue;
      for (const berth of berths) {
        const at = berth.now ?? (berth.atSea ? berth.sea : berth),
          far = Math.hypot(at.x - x, at.z - z);
        if (far >= least) continue;
        least = far;
        best = { x: at.x, z: at.z, len: berth.len ?? 12 * berth.k };
      }
    }
    return best;
  }

  return { raise, update, release, nearest };
}

// The hull that floats at a berth, worked out once for all of her size.
function hullOf({ k = 1, len = 12 * k, beam = len * 0.3, draught = len * 0.08, weight, freeboard }) {
  const key = `${Math.round(len * 100)}:${Math.round(beam * 100)}:${Math.round(draught * 100)}:${Math.round((weight ?? 0) * 10)}:${Math.round((freeboard ?? 0) * 100)}`;
  let hull = _hulls.get(key);
  if (!hull) _hulls.set(key, (hull = hullPeriods({ length: len, beam, draught, weight, freeboard })));
  return hull;
}

/**
 * Write a moored or fleet hull's transform at absolute seconds using the unified naval-architecture motion rule
 * ({@link motion/ships/vessel-motion! | motion/ships/vessel-motion}). Every berth, gangway, hawser, deck fitting and passenger sharing the same
 * `water` (defaulting to the shared fleet water ride) receives the exact same matrix at any time `t`.
 * A tide changes the berth's `y` independently of waves; `ride <= 0` or `berth.ashore` holds the hull still. One ashore lies as its `tip` and `roll`
 * say, radians (`lieOnGround`).
 *
 * @param {THREE.Matrix4} out - Output matrix to populate.
 * @param {{ x: number, y: number, z: number, ry: number, ph: number, k: number, len?: number, beam?: number, draught?: number, weight?: number, freeboard?: number, underway?: boolean, ashore?: boolean }} berth
 *   Position, heading, phase offset, scale and optional physical hull dimensions.
 * @param {number} t - Absolute time in seconds.
 * @param {number} [ride=1] - Sea exposure scale from calm/far (0) to full (1).
 * @param {{ x: number, z: number, ry: number }} [at=berth] - Alternate station for a boat away from her berth.
 * @param {ReturnType<typeof createWaterRide>} [water=DEFAULT_WATER] - Shared water ride (defaults to the fleet's).
 * @returns {THREE.Matrix4} `out`.
 */
export function mooredMatrix(out, berth, t, ride = 1, at = berth, water = DEFAULT_WATER) {
  const k = berth.k ?? 1;
  if (ride <= 0 || berth.ashore) {
    _e.set(berth.tip ?? 0, at.ry, berth.roll ?? 0, 'YXZ');
    return out.compose(_p.set(at.x, berth.y, at.z), _q.setFromEuler(_e), _s.setScalar(k));
  }
  const moored = !berth.underway && at === berth;
  const exposure = (moored ? SNUBBED : 1) * ride;
  _extra.moored = moored;
  _extra.ashore = false;
  _extra.phaseOffset = berth.ph ?? 0;
  _extra.maxYaw = moored ? 0.022 : 0.04;
  water(at.x, at.z, t, at.ry, hullOf(berth), exposure, _ride, _extra);
  _e.set(_ride.pitch, at.ry + _ride.yaw, _ride.roll, 'YXZ');
  return out.compose(_p.set(at.x, berth.y + _ride.heave, at.z), _q.setFromEuler(_e), _s.setScalar(k));
}
