import * as THREE from 'three';
import { geometryOf } from '../geometry/builder.js';
import { dragonParts } from '../geometry/dragon-body.js';
import { DRAGON, dragonMeasures } from '../geometry/dragon-form.js';
import { skinAboutMesh } from './skin-about-mesh.js';

// ════════════════════════════════════════════════════════════════════════
//  A dragon as one skinned body: a chain of bones runs out along the neck to the head and back along the tail, so both can sway
//  and coil; each wing is its own skinned sheet on a shoulder and an elbow, and the hand (the long fingers and the membrane
//  between them) folds back at the elbow on the upstroke. `createDragonPose` moves it.
// ════════════════════════════════════════════════════════════════════════

/**
 * A dragon figure, its tail towards -z and its head towards +z, the middle of its body at the origin.
 * @param {object} options
 * @param {{ c1?: number, c2?: number, h?: number }} options.look - Its colours, sRGB hex (`c1` its hide, `c2` its horns, claws
 *   and back plates), and `h` its size beside the form's (its group is scaled by it).
 * @param {typeof DRAGON} [options.form=DRAGON] - Its proportions.
 * @param {THREE.Material} options.material - What its three skinned meshes are drawn with.
 * @param {ReturnType<typeof dragonParts>} [options.parts] - Its arrays, built already by a worker; built here when not given.
 * @param {string} [options.kind='dragon'] - The kind its figure reports to whoever places it.
 * @returns {{ group: THREE.Group, armL: THREE.Bone, armR: THREE.Bone, elbowL: THREE.Bone, elbowR: THREE.Bone,
 *   wristL: THREE.Bone, wristR: THREE.Bone, fingersL: THREE.Bone[], fingersR: THREE.Bone[], neck: THREE.Bone[],
 *   tail: THREE.Bone[], limbs: object[], carrySocket: THREE.Object3D, height: number, kind: string }} Its group, the bones a pose
 *   turns (each wing's shoulder,
 *   elbow, wrist and fingers; the three of the neck from its root outwards, the four of the tail from its root back; each leg's
 *   `{ joints, hind, side }`), the socket its fore claws carry a body in, its standing height in metres, and its kind.
 */
export function createDragonFigure({ look, form = DRAGON, material, parts, kind = 'dragon' }) {
  const m = dragonMeasures(form),
    arrays = parts ?? dragonParts(look, form),
    size = look.h || 1;
  const wing = (side, wingParts) => {
    const skin = new THREE.SkinnedMesh(geometryOf(wingParts), material),
      shoulder = new THREE.Bone(),
      elbow = new THREE.Bone(),
      wrist = new THREE.Bone(),
      fingers = m.fingerFan.map(() => new THREE.Bone());
    skin.position.set(side * form.wings.root[0], form.wings.root[1], form.wings.root[2]);
    elbow.position.set(side * form.wings.elbow[0], form.wings.elbow[1], form.wings.elbow[2]);
    wrist.position.set(
      side * (form.wings.wrist[0] - form.wings.elbow[0]),
      form.wings.wrist[1] - form.wings.elbow[1],
      form.wings.wrist[2] - form.wings.elbow[2],
    );
    shoulder.add(elbow);
    elbow.add(wrist);
    wrist.add(...fingers);
    skin.add(shoulder);
    skin.updateMatrixWorld(true);
    skin.bind(new THREE.Skeleton([shoulder, elbow, wrist, ...fingers]));
    skinAboutMesh(skin.skeleton, skin);
    skin.castShadow = true;
    skin.frustumCulled = false;
    return { skin, shoulder, elbow, wrist, fingers };
  };
  const group = new THREE.Group(),
    body = new THREE.SkinnedMesh(geometryOf(arrays[0]), material),
    // the body's bones: the root at its middle, the neck's out from it one to the next, and the tail's back the same way
    table = [[0, null, 0]];
  m.neck.forEach((z, i) => table.push([1 + i, i, z]));
  m.tail.forEach((z, j) => table.push([m.tailBone + j, j ? m.tailBone + j - 1 : 0, z]));
  const B = table.map(() => new THREE.Bone());
  for (const [k, parent, z] of table) {
    const pz = parent === null ? 0 : table[parent][2];
    B[k].position.set(0, 0, z - pz);
    if (parent !== null) B[parent].add(B[k]);
  }
  const limbs = m.hips.map(([x, y, z, hind]) => {
    // hip, knee, ankle and toes, each bone at its joint
    const k = hind ? m.hindSize : 1,
      joints = [0, ...m.legLengths].map(above => {
        const joint = new THREE.Bone();
        joint.position.y = -above * k;
        return joint;
      });
    joints[0].position.set(x, y, z);
    B[0].add(joints[0]);
    for (let j = 1; j < 4; j++) joints[j - 1].add(joints[j]);
    B.push(...joints);
    return { joints, hind, side: Math.sign(x) };
  });
  let jaw;
  if (m.head.fangedJaw) {
    jaw = new THREE.Bone();
    jaw.position.set(0, m.head.at[1] - m.head.snout[1] * 0.6, m.head.at[2] - m.neck.at(-1));
    B[m.headBone].add(jaw);
    B.push(jaw);
  }
  // what its fore claws close on (a two-legged form's, its only feet): a socket under the body between those feet, its +y along
  // the body towards the head and its +z down, so a body carried there (figure-links.js 'carry') lies along its belly, face down
  const fore = m.hips.some(hip => !hip[3]) ? m.hips.filter(hip => !hip[3]) : m.hips,
    carrySocket = new THREE.Object3D();
  carrySocket.position.set(
    0,
    fore[0][1] - (m.legLengths[0] + m.legLengths[1]) * 0.9,
    fore.reduce((sum, hip) => sum + hip[2], 0) / fore.length,
  );
  carrySocket.rotation.x = Math.PI / 2;
  B[0].add(carrySocket);
  body.add(B[0]);
  body.updateMatrixWorld(true);
  body.bind(new THREE.Skeleton(B));
  skinAboutMesh(body.skeleton, body);
  body.castShadow = body.receiveShadow = true;
  body.frustumCulled = false;
  group.add(body);
  const left = wing(-1, arrays[1]),
    right = wing(1, arrays[2]);
  group.add(left.skin, right.skin);
  group.scale.setScalar(size);
  return {
    group,
    jaw,
    armL: left.shoulder,
    armR: right.shoulder,
    elbowL: left.elbow,
    elbowR: right.elbow,
    wristL: left.wrist,
    wristR: right.wrist,
    fingersL: left.fingers,
    fingersR: right.fingers,
    neck: m.neck.map((z, i) => B[1 + i]),
    tail: m.tail.map((z, j) => B[m.tailBone + j]),
    limbs,
    carrySocket,
    height: m.height * size,
    kind,
  };
}
