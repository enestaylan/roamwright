/**
 * A scripted film's shots as they will be, moment by moment, for shot-sight-solver.js: where the camera of each shot stands and
 * looks, who stands where and in what pose (motion/films/scene-forecast.js), and what of the set is near. Nothing here is read off the
 * live scene, so the moments of a shot are the same whenever they are asked for.
 * Metres, radians and seconds.
 *
 * @level world
 * @module
 */
import * as THREE from 'three';
import { TAU, clamp, lerp } from '../../math/numbers/scalar.js';
import { fallSideWithRoom, solveCrawlSlope, solveRecumbentSlope } from '../../motion/people/biped-lie-ground.js';
import { gazeOf } from '../../motion/films/gaze-forecast.js';
import { trunkOnTheWay } from '../../motion/films/ground-forecast.js';
import { poseShapeAt } from '../../motion/people/pose-shapes.js';
import { cameraKeyAt, isFramedCameraRow } from './camera-track.js';
import { RIDER } from '../../geometry/bodies/figure-bones.js';
import { createPropStances } from './shot-sight-props.js';
import { keepOverGround, masterFloors, masterLongLens, protectMasterHeadroom, swayMaster } from './master-framing.js';

const STEP = 0.125, // seconds between two moments of a shot: whoever passes hides a face for a fifth of one
  MOST = 144, // moments of one shot: a longer shot's stand further apart
  SETTLED = 0.14, // seconds after a cut, and before the next, that are not looked at
  FAR = 60, // metres: nothing further off is looked at
  EYES_OVER_HEAD = 0.08, // from the head's joint to the middle of the face, of a head of full size
  CROWN_OVER_HEAD = 0.25,
  HORSE = { half: 0.75, up: 1.05, radius: 0.34, neck: { from: [0.7, 1.2], to: [1.35, 1.65], radius: 0.16 } }, // ahead of its middle and over the ground
  TALKERS = [0.7, 9], // metres apart that two who talk stand
  BODY_LENGTH = 1.7, // metres at full size, of one lying down
  BODY_WIDTH = 0.35,
  CRAWL = [0.82, 0.28], // from the knees to the hands of one who crawls, and half across
  SHOULDERS_TURN = -0.95, // of a turn of the trunk, the share the shoulders make, the way a heading grows
  FACING = 0.45; // of two who face each other: the cosine of how far off it each may look
const TRUNK = ['head', 'chest', 'hips', 'left', 'right', 'rightHand', 'leftHand']; // the points of a shape that tip with it
const LYING = new Set(['dead', 'lie']);
const TALKING = new Set(['talk', 'sittalk']);

/**
 * Splits a camera track into its shots, from cut to cut.
 * @param {Array<Array<unknown>>} cam - The film's camera rows (camera-track.js).
 * @param {number} dur - How long the film lasts, seconds.
 * @returns {Array<{ index: number, t0: number, t1: number, framed: boolean, headroom: boolean }>} Each shot's first and last
 *   second, whether the script marks it as meant just so, and whether it keeps room over a head.
 */
export function shotsOf(cam, dur) {
  const shots = [];
  for (let i = 0; i < (cam?.length ?? 0); i++) {
    const flag = cam[i][9],
      set = flag && typeof flag === 'object' ? flag : null;
    if (!i || cam[i][7]) {
      if (i) shots[shots.length - 1].t1 = cam[i][0];
      shots.push({ index: shots.length, t0: cam[i][0], t1: Math.max(cam[i][0], dur || 0), framed: false, headroom: true });
    }
    const shot = shots[shots.length - 1];
    if (isFramedCameraRow(cam[i])) shot.framed = true;
    if (set?.headroom === false) shot.headroom = false;
  }
  return shots;
}

const isLow = row => row[9] === 'low' || Boolean(row[9]?.low);

function boxOf(parts) {
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const { a, b, radius } of parts) {
    for (let k = 0; k < 3; k++) {
      box[k] = Math.min(box[k], a[k] - radius, b[k] - radius);
      box[k + 3] = Math.max(box[k + 3], a[k] + radius, b[k] + radius);
    }
  }
  return box;
}

const _bind = new THREE.Matrix4();

/**
 * Where a figure of another kind than a person bears its head, chest, hips and shoulders at rest, in its own frame, as its
 * skeleton was bound.
 * @param {object | undefined} actor - One of the cast, with its `group` and the bones `head`, `chest`, `pelvis`, `armL`, `armR`.
 * @returns {{ head: number[] | null, chest: number[] | null, hips: number[] | null, left: number[] | null, right: number[] | null,
 *   faces: number[] | null } | null} Each `[x, y, z]`, metres, and `faces` the way its head's bone looks, of length one; null for a
 *   figure with no such bones.
 */
export function restShapeOf(actor) {
  let skeleton = null;
  actor?.group?.traverse?.(part => (skeleton ??= actor.head && part.skeleton?.bones.includes(actor.head) ? part.skeleton : null));
  if (!skeleton) return null;
  // the third axis of a bone as it was bound, or where it stands
  const readOf = (bone, from) => {
    const k = bone ? skeleton.bones.indexOf(bone) : -1;
    if (k < 0) return null;
    return _bind
      .copy(skeleton.boneInverses[k])
      .invert()
      .elements.slice(from, from + 3);
  };
  const placeOf = bone => readOf(bone, 12),
    faces = readOf(actor.head, 8),
    long = faces ? Math.hypot(...faces) || 1 : 1;
  return {
    head: placeOf(actor.head),
    chest: placeOf(actor.chest),
    hips: placeOf(actor.pelvis),
    left: placeOf(actor.armL),
    right: placeOf(actor.armR),
    faces: faces && faces.map(v => v / long),
  };
}

/** Where the parts of somebody of another kind are, as `poseShapeAt` has a person's. */
function kindShapeAt(who, rest, girth) {
  const sin = Math.sin(who.yaw),
    cos = Math.cos(who.yaw);
  const at = (own, x, y) => {
    const [ox, oy, oz] = own ? own.map(v => v * who.size) : [x, y, 0];
    return [who.x + cos * ox + sin * oz, who.y + oy, who.z - sin * ox + cos * oz];
  };
  const chest = at(rest?.chest, 0, 1.36 * girth),
    aside = 0.2 * girth,
    hand = [chest[0] + sin * 0.3 * girth, chest[1] - 0.3 * girth, chest[2] + cos * 0.3 * girth];
  return {
    head: at(rest?.head, 0, who.height * 0.88),
    chest,
    hips: at(rest?.hips, 0, 0.92 * girth),
    left: rest?.left ? at(rest.left) : [chest[0] - cos * aside, chest[1] + 0.04, chest[2] + sin * aside],
    right: rest?.right ? at(rest.right) : [chest[0] + cos * aside, chest[1] + 0.04, chest[2] - sin * aside],
    rightHand: hand,
    leftHand: hand,
    feet: [who.x, who.y, who.z],
    gaze: 0,
    faces: rest?.faces ? [cos * rest.faces[0] + sin * rest.faces[2], rest.faces[1], cos * rest.faces[2] - sin * rest.faces[0]] : null,
  };
}

/** Lays a body on the slope under it: its points turned up by `pitch` about `pivot`, along the way it faces, and lifted. */
function tip(shape, pivot, yaw, pitch, lift) {
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw);
  for (const part of TRUNK) {
    const point = shape[part];
    const ahead = (point[0] - pivot[0]) * sin + (point[2] - pivot[2]) * cos,
      up = point[1] - pivot[1],
      on = ahead * Math.cos(pitch) - up * Math.sin(pitch) - ahead;
    point[0] += sin * on;
    point[1] = pivot[1] + up * Math.cos(pitch) + ahead * Math.sin(pitch) + lift;
    point[2] += cos * on;
  }
}

/**
 * Has a body only so far in its shape as its change of pose has got from the shape `was`: the hips go straight to their place, and the
 * trunk swings about them, tipped forward meanwhile.
 */
function getOn(shape, was, { yaw, size, change: { share, lean, ahead } }) {
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw),
    from = [...was.hips],
    to = [...shape.hips],
    hips = to.map((v, k) => lerp(from[k], v, share));
  for (const part of TRUNK) {
    if (part === 'hips') continue;
    const [before, after] = [
      [was[part], from],
      [shape[part], to],
    ].map(([point, about]) => {
      const x = point[0] - about[0],
        z = point[2] - about[2],
        on = x * sin + z * cos,
        up = point[1] - about[1];
      return { aside: x * cos - z * sin, long: Math.hypot(on, up), angle: Math.atan2(on, up) };
    });
    const turn = after.angle - before.angle,
      angle = before.angle + (turn - Math.round(turn / TAU) * TAU) * share,
      long = lerp(before.long, after.long, share),
      aside = lerp(before.aside, after.aside, share),
      on = Math.sin(angle) * long;
    shape[part] = [hips[0] + sin * on + cos * aside, hips[1] + Math.cos(angle) * long, hips[2] + cos * on - sin * aside];
  }
  shape.hips = hips;
  shape.feet = shape.feet.map((v, k) => lerp(was.feet[k], v, share));
  tip(shape, [...hips], yaw, -lean, 0);
  for (const part of TRUNK) {
    shape[part][0] += sin * ahead * size;
    shape[part][2] += cos * ahead * size;
  }
}

/** Has a body lean from its feet, bend at its hips and turn its shoulders as what it does has it (sway-forecast.js). */
function swayWith(shape, { x, y, z, yaw, size, mounted, sway: { lean, bend, sink, shift, twist } }) {
  for (const part of TRUNK) {
    shape[part][0] += Math.sin(yaw) * shift * size;
    shape[part][1] += sink * size;
    shape[part][2] += Math.cos(yaw) * shift * size;
  }
  tip(shape, mounted ? [...shape.hips] : [x, y, z], yaw, -lean, 0);
  tip(shape, [...shape.hips], yaw, -bend, 0);
  const [cx, , cz] = shape.chest,
    sin = Math.sin(twist * SHOULDERS_TURN),
    cos = Math.cos(twist * SHOULDERS_TURN);
  for (const part of ['left', 'right', 'leftHand', 'rightHand']) {
    const point = shape[part],
      dx = point[0] - cx,
      dz = point[2] - cz;
    point[0] = cx + dx * cos + dz * sin;
    point[2] = cz - dx * sin + dz * cos;
  }
}

/** Has a body where it is on its way up from the ground, or down on it, from the shape `was` (ground-forecast.js). */
function getUpOn(shape, was, { x, y, z, yaw, size, change: { ground, t } }) {
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw);
  const inBody = ([px, py, pz], [ax, ay, az]) => [(px - ax) * sin + (pz - az) * cos, py - ay, (px - ax) * cos - (pz - az) * sin];
  const trunkIn = ({ hips, chest }) => {
    const [ahead, up] = inBody(hips, [x, y, z]),
      [on, over] = inBody(chest, hips);
    return { ahead: ahead / size, up: up / size, lean: Math.atan2(on, over) };
  };
  const [low, high] = ground.sinks ? [shape, was] : [was, shape],
    goal = trunkIn(shape),
    { ahead, up, lean, there } = trunkOnTheWay(ground, t, trunkIn(low), trunkIn(high)),
    hips = [x + sin * ahead * size, y + up * size, z + cos * ahead * size],
    about = shape.hips;
  for (const part of TRUNK) {
    const [on, over, aside] = inBody(shape[part], about),
      long = Math.hypot(on, over),
      angle = Math.atan2(on, over) - goal.lean + lean,
      forward = long * Math.sin(angle),
      now = [hips[0] + sin * forward + cos * aside, hips[1] + long * Math.cos(angle), hips[2] + cos * forward - sin * aside];
    shape[part] = shape[part].map((v, k) => lerp(now[k], v, there));
  }
}

/** Which way somebody's face looks, `[x, y, z]`: as their pose has it, turned after whom they look at. */
function faceOf({ who, gaze, faces }, scene, aim) {
  if (faces) return faces; // another kind than a person: as its head is built
  const { yaw, pitch } = gazeOf(who, scene, aim),
    up = Math.asin(gaze) + pitch;
  return [Math.sin(who.yaw + yaw) * Math.cos(up), Math.sin(up), Math.cos(who.yaw + yaw) * Math.cos(up)];
}

/** A body as capsules, from where it stands and the pose it is in. */
function bodyOf(who, shape, face, girth, large, ground) {
  const parts = [
    { part: 'head', a: face, b: face, radius: 0.11 * large },
    { part: 'shoulder', a: shape.left, b: shape.right, radius: 0.11 * girth },
    { part: 'torso', a: shape.hips, b: shape.chest, radius: 0.16 * girth },
    { part: 'legs', a: [shape.feet[0], shape.feet[1] + 0.18, shape.feet[2]], b: shape.hips, radius: 0.13 * girth },
  ];
  const horse = who.horse ?? (who.mounted ? who : null);
  if (horse) {
    const x = Math.sin(horse.yaw) * HORSE.half,
      z = Math.cos(horse.yaw) * HORSE.half,
      y = (horse === who ? who.y : ground(horse.x, horse.z)) + HORSE.up;
    parts.push({ part: 'mount', a: [horse.x - x, y, horse.z - z], b: [horse.x + x, y, horse.z + z], radius: HORSE.radius });
    const place = ([ahead, up]) => [horse.x + (x / HORSE.half) * ahead, y - HORSE.up + up, horse.z + (z / HORSE.half) * ahead];
    parts.push({ part: 'neck', a: place(HORSE.neck.from), b: place(HORSE.neck.to), radius: HORSE.neck.radius });
  }
  return { kind: 'body', id: who.id, name: who.id, actorId: who.id, parts, box: boxOf(parts) };
}

/**
 * The lines between those who talk in a shot, which its camera must not cross: from each who speaks to whoever they look at and to
 * the other when two speak, or, when one speaks alone, to the nearest who faces them. Of more who speak only those who look at each
 * other have a line: a company has no side. It holds while one of them speaks: afterwards they may go where they like.
 */
function linesBetween(cast, speakers) {
  const lines = [],
    drawn = new Set();
  const draw = (a, b) => {
    const key = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`,
      apart = Math.hypot(b.x - a.x, b.z - a.z);
    if (a === b || drawn.has(key) || !a.active || !b.active || apart < TALKERS[0] || apart > TALKERS[1]) return;
    drawn.add(key);
    lines.push([a.x, a.z, b.x, b.z]);
  };
  const talking = [...speakers].map(id => cast[id]).filter(who => TALKING.has(who.task));
  for (const a of talking) {
    if (cast[a.watch]) draw(a, cast[a.watch]);
    if (speakers.size === 2) for (const other of speakers) draw(a, cast[other]);
  }
  if (lines.length || speakers.size !== 1 || !talking.length) return lines;
  const [a] = talking;
  let nearest = null,
    least = 5.5;
  for (const b of Object.values(cast)) {
    const x = b.x - a.x,
      z = b.z - a.z,
      apart = Math.hypot(x, z);
    if (b === a || !b.active || LYING.has(b.pose) || apart < TALKERS[0] || apart >= least) continue;
    if (Math.sin(a.yaw) * x + Math.cos(a.yaw) * z < FACING * apart || Math.sin(b.yaw) * x + Math.cos(b.yaw) * z > -FACING * apart) continue;
    least = apart;
    nearest = b;
  }
  if (nearest) draw(a, nearest);
  return lines;
}

/**
 * The moments of one film's shots.
 * @param {object} options
 * @param {object} options.film - Its script.
 * @param {object} options.forecast - Its `createSceneForecast(...).open(...)`.
 * @param {object} options.space - Where it plays: `ground`, `roofHeight` or `ceiling`, `lowLens`.
 * @param {number} options.baseFov - The visitor's own field of view, degrees.
 * @param {number} options.aspect - The picture's width over its height.
 * @param {Record<string, { x: number, y: number, z: number }>} options.named - Where the targets its keys name stand.
 * @param {object} options.set - Its `createSightSet`.
 * @param {string[]} options.props - The props its steps name.
 * @param {Record<string, object>} [options.makes] - How each of them is held and worn (shot-sight-props.js).
 * @param {Record<string, object>} [options.rests] - The `restShapeOf` each of its cast that is no person.
 * @param {Array<object>} [options.standers] - Bodies that stand about all through it.
 * @returns {{ timesOf: (shot: object) => number[], at: (shot: object, t: number, speakers: Set<string>) => object }}
 */
export function createShotMoments({ film, forecast, space, baseFov, aspect, named, set, props, makes = {}, rests = {}, standers = [] }) {
  const key = { src: null, dst: null, u: 0 },
    eye = new THREE.Vector3(),
    aim = new THREE.Vector3(),
    ground = (x, z) => space.ground(x, z),
    earth = { kind: 'ground', id: 'ground', name: 'ground', sample: ground };
  let now = null; // the moment being told: its second and the bodies told so far
  const propAt = createPropStances({ legsOf: forecast.propLegs, bodyAt, ground, makes });

  /** The seconds of a shot that are looked at. */
  function timesOf({ t0, t1 }) {
    const from = Math.min(t1, t0 + SETTLED),
      to = Math.max(from, t1 - SETTLED),
      count = clamp(Math.ceil((to - from) / STEP), 1, MOST),
      times = [];
    for (let i = 0; i < count; i++) times.push(from + ((to - from) * (i + 0.5)) / count);
    return times;
  }

  // Where the camera stands and looks at a second, before anything steps aside: scene-shots.js's own way of it.
  function camera(shot, t, cast, anchor, crowns) {
    const { src, dst, u } = cameraKeyAt(film.cam, t, key),
      carried = cast[film.camOn],
      x0 = carried?.active ? carried.x : anchor.x,
      z0 = carried?.active ? carried.z : anchor.z;
    const looksAt = (row, axis) =>
      typeof row[4] === 'string' ? named[row[4]][axis] : { x: x0, y: anchor.y, z: z0 }[axis] + row[4 + 'xyz'.indexOf(axis)];
    eye.set(x0 + lerp(src[1], dst[1], u), anchor.y + lerp(src[2], dst[2], u), z0 + lerp(src[3], dst[3], u));
    aim.set(
      lerp(looksAt(src, 'x'), looksAt(dst, 'x'), u),
      lerp(looksAt(src, 'y'), looksAt(dst, 'y'), u),
      lerp(looksAt(src, 'z'), looksAt(dst, 'z'), u),
    );
    swayMaster(eye, t);
    const floors = masterFloors(film, space, isLow(src) || isLow(dst)),
      fov = baseFov - masterLongLens(baseFov, src[8] && dst[8] ? lerp(src[8], dst[8], u) : src[8], t);
    keepOverGround(eye, aim, floors, ground);
    if (shot.headroom) protectMasterHeadroom(eye, aim, fov, crowns, { headTopOf: who => who.crown });
    return { fov, lensFloor: floors.lens };
  }

  function personShape(who) {
    const { x, z, size } = who,
      pose = who.laid ?? who.pose;
    let { y, yaw } = who;
    if (who.mounted) y += RIDER;
    // whoever lies face down goes down the other way where the ground ahead has no room for them
    if (pose === 'prone' && fallSideWithRoom(ground, { x, z, yaw, fall: -1 }, BODY_LENGTH * size) > 0) yaw += Math.PI;
    const shape = poseShapeAt({ x, y, z, yaw }, pose, size, who.breadth, who.seat?.y ?? null);
    if (who.change) {
      const was = poseShapeAt({ x, y, z, yaw }, who.change.from, size, who.breadth, who.seat?.y ?? null);
      (who.change.ground ? getUpOn : getOn)(shape, was, { ...who, y, yaw });
    }
    if (who.sway) swayWith(shape, { ...who, y });
    if (pose === 'crawl') {
      const { pitch, hipOffset } = solveCrawlSlope(ground, { x, z, yaw }, CRAWL[0] * size, CRAWL[1] * size);
      tip(shape, [x, y, z], yaw, pitch, hipOffset);
    } else if (pose === 'prone') {
      const { pitch, baseY } = solveRecumbentSlope(ground, { x, z, yaw, fall: -1 }, BODY_LENGTH * size, BODY_WIDTH * size);
      tip(shape, [x, y, z], yaw, pitch, baseY - y);
    }
    return shape;
  }

  const girthOf = who => Math.max(0.6, who.height / 1.75);
  // how large somebody's head is: their look says how large it is for their body
  const headOf = who => (who.kind === 'human' ? who.size * (who.headSize ?? 1) : girthOf(who));

  function shapeOf(who) {
    const shape = who.kind === 'human' ? personShape(who) : kindShapeAt(who, rests[who.id], girthOf(who));
    shape.stand = [who.x, who.y + (who.mounted && who.kind === 'human' ? RIDER : 0), who.z];
    return shape;
  }

  // One of the cast as what they hold or wear follows them, at the moment being told or another.
  function bodyAt(id, t) {
    const scene = now?.t === t ? now.scene : forecast.at(t),
      who = scene.cast[id];
    if (!who?.active) return null;
    const shape = (now?.t === t && now.shapes[id]) || shapeOf(who);
    return { who, shape, look: faceOf({ who, gaze: shape.gaze, faces: shape.faces }, scene, aim) };
  }

  function at(shot, t, speakers) {
    const scene = forecast.at(t),
      { cast, anchor, stage } = scene,
      shapes = {},
      heads = [],
      bodies = [],
      crowns = [];
    for (const id in cast) {
      const who = cast[id];
      if (!who.active) continue;
      const shape = (shapes[id] = shapeOf(who)),
        large = headOf(who),
        face = [shape.head[0], shape.head[1] + EYES_OVER_HEAD * large, shape.head[2]],
        speaking = TALKING.has(who.task),
        lies = LYING.has(who.pose) || (who.pose === 'prone' && !who.awake);
      crowns.push({
        active: true,
        inScene: true,
        kind: who.kind,
        x: who.x,
        y: who.y,
        z: who.z,
        height: who.height,
        crown: shape.head[1] + CROWN_OVER_HEAD * who.size * (who.headSize ?? 1),
      });
      if (!LYING.has(who.pose)) bodies.push(bodyOf(who, shape, face, girthOf(who), large, ground));
      if (!speaking && (lies || !who.humanSized)) continue;
      heads.push({
        kind: 'head',
        id,
        actorId: id,
        point: face,
        chest: shape.chest,
        large,
        facing: [0, 0, 0],
        looks: lies ? null : { who, gaze: shape.gaze, faces: shape.faces },
        speaking,
        followed: film.camOn === id,
        primary: speaking || film.camOn === id,
        ignore: who.coupled,
      });
    }
    const { fov, lensFloor } = camera(shot, t, cast, anchor, crowns),
      far = eye.distanceTo(aim);
    for (const head of heads) if (head.looks) head.facing = faceOf(head.looks, { cast, stage }, aim);
    if (far > FAR)
      aim
        .sub(eye)
        .multiplyScalar(FAR / far)
        .add(eye);
    const obstacles = bodies.filter(o => Math.hypot(o.parts[0].a[0] - eye.x, o.parts[0].a[2] - eye.z) < FAR);
    now = { t, scene, shapes };
    for (const name of props) {
      const stance = propAt(name, t);
      if (stance !== null) obstacles.push(...set.propAt(name, stance));
    }
    obstacles.push(...standers, earth);
    return {
      t,
      cast,
      eye: eye.toArray(),
      aim: aim.toArray(),
      fov,
      aspect,
      heads,
      obstacles,
      lensFloor,
      lines: linesBetween(cast, new Set([...speakers].filter(id => cast[id]?.active))),
    };
  }

  /** Who speaks at any of a shot's seconds. */
  function speakersOf(times) {
    const speakers = new Set();
    for (const t of times) {
      const { cast } = forecast.at(t);
      for (const id in cast) if (cast[id].active && TALKING.has(cast[id].task)) speakers.add(id);
    }
    return speakers;
  }

  return { timesOf, speakersOf, shapeOf, at };
}
