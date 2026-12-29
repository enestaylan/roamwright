/**
 * What the crowd updater keeps for people who mind one another: the record of the member at hand, with where they look, and the
 * step that lays their sidestep and glance over their routine (motion/crowds/crowd-company.js); how they turn, and the ground they stand on.
 *
 * ```js
 * const near = peopleNear({
 *   eye: { x: 0, z: 0 },
 *   space: { id: 'world', ground: () => 0 },
 *   crowds: [{ list: [{ x: 3, z: 4, height: 1.7 }] }],
 * });
 * console.log(near.length); // who stands within 40 metres of a point
 * ```
 *
 * @level place
 * @need people of a crowd who make way for one another and look up as one passes
 * @module
 */
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { createCrowdCompany } from '../../motion/crowds/crowd-company.js';
import { easeHeading } from '../../motion/crowds/crowd-routine.js';

const TURN = 11, // heading ease rate for people (1/s)
  SPIN = [4.6, 9], // the fastest a person turns, walking and running (radians a second)
  RUNNING = 1.9, // metres a second from which someone runs
  STEP_TURN = 1.7, // radians one turns on the spot in a stride of two steps
  UNSEEN = 0.2, // seconds undrawn after which they simply face where they should
  TALL = 1.7; // metres, whoever does not say how tall they are

/**
 * Whoever stands near a point in one space, of the actors and of the crowds: what a tool asks to weigh the faces in a picture.
 * @param {object} options
 * @param {{ x: number, z: number }} options.eye The point, as a camera's place.
 * @param {{ id: string, ground: (x: number, z: number) => number }} options.space The space looked at.
 * @param {Iterable<object>} [options.actors] Figures: `active`, `group`, `x`, `y`, `z`, and `height` and `space` (an id) if they have them.
 * @param {Iterable<{ list?: object[], space?: object | string }>} [options.crowds] Crowds, as the crowd system keeps them.
 * @param {number} [options.within=40] Metres from the point, on the level.
 * @returns {{ x: number, y: number, z: number, height: number }[]} Where their feet are, metres.
 */
export function peopleNear({ eye, space, actors = [], crowds = [], within = 40 }) {
  const near = [],
    add = (x, y, z, height) => {
      if (Math.hypot(x - eye.x, z - eye.z) <= within) near.push({ x, y, z, height });
    };
  for (const actor of actors)
    if (actor.active && actor.group?.visible && (actor.space ?? space.id) === space.id)
      add(actor.x, actor.y, actor.z, actor.height || TALL);
  for (const crowd of crowds) {
    if (crowd.space !== undefined && crowd.space !== space.id && crowd.space !== space) continue;
    for (const member of crowd.list ?? []) {
      // where they were last put on the ground, else where they were set
      const x = Number.isFinite(member.gx) ? member.gx : member.ax,
        z = Number.isFinite(member.gz) ? member.gz : member.az;
      if (Number.isFinite(x) && Number.isFinite(z)) add(x, Number.isFinite(member.gy) ? member.gy : space.ground(x, z), z, TALL);
    }
  }
  return near;
}

/**
 * Puts someone on the ground; its height is asked for anew only when they have moved.
 * @param {object} member The member: the place last asked about and its height are kept on it.
 * @param {{ x: number, y: number, z: number }} here Where they are; `y` is written.
 * @param {{ ground: (x: number, z: number) => number }} space The place they are in.
 */
export function standOnGround(member, here, space) {
  if (here.x !== member.gx || here.z !== member.gz || space !== member.gs) {
    member.gx = here.x;
    member.gz = here.z;
    member.gs = space;
    member.gy = space.ground(here.x, here.z);
  }
  here.y = member.gy;
}

/**
 * How steeply the ground rises before someone.
 * @param {{ dir: number }} member The member, by the way they face.
 * @param {{ x: number, z: number }} here Where they are.
 * @param {{ ground: (x: number, z: number) => number }} space The place they are in.
 * @returns {number} Rise over run, less than 0 downhill, no steeper than 0.8.
 */
export function gradeAhead(member, here, space) {
  const dx = Math.sin(member.dir) * 0.4,
    dz = Math.cos(member.dir) * 0.4;
  return clamp((space.ground(here.x + dx, here.z + dz) - space.ground(here.x - dx, here.z - dz)) / 0.8, -0.8, 0.8);
}

/**
 * Turns someone towards where they go or look, no faster than people turn; one who stands lifts their feet to do it.
 * @param {object} member The member: its `dir`, `lastSeen`, `steps` and `stepping` are kept on it.
 * @param {{ yaw: number, speed: number }} at Where they face by their routine, and their pace.
 * @param {number} t Clock seconds.
 */
export function turnPerson(member, at, t) {
  const gap = t - member.lastSeen,
    was = member.dir;
  member.dir = easeHeading(was, at.yaw, gap, TURN, UNSEEN, SPIN[at.speed > RUNNING ? 1 : 0]);
  member.lastSeen = t;
  if (gap > UNSEEN) member.stepping = 0;
  if (!(gap > 0) || gap > UNSEEN) return;
  const turned = Math.abs(member.dir - was),
    still = 1 - sstep(0, 0.55, at.speed);
  member.steps = (member.steps + (turned / STEP_TURN) * still) % 1;
  member.stepping += (sstep(0.15, 1, turned / gap) * still - member.stepping) * Math.min(1, 9 * gap);
}

/**
 * @param {object} options
 * @param {(x: number, z: number, space: object) => boolean} options.isBlocked Whether something stands at a place of a space.
 * @returns {{
 *   here: object,
 *   begin: (view: { t: number, dt: number }, eye: { x: number, z: number }, space: object, visitor: boolean | { x: number, y: number, z: number }) => void,
 *   mind: (herd: ?object, g: object, snap: boolean, driven: boolean) => void,
 * }} `here` is the one record the updater reuses for each member: its place, pace and look. `begin` opens a step, with whether the
 *   eye is a visitor on foot, or where one flies as a bird. `mind` moves `here` aside and turns its look; a member of a herd only lifts its head.
 */
export function createCrowdMinding({ isBlocked }) {
  const here = {
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    clock: 0,
    speed: 0,
    travel: 0,
    left: Infinity,
    step: 1,
    aside: 0,
    head: 0,
    rest: 0,
    seen: 0,
    focus: undefined,
    heed: 0,
    heedYaw: 0,
    heedPitch: 0,
  };
  let ground = null;
  const company = createCrowdCompany({ isBlocked: (x, z) => isBlocked(x, z, ground) });

  function begin(view, eye, space, visitor) {
    ground = space;
    if (typeof visitor === 'object' && visitor)
      company.begin(view.t, view.dt, visitor.x, visitor.z, false, Math.max(0.1, visitor.y - space.ground(visitor.x, visitor.z)));
    else company.begin(view.t, view.dt, eye.x, eye.z, visitor);
  }

  function mind(herd, member, snap, driven) {
    if (herd) {
      if (!member.steady) company.graze(member, here, member.s); // (one on a lead shies from nobody)
      return;
    }
    company.meet(member, here, snap, driven);
    // what they look at for a reason of their own comes first (motion/towns/street-gaze.js)
    if (member.gaze && member.gaze.heed > here.heed) {
      here.heed = member.gaze.heed;
      here.heedYaw = member.gaze.yaw;
      here.heedPitch = member.gaze.pitch;
    }
  }

  return { here, begin, mind };
}

/**
 * What someone's eyes are on: who stands about with a telephone in their hand looks at it (crowd-pose.js).
 *
 * @param {{ look?: object, holds?: object }} variant Their look, and what they hold.
 * @param {string} focus What they are at. @param {number} speed Metres a second.
 * @returns {string} `focus`, or `calls` or `phone`.
 */
export const minds = ({ look, holds }, focus, speed) =>
  holds?.ear && (focus === 'phone' || (focus === 'wait' && speed < 0.2))
    ? 'calls'
    : look?.phone && focus !== 'talk' && focus !== 'snap' && speed < 0.2
      ? 'phone'
      : focus;
