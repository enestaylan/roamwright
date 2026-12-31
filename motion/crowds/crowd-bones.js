/**
 * The bones of a crowd's rig in the world, from the turns a pose gave them: worked out by plain numbers, without a scene, for the rows of the
 * pose texture (crowd-pose.js).
 *
 * @level part
 * @module
 */
import { CROWD_BONES } from '../../geometry/people/crowd-weld.js';

const TURN_SHARED = 0.7; // of the sine of a hand's turn, given to the skin of its forearm (rendering/people/forearm-turn.js, a known person's)
const _local = new Float64Array(9);

/**
 * Evaluates world-space transforms (three basis columns + translation, 12 numbers per bone)
 * for all the bones of a crowd rig using plain XYZ Euler angles, writing into `out`.
 *
 * @param {{ bones: object[], parentOf: number[], order: number[], base: { elements: ArrayLike<number> } }} rig Crowd rig (`crowdRig`).
 * @param {Float64Array} out Output buffer of length at least `CROWD_BONES * 12`.
 */
export function walkBones(rig, out) {
  const { bones, parentOf, order, base } = rig,
    world = out,
    local = _local,
    frame = base.elements;
  for (let n = 0; n < CROWD_BONES; n++) {
    const i = order[n],
      bone = bones[i],
      rotation = bone.rotation,
      position = bone.position,
      scale = bone.scale,
      cosX = rotation.x ? Math.cos(rotation.x) : 1,
      sinX = rotation.x ? Math.sin(rotation.x) : 0,
      cosY = rotation.y ? Math.cos(rotation.y) : 1,
      sinY = rotation.y ? Math.sin(rotation.y) : 0,
      cosZ = rotation.z ? Math.cos(rotation.z) : 1,
      sinZ = rotation.z ? Math.sin(rotation.z) : 0,
      ae = cosX * cosZ,
      af = cosX * sinZ,
      be = sinX * cosZ,
      bf = sinX * sinZ;
    local[0] = cosY * cosZ * scale.x;
    local[1] = (af + be * sinY) * scale.x;
    local[2] = (bf - ae * sinY) * scale.x;
    local[3] = -cosY * sinZ * scale.y;
    local[4] = (ae - bf * sinY) * scale.y;
    local[5] = (be + af * sinY) * scale.y;
    local[6] = sinY * scale.z;
    local[7] = -sinX * cosY * scale.z;
    local[8] = cosX * cosY * scale.z;
    const up = parentOf[i],
      offset = i * 12;
    let x0, x1, x2, y0, y1, y2, z0, z1, z2, t0, t1, t2;
    if (up < 0) {
      x0 = frame[0];
      x1 = frame[1];
      x2 = frame[2];
      y0 = frame[4];
      y1 = frame[5];
      y2 = frame[6];
      z0 = frame[8];
      z1 = frame[9];
      z2 = frame[10];
      t0 = frame[12];
      t1 = frame[13];
      t2 = frame[14];
    } else {
      const parentAt = up * 12;
      x0 = world[parentAt];
      x1 = world[parentAt + 1];
      x2 = world[parentAt + 2];
      y0 = world[parentAt + 3];
      y1 = world[parentAt + 4];
      y2 = world[parentAt + 5];
      z0 = world[parentAt + 6];
      z1 = world[parentAt + 7];
      z2 = world[parentAt + 8];
      t0 = world[parentAt + 9];
      t1 = world[parentAt + 10];
      t2 = world[parentAt + 11];
    }
    for (let col = 0; col < 3; col++) {
      const lx = local[col * 3],
        ly = local[col * 3 + 1],
        lz = local[col * 3 + 2],
        k = offset + col * 3;
      world[k] = x0 * lx + y0 * ly + z0 * lz;
      world[k + 1] = x1 * lx + y1 * ly + z1 * lz;
      world[k + 2] = x2 * lx + y2 * ly + z2 * lz;
    }
    world[offset + 9] = x0 * position.x + y0 * position.y + z0 * position.z + t0;
    world[offset + 10] = x1 * position.x + y1 * position.y + z1 * position.z + t1;
    world[offset + 11] = x2 * position.x + y2 * position.y + z2 * position.z + t2;
  }
}

/**
 * Turns the skin of a forearm about its own length some of the way its hand is turned, once the bone's own work is done.
 * @param {ArrayLike<number>} world - The bones in the world, twelve numbers each: three axes and a place.
 * @param {number} m - Where the forearm's begin.
 * @param {number} handTurn - The turn of its hand about it, radians.
 * @returns {void}
 */
export function turnForearm(world, m, handTurn) {
  if (!handTurn) return;
  const angle = TURN_SHARED * Math.sin(handTurn),
    [cosine, sine] = [Math.cos(angle), Math.sin(angle)];
  for (let axis = 0; axis < 3; axis++) {
    const [x, z] = [world[m + axis], world[m + 6 + axis]];
    world[m + axis] = cosine * x - sine * z;
    world[m + 6 + axis] = sine * x + cosine * z;
  }
}
