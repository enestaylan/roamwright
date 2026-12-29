/**
 * How the people of a crowd share a street: they step round one another and round the visitor instead of through them, look at
 * whoever comes near, and beasts at graze lift their heads as someone walks up and give way. Those who go together (crowd-companions.js) keep
 * their places beside each other as they do, and look at one another now and then.
 *
 * A routine (crowd-routine.js) places a walker by the clock alone and knows nobody else. This lays a small sidestep and a turn of
 * the head over it, for the people near the eye only. Each looks at where the others stood on the last step, so the order they are
 * moved in does not matter, and nothing is allocated as it runs.
 *
 * ```js
 * const company = createCrowdCompany();
 * company.begin(seconds, dt, eye.x, eye.z, true); // each frame, before its people are placed
 * ```
 *
 * @level place
 * @need a crowd that makes way for the visitor and looks up as he passes
 * @module
 */
import { sineHash } from '../../math/numbers/random.js';
import { cycleDelta } from '../../math/numbers/periodic.js';
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';

const REACH = 24, // metres from the eye within which people mind one another
  CAPACITY = 160,
  CLEAR = 0.68, //    how far apart two people's middles pass
  AHEAD = 3.4, //     how far ahead a walker sees someone in the way, and by how near they have stepped quite aside
  FARTHER = 2.4, //   and how much farther ahead for each metre more they must go round than ROUND
  ROUND = 0.62,
  BESIDE = 0.95,
  ASIDE_MOST = 1.35, // the farthest anyone goes round: a knot of people
  IN_THE_WAY = 24, // the most people a walker weighs at once
  TO_THE_RIGHT = 0.44, // how much farther someone goes to keep to the right, or to go on the way they have begun
  ASIDE_EASE = 3, //  how fast a sidestep is taken up (a second) and the most it moves (metres a second)
  ASIDE_SPEED = 0.62,
  TOGETHER = 0.52, //   the least room between two who go together, as one gives way, and the room they then make for that one
  EASY = 0.66,
  EYE_LEVEL = 1.62;
const SIGHT = AHEAD + FARTHER * (ASIDE_MOST - ROUND); // metres ahead at which someone in the way is seen
const HEED = {
  visitor: 5.5, //    metres within which someone may look at the visitor, and at one passing by
  passer: 3.4,
  wing: 26, //        metres on the level within which a great bird that goes over low is looked up at
  behind: 1.95, //    how far round (radians) anyone turns to look
  first: [1.3, 1.7], // seconds the first look at a newcomer lasts, at least, and how much longer it may
  again: 25, //       seconds after which the visitor is a newcomer once more
  slot: [2.6, 2.8], // then each looks up now and then: how long they make up their mind for,
  often: [0.24, 0.42, 0.4], // and how often they choose to look at the visitor, at a passer and at one they go with
  ease: 5,
  turn: 8,
};
const WARY = { from: 6.5, full: 3.4, up: 2.6, down: 0.5, rise: 2.4 }; // metres at which a beast at graze lifts its head, and how fast it does and forgets

// How a beast at graze gives way: metres within which it does, the most it goes, how it eases into that, its pace as it goes and as it comes back,
// the seconds it stays there after, the last few centimetres over which it takes no step, and the metres it keeps from the next beast as it goes
const GIVE = { within: 7, most: 2.1, ease: 1.6, pace: 1.3, home: 0.6, stay: 7, shuffle: 0.12, room: 2.4 };
// and from one who comes on faster than people walk it takes fright: by the pace of a run or a horse it keeps so much farther off, and goes faster
const FRIGHT = { from: 2.2, full: 6, within: 15, most: 4, pace: 2.6, up: 5, down: 0.4, leap: 40 };

// What people may do as they walk and still step round others: a drover at the plough or one in a fight goes straight on.
const steps = role => role === undefined || role === 'walk' || role === 'carry' || role === 'talk' || role === 'wait';

/**
 * @param {object} [options]
 * @param {(x: number, z: number) => boolean} [options.isBlocked] Whether a wall or a post stands at a place, so that no one steps aside into it.
 * @returns {{
 *   begin: (t: number, dt: number, x: number, z: number, visitor: boolean, above?: number) => void,
 *   meet: (g: object, at: object, snap: boolean, driven?: boolean) => void,
 *   graze: (g: object, at: object, size?: number) => void,
 * }} `begin` opens a step at a clock: where the eye is, and whether it is a visitor on foot whom people can see (not a film's
 *   camera, nor one in the air); `above` are the metres over the ground of one who goes over as a bird, whom they look up at, 0 for none. `meet` moves a member's place `at` ({ x, z, yaw, speed }) aside of whoever is in their way and
 *   leaves there where they look: `heed` (0 to 1), `heedYaw` and `heedPitch` from where they face; one an alarm or a
 *   surge drives (`driven`) minds nobody. `graze` lets a beast's lowered
 *   head (`at.head`) come up, and walks it out of the way of the visitor and of whoever goes by, and back.
 */
export function createCrowdCompany({ isBlocked = () => false } = {}) {
  // Where everyone near stood: the last step's, which this step reads, and this step's, which the next will.
  const list = () => ({ n: 0, who: new Array(CAPACITY).fill(null), at: new Float64Array(CAPACITY * 5) });
  let last = list(),
    now = list(),
    t = 0,
    dt = 0,
    eyeX = 0,
    eyeZ = 0,
    visitor = false,
    wing = 0, // metres over the ground of a visitor who flies as a bird
    rush = 0; // how much of a fright the visitor's own pace gives, 0 to 1

  function begin(clock, step, x, z, seen, above = 0) {
    const was = last;
    last = now;
    now = was;
    now.n = 0;
    t = clock;
    dt = step;
    const pace = seen && visitor && dt > 0 ? Math.hypot(x - eyeX, z - eyeZ) / dt : 0,
      fright = pace < FRIGHT.leap ? sstep(FRIGHT.from, FRIGHT.full, pace) : 0; // one set down elsewhere has not run there
    rush += (fright - rush) * (1 - Math.exp(-(fright > rush ? FRIGHT.up : FRIGHT.down) * dt));
    eyeX = x;
    eyeZ = z;
    visitor = seen;
    wing = above;
  }

  function note(who, x, z, vx, vz, yields) {
    if (now.n >= CAPACITY) return;
    const offset = now.n * 5;
    now.who[now.n++] = who;
    now.at[offset] = x;
    now.at[offset + 1] = z;
    now.at[offset + 2] = vx;
    now.at[offset + 3] = vz;
    now.at[offset + 4] = yields;
  }

  // Those in a walker's way: how far ahead of them each is and how far to their right, and how much of the way each makes.
  const crossed = new Float64Array(IN_THE_WAY * 3);
  let crossing = 0,
    clear = CLEAR; // what the one who is moved now keeps from others: their own, or anybody's
  function noteCrossing(ahead, side, closing, yields) {
    if (Math.abs(side) > ASIDE_MOST + clear || ahead < -0.4 || ahead > SIGHT) return;
    if ((ahead > BESIDE && closing < 0.12) || crossing >= IN_THE_WAY) return;
    crossed[crossing * 3] = ahead;
    crossed[crossing * 3 + 1] = side;
    crossed[crossing * 3 + 2] = yields;
    crossing++;
  }

  // The nearest place to their own line, going `way` (1: right, -1: left), at which a walker passes clear of everyone.
  function roundAll(way) {
    let place = 0;
    for (let again = 0; again <= crossing; again++) {
      const was = place;
      for (let i = 0; i < crossing; i++) {
        const side = crossed[i * 3 + 1];
        if (Math.abs(place - side) < clear - 1e-6) place = side + way * clear;
      }
      if (place === was) break;
    }
    return place;
  }

  // How far to the right (negative: to the left) of their own line a walker is to be now, to go round everyone in their way on one side.
  function passing(was) {
    if (!crossing) return 0;
    const right = roundAll(1),
      left = -roundAll(-1);
    if (right <= 0 && left <= 0) return 0;
    // two who meet head on both keep to the right; one who has begun to step aside goes on the same way
    const goesRight = was < -0.03 ? right + TO_THE_RIGHT < left : right - TO_THE_RIGHT < left,
      far = Math.min(goesRight ? right : left, ASIDE_MOST),
      from = AHEAD + FARTHER * Math.max(0, far - ROUND);
    let near = 0,
      makes = 0;
    for (let i = 0; i < crossing; i++) {
      const side = crossed[i * 3 + 1] * (goesRight ? 1 : -1);
      if (side <= -clear || side >= far + clear) continue;
      const share = 1 - sstep(BESIDE, from, crossed[i * 3]);
      if (share > near) near = share;
      makes = Math.max(makes, crossed[i * 3 + 2]);
    }
    return (goesRight ? far : -far) * near * makes;
  }

  function meet(person, at, snap, driven = false) {
    at.heed = 0;
    const ex = eyeX - at.x,
      ez = eyeZ - at.z,
      eye2 = ex * ex + ez * ez;
    if (driven || eye2 > REACH * REACH) {
      person.asideX = person.asideZ = person.heed = 0;
      return;
    }
    const fx = Math.sin(at.yaw),
      fz = Math.cos(at.yaw),
      rx = -fz, // their right hand
      rz = fx,
      free =
        at.speed > 0.3 &&
        !(person.steady || person.held || person.r || person.mounted || person.fall || person.press) &&
        steps(person.role) &&
        (person.ground === undefined || person.onGround === true),
      was = (person.asideX || 0) * rx + (person.asideZ || 0) * rz;
    crossing = 0;
    clear = person.apart || CLEAR;
    const seen2 = SIGHT * SIGHT + (ASIDE_MOST + clear) * (ASIDE_MOST + clear);
    let near = HEED.passer * HEED.passer,
      lookX = 0,
      lookZ = 0,
      passer = false,
      leftMost = -Infinity, // how far to either side a companion lets them go
      rightMost = Infinity,
      friend = Infinity,
      friendX = 0,
      friendZ = 0;
    for (let i = 0; i < last.n; i++) {
      if (last.who[i] === person) continue;
      const offset = i * 5,
        dx = last.at[offset] - at.x,
        dz = last.at[offset + 1] - at.z,
        apart2 = dx * dx + dz * dz;
      if (apart2 > seen2) continue;
      const ahead = dx * fx + dz * fz;
      if (person.group && last.who[i].group === person.group) {
        const side = dx * rx + dz * rz;
        if (Math.abs(ahead) < TOGETHER) {
          if (side > 0) rightMost = Math.min(rightMost, side - TOGETHER);
          else leftMost = Math.max(leftMost, side + TOGETHER);
        }
        if (apart2 < friend && ahead > -0.6) {
          friend = apart2;
          friendX = dx;
          friendZ = dz;
        }
        continue;
      }
      if (free) {
        // of two who both give way, each makes three parts in four of it
        noteCrossing(
          ahead,
          dx * rx + dz * rz,
          at.speed - last.at[offset + 2] * fx - last.at[offset + 3] * fz,
          last.at[offset + 4] ? 0.75 : 1,
        );
      }
      if (apart2 < near && ahead > 0 && last.at[offset + 2] * dx + last.at[offset + 3] * dz < -0.1) {
        near = apart2; // someone walking toward them
        lookX = dx;
        lookZ = dz;
        passer = true;
      }
    }
    if (visitor && free) noteCrossing(ex * fx + ez * fz, ex * rx + ez * rz, 1, 1);
    let want = passing(was);
    // one who must step aside goes no farther than their companion there lets them, who in turn makes room
    const spare = EASY - TOGETHER;
    if (want > 0) want = Math.max(Math.min(want, Math.max(0, rightMost)), leftMost + spare);
    else if (want < 0) want = Math.min(Math.max(want, Math.min(0, leftMost)), rightMost - spare);
    else if (leftMost + spare > 0) want = leftMost + spare;
    else if (rightMost - spare < 0) want = rightMost - spare;
    step(person, at, clamp(want, -ASIDE_MOST, ASIDE_MOST), rx, rz, free, snap);
    if (!passer && friend < Infinity && at.speed > 0.3) {
      lookX = friendX;
      lookZ = friendZ;
    }
    regard(person, at, Math.sqrt(eye2), ex, ez, passer, lookX, lookZ, snap);
    note(person, at.x, at.z, fx * at.speed, fz * at.speed, free ? 1 : 0);
  }

  // Takes up the sidestep, or lets it go; one who stands keeps the place they stopped at, or their feet would slide.
  function step(person, at, want, rx, rz, free, snap) {
    let x = person.asideX || 0,
      z = person.asideZ || 0;
    if (free) {
      if (want !== 0 && isBlocked(at.x + rx * want, at.z + rz * want)) want = 0;
      const gx = rx * want - x,
        gz = rz * want - z,
        gap = Math.hypot(gx, gz),
        go = snap ? gap : Math.min(gap * ASIDE_EASE, ASIDE_SPEED) * dt;
      if (gap > 1e-4) {
        const k = Math.min(1, go / gap);
        x += gx * k;
        z += gz * k;
        // the body turns a little into the step
        if (!snap && dt > 0) {
          const across = ((gx * rx + gz * rz) * k) / dt / Math.max(0.6, at.speed);
          at.yaw -= 0.8 * Math.atan(across);
          at.step *= Math.hypot(1, across); // and the feet reach as far as the slanting way goes
        }
      }
    } else if (snap) x = z = 0;
    person.asideX = x;
    person.asideZ = z;
    at.x += x;
    at.z += z;
  }

  function regard(person, at, eye, ex, ez, passer, lookX, lookZ, snap) {
    const own = sineHash(person.ph, 3),
      slot = Math.floor((t + person.ph * 7.1) / (HEED.slot[0] + HEED.slot[1] * own)),
      mood = sineHash(slot, person.ph);
    let x = 0,
      z = 0,
      pitch = 0,
      on = false;
    if (visitor && eye < HEED.visitor && eye > 0.3) {
      const round = Math.abs(cycleDelta(at.yaw, Math.atan2(ex, ez), TAU));
      if (!(t - person.metAt < HEED.again) && round < 1.5) person.metAt = t + 0.5 * own;
      const since = t - person.metAt;
      if (round < HEED.behind && ((since >= 0 && since < HEED.first[0] + HEED.first[1] * own) || mood < HEED.often[0])) {
        on = true;
        x = ex;
        z = ez;
        pitch = clamp((EYE_LEVEL * (person.s || 1) - EYE_LEVEL) / Math.max(1, eye), -0.3, 0.2);
      }
    }
    if (wing > 0 && eye < HEED.wing) {
      const round = Math.abs(cycleDelta(at.yaw, Math.atan2(ex, ez), TAU));
      if (round < HEED.behind && mood < HEED.often[1]) {
        on = true;
        x = ex;
        z = ez;
        pitch = -Math.atan2(Math.max(0, wing - EYE_LEVEL), eye);
      }
    }
    if (!on && (lookX !== 0 || lookZ !== 0) && mood > 1 - HEED.often[passer ? 1 : 2]) {
      on = true;
      x = lookX;
      z = lookZ;
    }
    const heed = person.heed || 0;
    if (on) {
      const turn = clamp(cycleDelta(at.yaw, Math.atan2(x, z), TAU), -HEED.behind, HEED.behind);
      if (heed < 0.02 || snap) {
        person.heedYaw = turn;
        person.heedPitch = pitch;
      } else {
        const k = 1 - Math.exp(-HEED.turn * dt);
        person.heedYaw = lerp(person.heedYaw, turn, k);
        person.heedPitch = lerp(person.heedPitch, pitch, k);
      }
    }
    person.heed = snap ? (on ? 1 : 0) : heed + ((on ? 1 : 0) - heed) * (1 - Math.exp(-HEED.ease * dt));
    if (person.heed < 0.004) return;
    at.heed = person.heed;
    at.heedYaw = person.heedYaw;
    at.heedPitch = person.heedPitch;
  }

  // How far a beast is to be from its place, out of the way of the visitor and of whoever goes by: nearest to them the farthest, and less and
  // less the farther off, so that those behind make room for those before them.
  const from = { x: 0, z: 0, fright: 0 };
  function shy(dx, dz, fright) {
    const distance = Math.hypot(dx, dz),
      within = lerp(GIVE.within, FRIGHT.within, fright);
    if (distance >= within) return;
    from.fright = Math.max(from.fright, fright);
    const far = lerp(GIVE.most, FRIGHT.most, fright) * (1 - distance / within) ** 2,
      k = distance > 1e-3 ? far / distance : 0;
    from.x += dx * k;
    from.z += dz * k;
  }

  function graze(beast, at, size = 1) {
    const eye = Math.hypot(eyeX - at.x, eyeZ - at.z),
      aside = Boolean(beast.asideX || beast.asideZ);
    if (eye > REACH && !aside) return;
    note(beast, at.x + (beast.asideX || 0), at.z + (beast.asideZ || 0), 0, 0, 0);
    const scared = visitor ? sstep(lerp(WARY.from, FRIGHT.within, rush), lerp(WARY.full, 0.6 * FRIGHT.within, rush), eye - 0.5 * size) : 0,
      wary = beast.wary || 0;
    beast.wary = wary + (scared - wary) * (1 - Math.exp(-(scared > wary ? WARY.up : WARY.down) * dt));
    // one that lies stays down till someone is all but upon it
    if (at.head > 0 && (!at.rest || eye < WARY.rise + size)) at.head *= 1 - beast.wary;
    from.x = from.z = from.fright = 0;
    if (visitor) shy(at.x - eyeX, at.z - eyeZ, rush);
    for (let i = 0; i < last.n; i++) {
      const o = i * 5;
      if (last.at[o + 2] || last.at[o + 3])
        shy(at.x - last.at[o], at.z - last.at[o + 1], sstep(FRIGHT.from, FRIGHT.full, Math.hypot(last.at[o + 2], last.at[o + 3])));
    }
    const lies = at.rest && at.head > 0.3;
    if ((from.x || from.z) && !lies) beast.asideTill = t + GIVE.stay;
    else if (!aside) return;
    give(beast, at, lies, size);
  }

  // Puts a beast where its giving way has brought it.
  function settle(person, at) {
    at.travel += person.asideWent || 0;
    at.x += person.asideX || 0;
    at.z += person.asideZ || 0;
  }

  // How far the nearest of the others stood from a place, squared.
  function nearest(person, x, z) {
    let near = Infinity;
    for (let i = 0; i < last.n; i++)
      if (last.who[i] !== person) near = Math.min(near, (x - last.at[i * 5]) ** 2 + (z - last.at[i * 5 + 1]) ** 2);
    return near;
  }

  // Walks a beast out of the way and, when whoever it was has been gone a while, back to its place.
  function give(beast, at, lies, size) {
    const x = beast.asideX || 0,
      z = beast.asideZ || 0,
      pressed = Math.hypot(from.x, from.z) > Math.hypot(x, z),
      back = !pressed && t > (beast.asideTill || 0),
      gx = (back ? 0 : pressed ? from.x : x) - x,
      gz = (back ? 0 : pressed ? from.z : z) - z,
      gap = Math.hypot(gx, gz),
      go = lies ? 0 : Math.min(gap * GIVE.ease, back ? GIVE.home : lerp(GIVE.pace, FRIGHT.pace, from.fright)) * dt;
    const nx = at.x + x + (gx / gap) * go,
      nz = at.z + z + (gz / gap) * go;
    if (!(go > 1e-5) || isBlocked(nx, nz)) return settle(beast, at);
    const room = (GIVE.room * size) ** 2,
      was = nearest(beast, at.x + x, at.z + z),
      will = nearest(beast, nx, nz);
    if (back || will >= room || will >= was) {
      const k = gap < 0.01 ? 1 : Math.min(1, go / gap);
      beast.asideX = x + gx * k;
      beast.asideZ = z + gz * k;
      beast.asideWent = (beast.asideWent || 0) + gap * k;
      if (dt > 0 && go / dt > at.speed && gap > GIVE.shuffle) {
        at.speed = go / dt;
        at.left = Infinity;
        if (was > room) at.yaw = Math.atan2(gx, gz); // with one close beside it, it sidesteps: turning, it would swing into it
        at.head = 0;
      }
    }
    settle(beast, at);
  }

  return { begin, meet, graze };
}

/**
 * Turns a posed head, and the chest a little with it, to where its owner looks (`at.heed`, `at.heedYaw`, `at.heedPitch`): the
 * bones of a crowd hang in a mirrored frame (body-side.js), where a turn goes the other way.
 * @param {object} chest The chest's bone.
 * @param {object} head The head's bone.
 * @param {object} at What `meet` left.
 */
export function turnToRegard(chest, head, at) {
  const heed = at.heed;
  if (!(heed > 0)) return;
  const yaw = -at.heedYaw,
    body = clamp(yaw * 0.24, -0.34, 0.34) * heed;
  chest.rotation.y += body;
  head.rotation.y = lerp(head.rotation.y, clamp(yaw - body, -1.05, 1.05), heed);
  head.rotation.x = lerp(head.rotation.x, clamp(at.heedPitch, -0.75, 0.35), 0.8 * heed);
}
