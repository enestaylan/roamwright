/**
 * The feet of a beast of any number of limbs. A foot that is down stays at its own place in the world until its turn comes; then it swings to where the body
 * will want it. How long a stride is and how much of it a foot is down follow the pace by the size of the animal, as they do in every beast that runs
 * (Alexander's rule of the Froude number), so that a heavy one steps slowly and a fast one is off the ground between bounds.
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { GRAVITY } from '../physics/free-fall.js';

const SETTLE = 0.42, // seconds an unhurried step takes when the body stands
  ASTRAY = 0.13, // hip heights a standing beast lets a foot be from its place before it steps
  JUMP = 6, // hip heights between two frames that are a cut and no step
  STOOD = 0.05, // the share of a walk left in it at which it stands
  GROUNDED = 1.35; // hip heights a body may pass over a foot that is down

/**
 * @typedef {object} LimbedFoot
 * @property {number[]} rest Where it stands under the body, [x, y, z] in hip heights in the body's frame.
 * @property {number} walk When in a walk it is lifted, 0 to 1. @property {number} run The same in a gallop.
 * @property {number[]} at Where it is now, in hip heights in the body's frame.
 * @property {number} swing 0 to 1 through its step, or -1 while it is down.
 */

/**
 * The gait of a beast's feet.
 *
 * @param {{ rest: number[], walk: number, run: number }[]} feet Where each stands and when it is lifted.
 * @param {object} options
 * @param {number} options.hip Metres to the hip at size 1.
 * @param {number} [options.stride=1] Its stride as a share of what its size and pace give: under 1 for short steps.
 * @param {number} [options.first=1] Its first stride out of standing, as a share of those after it. All feet stand level then, so in a beast of many legs, which
 *   steps in the room between them, one that waits its turn is still where the next is set down unless it begins with a short one.
 * @param {number} [options.lift=0.12] How high a foot swings, hip heights.
 * @param {number} [options.trot=2.2] The Froude number about which it goes over from its walk to its gallop.
 * @returns {object} `feet` (`LimbedFoot`), and as shares and hip heights for the body above them: `walk` (0 standing, 1 going), `gallop` (0 to 1), `phase`
 *   (in strides), `stride`, `turn` (how it turns, radians a second), `pace` (metres a second). `advance` moves it on, `settle` puts every foot in its place at once.
 */
function createLimbedGait(feet, { hip, stride = 1, first = 1, lift = 0.12, trot = 2.2 }) {
  const gait = {
    feet: feet.map(foot => ({ ...foot, at: [...foot.rest], world: null, from: null, swing: -1, cycle: 0 })),
    phase: 0,
    gone: 0, // strides since it stood
    duty: 1, // the share of its stride a foot is down
    walk: 0,
    gallop: 0,
    stride: 1,
    turn: 0,
    pace: 0,
    x: null,
    y: 0,
    z: 0,
    yaw: 0,
    size: hip,
    settle() {
      gait.x = null;
    },
    advance,
  };

  /**
   * One frame of it.
   *
   * @param {{ x: number, y?: number, z: number, yaw?: number }} at Where the body is in the world.
   * @param {number} dt Seconds. @param {number} scale The figure's scale.
   * @param {((x: number, z: number) => number) | null} ground The ground's height; level with the figure if not given.
   */
  function advance(at, dt, scale, ground) {
    const size = hip * scale,
      yaw = at.yaw ?? 0,
      sin = Math.sin(yaw),
      cos = Math.cos(yaw),
      y = at.y ?? 0,
      fresh = gait.x === null,
      dx = fresh ? 0 : (at.x - gait.x) / size,
      dz = fresh ? 0 : (at.z - gait.z) / size;
    let turn = fresh ? 0 : yaw - gait.yaw;
    turn -= Math.round(turn / TAU) * TAU;
    // a place of the body's frame in the world, and the other way round
    const toWorld = (px, pz) => [at.x + (px * cos + pz * sin) * size, at.z + (pz * cos - px * sin) * size],
      floorAt = (wx, wz) => (ground ? (ground(wx, wz) - y) / size : 0),
      jumped = fresh || Math.hypot(dx, dz) > JUMP || dt < 0;
    Object.assign(gait, { x: at.x, y, z: at.z, yaw, size });
    if (jumped) {
      gait.phase = gait.gone = gait.walk = gait.gallop = gait.turn = gait.pace = 0;
      for (const foot of gait.feet) {
        foot.world = toWorld(foot.rest[0], foot.rest[2]);
        foot.swing = -1;
        foot.cycle = 0;
        put(foot, floorAt);
      }
      return;
    }
    const ahead = dx * sin + dz * cos,
      aside = dx * cos - dz * sin,
      moved = Math.hypot(ahead, aside),
      travel = moved + 0.6 * Math.abs(turn),
      pace = dt > 0 ? (moved * size) / dt : 0,
      ease = Math.min(1, dt * 7);
    gait.pace = lerp(gait.pace, pace, ease);
    gait.turn = lerp(gait.turn, dt > 0 ? turn / dt : 0, ease);
    const froude = gait.pace ** 2 / (GRAVITY * size),
      going = travel > 1e-5 && dt > 0;
    gait.walk = lerp(gait.walk, going ? clamp(travel / dt / 0.35, 0.25, 1) : 0, Math.min(1, dt * 6));
    gait.gallop = lerp(gait.gallop, sstep(0.6 * trot, 1.6 * trot, froude), Math.min(1, dt * 4));
    if (!going && gait.walk < STOOD) gait.gone = 0;
    const long = clamp(2.3 * Math.max(froude, 0.02) ** 0.3, 0.95, 5.5) * stride * lerp(first, 1, sstep(0, 1, gait.gone)),
      duty = Math.min(clamp(0.52 * Math.max(froude, 0.02) ** -0.14, 0.24, 0.74), GROUNDED / long),
      cycles = travel / long;
    gait.stride = long;
    gait.phase = (gait.phase + cycles) % 1;
    gait.gone += cycles;
    const way = moved > 1e-6 ? [aside / travel, ahead / travel] : [0, 0],
      spin = travel > 1e-6 ? turn / travel : 0;
    const setsOut = gait.gone === cycles,
      bore = gait.duty; // as it gathers pace a foot is down for less of its stride: one that was, a frame ago, may be past its time now
    gait.duty = duty;
    let airborne = 0;
    for (const foot of gait.feet) if (foot.swing >= 0) airborne++;
    for (const foot of gait.feet) {
      // the two gaits lift each foot at their own time; between them it goes over by the shorter way
      const shift = foot.run - foot.walk,
        begins = foot.walk + (shift - Math.round(shift)) * gait.gallop,
        before = foot.cycle,
        now = gait.phase - begins - Math.floor(gait.phase - begins),
        [rx, , rz] = foot.rest,
        // one whose turn was to be over by now has it at once: it would else be left a whole stride behind
        due = going && now >= duty && ((before < bore && now - before < 0.5) || setsOut);
      foot.cycle = now;
      const [hx, hz] = toWorld(rx, rz),
        astray = Math.hypot(foot.world[0] - hx, foot.world[1] - hz) / size;
      if (
        foot.swing < 0 &&
        (due || (!going && airborne < Math.max(1, gait.feet.length >> 1) && astray > ASTRAY) || astray > 0.62 * long + 0.3)
      ) {
        foot.swing = 0;
        foot.from = [...foot.world];
        airborne++;
      }
      if (foot.swing >= 0) {
        foot.swing = Math.min(1, foot.swing + cycles / (1 - duty) + (dt / SETTLE) * (1 - Math.min(1, gait.walk * 1.4)));
        // where the body will want it: ahead of its own place by half of what it is down for
        const left = (1 - foot.swing) * (1 - duty) + 0.5 * duty,
          going_ = going ? long * left : 0,
          [tx, tz] = toWorld(rx + (way[0] + spin * rz) * going_, rz + (way[1] - spin * rx) * going_),
          u = foot.swing * foot.swing * (3 - 2 * foot.swing);
        foot.world[0] = lerp(foot.from[0], tx, u);
        foot.world[1] = lerp(foot.from[1], tz, u);
        if (foot.swing >= 1) foot.swing = -1;
      }
      put(foot, floorAt);
    }
  }

  // Its place in the body's frame, on the ground or above it.
  function put(foot, floorAt) {
    const { size } = gait,
      wx = foot.world[0] - gait.x,
      wz = foot.world[1] - gait.z,
      sin = Math.sin(gait.yaw),
      cos = Math.cos(gait.yaw),
      raised = foot.swing >= 0 ? Math.sin(Math.PI * foot.swing) ** 1.4 * lift * (1 + 0.8 * gait.gallop) : 0;
    foot.at[0] = (wx * cos - wz * sin) / size;
    foot.at[1] = foot.rest[1] + clamp(floorAt(foot.world[0], foot.world[1]), -0.3, 0.4) + raised;
    foot.at[2] = (wx * sin + wz * cos) / size;
  }
  return gait;
}

export { createLimbedGait };
