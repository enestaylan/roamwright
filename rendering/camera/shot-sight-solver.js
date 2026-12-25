/**
 * How a film's shot steps aside when something stands between its camera and those it is about: the shot is judged as it is
 * written over all its length; if somebody it is about is hidden, the smallest move that frees them is sought (round the one it
 * looks at, up or down, nearer) and held for the whole shot. A clear shot is left exactly as it is.
 *
 * Every choice follows from the shot's moments alone, so it is the same each time. Pure: no Three.js objects.
 * @module
 */
import { hashNumber } from '../../math/numbers/random.js';
import { rayAabb } from '../../math/light/sight-rays.js';
import { NO_MOVE, applyShotAdjustment, movesBeside, movesOf, pivotsOf } from './shot-sight-moves.js';
import { SIGHT_LIMITS, blockersOf, inPicture, lookFrom, stopsCamera } from './shot-sight-lines.js';
import { lineTo, nearLine, tooClose } from './shot-sight-near.js';
import { companyOf, isCut, isShown, lossOf, targetsOf, weightOf } from './shot-sight-picture.js';
import { createTally } from './shot-sight-tally.js';

/** How far a shot may be moved, and what it must keep to when it is. Lengths are metres. */
export const SHOT_SIGHT_BOUNDS = Object.freeze({
  turn: (28 * Math.PI) / 180, // round the one it looks at, to either side
  lift: 1.5, // up or down
  nearest: 2 / 3, // of its distance; never further off
  shrink: 1.04, // how many times further off the ones it is about may come to stand
  pivot: 22, // a shot aimed further off than this turns about a point this far ahead at most
  roomyFaces: [0.16, 0.1, 0.06], // a moved camera has so much more than a face free, the first of these that it can: nobody stands quite where they are foretold
  spareFace: 0.01, // and this much at the least
  grazes: 0.04, // a shot as it is written is taken to be blocked as well where somebody or something stands so near the edge of a face
  grazesFor: 1, // for so many seconds: they are not foretold to the centimetre
  cutFor: 0.5, // seconds for which a head may be cut off by the edge of the picture: somebody walks past
  grazeWorth: 0.5, // what a move for a graze alone may cost (`movesOf`; 14 degrees to the side are as much)
  bodyRoom: 0.3, // from the lens to anybody
  mountRoom: 0.85, // and to a horse
  wallRoom: 0.11,
  roofRoom: 0.13,
  groundRoom: 0.15,
  edge: 0.88, // of the picture's half width or height, that a face must stay within
  turnsFrom: 0.3, // how much less of somebody a move may show before those that show more are tried
  others: 0.25, // what somebody the shot is not about is worth to its picture, of what one it is about is
  movesRoom: 0.6, // from a line of sight to where a thing that moves by itself hung as the film opened: a moved camera stays so clear of it
  worth: 0.75, // a move that leaves something in the way must bring it down to this share at most: what is foretold is not quite what comes
});

const UNSURE = 0.5, // steps longer than it was seen for that a moved camera is taken to have something before it
  COARSE = 16, // moments of a shot that every move is looked at, and how many moves are then looked at closely
  LIFTED = 0.08, // metres a moved camera may be lifted by the ground beyond what a move lifts it
  PEEK = 4, // of the moments of a glance every so many are enough to say in what order the moves are glanced at
  MOST_LIKELY = 60, // moves that are glanced at of those it was a moment's look at
  MOST_HOPES = 14,
  MOST_STARTS = 3; // of those, about how many it is also looked between the steps
const WHY = {
  wall: 'a wall or a set piece stands on every side it could step to',
  body: 'others stand on every side it could step to',
  line: 'it would cross the line between two who talk',
  ground: 'the ground is in the way',
  roof: 'the roof is in the way',
  frame: 'the one it is about would leave the picture',
  size: 'the one it is about would look smaller',
  blocked: 'it is hidden from every side the camera may step to',
  moves: 'a thing that moves by itself hangs near, and where it will be is not known',
};

const EDGE = Object.freeze({ id: 'edge', name: 'the edge of the picture', kind: 'edge' }); // what hides a head that is cut off

const _place = [0, 0, 0];

const scoreOf = faults => faults.reduce((sum, f) => sum + weightOf(f.target) * (1 + Math.min(f.seconds, 12) / 4), 0);

/**
 * Solves one shot. A generator: it rests (`yield`) after each moment it has looked at, so its work can be spread over frames.
 *
 * @param {object} shot
 * @param {Array<object>} shot.moments - The shot at even times: `{ t, eye, aim, fov, aspect, heads, obstacles, lines }`, where a head
 *   is `{ kind: 'head', id, actorId, point, facing: [x, y, z], speaking, followed, primary, ignore }`, `obstacles` are
 *   shot-sight-lines.js's and `lines` the ones between two who talk, `[ax, az, bx, bz]`.
 * @param {number} shot.step - Seconds between two moments.
 * @param {(t: number) => object | null} [shot.momentAt] - The shot at any other second of it.
 * @param {number} [shot.seed=1] - Chooses between left and right when either would do.
 * @param {(x: number, z: number) => number} [shot.groundAt]
 * @param {(x: number, z: number) => number} [shot.roofAt] - The room's height over its ground.
 * @param {number} [shot.lensFloor] - The least height of the lens over the ground.
 * @param {(x: number, y: number, z: number, plants: boolean) => boolean} [shot.eyeBlocked] - Whether the lens cannot be there; plants are asked for only if `plants`.
 * @param {(x: number, y: number, z: number, room: number) => boolean} [shot.plantsNear] - Whether any plant grows within `room` metres of a place.
 * @param {Partial<typeof SHOT_SIGHT_BOUNDS>} [bounds]
 * @returns {Generator<void, { status: 'clear' | 'cleared' | 'left', dYaw: number, dY: number, distScale: number,
 *   pivot: number[] | null, blocker: string, reason: string }>}
 */
export function* solveShot(shot, bounds) {
  const at = { ...SHOT_SIGHT_BOUNDS, ...bounds };
  const {
    moments,
    step,
    momentAt = null,
    seed = 1,
    groundAt = null,
    roofAt = null,
    lensFloor = NaN,
    eyeBlocked = null,
    plantsNear = null,
  } = shot;
  const count = moments.length;
  const clear = { status: 'clear', ...NO_MOVE, blocker: '', reason: '' };
  if (!count) return clear;

  // The shot as it is written.
  const lasting = ({ obstacle, seconds }) => obstacle !== EDGE || seconds >= at.cutFor; // who walks out of the picture for a moment is not cut off by it
  const written = createTally(count, step),
    grazed = createTally(count, step),
    looks = [],
    abouts = [];
  for (let k = 0; k < count; k++) {
    const { eye: stood, aim: looked, fov, aspect } = moments[k],
      look = (looks[k] = lookFrom(stood, looked, fov, aspect)),
      near = target => nearLine(moments[k], target, { out: 0, beside: 0 });
    abouts[k] = targetsOf(moments[k], stood, look);
    blockersOf({ targets: abouts[k], obstaclesOf: near }, stood, look, SIGHT_LIMITS.faceRadius, (target, o, thin) =>
      written.add(k, target, o, thin),
    );
    for (const head of moments[k].heads) if (isCut(head, stood, look, looked)) written.add(k, head, EDGE, false);
    yield;
    blockersOf(
      { targets: abouts[k].filter(target => target.kind === 'head'), obstaclesOf: target => near(target).filter(o => o.kind !== 'ground') },
      stood,
      look,
      SIGHT_LIMITS.faceRadius + at.grazes,
      (target, o, thin) => grazed.add(k, target, o, thin),
    );
  }
  const all = [];
  for (const fault of written.faults()) {
    if (fault.obstacle === EDGE) {
      if (lasting(fault)) all.push(fault);
      continue;
    }
    // seen at one moment only: it counts if it is still there a tenth of a second before or after
    if (fault.alone && fault.target.kind === 'head' && momentAt) {
      let stays = false;
      for (const off of [0.1, -0.1]) {
        const m = stays ? null : momentAt(moments[fault.first].t + off);
        if (!m) continue;
        const look = lookFrom(m.eye, m.aim, m.fov, m.aspect);
        blockersOf(
          { targets: targetsOf(m, m.eye, look), obstaclesOf: () => m.obstacles },
          m.eye,
          look,
          SIGHT_LIMITS.faceRadius,
          (target, o) => {
            if (`${target.id}|${o.id}` === fault.key) stays = true;
          },
        );
        yield;
      }
      if (!stays) continue;
    }
    all.push(fault);
  }
  for (const graze of grazed.faults())
    if (graze.seconds >= at.grazesFor && !all.some(f => f.key === graze.key)) all.push({ ...graze, grazes: true });
  if (!all.length) return clear;
  const faults = all.filter(f => !f.obstacle.moves); // where a thing that moves by itself will be is not known: it alone moves no camera
  if (!faults.length) return { status: 'left', ...NO_MOVE, blocker: all[0].obstacle.name, reason: WHY.moves };

  const worst = faults.reduce((a, b) => (scoreOf([b]) > scoreOf([a]) ? b : a)),
    blocker = worst.obstacle.name || worst.obstacle.kind,
    known = new Set(all.filter(f => !f.grazes).map(f => f.key)), // what may stay in the way if it must; a graze may not become more
    hides = faults.some(f => !f.grazes),
    inTheWay = new Set(faults.map(f => f.obstacle.actorId).filter(Boolean)),
    hidden = new Set(faults.map(f => f.target.id));

  // Who must stay in the picture, and as large: those who speak or are followed, else the hidden one nearest what it looks at.
  const musts = abouts.map((targets, k) => {
    const heads = targets.filter(t => t.kind === 'head' && !inTheWay.has(t.actorId)),
      first = heads.filter(t => t.primary);
    if (first.length) return first;
    const { aim } = moments[k],
      off = t => Math.hypot(t.point[0] - aim[0], t.point[1] - aim[1], t.point[2] - aim[2]) - (hidden.has(t.id) ? 100 : 0);
    return heads.length ? [heads.reduce((a, b) => (off(b) < off(a) ? b : a))] : [];
  });

  // Everybody the picture shows as it is written, but for those in the way: a move that leaves them out or turns them from it clears nothing.
  const company = moments.map((m, k) =>
      companyOf(m, m.eye, looks[k], { edge: at.edge, about: abouts[k], others: at.others, leftOut: inTheWay }),
    ),
    loss = { sum: 0, most: 0, gone: [] };

  const pivots = pivotsOf(moments, looks, { musts, abouts }, at.pivot);
  let pivot = pivots[0];

  // the moments at which something is in the way are asked first
  const asked = new Set(faults.map(f => f.first)),
    apart = Math.max(1, Math.floor(count / COARSE)); // moments between two that are enough for a first look
  let firstLook = 0;
  for (const stride of [apart, 3, 1]) {
    for (let k = 0; k < count; k += stride) asked.add(k);
    firstLook ||= asked.size;
  }
  const order = [...asked];
  // a glance at a move: so many moments apart, and in the middle of each thing in the way, however short it is there
  const glances = [...moments.keys()].filter(k => k % apart === 0 || faults.some(f => f.middle === k)),
    peeks = glances.length > 2 * PEEK ? glances.filter((_, i) => i % PEEK === 0) : null; // and before that, to have the likely ones looked at first

  const eye = { x: 0, y: 0, z: 0 },
    aim = { x: 0, y: 0, z: 0 },
    from = [0, 0, 0],
    towards = [0, 0, 0],
    look = lookFrom(moments[0].eye, moments[0].aim, 50, 1);
  const moveTo = (k, move, raised = true) => {
    const m = moments[k];
    [eye.x, eye.y, eye.z] = m.eye;
    [aim.x, aim.y, aim.z] = m.aim;
    applyShotAdjustment(eye, aim, move);
    if (raised && groundAt && Number.isFinite(lensFloor)) eye.y = Math.max(eye.y, groundAt(eye.x, eye.z) + lensFloor);
    from[0] = eye.x;
    from[1] = eye.y;
    from[2] = eye.z;
    towards[0] = aim.x;
    towards[1] = aim.y;
    towards[2] = aim.z;
  };
  const grows = (k, tos) => {
    let sum = 0;
    for (const { point: p } of tos) {
      const [ex, ey, ez] = moments[k].eye;
      sum +=
        Math.hypot(p[0] - from[0], p[1] - from[1], p[2] - from[2]) /
        Math.max(0.4, Math.hypot(p[0] - ex, p[1] - ey, p[2] - ez)) /
        tos.length;
    }
    return sum;
  };

  // How far a move may take the camera at each moment, what then stands near its lines of sight, and what near the camera itself.
  const moves = movesOf(at, hashNumber(seed) < 0.5 ? 1 : -1),
    outermost = [-at.turn, 0, at.turn].flatMap(dYaw =>
      [-at.lift, 0, at.lift].flatMap(dY => [at.nearest, 1].map(distScale => ({ dYaw, dY, distScale }))),
    ),
    farthest = [],
    byLine = moments.map(() => new Map()),
    planted = [],
    byEye = [];
  function goesTo(k) {
    if (farthest[k] !== undefined) return farthest[k];
    const { eye: stood, aim: looked } = moments[k];
    let most = 0;
    for (const about of pivots) {
      for (const move of outermost) {
        moveTo(k, { ...move, pivot: about }, false);
        most = Math.max(
          most,
          Math.hypot(from[0] - stood[0], from[1] - stood[1], from[2] - stood[2]),
          Math.hypot(towards[0] - looked[0], towards[1] - looked[1], towards[2] - looked[2]),
        );
      }
    }
    return (farthest[k] = most * 1.05 + LIFTED);
  }
  function about(k, target) {
    let near = byLine[k].get(target.id);
    if (!near) byLine[k].set(target.id, (near = nearLine(moments[k], target, { out: farthest[k], beside: at.movesRoom })));
    return near;
  }
  function besideEye(k) {
    if (byEye[k]) return byEye[k];
    const { eye: place, obstacles } = moments[k],
      room = farthest[k] + at.mountRoom;
    return (byEye[k] = obstacles.filter(
      ({ kind, wall, box }) =>
        (kind !== 'mesh' || wall) &&
        (!box || [0, 1, 2].every(axis => place[axis] > box[axis] - room && place[axis] < box[axis + 3] + room)),
    ));
  }

  // Why the camera cannot stand where a move puts it at a moment, or ''.
  function refused(k) {
    const moment = moments[k],
      [x0, y0, z0] = moment.eye,
      dy = from[1] - y0;
    const ground = groundAt ? groundAt(from[0], from[2]) : -Infinity;
    if (from[1] < ground + at.groundRoom && from[1] - ground < y0 - groundAt(x0, z0)) return 'ground';
    if (Math.abs(dy) > at.lift + LIFTED) return 'ground';
    const roof = roofAt ? roofAt(from[0], from[2]) : Infinity;
    if (Number.isFinite(roof) && from[1] > ground + roof - at.roofRoom) return 'roof';
    for (const [ax, az, bx, bz] of moment.lines) {
      const side0 = (bx - ax) * (z0 - az) - (bz - az) * (x0 - ax),
        side = (bx - ax) * (from[2] - az) - (bz - az) * (from[0] - ax),
        apart = (bx - ax) * (bx - ax) + (bz - az) * (bz - az);
      if (Math.abs(side0) > 0.3 * Math.sqrt(apart) && side0 * side <= 0) return 'line';
    }
    for (const must of musts[k]) {
      const [x, y, ahead] = inPicture(from, look, must.point, _place),
        [wasX, wasY] = inPicture(moment.eye, looks[k], must.point, [0, 0, 0]);
      if (ahead < 0.5 || Math.abs(x) > Math.max(at.edge, Math.abs(wasX) + 0.05) || Math.abs(y) > Math.max(at.edge, Math.abs(wasY) + 0.05))
        return 'frame';
    }
    if (musts[k].length && grows(k, musts[k]) > at.shrink) return 'size';
    for (const o of besideEye(k)) {
      if (o.kind === 'body') {
        if (tooClose(o, moment.eye, from, at)) return 'body';
      } else if (stopsCamera(o, moment.eye, from, o.wall ? at.wallRoom : 0)) return 'wall';
    }
    return '';
  }
  // Whether something the set does not hold (a tree of a wood) stands where a move puts the camera: long to tell, so it is asked last,
  // and of plants only where any grows as near as a move can take it.
  function stands(k) {
    if (!eyeBlocked) return false;
    const { eye: stood } = moments[k];
    planted[k] ??= plantsNear ? plantsNear(...stood, farthest[k]) : true;
    return eyeBlocked(...from, planted[k]) && !eyeBlocked(...stood, planted[k]);
  }
  // Whether a moved camera looks past a thing that moves by itself nearer than the shot does as it is written.
  const meets = (o, eyeAt, target) => rayAabb(lineTo(eyeAt, target.point), o.box, 0, at.movesRoom) >= 0;
  const nearsMover = (k, targets) =>
    targets.some(target => about(k, target).some(o => o.moves && o.box && meets(o, from, target) && !meets(o, moments[k].eye, target)));

  // A move about the present pivot as it is made, and the moments at which the camera was found to have room there.
  function placed(tried) {
    const known = tried.placed?.get(pivot);
    if (known) return known;
    const move = { dYaw: tried.dYaw, dY: tried.dY, distScale: tried.distScale, pivot };
    // a step to the side can take the camera further from the one it is about than from what it looks at: it comes nearer by as much
    let grown = 1;
    for (let k = 0; k < count; k += apart) {
      if (!musts[k].length) continue;
      moveTo(k, move);
      grown = Math.max(grown, grows(k, musts[k]));
    }
    if (grown > 1.02) move.distScale = Math.max(at.nearest, (move.distScale / grown) * 1.01);
    const made = { move, stood: new Uint8Array(count) };
    (tried.placed ??= new Map()).set(pivot, made);
    return made;
  }

  // Tries a move: `{ why }` it is not to be made, or what it would leave in the way. With `whole` only one that clears all of it will
  // do, and with `keeps` only one that leaves the others in the picture ('company' if not); with `glance` it is looked at only
  // here and there, enough to tell which are worth more. `spares` are the rooms about a face it may leave, the widest first: it is
  // answered with the first of them that it can.
  function* tryMove(tried, { spares, limitOf, whole = false, keeps = false, glance = false }) {
    const { move, stood } = placed(tried),
      lesser = spares.slice(1);
    let [spare] = spares,
      thins = false; // whether anything thin before a face was marked, for the room asked now
    const tally = createTally(count, step, UNSURE),
      asks = glance === true ? glances : glance || order,
      early = whole && apart > 1 ? createTally(Math.ceil(count / apart), step * apart, -UNSURE) : null,
      gone = new Set();
    let why = '',
      emptied = 0,
      most = 0,
      least = tried.cost * 0.1;
    for (let n = 0; n < asks.length && !why; n++) {
      const k = asks[n],
        moment = moments[k],
        until = glance ? (asks[n + 1] ?? count) : k + 1, // what is seen now is taken to last until the next look
        lasts = (until - k) * step;
      goesTo(k);
      moveTo(k, move);
      lookFrom(from, towards, moment.fov, moment.aspect, look);
      if (!stood[k]) why = refused(k);
      lossOf(company[k], from, look, at.edge, loss);
      if (keeps && loss.most > at.turnsFrom) why ||= 'company';
      emptied += Math.max(0, loss.sum - most) + (loss.sum * lasts) / 4; // as `scoreOf` counts a hidden one
      most = Math.max(most, loss.sum);
      if (!why) {
        const targets = targetsOf(moment, from, look, towards);
        if (nearsMover(k, targets)) why = 'moves';
        for (const was of abouts[k]) {
          if (was.kind !== 'head' || inTheWay.has(was.actorId) || targets.includes(was)) continue;
          if (hidden.has(was.id) && isShown(was, from, look)) {
            targets.push(was); // whom the picture shows and no longer counts it has not freed by that
            continue;
          }
          if (gone.has(was.id)) continue;
          gone.add(was.id);
          least += 0.5;
        }
        for (const head of moment.heads) {
          if (!loss.gone.includes(head) && !isCut(head, from, look, towards)) continue;
          tally.add(k, head, EDGE, false, until);
          least += (weightOf(head) * lasts) / 4;
        }
        const picture = { targets, obstaclesOf: target => about(k, target) };
        const mark = (target, o, thin) => {
          const face = target.kind === 'head';
          if (!thin && face && (whole || !known.has(`${target.id}|${o.id}`))) why = 'blocked';
          if (whole && why) return;
          thins ||= thin && face;
          tally.add(k, target, o, thin, until);
          if (k % apart === 0) early?.add(k / apart, target, o, thin);
          if (!thin) least += (weightOf(target) * lasts) / 4;
        };
        for (;;) {
          for (let only = 0; only < targets.length && !(whole && why && !lesser.length); only++) {
            if (only) yield; // one of a crowd behind a finely built tree is work enough for one go
            blockersOf({ ...picture, only }, from, look, SIGHT_LIMITS.faceRadius + spare, mark);
          }
          if (!why || !whole || !lesser.length) break;
          if (thins) return yield* tryMove(tried, { spares: lesser, limitOf, whole, keeps }); // what was marked was so for a wider room
          why = '';
          spare = lesser.shift();
        }
        if (whole && why && n > 0 && n < firstLook) order.unshift(...order.splice(n, 1)); // what stopped one move stops most: it is asked first of the next
        if (least + emptied >= limitOf(spare) || (whole && gone.size)) why = 'blocked';
        else if (n === firstLook - 1 && early?.faults().length) {
          if (thins && lesser.length) return yield* tryMove(tried, { spares: lesser, limitOf, whole, keeps });
          why = 'blocked';
        }
        if (!why && !stood[k]) {
          if (stands(k)) why = 'wall';
          else stood[k] = 1;
        }
      }
      if (why in WHY && why !== 'blocked' && why !== 'moves') (tried.refused ??= [])[pivots.indexOf(pivot)] = why;
      yield;
    }
    if (why) return { why };
    const left = tally.faults().filter(lasting),
      score = scoreOf(left) + emptied + gone.size * 0.5 + tried.cost * 0.1;
    if (whole && left.length && thins && lesser.length) return yield* tryMove(tried, { spares: lesser, limitOf, whole, keeps });
    if (score >= limitOf(spare) || (whole && left.length) || left.some(f => !known.has(f.key))) return { why: 'blocked' };
    return { why: '', move, left: left.length, score, spare };
  }

  const refusals = {},
    enough = scoreOf(faults) * at.worth;
  let best = null;
  // first a move that leaves everybody in the picture, then one of those that were not made for that alone
  for (const keeps of [true, false]) {
    if (best) break;
    let spares = at.roomyFaces; // of those with the most room the smallest; of those that take from the picture the one that takes least
    const limitOf = spare => (best?.spare === spare ? best.score : enough);
    for (let about = 0; about < pivots.length && spares.length; about++) {
      pivot = pivots[about];
      for (const tried of moves) {
        if (tried.refused?.[about] || (!keeps && !tried.empties?.[about]) || (!hides && tried.cost > at.grazeWorth)) continue;
        const made = yield* tryMove(tried, { spares, limitOf, whole: true, keeps });
        if (made.why === 'company') (tried.empties ??= [])[about] = true;
        if (made.why) continue;
        best = made;
        spares = spares.slice(0, spares.indexOf(made.spare) + (keeps ? 0 : 1));
        if (!spares.length) break;
      }
    }
  }
  // none clears all of it: each is looked at here and there, and the most promising as closely as the first were
  const cleared = best !== null,
    starts = []; // of all, those that promise most
  // Of `list` the `most` moves that look best at the moments of `glance`, the best first.
  function* bestOf(list, most, { glance, worst }) {
    const kept = [];
    for (const { tried, about } of list) {
      pivot = pivots[about];
      const { why, score } = tried.refused?.[about]
        ? { why: tried.refused[about] }
        : yield* tryMove(tried, { spares: [at.spareFace], limitOf: () => kept[most - 1]?.score ?? worst, glance });
      if (why) {
        refusals[why] = (refusals[why] || 0) + 1;
        continue;
      }
      kept.push({ tried, about, score });
      kept.sort((a, b) => a.score - b.score);
      kept.length = Math.min(kept.length, most);
    }
    return kept;
  }
  if (!cleared && hides) {
    let likely = pivots.flatMap((_, about) => moves.map(tried => ({ tried, about })));
    if (peeks) likely = yield* bestOf(likely, MOST_LIKELY, { glance: peeks, worst: Infinity });
    const hopes = yield* bestOf(likely, MOST_HOPES, { glance: true, worst: enough });
    for (const { tried, about } of hopes) {
      pivot = pivots[about];
      const made = yield* tryMove(tried, { spares: [at.spareFace], limitOf: () => best?.score ?? enough });
      if (!made.why) best = made;
    }
    starts.push(...hopes.slice(0, MOST_STARTS));
  }
  // what the best of them leaves in the way may be passed between two of them
  for (const start of starts) {
    if (!best?.left) break;
    pivot = pivots[start.about];
    for (const tried of movesBeside(start.tried, at)) {
      const asked = { spares: at.roomyFaces.slice(-1), limitOf: () => best.score },
        rough = yield* tryMove(tried, { ...asked, glance: true }),
        made = rough.why ? rough : yield* tryMove(tried, asked);
      if (!made.why) best = made;
      if (!best.left) break;
    }
  }
  if (best) {
    const { left, move } = best;
    return { status: 'cleared', ...move, blocker, reason: left ? 'not all of it could be cleared' : '' };
  }
  if (!hides) return clear;
  const most = Object.keys(refusals).reduce((a, b) => (refusals[b] > (refusals[a] ?? 0) ? b : a), 'blocked');
  return { status: 'left', ...NO_MOVE, blocker, reason: WHY[most] };
}

/**
 * Solves one shot at once: `solveShot` without its rests.
 * @param {object} shot - As `solveShot` takes it.
 * @param {Partial<typeof SHOT_SIGHT_BOUNDS>} [bounds] - What to change of how far a shot may be moved.
 * @returns {{ status: 'clear' | 'cleared' | 'left', dYaw: number, dY: number, distScale: number, pivot: number[] | null,
 *   blocker: string, reason: string }} The move, and what was in the way.
 */
export function solveShotSight(shot, bounds) {
  const solving = solveShot(shot, bounds);
  for (;;) {
    const { done, value } = solving.next();
    if (done) return value;
  }
}
