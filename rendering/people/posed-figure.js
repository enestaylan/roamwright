/**
 * A figure fixed in one attitude, as plain geometry: oarsmen at their benches, the fallen of a battle, the people of a city turned to
 * stone. A figure is built as any other is, its bones are set once, and its skin is worked out where they leave it; what comes back is
 * drawn many times over as instances, with no bones to move.
 *
 * ```js
 * const seated = posedFigureGeometry(actor, FIGURE_ATTITUDES.seated);
 * placePosedFigures(scene, seated, material, [[0, 0, 0, 0.4], [2, 0, 0, 1.8]]); // x, y, z and the way each faces
 * ```
 *
 * @level place
 * @need people who never move: oarsmen, the fallen on a battlefield, statues
 * @module
 */

import * as THREE from 'three';
import { whiteInstanceColor } from '../../geometry/builder/instance-color.js';
import { dropNearSkins } from './figure-near-skins.js';
import { twinMaterial } from '../materials/material-lod.js';
import {
  BROW_L,
  BROW_R,
  CHEST,
  CHEST_AT,
  HAND_L,
  HAND_R,
  HEAD,
  HIPS,
  JAW,
  LIDS,
  MOUTH_L,
  MOUTH_R,
  OPEN_L,
  OPEN_R,
  PELVIS,
  ROOT,
} from '../../geometry/bodies/figure-bones.js';
import { acrossOf } from '../../motion/bodies/body-side.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { standInGeometry } from '../loading/stand-ins.js';

const BRIGHTEST = 1.25, // how much brighter than the tone it is given pale cloth stays at most
  CORNERS_A_STEP = 1500, // corners set down in one step of the work
  EIGHTH = 0.785; // an eighth of the round, radians: the cut neck has eight sides

const _matrix = new THREE.Matrix4(),
  _turn = new THREE.Quaternion(),
  _euler = new THREE.Euler(),
  _one = new THREE.Vector3(1, 1, 1),
  _p = new THREE.Vector3(),
  _q = new THREE.Vector3(),
  _n = new THREE.Vector3(),
  HEAD_BONES = [HEAD, LIDS, JAW, BROW_L, BROW_R, MOUTH_L, MOUTH_R], // the head, its lids, jaw, brows and the corners of its mouth
  HAND_BONES = [HAND_L, HAND_R, OPEN_L, OPEN_R],
  TRUNK_BONES = [ROOT, PELVIS, CHEST],
  SOLE = 0.04, // metres over its lowest point that still count as a foot's sole
  LEAN = 0.6, // radians a rower leans toward the stern for every metre his grip goes that way from the middle of a stroke
  MOST_LEAN = 0.4; // radians he leans at most, either way

// The middle of the points pushed to a list of [x, y, z].
const middle = points => [0, 1, 2].map(k => points.reduce((sum, p) => sum + p[k], 0) / Math.max(1, points.length));

/**
 * Attitudes a figure can be fixed in (radians), for {@link posedFigureGeometry}: at an oar, slumped in a chair, thrown down,
 * curled on one side, one arm thrown up, hung by the arms, on one knee in prayer. A world adds its own as data of the same shape.
 * @type {Record<string, FigureAttitude>}
 */
export const FIGURE_ATTITUDES = {
  rowing: { arms: [-1.15, -1.15], fore: [-0.5, -0.5], legs: [-1.45, -1.45], shins: [1.35, 1.35], lean: 0.2 }, // seated at an oar, both hands on its loom
  seated: { arms: [-0.3, -0.45], fore: [-0.7, -0.6], legs: [-1.5, -1.5], shins: [1.5, 1.5], lean: -0.12, nod: 0.5 }, // slumped back in a chair
  sprawled: { arms: [-0.5, 2.6], spread: [0.9, -0.5], fore: [-0.4, -0.3], legs: [0.15, -0.35], shins: [0.2, 0.7] }, // thrown down, lying
  curled: { arms: [-1.3, -1.6], fore: [-1.6, -1.4], legs: [-1.2, -0.9], shins: [1.7, 1.5], lean: 0.5, nod: 0.5 }, // drawn up on one side
  reaching: { arms: [-2.4, -0.4], spread: [0.3, -0.2], fore: [-0.3, -0.5], legs: [0.1, -0.2], shins: [0.1, 0.3], nod: -0.3 }, // one arm thrown up
  nailed: { spread: [1.75, -1.75], legs: [0.06, -0.04], shins: [0.25, 0.3], nod: 0.7 }, // hung by the arms from a spar, the head fallen forward
  praying: { arms: [-1.1, -1.1], spread: [-0.25, 0.25], fore: [-1.5, -1.5], legs: [-1.5, 0.3], shins: [1.5, 1.7], lean: 0.25, nod: 0.3 }, // on one knee, hands together
};

/**
 * An attitude: each pair is [left, right], in radians.
 * @typedef {object} FigureAttitude
 * @property {number[]} [arms=[0, 0]] - The arms' turn about the shoulder (negative is forward).
 * @property {number[]} [spread=[0.05, -0.05]] - The arms' turn outward.
 * @property {number[]} [fore=[0, 0]] - The bend of the elbows.
 * @property {number[]} [legs=[0, 0]] - The legs' turn about the hip (negative is forward).
 * @property {number[]} [shins=[0, 0]] - The bend of the knees.
 * @property {number[]} [astride=[0, 0]] - The legs' turn outward, the left negative.
 * @property {number[]} [feet=[0, 0]] - The feet's turn at the ankles (positive points the toes down).
 * @property {number} [bow=0] - How far the trunk alone is bent forward over the hips.
 * @property {number} [lean=0] - The body's pitch forward.
 * @property {number} [nod=0] - The head's pitch forward.
 * @property {number} [aside=0] - The head's turn to its left.
 * @property {number} [gape=0] - How far the mouth hangs open (a moan is about 0.3).
 * @property {boolean} [shut=false] - The lids closed.
 */

/**
 * The geometry of an assembled figure (`createFigureAssembler`'s) fixed in an attitude: its skin worked out where the bones
 * leave it, scaled as its group is, in one non-indexed geometry of positions, normals and colours. The figure stands at the
 * origin, facing +z. The figure is used up: its bones are left turned and its own geometries are disposed.
 * `geometry.userData.grip` holds where its hands, hips and soles are (`{ hands, hips, feet }`, each [x, y, z] in metres), for a
 * set that puts them on something (an oar's loom, a bench, a stretcher).
 * @param {object} figure - The assembled figure: its `group`, far mesh `lo`, near mesh `hi` (when `fine`), and the bones
 *   `armL`, `armR`, `foreL`, `foreR`, `legL`, `legR`, `shinL`, `shinR`, `root` and `head`.
 * @param {FigureAttitude} [attitude={}] - How its bones are set.
 * @param {object} [options]
 * @param {boolean} [options.headless=false] - Leave the head out, with a dark stump where it was.
 * @param {boolean} [options.headOnly=false] - Keep only the head, cut where `headless` cuts and closed by the same dark stump,
 *   moved so the middle of its cut neck is at the origin (a severed head, to be piled or set down by that point).
 * @param {number[] | null} [options.tone=null] - Linear RGB to paint the whole figure in, keeping its shading (a statue).
 * @param {boolean} [options.fine=false] - Bake the near mesh instead of the far one; not of a known person, whose near head is no
 *   part of it (figure-near-skins.js).
 * @returns {THREE.BufferGeometry}
 */
export const posedFigureGeometry = (figure, attitude, options) => atOnce(posedFigureWork(figure, attitude, options));

/**
 * The same in steps (runtime/frames/in-steps.js), for a figure fixed while the world is being drawn: its skin is thousands of corners to work out.
 * @param {object} figure - As {@link posedFigureGeometry}'s, and so `attitude` and `options`.
 * @param {FigureAttitude} [attitude={}]
 * @param {object} [options]
 * @param {boolean} [options.headless=false] - Without its head.
 * @param {boolean} [options.headOnly=false] - Its head alone.
 * @param {number[] | null} [options.tone=null] - Linear RGB of all of it.
 * @param {boolean} [options.fine=false] - From the near mesh.
 * @yields {void} Every thousand corners or so.
 * @returns {Generator<void, THREE.BufferGeometry>}
 */
export function* posedFigureWork(figure, attitude = {}, { headless = false, headOnly = false, tone = null, fine = false } = {}) {
  const mesh = fine && !figure.hi.geometry.userData.head ? figure.hi : figure.lo,
    {
      arms = [0, 0],
      spread = [0.05, -0.05],
      fore = [0, 0],
      legs = [0, 0],
      shins = [0, 0],
      astride = [0, 0],
      feet = [0, 0],
      bow = 0,
      lean = 0,
      nod = 0,
      aside = 0,
      gape = 0,
      shut = false,
    } = attitude;
  figure.armL.rotation.set(arms[0], 0, spread[0]);
  figure.armR.rotation.set(arms[1], 0, spread[1]);
  figure.foreL.rotation.x = fore[0];
  figure.foreR.rotation.x = fore[1];
  figure.legL.rotation.set(legs[0], 0, astride[0]);
  figure.legR.rotation.set(legs[1], 0, astride[1]);
  figure.shinL.rotation.x = shins[0];
  figure.shinR.rotation.x = shins[1];
  figure.footL.rotation.x = feet[0];
  figure.footR.rotation.x = feet[1];
  if (bow) {
    // half of it at the hips, half at the small of the back, which the hips carry with them
    const waist = CHEST_AT - HIPS;
    figure.pelvis.rotation.x = bow / 2;
    figure.chest.rotation.x = bow;
    figure.chest.position.set(0, HIPS + waist * Math.cos(bow / 2), waist * Math.sin(bow / 2));
  }
  figure.root.rotation.x = lean;
  figure.head.rotation.set(nod, aside, 0);
  figure.jaw.rotation.x = gape;
  if (shut && figure.lid) figure.lid.rotation.x = 0;
  figure.group.updateMatrixWorld(true);
  mesh.skeleton.update();
  const source = mesh.geometry,
    at = source.attributes.position,
    normal = source.attributes.normal,
    colour = source.attributes.color,
    bone = source.attributes.skinIndex,
    { x: wide, y: tall, z: deep } = figure.group.scale, // a slender people is narrower for its height
    headed = i => HEAD_BONES.includes(bone.getX(i)),
    mirror = acrossOf(figure), // a right-handed figure's mesh is drawn mirrored: its points go across, and its triangles turn round
    hands = [],
    hips = [];
  const index = source.index?.array,
    corners = index?.length ?? at.count;
  const vertex = i => (index ? index[i] : i);
  // each vertex is posed once, however many corners share it (about six in an indexed mesh): its skinned position, the
  // direction its normal takes, its colour and whether it is a hand's or the trunk's: the same numbers as at every corner
  const posed = new Float64Array(at.count * 9),
    kind = new Uint8Array(at.count); // 0 not yet posed, 1 a hand, 2 the trunk, 3 the rest
  const pose = v => {
    if (kind[v]) return;
    mesh.getVertexPosition(v, _p);
    _q.fromBufferAttribute(at, v).addScaledVector(_n.fromBufferAttribute(normal, v), 0.01);
    mesh.applyBoneTransform(v, _q);
    _q.sub(_p).normalize();
    const offset = v * 9;
    posed[offset] = _p.x * wide * mirror;
    posed[offset + 1] = _p.y * tall;
    posed[offset + 2] = _p.z * deep;
    posed[offset + 3] = _q.x * mirror;
    posed[offset + 4] = _q.y;
    posed[offset + 5] = _q.z;
    if (tone) {
      const shade = 0.6 + 1.3 * (colour.getX(v) + colour.getY(v) + colour.getZ(v)); // darker cloth and hair stay a little darker
      posed[offset + 6] = tone[0] * Math.min(BRIGHTEST, shade);
      posed[offset + 7] = tone[1] * Math.min(BRIGHTEST, shade);
      posed[offset + 8] = tone[2] * Math.min(BRIGHTEST, shade);
    } else {
      posed[offset + 6] = colour.getX(v);
      posed[offset + 7] = colour.getY(v);
      posed[offset + 8] = colour.getZ(v);
    }
    kind[v] = HAND_BONES.includes(bone.getX(v)) ? 1 : TRUNK_BONES.includes(bone.getX(v)) ? 2 : 3;
  };
  // written in place: every corner, and the neck's stump of 48 corners when the head is cut from the body
  const cut = headless || headOnly,
    room = (corners + (cut ? 48 : 0)) * 3,
    positions = new Float64Array(room),
    normals = new Float64Array(room),
    colours = new Float64Array(room);
  let n = 0;
  const put = (x, y, z, nx, ny, nz, red, green, blue) => {
    positions[n] = x;
    positions[n + 1] = y;
    positions[n + 2] = z;
    normals[n] = nx;
    normals[n + 1] = ny;
    normals[n + 2] = nz;
    colours[n] = red;
    colours[n + 1] = green;
    colours[n + 2] = blue;
    n += 3;
  };
  for (let i = 0; i < corners; i += 3) {
    if (i % CORNERS_A_STEP === 0) yield;
    if (headless && (headed(vertex(i)) || headed(vertex(i + 1)) || headed(vertex(i + 2)))) continue;
    if (headOnly && !(headed(vertex(i)) && headed(vertex(i + 1)) && headed(vertex(i + 2)))) continue;
    for (let j = i; j < i + 3; j++) {
      const v = vertex(mirror < 0 && j > i ? 2 * i + 3 - j : j),
        offset = v * 9;
      pose(v);
      if (kind[v] === 1) hands.push([posed[offset], posed[offset + 1], posed[offset + 2]]);
      else if (kind[v] === 2) hips.push([posed[offset], posed[offset + 1], posed[offset + 2]]);
      put(
        posed[offset],
        posed[offset + 1],
        posed[offset + 2],
        posed[offset + 3],
        posed[offset + 4],
        posed[offset + 5],
        posed[offset + 6],
        posed[offset + 7],
        posed[offset + 8],
      );
    }
  }
  if (cut) {
    // the stump of the neck: a dark disc where the head was, or under the head that was cut away, facing out of the cut
    const neck = figure.head.getWorldPosition(_p).clone(),
      up = _q.set(0, 1, 0).transformDirection(figure.head.matrixWorld).clone(),
      side = new THREE.Vector3(1, 0, 0).transformDirection(figure.head.matrixWorld),
      forward = new THREE.Vector3().crossVectors(side, up),
      rim = k =>
        neck
          .clone()
          .addScaledVector(side, Math.cos(k * EIGHTH) * 0.062 * wide)
          .addScaledVector(forward, Math.sin(k * EIGHTH) * 0.062 * wide);
    if (headOnly) up.negate(); // the cut faces down, out of the head
    for (let k = 0; k < 8; k++)
      for (const point of [neck, rim(k + 1), rim(k), neck, rim(k), rim(k + 1)])
        put(point.x, point.y, point.z, up.x, up.y, up.z, 0.07, 0.008, 0.008);
    if (headOnly)
      for (let i = 0; i < n; i += 3) {
        positions[i] -= neck.x;
        positions[i + 1] -= neck.y;
        positions[i + 2] -= neck.z;
      }
  }
  yield;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions.subarray(0, n), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals.subarray(0, n), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours.subarray(0, n), 3));
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  yield;
  const sole = geometry.boundingBox.min.y,
    soles = [];
  for (let i = 1; i < n; i += 3) if (positions[i] < sole + SOLE) soles.push([positions[i - 1], positions[i], positions[i + 1]]);
  geometry.userData.grip = { hands: middle(hands), hips: middle(hips), feet: middle(soles) };
  if (fine) dropNearSkins(figure.hi); // (without it, the near mesh holds the skeleton's shared empty skin)
  figure.lo.geometry.dispose();
  return geometry;
}

/**
 * Draws one posed figure at each of `places` as one instanced mesh, added to `group` and returned (a caller may move its
 * instances after). It is drawn in the tinted twin of `material`, with white instance colours, casting and taking shadows.
 * @param {THREE.Object3D} group - What the mesh is added to.
 * @param {THREE.BufferGeometry} geometry - A posed figure's geometry ({@link posedFigureGeometry}).
 * @param {THREE.Material} material - A vertex-coloured material.
 * @param {number[][]} places - `[x, y, z, yaw, pitch]` in `group`'s space (metres, radians; yaw and pitch default to 0). A
 *   pitch of a quarter turn back lays the figure down.
 * @returns {THREE.InstancedMesh}
 */
export function placePosedFigures(group, geometry, material, places) {
  const mesh = whiteInstanceColor(new THREE.InstancedMesh(geometry, twinMaterial(material, 'tinted'), places.length));
  places.forEach(([x, y, z, yaw = 0, pitch = 0], i) => {
    _euler.set(pitch, yaw, 0, 'YXZ');
    mesh.setMatrixAt(i, _matrix.compose(_p.set(x, y, z), _turn.setFromEuler(_euler), _one));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  group.add(mesh);
  return mesh;
}

/**
 * One posed figure shown close: a fine geometry near and plainer ones from farther off, drawn as {@link placePosedFigures} draws its many, so
 * that both are one program on the graphics card.
 * @param {[THREE.BufferGeometry, number][]} levels - Each geometry with the distance it is drawn from, metres; the finest first, from 0.
 * @param {THREE.Material} material - A vertex-coloured material.
 * @param {number[]} place - `[x, y, z, yaw, pitch]` in its parent's space, as `places` has it.
 * @returns {THREE.LOD}
 */
export function posedFigureLevels(levels, material, place) {
  const figure = new THREE.LOD();
  for (const [geometry, from] of levels) figure.addLevel(placePosedFigures(new THREE.Group(), geometry, material, [[0, 0, 0]]), from);
  const [x, y, z, yaw = 0, pitch = 0] = place;
  figure.position.set(x, y, z);
  figure.rotation.set(pitch, yaw, 0, 'YXZ');
  return figure;
}

/**
 * Where a posed figure's hands are once it stands somewhere, for what it holds: a spear, a rail, a rope's end.
 * @param {THREE.BufferGeometry} geometry - A posed figure's geometry, with its `userData.grip`.
 * @param {number[]} place - `[x, y, z, yaw]`, as {@link placePosedFigures} takes it.
 * @returns {number[]} The middle of its two hands, `[x, y, z]`, in the same space.
 */
export function handsAt(geometry, [x, y, z, yaw = 0]) {
  const [hx, hy, hz] = geometry.userData.grip.hands,
    sin = Math.sin(yaw),
    cos = Math.cos(yaw);
  return [x + hx * cos + hz * sin, y + hy, z - hx * sin + hz * cos];
}

/**
 * The row of a table of stand-ins (`stand-ins.js`) that builds beforehand what {@link placePosedFigures} draws with: its copies are
 * instances with a colour each, and a land that draws its people otherwise has no program for that until the first set of its dead or
 * its seated is raised.
 * @param {() => THREE.Material} material - Gives the material the figures will be placed in, once it exists.
 * @returns {[() => THREE.Material, () => THREE.BufferGeometry, { instanced: boolean, instanceColor: boolean }]}
 */
export const posedFigureStandIn = material => [
  () => twinMaterial(material(), 'tinted'),
  () => standInGeometry('floats'),
  { instanced: true, instanceColor: true },
];

/**
 * The matrix that sets a rower's posed figure (one facing +z, as the stern of the boat he rows) with its hands at `grip`, the
 * grip of his oar's loom: he leans toward the stern as the grip goes that way from `middle` (0.6 radians a metre, 0.4 at most),
 * and what leaning cannot reach he follows by rising off his bench or sitting back.
 * @param {THREE.BufferGeometry} geometry - A posed figure's geometry, with its `userData.grip`.
 * @param {number[]} grip - [x, y, z] of the oar's grip in the rower's parent, metres.
 * @param {number} middle - The grip's z at the middle of a stroke.
 * @param {THREE.Matrix4} [out] - Written and returned; a shared scratch matrix when not given (copy it before the next call).
 * @returns {THREE.Matrix4}
 */
export function gripHoldingMatrix(geometry, grip, middle, out = _matrix) {
  const lean = Math.max(-MOST_LEAN, Math.min(MOST_LEAN, (grip[2] - middle) * LEAN));
  _turn.setFromEuler(_euler.set(lean, 0, 0, 'YXZ'));
  _p.fromArray(geometry.userData.grip.hands).applyQuaternion(_turn); // where his hands are from his feet, leaning so
  return out.compose(_q.set(grip[0] - _p.x, grip[1] - _p.y, grip[2] - _p.z), _turn, _one);
}
