/**
 * A ship of the kit as meshes on the page: her timber, rigging and canvas set or furled, a lateen yard built apart in both its
 * poses, her riding light, and oars instanced to pull in time.
 * @module
 */
import * as THREE from 'three';
import { dim } from '../math/color.js';
import { sstep } from '../math/scalar.js';
import { GB, meshOf, padParts } from '../geometry/builder.js';
import { C } from '../geometry/primitives.js';
import { shipLines } from '../geometry/ship-lines.js';
import { gripOf, oarMatrix, oarPorts, oarPose } from '../geometry/ship-oars.js';
import { YARD_APART } from '../geometry/ship-rig.js';
import { twinMaterial, whiteInstanceColor } from './material-lod.js';

const _stretch = new THREE.Matrix4(),
  _m = new THREE.Matrix4();

// The materials used where the caller gives none.
const plainMaterials = () => {
  const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  return { wood: plain, cloth: plain, glass: new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0x332211 }) };
};
// Runs the work on the page, when no worker pool is given.
const runHere = (job, inputOf, here) => Promise.resolve().then(here);

/**
 * Makes the meshes of a ship kit's ships.
 *
 * @param {object} options
 * @param {ReturnType<typeof import('../geometry/ship-kit.js').createShipKit>} options.kit - The kit (createShipKit).
 * @param {{ wood: THREE.Material, cloth: THREE.Material, glass: THREE.Material }} [options.materials] - Her timber, her rope and
 *   canvas, and her lanterns' panes. Each is read when a ship is meshed, so a getter may hand over a material made later.
 * @param {(job: string, inputOf: () => object, here: () => object) => Promise<object>} [options.runOrHere] - Runs a job on a
 *   worker pool, or `here()` on the page where there is none (as `createPool().runOrHere`). The page by default.
 * @param {string} [options.job] - The pool's job that answers `{ spec, options }` with `kit.shipParts(spec, options)`.
 * @param {boolean} [options.padded=false] - Pad compact byte normals and colours on static ship meshes to 4 bytes per vertex
 *   so they align on 4-byte GPU strides and share vertex-alpha programs with padded settlement blocks.
 * @returns {{ buildShip: Function, orderShip: Function, shipOf: Function, raiseOars: Function }} buildShip(spec, options) a
 *   ship now; orderShip(spec, options) the promise of her, built by the pool; shipOf(spec, options, parts) one from her arrays;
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
  const yardApartSpec = (spec, { yardApart }) => (yardApart ? { ...spec, lateenYard: YARD_APART } : spec);
  const buildShip = (spec, options = {}) => shipOf(spec, options, kit.shipParts(yardApartSpec(spec, options), options));
  const orderShip = (spec, options = {}) =>
    runOrHere(
      job,
      () => ({ spec: yardApartSpec(spec, options), options }),
      () => kit.shipParts(yardApartSpec(spec, options), options),
    ).then(parts => shipOf(spec, options, parts));

  function shipOf(spec, { far = false, yardApart = false }, parts) {
    const group = new THREE.Group(),
      lines = shipLines(spec),
      mesh = (p, mat, shadow = !far, parent = group) => (p ? meshOf(padded ? padParts(p) : p, mat, parent, shadow) : null);
    mesh(parts.wood, materials.wood);
    mesh(parts.rope, materials.cloth, false); // rope and iron cast none: a line a few centimetres thick is finer than the shadow map, and its shadow falls as dark smears
    mesh(parts.glass, materials.glass, false);
    const setMesh = mesh(parts.set, materials.cloth),
      otherMesh = mesh(parts.setOther, materials.cloth),
      furlMesh = mesh(parts.furl, materials.cloth);
    if (furlMesh && setMesh) furlMesh.visible = false;
    if (otherMesh) otherMesh.visible = false;
    const ship = {
      group,
      set: setMesh,
      setOther: otherMesh,
      furl: furlMesh,
      yard: null,
      stow: null,
      half: lines.half,
      lines,
      ridingLight: null,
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
      ship.mast = { group: moving, stays: mesh(mast.stays, materials.cloth, false), set: spread, furl: furled };
    }
    // a lateen yard built apart, of the timber and rope her other spars are: shown as she sails, or as she lies, never both
    if (yardApart) {
      const yard = kit.lateenYardParts(spec, far);
      ship.yard = poseOf(yard.hoisted, group, mesh, far);
      ship.stow = poseOf(yard.stowed, group, mesh, far);
      if (ship.stow) ship.stow.visible = !setMesh;
    }
    if (parts.ride) {
      ship.ridingLight = new THREE.Group();
      group.add(ship.ridingLight);
      mesh(parts.ride.glass, materials.glass, false, ship.ridingLight);
      mesh(parts.ride.iron, materials.cloth, !far, ship.ridingLight);
    }
    if (!spec.open) {
      const ladder = 1.5, // metres of deck over which a ladder climbs
        { fore = [-Infinity, 0], aft = [Infinity, 0], waist } = spec;
      ship.deckAt = (x, z) =>
        waist + (fore[1] && fore[1] * sstep(fore[0] + ladder, fore[0], z)) + (aft[1] && aft[1] * sstep(aft[0] - ladder, aft[0], z));
    }
    return ship;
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
  function raiseOars(parent, spec, lines) {
    const ports = oarPorts(spec, lines),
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
        kit.shaftInto(shaft, _m.identity(), mine[0].outboard, colour);
        const typical = mine[mine.length >> 1].inboard;
        kit.loomInto(loom, _m.identity(), 1, mine[0].outboard, colour, gripOf(typical) / typical); // a metre long, stretched to each port's
        return { mine, shafts: instanced(shaft, mine.length), looms: instanced(loom, mine.length) };
      });
    const pull = phase => {
      for (const { mine, shafts, looms } of banks) {
        mine.forEach((port, k) => {
          shafts.setMatrixAt(k, oarMatrix(port, oarPose(port, phase), _m));
          looms.setMatrixAt(k, _m.multiply(_stretch.makeScale(port.inboard, 1, 1)));
        });
        shafts.instanceMatrix.needsUpdate = looms.instanceMatrix.needsUpdate = true;
      }
    };
    pull(null);
    return { ports, pull };
  }

  return { buildShip, orderShip, shipOf, raiseOars };
}
