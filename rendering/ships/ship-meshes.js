/**
 * A ship of the kit as meshes on the page: her timber, rigging and canvas set or furled, a lateen yard built apart in both its
 * poses, her riding light, and oars instanced to pull in time.
 *
 * ```js
 * const ships = createShipMeshes({ kit: createShipKit({ hash: createHash(7) }) });
 * const cog = ships.buildShip('cog', { riding: true }); // at anchor, her sail furled
 * scene.add(cog.group);
 * ```
 *
 * @level whole
 * @need a ship with her rigging and her sails
 * @module
 */
import * as THREE from 'three';
import { whiteInstanceColor } from '../../geometry/builder/instance-color.js';
import { hullDimensions, hullPeriods } from '../../motion/ships/hull-hydrostatics.js';
import { solveHullMotion } from '../../motion/ships/vessel-motion.js';
import { createShipHanging } from '../../motion/ships/ship-hanging.js';
import { dim } from '../../math/numbers/color.js';
import { sstep } from '../../math/numbers/scalar.js';
import { GB, meshOf } from '../../geometry/builder/builder.js';
import { padParts } from '../../geometry/meshes/part-ops.js';
import { C } from '../../geometry/builder/primitives.js';
import { hullOutline } from '../../geometry/people/hull-collar.js';
import { canBeSent, shipNumbers } from '../../geometry/ships/ship-kinds.js';
import { shipLines } from '../../geometry/ships/ship-lines.js';
import { createShipOars, loomGrip, oarMatrix, oarPorts, oarPose } from '../../geometry/ships/ship-oars.js';
import { YARD_APART } from '../../geometry/ships/ship-lateen.js';
import { twinMaterial } from '../materials/material-lod.js';

const { loomInto, shaftInto } = createShipOars();
const _stretch = new THREE.Matrix4(),
  _m = new THREE.Matrix4();

// The materials used where the caller gives none.
const plainMaterials = () => {
  const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  return { wood: plain, cloth: plain, glass: new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0x332211 }) };
};
/**
 * Runs the work on the page, where no pool of workers is given.
 *
 * @param {string} job What a pool would call it.
 * @param {() => object} inputOf What a pool would be sent.
 * @param {() => T} here The work itself.
 * @returns {Promise<T>}
 * @template T
 */
export const runHere = (job, inputOf, here) => Promise.resolve().then(here);

/**
 * Makes the meshes of a ship kit's ships.
 *
 * @param {object} options
 * @param {ReturnType<typeof import('../../geometry/ships/ship-kit.js').createShipKit>} options.kit - The kit (createShipKit).
 * @param {{ wood: THREE.Material, cloth: THREE.Material, glass: THREE.Material }} [options.materials] - Her timber, her rope and
 *   canvas, and her lanterns' panes. Each is read when a ship is meshed, so a getter may hand over a material made later.
 * @param {(job: string, inputOf: () => object, here: () => object) => Promise<object>} [options.runOrHere] - Runs a job on a
 *   worker pool, or `here()` on the page where there is none (as `createPool().runOrHere`). The page by default.
 * @param {string} [options.job] - The pool's job that answers `{ spec, options }` with `kit.shipParts(spec, options)`.
 * @param {boolean} [options.padded=false] - Pad compact byte normals and colours on static ship meshes to 4 bytes per vertex
 *   so they align on 4-byte GPU strides, as padded settlement blocks do.
 * @param {(mesh: THREE.InstancedMesh) => void} [options.tinted] - Called with each mesh whose copies have a colour each.
 * @returns {{ buildShip: Function, orderShip: Function, shipOf: Function, raiseOars: Function }} buildShip(spec, options) a
 *   ship now, her `spec` the name of a kind, a row, or a kind with other words beside it (`Ship`, geometry/ships/ship-kinds.js); orderShip(spec, options) the promise of her, built by the pool; shipOf(spec, options, parts) one from her arrays;
 *   raiseOars(parent, spec, lines) her oars to pull. A ship is `{ group, set, setOther, furl, yard, stow, half, lines,
 *   ridingLight, deckAt? }`: her canvas set either way or furled (meshes, null where none), a lateen yard's two poses (groups),
 *   half(z) half her breadth, deckAt(x, z) a decked ship's deck height. Options: `far` (the light hull, which casts no shadow),
 *   `moving` (oars left out, to be rowed), `tacks` (lateen sails set on both sides), `yardApart` (the lateen yard built apart,
 *   hoisted or stowed), `riding` (the riding light, a group to take in when she puts out).
 *   `splitMast` builds a square mast above its break as `mast`, with a pivoted group and hull-connected stays that can be hidden.
 */
export function createShipMeshes({ kit, materials = plainMaterials(), runOrHere = runHere, job = 'ship', padded = false, tinted = false }) {
  // The spec a boat with a lateen yard is built from when the yard is to stand apart from her hull (`yardApart`: a boat that
  // both sails and lies): the yard, the sail furled on it and its hoisted ropes are left out of her own builders, and shipOf
  // builds them of their own in both poses.
  const yardApartSpec = (ship, { yardApart }) =>
    yardApart ? { ...(typeof ship === 'string' ? { kind: ship } : ship), lateenYard: YARD_APART } : ship;
  const buildShip = (spec, options = {}) => shipOf(spec, options, kit.shipParts(yardApartSpec(spec, options), options));
  const orderShip = (spec, options = {}) =>
    (canBeSent(spec) ? runOrHere : runHere)(
      job,
      () => ({ spec: yardApartSpec(spec, options), options }),
      () => kit.shipParts(yardApartSpec(spec, options), options),
    ).then(parts => shipOf(spec, options, parts));

  function shipOf(ship, options, parts) {
    const { far = false, yardApart = false } = options,
      spec = shipNumbers(ship, kit.kinds),
      group = new THREE.Group(),
      lines = shipLines(spec),
      mesh = (p, mat, shadow = !far, parent = group) => (p ? meshOf(padded ? padParts(p) : p, mat, parent, shadow) : null);
    group.userData.afloat = { outline: hullOutline(lines) }; // what the water about her is laid by (hull-water.js)
    mesh(parts.wood, materials.wood);
    mesh(parts.rope, materials.cloth, false); // rope and iron cast none: a line a few centimetres thick is finer than the shadow map, and its shadow falls as dark smears
    mesh(parts.glass, materials.glass, false);
    const setMesh = mesh(parts.set, materials.cloth),
      otherMesh = mesh(parts.setOther, materials.cloth),
      furlMesh = mesh(parts.furl, materials.cloth);
    if (furlMesh && setMesh) furlMesh.visible = false;
    if (otherMesh) otherMesh.visible = false;
    const hanging = createShipHanging();
    const raised = {
      group,
      set: setMesh,
      setOther: otherMesh,
      furl: furlMesh,
      yard: null,
      stow: null,
      half: lines.half,
      lines,
      ridingLight: null,
      hanging,
    };
    if (parts.mast) {
      const mast = parts.mast,
        moving = new THREE.Group();
      moving.pivot = new THREE.Vector3(...mast.pivot);
      group.add(moving);
      mesh(mast.wood, materials.wood, !far, moving);
      mesh(mast.rope, materials.cloth, false, moving);
      const spread = mesh(mast.set, materials.cloth, !far, moving),
        furled = mesh(mast.furl, materials.cloth, !far, moving);
      if (furled && spread) furled.visible = false;
      raised.mast = { group: moving, stays: mesh(mast.stays, materials.cloth, false), set: spread, furl: furled };
    }
    // a lateen yard built apart, of the timber and rope her other spars are: shown as she sails, or as she lies, never both
    if (yardApart) {
      const yard = kit.lateenYardParts(ship, far);
      raised.yard = poseOf(yard.hoisted, group, mesh, far);
      raised.stow = poseOf(yard.stowed, group, mesh, far);
      if (raised.stow) raised.stow.visible = !setMesh;
    }
    if (parts.ride) {
      raised.ridingLight = new THREE.Group();
      if (parts.ride.pivot) raised.ridingLight.position.fromArray(parts.ride.pivot);
      group.add(raised.ridingLight);
      mesh(parts.ride.glass, materials.glass, false, raised.ridingLight);
      mesh(parts.ride.iron, materials.cloth, !far, raised.ridingLight);
      hanging.add({
        object: raised.ridingLight,
        kind: 'lantern',
        length: parts.ride.length ?? 0.9,
        height: parts.ride.height ?? 2,
      });
    }
    if (parts.hanging) {
      for (let i = 0; i < parts.hanging.length; i++) {
        const entry = parts.hanging[i],
          holder = new THREE.Group();
        holder.position.fromArray(entry.pivot);
        group.add(holder);
        mesh(entry.glass, materials.glass, false, holder);
        mesh(entry.iron, materials.cloth, !far, holder);
        mesh(entry.rig, materials.cloth, false, holder);
        hanging.add({
          object: holder,
          kind: entry.kind,
          length: entry.length,
          height: entry.height,
        });
      }
    }
    if (!spec.open) {
      const ladder = 1.5, // metres of deck over which a ladder climbs
        { fore = [-Infinity, 0], aft = [Infinity, 0], waist } = spec;
      raised.deckAt = (x, z) =>
        waist + (fore[1] && fore[1] * sstep(fore[0] + ladder, fore[0], z)) + (aft[1] && aft[1] * sstep(aft[0] - ladder, aft[0], z));
    }
    return raised;
  }
  // One pose of a yard built apart as a group of its meshes under the ship's group: her timber as her spars, her ropes and
  // furled sail as her canvas. `mesh` is the ship's own, (parts, material, shadow, parent). Null where the pose has nothing.
  function poseOf({ spar, rig, sail }, group, mesh, far) {
    const pose = new THREE.Group();
    mesh(spar, materials.wood, !far, pose);
    mesh(rig, materials.cloth, false, pose);
    mesh(sail, materials.cloth, !far, pose);
    if (!pose.children.length) return null;
    group.add(pose);
    return pose;
  }

  // Her oars as instanced meshes in `parent` (in the ship's frame), two to a bank: the shafts, all of one length, and the
  // looms, one length stretched to each port's (her sides close in toward her ends). pull(phase) sets every oar to a
  // stroke's phase, or to rest with null. Returns { ports, pull }.
  function raiseOars(parent, ship, lines) {
    const spec = shipNumbers(ship, kit.kinds),
      ports = oarPorts(spec, lines),
      colour = dim(C(spec.deckTone), 0.85),
      instanced = (gb, count) => {
        const mesh = new THREE.InstancedMesh(gb.build(), twinMaterial(materials.wood, tinted ? 'tinted' : 'instanced'), count);
        if (tinted) whiteInstanceColor(mesh);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.frustumCulled = false; // its instances spread wider than its geometry's bounds
        parent.add(mesh);
        return mesh;
      },
      banks = spec.oars.banks.map((y, bank) => {
        const mine = ports.filter(p => p.bank === bank),
          shaft = new GB(),
          loom = new GB();
        shaftInto(shaft, _m.identity(), mine[0].outboard, colour);
        const typical = mine[mine.length >> 1].inboard;
        loomInto(loom, _m.identity(), 1, mine[0].outboard, colour, loomGrip(typical) / typical); // a metre long, stretched to each port's
        return { mine, shafts: instanced(shaft, mine.length), looms: instanced(loom, mine.length) };
      });
    const pose = {};
    const pull = (phase, options = null) => {
      for (let i = 0; i < banks.length; i++) {
        const { mine, shafts, looms } = banks[i];
        for (let k = 0; k < mine.length; k++) {
          const port = mine[k];
          shafts.setMatrixAt(k, oarMatrix(port, oarPose(port, phase, pose, options), _m));
          looms.setMatrixAt(k, _m.multiply(_stretch.makeScale(port.inboard, 1, 1)));
        }
        shafts.instanceMatrix.needsUpdate = looms.instanceMatrix.needsUpdate = true;
      }
    };
    pull(null);
    return { ports, pull };
  }

  return { buildShip, orderShip, shipOf, raiseOars };
}

/**
 * Place a vessel in a stationary or co-moving frame driven by the unified naval-architecture motion rule
 * ({@link motion/ships/vessel-motion! | motion/ships/vessel-motion}). Yaw turns the bow from -Z towards -X.
 * Attach passengers and gear to `ship.group`. Sample `height` in the parent's frame after `update(time)`.
 * Rail and fitting obstacles stay in plan at the mean waterline, independent of swell.
 *
 * @param {{ group: THREE.Group, half?: Function, deckAt?: Function, hanging?: object }} ship - A ship built by `createShipMeshes`.
 * @param {import('../../geometry/ships/ship-kinds.js').Ship} told - Which ship she is, by her name or her row: her length, beam, draught, weight and sails govern
 *   how she moves.
 * @param {object} [options] - Station pose, sea exposure, wind/sail/oar/moored/ashore state, optional `water` ride and obstacles.
 * @param {number} [options.x=0] Where she lies, metres.
 * @param {number} [options.y=0] The still water's height, metres.
 * @param {number} [options.z=0] As `x`.
 * @param {number} [options.yaw=0] Which way she heads, radians.
 * @param {number} [options.scale=1] How large she is drawn.
 * @param {number} [options.open] How much open water the swell has run over, 0 to 1: 0.45 for one moored, 0.7 for another.
 * @param {boolean} [options.sailing=false] Whether her sails are set.
 * @param {number} [options.sailShare=1] The share of them that is.
 * @param {number} [options.speed=0] How fast she goes, metres a second.
 * @param {number} [options.turnRate=0] How fast she turns, radians a second.
 * @param {number | (() => number)} [options.heelOffset=0] Radians she leans besides what wind and sea do, or what gives them at each update.
 * @param {boolean} [options.rowing=false] Whether her oars are out.
 * @param {number} [options.strokeRate=0] Strokes a second.
 * @param {number | null} [options.strokePhase=null] Where in the stroke they are, for a caller that moves the oars itself.
 * @param {number} [options.phaseOffset=0] Where in the swell she starts, so that two ships do not rise together.
 * @param {number} [options.gust=0] How hard a gust leans on her, 0 to 1.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own list of kinds, where a page has more than one world.
 * @returns {{ update: Function, height: Function, solid: object[], motion: object, hull: object }}
 *   Pure-time `update(time)`, exact `height(px, pz)` (`-Infinity` off deck), world obstacles, live motion record and hull periods.
 */
export function stationShip(
  ship,
  told,
  {
    x = 0,
    y = 0,
    z = 0,
    yaw = 0,
    scale = 1,
    moored = false,
    open = moored ? 0.45 : 0.7,
    ashore = false,
    wind = null,
    sailing = false,
    sailShare = 1,
    speed = 0,
    turnRate = 0,
    heelOffset = 0,
    rowing = false,
    strokeRate = 0,
    strokePhase = null,
    phaseOffset = 0,
    gust = 0,
    water = null,
    obstacles = [],
    kinds,
  } = {},
) {
  const spec = shipNumbers(told, kinds),
    hullGroup = ship.group,
    hull = hullPeriods(hullDimensions(spec, scale)),
    motion = {},
    inverse = new THREE.Matrix4(),
    solid = [],
    stairs = [],
    cosYaw = Math.cos(yaw),
    sinYaw = Math.sin(yaw),
    fx = -sinYaw,
    fz = -cosYaw;
  const state = {
    open,
    gust: 0,
    moored,
    ashore,
    speed,
    turnRate,
    wind: null,
    sailing,
    sailShare,
    heelOffset: 0,
    rowing,
    strokePhase: 0,
    phaseOffset,
    rollGain: 1, // a water of its own would roll her more (motion/ships/water-ride.js)
  };

  function add(o) {
    const point = { x: x + cosYaw * o.x + sinYaw * o.z, z: z - sinYaw * o.x + cosYaw * o.z };
    solid.push(o.r ? { ...point, r: o.r } : { ...point, hx: o.hx, hz: o.hz, rot: yaw + (o.rot ?? 0) });
  }
  if (ship.deckAt) {
    for (const mast of spec.masts ?? []) add({ x: 0, z: mast.z, r: 0.42 });
    if (spec.hatch) {
      const [at, hx, hz] = spec.hatch;
      add({ x: 0, z: at, hx, hz });
    }
    for (let a = -spec.L + 0.25; a < spec.L; a += 0.5) {
      const half = ship.half(a);
      for (const sign of [-1, 1]) add({ x: sign * half, z: a, r: 0.3 });
    }
    for (const sign of [-1, 1]) {
      const end = sign * (spec.L - 0.25);
      add({ x: 0, z: end, hx: ship.half(end) + 0.2, hz: 0.24 });
    }
    // Match the tread count and face offset of ship-hull. Close the breast
    // rail except at the actual stairs, including on either side of a door.
    for (const deck of [spec.fore, spec.aft]) {
      if (!deck) continue;
      const [at, rise, openings = []] = deck,
        half = ship.half(at),
        sign = Math.sign(at);
      let edge = -half;
      for (const [mid, width] of openings.filter(o => !o[2]).sort((a, b) => a[0] - b[0])) {
        const end = mid - width;
        if (end > edge) add({ x: (end + edge) / 2, z: at, hx: (end - edge) / 2, hz: 0.1 });
        stairs.push({ at, rise, sign, mid, width, run: Math.max(2, Math.round(rise / 0.28)) * 0.27 });
        edge = mid + width;
      }
      if (half > edge) add({ x: (half + edge) / 2, z: at, hx: (half - edge) / 2, hz: 0.1 });
    }
    for (const o of obstacles) add(o);
  }

  let currentWind = null;
  function sampleAt(sampleTime, out) {
    state.strokePhase = strokePhase !== null ? strokePhase + sampleTime * strokeRate : sampleTime * strokeRate;
    if (water) return water(x, z, sampleTime, yaw, hull, state.open, out, state);
    return solveHullMotion(x, z, sampleTime, yaw, hull, state, out);
  }
  function update(time) {
    currentWind = typeof wind === 'function' ? wind() : wind;
    state.wind = currentWind;
    state.gust = typeof gust === 'function' ? gust() : gust;
    state.heelOffset = typeof heelOffset === 'function' ? heelOffset() : heelOffset;
    sampleAt(time, motion);
    const surge = ashore ? 0 : motion.surge;
    const yawOff = ashore ? 0 : motion.yaw;
    hullGroup.position.set(x + fx * surge, y + motion.heave, z + fz * surge);
    hullGroup.rotation.set(motion.pitch, yaw + yawOff, motion.roll, 'YXZ');
    hullGroup.updateMatrix();
    if (ship.deckAt) inverse.copy(hullGroup.matrix).invert();
    if (ship.hanging?.items.length) ship.hanging.update(time, motion, sampleAt, currentWind, yaw, hull.rollFreq);
  }
  function localHeight(across, along) {
    if (spec.fore && along <= spec.fore[0]) return spec.waist + spec.fore[1];
    if (spec.aft && along >= spec.aft[0]) return spec.waist + spec.aft[1];
    for (let i = 0; i < stairs.length; i++) {
      const step = stairs[i],
        distance = (step.at - along) * step.sign - 0.04;
      if (distance < step.run && Math.abs(across - step.mid) <= step.width)
        return spec.waist + step.rise * (1 - Math.max(0, distance) / step.run);
    }
    return spec.waist;
  }
  // Intersect the vertical line with the inclined deck. Only the ladderways require
  // iteration since their local height changes with the projected foot position.
  function height(px, pz) {
    if (!ship.deckAt || Math.abs(px - x) > spec.L + spec.beam || Math.abs(pz - z) > spec.L + spec.beam) return -Infinity;
    const toHull = inverse.elements,
      dx = toHull[0] * px + toHull[8] * pz + toHull[12],
      dy = toHull[1] * px + toHull[9] * pz + toHull[13],
      dz = toHull[2] * px + toHull[10] * pz + toHull[14];
    let h = (spec.waist - dy) / toHull[5];
    for (let i = 0; i < 5; i++) {
      const next = (localHeight(dx + toHull[4] * h, dz + toHull[6] * h) - dy) / toHull[5];
      if (Math.abs(next - h) < 0.00001) break;
      h = next;
    }
    const along = dz + toHull[6] * h;
    return Math.abs(along) <= spec.L && Math.abs(dx + toHull[4] * h) <= ship.half(along) ? h : -Infinity;
  }
  update(0);
  return { update, height, solid, motion, hull };
}
