/**
 * Swept, seekable movement through connected cuts.
 *
 * ```js
 * const trip = createPassageTravel(route, [{ actor, from: 3 }], [{ upright: false, seconds: 2 }, { advance: 2, seconds: 3 }], { upright: true });
 * trip.seek(3.5); // at any second, forward or back
 * ```
 *
 * @level place
 * @need a file of people led through a tunnel, one behind the other
 * @module
 */
import { Vector3 } from 'three';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { createArmReach } from '../bodies/arm-reach.js';
import { createCrawlContacts } from '../walking/crawl-contacts.js';
import { placeCrawl, releaseCrawl, turnPalms } from '../people/figure-crawl.js';
import { passagePlants } from './passage-plants.js';
import { rideThroughRise, riseFromCrawl } from './passage-rise.js';
import { acrossOf } from '../bodies/body-side.js';

const RECOIL = 0.075; // metres at full scale, with palms and knees planted

// Include the furthest reach of the head and the trailing foot, not
// just the height of the shoulders at the current route station.
function traveller({ actor, from, passenger, fatigue = 0 }) {
  const scale = actor.group.scale.y,
    load = passenger?.group.scale.y ?? 0;
  if (!Number.isFinite(from + fatigue) || load > scale || actor === passenger) throw new RangeError('Invalid passage traveller');
  const breadth = Math.max(scale, actor.group.scale.x);
  const body = {
    // The passenger's boots splay wider than the bearer's elbows.
    half: (load ? 0.59 : 0.375) * breadth,
    front: (0.95 + 0.27 * (actor.headSize - 1)) * scale,
    back: load ? 1.02 * scale : 0.69 * scale,
    step: 0.17 * scale,
    turn: 0,
  };
  // Allow the bearer to sit back and swing both hands around the knees.
  const standing = load ? { ...body, half: 0.71 * breadth, back: 1.17 * scale } : body;
  const braced = { ...body, back: body.back + RECOIL * scale };
  const low = (load ? 0.91 : 0.84) * scale + load * 0.3;
  const high = (1.92 + 0.27 * (actor.headSize - 1)) * scale;
  const link = passenger && {
    host: actor,
    subject: passenger,
    fromPosition: passenger.group.position.clone(),
    fromRotation: passenger.group.quaternion.clone(),
  };
  return { actor, from, scale, load: load / scale, body, standing, braced, low, high, link, fatigue: clamp(fatigue, 0, 1), frame: {} };
}

function fits(route, members, advance, turn, upright, recoil = 0) {
  for (let i = 0; i < members.length; i++) {
    const member = members[i];
    const body = upright ? member.standing : recoil ? member.braced : member.body;
    body.turn = turn;
    const distance = member.from + advance;
    if (distance < 0 || distance > route.length || route.clearance(distance, body) < (upright ? member.high : member.low)) return false;
    if (i) {
      const prev = members[i - 1];
      const ahead = upright ? prev.standing : recoil ? prev.braced : prev.body;
      const a = route.sample(prev.from + advance, prev.frame),
        b = route.sample(distance, member.frame);
      if (prev.from <= member.from || Math.hypot(a.x - b.x, a.z - b.z) < Math.max(ahead.back + body.front, ahead.front + body.back) + 0.06)
        return false;
    }
  }
  return true;
}

// Give the first reach and final gathering step room while the body
// is still. This keeps the same four plants on either side of a pause,
// change of direction or transfer onto the feet.
function pathFor(route, member, beat, reach, fileScale) {
  const arc = Math.abs(beat.advance) + Math.abs(beat.turn) * 0.63 * member.scale;
  // Use the same run-in for everyone moving along the bed. On a pivot
  // the arc and its run-in both scale with the figure's reach.
  const pad = 0.15 * (beat.advance ? fileScale : member.scale);
  const length = arc + 2 * pad;
  function sample(d, out) {
    const t = arc ? clamp((d - pad) / arc, 0, 1) : 0;
    route.sample(member.from + beat.start + beat.advance * t, out);
    out.yaw += beat.heading + beat.turn * t;
  }
  const fit = passagePlants(route.groundAt, member.scale);
  const contacts = createCrawlContacts(sample, length, member.scale, { stride: 0.285, fit, mirror: acrossOf(member.actor) });
  let brace;
  if (member.link && beat.up !== beat.rise) {
    brace = {};
    sample(0, brace);
    const sin = Math.sin(brace.yaw),
      cos = Math.cos(brace.yaw),
      out = acrossOf(member.actor) * 0.29;
    brace.x += (out * cos + 0.12 * sin) * member.scale;
    brace.z += (0.12 * cos - out * sin) * member.scale;
    fit(true, brace);
  }
  const initial = member.fatigue;
  const target = beat.fatigue ?? initial;
  member.fatigue = target;
  function place(t, rise) {
    const a = member.actor,
      frame = member.frame;
    const distance = arc ? length * t : 0;
    sample(distance, frame);
    a.x = a.px = frame.x;
    a.z = a.pz = frame.z;
    a.y = frame.ground;
    a.yaw = frame.yaw;
    contacts.update(distance);
    // A stationary hand bears weight too.
    const settle = sstep(0, pad * 0.5, Math.min(distance, length - distance));
    for (let i = 0; i < 2; i++) {
      const hand = contacts.hands[i],
        knee = contacts.knees[i];
      hand.weight = lerp(1, hand.weight, settle);
      knee.weight = lerp(1, knee.weight, settle);
    }
    a.foreL.quaternion.identity();
    a.foreR.quaternion.identity();
    // Yield quickly into the elbows, then take the weight back slowly.
    // Solve the limbs from the displaced hips so the contacts stay planted.
    const shock = beat.recoil * sstep(0, 0.21, t) * (1 - sstep(0.32, 1, t));
    const tired = lerp(initial, target, sstep(0, 1, t));
    placeCrawl(a, contacts, route.groundAt, -RECOIL * shock, lerp(tired, 1, 0.65 * shock));
    if (rise) riseFromCrawl(a, contacts, route.groundAt, rise, member.load, brace);
    if (member.link) rideThroughRise(member.link, reach, rise);
    turnPalms(a);
  }
  return place;
}

/**
 * @typedef {object} PassageTraveller
 * @property {object} actor Assembled human figure in the route's coordinate system.
 * @property {number} from Initial hip station (metres), leaving room behind the boots.
 * @property {object} [passenger] Smaller or equal-sized human clinging to the back.
 * @property {number} [fatigue] 0–1, lowers the shoulders and gaze.
 *
 * @typedef {object} PassageBeat
 * @property {number} [advance] Signed metres along the route. Negative to back out.
 * @property {number} [turn] Signed radians to pivot on the spot.
 * @property {boolean} [upright] Stand up or lower to all fours at rest.
 * @property {number} [fatigue] Target fatigue for the file (0–1), eased over this beat and held until changed.
 * @property {number} [recoil] Strength (0–1) of a braced recoil during a stationary hold on all fours.
 * @property {number} [seconds] Duration. On its own, hold still.
 *
 * Compile one traveller or a file, front to back, over the same route.
 * Start on all fours unless upright. Give one action per beat and lower
 * before moving. Every member stops at the first obstruction. A blocked
 * rise leaves everyone low. Follow a stop with a retreat or a turn.
 * Call seek(seconds) after ordinary poses. It owns both bodies through
 * the transfer. The returned beat has the actual advance, turn, end time
 * and blocked flag. Seek zero to reset. Call release() before the next
 * ordinary pose to return control at the current hip position. Place
 * any passenger on a suitable support. Build once outside playback.
 * @param {ReturnType<import('./passage-route.js').createPassageRoute>} route
 * @param {PassageTraveller[]} file
 * @param {PassageBeat[]} script
 * @param {{upright?:boolean}} [options]
 */
export function createPassageTravel(route, file, script, { upright = false } = {}) {
  const members = file.map(traveller),
    hip = new Vector3();
  let distance = 0,
    heading = 0,
    duration = 0;
  if (!members.length || !script.length || !fits(route, members, 0, 0, upright)) throw new RangeError('No room to start passage travel');
  const fileScale = Math.max(...members.map(m => m.scale));
  const reach = members.some(m => m.link) && createArmReach({ elbowDirection: [0.6, 1, -0.2], minBend: -2.72, maxBend: -0.01 });
  const beats = [],
    paths = [];
  for (const cue of script) {
    const { advance = 0, turn = 0, recoil = 0, fatigue } = cue;
    if (![recoil, fatigue ?? 0].every(x => Number.isFinite(x) && x >= 0 && x <= 1))
      throw new RangeError('Expected fatigue and recoil in [0, 1]');
    if (recoil && (advance || turn || upright || cue.upright)) throw new RangeError('Brace on all fours before recoiling');
    if (!Number.isFinite(advance + turn) || (advance && turn) || ((advance || turn) && (upright || cue.upright != null)))
      throw new RangeError('Lower before travelling and pivot separately');
    const steps = Math.max(1, Math.ceil(Math.abs(advance) / 0.04), Math.ceil(Math.abs(turn) / 0.04));
    let safe = 0;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!fits(route, members, distance + advance * t, heading + turn * t, cue.upright ?? upright, recoil)) break;
      safe = t;
    }
    const stand = safe === 1 ? (cue.upright ?? upright) : upright;
    const seconds = cue.seconds ?? (advance ? Math.abs(advance) / 0.42 + 0.6 : turn ? Math.abs(turn) / 0.76 + 0.6 : 1.9);
    if (!(seconds > 0 && Number.isFinite(seconds))) throw new RangeError('Invalid passage duration');
    const beat = {
      start: distance,
      heading,
      advance: advance * safe,
      turn: turn * safe,
      fatigue,
      recoil: safe * recoil,
      blocked: safe < 1,
      from: duration,
      end: duration + seconds,
      up: +upright,
      rise: +stand,
    };
    beats.push(beat);
    paths.push(members.map(m => pathFor(route, m, beat, reach, fileScale)));
    distance += beat.advance;
    heading += beat.turn;
    upright = stand;
    duration = beat.end;
  }
  function seek(seconds) {
    let i = 0;
    while (i < beats.length - 1 && seconds >= beats[i].end) i++;
    const beat = beats[i],
      t = clamp((seconds - beat.from) / (beat.end - beat.from), 0, 1);
    const rise = lerp(beat.up, beat.rise, t);
    for (let j = 0; j < members.length; j++) paths[i][j](t, rise);
    return beat;
  }
  function release() {
    for (let i = 0; i < members.length; i++) {
      const { actor, link } = members[i];
      actor.pelvis.getWorldPosition(hip);
      actor.x = actor.px = hip.x;
      actor.z = actor.pz = hip.z;
      actor.y = route.groundAt(hip.x, hip.z);
      releaseCrawl(actor);
      if (link) releaseCrawl(link.subject);
    }
  }
  return { beats, duration, seek, release };
}
