/**
 * Automatic scene camera coverage: live head-crown height, clear lens bounds and sightlines, and clean close,
 * over-the-shoulder, two-shot or full-body cuts on the 180-degree axis, with headroom, bystander, glare and reveal-hold rules.
 * @module
 */

import * as THREE from 'three';
import { wrapRadians } from '../../math/numbers/periodic.js';
import { FIGURE_HEIGHT } from '../people/figure-skeleton.js';
import { backlitGlarePenalty, bystanderEdgePenalty, conversationBearings, ensureHeadroom, masterHoldsReveal } from './stage-framing.js';

const LENS = 30, // closer shot vertical FOV (degrees) on stage-aspect screens
  STAGE_ASPECT = 1.5,
  CLOSING = 2, // final seconds kept on master
  MASTER = 1.35, // minimum seconds back on master between cut-ins
  BREATH = 1.85, // minimum seconds before replacing one cut-in with another
  HOLD = { close: 3.1, ots: 3.6, full: 3.6, pair: 3.8 },
  VISIBLE = { close: 1.04, ots: 1.28, full: 1.95 },
  AIM = { close: 0.68, ots: 0.64, full: 0.44, low: 0.12 },
  HEAD_METRES = { seated: 1.482, low: 1.216, standing: 1.976 }, // unbuilt head-top fallbacks at full size
  PAIR_ROOM = 2.4,
  CONVERSE_MAX = 5.2,
  OTS_MAX = 3.6,
  NEAR_ENOUGH = 1.28,
  FAR_AWAY = 55,
  SIDES = [0.38, -0.38, 0.78, -0.78, 0.12, -0.12, 1.12, -1.12],
  SIGHT_STEP = 0.35,
  CLEAR_MIDDLE = 0.6,
  OVER_THE_FALLEN = 0.95,
  ROOM_TO_SET_UP = 2.2,
  ROOM_TO_STAY = 1.25,
  UPHILL = 0.42,
  BEHIND = 1.18,
  TURNED_AWAY = 1.52,
  BODY_ROOM = 0.58,
  HORSE_ROOM = 1.45,
  TALL = FIGURE_HEIGHT, // taller humanoids receive proportionally wider lens clearance
  FIGHT_ROOM = 1.2,
  MOUNTED_REACH = 5.1,
  LENS_CLEAR = 0.42,
  ROOF_CLEAR = 45,
  HILL_CLEAR = 2,
  QUIET_AFTER_BLAST = 2.6,
  QUIET_ON_ARRIVAL = 2.8,
  HEADROOM_SHARE = 0.11,
  WALK_STEP = 0.4,
  MARCH_RATE = 1.2;

/**
 * Default mapping from actor pose names to automatic coverage shot kinds (`'close'`, `'full'`, or `'pair'`).
 */
export const DEFAULT_POSE_SHOTS = Object.freeze({
  talk: 'close',
  sittalk: 'close',
  point: 'close',
  reach: 'close',
  cast: 'close',
  carry: 'full',
  sit: 'close',
  cower: 'full',
  kneel: 'full',
  guard: 'full',
  strike: 'full',
  dead: 'full',
  aim: 'close',
  shoot: 'close',
  read: 'close',
  write: 'close',
  warm: 'close',
  embrace: 'pair',
  rest: 'full',
  crouch: 'full',
  crawl: 'full',
  climb: 'full',
  lie: 'full',
  prone: 'full',
  slump: 'full',
  wounded: 'full',
  suspended: 'full',
  bound: 'full',
  crucified: 'full',
  search: 'close',
  restrain: 'pair',
  lean: 'close',
});

const ON_THE_GROUND = { dead: true, cower: true, lie: true, prone: true, crawl: true },
  LOW = { kneel: true, crouch: true, rest: true, slump: true, wounded: true },
  SEATED = { sit: true, sittalk: true };

const _head = new THREE.Vector3();
const SMALL = 0.3; // metres: a creature no taller keeps its own height as its head's top

/**
 * Computes the world-space top height of `actor`'s head/headgear, sampling the live head bone when
 * built so seated, kneeling, mounted, and rising figures never misestimate crown height. A scorpion or a butterfly is as tall as it is
 * in every pose: read as a person lying down it would lift a shot aimed into the sand a third of a metre off it.
 * @param {object} actor Actor record with `y`, `height`, `pose`, and optional `built`/`head`/`group`.
 * @returns {number} World Y coordinate of the top of the actor's head in metres.
 */
export function actorHeadTop(actor) {
  if (actor.height < SMALL) return actor.y + actor.height;
  if (actor.built && actor.head && !ON_THE_GROUND[actor.pose]) {
    actor.head.updateWorldMatrix(true, false);
    actor.head.getWorldPosition(_head);
    return _head.y + 0.25 * (actor.group?.scale.y || 1) * (actor.headSize ?? 1);
  }
  if (ON_THE_GROUND[actor.pose]) return actor.y + 0.38;
  if (SEATED[actor.pose]) return actor.y + (actor.height * HEAD_METRES.seated) / FIGURE_HEIGHT;
  if (LOW[actor.pose]) return actor.y + (actor.height * HEAD_METRES.low) / FIGURE_HEIGHT;
  return actor.y + (actor.height * HEAD_METRES.standing) / FIGURE_HEIGHT;
}

const offFacing = (bearing, facing) => Math.abs(wrapRadians(bearing - facing));

/**
 * Creates a scene coverage director for automatic closer shots and sightline validation.
 * @param {object} options
 * @param {THREE.PerspectiveCamera} options.camera Active scene camera (reads `aspect`).
 * @param {object[]} [options.actorList] Live array of actors in the world.
 * @param {object[]} [options.crowds] Live array of crowd groups to avoid walking across the lens.
 * @param {() => object[]} [options.getCombatList] Returns active melee exchange records.
 * @param {() => object} options.getSpace Returns the active space object (`id`, `ground`, `bound`, `bx`, `bz`, `cx`, `cz`, `round`, `roofHeight`, `ceiling`).
 * @param {(sp: object) => boolean} [options.isWorldSpace] True when `sp` is the unbounded exterior world space.
 * @param {(sp: object) => boolean} [options.isIndoors] True when `sp` is an interior space (disables sun glare checks).
 * @param {(x: number, z: number, radius: number) => boolean} [options.collide] Solid obstacle collider test.
 * @param {(p: THREE.Vector3, at: THREE.Vector3) => boolean} [options.propInTheWay] Standing prop occlusion test.
 * @param {(spaceId: string, p: THREE.Vector3, at: THREE.Vector3, halfTan: number) => boolean} [options.plantInTheWay] Foliage occlusion test.
 * @param {() => THREE.Vector3 | null} [options.getSunDir] Returns unit direction toward the sun.
 * @param {() => number} [options.getDaylight] Returns daylight share in `[0, 1]`.
 * @param {() => number} [options.getElapsed] Returns simulation time in seconds.
 * @param {() => number} [options.getFrame] Returns monotonic frame counter.
 * @param {Record<string, string>} [options.poseShots] Pose-to-shot-kind table (defaults to {@link DEFAULT_POSE_SHOTS}).
 * @param {string[]} [options.skipKinds] Actor kinds excluded from automatic close-ups (default `['dragon', 'raven']`).
 * @param {number} [options.opening=4.6] Seconds a film opens on its own camera before the first cut-in: as long as a title card stands over it.
 * @returns {object} Coverage controller exposing `actorHeadTop`, `lensBlocked`, `clearSight`, `crowded`, `clearCoverage`, `coverCue`, `coverPose`, `coverQuiet`, `coverArrival`, and `coverShot`.
 */
export function createSceneCoverage({
  camera,
  actorList = [],
  crowds = [],
  getCombatList = () => [],
  getSpace,
  isWorldSpace = () => true,
  isIndoors = sp => !!sp?.indoors,
  collide = () => false,
  propInTheWay = () => false,
  plantInTheWay = () => false,
  getSunDir = () => null,
  getDaylight = () => 1,
  getElapsed = () => 0,
  getFrame = () => 0,
  poseShots = DEFAULT_POSE_SHOTS,
  skipKinds = ['dragon', 'raven'],
  opening = 4.6,
}) {
  const skipSet = new Set(skipKinds);
  const cover = { cue: null, shot: null, masterSince: 0, quietUntil: 0 };
  const _at = new THREE.Vector3(),
    _p = new THREE.Vector3(),
    _bystanders = [],
    near = { x: 0, z: 0, room: 0 },
    nearLens = (x, z) => Math.hypot(x - near.x, z - near.z) < near.room;

  function lensBlocked(x, y, z) {
    const space = getSpace();
    if (!isWorldSpace(space)) {
      const dx = Math.abs(x - space.cx),
        dz = Math.abs(z - space.cz);
      if (space.round ? Math.hypot(dx, dz) > space.bound : dx > (space.bx ?? space.bound) || dz > (space.bz ?? space.bound)) return true;
    }
    const over = y - space.ground(x, z),
      roof = (space.roofHeight ?? space.ceiling)?.(x, z);
    if (Number.isFinite(roof) && over > roof - 0.22) return true;
    return over < -HILL_CLEAR || (over < ROOF_CLEAR && collide(x, z, LENS_CLEAR));
  }

  function alongWalk(person, span, test) {
    const x0 = person.ax,
      z0 = person.az,
      move = person.move;
    let x1 = x0,
      z1 = z0;
    if (move && span > 0) {
      const endX = move.x0 + move.dx,
        endZ = move.z0 + move.dz,
        left = Math.hypot(endX - x0, endZ - z0),
        going = Math.min(left, (move.len / move.dur) * MARCH_RATE * (span + Math.max(0, move.t0 - getElapsed())));
      if (left > 1e-3) {
        x1 = x0 + ((endX - x0) / left) * going;
        z1 = z0 + ((endZ - z0) / left) * going;
      }
    } else if (!move && person.sp > 1e-3 && person.len > 0.5 && !person.legs && !person.r) {
      x1 = person.bx;
      z1 = person.bz;
    }
    const steps = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / WALK_STEP);
    for (let i = 0; i <= steps; i++) {
      const u = steps ? i / steps : 0;
      if (test(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u)) return true;
    }
    return false;
  }

  const roomOf = (a, room) => (a.mount || a.loose ? room + HORSE_ROOM : room * Math.max(1, a.height / TALL));

  function fighting(a) {
    const list = getCombatList();
    for (let i = 0; i < list.length; i++) if (list[i].a === a || list[i].d === a) return true;
    return false;
  }

  function clearSight(eye, at, first, second, span) {
    const space = getSpace();
    const reach = eye.distanceTo(at);
    if (reach < 0.6) return false;
    const steps = Math.ceil((reach - 0.52) / SIGHT_STEP),
      dx = (at.x - eye.x) / reach,
      dz = (at.z - eye.z) / reach;
    for (let i = 0; i <= steps; i++) {
      const u = (i * SIGHT_STEP) / reach;
      if (lensBlocked(eye.x + (at.x - eye.x) * u, eye.y + (at.y - eye.y) * u, eye.z + (at.z - eye.z) * u)) return false;
    }
    if (propInTheWay(eye, at)) return false;
    if (plantInTheWay(space.id, eye, at, Math.tan((LENS * Math.PI) / 360) * CLEAR_MIDDLE)) return false;
    const inTheWay = (x, z, more = 0) => {
      const along = (x - eye.x) * dx + (z - eye.z) * dz,
        aside = Math.abs((x - eye.x) * dz - (z - eye.z) * dx);
      return along > -0.5 - more && along < reach - 0.45 && aside < BODY_ROOM + more + along * 0.08;
    };
    for (let i = 0; i < actorList.length; i++) {
      const other = actorList[i];
      if (!other.active || !other.inScene) continue;
      if (other !== first && other !== second && inTheWay(other.x, other.z, roomOf(other, BODY_ROOM) - BODY_ROOM)) return false;
      const freeHorse = other.beside || other.loose;
      if (freeHorse?.H?.mesh?.visible) {
        const hp = freeHorse.H.mesh.position;
        if (inTheWay(hp.x, hp.z, HORSE_ROOM * 0.75)) return false;
      }
    }
    for (let i = 0; i < crowds.length; i++) {
      const crowd = crowds[i];
      if (crowd.space !== space.id || Math.hypot(crowd.cx - at.x, crowd.cz - at.z) > crowd.range + reach) continue;
      for (let j = 0; j < crowd.list.length; j++) if (alongWalk(crowd.list[j], span, inTheWay)) return false;
    }
    return true;
  }

  function crowded(place, room, first, second, span = 0) {
    const space = getSpace();
    for (let i = 0; i < actorList.length; i++) {
      const other = actorList[i];
      if (other === first || other === second || !other.active || !other.inScene) continue;
      const apart = Math.hypot(other.x - place.x, other.z - place.z),
        theirs = roomOf(other, room);
      if (apart < theirs || (apart < theirs + FIGHT_ROOM && fighting(other))) return true;
    }
    near.x = place.x;
    near.z = place.z;
    near.room = room;
    for (let i = 0; i < crowds.length; i++) {
      const crowd = crowds[i];
      if (crowd.space !== space.id || Math.hypot(crowd.cx - place.x, crowd.cz - place.z) > crowd.range + room) continue;
      for (let j = 0; j < crowd.list.length; j++) {
        const figure = crowd.list[j];
        if (span ? alongWalk(figure, span, nearLens) : Math.hypot(figure.ax - place.x, figure.az - place.z) < room) return true;
      }
    }
    return false;
  }

  function clearCoverage() {
    cover.cue = cover.shot = null;
    cover.masterSince = cover.quietUntil = 0;
  }

  function coverCue(t, a, kind, b) {
    if (a && a.active && kind && !skipSet.has(a.kind)) cover.cue = { a, b: b && b.active ? b : null, kind, at: t };
  }

  function coverPose(t, a, pose) {
    coverCue(t, a, poseShots[pose]);
  }

  function coverQuiet(t, seconds = QUIET_AFTER_BLAST) {
    cover.shot = cover.cue = null;
    cover.quietUntil = Math.max(cover.quietUntil, t + seconds);
    cover.masterSince = t;
  }

  function coverArrival(t) {
    cover.shot = cover.cue = null;
    cover.quietUntil = Math.max(cover.quietUntil, t + QUIET_ON_ARRIVAL);
    cover.masterSince = t;
  }

  function aimAt(a, kind) {
    const share = ON_THE_GROUND[a.pose] ? AIM.low : SEATED[a.pose] ? AIM[kind] * 0.86 : LOW[a.pose] ? AIM[kind] * 0.72 : AIM[kind];
    return _at.set(a.x, a.y + a.height * share, a.z);
  }

  const lensNow = () =>
    camera.aspect >= STAGE_ASPECT
      ? LENS
      : (Math.atan(Math.tan((LENS * Math.PI) / 360) * Math.min(2, STAGE_ASPECT / camera.aspect)) * 360) / Math.PI;

  function nearestCastToAim(aim) {
    let best = Infinity;
    for (let i = 0; i < actorList.length; i++) {
      const a = actorList[i];
      if (!a.active || !a.inScene) continue;
      const d = Math.hypot(a.x - aim.x, a.z - aim.z);
      if (d < best) best = d;
    }
    return best;
  }

  function findConversant(a) {
    if (a.move || ON_THE_GROUND[a.pose] || fighting(a)) return null;
    if (a.watch?.inScene && a.watch.active && a.watch !== a) {
      const d = Math.hypot(a.watch.x - a.x, a.watch.z - a.z);
      if (d >= 0.8 && d <= CONVERSE_MAX) return a.watch;
    }
    let best = null,
      bestScore = Infinity;
    for (let i = 0; i < actorList.length; i++) {
      const other = actorList[i];
      if (other === a || !other.active || !other.inScene || skipSet.has(other.kind) || other.move) continue;
      const distance = Math.hypot(other.x - a.x, other.z - a.z);
      if (distance < 0.85 || distance > CONVERSE_MAX || Math.abs(other.y - a.y) > 2.2) continue;
      const toOther = Math.atan2(other.x - a.x, other.z - a.z),
        toA = toOther + Math.PI,
        aFaces = offFacing(toOther, a.yaw),
        bFaces = offFacing(toA, other.yaw);
      if (aFaces > 1.2 && bFaces > 1.05) continue;
      const score = distance + aFaces * 1.4 + bFaces * 0.9;
      if (score < bestScore) {
        bestScore = score;
        best = other;
      }
    }
    return best;
  }

  function collectBystanders(a, second) {
    _bystanders.length = 0;
    for (let i = 0; i < actorList.length; i++) {
      const other = actorList[i];
      if (other === a || other === second || !other.active || !other.inScene) continue;
      _bystanders.push({
        x: other.x,
        y: other.y,
        z: other.z,
        height: other.height,
        radius: other.mount ? 0.65 : 0.28 * Math.max(1, other.height / TALL),
      });
    }
    return _bystanders;
  }

  function aimRelational(a, partner, kind) {
    const bias = kind === 'ots' ? 0.3 : 0.5,
      ay = actorHeadTop(a) - a.height * 0.28,
      by = actorHeadTop(partner) - partner.height * 0.28;
    return _at.set(a.x + (partner.x - a.x) * bias, ay + (by - ay) * bias, a.z + (partner.z - a.z) * bias);
  }

  function setUp(cue, master, masterAim, trackState, t) {
    const space = getSpace(),
      { a } = cue,
      conversant = cue.b || (cue.kind === 'close' ? findConversant(a) : null),
      explicitPair = cue.kind === 'pair' && !!cue.b,
      down = !!ON_THE_GROUND[a.pose],
      partnerDist = conversant ? Math.hypot(conversant.x - a.x, conversant.z - a.z) : 0,
      ots = !explicitPair && !down && !!conversant && partnerDist <= OTS_MAX,
      pair = explicitPair || (!down && !!conversant && !ots),
      partner = ots || pair ? conversant : null,
      kind = pair || down ? 'full' : ots ? 'ots' : cue.kind,
      hold = HOLD[pair ? 'pair' : kind];

    if (partner) aimRelational(a, partner, ots ? 'ots' : 'pair');
    else aimAt(a, kind);

    if (a.move && !partner) {
      _at.x = (a.x + a.move.x1) / 2;
      _at.z = (a.z + a.move.z1) / 2;
      _at.y += space.ground(_at.x, _at.z) - space.ground(a.x, a.z);
    }

    if (masterHoldsReveal(master, masterAim, _at, trackState, nearestCastToAim(masterAim))) return null;

    let across = a.move && !partner ? Math.hypot(a.move.x1 - a.x, a.move.z1 - a.z) * 0.6 : 0;
    if (pair) across = partnerDist + PAIR_ROOM;
    else if (ots) across = partnerDist * 1.15 + 1.55;

    const fov = lensNow(),
      half = Math.tan((LENS * Math.PI) / 360),
      tall = Math.max(a.height, partner ? partner.height : 0) * VISIBLE[kind],
      reach = Math.max(Math.max(tall, across / STAGE_ASPECT) / (2 * half), a.mount || partner?.mount ? MOUNTED_REACH : 0),
      toMaster = Math.atan2(master.x - _at.x, master.z - _at.z),
      apart = master.distanceTo(_at);
    if (apart < reach * NEAR_ENOUGH || apart > FAR_AWAY) return null;

    const facing = a.move ? Math.atan2(a.move.x1 - a.x, a.move.z1 - a.z) : a.yaw;
    let bearings;
    if (partner) {
      bearings = conversationBearings(a, partner, master);
    } else {
      let line = toMaster;
      if (!a.move && !down) {
        const off = wrapRadians(toMaster - a.yaw);
        line = a.yaw + Math.sign(off || 1) * Math.min(Math.abs(off), 0.35);
      }
      const offsets = a.move || down ? [0, ...SIDES] : SIDES;
      bearings = offsets.map(side => line + side);
    }

    const bystanders = collectBystanders(a, partner),
      sunDir = isIndoors(space) ? null : getSunDir(),
      daylight = getDaylight(),
      headTop = partner ? Math.max(actorHeadTop(a), actorHeadTop(partner)) : actorHeadTop(a),
      phoneAspect = Math.max(camera.aspect, 1.95);
    let bestP = null,
      bestScore = Infinity;

    for (let i = 0; i < bearings.length; i++) {
      const angle = bearings[i];
      if (!down && offFacing(angle, facing) > (pair ? 1.32 : BEHIND)) continue;
      if (explicitPair && partner && offFacing(angle, partner.yaw) > 1.75 && offFacing(angle, facing) > 1.15) continue;

      const x = _at.x + Math.sin(angle) * reach,
        z = _at.z + Math.cos(angle) * reach,
        lift = down ? OVER_THE_FALLEN : kind === 'close' || kind === 'ots' ? 0.07 : 0.12,
        y = Math.max(space.ground(x, z) + 0.55, _at.y + lift * a.height);
      if (!down && y > _at.y + UPHILL * a.height) continue;
      _p.set(x, y, z);
      if (lensBlocked(x, y, z) || crowded(_p, ROOM_TO_SET_UP, a, partner, hold) || !clearSight(_p, _at, a, partner, hold)) continue;

      const subjectDepth = _p.distanceTo(_at),
        edgeScore = Math.max(
          bystanderEdgePenalty(_p, _at, fov, camera.aspect, bystanders, subjectDepth),
          bystanderEdgePenalty(_p, _at, LENS, phoneAspect, bystanders, subjectDepth) * 0.85,
        ),
        glareScore = backlitGlarePenalty(_p, _at, sunDir, daylight),
        score = i * 0.18 + edgeScore + glareScore;

      if (score < bestScore) {
        bestScore = score;
        bestP = _p.clone();
        if (score < 0.35) break;
      }
    }
    if (!bestP || bestScore > 3.6) return null;
    ensureHeadroom(bestP, _at, headTop, fov, HEADROOM_SHARE);
    return { a, b: partner, kind, ots, began: t, until: t + hold, p: bestP };
  }

  function coverShot(scene, t, eye, look, trackState) {
    if (scene.coverage === false) return 0;
    let shot = cover.shot;
    if (shot) {
      if (shot.b) aimRelational(shot.a, shot.b, shot.ots ? 'ots' : 'pair');
      else aimAt(shot.a, shot.kind);
      const turnedOut =
          !ON_THE_GROUND[shot.a.pose] &&
          offFacing(Math.atan2(shot.p.x - shot.a.x, shot.p.z - shot.a.z), shot.a.yaw) > (shot.b && !shot.ots ? 1.72 : TURNED_AWAY),
        occluded = (getFrame() & 1) === 0 && !clearSight(shot.p, _at, shot.a, shot.b, 0);
      if (
        t >= shot.until ||
        !shot.a.active ||
        (shot.b && !shot.b.active) ||
        Math.hypot(shot.a.x - shot.p.x, shot.a.z - shot.p.z) < ROOM_TO_STAY ||
        turnedOut ||
        occluded ||
        crowded(shot.p, ROOM_TO_STAY, shot.a, shot.b)
      ) {
        shot = cover.shot = null;
        cover.masterSince = t;
      }
    }
    const cue = cover.cue;
    if (cue && t - cue.at > 0.6) cover.cue = null;
    else if (cue && t > opening && t < scene.dur - CLOSING && t >= cover.quietUntil) {
      const free = shot ? cue.a !== shot.a && t - shot.began >= BREATH : t - cover.masterSince >= MASTER;
      if (free) {
        const next = setUp(cue, eye, look, trackState, t);
        if (next) shot = cover.shot = next;
        cover.cue = null;
      }
    }
    if (!shot) return 0;
    const fov = lensNow(),
      creep = 0.03 * ((t - shot.began) / (shot.until - shot.began));
    if (shot.b) aimRelational(shot.a, shot.b, shot.ots ? 'ots' : 'pair');
    else aimAt(shot.a, shot.kind);
    look.copy(_at);
    eye.copy(shot.p).lerp(look, creep);
    const headTop = shot.b ? Math.max(actorHeadTop(shot.a), actorHeadTop(shot.b)) : actorHeadTop(shot.a);
    ensureHeadroom(eye, look, headTop, fov, HEADROOM_SHARE);
    return fov;
  }

  return { actorHeadTop, lensBlocked, clearSight, crowded, clearCoverage, coverCue, coverPose, coverQuiet, coverArrival, coverShot };
}
