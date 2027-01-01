/**
 * A pair throwing a ball to one another, from the hands of one to the hands of the other across uneven ground.
 *
 * ```js
 * const game = createCatchGame({ places: [[1, 2], [6, 2]], heightAt: () => 0 });
 * game.update(1 / 60, 14); // each frame
 * game.ball; // the moving centre, for createGameBall
 * ```
 *
 * @level place
 * @need two people playing catch on a lawn or in a yard
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { createFootSteps } from './foot-steps.js';
import { shareAt } from './place-hours.js';
import { createGaze, leadGaze } from './street-gaze.js';

/**
 * @param {object} o
 * @param {number[][]} o.places Where the two stand, two pairs of metres [x, z] several paces apart.
 * @param {(x: number, z: number) => number} o.heightAt The ground under their feet.
 * @param {string[]} [o.looks] The names of two looks with the hands free, one for each player.
 * @param {object[]} [o.traffic] The shared grids of people on foot, as for `createFootSteps`.
 * @param {number | [number, number][]} [o.hours=1] When they play, as `shareAt` reads it.
 * @param {number} [o.hour=12] The hour they begin at.
 * @param {number} [o.seed=0] The same seed gives the same pauses and throws.
 * @returns {{ figures: object[], bodies: object[], middle: { x: number, z: number }, reach: number, ball: {x: number, y:number, z:number, on:boolean, bounces:number}, update: (dt:number, hour?: number)=>void }} A mover for `standWorldPeople` with a ball for `createGameBall`.
 */
export function createCatchGame({ places, heightAt, looks, traffic, hours = 1, hour: begins = 12, seed = 0 }) {
  const random = mulberry32(seed),
    [[x, z], [u, v]] = places,
    distance = Math.hypot(x - u, z - v),
    middle = { x: (x + u) / 2, z: (z + v) / 2 };
  if (places.length !== 2 || distance < 1) throw new RangeError('A game of catch needs two places a metre or more apart');
  const figures = places.map(([ax, az], n) => {
      const yaw = Math.atan2(places[1 - n][0] - ax, places[1 - n][1] - az);
      return {
        ...{ ax, az, ground: heightAt(ax, az), onGround: false, yaw, dir: yaw, speed: 0, travel: 0, gaze: createGaze() },
        ...{
          ...(looks && { look: looks[n] }),
          role: 'talk',
          ph: random() * 40,
          s: 1,
          home: 1,
          out: 1,
          steady: false,
          bag: false,
          play: { as: n ? 'ready' : 'hold', share: 1 },
        },
      };
    }),
    steps = createFootSteps({ heightAt, figures, traffic }),
    hands = figures.map(f => ({ x: f.ax + 0.36 * Math.sin(f.yaw), z: f.az + 0.36 * Math.cos(f.yaw), y: f.ground + 1.18 })),
    ball = { ...hands[0], on: true, bounces: 0 },
    pause = () => lerp(0.8, 2.6, random()),
    flight = () => Math.max(0.42, (distance - 0.72) / lerp(6.6, 9.4, random()));
  let holder = 0,
    time = -pause(),
    takes = flight();
  function update(dt, hour = begins) {
    const on = shareAt(hours, hour) >= 0.5;
    if (ball.on !== on) {
      ball.on = on;
      for (const f of figures) {
        f.home = on ? 1 : -1;
        f.out = on ? 1 : 0;
      }
      steps.begin();
    }
    if (!on) return;
    time += dt;
    while (time >= takes) {
      holder = 1 - holder;
      time -= takes + pause();
      takes = flight();
    }
    // The two hands need not be level. Gravity acts only during flight.
    const from = hands[holder],
      to = hands[1 - holder],
      t = Math.max(0, time),
      part = t / takes;
    ball.x = lerp(from.x, to.x, part);
    ball.z = lerp(from.z, to.z, part);
    ball.y = lerp(from.y, to.y, part) + 4.905 * t * (takes - t);
    for (let n = 0; n < 2; n++) {
      const { play, ground, gaze, ax, az } = figures[n],
        as = n === holder ? (time <= 0 ? 'hold' : time < 0.32 ? 'reach' : 'ready') : time > takes - 0.32 ? 'hold' : 'ready';
      if (as !== play.as) {
        play.as = as;
        play.share = 0.35;
      }
      play.share = Math.min(1, play.share + dt * 4);
      const pitch = Math.atan2(ground + 1.6 - ball.y, Math.hypot(ax - ball.x, az - ball.z));
      leadGaze(gaze, 1, 0, clamp(pitch, -0.4, 0.28), dt);
    }
  }
  steps.begin();
  update(0, begins);
  return { figures, bodies: [], middle, reach: distance / 2 + 1, ball, update };
}
