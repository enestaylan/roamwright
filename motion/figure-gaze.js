/**
 * Gaze: where people's heads turn. In a scene everyone looks at whoever last spoke, moved or struck (the director names them
 * with `heed`), and that person looks at whoever held the stage before, or at the nearest of the others: so in a closer shot
 * the speaker looks at the one spoken to, not past the lens. Someone with nobody to watch glances about now and then, each on a
 * rhythm of their own. A script can also say what somebody looks at (`a.watch`: the moon, a coin spinning in the air). A head
 * turns as far as a neck allows; what is behind is left alone. Angles are radians, distances metres.
 * @module
 */
import { TAU, clamp } from '../math/scalar.js';
import { createHash } from '../math/random.js';
import { FIGURE_HEIGHT } from '../rendering/figure-skeleton.js';

const SIDEWAYS = 0.95, // as far as a head turns to either side, in radians
  BEHIND = 1.9, // beyond this off the facing, a thing is behind and not looked at
  UP = 0.45, // as far as a head tips up, and down
  DOWN = 0.38,
  TOO_NEAR = 1.2, // metres within which a thing is not looked at (it is the looker's own place)
  IN_EARSHOT = 14, // the one spoken to is within this many metres
  THREAT_NEAR = 8.5, // metres within which a sudden weapon draw or lunge startles onlookers
  // the eyes' height as a share of the height a figure reports (rendering/figure-skeleton.js): 1.67 m up on its feet, 1.18 m
  // seated or kneeling, 1.05 m crouched, and 0.23 m for a body on the ground
  EYES = 1.672 / FIGURE_HEIGHT,
  EYES_SEATED = 1.178 / FIGURE_HEIGHT,
  EYES_CROUCHED = 1.045 / FIGURE_HEIGHT,
  EYES_DOWN = 0.228 / FIGURE_HEIGHT,
  GLANCE_EVERY = 3.2, // seconds between glances, at the least, and how much longer for the most placid
  GLANCE_SPREAD = 3.5,
  GLANCE = 0.55; // how far a glance goes to either side
const MAX_CAST = 64;
/**
 * The gaze of a world's people: one stage, on which a scene's players watch each other.
 * @param {object} [options]
 * @param {function(number, number, number=): number} [options.hash] - A repeatable hash in [0, 1) of two integers and a seed
 *   (math/random.js createHash), which times each one's glances. Defaults to createHash(0).
 * @returns {object} gaze: the stage ({ on, at, cast, who, was, ... }, read by those who place onlookers); heed(a): actor a does
 *   something now and holds the stage; setGaze(cast, at): a scene begins with its players (and the point its camera looks at,
 *   for when nobody has acted yet), or ends (null); lookOf(a, i, t): where the head of actor a (the i-th) turns at time t
 *   (seconds) from its body's facing ({ yaw, pitch, handoffAge, threatAge, threatYaw }, shared by every call). An actor's
 *   `x`, `y`, `z`, `yaw`, `height`, `pose`, `seed`, `inScene`, `active`, `space`, `watch`, `lookAt`, `act`, `fx_` and
 *   `armed` are read.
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
    threatAt: -10, // scene clock when a nearby cast member last drew a blade or lunged
    threatWho: null,
    threatX: 0,
    threatZ: 0,
  };
  const look = { yaw: 0, pitch: 0, handoffAge: -1, threatAge: -1, threatYaw: 0 }; // where a head turns and reacts, as lookOf leaves it
  const _castFlags = new Uint8Array(MAX_CAST);
  let _frameTime = -1,
    _castPrimed = false;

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
    gaze.handoffAt = gaze.threatAt = -10;
    gaze.threatWho = null;
    _frameTime = -1;
    _castPrimed = false;
    _castFlags.fill(0);
  }

  // Tracks speaker handoff timestamps and detects newly started weapon draws or strikes once per frame.
  function pollStageEvents(t) {
    if (t === _frameTime) return;
    _frameTime = t;
    if (gaze.seq !== gaze.seenSeq) {
      gaze.seenSeq = gaze.seq;
      gaze.handoffAt = t;
    }
    const cast = gaze.cast,
      count = Math.min(cast.length, MAX_CAST);
    for (let k = 0; k < count; k++) {
      const o = cast[k];
      if (!o) continue;
      const drawing = o.act && o.act.A && o.act.A.slide && o.act.A.slide.out > 0 ? 1 : 0,
        striking = o.pose === 'strike' || !!(o.fx_ && o.fx_.busy) ? 2 : 0,
        armed = o.armed ? 4 : 0,
        mask = drawing | striking | armed,
        prev = _castFlags[k];
      if (_castPrimed && o.active && ((mask & 3 & ~prev) !== 0 || ((mask & 4) !== 0 && (prev & 4) === 0))) {
        gaze.threatAt = t;
        gaze.threatWho = o;
        gaze.threatX = o.x;
        gaze.threatZ = o.z;
      }
      _castFlags[k] = mask;
    }
    _castPrimed = true;
  }
  const watchable = (o, a) => o && o !== a && o.active && o.space === a.space;
  // Whom the one who holds the stage looks at: the one who held it before, if near, or else the nearest of the others.
  function addressed(a) {
    if (watchable(gaze.was, a) && Math.hypot(gaze.was.x - a.x, gaze.was.z - a.z) < IN_EARSHOT) return gaze.was;
    let best = null,
      near = IN_EARSHOT;
    for (const o of gaze.cast) {
      if (!watchable(o, a) || o.pose === 'dead') continue;
      const d = Math.hypot(o.x - a.x, o.z - a.z);
      if (d < near) {
        near = d;
        best = o;
      }
    }
    return best;
  }
  // Where the head of actor a (the i-th) turns at time t, from its body's facing: look.yaw to the side, look.pitch up,
  // plus active speaker-handoff and nearby threat timing for whole-body listening and startle micro-reactions.
  function lookOf(a, i, t) {
    look.yaw = look.pitch = look.threatYaw = 0;
    look.handoffAge = look.threatAge = -1;
    if (a.pose === 'dead') return look;
    if (a.inScene && gaze.on) {
      pollStageEvents(t);
      if (a !== gaze.who && gaze.handoffAt >= 0 && t >= gaze.handoffAt) look.handoffAge = t - gaze.handoffAt;
      const threatAge = gaze.threatAt >= 0 && t >= gaze.threatAt ? t - gaze.threatAt : -1;
      if (threatAge >= 0 && threatAge < 0.75 && gaze.threatWho !== a && !(a.fx_ && a.fx_.busy)) {
        const tx = gaze.threatX - a.x,
          tz = gaze.threatZ - a.z,
          td = Math.hypot(tx, tz);
        if (td > 0.2 && td < THREAT_NEAR) {
          let rel = Math.atan2(tx, tz) - a.yaw;
          rel -= Math.round(rel / TAU) * TAU;
          if (Math.abs(rel) < BEHIND) {
            look.threatAge = threatAge;
            look.threatYaw = rel;
          }
        }
      }
    }
    const n = Math.floor(t / (GLANCE_EVERY + GLANCE_SPREAD * a.seed) + a.seed * 17);
    look.yaw = hash(n, i, 31) < 0.45 ? 0 : (hash(n, i, 32) - 0.5) * 2 * GLANCE;
    let x = 0,
      y = 0,
      z = 0,
      found = false;
    if (a.watch) {
      // told by the script what to look at: a person, or a point in the air
      x = a.watch.x;
      z = a.watch.z;
      y = a.watch.height ? a.watch.y + a.watch.height * EYES : a.watch.y;
      found = true;
    } else if (a.inScene && gaze.on) {
      // Listeners linger briefly on the previous speaker across a handoff and occasionally check back during dialogue.
      const lingerPrev =
          a !== gaze.who && a !== gaze.was && look.handoffAge >= 0 && look.handoffAge < 0.14 + 0.1 * a.seed && watchable(gaze.was, a),
        checkOther = a !== gaze.who && (lingerPrev || (hash(n, i, 37) < 0.22 && watchable(gaze.was, a))),
        threatFocus = look.threatAge >= 0 && look.threatAge < 0.42 && watchable(gaze.threatWho, a),
        o = threatFocus ? gaze.threatWho : a === gaze.who ? addressed(a) : checkOther ? gaze.was : gaze.who;
      if (watchable(o, a)) {
        x = o.x;
        z = o.z;
        const eyeShare =
          o.pose === 'dead' || o.pose === 'lie' || o.pose === 'prone'
            ? EYES_DOWN
            : o.pose === 'kneel' || o.pose === 'sit' || o.pose === 'sittalk'
              ? EYES_SEATED
              : o.pose === 'crouch' || o.pose === 'rest' || o.pose === 'cower'
                ? EYES_CROUCHED
                : EYES;
        y = o.y + o.height * eyeShare;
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
    if (!found) return look;
    const dx = x - a.x,
      dz = z - a.z,
      far = Math.hypot(dx, dz);
    if (far < TOO_NEAR) return look;
    let off = Math.atan2(dx, dz) - a.yaw;
    off -= Math.round(off / TAU) * TAU;
    if (Math.abs(off) > BEHIND) return look;
    look.yaw = look.yaw * 0.2 + clamp(off, -SIDEWAYS, SIDEWAYS) * 0.9;
    look.pitch = clamp(Math.atan2(y - (a.y + a.height * EYES), far), -DOWN, UP) * 0.85;
    return look;
  }

  return { gaze, heed, lookOf, setGaze };
}

export { createFigureGaze };
