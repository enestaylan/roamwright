/**
 * Those who keep to a post: a guard before a door, cooks behind a counter, a gardener on their lawn, a sweeper on their stretch of a walk. Each is at something with their hands for a while, goes
 * a few steps to the next of their own places and is at it there; and goes home when their hours are over. Beside the people who come and go (place-people.js), who walk round them.
 *
 * ```js
 * const staff = createPosts({
 *   posts: [
 *     { look: 'guard', spots: [[0, 0, 0], [1.2, 0.3, 0.4]], at: { '': 5, phone: 1 } }, // x, z and the way they look, radians, 0 to +z
 *     { look: 'gardener', spots: [[8, 4, 1], [10, 6, 2], [7, 8, 5]], at: { rake: 1 }, minutes: [0.5, 1.5], hours: [[8, 0], [8.1, 1], [16.9, 1], [17, 0]] },
 *   ],
 *   heightAt: () => 0,
 * });
 * staff.update(1 / 60, 12); // each frame, at noon
 * ```
 *
 * @level place
 * @need a guard, a gardener, a cleaner, cooks and whoever serves, at their work
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { wrapRadians } from '../../math/numbers/periodic.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { createFootSteps } from './foot-steps.js';
import { shareAt } from './place-hours.js';
import { ownNumber } from './place-parties.js';
import { createGaze, leadGaze, lookBeside } from './street-gaze.js';

/**
 * @typedef {object} Post
 * @property {string} look Who keeps it: the name of a look (`STAFF_LOOKS`, geometry/people/looks-staff.js).
 * @property {(number | string)[][]} spots `[x, z, yaw]` of each place they stand at by turns, metres and radians, and a fourth, what their hands are at there and nowhere else; nothing may stand between two.
 * @property {number} [y] The height they stand at, metres; the ground's unless given.
 * @property {Record<string, number>} [at] What their hands are at, each with how often (`PASTIMES`, motion/people/pastimes.js); '' for nothing.
 * @property {number[]} [minutes=[0.4, 1.6]] How long at one place, from and to.
 * @property {number | [number, number][]} [hours=1] When they are there, 0 or 1 by the hour (`shareAt`).
 * @property {string} [rest='wait'] How they rest there, standing (`wait`, `talk`) or on what stands there: `sit`, as of a `Stay` (place-spots.js); who sits has one place alone.
 * @property {number} [perch=0] Of who sits: how much lower the feet stand. @property {number} [table=0] And how far before them a table is.
 * @property {number} [looksAbout=1] How much they look round at what goes on, 0 to 1.
 */

const TAKES_UP = 0.8, // seconds to take a thing in hand, or to put it by
  TURNS = 2.2; // radians a second as they turn where they stand

const pickOf = (weights, chance) => {
  const rows = Object.entries(weights);
  let left = chance * rows.reduce((sum, [, weight]) => sum + weight, 0);
  return (rows.find(([, weight]) => (left -= weight) <= 0) ?? rows[0])[0];
};

/**
 * @param {object} o
 * @param {Post[]} o.posts
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres.
 * @param {?ReturnType<typeof import('./kept-free.js').keepFree>} [o.free=null] A place kept free for a while (kept-free.js): whoever works in it or goes through it comes when that is over.
 * @param {number} [o.hour=12] The hour it begins at.
 * @param {number} [o.seed=0] The same seed gives the same people.
 * @param {object[]} [o.traffic] The list shared by all who are about on the same ground (`createPlacePeople`): walkers go round whoever keeps a post.
 * @param {object[]} [o.figures] Those who keep them, one for each, where a crowd has dressed them already (late-people.js); else they are made.
 * @returns {{ figures: object[], bodies: object[], middle: { x: number, z: number }, reach: number, update: (dt: number, hour?: number) => void }} One of the `movers` of `standWorldPeople`, as `createPlacePeople` is.
 */
export function createPosts({ posts, heightAt, free = null, traffic, hour: begins = 12, seed = 0, figures: dressed }) {
  if (!posts?.length) throw new RangeError('createPosts: give one of its `posts` or more, each with its `spots`');
  const random = mulberry32(seed + 71993),
    covers = [],
    keepers = posts.map(
      ({ spots, at = { '': 1 }, minutes = [0.4, 1.6], hours = 1, looksAbout = 1, y, rest = 'wait', perch = 0, table = 0 }) => ({
        ...{ spots, at, minutes, hours, looksAbout, y, rest, perch, table },
        ...{ spot: Math.floor(random() * spots.length), until: 0, task: '' },
      }),
    ),
    figures =
      dressed ??
      posts.map(({ look }, i) => ({
        ...{ look, ax: 0, az: 0, ground: 0, onGround: false, yaw: 0, speed: 0, travel: 0, gaze: createGaze() },
        ...{ role: 'wait', ph: ownNumber(i, covers, random), s: 0.96 + random() * 0.08 },
      })),
    steps = createFootSteps({ heightAt, figures, traffic });
  let now = 0,
    hour = begins;
  const isOn = ({ hours, spots }) => shareAt(hours, hour) > 0.5 && !free?.meets([...spots, spots[0]]);
  function begin(keeper) {
    keeper.task = keeper.spots[keeper.spot][3] ?? pickOf(keeper.at, random());
    keeper.until = now + 60 * lerp(...keeper.minutes, random());
  }
  keepers.forEach((keeper, i) => {
    const [ax, az, yaw] = keeper.spots[keeper.spot];
    begin(keeper);
    Object.assign(figures[i], { role: keeper.rest, perch: keeper.perch, table: keeper.table, settled: 1, ax, az, yaw, dir: yaw, ground: keeper.y ?? heightAt(ax, az), at: keeper.task, doing: 1, home: isOn(keeper) ? 1 : -1, out: isOn(keeper) ? 1 : 0 });
  }); // prettier-ignore

  function next(keeper) {
    const { length } = keeper.spots;
    if (length > 1) keeper.spot = (keeper.spot + 1 + Math.floor(random() * Math.min(2, length - 1))) % length;
    begin(keeper);
  }
  function keep(keeper, figure, i, dt) {
    const [x, z, yaw] = keeper.spots[keeper.spot],
      isThere = steps.creep(figure, x, z, dt);
    if (keeper.y !== undefined) figure.ground = keeper.y;
    else figure.footing = heightAt;
    if (!isThere) {
      figure.role = 'walk';
      return;
    }
    figure.speed = 0;
    figure.role = keeper.rest;
    const left = wrapRadians(yaw - figure.yaw);
    figure.yaw += clamp(left, -TURNS * dt, TURNS * dt);
    const isAtIt = figure.at === keeper.task && now < keeper.until;
    figure.doing = clamp(figure.doing + ((isAtIt ? 1 : -1) * dt) / TAKES_UP, 0, 1);
    if (figure.doing <= 0) figure.at = keeper.task;
    if (now >= keeper.until && figure.doing <= 0.02) next(keeper);
    if (keeper.looksAbout && !figure.at) lookBeside(figure.gaze, 0, now, i * 7, dt);
    else leadGaze(figure.gaze, 0, 0, 0, dt);
  }
  const xs = posts.flatMap(({ spots }) => spots.map(([x]) => x)),
    zs = posts.flatMap(({ spots }) => spots.map(([, z]) => z)),
    middle = { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
  return {
    ...{ figures, bodies: [], middle },
    reach: Math.hypot(Math.max(...xs) - middle.x, Math.max(...zs) - middle.z),
    update(dt, at = hour) {
      hour = at;
      now += dt;
      steps.begin();
      for (const [i, keeper] of keepers.entries()) {
        const figure = figures[i];
        figure.home = isOn(keeper) ? 1 : -1; // (whoever looks on does not see them come or go: crowd-update.js)
        if (figure.home > 0 || figure.out > 0) keep(keeper, figure, i, dt);
      }
    },
  };
}
