/**
 * A bowler on a raised approach. Put the empty side of a bowlingPair under the live rack,
 * and leave the third ball on that side of the return to the player.
 *
 * ```js
 * import { createBowlingGame } from 'roamwright/motion/towns/bowling-game.js';
 *
 * const game = createBowlingGame({ lane: { x: 0, z: 0 }, speed: 7.4 });
 * game.update(1 / 60, 12); // one of the movers followed by createGameBall
 * ```
 *
 * @level place
 * @need a player taking a ball from a return, bowling and knocking down pins
 * @module
 */
import { ballCradle, BALL_RADIUS } from '../../geometry/props/ball-return.js';
import { bowlingSize, PIN_SPOTS } from '../../geometry/props/bowling-lanes.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { crowdHold } from '../crowds/crowd-hold.js';
import { createGaze } from './street-gaze.js';
import { shareAt } from './place-hours.js';

const STANCE = 0.29, // right hand to the right of the sliding foot
  SLIDE = 0.46, // metres short of the foul line
  LIFT = 3.5, // seconds from the return to release
  GRAVITY = 9.81;

// The first contact travels back through the triangle. The moving deck clears the
// fallen pins to the pit before the next rack descends from behind the mask.
function setPins(pins, since, pocket) {
  for (let i = 0; i < pins.length; i++) {
    const p = pins[i],
      age = since - p.delay,
      fall = sstep(0, p.duration, age),
      sweep = sstep(0.7, 1.42, since),
      reset = sstep(1.9, 2.65, since);
    p.on = since < 1.42 || since >= 1.9;
    p.tilt = since >= 1.42 ? 0 : (fall * Math.PI) / 2;
    p.x = p.across + (since >= 1.42 ? 0 : fall * (p.across - pocket) * 0.14);
    p.z = -p.behind - (since >= 1.42 ? 0 : (1.16 - p.behind) * sweep + 0.14 * fall * (1 - sweep));
    p.y = since >= 1.42 ? (1 - reset) * 0.55 : 0.06 * Math.sin(p.tilt);
  }
}

/**
 * @param {object} options
 * @param {{x:number,z:number,y?:number,yaw?:number,side?:number,run?:number,approach?:number}} options.lane Centre of the pair at the foul line, y at floor level. Pins toward −z before yaw. Side +1 on the right, −1 on the left. Approach from line to edge in metres, return centred 1.25 m before the edge.
 * @param {number} [options.speed] Ball speed in metres per second.
 * @param {number} [options.offset] Seconds after release at the start, for staggered turns.
 * @param {number} [options.seed] Ball finish, stance and cadence.
 * @param {number | number[][]} [options.hours] Share of play by hour. At least half to play.
 * @param {number} [options.hour] Starting hour.
 * @returns {object} A crowd mover with one figure, a ball and ten pins in the frame of the head pin.
 */
export function createBowlingGame({ lane, speed = 7, offset = 0, seed = 0, hours = 1, hour: begins = 12 }) {
  const { x, z, y = 0, yaw = 0, side = 1, approach = 5.4 } = lane,
    { deck, axis, run } = bowlingSize(lane),
    ground = y + deck,
    cos = Math.cos(yaw),
    sin = Math.sin(yaw),
    centre = side * axis,
    [rackX, rackY, rackZ] = ballCradle(side > 0 ? 4 : 5),
    start = approach - 1.25 + rackZ,
    stance = centre - STANCE,
    take = rackX + side * 0.701,
    flight = run / speed,
    watch = flight + 0.74,
    period = watch + 9.6 + (seed % 5) * 0.26,
    pins = PIN_SPOTS.map(([across, behind], i) => ({
      across,
      behind,
      delay: behind / speed + Math.abs(across) * 0.14,
      duration: 0.16 + ((i * 7) % 5) * 0.021,
      yaw: -across * 1.6 + 0.19 * Math.sin(i + seed),
      x: across,
      y: 0,
      z: -behind,
      tilt: 0,
      on: true,
    })),
    grip = crowdHold(),
    play = { as: 'bowl', share: 1, time: 0, reach: 0, grip: [0, -0.152, 0] },
    figures = [
      {
        ax: x,
        az: z,
        ground,
        onGround: false,
        yaw,
        dir: yaw,
        speed: 0,
        travel: 0,
        gaze: createGaze(),
        role: 'wait',
        dressedFor: 'sport',
        ph: seed * 1.53,
        s: 1,
        home: 1,
        out: 1,
        steady: true,
        bag: false,
        play,
        held: grip,
      },
    ],
    ball = { x, y, z, on: true, bounces: 0, roll: 0, inHand: false },
    bowling = { x: x + cos * centre - sin * run, y: ground, z: z - sin * centre - cos * run, yaw, pins, seed, grip };
  let elapsed = (((offset + LIFT) % period) + period) % period,
    previous = elapsed - LIFT,
    turn = 0,
    last = begins,
    open = shareAt(hours, begins) >= 0.5;

  function update(dt, hour = begins) {
    const person = figures[0]; // registering a crowd replaces each row with a fitted figure
    grip.frame = -1;
    if (last !== hour) {
      last = hour;
      open = shareAt(hours, hour) >= 0.5;
    }
    person.home = open ? 1 : -1;
    person.out = open ? 1 : 0;
    if (!open) {
      ball.on = false;
      return;
    }
    elapsed += dt;
    if (elapsed >= period) {
      elapsed %= period;
      turn++;
    }
    const t = elapsed - LIFT,
      pickup = t < 0 ? t : t - period,
      go = sstep(-2.74, 0.09, t),
      back = sstep(watch + 0.85, watch + 4.84, t),
      reach = sstep(-4.32, -3.5, pickup) * sstep(-2.62, -3.5, pickup),
      toRack = (side * Math.PI) / 2 + 0.431,
      turnBack = sstep(watch, watch + 0.98, t),
      turnIn = sstep(watch + 4.6, watch + 5.5, t),
      face = toRack * (1 - sstep(-3.43, -2.56, t) + turnIn) + side * Math.PI * (turnBack - turnIn),
      across = lerp(take, stance, go - back),
      along = lerp(start, SLIDE, go - back),
      px = x + across * cos + along * sin,
      pz = z - across * sin + along * cos,
      step = dt ? Math.hypot(px - person.ax, pz - person.az) : 0;
    person.ax = px;
    person.az = pz;
    person.yaw = person.dir = yaw + Math.PI + face;
    person.speed = dt ? step / dt : 0;
    person.travel += step;
    person.role = person.speed > 0.1 ? 'walk' : 'wait';
    play.time = pickup > -4.32 ? pickup : t;
    play.reach = reach;
    play.share = Math.max(reach, sstep(1.37, 0.56, t));

    const since = t - flight,
      pocket = 0.061 * Math.cos(turn * 2.4 + seed),
      distance = Math.max(0, t * speed),
      line = clamp(distance / run, 0, 1),
      returned = t > watch + 1.7;
    if (previous < flight && since >= 0) ball.bounces++;
    previous = t;
    setPins(pins, since, pocket);
    ball.inHand = t < 0;
    ball.on = distance < run + 1.12 || returned;
    // The crowd supplies the precise grip once posed. The free ball drops onto
    // the boards and hooks gently into the pocket, then reappears on its rails.
    const bx = returned ? rackX : centre + pocket * line + 0.08 * Math.sin(Math.PI * line),
      bz = returned ? start - 0.45 * sstep(watch + 2.42, watch + 1.7, t) : -distance,
      by = returned ? rackY : BALL_RADIUS + Math.max(0, 0.042 - (GRAVITY * t * t) / 2);
    ball.roll = (returned ? bz - start : -distance) / BALL_RADIUS;
    ball.x = x + bx * cos + bz * sin;
    ball.z = z - bx * sin + bz * cos;
    ball.y = ground + by;
  }
  update(0);
  return { figures, ball, bowling, bodies: [], middle: { x, z }, reach: run + 1, update };
}
