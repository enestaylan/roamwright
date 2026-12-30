/**
 * How a flock flies, bird by bird, about a place it is given anew each frame: gulls and crows wheel, each on a round of its own, beating a while and gliding a while; vultures ride
 * the air on held wings and seldom beat them; pigeons and starlings keep together and turn as one. Birds with a perch each leave it one after another when the visitor comes near, and
 * come back when it is quiet. Arithmetic only, with nothing allocated in a frame.
 *
 * ```js
 * const flock = createBirdFlight({ count: 12, kind: birdKind('raven'), size: 1, random: mulberry32(4), perches: [[4, 6, 0], [6, 6, 1]] });
 * ```
 *
 * @level place
 * @need gulls over a harbour or crows over a field that come down on the roofs
 * @module
 */

import { lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { birdFrame } from '../../geometry/animals/bird-frame.js';
import { wingbeat } from '../../geometry/animals/bird-kinds.js';
import { landSeconds, riseSeconds } from './bird-gaits.js';
import { stand, standing, turned } from './bird-ground.js';
import { ROW } from './bird-rows.js';
import { GRAVITY } from '../physics/free-fall.js';

const MAX_BANK = 0.85, // radians
  BOB = 9, // metres a bird rises and falls above and below its own height in the flock, at most
  BOB_SHARE = 3, // and at most this many times the flock's height, so that a flock gathered low stays off the ground
  BOB_RATE = 0.3, // radians a second of that rise and fall
  JOIN = 4.5, // seconds from a perch to its place in the flock, and as many back
  QUIET = [9, 26], // seconds a bird stays in the air once it has been put up
  TAKES_WING = [0.12, 1.3], // seconds after a sudden noise in which a bird that stands goes up, at the least and how much longer at the most
  WAVE = 5, // metres a second at which a flock's alarm runs from bird to bird
  HEARD = 25, // and metres it carries
  FEARS = [16, 14]; // metres from a bird of prey at which those on the wing turn off, and those that stand go up

/** Metres a bird on the wing goes out of its way, at the most, before a bird of prey. */
export const STRAYS = 11;

const PERCHED = 0,
  RISING = 1,
  FLYING = 2,
  LANDING = 3;

const from = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z),
  hunted = (bird, hunter) => !!hunter && from(hunter, bird.perch) < FEARS[1];
const place = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, bank: 0, from: 0, to: 0, mix: 0 };

/**
 * A flock that flies about a place, and may have perches to come down on. This is arithmetic alone; the instances are drawn by whoever
 * asks for it.
 *
 * @param {object} options
 * @param {number} options.count How many birds.
 * @param {object} options.kind A row of `geometry/animals/bird-kinds.js`.
 * @param {number} options.size Times as large as the living bird.
 * @param {() => number} options.random A number from 0 to 1.
 * @param {{ x: number, y: number, z: number, yaw?: number, ground?: boolean }[]} [options.perches] A place to stand for each bird, or for the first of them. Set `ground` on the ground where a bird often pecks.
 * @param {number} [options.roostUp=9] Metres over their perches at which those that have one wheel.
 * @param {number} [options.startle=0] Metres within which somebody who comes near sends them up; 0 for never.
 * @returns {object} The `birds`, and what moves them on and reads their poses.
 */
export function createBirdFlight({ count, kind, size, random, perches = [], startle = 0, roostUp = 9 }) {
  const { habit } = kind,
    tempo = wingbeat(kind) / Math.sqrt(size), // a larger bird of one shape beats as much slower as its span's root is longer
    slow = Math.sqrt(size),
    rise = riseSeconds(kind) * slow,
    land = landSeconds(kind) * slow,
    shoulders = birdFrame(kind).stands.y * size,
    birds = [],
    crowd = kind.span * size * 2.4 * Math.cbrt(count); // how far the birds of a close flock stand from its middle
  for (let i = 0; i < count; i++)
    birds.push({
      r: 0.55 + random() * 0.9,
      h: random() * 2 - 1,
      sp: (0.05 + random() * 0.08) * (random() < 0.5 ? 1 : -1),
      ph: random() * TAU,
      a: 0, // where it is round its circle, radians
      wob: random() * TAU,
      own: 0.93 + random() * 0.14, // its own beat against its kind's
      shade: 0.9 + random() * 0.2,
      perch: perches[i] ?? null,
      state: perches[i] ? PERCHED : FLYING,
      since: 0,
      wait: Infinity, // when it leaves
      stands: perches[i] ? standing(random, perches[i].ground) : null,
      x: 0,
      y: 0,
      z: 0,
      yaw: perches[i]?.yaw ?? 0,
      ox: 0, // metres it is out of its way
      oy: 0,
      oz: 0,
      fresh: true, // not yet drawn once, so where it was is not known
    });
  // the round of the whole of a close flock
  const lead = { a: random() * TAU, ph: random() * TAU, dir: random() < 0.5 ? 1 : -1 };
  let alarm = -Infinity,
    first = true,
    last = 0;
  const at = { x: 0, y: 0, z: 0 };

  const bobOf = height => Math.min(BOB, BOB_SHARE * height);
  // where a bird of a wheeling flock is with its circle turned to `a` at the time t
  function wheel(bird, a, t, cx, cy, cz, radius, height, bob) {
    const r = radius * bird.r * (0.9 + 0.1 * Math.sin(t * 0.17 + bird.wob * 3));
    at.x = cx + Math.cos(a) * r;
    at.z = cz + Math.sin(a) * r;
    at.y = cy + bird.h * height + Math.sin(t * BOB_RATE + bird.wob) * bob;
  }
  // and of a close one, whose middle goes round and in whose midst each drifts to and fro
  function together(bird, a, t, cx, cy, cz, radius, height, bob) {
    const lag = bird.h * 0.05,
      ring = radius * (0.8 + 0.2 * Math.sin((t + lag) * 0.31 + lead.ph)),
      wide = Math.min(crowd, radius * 0.4),
      swell = 0.75 + 0.35 * Math.sin(t * 0.55 + bird.wob),
      angle = a - lag;
    at.x = cx + Math.cos(angle) * ring + Math.sin(bird.ph + t * 0.21) * wide * swell * (bird.r - 0.4);
    at.z = cz + Math.sin(angle) * ring + Math.cos(bird.ph + t * 0.17) * wide * swell * (bird.r - 0.4);
    at.y = cy + (Math.sin(t * 0.43 + lead.ph) * 0.5 + bird.h * 0.5 * swell) * height + Math.sin(t * BOB_RATE + lead.ph) * bob * 0.5;
  }
  const close = habit === 'flock',
    where = close ? together : wheel;

  // Takes a bird out of the way of one of prey, quickly, and back to its place at its ease. Gives how much it is put out, 0 to 1.
  function shy(bird, hunter, dt) {
    let [tx, ty, tz, rate] = [0, 0, 0, 0.6];
    if (hunter) {
      const dx = at.x - hunter.x,
        dy = at.y - hunter.y,
        dz = at.z - hunter.z,
        d = Math.hypot(dx, dy, dz);
      if (d < FEARS[0]) {
        const far = (STRAYS * (1 - d / FEARS[0])) / Math.max(d, 0.5);
        [tx, ty, tz, rate] = [dx * far, dy * far * 0.6, dz * far, 3.2 + bird.r];
      }
    }
    const k = 1 - Math.exp(-dt * rate);
    bird.sx = (tx - bird.ox) * rate; // metres a second
    bird.sy = (ty - bird.oy) * rate;
    bird.sz = (tz - bird.oz) * rate;
    bird.ox += (tx - bird.ox) * k;
    bird.oy += (ty - bird.oy) * k;
    bird.oz += (tz - bird.oz) * k;
    return Math.min(1, Math.hypot(bird.sx, bird.sy, bird.sz) / 4);
  }

  // how hard it beats at a time: a share of the whole stroke
  function effort(bird, t, climb) {
    const n = Math.sin(t * 0.83 * bird.own + bird.ph) * 0.55 + Math.sin(t * 0.37 + bird.wob * 2) * 0.55;
    if (habit === 'soar') return sstep(0.86, 1.02, n);
    if (close) return 1 - 0.85 * sstep(0.7, 0.9, Math.sin(t * 2.1 * bird.own + bird.ph * 5) * 0.6 + n * 0.5);
    return sstep(-0.35, 0.15, n + climb * 0.5);
  }

  return {
    birds,
    bobOf,
    /**
     * Something bursts at (x, y, z), and birds hear it `reach` metres round: those that stand there go up, most of them at once and
     * some after a moment, and those on the wing stay there for a while.
     */
    scare(x, y, z, reach) {
      for (const bird of birds) {
        if (!bird.perch || Math.hypot(bird.perch.x - x, bird.perch.y - y, bird.perch.z - z) > reach) continue;
        if (bird.state === PERCHED) bird.wait = Math.min(bird.wait, last + TAKES_WING[0] + TAKES_WING[1] * random() ** 2);
        else if (bird.state === FLYING) bird.wait = Math.max(bird.wait, last + QUIET[0]);
      }
    },
    /** Metres a bird may be from the flock's middle, along the ground, about a flock flown at `radius`. */
    wide: radius => radius * 1.45,
    /**
     * Flies them on to the time t (seconds) and gives each to `draw(i, place, shade)`: where it is, how it is turned (yaw, pitch nose up, bank its +x side up), and its two rows and
     * their mixture. `airspeed` as `createBirdFlock`'s update has it; `hunter` is where a bird of prey is, or null.
     */
    fly(cx, cy, cz, radius, height, t, airspeed, lens, draw, hunter = null) {
      const dt = first ? 0 : Math.min(0.1, Math.max(0, t - last)),
        jumped = first || t < last || t - last > 1,
        bob = bobOf(height);
      last = t;
      if (close) {
        const pace = airspeed > 0 ? airspeed / Math.max(radius * 0.8, 1) : 0.5;
        lead.a = first ? lead.ph + t * pace * lead.dir : lead.a + pace * lead.dir * dt;
        lead.turn = pace * lead.dir;
      }
      for (let i = 0; i < count; i++) {
        const bird = birds[i];
        if (bird.perch) {
          roost(bird, t, lens, jumped, hunter);
          if (bird.state === PERCHED) {
            stand(bird.stands, t);
            place.x = bird.x = bird.perch.x;
            place.y = bird.y = bird.perch.y;
            place.z = bird.z = bird.perch.z;
            place.yaw = bird.yaw = bird.perch.yaw ?? 0;
            place.pitch = place.bank = 0;
            place.from = bird.stands.from;
            place.to = bird.stands.to;
            place.mix = turned(bird.stands, t);
            draw(i, place, bird.shade);
            continue;
          }
        }
        const dir = bird.sp > 0 ? 1 : -1,
          pace = 0.8 + (Math.abs(bird.sp) - 0.05) * 5, // 0.8 to 1.2: some birds fly a little faster than others
          ring = radius * bird.r,
          // one that has a perch wheels over it
          mx = bird.perch ? bird.perch.x : cx,
          my = bird.perch ? bird.perch.y + roostUp : cy,
          mz = bird.perch ? bird.perch.z : cz,
          turn = close ? lead.turn : airspeed > 0 ? (dir * airspeed * pace) / Math.max(ring, 1) : bird.sp * 6; // radians a second round the circle
        bird.a = close ? lead.a : first ? bird.ph + t * turn : bird.a + turn * dt;
        where(bird, bird.a + turn * 0.1, t + 0.1, mx, my, mz, radius, height, bob);
        const ax = at.x,
          ay = at.y,
          az = at.z;
        where(bird, bird.a, t, mx, my, mz, radius, height, bob);
        let vx = (ax - at.x) * 10,
          vy = (ay - at.y) * 10,
          vz = (az - at.z) * 10;
        const put = shy(bird, hunter, dt),
          beat = Math.max(put, effort(bird, t, vy));
        vx += bird.sx;
        vy += bird.sy;
        vz += bird.sz;
        place.x = at.x + bird.ox;
        place.y = at.y + bird.oy;
        place.z = at.z + bird.oz;
        place.from = ROW.flap + ((((t * tempo * bird.own + bird.ph) % 1) + 1) % 1) * ROW.flaps;
        place.to = ROW.glide + (habit === 'soar' ? 1 : 0.5 - 0.5 * Math.min(1, Math.max(-1, -vy)));
        place.mix = 1 - beat;
        let banks = 1;
        if (bird.state === RISING || bird.state === LANDING) {
          banks = join(bird, t, dt, vx, vy, vz);
          vx = bird.vx;
          vy = bird.vy;
          vz = bird.vz;
        }
        const speed = Math.hypot(vx, vz);
        if (speed > 0.05) bird.yaw = Math.atan2(vx, vz);
        place.yaw = bird.yaw;
        place.pitch = bird.state === FLYING ? Math.atan2(vy, Math.max(speed, 1)) * 0.8 : 0;
        place.bank = Math.min(MAX_BANK, Math.atan((speed * Math.abs(turn)) / GRAVITY)) * Math.sign(turn) * banks;
        bird.x = place.x;
        bird.y = place.y;
        bird.z = place.z;
        draw(i, place, bird.shade);
      }
      first = false;
    },
  };

  function roost(bird, t, lens, jumped, hunter) {
    if (jumped && bird.state !== PERCHED) {
      bird.state = PERCHED;
      bird.wait = Infinity;
    }
    if (bird.state === PERCHED) {
      if (startle > 0 && bird.wait === Infinity) {
        if ((from(lens, bird.perch) < startle || hunted(bird, hunter)) && t - alarm > JOIN) {
          // the first to see him; the rest take it from their neighbours
          alarm = t;
          for (const o of birds)
            if (o.perch && o.state === PERCHED && Math.hypot(o.perch.x - bird.perch.x, o.perch.z - bird.perch.z) < HEARD)
              o.wait = t + Math.hypot(o.perch.x - bird.perch.x, o.perch.z - bird.perch.z) / WAVE + random() * 2.4;
        }
      }
      if (t >= bird.wait) {
        bird.state = RISING;
        bird.since = t;
      }
    } else if (bird.state === RISING) {
      if (t - bird.since > JOIN) {
        bird.state = FLYING;
        bird.wait = t + lerp(QUIET[0], QUIET[1], random());
      }
    } else if (bird.state === FLYING) {
      if (t > bird.wait) {
        if (from(lens, bird.perch) < startle * 1.3 || hunted(bird, hunter)) bird.wait = t + 3 + 5 * random();
        else {
          bird.state = LANDING;
          bird.since = t;
        }
      }
    } else if (t - bird.since > JOIN) {
      bird.state = PERCHED;
      bird.wait = Infinity;
    }
  }

  // Between its perch and its place in the flock, in `place`. Gives how far it banks as the flock does.
  function join(bird, t, dt, vx, vy, vz) {
    const perch = bird.perch,
      since = t - bird.since,
      yaw = perch.yaw ?? 0,
      up = shoulders; // its shoulders over its feet
    let k, x, y, z;
    if (bird.state === RISING) {
      // off the perch the way it faced, climbing
      const go = Math.max(0, since - rise * 0.14),
        out = kind.air * 0.45 * go * go * (1 / (1 + 0.25 * go));
      x = perch.x + Math.sin(yaw) * out;
      z = perch.z + Math.cos(yaw) * out;
      y = perch.y + up + 1.6 * slow * go;
      k = sstep(rise * 0.8, JOIN, since);
      if (since < rise) {
        place.from = ROW.rise + (since / rise) * ROW.rises;
        place.to = place.from;
        place.mix = 0;
      }
    } else {
      // along a slope down to it, slower and slower, and a little up at the last
      const left = Math.max(0, JOIN - since),
        out = kind.air * 0.42 * left * (left / (left + 1.1));
      x = perch.x - Math.sin(yaw) * out;
      z = perch.z - Math.cos(yaw) * out;
      y = perch.y + up + 0.32 * out - 0.35 * up * Math.sin(Math.min(1, left / 0.9) * Math.PI);
      k = 1 - sstep(0, JOIN - land * 1.2, since);
      if (left < land) {
        place.from = ROW.land + (1 - left / land) * ROW.lands;
        place.to = place.from;
        place.mix = 0;
      }
    }
    x = lerp(x, place.x, k);
    y = lerp(y, place.y, k);
    z = lerp(z, place.z, k);
    const step = dt > 0 ? 1 / dt : 0;
    bird.vx = (x - bird.x) * step;
    bird.vy = (y - bird.y) * step;
    bird.vz = (z - bird.z) * step;
    // while it stands still over its perch it faces as the perch does
    if (Math.hypot(bird.vx, bird.vz) < 0.4 || dt === 0) {
      bird.vx = Math.sin(yaw) * 0.1;
      bird.vz = Math.cos(yaw) * 0.1;
      bird.vy = 0;
    }
    place.x = x;
    place.y = y;
    place.z = z;
    return k;
  }
}
