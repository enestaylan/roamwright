/**
 * The film camera that steps aside: when something stands between the camera of a scripted shot and those it is about, the shot is
 * moved a little before it begins, and keeps to that all through it. What would be in the way is foretold from the script
 * (shot-sight-moments.js) and the set as it stands when the film opens (shot-sight-set.js), so the move is the same each time
 * the film is played or sought; the work is done behind the curtain and, a little a frame, during the shots before.
 * A shot that is clear stays exactly as it is written, and so does one the script marks as meant (camera-track.js's `isFramedCameraRow`).
 *
 * ```js
 * const sight = createShotSight({ scene, camera, getSpace: () => ({ id: 'world', ground: groundAt }), collide: () => false });
 * ```
 *
 * @level world
 * @need a film's camera that moves aside before somebody is hidden from it
 * @module
 */
import * as THREE from 'three';
import { sstep } from '../../math/numbers/scalar.js';
import { createSceneForecast } from '../../motion/films/scene-forecast.js';
import { WAITS } from '../gpu/buffer-read-back.js';
import { createShotMoments, restShapeOf, shotsOf } from './shot-sight-moments.js';
import { createSightSet } from './shot-sight-set.js';
import { SIGHT_LIMITS, blockersOf, lookFrom } from './shot-sight-lines.js';
import { NO_MOVE, applyShotAdjustment } from './shot-sight-moves.js';
import { targetsOf } from './shot-sight-picture.js';
import { solveShot } from './shot-sight-solver.js';
import { SHOT_SIGHT_BOUNDS } from './shot-sight-bounds.js';
import { createStageTops, stageBoxes } from './stage-tops.js';

const FRAME_MS = 0.8, // of a frame that is seen, for the shots to come
  UNSEEN_MS = 14, // of one behind the curtain
  SOUGHT = 0.5, // seconds between two frames past which the film was sought in, not played
  EASE_IN = 1.4, // seconds a first shot takes to step aside when it was on the picture before its plan was made
  AGAIN = 8, // seconds before its cut that a shot is looked at anew, if a prop that moves its own parts has done so
  AGAIN_EVERY = 2, // and so many between two such looks
  SOON = 12, // seconds of the film ahead for which the cameras come first, and what stands about its people is told before it opens
  STIRS = [2, 5, 10], // seconds after a cue at which what it moved is looked for
  LEAVES = 0.32, // metres the lens keeps from a plant
  FORGETS = 0.8, // of how long the longest piece of work took, what is left of it after each shorter one
  MOST_STANDERS = 48; // people standing about that one film looks at

/** What a shot is given that is not looked at. */
const AS_WRITTEN = Object.freeze({ status: 'framed', ...NO_MOVE, blocker: '', reason: 'the script means it so' });

const seedOf = (id, index) => {
  let h = 2166136261 ^ index;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** The seconds of a film at which its set is looked at again: some after each `cue`, when what it moves may have come to rest. */
const stirsOf = event => (event.steps ?? []).filter(([, verb]) => verb === 'cue').flatMap(([t]) => STIRS.map(after => t + after));

/**
 * Binds the camera's step aside to a world.
 * @param {object} options
 * @param {import('three').Scene} options.scene
 * @param {import('three').WebGLRenderer} [options.renderer]
 * @param {import('three').PerspectiveCamera} options.camera
 * @param {object[]} [options.actorList] - The live cast, whose figures are no part of the set.
 * @param {Record<string, object>} [options.actors] - The same by id: a forecast reads each one's size, kind and seed.
 * @param {object[]} [options.crowds] - The live crowds (`list`, `mesh`, `space`): those who stand still are kept clear of.
 * @param {() => object} options.getSpace - The space being shown: `id`, `ground`, `roofHeight` or `ceiling`, `lowLens`.
 * @param {() => number} [options.getBaseFov] - The visitor's vertical field of view, degrees.
 * @param {(name: string, out: import('three').Vector3) => void} [options.resolveNamedTarget] - Where a named target of a key stands.
 * @param {(event: object, key: string | null, out: object) => void} [options.resolveAnchor] - Where a film, or its `anchor` step, is set.
 * @param {(height: unknown, x: number, z: number, anchorY: number) => number} [options.heightAt] - Reads a script's height.
 * @param {(x: number, z: number, radius: number) => boolean} [options.collide]
 * @param {object} [options.locomotion] - What this world's walkers are given (`topPace`, `kinds`).
 * @param {object} [options.combat] - What its fights are had by (`hash`, `cuts`).
 * @param {(x: number, y: number, z: number) => boolean} [options.lensBlocked] - Whether a lens cannot be there.
 * @param {(space: string, at: import('three').Vector3, room: number) => boolean} [options.plantAround] - Whether a plant is.
 * @param {(name: string) => object | null} [options.getPropObject] - A scene prop's object.
 * @param {Partial<typeof SHOT_SIGHT_BOUNDS>} [options.bounds]
 * @returns {{ adjust: (director: object, event: object, eye: object, aim: object) => boolean, lookAhead: (director: object,
 *   event: object) => void, settled: (event: object, until: number) => boolean, settle: () => void, clear: () => void,
 *   summary: () => object | null, foretold: (t: number) => object | null }} `adjust` moves the lens of the shot now playing and says whether it did; `lookAhead` only works
 *   on the shots to come; `settled` says whether every shot that begins before a second of the film has its plan, which a curtain
 *   can wait for; `settle` makes all that are still to be made at once, for a tool that does not play the film in its own time;
 *   `summary` tells what became of each shot of the film; `foretold` what its forecast has at a second, the camera moved as planned, and
 *   whom it counts as what the shot is about (`counted`) and who hides whom then (`hides`), for a tool that holds it against what is really there.
 */
export function createShotSight({
  scene,
  renderer = null,
  camera,
  actorList = [],
  actors = {},
  crowds = [],
  getSpace,
  getBaseFov = () => 58,
  resolveNamedTarget = null,
  resolveAnchor = null,
  heightAt = (h, x, z, y) => (typeof h === 'number' ? y + h : getSpace().ground(x, z)),
  collide,
  locomotion,
  combat,
  lensBlocked = null,
  plantAround = null,
  getPropObject = () => null,
  bounds,
}) {
  const at = { ...SHOT_SIGHT_BOUNDS, ...bounds };
  const forecaster = createSceneForecast({
    ground: (x, z) => getSpace().ground(x, z),
    collide,
    heightAt,
    anchorAt: resolveAnchor,
    actors,
    locomotion,
    combat,
  });
  const _eye = new THREE.Vector3(),
    stage = createStageTops();
  let current = null;

  const plantsNear = (x, y, z, room) => Boolean(plantAround?.(getSpace().id, _eye.set(x, y, z), room + LEAVES));
  const eyeBlocked = (x, y, z, plants) => Boolean(lensBlocked?.(x, y, z)) || (plants && plantsNear(x, y, z, 0));

  // The film's people and crowds are not of its set: they are foretold, or walk where they like.
  function outOfSet() {
    const out = new Set();
    for (const a of actorList) {
      if (!a) continue;
      for (const one of [a.group, a.mount?.group, a.mount?.mesh, a.beside?.H?.mesh, a.loose?.H?.mesh]) if (one) out.add(one);
    }
    for (const crowd of crowds) for (const one of [crowd.mesh, crowd.group]) if (one) out.add(one);
    return out;
  }

  function standersIn(boxes, space) {
    const standers = [];
    for (const crowd of crowds) {
      if (crowd.beasts || (crowd.space !== undefined && crowd.space !== space.id && crowd.space !== space)) continue;
      const list = crowd.list ?? [];
      for (let i = 0; i < list.length && standers.length < MOST_STANDERS; i++) {
        const { ax: x, az: z, gy, move, sp: pace, len, home, out } = list[i];
        if (move || (pace > 1e-3 && len > 0.5) || home < 0 || out <= 0 || !Number.isFinite(x + z)) continue;
        if (!boxes.some(b => x > b[0] && x < b[3] && z > b[2] && z < b[5])) continue;
        const y = Number.isFinite(gy) ? gy : space.ground(x, z),
          id = `crowd:${crowd.kind ?? ''}:${i}`,
          face = [x, y + 1.64, z];
        standers.push({
          kind: 'body',
          id,
          name: id,
          actorId: id,
          box: [x - 0.25, y + 0.1, z - 0.25, x + 0.25, y + 1.8, z + 0.25],
          parts: [
            { part: 'torso', a: [x, y + 0.35, z], b: [x, y + 1.48, z], radius: 0.18 },
            { part: 'head', a: face, b: face, radius: 0.11 },
          ],
        });
      }
    }
    return standers;
  }

  // All that a shot's lines of sight may cross, wherever its camera may step to.
  function boxOf(moments) {
    const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    const take = (p, pad) => {
      for (let k = 0; k < 3; k++) {
        box[k] = Math.min(box[k], p[k] - pad);
        box[k + 3] = Math.max(box[k + 3], p[k] + pad);
      }
    };
    for (const { eye, aim, heads } of moments) {
      const reach = Math.hypot(aim[0] - eye[0], aim[1] - eye[1], aim[2] - eye[2]);
      take(eye, Math.max(at.lift, Math.min(reach, at.pivot) * 2 * Math.sin(at.turn / 2)) + 0.4);
      take(aim, 0.4);
      for (const { point } of heads) if (Math.hypot(point[0] - eye[0], point[2] - eye[2]) < reach + 8) take(point, 0.4);
    }
    return box;
  }

  function* makeReady(film) {
    const { event, space, shots } = film;
    for (let t = 0; t <= event.dur; t += 0.5) {
      film.forecast.run(t);
      yield;
    }
    film.forecast.run(Infinity);
    const props = new Map();
    for (const step of event.steps ?? []) {
      const object = step[1] === 'prop' && !props.has(step[2]) ? getPropObject(step[2]) : null;
      if (object) props.set(step[2], object);
    }
    const out = outOfSet();
    film.movers = [...props].filter(([, object]) => object.userData.tick);
    film.set = createSightSet({ scene, renderer, camera, leftOut: o => out.has(o) });
    const rests = {};
    for (const id in event.cast) if (actors[id] && actors[id].kind !== 'human') rests[id] = restShapeOf(actors[id]);
    const making = {
      film: event,
      rests,
      forecast: film.forecast,
      space,
      baseFov: getBaseFov(),
      aspect: camera.aspect,
      named: film.named,
      set: film.set,
      props: [...props.keys()],
      makes: Object.fromEntries([...props].map(([name, object]) => [name, object.userData])),
    };
    const plain = createShotMoments({ ...making, props: [] });
    const boxes = [];
    for (const shot of shots) {
      if (shot.framed) continue;
      const times = plain.timesOf(shot);
      boxes.push((shot.box = boxOf(times.filter((_, i) => i % 4 === 0 || i === times.length - 1).map(t => plain.at(shot, t, new Set())))));
      yield;
    }
    const about = space.tops ? yield* stageBoxes(film.forecast, event) : [];
    film.lookAround = function* (soon = about) {
      yield* film.set.look([...boxes, ...about], props, [...boxes, ...soon]);
      film.told += yield* stage.tell(space.tops, film.set, about, soon);
    };
    // where its people come later is looked at while it plays
    const soon = about.filter(({ from, to }) => from <= film.at + SOON && to >= film.at);
    yield* film.lookAround(soon);
    if (soon.length < about.length) film.rest = film.lookAround();
    film.moments = createShotMoments({ ...making, standers: standersIn(boxes, space) });
  }

  function* plan(film, index) {
    const shot = film.shots[index],
      { moments: m, space } = film,
      times = m.timesOf(shot),
      speakers = m.speakersOf(times),
      set = film.set.near(shot.box),
      looks = film.looks;
    const momentAt = t => {
      if (t < shot.t0 || t > shot.t1) return null;
      const moment = m.at(shot, t, speakers);
      moment.obstacles.push(...set);
      return moment;
    };
    const moments = [];
    for (const t of times) {
      moments.push(momentAt(t));
      yield;
    }
    const roof = space.roofHeight ?? space.ceiling;
    const made = yield* solveShot(
      {
        moments,
        step: times.length > 1 ? times[1] - times[0] : Math.max(0.12, shot.t1 - shot.t0),
        momentAt,
        seed: seedOf(film.event.id ?? '', index),
        groundAt: (x, z) => space.ground(x, z),
        roofAt: roof ? (x, z) => roof(x, z) : null,
        lensFloor: moments[0].lensFloor,
        eyeBlocked,
        plantsNear,
      },
      at,
    );
    if (film.plans[index] && film.index >= index) return; // a shot keeps the plan it began with
    film.plans[index] = made;
    film.seenAt[index] = looks;
  }

  // What a prop does with its own parts nobody can foretell: they are looked at again, and the shot planned as they are by then.
  function* planAnew(film, index) {
    let shifted = false;
    for (const [name, object] of film.movers) shifted = (yield* film.set.lookAgain(name, object)) || shifted;
    if (shifted) film.looks++;
    if (film.seenAt[index] < film.looks) yield* plan(film, index);
  }

  // Whether a cue has had the time to move what it moves since the set was last looked at: a mast that falls, a ship that comes
  // alongside. What lies or stands there now is told to the people who are near it.
  function stirred(film) {
    let due = false;
    for (const at of film.stirs) due ||= at <= film.at && at > film.lookedAt;
    if (due) film.lookedAt = film.at;
    return due;
  }

  // The next shot that is to be looked at anew, or -1.
  function dueAnew(film) {
    if (!film.ready || !film.movers.length) return -1;
    for (let i = film.index + 1; i < film.shots.length && film.shots[i].t0 - film.at <= AGAIN; i++) {
      if (!film.shots[i].framed && film.at - (film.anew.get(i) ?? -Infinity) >= AGAIN_EVERY) return i;
    }
    return -1;
  }

  function open(director, event) {
    if (current?.event === event) return current;
    clear();
    const anchor = { x: director.A.x, y: director.A.y, z: director.A.z },
      named = {},
      shots = shotsOf(event.cam, event.dur);
    // where the film was set as it began: the ground may be another by now than it was then, so it is asked again only once a step has moved it
    if ((event.steps ?? []).some(([t, verb]) => verb === 'anchor' && t <= director.t)) resolveAnchor?.(event, null, anchor);
    for (const [, , , , name] of event.cam) {
      if (typeof name !== 'string' || named[name]) continue;
      named[name] = new THREE.Vector3();
      resolveNamedTarget?.(name, named[name]);
    }
    current = {
      event,
      space: getSpace(),
      shots,
      named,
      plans: shots.map(shot => (shot.framed ? AS_WRITTEN : null)),
      forecast: forecaster.open(event, anchor),
      set: null,
      movers: [], // the props that move their own parts, `[name, object]`
      looks: 0, // how many times any was found to have done so, and by how many each plan was made
      seenAt: [],
      anew: new Map(), // by shot, the second at which it was last looked at anew
      moments: null,
      stirs: stirsOf(event),
      lookedAt: director.t, // the second at which the set was last looked at
      lookAround: null, // takes in the set as it is by now
      rest: null, // the work on what stands about its people later in the film, until it is done
      told: 0, // tops of what stands about its people that were found
      ready: false,
      index: 0,
      at: 0, // the film's second of the frame before
      cameLate: NaN, // the second at which the plan of a shot already on the picture was made
      late: -1, // the shot on the picture that began before its plan was made: it stays as written to its end
      lates: 0, // how many shots so
      most: 0, // milliseconds of one frame, and of one frame that was made to wait for a plan
      waited: 0,
      worked: 0, // milliseconds all in all, and between two rests at the most
      longest: 0,
      piece: 0, // milliseconds the next piece of work is taken to need
    };
    current.work = makeReady(current);
    return current;
  }

  // The next work is on what stands about the film's people later on, unless the camera of a shot soon to come has no plan yet.
  const restIsNext = (film, next) => Boolean(film.rest) && (next < 0 || film.shots[next].t0 > film.at + SOON);

  // For whom the film was sought in: where people are by now may not have been looked at yet.
  function finishRest(film) {
    if (!film?.rest) return;
    while (!film.rest.next(true).done);
    film.rest = null;
  }

  // Works on the film until `deadline`, or until the shot `wanted` has its plan. With `hurry` nothing is waited for.
  function workOn(film, from, deadline, { wanted = -1, hurry = false } = {}) {
    for (;;) {
      if (wanted >= 0 && film.plans[wanted]) return;
      if (!film.work) {
        let next = wanted;
        for (let i = from; next < 0 && i < film.shots.length; i++) if (!film.plans[i]) next = i;
        for (let i = 0; next < 0 && i < from; i++) if (!film.plans[i]) next = i;
        if (!restIsNext(film, next)) {
          const anew = next < 0 ? dueAnew(film) : -1;
          if (anew >= 0) film.anew.set((next = anew), film.at);
          if (next < 0) {
            if (!film.ready || !stirred(film)) return;
            film.work = film.lookAround();
            film.workOn = -1;
            continue;
          }
          film.work = anew < 0 ? plan(film, next) : planAnew(film, next);
          film.workOn = next;
        }
      } else if (wanted >= 0 && film.ready && film.workOn !== wanted) {
        film.work.return();
        film.work = plan(film, wanted);
        film.workOn = wanted;
      }
      const began = performance.now(),
        { done, value } = (film.work ?? film.rest).next(hurry),
        now = performance.now();
      film.worked += now - began;
      film.longest = Math.max(film.longest, now - began);
      if (done) {
        if (film.work) film.work = null;
        else film.rest = null;
        film.ready = true;
      }
      if (value === WAITS && !hurry) return;
      film.piece = Math.max(now - began, film.piece * FORGETS);
      if (now + film.piece >= deadline) return; // the next piece of work is taken to be as long as the longest of late
    }
  }

  const shotAt = (shots, t) => {
    let index = 0;
    while (index < shots.length - 1 && shots[index + 1].t0 <= t) index++;
    return index;
  };

  function adjust(director, event, eye, aim) {
    if (!event?.cam?.length) return false;
    const began = performance.now(),
      film = open(director, event),
      index = shotAt(film.shots, director.t),
      cut = index !== film.index,
      unseen = director.ready === false,
      sought = Math.abs(director.t - film.at) > SOUGHT;
    film.index = index;
    film.at = director.t;
    stage.follow();
    if (cut || sought) film.late = -1;
    if (sought) {
      film.anew.clear();
      film.lookedAt = -Infinity;
    }
    if (!film.plans[index] && !unseen) {
      if (index === 0 && director.blend < 1) film.cameLate = director.t;
      else if (sought) {
        workOn(film, index, Infinity, { wanted: index, hurry: true });
        film.waited = Math.max(film.waited, performance.now() - began);
      } else if (film.late !== index) {
        film.late = index; // a frame held up at the cut would be seen, and so would a camera that moves in the shot
        film.lates++;
        if (film.ready && film.workOn === index) {
          film.work?.return(); // it would come too late
          film.work = null;
        }
      }
    }
    if (sought && !unseen) finishRest(film);
    const late = film.late === index;
    const next = index + (late || film.plans[index] ? 1 : 0);
    if (unseen || !cut) workOn(film, next, began + (unseen ? UNSEEN_MS : FRAME_MS), { hurry: unseen });
    const move = late ? null : film.plans[index],
      share = index === 0 && film.cameLate >= 0 ? sstep(0, EASE_IN, director.t - film.cameLate) : 1;
    if (move) applyShotAdjustment(eye, aim, move, share);
    if (!unseen) film.most = Math.max(film.most, performance.now() - began);
    return move?.status === 'cleared' && share > 0;
  }

  function lookAhead(director, event) {
    if (current?.event !== event) return;
    const index = shotAt(current.shots, director.t);
    current.at = director.t;
    workOn(current, index, performance.now() + FRAME_MS);
  }

  function settled(event, until) {
    if (current?.event !== event) return !event?.cam?.length;
    for (let i = 0; i < current.shots.length && current.shots[i].t0 < until; i++) if (!current.plans[i]) return false;
    return true;
  }

  function settle() {
    for (let i = 0; current && i < current.shots.length; i++) workOn(current, i, Infinity, { wanted: i, hurry: true });
    finishRest(current);
  }

  function clear() {
    current?.work?.return(); // it may hold a buffer on the card
    current?.rest?.return();
    current = null;
    stage.letGo();
  }

  function summary() {
    if (!current) return null;
    const { event, shots, plans, lates, told, most, waited, worked, longest } = current;
    return {
      film: event.id,
      late: lates,
      told,
      mostMs: +most.toFixed(2),
      waitedMs: +waited.toFixed(2),
      workedMs: +worked.toFixed(1),
      longestMs: +longest.toFixed(2),
      shots: shots.map(({ t0, t1 }, i) => ({ t0, t1, ...(plans[i] ?? { status: 'unmade', ...NO_MOVE }) })),
    };
  }

  function foretold(t) {
    if (!current?.ready) return null;
    const shot = current.shots[shotAt(current.shots, t)],
      plan = current.plans[shot.index];
    if (shot.framed || !plan) return null;
    const moment = current.moments.at(shot, t, new Set()),
      eye = new THREE.Vector3().fromArray(moment.eye),
      aim = new THREE.Vector3().fromArray(moment.aim);
    applyShotAdjustment(eye, aim, plan);
    moment.obstacles.push(...current.set.near(shot.box));
    const from = eye.toArray(),
      towards = aim.toArray(),
      look = lookFrom(from, towards, moment.fov, moment.aspect),
      targets = targetsOf(moment, from, look, towards),
      hides = [];
    blockersOf({ targets, obstaclesOf: () => moment.obstacles }, from, look, SIGHT_LIMITS.faceRadius, (target, by) =>
      hides.push([target.id, by.actorId ?? by.id]),
    );
    return { ...moment, eye: from, aim: towards, status: plan.status, blocker: plan.blocker, hides, counted: targets.map(({ id }) => id) };
  }

  return { adjust, lookAhead, settled, settle, clear, summary, foretold };
}
