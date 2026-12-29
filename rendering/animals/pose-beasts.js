/**
 * Many beasts of a kind (a host's horses, its oxen, a brood) drawn from tables of poses, one draw a level of detail: the few nearest in the
 * finest skin, the rest in ever lighter ones, each beast going between its poses in every frame (motion/herds/pace-step.js).
 *
 * ```js
 * const level = { from: 0, material: () => material, cast: () => null }; // null while its body is being made
 * const horses = createPoseBeasts({
 *   ...{ group: worldGroup, room: 200, name: 'horses', levels: [level], camera, warmShaders: async () => {} },
 *   ...{ upTo: [2, 5, Infinity], still: 0.1, bound: [2, 2.5] }, // it walks to 2 m a second, trots to 5
 * });
 * ```
 *
 * @level place
 * @need hundreds of horses that walk and gallop, fine near by and plain far off
 * @module
 */

import { placeAt, placeBankedAt, placement } from '../../geometry/builder/placement.js';
import { layPace, paceStep, stepPace } from '../../motion/herds/pace-step.js';
import { PoseMix } from '../../motion/bodies/pose-mix.js';
import { flushMirrorBounds, growMirrorBounds, initMirrorBounds, resetMirrorBounds } from '../mirrors/mirror-bounds.js';
import { poseTableMaterials, PosedInstances } from '../bodies/pose-table.js';

const KEEP2 = 1.15 * 1.15, // squared, how much further a beast keeps a level it has
  STANDS = 0, // the pose a beast stands in,
  FALLEN = 0, // and the act of lying fallen
  _place = placement();

/**
 * @typedef {object} PoseLevel
 * @property {() => object | null} cast Its cast on the card, or null while that is being made: `stand` (its body standing), `table`
 *   (`bindPoseTable`; pose 0 stands), `paces` (rows of the table, each `{ first, count, stride }`), `fallen` (the pose lying dead, or -1),
 *   and where a rider sits on it `rises` and `pitches`, how high the back stands and how it leans in every pose. The materials made for it
 *   are kept in it as `materials`.
 * @property {number} from Metres beyond which it is drawn, 0 for the finest.
 * @property {number | (() => number)} [most] How many it draws at most, now; those beyond go on to the next level. Of the finest level the
 *   nearest have it. Without it, all.
 * @property {number} [room] How many it can ever draw; without it, all.
 * @property {() => import('three').Material} material
 */

/**
 * @param {object} config
 * @param {import('three').Object3D} config.group What the meshes are added to.
 * @param {number} config.room Beasts at most.
 * @param {string} config.name The meshes' name.
 * @param {PoseLevel[]} config.levels Finest first.
 * @param {number[]} config.upTo The metres a second up to which it goes in each of its paces, slowest first,
 * @param {number} config.still and those below which it stands.
 * @param {number[]} config.bound How far a beast reaches round and above its place, metres.
 * @param {{ position: { x: number, z: number } }} config.camera
 * @param {(mesh: import('three').Object3D) => Promise<void>} config.warmShaders
 * @returns {{ back: { rise: number, pitch: number, phase: number }, ready: () => boolean, begin: Function, place: Function, end: Function }}
 *   `back` is how the back of the beast placed last stands and where in its stride it is, for its rider.
 */
export function createPoseBeasts({ group, room, name, levels, upTo, still, bound, camera, warmShaders }) {
  const last = levels.length - 1,
    made = levels.map(() => undefined), // by level: undefined until it is asked for, null while it warms
    meshes = [],
    back = { rise: 0, pitch: 0, phase: 0 },
    mix = new PoseMix(),
    gait = { speed: 0, travel: 0, size: 1, act: -1, along: 0 },
    beasts = new Map(), // by the caller's number for it: its place this frame, its level and its step
    nearest = [];
  let clock = 0,
    inOrder = 0;

  const mostOf = level => (typeof level.most === 'function' ? Math.max(0, Math.floor(level.most())) : (level.most ?? Infinity));

  function levelAt(k) {
    if (made[k] !== undefined) return made[k];
    const level = levels[k],
      cast = level.cast();
    if (!cast) return null;
    const materials = (cast.materials ??= poseTableMaterials(level.material(), cast.table)),
      mesh = new PosedInstances(cast.stand, materials, Math.max(1, Math.min(room, level.room ?? room)));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.visible = false;
    mesh.name = name;
    initMirrorBounds(mesh);
    group.add(mesh);
    meshes.push(mesh);
    made[k] = null;
    const ready = {
      mesh,
      cast,
      kind: { paces: cast.paces, upTo, still, acts: [cast.fallen >= 0 ? { first: cast.fallen, count: 1 } : null] },
    };
    warmShaders(mesh).then(() => (made[k] = ready));
    return null;
  }

  // Lays the beast's poses in this level and reads how its back stands.
  function pose({ kind, cast }, beast, near) {
    gait.speed = beast.speed;
    gait.travel = beast.travel;
    gait.size = beast.size;
    gait.act = beast.down ? FALLEN : -1;
    stepPace(beast.step, clock, gait, kind);
    layPace(beast.step, kind, STANDS, mix, near);
    if (!cast.rises) return;
    back.rise = beast.down ? 0 : mix.blend(cast.rises);
    back.pitch = beast.down ? 0 : mix.blend(cast.pitches);
    back.phase = beast.down ? 0 : beast.step.phase - Math.floor(beast.step.phase);
  }

  function draw(k, beast) {
    const level = levelAt(k);
    if (!level) return false;
    const { mesh } = level,
      { x, z, size, down } = beast;
    if (mesh.count >= Math.min(mesh.instanceMatrix.count, mostOf(levels[k]))) return false;
    pose(level, beast, k === 0 || k < last);
    mesh.setMix(mesh.count, mix, beast.casts);
    if (beast.casts) mesh.castShadow = true;
    _place.x = x;
    _place.y = beast.y + 0.25 * Math.abs(down);
    _place.z = z;
    _place.s = size;
    _place.ry = beast.yaw;
    _place.rx = 0;
    _place.rz = 1.45 * down;
    (down ? placeBankedAt : placeAt)(mesh.instanceMatrix.array, mesh.count * 16, _place);
    mesh.setColorAt(mesh.count++, beast.tint);
    growMirrorBounds(mesh, x, beast.y, z, bound[0] * size, bound[1] * size);
    beast.level = k;
    return true;
  }

  // Whether a beast is near enough for the levels before this one: those that have one keep it a little further.
  const within = (beast, k) => {
    const from2 = levels[k].from * levels[k].from;
    return beast.seen < (beast.level >= 0 && beast.level < k ? from2 * KEEP2 : from2);
  };

  // The first level from `least` on that its distance gives it and that has room, and is there already.
  function drawFrom(least, beast) {
    let k = last;
    while (k > least && within(beast, k)) k--;
    for (; k <= last; k++) if (draw(k, beast)) return true;
    return false;
  }

  for (let k = last; k >= 0; k--) levelAt(k);

  return {
    back,
    ready: () => !!levelAt(last),
    /**
     * Begins a frame.
     * @param {number} now Seconds.
     */
    begin(now) {
      clock = now;
      inOrder = nearest.length = 0;
      for (const mesh of meshes) {
        mesh.count = 0;
        mesh.castShadow = false;
        resetMirrorBounds(mesh);
      }
    },
    /**
     * Places one beast.
     * @param {number} x Where it stands, metres,
     * @param {number} y
     * @param {number} z
     * @param {number} yaw and which way it faces, radians.
     * @param {number} speed Metres a second.
     * @param {number} travel Metres gone in all.
     * @param {import('three').Color} tint
     * @param {number} size
     * @param {number} down -1 to 1, how far it lies on either side: 0 on its feet.
     * @param {boolean} [casts=true] Whether it throws a shadow.
     * @param {number} [id=-1] The caller's number for it, the same from frame to frame; without one it goes by the order they come in.
     * @returns {boolean} Whether it is drawn.
     */
    place(x, y, z, yaw, speed, travel, tint, size, down, casts = true, id = -1) {
      const key = id >= 0 ? id : -1 - inOrder++,
        dx = x - camera.position.x,
        dz = z - camera.position.z;
      let beast = beasts.get(key);
      if (!beast) {
        beast = { x, y, z, yaw, speed, travel, tint, size, down: 0, casts, seen: 0, level: -1, step: paceStep() };
        beasts.set(key, beast);
      }
      beast.x = x;
      beast.y = y;
      beast.z = z;
      beast.yaw = yaw;
      beast.speed = speed;
      beast.travel = travel;
      beast.tint = tint;
      beast.size = size;
      beast.down = +down;
      beast.casts = casts;
      beast.seen = dx * dx + dz * dz;
      const most = last ? mostOf(levels[0]) : Infinity;
      if (most === Infinity) return drawFrom(0, beast);
      const finest = most > 0 && within(beast, 1) ? levelAt(0) : null;
      if (!finest) return drawFrom(1, beast);
      // which of those within reach are the nearest is known only at the frame's end: they wait for it
      pose(finest, beast, true);
      if (nearest.length < Math.min(most, finest.mesh.instanceMatrix.count)) {
        nearest.push(beast);
        return true;
      }
      let furthest = 0;
      for (let i = 1; i < nearest.length; i++) if (rank(nearest[i]) > rank(nearest[furthest])) furthest = i;
      if (rank(beast) >= rank(nearest[furthest])) return drawFrom(1, beast);
      const { rise, pitch, phase } = back,
        out = nearest[furthest];
      nearest[furthest] = beast;
      drawFrom(1, out);
      back.rise = rise;
      back.pitch = pitch;
      back.phase = phase;
      return true;
    },
    /** Draws the nearest and sends the card what was placed. */
    end() {
      for (const beast of nearest) draw(0, beast);
      for (const mesh of meshes) {
        mesh.sendMixes();
        flushMirrorBounds(mesh);
      }
    },
  };
}

// The nearer goes first; one that has the finest level keeps it until another is clearly nearer.
const rank = beast => (beast.level === 0 ? beast.seen / KEEP2 : beast.seen);
