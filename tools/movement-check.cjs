// Tells by numbers whether bodies move as bodies do: what a still cannot show and an eye passes over. A judge is given one
// frame after another of what the bodies in view do and names each fault by its body, its second and its measure:
//   SLIDE    a foot that stands moves over the ground
//   JUMP     a limb or a whole body is somewhere else from one frame to the next
//   STIFF    a walker's knees do not bend, or a living body does not move at all
//   FLOAT    both feet stand over the ground
//   SUNK     a foot stands under the ground
//   THROUGH  two trunks stand in one another
//   GAIT     a walker's thighs or knees go less far, or further, than people's were measured to
//   INSTEP   two walkers' feet fall together, stride after stride
//   MIRROR   somebody stands with the left side the mirror image of the right
//   HEAD     a living head does not turn or tilt at all
//   EMPTY    nobody is in the frame
//   CAPTION  a face turned to the camera is behind the caption
// and with them what movement-stand.cjs finds in those who stand and talk: SQUARE, UNISON, PENDULUM and ABRUPT; and what beast-check.cjs finds in
// animals on four legs.
// Pure, with nothing of a page: movement-sample.cjs reads the frames from a running page, where both files run.
'use strict';

/** The bounds of natural motion: metres, seconds, radians, and pixels for what is too small on the screen to judge. */
const MOVEMENT_LIMITS = Object.freeze({
  jointsFrom: 40, // a body shorter than this on the screen shows no foot or joint
  low: 0.06, // a toe this near the ground bears weight
  heelLow: 0.13, // and an ankle this near it: the joint stands about 0.08 m over the sole
  creep: 0.12, // metres a second a standing foot may drift: a foot rolls, and a pose settles
  pivot: 1.5, // metres a second a standing foot may go though its body goes slower, dragged round by one that turns
  slide: 0.4, // metres it may go in one stand before it is seen: a stride a fifth too long for its pace slips 0.2
  snap: 1.2, // radians a limb turns in one frame at the least for a jump: 36 a second, past any blow
  snapAlone: 0.4, // and its frames before and after turn less than this share of it: a blow gathers speed, a jump has none
  leap: 0.35, // metres a body goes in one frame beyond what it was doing: over 10 m/s of sudden speed
  strideFrom: 2.5, // metres walked before the knees are judged
  knee: 0.2, // radians a walker's knee bends at the least: a natural stride bends it about 1
  frozenFor: 4, // seconds a living body may hold every joint
  frozenFrom: 90, // pixels tall from which a held breath is seen
  frozen: 0.005, // metres its liveliest joint moves in that time: a breath alone moves the hands by more than a centimetre
  gaitFrom: 1, // metres a second between which a walk is held to the measured one (Moissenet and others 2019: at an easy pace the
  gaitTo: 1.9, // thigh swings through some 40 degrees and the knee folds to 57, each give or take six)
  gaitFar: 4, // metres walked before it is
  thighSwings: 0.44, // radians, the least a thigh swings through
  kneeFolds: [0.65, 1.5], // and between which the swinging knee is bent at its most
  inStep: 6, // strides two walkers' feet fall together before it is told,
  together: 0.035, // seconds apart at the most,
  near: 8, // and metres between them
  mirrored: 0.025, // metres every limb is from the other side's mirror image at the most, in a mirrored stand
  mirroredFor: 4,
  headStill: 0.009, // radians a living head turns or tilts at the least,
  headFor: 6, // in so many seconds: people's heads sway half a degree with the breath alone
  over: 0.2, // metres both feet stand over the ground: a deck's planks and a step lie so far over what the ground tells
  under: 0.2,
  offFor: 0.6, // seconds before either is told: a runner's flight and a hop are shorter
  trunks: 0.16, // metres between two trunks' axes: half a chest's depth each and less
  throughFor: 0.3,
  emptyFor: 1.5,
  face: 28, // pixels tall from which a face is what the picture shows
  hiddenFor: 1.5, // seconds: one who walks past behind the words is seen again
  atCut: 0.12, // seconds round a cut in which bodies are set down where they next stand
});

const LIMBS = [
  ['left arm', 'armL', 'foreL'],
  ['left forearm', 'foreL', 'handL'],
  ['right arm', 'armR', 'foreR'],
  ['right forearm', 'foreR', 'handR'],
  ['left thigh', 'legL', 'shinL'],
  ['left shin', 'shinL', 'footL'],
  ['right thigh', 'legR', 'shinR'],
  ['right shin', 'shinR', 'footR'],
  ['back', 'pelvis', 'chest'],
  ['neck', 'chest', 'head'],
];
const PAIRS = ['fore', 'hand', 'shin', 'foot'];
const FEET = [
  ['left', 'toesL', 'footL'],
  ['right', 'toesR', 'footR'],
];

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const size = a => Math.hypot(a[0], a[1], a[2]);
const level = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const between = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (size(a) * size(b) || 1))));
const clamp01 = v => Math.max(0, Math.min(1, v));

/** The least distance between the segments `p`–`q` and `r`–`s`. */
function segmentsApart(p, q, r, s) {
  const d1 = sub(q, p),
    d2 = sub(s, r),
    o = sub(p, r),
    a = dot(d1, d1),
    e = dot(d2, d2),
    f = dot(d2, o),
    c = dot(d1, o),
    b = dot(d1, d2),
    det = a * e - b * b;
  let u = det > 1e-9 ? clamp01((b * f - c * e) / det) : 0;
  const w = clamp01((b * u + f) / (e || 1));
  u = clamp01((b * w - c) / (a || 1));
  return size([o[0] + d1[0] * u - d2[0] * w, o[1] + d1[1] * u - d2[1] * w, o[2] + d1[2] * u - d2[2] * w]);
}

/**
 * Judges bodies from frame to frame.
 *
 * A frame is `{ t, dt, cut, people, caption, bodies }`: its second and how long it lasts, whether the camera cut to it, how
 * many bodies are in the picture, the caption's `[left, top, right, bottom]` in pixels or null, and the bodies near enough to
 * judge. A body is `{ id, tall, joints, ground, face?, faceTall?, loose, upright, living, with? }`: its height on the screen
 * in pixels, its joints' places in the world by name (at least `root`), the ground's height under each toe and ankle by the
 * joint's name, its face's place on the screen and height there, whether it stands on its own feet on the ground (nothing
 * carries, holds or seats it), whether it is on its feet and alive, and the ids of those it is held to.
 *
 * @param {Partial<typeof MOVEMENT_LIMITS>} [limits]
 * @param {Array<{ frame: (frame: object) => void, faults: () => object[] }>} [others] Judges that see the same frames, whose faults
 *   are told with these.
 * @returns {{ frame: (frame: object) => void, faults: () => Array<{ kind: string, body: string, t: number, measure: string }>,
 *   seen: () => { bodies: string[], frames: number } }} `faults` tells each kind once for a body, at its worst.
 */
function createMovementJudge(limits, others = []) {
  const at = { ...MOVEMENT_LIMITS, ...limits },
    worst = new Map(),
    seen = new Set(),
    pairs = new Map();
  let tracks = new Map(),
    frames = 0,
    emptySince = null,
    lastCut = -Infinity;

  function fault(kind, body, t, value, measure) {
    const key = `${kind} ${body}`;
    if (!(value <= worst.get(key)?.value)) worst.set(key, { kind, body, t: +t.toFixed(1), value, measure });
  }

  // How far each foot has gone since it was set down or last stood still, and how high the lower one is. A foot goes by the
  // lesser of what its toe and its ankle do, since one that rolls keeps one of the two still. One that lifts, or that goes
  // much faster than the other or than its own body, is being swung, however low, and begins anew: a runner's feet are both in
  // the air at once, and a foot that slides goes with its body or slower.
  function feet(track, body, t, dt) {
    const now = body.joints,
      went = [];
    let gap = Infinity;
    for (const [side, toe, heel] of FEET) {
      if (!now[toe] || !now[heel]) return null;
      const over = now[toe][1] - body.ground[toe];
      gap = Math.min(gap, over);
      const bears = over <= at.low || now[heel][1] - body.ground[heel] <= at.heelLow,
        far = track.joints?.[toe] ? Math.min(level(now[toe], track.joints[toe]), level(now[heel], track.joints[heel])) : 0;
      went.push({ foot: (track.feet[side] ??= { far: 0, from: t }), far, bears });
    }
    const still = Math.min(...went.map(one => one.far)),
      creep = at.creep * dt,
      swung = track.joints ? Math.max(1.1 * level(now.root, track.joints.root), at.pivot * dt) : Infinity;
    let slip = null;
    for (const { foot, far, bears } of went) {
      if (!bears || far <= creep || far >= at.leap || far > 2 * still + creep || far > swung) foot.far = 0;
      else {
        if (!foot.far) foot.from = t;
        foot.far += far;
        if (!(slip?.far >= foot.far)) slip = foot;
      }
    }
    return { slip, gap };
  }

  function judgeFeet(track, body, t, dt) {
    const stand = body.loose && body.upright ? feet(track, body, t, dt) : null;
    if (!stand) {
      track.feet = {};
      track.off = 0;
      return;
    }
    const { slip } = stand;
    if (slip?.far > at.slide) fault('SLIDE', body.id, slip.from, slip.far, `a standing foot goes ${slip.far.toFixed(2)} m`);
    const side = stand.gap > at.over ? 'FLOAT' : stand.gap < -at.under ? 'SUNK' : '';
    if (side && side === track.side) {
      track.off += dt;
      if (track.off > at.offFor)
        fault(
          side,
          body.id,
          t - track.off,
          Math.abs(stand.gap),
          `${Math.abs(stand.gap).toFixed(2)} m ${stand.gap > 0 ? 'over' : 'under'} the ground`,
        );
    } else track.off = 0;
    track.side = side;
  }

  function judgeJumps(track, body, t, dt) {
    const now = body.joints,
      quiet = t - lastCut < at.atCut;
    if (track.joints && !quiet) {
      // the hips are what is seen: the root is a point that is somewhere else in one who lies (a body without hips has only that)
      const middle = now.pelvis && track.joints.pelvis ? 'pelvis' : 'root',
        went = size(sub(now[middle], track.joints[middle])),
        sudden = went - (track.went ?? went);
      if (sudden > at.leap) fault('JUMP', body.id, t, sudden, `the body is ${went.toFixed(2)} m away in one frame`);
      track.went = went;
    }
    for (const [name, from, to] of LIMBS) {
      if (!now[from] || !now[to]) continue;
      const limb = (track.limbs[name] ??= { turns: [] });
      const way = sub(now[to], now[from]);
      if (limb.way) {
        limb.turns.push(quiet ? 0 : between(way, limb.way));
        if (limb.turns.length > 3) limb.turns.shift();
        const [before, turn, after] = limb.turns;
        if (limb.turns.length === 3 && turn > at.snap && Math.max(before, after) < turn * at.snapAlone)
          fault('JUMP', body.id, t - dt, turn, `the ${name} turns ${((turn * 180) / Math.PI).toFixed(0)} degrees in one frame`);
      }
      limb.way = way;
    }
  }

  function judgeStiff(track, body, t, dt) {
    const now = body.joints;
    if (body.living && body.upright && body.loose && track.joints && now.legL && now.shinL && now.footL && now.legR) {
      const step = level(now.root, track.joints.root);
      const bends = ['L', 'R'].map(side =>
        between(sub(now['shin' + side], now['leg' + side]), sub(now['foot' + side], now['shin' + side])),
      );
      if (step / dt > 0.5 && step < at.leap) {
        const walk = (track.walk ??= { from: t, far: 0, low: [9, 9], high: [-9, -9] });
        walk.far += step;
        bends.forEach((bend, i) => {
          walk.low[i] = Math.min(walk.low[i], bend);
          walk.high[i] = Math.max(walk.high[i], bend);
        });
        // one with a stiff leg has the other to bend
        const least = Math[body.lame ? 'max' : 'min'](walk.high[0] - walk.low[0], walk.high[1] - walk.low[1]);
        if (walk.far > at.strideFrom && least < at.knee)
          fault(
            'STIFF',
            body.id,
            walk.from,
            1 - least,
            `a knee bends ${((least * 180) / Math.PI).toFixed(0)} degrees over ${walk.far.toFixed(1)} m walked`,
          );
      } else track.walk = null;
    } else track.walk = null;
    // every joint from the root it moves with: a body carried along keeps still in it
    if (!body.living || body.still || body.tall < at.frozenFrom || !now.head) {
      track.held = null;
      return;
    }
    const held = track.held;
    const moved = held ? Object.keys(now).reduce((far, name) => Math.max(far, held.joints[name] ? size(sub(sub(now[name], now.root), sub(held.joints[name], held.joints.root))) : 0), 0) : Infinity; // prettier-ignore
    if (moved > at.frozen) track.held = { t, joints: now };
    else if (t - held.t > at.frozenFor) fault('STIFF', body.id, held.t, t - held.t, `no joint moves for ${(t - held.t).toFixed(1)} s`);
  }

  // A walk against the measured one, and its strides against its neighbours'.
  function judgeGait(track, body, t, dt, others) {
    const now = body.joints,
      last = track.joints,
      step = last ? level(now.root, last.root) : 0,
      pace = step / dt;
    if (
      !body.living ||
      !body.upright ||
      !body.loose ||
      !now.legL ||
      !now.shinL ||
      !now.footL ||
      !now.legR ||
      pace < 0.5 ||
      step > at.leap
    ) {
      track.gait = null;
      return;
    }
    const gait = (track.gait ??= { from: t, far: 0, low: [9, 9], high: [-9, -9], knee: 0, falls: [], lead: 0, y: now.root[1] }),
      way = [(now.root[0] - last.root[0]) / step, 0, (now.root[2] - last.root[2]) / step],
      lead = dot(sub(now.footL, now.footR), way) > 0 ? 1 : -1;
    gait.at = now.root;
    if (lead > gait.lead && gait.lead) {
      gait.falls.push(t);
      if (gait.falls.length > at.inStep) gait.falls.shift();
      for (const [id, { gait: other }] of others)
        if (id !== body.id && gait.falls.length === at.inStep && other?.falls.length === at.inStep && level(other.at, now.root) < at.near) {
          const apart = Math.max(...gait.falls.map(fall => Math.min(...other.falls.map(one => Math.abs(one - fall)))));
          if (apart <= at.together) fault('INSTEP', [id, body.id].sort().join(' and '), gait.falls[0], 1 - apart, `their feet fall together for ${at.inStep} strides`); // prettier-ignore
        }
    }
    gait.lead = lead;
    if (body.lame || pace < at.gaitFrom || pace > at.gaitTo || Math.abs(now.root[1] - gait.y) > 0.1) {
      Object.assign(gait, { from: t, far: 0, low: [9, 9], high: [-9, -9], knee: 0, y: now.root[1] });
      return;
    }
    gait.far += step;
    ['L', 'R'].forEach((side, i) => {
      const thigh = sub(now['shin' + side], now['leg' + side]),
        swing = Math.atan2(dot(thigh, way), -thigh[1]);
      gait.low[i] = Math.min(gait.low[i], swing);
      gait.high[i] = Math.max(gait.high[i], swing);
      gait.knee = Math.max(gait.knee, between(thigh, sub(now['foot' + side], now['shin' + side])));
    });
    if (gait.far < at.gaitFar || gait.knee < at.knee) return; // knees that do not bend at all are STIFF
    const swings = Math.min(gait.high[0] - gait.low[0], gait.high[1] - gait.low[1]),
      deg = v => ((v * 180) / Math.PI).toFixed(0);
    if (swings < at.thighSwings)
      fault('GAIT', body.id, gait.from, 1 - swings, `a thigh swings through ${deg(swings)} degrees at ${pace.toFixed(1)} m/s`);
    else if (gait.knee < at.kneeFolds[0] || gait.knee > at.kneeFolds[1])
      fault('GAIT', body.id, gait.from, Math.abs(gait.knee - 1), `a knee folds ${deg(gait.knee)} degrees at ${pace.toFixed(1)} m/s`);
  }

  // A stand that is the same on both sides, and a head that never moves.
  function judgeLife(track, body, t, dt) {
    const now = body.joints;
    if (!body.living || body.still || !body.upright || body.tall < at.frozenFrom) {
      track.gaze = null;
      track.same = 0;
      return;
    }
    const stands = body.loose && track.joints && level(now.root, track.joints.root) / dt < 0.2;
    track.same = stands && now.armL && now.armR && mirrored(now) < at.mirrored ? track.same + dt : 0;
    if (track.same > at.mirroredFor)
      fault('MIRROR', body.id, t - track.same, track.same, `the left side is the right one's mirror image for ${track.same.toFixed(1)} s`);
    if (!now.gaze || !now.head) return;
    const way = sub(now.gaze, now.head);
    if (!track.gaze || between(way, track.gaze.way) > at.headStill) track.gaze = { t, way };
    else if (t - track.gaze.t > at.headFor) fault('HEAD', body.id, track.gaze.t, t - track.gaze.t, `the head keeps still for ${(t - track.gaze.t).toFixed(1)} s`); // prettier-ignore
  }

  function judgeThrough(bodies, t, dt) {
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        if (a.with?.includes(b.id) || b.with?.includes(a.id) || !a.upright || !b.upright) continue;
        if (level(a.joints.root, b.joints.root) > 1.5 || Math.abs(a.joints.root[1] - b.joints.root[1]) > 1.5) continue;
        const [p, q] = trunk(a),
          [r, s] = trunk(b),
          far = segmentsApart(p, q, r, s),
          key = `${a.id} and ${b.id}`;
        if (far >= at.trunks) {
          pairs.delete(key);
          continue;
        }
        const time = (pairs.get(key) ?? 0) + dt;
        pairs.set(key, time);
        if (time > at.throughFor) fault('THROUGH', key, t - time, 1 - far, `their trunks are ${far.toFixed(2)} m apart`);
      }
    }
  }

  function judgePicture({ t, dt, people, caption, bodies }) {
    if (people > 0) emptySince = null;
    else {
      emptySince ??= t;
      if (t - emptySince > at.emptyFor)
        fault('EMPTY', 'the frame', emptySince, t - emptySince, `nobody is in it for ${(t - emptySince).toFixed(1)} s`);
    }
    for (const body of bodies) {
      const track = tracks.get(body.id);
      const hidden =
        caption && body.face && body.faceTall >= at.face && body.face[0] > caption[0] && body.face[0] < caption[2] && body.face[1] > caption[1] && body.face[1] < caption[3]; // prettier-ignore
      track.hidden = hidden ? track.hidden + dt : 0;
      if (track.hidden > at.hiddenFor)
        fault('CAPTION', body.id, t - track.hidden, track.hidden, `the face is behind the caption for ${track.hidden.toFixed(1)} s`);
    }
  }

  function frame(now) {
    const { t, dt, cut, bodies } = now;
    frames++;
    if (cut) {
      lastCut = t;
      tracks = new Map();
      pairs.clear();
      emptySince = null;
    }
    const next = new Map();
    for (const body of bodies) {
      seen.add(body.id);
      const track = tracks.get(body.id) ?? { limbs: {}, feet: {}, off: 0, side: '', hidden: 0, same: 0 };
      next.set(body.id, track);
      if (body.tall >= at.jointsFrom) {
        judgeFeet(track, body, t, dt);
        judgeJumps(track, body, t, dt);
        judgeStiff(track, body, t, dt);
        judgeGait(track, body, t, dt, next);
        judgeLife(track, body, t, dt);
        track.joints = body.joints;
      } else
        Object.assign(track, {
          joints: null,
          limbs: {},
          feet: {},
          off: 0,
          went: undefined,
          walk: null,
          held: null,
          gait: null,
          gaze: null,
          same: 0,
        });
    }
    tracks = next; // one who has left the picture begins anew
    judgeThrough(bodies, t, dt);
    judgePicture(now);
    for (const other of others) other.frame(now);
    (typeof require === 'function' ? require('./lens-clear.cjs') : globalThis.window?.__look)?.judgeLensFrame?.(now, fault, at);
  }

  return {
    frame,
    faults: () =>
      [...worst.values()]
        .map(({ kind, body, t, measure }) => ({ kind, body, t, measure }))
        .concat(...others.map(other => other.faults()))
        .sort((a, b) => a.t - b.t),
    seen: () => ({ bodies: [...seen], frames }),
  };
}

/** The furthest any limb is from where the other side's would be in a mirror between the shoulders. */
function mirrored(joints) {
  const across = sub(joints.armR, joints.armL),
    wide = Math.hypot(across[0], across[2]) || 1,
    n = [across[0] / wide, 0, across[2] / wide],
    middle = joints.armL.map((v, i) => (v + joints.armR[i]) / 2);
  let far = 0;
  for (const name of PAIRS) {
    const left = joints[name + 'L'],
      right = joints[name + 'R'];
    if (!left || !right) continue;
    const off = 2 * dot(sub(right, middle), n);
    far = Math.max(far, size(sub(left, [right[0] - off * n[0], right[1], right[2] - off * n[2]])));
  }
  return far;
}

/** The axis of a body's trunk: its pelvis to its head, or a man's trunk over its root where it has no joints. */
function trunk({ joints }) {
  const { pelvis, head, root } = joints;
  return pelvis && head ? [pelvis, head] : [[root[0], root[1] + 0.9, root[2]], [root[0], root[1] + 1.6, root[2]]]; // prettier-ignore
}

module.exports = { MOVEMENT_LIMITS, createMovementJudge, segmentsApart };
