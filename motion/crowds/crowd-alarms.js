/**
 * What startles a crowd and what draws it: people run from an alarm, press towards a ring, turn to a stage, and go back to what they
 * did.
 *
 * ```js
 * const alarms = createCrowdAlarms({ steer: (x, z, way) => way });
 * alarms.raise(0, 0, seconds, 20); // at (0, 0), felt for 20 m
 * ```
 *
 * @level place
 * @need people who run from an explosion, or crowd round a fight
 * @module
 */

import { lerp, sstep } from '../../math/numbers/scalar.js';
import { createCrowdStarts } from './crowd-start.js';
import { crowdStride } from '../walking/crowd-stride.js';

const LEAST_FLIGHT = 0.3; // the share of a way's length that whoever stood at the alarm itself runs along it
const AHEAD = 4; // metres before whoever walks a lane that it opens
const BACK = 0.7; // the length of a step backwards, against one forward

// Whether people run up and down a way from an alarm, and how far along it from the alarm a place is.
const street = ({ ux, uz }) => ux !== 0 || uz !== 0;
const onWay = (alarm, x, z) => (x - alarm.x) * alarm.ux + (z - alarm.z) * alarm.uz;

/**
 * Alarms that scatter a crowd, surges that press it forward, and a stage it turns to watch. Everyone within reach of a fresh
 * alarm runs away from it, round whatever stands in the way; once it has been quiet for a while they walk back to where their
 * own routine has them. A surge is the opposite, for those standing to watch (`steady`) who join it (`surge` on their record):
 * the onlookers round a ring or a stage push in toward its middle, the front ranks first, hold there, and walk back when it is
 * over. A person's flight or press is kept on them as an offset from their routine, so the routine itself never changes; a
 * steady watcher never flees, so the one offset serves both. Those who can flee also make way: a lane opened through them
 * (`part`) has each step back from its line as whoever comes along it draws near, and stand facing it until it closes. At a
 * blast (`startle`) all near it start where they are, soldiers too (crowd-start.js).
 *
 * A person is a plain record the crowd keeps: `fx`, `fz` (the flight's offset, metres), `fy` (its heading), `ft` (the clock at
 * their last step, -1 before the first), `lean` (the side they turned to last, tried first next time) and `ph` (their own
 * phase, which staggers when each starts to run). Positions come and go in records filled in place, and no frame allocates.
 *
 * @param {object} options
 * @param {(x: number, z: number, want: number, step: number, radius: number, lean?: number) => number|undefined} options.steer
 *   A heading clear of obstacles for a step from (x, z), or undefined when hemmed in (`createSpaces().steer`).
 * @param {number} [options.run=4.2] Metres a second of a person running from an alarm.
 * @param {number} [options.walkBack=0.9] Metres a second of a person walking back to their routine.
 * @param {number} [options.life=7] Seconds an alarm lasts after it was last raised.
 * @param {number} [options.body=0.3] Metres: a runner's radius against obstacles.
 * @param {number} [options.merge=3] Metres within which a new alarm renews an old one instead of adding another.
 * @param {number} [options.reach=11] Metres an alarm carries unless it says.
 * @param {number} [options.watchWithin=18] Metres from a stage within which an idle person turns to it,
 * @param {number} [options.watchBeyond=2.5] unless they stand in the middle of it.
 * @param {number} [options.press=2.4] Metres a second of an onlooker pushing in with a surge.
 * @param {number} [options.pressWave=7] Metres a second the surge spreads back from the front rank through those behind it.
 * @param {number} [options.waveSpeed=14.5] How fast word of an alarm goes through the crowd, metres a second.
 * @param {number} [options.giveWay=1.5] Metres a second of a person stepping back from a lane.
 * @returns {object} `raise`, `startle`, `surge` and `watch` begin one, `expire` ends what is over, and the rest are asked for each person each
 *   frame.
 */
export function createCrowdAlarms({
  steer,
  run = 4.2,
  walkBack = 0.9,
  life = 7,
  body = 0.3,
  merge = 3,
  reach = 11,
  waveSpeed = 14.5,
  watchWithin = 18,
  watchBeyond = 2.5,
  press = 2.4,
  pressWave = 7,
  giveWay = 1.5,
} = {}) {
  // { x, z, first, born, t, r, ux, uz }: where, when first raised, when its last ripple began, when last renewed, how far it carries, and
  // the way they run
  const alarms = [];
  const lanes = []; // { x, z, ux, uz, long, half, reach, pace, born, until }: a line, how wide it opens, and who comes along it, from when
  const surges = []; // { x, z, born, until, reach, stop, depth }: toward where, from and to when, how far it draws, how near, how far
  const stage = { on: false, x: 0, z: 0 };
  const { startle, startOf, calm: settle } = createCrowdStarts();
  let calmed = 0; // how often all has been made quiet: an offset from before the last time is void

  // Raises an alarm at (x, z) at clock t, or renews the one already there. In a street or along a shore it takes the way that
  // runs clear, `along` ([dx, dz]): they run up and down it, whichever side each is on, and not into the walls beside it.
  function raise(x, z, t, r = reach, along = null) {
    const near = alarms.find(alarm => Math.hypot(alarm.x - x, alarm.z - z) < merge);
    if (near) {
      if (t - near.t > 2.2 || t < near.born) near.born = t;
      near.first = Math.min(near.first, t);
      near.t = t;
      near.r = Math.max(near.r, r);
    } else {
      const long = along ? Math.hypot(along[0], along[1]) : 0;
      alarms.push({ x, z, first: t, born: t, t, r, ux: long ? along[0] / long : 0, uz: long ? along[1] / long : 0 });
    }
  }
  // Drops the alarms that have been quiet for `life` seconds at clock t (or were raised after it: the clock was turned back), and
  // the surges long over (or not yet begun at t).
  function expire(t) {
    for (let i = alarms.length - 1; i >= 0; i--) if (t - alarms[i].t > life || t < alarms[i].t) alarms.splice(i, 1);
    for (let i = surges.length - 1; i >= 0; i--) if (t - surges[i].until > life || t < surges[i].born) surges.splice(i, 1);
    for (let i = lanes.length - 1; i >= 0; i--) if (t > lanes[i].until || t < lanes[i].born) lanes.splice(i, 1);
  }
  // All is quiet, and everyone is at once where their routine has them: for a cut, or a stage about to be set.
  function calm() {
    alarms.length = surges.length = lanes.length = 0;
    settle();
    calmed++;
  }
  /**
   * A lane through a crowd from (x0, z0) to (x1, z1), from clock t: as whoever walks it comes near at `pace`, those within
   * `reach` metres of its line step back until it is clear for `half` metres to either side. The nearest give the most ground
   * and those at `reach` none, so nobody is pushed into the next. It closes after `hold` seconds.
   * @param {number} x0
   * @param {number} z0
   * @param {number} x1
   * @param {number} z1
   * @param {number} t
   * @param {{ half?: number, reach?: number, pace?: number, hold?: number }} [options]
   */
  function part(x0, z0, x1, z1, t, { half = 2, reach: within = 8, pace = 1.3, hold = 20 } = {}) {
    const long = Math.hypot(x1 - x0, z1 - z0) || 1;
    lanes.push({ x: x0, z: z0, ux: (x1 - x0) / long, uz: (z1 - z0) / long, long, half, reach: within, pace, born: t, until: t + hold });
  }
  /**
   * A surge toward (x, z) from clock t: those who join one, standing within `reach` metres, push in toward it by `depth` metres
   * but no nearer than `stop` (the ring's own edge), the front ranks first, hold there for `hold` seconds, then walk back.
   * @param {number} x
   * @param {number} z
   * @param {number} t
   * @param {{ reach?: number, stop?: number, depth?: number, hold?: number }} [options]
   */
  function surge(x, z, t, { reach: within = 40, stop = 4, depth = 3, hold = 5 } = {}) {
    surges.push({ x, z, born: t, until: t + hold, reach: within, stop, depth });
  }
  // A stage at (x, z) that idle people near it turn to watch; called with nothing when it closes.
  function watch(x, z) {
    stage.on = x !== undefined;
    if (stage.on) {
      stage.x = x;
      stage.z = z;
    }
  }
  // Turns someone standing at `at` ({ x, z, yaw }) to the stage, if there is one near enough.
  function watchStage(at) {
    if (!stage.on) return;
    const dx = stage.x - at.x,
      dz = stage.z - at.z,
      distance = Math.sqrt(dx * dx + dz * dz);
    if (distance < watchWithin && distance > watchBeyond) at.yaw = Math.atan2(dx, dz);
  }
  // Localized shock/agitation [0, 1] at (x, z) propagating outward at `waveSpeed` from active alarms (used by steady cordons and onlookers).
  function agitationAt(x, z, t) {
    let peak = 0;
    for (let i = 0; i < alarms.length; i++) {
      const alarm = alarms[i],
        dx = x - alarm.x,
        dz = z - alarm.z,
        dist = Math.sqrt(dx * dx + dz * dz),
        outerReach = alarm.r * 1.45;
      if (dist >= outerReach) continue;
      const sinceWave = t - alarm.born - dist / Math.max(1, waveSpeed);
      if (sinceWave <= 0) continue;
      const front = sstep(0, 0.28, sinceWave) * (1 - sstep(life * 0.55, life, t - alarm.t)),
        falloff = 1 - dist / outerReach;
      const level = front * falloff;
      if (level > peak) peak = level;
    }
    return peak;
  }

  // An agent may flee while an alarm is active or while returning to their routine.
  const alarmed = agent => alarms.length > 0 || lanes.length > 0 || !!agent.fx || !!agent.fz;
  // An agent may press in while a surge is on or while walking back from one.
  const surging = agent => surges.length > 0 || !!agent.fx || !!agent.fz;

  function forget(agent) {
    if ((agent.calmed ?? 0) === calmed) return;
    agent.calmed = calmed;
    agent.fx = agent.fz = 0;
    agent.strode = NaN;
  }
  // Where a lane wants the one whose routine has them at (x, z): the offset into `way`, and the heading they stand at.
  // False when no lane reaches them yet.
  const way = { x: 0, z: 0, yaw: 0 };
  function givenWay(x, z, phase, t) {
    for (let i = 0; i < lanes.length; i++) {
      const lane = lanes[i],
        dx = x - lane.x,
        dz = z - lane.z,
        along = dx * lane.ux + dz * lane.uz,
        across = dx * lane.uz - dz * lane.ux,
        off = Math.abs(across);
      if (off >= lane.reach || along < -lane.half || along > lane.long + lane.half) continue;
      if (t < lane.born + (along - AHEAD) / lane.pace + (phase % 1) * 0.5) continue;
      const side = across < 0 ? -1 : 1,
        back = (side * lane.half * (lane.reach - off)) / lane.reach;
      way.x = back * lane.uz;
      way.z = -back * lane.ux;
      way.yaw = Math.atan2(-side * lane.uz, side * lane.ux);
      return true;
    }
    return false;
  }

  // The feet of whoever left their routine: steps as long as the pace asks for, on from where their stride was, so that no leg
  // whirls or leaps as they start, change pace and stop. `way` is -1 for a step backwards. A beast's gait follows the metres.
  function tread(agent, at, speed, deltaSeconds, onFoot, way = 1) {
    if (Number.isNaN(agent.strode ?? NaN)) agent.strode = at.travel || 0;
    const share = onFoot && speed ? (crowdStride(speed, agent.s) * (way < 0 ? BACK : 1)) / (agent.stride || 1) : 1;
    agent.strode += ((onFoot ? 1 : way) * speed * deltaSeconds) / share;
    at.speed = speed;
    at.travel = agent.strode;
    at.step = onFoot ? way * share : 1;
    at.aside = 0;
  }
  // Back in their routine, whose own strides went on meanwhile, they keep the foot they stand on.
  function treadHome(agent, at) {
    if (Number.isNaN(agent.strode ?? NaN)) return;
    agent.steps = (agent.steps || 0) + (agent.strode - (at.travel || 0)) / (agent.stride || 1);
    agent.strode = NaN;
  }

  // One step at clock t of an onlooker who joins surges: `at` ({ x, z, yaw, speed, travel, focus }) holds where their routine
  // puts them, and is moved to where the press has them. False when they stand where their routine puts them.
  function pressIn(agent, at, t) {
    forget(agent);
    const pressed = pressStep(agent, at, t);
    if (!pressed) treadHome(agent, at);
    return pressed;
  }
  function pressStep(agent, at, t) {
    const hx = at.x,
      hz = at.z,
      deltaSeconds = agent.ft < 0 ? 0 : Math.min(0.1, Math.max(0, t - agent.ft));
    agent.ft = t;
    const fx = agent.fx || 0,
      fz = agent.fz || 0;
    let wantX = 0,
      wantZ = 0,
      facing = null;
    for (let i = 0; i < surges.length; i++) {
      const surge = surges[i],
        dx = surge.x - hx,
        dz = surge.z - hz,
        distance = Math.sqrt(dx * dx + dz * dz);
      if (t < surge.born || t >= surge.until || distance >= surge.reach || distance < 0.01) continue;
      // the front rank first, the press behind it a breath later, each a little apart
      if (t < surge.born + Math.max(0, distance - surge.stop) / pressWave + (agent.ph % 1) * 0.3) continue;
      const step = Math.min(surge.depth, Math.max(0, distance - surge.stop));
      wantX = (dx / distance) * step;
      wantZ = (dz / distance) * step;
      facing = Math.atan2(dx, dz);
      break;
    }
    const gapX = wantX - fx,
      gapZ = wantZ - fz,
      gap = Math.sqrt(gapX * gapX + gapZ * gapZ);
    if (gap < 0.02) {
      if (facing === null) {
        agent.fx = agent.fz = 0;
        return false;
      }
      at.x += fx;
      at.z += fz;
      at.yaw = facing;
      at.speed = 0;
      at.focus = undefined;
      return true;
    }
    const pace = facing === null ? walkBack : press,
      x = hx + fx,
      z = hz + fz,
      speed = go(agent, x, z, hx, hz, Math.atan2(gapX, gapZ), Math.min(gap, pace * deltaSeconds), pace);
    if (!speed && !agent.fx && !agent.fz) return false;
    at.x += agent.fx;
    at.z += agent.fz;
    at.yaw = agent.fy;
    tread(agent, at, speed, deltaSeconds, true);
    at.focus = undefined;
    return true;
  }

  // One step of the agent at clock t: `at` ({ x, z, yaw, speed, travel, focus }) holds where the agent’s routine puts them, and is moved to where
  // their flight has them. False when they stand where their routine puts them. A beast is not `onFoot`: its gait follows the metres.
  function flee(agent, at, t, onFoot = true) {
    forget(agent);
    const fled = fleeStep(agent, at, t, onFoot);
    if (!fled) treadHome(agent, at);
    return fled;
  }
  function fleeStep(agent, at, t, onFoot) {
    const hx = at.x,
      hz = at.z,
      deltaSeconds = agent.ft < 0 ? 0 : Math.min(0.1, Math.max(0, t - agent.ft));
    agent.ft = t;
    const x = hx + (agent.fx || 0),
      z = hz + (agent.fz || 0);
    let near = null,
      nearest = Infinity;
    for (let i = 0; i < alarms.length; i++) {
      const alarm = alarms[i],
        // (one with a way of its own is heard by whoever stood within its reach, wherever they have run to)
        inStreet = street(alarm),
        ax = (inStreet ? hx : x) - alarm.x,
        az = (inStreet ? hz : z) - alarm.z,
        distance = Math.sqrt(ax * ax + az * az);
      if (distance < alarm.r && distance < nearest) {
        nearest = distance;
        near = alarm;
      }
    }
    let speed,
      backwards = 1;
    if (near) {
      const away = nearest < 0.01 ? agent.ph || 1 : awayFrom(near, x, z, hx, hz, t),
        waveDelay = nearest / Math.max(1, waveSpeed),
        // (from the first alarm: whoever runs already does not stop to hear of it again, in the way of those behind)
        sinceFront = t - near.first - waveDelay - (0.5 + 0.5 * Math.sin(hx * 0.31 + hz * 0.17)) * 0.24;
      if (sinceFront <= 0) {
        // Shockwave has not reached this bystander yet: keep their routine until the ripple arrives.
        const fx = agent.fx || 0,
          fz = agent.fz || 0;
        if (fx * fx + fz * fz < 4e-4) return false;
      }
      // at the end of a way they stay as long as it lasts, and do not turn back into those behind them. Who stood further along it ends
      // further along it: were there one line for all to stop at, the whole street would stand in a heap there
      const out = street(near) && Math.abs(onWay(near, x, z)) >= near.r * lerp(LEAST_FLIGHT, 1, Math.abs(onWay(near, hx, hz)) / near.r),
        k = out ? 0 : sstep(0, 0.48, Math.max(0, sinceFront));
      speed = k > 0 ? go(agent, x, z, hx, hz, away, run * k * deltaSeconds, run * k) : 0;
    } else if (givenWay(hx, hz, agent.ph, t)) {
      const gapX = way.x - (agent.fx || 0),
        gapZ = way.z - (agent.fz || 0),
        gap = Math.sqrt(gapX * gapX + gapZ * gapZ);
      speed = gap < 0.02 ? 0 : go(agent, x, z, hx, hz, Math.atan2(gapX, gapZ), Math.min(gap, giveWay * deltaSeconds), giveWay);
      agent.fy = way.yaw; // they step back with their faces to the lane
      backwards = -1;
    } else {
      const fx = agent.fx || 0,
        fz = agent.fz || 0,
        strength = Math.sqrt(fx * fx + fz * fz);
      if (strength < 0.02) {
        agent.fx = agent.fz = 0;
        return false;
      }
      speed = go(agent, x, z, hx, hz, Math.atan2(-agent.fx, -agent.fz), Math.min(strength, walkBack * deltaSeconds), walkBack);
    }
    if (!speed && !agent.fx && !agent.fz) return false; // hemmed in away from their routine, they stand there rather than leap back to it
    at.x += agent.fx;
    at.z += agent.fz;
    at.yaw = agent.fy;
    tread(agent, at, speed, deltaSeconds, onFoot, backwards);
    at.focus = undefined;
    return true;
  }
  // The way someone at (x, z) runs from an alarm: straight off from it, or up or down the way it says, weaving a little. When they start
  // and how they weave goes by where they stood, (hx, hz), so that those side by side do much the same and nobody runs through the next.
  function awayFrom(alarm, x, z, hx, hz, t) {
    if (!street(alarm)) return Math.atan2(x - alarm.x, z - alarm.z);
    const side = onWay(alarm, hx, hz) < 0 ? -1 : 1;
    return Math.atan2(side * alarm.ux, side * alarm.uz) + 0.12 * Math.sin(hx * 0.21 + hz * 0.13 + t * 0.9);
  }
  function go(agent, x, z, hx, hz, want, step, speed) {
    const escapeAngle = steer(x, z, want, step, body, agent.lean);
    agent.fy = escapeAngle ?? want;
    if (escapeAngle === undefined) return 0; // hemmed in: they stand where they are
    const turn = Math.sin(escapeAngle - want);
    if (turn > 0.1) agent.lean = 1;
    else if (turn < -0.1) agent.lean = -1;
    agent.fx = x + Math.sin(escapeAngle) * step - hx;
    agent.fz = z + Math.cos(escapeAngle) * step - hz;
    return speed;
  }

  return {
    alarms,
    surges,
    lanes,
    stage,
    raise,
    surge,
    part,
    calm,
    expire,
    watch,
    watchStage,
    agitationAt,
    startle,
    startOf,
    alarmed,
    surging,
    flee,
    pressIn,
  };
}
