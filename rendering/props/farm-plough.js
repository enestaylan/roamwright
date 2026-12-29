/**
 * Plough team and ploughman assembly: pairs two yoked oxen (`THREE.InstancedMesh`) with timber
 * plough gear (`geometry/props/prop-plough.js`) and lazily sculpts and poses the ploughman behind the
 * stilts when the camera first approaches within visibility range.
 *
 * ```js
 * const ox = await createLivestockCache().cattleGeometry(false, 0, 'ox');
 * const team = createPloughTeam({ oxen: ox, camera, random: mulberry32(42), buildFigure: () => actor });
 * scene.add(team);
 * ```
 *
 * @level place
 * @need a ploughman behind his two oxen in a field
 * @module
 */

import * as THREE from 'three';
import { GB } from '../../geometry/builder/builder.js';
import { wearStill } from '../../geometry/animals/coat-breeds.js';
import { TRS, createUnitShapes } from '../../geometry/builder/primitives.js';
import { ploughGear } from '../../geometry/props/prop-plough.js';
import { posedFigureGeometry } from '../people/posed-figure.js';

const _coat = new THREE.Color();

/** Default sRGB hex coat tones for the left and right yoked oxen. */
export const DEFAULT_OX_COATS = Object.freeze([0x96684a, 0xc4a57e]);

/** Default camera distance in metres within which the ploughman figure is lazily built. */
export const PLOUGHMAN_SEEN_DISTANCE = 180;

/** Default human look descriptor for a farm ploughman. */
export const DEFAULT_PLOUGHMAN_LOOK = Object.freeze({
  h: 0.98,
  w: 1.08,
  skin: 0xb48a64,
  hair: 0x4a3a2a,
  garb: 'tunic',
  c1: 0x7c6a48,
  c2: 0x4c4234,
  hairStyle: 'cropped',
  beard: true,
});

/**
 * Mid-stride ploughman pose leaning into the plough stilts with both hands lowered onto the handles
 * (positions in metres, joint rotations in radians).
 */
export const PLOUGHMAN_STANCE = Object.freeze({
  z: -1.02,
  rootX: 0.14,
  armX: -0.28,
  foreX: -0.8,
  legLX: -0.42,
  legRX: 0.3,
  shinRX: 0.35,
  headX: 0.12,
});

/**
 * Apply the ploughman's mid-stride leaning pose to an assembled figure rig.
 *
 * @param {object} figure - Assembled figure containing `group`, `root`, `armL`, `armR`, `foreL`, `foreR`, `legL`, `legR`, `shinR`, `head`.
 * @param {typeof PLOUGHMAN_STANCE} [stance=PLOUGHMAN_STANCE] - Joint angles and Z offset behind the plough.
 * @returns {THREE.Object3D} The posed `figure.group`.
 */
export function posePloughman(figure, stance = PLOUGHMAN_STANCE) {
  figure.group.position.set(0, 0, stance.z);
  figure.root.rotation.x = stance.rootX;
  figure.armL.rotation.x = figure.armR.rotation.x = stance.armX;
  figure.foreL.rotation.x = figure.foreR.rotation.x = stance.foreX;
  figure.legL.rotation.x = stance.legLX;
  figure.legR.rotation.x = stance.legRX;
  figure.shinR.rotation.x = stance.shinRX;
  figure.head.rotation.x = stance.headX;
  return figure.group;
}

/**
 * Build and pose a ploughman figure using a caller-supplied figure builder. When `material` is
 * supplied (and the figure exposes a skinned `lo` mesh), the leaning stance is baked once into
 * a static `THREE.Mesh` via `posedFigureGeometry` and the temporary rig is disposed — avoiding
 * mid-flight `SkinnedMesh` builds, bone-texture uploads and skinning shader pipelines for a
 * motionless background figure.
 *
 * @param {object} options
 * @param {(look: object, seed: number, near?: boolean) => object} options.buildFigure - Figure builder returning a posed-rig handle.
 * @param {object} [options.look=DEFAULT_PLOUGHMAN_LOOK] - Figure look descriptor.
 * @param {number} [options.seed=3587] - Deterministic figure seed.
 * @param {typeof PLOUGHMAN_STANCE} [options.stance=PLOUGHMAN_STANCE] - Joint pose overrides.
 * @param {THREE.Material | null} [options.material=null] - Rigid vertex-coloured material for baking into a static mesh.
 * @returns {THREE.Object3D}
 */
export function buildPloughman({ buildFigure, look = DEFAULT_PLOUGHMAN_LOOK, seed = 3587, stance = PLOUGHMAN_STANCE, material = null }) {
  const figure = buildFigure(look, seed, false);
  if (material && figure?.lo?.isSkinnedMesh) {
    const geometry = posedFigureGeometry(figure, {
      arms: [stance.armX, stance.armX],
      spread: [0, 0],
      fore: [stance.foreX, stance.foreX],
      legs: [stance.legLX, stance.legRX],
      shins: [0, stance.shinRX],
      lean: stance.rootX,
      nod: stance.headX,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(0, 0, stance.z);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    return mesh;
  }
  return posePloughman(figure, stance);
}

/**
 * Assemble a yoked two-ox plough team facing `+z` from the returned group's origin, with timber
 * plough gear and an optional lazy-built ploughman sculpted on the first near render.
 *
 * @param {object} options
 * @param {THREE.BufferGeometry} options.oxen - Standing ox geometry facing `+z` on `y = 0`.
 * @param {() => number} [options.random=Math.random] - Deterministic PRNG in `[0, 1)` for plough timber tinting.
 * @param {THREE.Material} [options.oxMaterial] - Material for the instanced oxen pair.
 * @param {THREE.Material} [options.woodMaterial] - Material for the timber plough gear.
 * @param {THREE.Camera | null} [options.camera=null] - Active camera checked against `seenDistance` before building the ploughman.
 * @param {((look: object, seed: number) => object) | null} [options.buildFigure=null] - Figure builder for the ploughman (omit for unmanned team).
 * @param {readonly [number, number]} [options.oxCoats=DEFAULT_OX_COATS] - sRGB hex coat tones for the two oxen.
 * @param {object} [options.ploughmanLook=DEFAULT_PLOUGHMAN_LOOK] - Look descriptor passed to `buildFigure`.
 * @param {number} [options.ploughmanSeed=3587] - Seed passed to `buildFigure`.
 * @param {typeof PLOUGHMAN_STANCE} [options.ploughmanStance=PLOUGHMAN_STANCE] - Stance angles for the ploughman.
 * @param {THREE.Material | null} [options.ploughmanMaterial=null] - Optional rigid material; when set, bakes the ploughman into a static mesh instead of a live `SkinnedMesh`.
 * @param {number} [options.seenDistance=PLOUGHMAN_SEEN_DISTANCE] - Camera distance in metres at which the ploughman is built (`0` builds immediately).
 * @param {object} [options.shapes] - Unit shapes passed to `ploughGear` (defaults to `createUnitShapes()`).
 * @param {number | null} [options.layer=1] - Render layer index for gear and oxen (`null` leaves default layer 0).
 * @returns {THREE.Group}
 */
export function createPloughTeam({
  oxen,
  random = Math.random,
  oxMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
  woodMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
  camera = null,
  buildFigure = null,
  oxCoats = DEFAULT_OX_COATS,
  ploughmanLook = DEFAULT_PLOUGHMAN_LOOK,
  ploughmanSeed = 3587,
  ploughmanStance = PLOUGHMAN_STANCE,
  ploughmanMaterial = null,
  seenDistance = PLOUGHMAN_SEEN_DISTANCE,
  shapes = createUnitShapes(),
  layer = 1,
}) {
  const team = new THREE.Group();
  const builder = new GB();
  const pair = new THREE.InstancedMesh(oxen, oxMaterial, 2);
  [-1, 1].forEach((side, i) => {
    pair.setMatrixAt(i, TRS(side * 0.62, 0, 3.3, 1.04, 1.04, 1.04, side * -0.03));
    wearStill(pair, i, _coat.setHex(oxCoats[i]));
  });
  pair.castShadow = pair.receiveShadow = true;
  ploughGear(builder, random, shapes);
  const gear = builder.mesh(woodMaterial, team);
  if (layer !== null) {
    gear.layers.set(layer);
    pair.layers.set(layer);
  }
  team.add(pair);
  if (buildFigure) {
    const mount = () =>
      team.add(
        buildPloughman({
          buildFigure,
          look: ploughmanLook,
          seed: ploughmanSeed,
          stance: ploughmanStance,
          material: ploughmanMaterial,
        }),
      );
    if (seenDistance <= 0 || !camera) {
      mount();
    } else {
      gear.onBeforeRender = () => {
        if (team.position.distanceTo(camera.position) > seenDistance) return;
        gear.onBeforeRender = () => {};
        mount();
      };
    }
  }
  return team;
}
