/**
 * Gaze: where people's heads turn. In a scene everyone looks at whoever last spoke, moved or struck (the director names them
 * with `heed`), and that person looks at whoever held the stage before, or at the nearest of the others: so in a closer shot
 * the speaker looks at the one spoken to, not past the lens. Someone with nobody to watch glances about now and then, each on a
 * rhythm of their own. A script can also say what somebody looks at (`a.watch`: the moon, a coin spinning in the air). A head
 * turns as far as a neck allows; what is behind is left to the body (body-attention.js). What happens suddenly (a blow, a fall, a
 * scream, a blast: stage-reactions.js) takes the eyes for a while, of each at their own moment. Angles are radians, distances metres.
 *
 * ```js
 * const gaze = createFigureGaze();
 * ```
 *
 * @level part
 * @need people of a scene who look at whoever speaks or strikes
 * @module
 */
import { TAU, clamp } from '../../math/numbers/scalar.js';
import { createHash } from '../../math/numbers/random.js';
import { FIGURE_HEIGHT } from '../../geometry/bodies/figure-bones.js';
import { acrossOf } from '../bodies/body-side.js';
import { createStageReactions } from './stage-reactions.js';

const SIDEWAYS = 0.95, // as far as a head turns to either side, in radians
  BEHIND = 1.9, // beyond this off the facing, a thing is behind and not looked at
  UP = 0.45, // as far as a head tips up, and down
  DOWN = 0.38,
  TOO_NEAR = 1.2, // metres within which a point is not looked at (it is the looker's own place),
  FACE_TO_FACE = 0.45, //   and another person: two who stand close look at each other
  IN_EARSHOT = 14, // the one spoken to is within this many metres
  // the eyes' height as a share of the height a figure reports (geometry/bodies/figure-bones.js): 1.67 m up on its feet, 1.18 m
  // seated or kneeling, 1.05 m crouched, and 0.23 m for a body on the ground
  EYES = 1.672 / FIGURE_HEIGHT,
  EYES_SEATED = 1.178 / FIGURE_HEIGHT,
  EYES_CROUCHED = 1.045 / FIGURE_HEIGHT,
  EYES_DOWN = 0.228 / FIGURE_HEIGHT,
  GLANCE_EVERY = 3.2, // seconds between glances, at the least, and how much longer for the most placid
  GLANCE_SPREAD = 3.5,
  GLANCE = 0.55; // how far a glance goes to either side
// Nobody stares: one who speaks looks away to find the words, a listener less often. How long each turn of it is (seconds, and how
// much longer for the most placid), how long of that the eyes are away, how often by whether they speak, and how far they go.
const EYES_ALONE = 0.31; // how far the eyes go without the head (Stahl 1999, Experimental Brain Research 126, 41: 18 degrees to either side)
const AWAY = { every: 2.7, spread: 1.9, lasts: 0.95, speaking: 0.42, listening: 0.16, side: 0.42, down: 0.13 };
const watchable = (o, a) => o && o !== a && o.active && o.space === a.space;

/** The eyes' height as a share of somebody's: on their feet, and of a body on the ground. */
const EYES_AT = Object.freeze({ up: EYES, down: EYES_DOWN });

/** How far a head turns after what it looks at, in radians, and from how near it no longer does, in metres. */
const GAZE_LIMITS = Object.freeze({ sideways: SIDEWAYS, behind: BEHIND, up: UP, down: DOWN, tooNear: TOO_NEAR, faceToFace: FACE_TO_FACE });

/**
 * Whom somebody who holds the stage looks at: the one who held it before, if near, or else the nearest of the others.
 * @param {object} a - They, with `x`, `z` and `space`, as all of the others have, who bear `active` and `pose` too.
 * @param {object | null | undefined} was - Who held it before.
 * @param {Array<object>} cast - All of them.
 * @returns {object | null}
 */
function addressedOf(a, was, cast) {
  if (watchable(was, a) && Math.hypot(was.x - a.x, was.z - a.z) < IN_EARSHOT) return was;
  let best = null,
    near = IN_EARSHOT;
  for (const other of cast) {
    if (!watchable(other, a) || other.pose === 'dead') continue;
    const d = Math.hypot(other.x - a.x, other.z - a.z);
    if (d < near) {
      near = d;
      best = other;
    }
  }
  return best;
}

// When another begins to speak or act, how soon the soonest of the rest turns from the one before, how much longer the slowest takes,
// and how the rest lie between them (seconds, and a power: most are quick, a few are late).
const FOLLOWS = { soonest: 0.12, spread: 0.95, late: 2.2 };
/**
 * The gaze of a world's people: one stage, on which a scene's players watch each other.
 * @param {object} [options]
 * @param {function(number, number, number=): number} [options.hash] - A repeatable hash in [0, 1) of two integers and a seed
 *   (math/numbers/random.js createHash), which times each one's glances. Defaults to createHash(0).
 * @returns {object} gaze: the stage ({ on, at, cast, who, was, ... }, read by those who place onlookers); heed(a): actor a does
 *   something now and holds the stage; setGaze(cast, at): a scene begins with its players (and the point its camera looks at,
 *   for when nobody has acted yet), or ends (null); lookOf(a, i, t): where the head of actor a (the i-th) turns at time t
 *   (seconds) from its body's facing ({ yaw, pitch, aside, hears, handoffAge, threat, threatAge, threatYaw, bearing, sudden }, shared by
 *   every call); blast(x, y, z, reach): something bursts there, noticed that many metres round (stage-reactions.js). An actor's
 *   `x`, `y`, `z`, `yaw`, `height`, `pose`, `seed`, `inScene`, `active`, `space`, `watch`, `lookAt`, `act`, `fx_`,
 *   `falls`, `mood` and `armed` are read.
 */
function createFigureGaze({ hash = createHash() } = {}) {
  const gaze = {
    on: false, // a scene is playing
    at: null, // what its camera looks at, for when nobody has acted yet
    cast: [], // its players
    who: null, // the one who holds the stage,
    was: null, // and the one who held it before
    seq: 0, // incremented on each speaker/action handoff after the first
    seenSeq: 0,
    handoffAt: -10, // scene clock when the active speaker last changed
    scene: 0, // counts the scenes begun and ended
  };
  // where a head turns and reacts, as lookOf leaves it
  const look = {
    yaw: 0,
    pitch: 0,
    aside: 0,
    hears: 0,
    handoffAge: -1,
    threatAge: -1,
    threatYaw: 0,
    threat: 0,
    bearing: NaN,
    sudden: false,
  };
  const reactions = createStageReactions({ hash });
  let _frameTime = -1;

  // The director: actor a does something now, and holds the stage.
  function heed(a) {
    if (!a || a === gaze.who) return;
    if (gaze.who) gaze.seq++;
    gaze.was = gaze.who;
    gaze.who = a;
  }
  // A scene begins (with its players) or ends (with none).
  function setGaze(cast, at) {
    gaze.on = !!cast;
    gaze.cast = cast || [];
    gaze.at = at || null;
    gaze.who = gaze.was = null;
    gaze.seq = gaze.seenSeq = 0;
    gaze.handoffAt = -10;
    gaze.scene++;
    _frameTime = -1;
    reactions.reset();
  }

  // Tracks speaker handoff timestamps and what has suddenly begun on the stage, once per frame.
  function pollStageEvents(t) {
    if (t === _frameTime) return;
    _frameTime = t;
    if (gaze.seq !== gaze.seenSeq) {
      gaze.seenSeq = gaze.seq;
      gaze.handoffAt = t;
    }
    reactions.watch(gaze.cast, t);
  }
  // The eyes and the head leave the other's face for a moment now and then: to one side, and a little down.
  function lookAway(a, i, t) {
    const span = AWAY.every + AWAY.spread * a.seed,
      at = t / span + a.seed * 11,
      n = Math.floor(at);
    if ((at - n) * span > AWAY.lasts || hash(n, i, 41) >= (a === gaze.who ? AWAY.speaking : AWAY.listening)) return;
    const side = hash(n, i, 42) < 0.5 ? -1 : 1,
      was = look.yaw;
    look.yaw = clamp(look.yaw + side * AWAY.side * (0.6 + 0.4 * hash(n, i, 43)), -SIDEWAYS, SIDEWAYS);
    look.aside = clamp(look.yaw - was, -EYES_ALONE, EYES_ALONE);
    look.pitch = Math.max(-DOWN, look.pitch - AWAY.down);
  }
  // Where the head of actor a (the i-th) turns at time t, from its body's facing: look.yaw to the side, look.pitch up, how
  // much of it to the side is the eyes' alone (look.aside), and whether it listens to one who speaks (look.hears), the true
  // bearing of what they mind (look.bearing, in the world however far round; NaN: nothing), whether that is something sudden (look.sudden),
  // and the start it gives them (look.threat hard, look.threatAge seconds ago, from look.threatYaw).
  function lookOf(a, i, t) {
    look.yaw = look.pitch = look.aside = look.hears = look.threatYaw = look.threat = 0;
    look.handoffAge = look.threatAge = -1;
    look.bearing = NaN;
    look.sudden = false;
    if (a.pose === 'dead') return look;
    let sudden = null;
    if (a.inScene && gaze.on) {
      pollStageEvents(t);
      if (a !== gaze.who && gaze.handoffAt >= 0 && t >= gaze.handoffAt) look.handoffAge = t - gaze.handoffAt;
      // one who is in the fight, or who raises the power that bursts, does not start at it
      if (!(a.fx_ && a.fx_.busy) && a.pose !== 'cast') sudden = reactions.noticed(a, i, t);
      if (sudden && sudden.startle > 0) {
        look.threat = sudden.startle;
        look.threatAge = sudden.age;
        look.threatYaw = acrossOf(a) * sudden.bearing;
      }
      if (sudden && !sudden.holds) sudden = null;
    }
    const n = Math.floor(t / (GLANCE_EVERY + GLANCE_SPREAD * a.seed) + a.seed * 17);
    look.yaw = hash(n, i, 31) < 0.45 ? 0 : (hash(n, i, 32) - 0.5) * 2 * GLANCE;
    let x = 0,
      y = 0,
      z = 0,
      person = null, // whom they look at, if a player
      found = false,
      steady = false; // it keeps their attention, and is no passing glance: the body may follow the head there
    if (a.watch) {
      // told by the script what to look at: a person, or a point in the air
      x = a.watch.x;
      z = a.watch.z;
      y = a.watch.height ? a.watch.y + a.watch.height * EYES : a.watch.y;
      steady = !!a.watch.height; // a point in the air is for the eyes: a ring of priests round their work keeps its facing
      found = true;
    } else if (sudden && !sudden.who) {
      x = sudden.x;
      y = sudden.y;
      z = sudden.z;
      found = steady = look.sudden = true;
    } else if (a.inScene && gaze.on) {
      // Listeners linger on the previous speaker across a handoff, each as long as they do, and occasionally check back during dialogue.
      const lingerPrev =
          a !== gaze.who &&
          a !== gaze.was &&
          look.handoffAge >= 0 &&
          look.handoffAge < FOLLOWS.soonest + FOLLOWS.spread * hash(gaze.seq, i, 44) ** FOLLOWS.late &&
          watchable(gaze.was, a),
        checkOther = a !== gaze.who && (lingerPrev || (hash(n, i, 37) < 0.22 && watchable(gaze.was, a))),
        watched = sudden ? sudden.who : a === gaze.who ? addressedOf(a, gaze.was, gaze.cast) : checkOther ? gaze.was : gaze.who;
      if (watchable(watched, a)) {
        person = watched;
        look.sudden = !!sudden;
        steady = !!sudden || !checkOther;
        look.hears = a !== gaze.who && (gaze.who?.pose === 'talk' || gaze.who?.pose === 'sittalk') ? 1 : 0;
        x = watched.x;
        z = watched.z;
        const eyeShare =
          watched.pose === 'dead' || watched.pose === 'lie' || watched.pose === 'prone'
            ? EYES_DOWN
            : watched.pose === 'kneel' || watched.pose === 'sit' || watched.pose === 'sittalk'
              ? EYES_SEATED
              : watched.pose === 'crouch' || watched.pose === 'rest' || watched.pose === 'cower'
                ? EYES_CROUCHED
                : EYES;
        y = watched.y + watched.height * eyeShare;
        found = true;
      } else if (gaze.at && a !== gaze.who) {
        x = gaze.at.x;
        y = gaze.at.y;
        z = gaze.at.z;
        found = true;
      }
    } else if (a.lookAt) {
      x = a.lookAt.x;
      z = a.lookAt.z;
      y = a.lookAt.y ?? a.y + a.height * EYES;
      found = true;
    }
    if (!found) {
      look.aside = clamp(look.yaw, -EYES_ALONE, EYES_ALONE);
      return look;
    }
    const dx = x - a.x,
      dz = z - a.z,
      far = Math.hypot(dx, dz);
    if (far < (person ? FACE_TO_FACE : TOO_NEAR)) return look;
    let off = Math.atan2(dx, dz) - a.yaw;
    off -= Math.round(off / TAU) * TAU;
    if (steady) look.bearing = off;
    if (Math.abs(off) > BEHIND) return look;
    look.yaw = look.yaw * 0.2 + clamp(acrossOf(a) * off, -SIDEWAYS, SIDEWAYS) * 0.9;
    look.pitch = clamp(Math.atan2(y - (a.y + a.height * EYES), far), -DOWN, UP) * 0.85;
    if (person && !look.sudden) lookAway(a, i, t);
    return look;
  }

  return { blast: reactions.blast, gaze, heed, lookOf, noticed: reactions.noticed, setGaze };
}

export { EYES_AT, GAZE_LIMITS, addressedOf, createFigureGaze };
