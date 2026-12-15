import * as THREE from 'three';
import { twinMaterial, whiteInstanceColor } from './material-lod.js';
import {
  BROW_L,
  BROW_R,
  CHEST,
  HAND_L,
  HAND_R,
  HEAD,
  JAW,
  LIDS,
  MOUTH_L,
  MOUTH_R,
  OPEN_L,
  OPEN_R,
  PELVIS,
  ROOT,
} from '../motion/figure-bones.js';

// ════════════════════════════════════════════════════════════════════════
//  A figure fixed in one attitude, as plain geometry: oarsmen at their benches, the fallen of a battle, the people of a city
//  turned to stone. A figure is built as any other is, its bones are set once, and its skin is worked out where they leave it;
//  what comes back is drawn many times over as instances, with no bones to move.
// ════════════════════════════════════════════════════════════════════════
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
 * @property {number} [lean=0] - The body's pitch forward.
 * @property {number} [nod=0] - The head's pitch forward.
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
 * @param {boolean} [options.fine=false] - Bake the near mesh instead of the far one.
 * @returns {THREE.BufferGeometry}
 */
export function posedFigureGeometry(figure, attitude = {}, { headless = false, headOnly = false, tone = null, fine = false } = {}) {
  const mesh = fine ? figure.hi : figure.lo,
    { arms = [0, 0], spread = [0.05, -0.05], fore = [0, 0], legs = [0, 0], shins = [0, 0], lean = 0, nod = 0 } = attitude;
  figure.armL.rotation.set(arms[0], 0, spread[0]);
  figure.armR.rotation.set(arms[1], 0, spread[1]);
  figure.foreL.rotation.x = fore[0];
  figure.foreR.rotation.x = fore[1];
  figure.legL.rotation.x = legs[0];
  figure.legR.rotation.x = legs[1];
  figure.shinL.rotation.x = shins[0];
  figure.shinR.rotation.x = shins[1];
  figure.root.rotation.x = lean;
  figure.head.rotation.x = nod;
  figure.group.updateMatrixWorld(true);
  mesh.skeleton.update();
  const source = mesh.geometry,
    at = source.attributes.position,
    normal = source.attributes.normal,
    colour = source.attributes.color,
    bone = source.attributes.skinIndex,
    { x: wide, y: tall, z: deep } = figure.group.scale, // a slender people is narrower for its height
    headed = i => HEAD_BONES.includes(bone.getX(i)),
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
    const o = v * 9;
    posed[o] = _p.x * wide;
    posed[o + 1] = _p.y * tall;
    posed[o + 2] = _p.z * deep;
    posed[o + 3] = _q.x;
    posed[o + 4] = _q.y;
    posed[o + 5] = _q.z;
    if (tone) {
      const shade = 0.6 + 1.3 * (colour.getX(v) + colour.getY(v) + colour.getZ(v)); // darker cloth and hair stay a little darker
      posed[o + 6] = tone[0] * Math.min(1.25, shade);
      posed[o + 7] = tone[1] * Math.min(1.25, shade);
      posed[o + 8] = tone[2] * Math.min(1.25, shade);
    } else {
      posed[o + 6] = colour.getX(v);
      posed[o + 7] = colour.getY(v);
      posed[o + 8] = colour.getZ(v);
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
  const put = (x, y, z, nx, ny, nz, r, g, b) => {
    positions[n] = x;
    positions[n + 1] = y;
    positions[n + 2] = z;
    normals[n] = nx;
    normals[n + 1] = ny;
    normals[n + 2] = nz;
    colours[n] = r;
    colours[n + 1] = g;
    colours[n + 2] = b;
    n += 3;
  };
  for (let i = 0; i < corners; i += 3) {
    if (headless && (headed(vertex(i)) || headed(vertex(i + 1)) || headed(vertex(i + 2)))) continue;
    if (headOnly && !(headed(vertex(i)) && headed(vertex(i + 1)) && headed(vertex(i + 2)))) continue;
    for (let j = i; j < i + 3; j++) {
      const v = vertex(j),
        o = v * 9;
      pose(v);
      if (kind[v] === 1) hands.push([posed[o], posed[o + 1], posed[o + 2]]);
      else if (kind[v] === 2) hips.push([posed[o], posed[o + 1], posed[o + 2]]);
      put(posed[o], posed[o + 1], posed[o + 2], posed[o + 3], posed[o + 4], posed[o + 5], posed[o + 6], posed[o + 7], posed[o + 8]);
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
          .addScaledVector(side, Math.cos(k * 0.785) * 0.062 * wide)
          .addScaledVector(forward, Math.sin(k * 0.785) * 0.062 * wide);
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
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions.subarray(0, n), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals.subarray(0, n), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours.subarray(0, n), 3));
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  const sole = geometry.boundingBox.min.y,
    soles = [];
  for (let i = 1; i < n; i += 3) if (positions[i] < sole + SOLE) soles.push([positions[i - 1], positions[i], positions[i + 1]]);
  geometry.userData.grip = { hands: middle(hands), hips: middle(hips), feet: middle(soles) };
  if (fine) figure.hi.geometry.dispose(); // (without it, the near mesh holds the skeleton's shared empty skin)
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
