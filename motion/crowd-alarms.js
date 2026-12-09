import { sstep } from '../math/scalar.js';

/**
 * Alarms that scatter a crowd, surges that press it forward, and a stage it turns to watch. Everyone within reach of a fresh
 * alarm runs away from it, round whatever stands in the way; once it has been quiet for a while they walk back to where their
 * own routine has them. A surge is the opposite, for those standing to watch (`steady`) who join it (`surge` on their record):
 * the onlookers round a ring or a stage push in toward its middle, the front ranks first, hold there, and walk back when it is
 * over. A person's flight or press is kept on them as an offset from their routine, so the routine itself never changes; a
 * steady watcher never flees, so the one offset serves both.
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
} = {}) {
  const alarms = []; // { x, z, born, t, r }: where, when first raised, when last renewed, and how far it carries
  const surges = []; // { x, z, born, until, reach, stop, depth }: toward where, from and to when, how far it draws, how near, how far
  const stage = { on: false, x: 0, z: 0 };

  // Raises an alarm at (x, z) at clock t, or renews the one already there.
  function raise(x, z, t, r = reach) {
    const near = alarms.find(alarm => Math.hypot(alarm.x - x, alarm.z - z) < merge);
    if (near) {
      if (t - near.t > 2.2 || t < near.born) near.born = t;
      near.t = t;
      near.r = Math.max(near.r, r);
    } else alarms.push({ x, z, born: t, t, r });
  }
  // Drops the alarms that have been quiet for `life` seconds at clock t (or were raised after it: the clock was turned back), and
  // the surges long over (or not yet begun at t).
  function expire(t) {
    for (let i = alarms.length - 1; i >= 0; i--) if (t - alarms[i].t > life || t < alarms[i].t) alarms.splice(i, 1);
    for (let i = surges.length - 1; i >= 0; i--) if (t - surges[i].until > life || t < surges[i].born) surges.splice(i, 1);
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
  const alarmed = agent => alarms.length > 0 || !!agent.fx || !!agent.fz;
  // An agent may press in while a surge is on or while walking back from one.
  const surging = agent => surges.length > 0 || !!agent.fx || !!agent.fz;

  // One step at clock t of an onlooker who joins surges: `at` ({ x, z, yaw, speed, travel, focus }) holds where their routine
  // puts them, and is moved to where the press has them. False when they stand where their routine puts them.
  function pressIn(agent, at, t) {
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
      const s = surges[i],
        dx = s.x - hx,
        dz = s.z - hz,
        distance = Math.sqrt(dx * dx + dz * dz);
      if (t < s.born || t >= s.until || distance >= s.reach || distance < 0.01) continue;
      // the front rank first, the press behind it a breath later, each a little apart
      if (t < s.born + Math.max(0, distance - s.stop) / pressWave + (agent.ph % 1) * 0.3) continue;
      const step = Math.min(s.depth, Math.max(0, distance - s.stop));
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
    at.speed = speed;
    at.travel = t * speed + agent.ph;
    at.focus = undefined;
    return true;
  }

  // One step of the agent at clock t: `at` ({ x, z, yaw, speed, travel, focus }) holds where the agent’s routine puts them, and is moved to where
  // their flight has them. False when they stand where their routine puts them.
  function flee(agent, at, t) {
    const hx = at.x,
      hz = at.z,
      deltaSeconds = agent.ft < 0 ? 0 : Math.min(0.1, Math.max(0, t - agent.ft));
    agent.ft = t;
    const x = hx + (agent.fx || 0),
      z = hz + (agent.fz || 0);
    let near = null,
      nd = Infinity;
    for (let i = 0; i < alarms.length; i++) {
      const alarm = alarms[i],
        ax = x - alarm.x,
        az = z - alarm.z,
        distance = Math.sqrt(ax * ax + az * az);
      if (distance < alarm.r && distance < nd) {
        nd = distance;
        near = alarm;
      }
    }
    let speed;
    if (near) {
      const away = nd < 0.01 ? agent.ph || 1 : Math.atan2(x - near.x, z - near.z),
        waveDelay = nd / Math.max(1, waveSpeed),
        sinceFront = t - near.born - waveDelay - (agent.ph % 1) * 0.24;
      if (sinceFront <= 0) {
        // Shockwave has not reached this bystander yet: keep their routine until the ripple arrives.
        const fx = agent.fx || 0,
          fz = agent.fz || 0;
        if (fx * fx + fz * fz < 4e-4) return false;
      }
      const k = sstep(0, 0.48, Math.max(0, sinceFront));
      speed = k > 0 ? go(agent, x, z, hx, hz, away, run * k * deltaSeconds, run * k) : 0;
    } else {
      const fx = agent.fx || 0,
        fz = agent.fz || 0,
        o = Math.sqrt(fx * fx + fz * fz);
      if (o < 0.02) {
        agent.fx = agent.fz = 0;
        return false;
      }
      speed = go(agent, x, z, hx, hz, Math.atan2(-agent.fx, -agent.fz), Math.min(o, walkBack * deltaSeconds), walkBack);
    }
    if (!speed && !agent.fx && !agent.fz) return false; // hemmed in away from their routine, they stand there rather than leap back to it
    at.x += agent.fx;
    at.z += agent.fz;
    at.yaw = agent.fy;
    at.speed = speed;
    at.travel = t * speed + agent.ph;
    at.focus = undefined;
    return true;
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

  return { alarms, surges, stage, raise, surge, expire, watch, watchStage, agitationAt, alarmed, surging, flee, pressIn };
}
