/**
 * Children at tag: one is after the others, who run from them, stand and get their breath when nobody is near, and are after the rest themselves once they are caught. Figures for a crowd as
 * `createPlacePeople` gives them.
 *
 * ```js
 * const game = createTagGame({ area: [[0, 0], [14, 0], [14, 9], [0, 9]], count: 5, looks: ['boy', 'girl'], heightAt: () => 0 });
 * game.update(1 / 60, 17); // each frame, at five in the afternoon
 * ```
 *
 * @level place
 * @need children who run about and play in a yard, a park or a street
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { wrapRadians } from '../../math/numbers/periodic.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { createFootSteps } from './foot-steps.js';
import { shareAt } from './place-hours.js';
import { createGaze } from './street-gaze.js';

/** How it goes, metres and seconds. */
export const TAG_GAME = Object.freeze({
  pace: 3.3, // the fastest they run
  near: 4.5, // how near whoever is after them may come before they run
  caught: 0.75, // how near one is caught from
  breath: Object.freeze([1.2, 3.2]), // how long whoever was caught stands before they are after the others
  tires: 9, // how long one is after the same one at the most
});

const APART = 0.6; // metres between two

/**
 * @param {object} o
 * @param {number[][]} o.area The outline of the ground they keep to, `[x, z]` metres.
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres.
 * @param {object[]} [o.traffic] Shared outdoor walkers, as for `createFootSteps`.
 * @param {number} [o.count=4] How many they are, two or more.
 * @param {string[]} [o.looks] The names of the looks they have by turns; any of the crowd's unless given.
 * @param {{ x: number, z: number, r: number }[]} [o.blocks=[]] Round things they run round: trees, benches, a frame to climb on.
 * @param {number | [number, number][]} [o.hours=1] When they play, as `shareAt` reads it: under a half nobody is there.
 * @param {number} [o.hour=12] The hour it begins at.
 * @param {number} [o.seed=0] The same seed gives the same game.
 * @param {typeof TAG_GAME} [o.rules]
 * @returns {{ figures: object[], bodies: object[], middle: { x: number, z: number }, reach: number, after: () => number, update: (dt: number, hour?: number) => void }} One of the `movers` of
 *   `standWorldPeople`; `after` says which of them is after the others.
 */
export function createTagGame({
  area,
  heightAt,
  count = 4,
  looks,
  traffic,
  blocks = [],
  hours = 1,
  hour: begins = 12,
  seed = 0,
  rules = TAG_GAME,
}) {
  if (count < 2) throw new RangeError('createTagGame: it takes two or more to play');
  const random = mulberry32(seed + 3571),
    [xs, zs] = [0, 1].map(axis => area.map(point => point[axis])),
    middle = { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 },
    reach = Math.max(...area.map(([x, z]) => Math.hypot(x - middle.x, z - middle.z))),
    isFree = (x, z) => insidePolygon(area, x, z) && !blocks.some(block => Math.hypot(x - block.x, z - block.z) < block.r + 0.25);
  // somewhere on the ground they have
  function somewhere() {
    for (let i = 0; i < 40; i++) {
      const [x, z] = [lerp(Math.min(...xs), Math.max(...xs), random()), lerp(Math.min(...zs), Math.max(...zs), random())];
      if (isFree(x, z)) return [x, z];
    }
    return [middle.x, middle.z];
  }
  const players = Array.from({ length: count }, () => ({ at: somewhere(), goal: null, speed: 0, turn: random() * 6.28, own: 0.86 + random() * 0.14, until: 0 })),
    figures = players.map(({ at: [ax, az], turn }, n) => ({
      ...{ ax, az, ground: heightAt(ax, az), onGround: false, yaw: turn, dir: turn, speed: 0, travel: random() * 1.4, gaze: createGaze() },
      ...{ role: 'talk', ph: random() * 40, s: 0.97 + random() * 0.06, home: 1, out: 1, steady: false, bag: false },
      ...(looks && { look: looks[n % looks.length] }),
    })); // prettier-ignore
  const steps = createFootSteps({ heightAt, figures, traffic });
  let now = 0,
    after = 0,
    prey = 1,
    since = 0,
    isOn = true;
  const off = (a, b) => Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]);
  function choose() {
    const others = players.map((_, n) => n).filter(n => n !== after),
      far = n => off(players[n], players[after]);
    prey = others.reduce((best, n) => (n !== prey && far(n) < far(best) ? n : best), others.find(n => n !== prey) ?? others[0]);
    since = now;
  }

  // Which way each would go, radians, and how fast.
  function wish(player, n) {
    const chaser = players[after];
    if (n === after) {
      if (now < player.until) return [player.turn, 0];
      const [x, z] = players[prey].at;
      return [Math.atan2(x - player.at[0], z - player.at[1]), rules.pace * player.own];
    }
    const far = off(player, chaser);
    if (far < rules.near && now >= chaser.until - 0.5) {
      player.goal = null;
      return [Math.atan2(player.at[0] - chaser.at[0], player.at[1] - chaser.at[1]) + 0.5 * Math.sin(now * 1.3 + n * 2), rules.pace * player.own * (n === prey ? 0.9 : 0.8)];
    }
    // nobody is near: they stand and look, or stroll to some other place
    if (!player.goal && now >= player.until) player.goal = somewhere();
    if (!player.goal) return [Math.atan2(chaser.at[0] - player.at[0], chaser.at[1] - player.at[1]), 0];
    const [dx, dz] = [player.goal[0] - player.at[0], player.goal[1] - player.at[1]];
    if (Math.hypot(dx, dz) < 0.5) {
      player.goal = null;
      player.until = now + lerp(...rules.breath, random());
    }
    return [Math.atan2(dx, dz), 1.5 * player.own];
  } // prettier-ignore

  function run(player, n, dt) {
    let [turn, pace] = wish(player, n);
    if (pace > 0) {
      // where the way is barred the nearest that is free is taken: by turns to either side
      const free = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI].find(by =>
        isFree(player.at[0] + Math.sin(turn + by) * 0.9, player.at[1] + Math.cos(turn + by) * 0.9),
      );
      if (free === undefined) pace = 0;
      else turn += free;
    }
    player.turn += wrapRadians(turn - player.turn) * Math.min(1, dt * 7);
    player.speed += clamp(pace - player.speed, -8 * dt, 5 * dt);
    let [dx, dz] = [Math.sin(player.turn) * player.speed * dt, Math.cos(player.turn) * player.speed * dt];
    for (const [m, other] of players.entries()) {
      const apart = off(player, other);
      if (m === n || apart >= APART) continue;
      const away = ((APART - apart) * Math.min(1, dt * 5)) / (apart || 1);
      dx += (player.at[0] - other.at[0] || 0.01) * away;
      dz += (player.at[1] - other.at[1] || 0.01) * away;
    }
    const x = player.at[0] + dx,
      z = player.at[1] + dz;
    if ((isFree(x, z) || !isFree(...player.at)) && steps.canPass(figures[n], x, z)) player.at = [x, z];
    else [dx, dz, player.speed] = [0, 0, player.speed * 0.5];
    const moved = Math.hypot(dx, dz),
      figure = figures[n];
    [figure.ax, figure.az] = player.at;
    figure.ground = heightAt(...player.at);
    figure.yaw = figure.dir = player.turn;
    figure.speed = moved / dt < 0.12 ? 0 : player.speed;
    figure.travel += moved;
    figure.role = figure.speed > 0.2 ? 'walk' : 'talk';
  }

  function update(dt, hour = begins) {
    const plays = shareAt(hours, hour) >= 0.5;
    if (plays !== isOn) for (const figure of figures) Object.assign(figure, { home: plays ? 1 : -1, out: plays ? 1 : 0 });
    isOn = plays;
    if (!plays || !(dt > 0)) return;
    now += dt;
    steps.begin();
    players.forEach((player, n) => run(player, n, dt));
    if (off(players[after], players[prey]) < rules.caught && now >= players[after].until) {
      after = prey;
      players[after].until = now + lerp(...rules.breath, random());
      choose();
    } else if (now - since > rules.tires) choose();
  }
  update(1 / 60, begins);
  return { figures, bodies: [], middle, reach: reach + 1, after: () => after, update };
}
