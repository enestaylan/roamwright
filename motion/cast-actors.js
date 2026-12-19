/**
 * Pure cast actor records, deterministic name seeding, home placement (ground anchors,
 * interior spaces, moving reference frames and orbits), and scene-state transitions.
 * Free of Three.js so workers and Node tests can evaluate actor placement directly.
 * @module
 */
import { createHash } from '../math/random.js';
import { TAU } from '../math/scalar.js';
import { figureActor } from './figure-pose.js';

const DEFAULT_HASH = createHash(0);
const DEFAULT_ORBIT_RISE = 9; // metres a circling flier rises and falls over one cycle

/**
 * Computes a repeatable 32-bit FNV-1a seed from an actor identifier so a character
 * always generates the same procedural appearance regardless of load order.
 *
 * @param {string} id - Stable actor identifier.
 * @returns {number} Unsigned 32-bit integer seed.
 */
export function actorNameSeed(id) {
  let seed = 2166136261;
  for (let i = 0; i < id.length; i++) seed = Math.imul(seed ^ id.charCodeAt(i), 16777619);
  return seed >>> 0;
}

/**
 * Normalizes a character definition's `home` field into an array of home descriptors.
 * The first entry is the primary actor's home; each further entry spawns an echo figure.
 *
 * @param {object} def - Character definition record.
 * @returns {object[]} Zero or more home descriptors.
 */
export function homesOf(def) {
  return Array.isArray(def.home) ? def.home : def.home ? [def.home] : [];
}

const NULL_PART_KEYS = [
  'legL',
  'legR',
  'cloak',
  'cloakLow',
  'capeL',
  'capeR',
  'folds',
  'foreL',
  'foreR',
  'shinL',
  'shinR',
  'footL',
  'footR',
  'toesL',
  'toesR',
  'head',
  'sheaths',
  'hi',
  'lo',
  'root',
  'pelvis',
  'chest',
  'rig',
  'lid',
  'jaw',
  'face',
  'elbowL',
  'elbowR',
  'wristL',
  'wristR',
  'fingersL',
  'fingersR',
  'neck',
  'tail',
  'limbs',
  'handL',
  'handR',
  'openR',
  'openL',
  'gripR',
  'gripL',
  'hold',
  'hairBone',
  'bow',
  'wear',
  'wounds',
  'burn',
];

/**
 * Extracts the scene-graph and skeleton part handles from a built figure or stand-in
 * so an actor record can be initialized or promoted in place without leaking stale fields.
 *
 * @param {object} figure - Built figure (from an assembler or creature builder) or stand-in.
 * @returns {object} Flat map of figure part references and LOD metadata.
 */
export function extractFigureParts(figure) {
  const f = figure;
  const parts = {
    group: f.group,
    backSeat: f.backSeat ?? null,
    carrySocket: f.carrySocket ?? null,
    armL: f.armL,
    armR: f.armR,
    height: f.height,
    kind: f.kind,
    itemR: f.itemR,
    itemL: f.itemL,
    worn: f.worn,
    sheath: f.sheath,
    robe: !!f.robe,
    armClear: f.armClear || 0,
    nearBuilt: f.nearBuilt ?? true,
    nearLater: f.nearBuilt !== undefined,
    lx: f.lx || 0.1,
    lidA: f.lidA || 0,
    headSize: f.headSize ?? 1,
    itemSize: f.itemSize ?? 1,
    hair: f.hair || '',
    gearSwings: !!f.gearSwings,
    mount: f.mount ? { y: f.mount.seat, H: f.mount } : null,
  };
  for (let i = 0; i < NULL_PART_KEYS.length; i++) {
    const key = NULL_PART_KEYS[i];
    parts[key] = f[key] || null;
  }
  return parts;
}

/**
 * Creates a cast actor record built on {@link figureActor} with additional cast lifecycle,
 * worker order, home, echo, and nameplate state initialized in one monomorphic shape.
 *
 * @param {string} id - Actor identifier (or echo identifier such as `'id@1'`).
 * @param {object} def - Character definition containing at least `{ look }`.
 * @param {object} standIn - Lightweight placeholder figure (`{ group, kind, height }`).
 * @param {number} index - Zero-based enlistment index used to seed repeatable idle variation.
 * @param {object} [options]
 * @param {(x: number, y: number, salt?: number) => number} [options.hash] - Seeded 2D hash in `[0, 1)`.
 * @param {number} [options.defaultRange=8] - Default nameplate reading distance (metres).
 * @param {string} [options.defaultSpace='world'] - Initial space identifier.
 * @returns {object} Monomorphic cast actor record ready for `createCastManager`.
 */
export function createCastActor(id, def, standIn, index, { hash = DEFAULT_HASH, defaultRange = 8, defaultSpace = 'world' } = {}) {
  const actor = figureActor(standIn, {
    id,
    look: def.look,
    phase: hash(index, 3, 9) * TAU,
    seed: hash(index + 1, 5, 11),
    weightRate: TAU / (9 + 8 * hash(index + 1, 7, 13)),
    blinkIn: 1 + 4 * hash(index + 1, 9, 17),
    breath: hash(index + 1, 11, 19) * TAU,
  });
  Object.assign(actor, extractFigureParts(standIn), {
    def,
    castIndex: index,
    built: false,
    preparing: false,
    order: null,
    nearOrder: null,
    figureSeed: 0,
    active: false,
    space: defaultSpace,
    met: false,
    plate: null,
    plateOnCard: false,
    plateA: 0,
    plateBeside: false,
    dist: 0,
    // whether the actor's figure draws into the shadow maps (the cast manager's `sight.castWithin` turns it off far off)
    castsShadow: true,
    sx: 0,
    sy: 0,
    ph: 0,
    range: defaultRange,
    hs: null,
    home: null,
    groundLift: 0,
  });
  return actor;
}

/**
 * Clears transient scene action state when an actor enters a fresh pose or returns home.
 *
 * @param {object} actor - Cast actor record.
 */
export function atRest(actor) {
  actor.act = actor.watch = null;
  actor.drawn = actor.forward = actor.awake = actor.carryingProp = false;
  actor.effort = 0;
}

/**
 * Resets locomotion velocity, turn target, and foot-plant state after teleporting an actor.
 *
 * @param {object} actor - Cast actor record.
 */
export function standStill(actor) {
  actor.px = actor.x;
  actor.pz = actor.z;
  actor.turn = actor.hip = NaN;
  actor.feet = null;
  actor.spin = actor.speed = actor.fwd = actor.side = actor.slope = 0;
}

/**
 * Places an actor immediately at `(x, z)` facing `yaw` (radians), on the ground or at `y`.
 *
 * @param {object} actor - Cast actor record.
 * @param {number} x - World X coordinate (metres).
 * @param {number} z - World Z coordinate (metres).
 * @param {number} [yaw] - Optional facing angle (radians, 0 faces +Z).
 * @param {number} [y] - Optional fixed Y elevation (metres); omit to follow ground.
 */
export function placeCastActor(actor, x, z, yaw, y) {
  actor.x = x;
  actor.z = z;
  if (yaw !== undefined) actor.yaw = yaw;
  actor.fixY = y === undefined ? null : y;
  actor.move = null;
  actor.active = true;
  standStill(actor);
}

/**
 * Normalizes a home or scene seat descriptor (`number` height or `{ y, table?, foot?, tuckRobe?, sp? }`)
 * into the seat record read by `createFigureSeat`.
 *
 * @param {number|object|null|undefined} seat - Seat height in metres or seat descriptor.
 * @param {string} spaceId - Space identifier where the seat stands.
 * @returns {{ y: number, table: number, foot: number, tuckRobe: boolean, sp: string }|null}
 */
export function normalizeSeat(seat, spaceId) {
  if (seat === undefined || seat === null) return null;
  return typeof seat === 'number'
    ? { y: seat, table: 0, foot: 0, tuckRobe: false, sp: spaceId }
    : { y: seat.y, table: seat.table || 0, foot: seat.foot || 0, tuckRobe: !!seat.tuckRobe, sp: seat.sp ?? spaceId };
}

/**
 * Snaps an actor into its current `pose` without easing, updates fall orientation and unconscious
 * eyelid state, and clears transient action flags.
 *
 * @param {object} actor - Cast actor record.
 * @param {(actor: object) => void} takePose - Immediate pose setter from the figure pose pipeline.
 */
export function settleCastPose(actor, takePose) {
  takePose(actor);
  actor.fall = actor.forward || actor.pose === 'prone' ? -1 : 1;
  actor.fallSided = false;
  actor.unconscious = actor.pose === 'dead' || ((actor.pose === 'lie' || actor.pose === 'prone') && !actor.awake) ? 1 : 0;
  atRest(actor);
}

/**
 * Resolves an actor's position and heading on or orbiting a registered moving reference frame.
 * Returns `false` when the frame is unregistered or has no walkable ground under the anchor.
 *
 * @param {object} actor - Cast actor record with `actor.home.on`.
 * @param {Record<string, { origin: { x: number, y: number, z: number }, turn: () => number, ground: (x: number, z: number) => number }>} frames - Registered moving frames by name.
 * @param {number} t - Elapsed world time (seconds).
 * @param {number} [orbitRise=9] - Vertical bobbing amplitude (metres) for orbiting fliers.
 * @returns {boolean} True when the actor was placed on or around the frame.
 */
export function homeOnFrame(actor, frames, t, orbitRise = DEFAULT_ORBIT_RISE) {
  const h = actor.home,
    frame = frames[h.on];
  if (!frame) return false;
  const o = frame.origin;
  if (h.orbit) {
    const [r, up, per, ph] = h.orbit,
      an = ph + (t * TAU) / per;
    actor.x = o.x + Math.cos(an) * r;
    actor.z = o.z + Math.sin(an) * r;
    actor.fixY = o.y + up + Math.sin(t * 0.21 + ph * 3) * orbitRise;
    actor.yaw = Math.atan2(-Math.sin(an) * Math.sign(per), Math.cos(an) * Math.sign(per));
    return true;
  }
  const cos = Math.cos(frame.turn()),
    sin = Math.sin(frame.turn()),
    at = (u, v, k) => (k ? o.z - sin * u + cos * v : o.x + cos * u + sin * v);
  const x = at(h.d[0], h.d[1], 0),
    z = at(h.d[0], h.d[1], 1),
    y = frame.ground(x, z);
  if (!Number.isFinite(y)) return false;
  actor.x = x;
  actor.z = z;
  actor.fixY = y + (h.y || 0);
  const lx = h.look ? at(h.look[0], h.look[1], 0) : o.x,
    lz = h.look ? at(h.look[0], h.look[1], 1) : o.z;
  actor.yaw = Math.atan2(lx - x, lz - z);
  return true;
}

/**
 * Places an actor inside an interior space when that space is built, or deactivates it until then.
 * Supports resting interior poses (`pose`, `seat`, `awake`, `forward`) settled immediately on placement.
 *
 * @param {object} actor - Cast actor record.
 * @param {object} home - Space home descriptor `{ in, at?, d, look?, y?, lift?, pose?, seat?, awake?, forward? }`. Both offsets count from the named place, or from the space origin when omitted.
 * @param {object} options
 * @param {(spaceId: string) => boolean} options.isSpaceBuilt - Reports whether a space has been built.
 * @param {(spaceId: string) => { origin: { x: number, z: number }, ground: (x: number, z: number) => number }} options.getSpace - Looks up a built space by id.
 * @param {(key: string) => { x: number, z: number }} [options.resolvePlace] - Locates a named anchor in the built space.
 * @param {((actor: object) => void)|null} [options.takePose=null] - Immediate pose setter from the figure pose pipeline.
 */
export function placeActorInside(actor, home, { isSpaceBuilt, getSpace, resolvePlace, takePose = null }) {
  if (!isSpaceBuilt(home.in)) {
    actor.active = false;
    actor.group.visible = false;
    return;
  }
  const sp = getSpace(home.in),
    origin = home.at ? resolvePlace(home.at) : sp.origin,
    x = origin.x + home.d[0],
    z = origin.z + home.d[1],
    to = home.look ?? [0, 0];
  actor.space = home.in;
  actor.active = true;
  actor.group.visible = true; // a released home hid its figure; returning to the built home shows the one raised afresh
  actor.pose = home.pose || 'idle';
  actor.seat = normalizeSeat(home.seat, home.in);
  actor.awake = !!home.awake;
  actor.forward = !!home.forward;
  actor.x = x;
  actor.z = z;
  actor.yaw = Math.atan2(origin.x + to[0] - x, origin.z + to[1] - z);
  actor.fixY = home.y === undefined ? null : sp.ground(x, z) + home.y;
  actor.groundLift = home.lift || 0;
  standStill(actor);
  if (takePose && actor.cur) settleCastPose(actor, takePose);
  else {
    actor.fall = actor.forward || actor.pose === 'prone' ? -1 : 1;
    actor.fallSided = false;
    actor.unconscious = actor.pose === 'dead' || ((actor.pose === 'lie' || actor.pose === 'prone') && !actor.awake) ? 1 : 0;
  }
}

/**
 * Sends an actor back to its home (interior space, moving frame, or outdoor ground anchor),
 * clearing any active scene or movement state.
 *
 * @param {object} actor - Cast actor record.
 * @param {object} options
 * @param {(spaceId: string) => boolean} options.isSpaceBuilt - Reports whether a space is currently built.
 * @param {(spaceId: string) => object} options.getSpace - Returns a built space by id.
 * @param {(key: string) => (number | { x: number, y?: number, z: number })} options.resolvePlace - Resolves named place anchors.
 * @param {(x: number, z: number) => number} options.worldGround - Samples ground height (metres) in the default world space.
 * @param {number} [options.defaultRange=8] - Restored nameplate reading distance (metres).
 * @param {string} [options.worldSpaceId='world'] - Space identifier for outdoor ground homes.
 * @param {(actor: object, onFoot: boolean) => void} [options.setAfoot] - Resets rider/dismount state.
 * @param {(actor: object) => string} [options.idlePoseOf] - Returns the resting pose for an outdoor actor (`'idle'` by default).
 * @param {((actor: object) => void)|null} [options.takePose=null] - Immediate pose setter for settled home poses.
 */
export function placeActorAtHome(
  actor,
  {
    isSpaceBuilt,
    getSpace,
    resolvePlace,
    worldGround,
    defaultRange = 8,
    worldSpaceId = 'world',
    setAfoot = null,
    idlePoseOf = () => 'idle',
    takePose = null,
  },
) {
  const h = actor.home;
  if (setAfoot) setAfoot(actor, false);
  actor.inScene = false;
  actor.move = null;
  actor.range = defaultRange;
  actor.lookAt = null;
  actor.seat = null;
  actor.sinkIn = 0; // home on firm ground, whatever soft ground a scene had it tread
  actor.turn = NaN;
  atRest(actor);
  if (h?.in) return placeActorInside(actor, h, { isSpaceBuilt, getSpace, resolvePlace, takePose });
  if (!h || !isSpaceBuilt(worldSpaceId)) {
    actor.active = false;
    actor.group.visible = false;
    return;
  }
  actor.space = worldSpaceId;
  actor.active = true;
  actor.pose = h.pose || idlePoseOf(actor);
  actor.seat = normalizeSeat(h.seat, worldSpaceId);
  actor.awake = !!h.awake;
  actor.forward = !!h.forward;
  if (h.on) {
    actor.fixY = null;
    if (takePose && actor.cur && (h.pose || h.seat !== undefined)) settleCastPose(actor, takePose);
    return;
  }
  const p = resolvePlace(h.at),
    x = p.x + h.d[0],
    z = p.z + h.d[1];
  let yaw = 0;
  if (h.look) yaw = Math.atan2(p.x + h.look[0] - x, p.z + h.look[1] - z);
  else yaw = Math.atan2(p.x - x, p.z - z);
  actor.x = x;
  actor.z = z;
  actor.yaw = yaw;
  if (h.y === undefined) actor.fixY = null;
  else if (typeof h.y === 'number') actor.fixY = worldGround(x, z) + h.y;
  else {
    const target = resolvePlace(h.y);
    actor.fixY = typeof target === 'number' ? target : target.y;
  }
  if (takePose && actor.cur && (h.pose || h.seat !== undefined)) settleCastPose(actor, takePose);
}

/**
 * Determines whether an actor is active in `spaceId` on this frame, hiding echoes whose
 * primary actor is currently playing in a scene and updating moving-frame anchors.
 *
 * @param {object} actor - Cast actor record.
 * @param {number} t - Elapsed world time (seconds).
 * @param {string} spaceId - Space identifier to test against.
 * @param {Record<string, object>} frames - Registered moving reference frames.
 * @param {number} [orbitRise=9] - Orbit vertical oscillation amplitude (metres).
 * @returns {boolean} True when the actor should be updated and considered for visibility.
 */
export function isActorInPlay(actor, t, spaceId, frames, orbitRise = DEFAULT_ORBIT_RISE) {
  return !(
    !actor.active ||
    actor.space !== spaceId ||
    (actor.primary && actor.primary.inScene) ||
    (actor.home && actor.home.on && !actor.inScene && !actor.move && !homeOnFrame(actor, frames, t, orbitRise))
  );
}
