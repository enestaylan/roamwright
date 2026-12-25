import assert from 'node:assert/strict';
import test from 'node:test';
import { CueCursor } from 'roamwright/runtime/films/cue-cursor.js';
import { SEEK_STEP, clampSeekTarget, createSceneSeek, formatSceneTime, planSceneSeek } from 'roamwright/runtime/films/scene-seek.js';

// A small scene with one step of each kind a script has, each integrated the way a real world integrates it: a walk eased by
// frame steps, a fight whose blows are drawn from a seeded generator each step, a spell cast that leaves sparks dying away,
// the light gliding towards a new hour, and captions read off the clock.
const LENGTH = 40;
const STEPS = [
  [0, 'caption', 0],
  [2, 'walk', 6, 3],
  [9, 'fight', 7],
  [14, 'caption', 1],
  [18, 'cast', 12],
  [22, 'light', 0.8],
  [27, 'caption', 2],
  [31, 'walk', -2, 1],
];
function makeScene() {
  const cues = new CueCursor();
  const s = { t: 0 };
  function restage() {
    s.t = 0;
    s.walker = { x: 0, z: 0, toX: 0, toZ: 0 };
    s.fight = null;
    s.wounds = 0;
    s.sparks = [];
    s.hour = 0.3;
    s.hourTo = 0.3;
    s.caption = -1;
    s.ended = false;
    cues.reset();
    cues.advance(STEPS, 0, run);
  }
  function run(step) {
    const [, verb, a, b] = step;
    if (verb === 'walk') Object.assign(s.walker, { toX: a, toZ: b });
    else if (verb === 'fight') s.fight = { seed: a * 2654435761, left: 6 };
    else if (verb === 'cast') for (let i = 0; i < a; i++) s.sparks.push({ life: 1 + i * 0.1, y: 0 });
    else if (verb === 'light') s.hourTo = a;
    else if (verb === 'caption') s.caption = a;
  }
  function advance(dt) {
    s.t += dt;
    cues.advance(STEPS, s.t, run);
    const w = s.walker,
      dx = w.toX - w.x,
      dz = w.toZ - w.z,
      d = Math.hypot(dx, dz),
      go = Math.min(d, 1.4 * dt);
    if (d > 0) {
      w.x += (dx / d) * go;
      w.z += (dz / d) * go;
    }
    if (s.fight && s.fight.left > 0) {
      s.fight.seed = (Math.imul(s.fight.seed, 1103515245) + 12345) >>> 0;
      if (s.fight.seed % 7 === 0) s.wounds++;
      s.fight.left -= dt;
    }
    for (let i = s.sparks.length - 1; i >= 0; i--) {
      const p = s.sparks[i];
      p.life -= dt;
      p.y += 2 * dt;
      if (p.life <= 0) s.sparks.splice(i, 1);
    }
    s.hour += (s.hourTo - s.hour) * Math.min(1, 0.6 * dt);
    if (s.t >= LENGTH) s.ended = true;
  }
  const view = () => ({
    t: +s.t.toFixed(6),
    x: +s.walker.x.toFixed(6),
    z: +s.walker.z.toFixed(6),
    wounds: s.wounds,
    fight: s.fight && +s.fight.left.toFixed(6),
    sparks: s.sparks.map(p => +p.life.toFixed(6)),
    hour: +s.hour.toFixed(6),
    caption: s.caption,
  });
  restage();
  return { s, restage, advance, view };
}
const SEEK_RATE = Math.round(1 / SEEK_STEP);
// Playing to a second at the seek's own step: what each seek must land on.
function playedTo(seconds) {
  const scene = makeScene();
  for (let i = 1; seconds - scene.s.t > 1e-6; i++) scene.advance(Math.min(seconds, i / SEEK_RATE) - scene.s.t);
  return scene.view();
}
function seekerFor(scene, options = {}) {
  let restaged = 0;
  const seeker = createSceneSeek({
    now: () => scene.s.t,
    duration: () => LENGTH,
    restage() {
      restaged++;
      scene.restage();
    },
    advance: scene.advance,
    alive: () => !scene.s.ended,
    yieldSlice: () => Promise.resolve(),
    ...options,
  });
  return { seeker, restages: () => restaged };
}

test('a seek lands on the state playing reaches, for every kind of step: middle, end, start, ten seconds either way', async () => {
  const scene = makeScene();
  const { seeker, restages } = seekerFor(scene, { endMargin: SEEK_STEP });
  const middle = LENGTH / 2,
    end = LENGTH - SEEK_STEP;
  assert.equal(await seeker.seek(middle), true);
  assert.deepEqual(scene.view(), playedTo(middle), 'to the middle');
  assert.equal(await seeker.seek(LENGTH + 5), true, 'past the end stops at its last moment');
  assert.deepEqual(scene.view(), playedTo(end), 'to the end');
  assert.equal(scene.s.ended, false);
  assert.equal(restages(), 0, 'going forward never restages');
  assert.equal(await seeker.seek(-3), true);
  assert.deepEqual(scene.view(), playedTo(0), 'back to the start');
  assert.equal(restages(), 1);
  await seeker.seek(middle);
  await seeker.seek(middle + 10);
  assert.deepEqual(scene.view(), playedTo(middle + 10), 'ten seconds forward');
  await seeker.seek(middle);
  assert.deepEqual(scene.view(), playedTo(middle), 'ten seconds back');
  assert.equal(restages(), 2);
  // each kind of step is under way or done at the middle, so the comparison above saw it
  const mid = playedTo(middle);
  assert.ok(mid.x > 0 && mid.wounds > 0 && mid.sparks.length > 0 && mid.caption === 1);
  assert.ok(playedTo(middle + 10).hour > 0.5, 'the light has glided on ten seconds later');
});

test('a seek asked for while one runs takes its place, from wherever the scene then stands', async () => {
  const scene = makeScene();
  let yields = 0,
    seeker = null;
  ({ seeker } = seekerFor(scene, {
    sliceMs: -1, // yield after every step
    async yieldSlice() {
      if (++yields === 20) seeker.seek(5); // part way to 30, ask for 5 instead: behind, so restaged
    },
  }));
  const landed = seeker.seek(30);
  assert.equal(seeker.busy, true);
  assert.equal(await landed, true);
  assert.equal(seeker.busy, false);
  assert.deepEqual(scene.view(), playedTo(5));
});

test('seeks asked for one after another in the same task, each within one slice, all land on the last', async () => {
  const scene = makeScene();
  const { seeker, restages } = seekerFor(scene, { sliceMs: 1e9 }); // never yields: each seek runs to its end at once
  const first = seeker.seek(5);
  assert.equal(seeker.busy, false, 'a seek within one slice is done before seek returns');
  const second = seeker.seek(12);
  assert.deepEqual([await first, await second], [true, true]);
  assert.deepEqual(scene.view(), playedTo(12), 'the second seek was not lost');
  // forward, then back, then forward again, all asked for before any of them settles
  const asked = [seeker.seek(22), seeker.seek(3), seeker.seek(13)];
  assert.deepEqual(await Promise.all(asked), [true, true, true]);
  assert.deepEqual(scene.view(), playedTo(13));
  assert.equal(restages(), 1, 'only the seek back restaged');
  // ten seconds forward three times over, each counted from where the last was asked to go
  for (let i = 0; i < 3; i++) seeker.seek((seeker.target ?? scene.s.t) + 10);
  assert.deepEqual(scene.view(), playedTo(LENGTH), '13 + 30 runs to the end');
});

test('going back undoes what the steps did since: the fight, its wounds, the sparks, the walk and the light', async () => {
  const scene = makeScene();
  const { seeker, restages } = seekerFor(scene);
  await seeker.seek(30);
  const late = scene.view();
  assert.ok(late.wounds > 0 && late.hour > 0.5 && late.x > 0, 'everything has happened by 30 s');
  await seeker.seek(8);
  assert.equal(restages(), 1);
  const early = scene.view();
  assert.deepEqual(early, playedTo(8));
  assert.equal(early.wounds, 0, 'no wound before the fight');
  assert.equal(early.fight, null, 'no fight yet');
  assert.deepEqual(early.sparks, [], 'no spark before the cast');
  assert.equal(early.hour, playedTo(8).hour);
  assert.ok(early.hour < 0.31, 'the light has not begun to glide');
});

test('a seek stops when the scene ends or is cancelled, and reports it', async () => {
  const scene = makeScene();
  let alive = true;
  const { seeker } = seekerFor(scene, {
    alive: () => alive,
    sliceMs: -1,
    async yieldSlice() {
      if (scene.s.t > 3) alive = false;
    },
  });
  assert.equal(await seeker.seek(20), false);
  assert.ok(scene.s.t < 4);
  alive = true;
  const other = seekerFor(scene, {
    sliceMs: -1,
    async yieldSlice() {
      other.seeker.cancel();
    },
  });
  assert.equal(await other.seeker.seek(20), false);
});

test('a clock that does not move under a step ends the seek instead of hanging', async () => {
  const seeker = createSceneSeek({ now: () => 3, duration: () => 10, restage() {}, advance() {} });
  assert.equal(await seeker.seek(8), false);
});

test('plans, clamps and formats', () => {
  assert.deepEqual(planSceneSeek(10, 20, 40), { restage: false, from: 10, to: 20, steps: 600 });
  assert.deepEqual(planSceneSeek(10, 4, 40), { restage: true, from: 0, to: 4, steps: 240 });
  assert.deepEqual(planSceneSeek(10, 99, 40, { endMargin: 0.25 }), { restage: false, from: 10, to: 39.75, steps: 1785 });
  assert.equal(clampSeekTarget(Number.NaN, 40), 0);
  assert.equal(clampSeekTarget(-1, 40), 0);
  assert.equal(formatSceneTime(0), '0:00');
  assert.equal(formatSceneTime(65.9), '1:05');
  assert.equal(formatSceneTime(3725), '1:02:05');
  assert.throws(() => createSceneSeek({ now: () => 0, duration: () => 1, restage() {}, advance() {}, step: 0 }));
});

test('lands exactly on a cue and a cut at whole seconds after hundreds of ticks', async () => {
  let t = 0;
  const seeker = createSceneSeek({
    now: () => t,
    duration: () => 84,
    restage: () => {
      t = 0;
    },
    advance: dt => {
      t += dt;
    },
  });
  await seeker.seek(42);
  assert.equal(t, 42);
  await seeker.seek(t - 10);
  assert.equal(t, 32);
});

test('restarting a cast member restores the opening step, body springs and mount on each rewind', async () => {
  const { createCastActor } = await import('../motion/films/cast-actors.js');
  const { rememberCastMotion } = await import('../motion/films/cast-rewind.js');
  const actor = createCastActor('guard', { look: {} }, {}, 1);
  const horse = { rig: { ph: 0.4, px: null, legs: [{ wx: 0 }], rise: [0, 0] }, s: new Float32Array([1, 2]) };
  actor.mount = { H: horse };
  const phase = actor.phase;
  const restore = rememberCastMotion(actor);
  for (let i = 0; i < 2; i++) {
    horse.rig.px = 900;
    actor.strikeTime = horse.rig.legs[0].wx = horse.rig.rise[1] = 2;
    horse.rig.ph = actor.joints[0] = actor.phase = horse.s[0] = 3;
    restore();
    assert.equal(actor.phase, phase);
    assert.equal(actor.joints[0], 0);
    assert.equal(horse.rig.ph, 0.4);
    assert.equal(horse.rig.px, null);
    assert.equal(horse.rig.legs[0].wx, 0);
    assert.equal(horse.rig.rise[1], 0);
    assert.equal(actor.strikeTime, 0);
    assert.equal(horse.s[0], 1);
  }
});

test('an off-screen figure rewinds to the same turn, transform, foot plant and gesture', async () => {
  const { Group, PerspectiveCamera } = await import('three');
  const { createPoseSpare } = await import('../motion/films/cast-pose-spare.js');
  const { createCastActor } = await import('../motion/films/cast-actors.js');
  const { rememberCastMotion } = await import('../motion/films/cast-rewind.js');
  const actor = createCastActor('guard', { look: {} }, { group: new Group() }, 0);
  actor.x = 50;
  actor.group.position.x = 50;
  actor.breath = 2;
  actor.itemR = new Group();
  actor.group.add(actor.itemR);
  actor.feet = [1, 2];
  actor.gesDraw = { vel: new Float32Array([1]) };
  const spare = createPoseSpare(4),
    camera = new PerspectiveCamera();
  spare.begin(camera);
  spare.owed(actor, 0.05);
  const restore = rememberCastMotion(actor),
    reset = spare.rememberTurn();
  const advance = () => {
    spare.begin(camera);
    return spare.owed(actor, 0.05);
  };
  const first = [advance(), advance(), advance()];
  actor.group.position.x = 0;
  actor.breath = 70;
  actor.drop = { parent: actor.group };
  actor.itemR.removeFromParent();
  actor.feet[0] = 0;
  actor.feet = null;
  actor.gesDraw.vel[0] = 0;
  reset();
  restore();
  assert.equal(actor.group.position.x, 50);
  assert.equal(actor.breath, 2);
  assert.equal(actor.itemR.parent, actor.group);
  assert.ok(!actor.drop);
  assert.equal(actor.feet[0], 1);
  assert.equal(actor.gesDraw.vel[0], 1);
  assert.deepEqual([advance(), advance(), advance()], first);
});

test('replaying a held pose after a rewind rebuilds its world transform even if the last draw showed that pose', async () => {
  const { Group, Scene } = await import('three');
  const { trackWorldMatrices } = await import('../motion/bodies/world-matrices.js');
  const { rememberCastMotion } = await import('../motion/films/cast-rewind.js');
  const scene = new Scene(),
    group = new Group(),
    hand = new Group();
  scene.add(group);
  group.add(hand);
  const draw = trackWorldMatrices(scene);
  const rewind = rememberCastMotion({ group });
  for (let i = 0; i < 3; i++) {
    group.position.set(8, 1, -4);
    hand.position.x = 2;
    draw();
    assert.equal(group.matrixWorld.elements[12], 8);
    assert.equal(hand.matrixWorld.elements[12], 10);
    rewind();
    assert.equal(hand.matrixWorld.elements[12], 0);
  }
});

test('restaging restores private figure channels and their nested path', async () => {
  const { bindCastMotion, rememberCastMotion } = await import('../motion/films/cast-rewind.js');
  const actor = { group: { traverse() {}, updateWorldMatrix() {} } },
    pose = { path: { phase: 0.25 }, weight: 0.4 };
  bindCastMotion(actor.group, pose, pose.path);
  const rewind = rememberCastMotion(actor);
  pose.path.phase = 0.7;
  pose.weight = 1;
  rewind();
  assert.deepEqual(pose, { path: { phase: 0.25 }, weight: 0.4 });
});

test('a seek prepares its final pose pair even when retargeted at a slice boundary', async () => {
  for (const target of [0.2, 0.25, 0.251, 0.5]) {
    const scene = makeScene(),
      poses = [];
    let moved = false;
    const { seeker } = seekerFor(scene, {
      sliceMs: -1,
      advance(dt, intermediate) {
        scene.advance(dt);
        if (!intermediate) poses.push(scene.s.t);
      },
      async yieldSlice() {
        if (!moved && scene.s.t >= 0.2) {
          moved = true;
          seeker.seek(target);
        }
      },
    });
    assert.equal(await seeker.seek(1), true);
    assert.deepEqual(
      poses.map(t => +t.toFixed(9)),
      [+(Math.ceil(target * SEEK_RATE - 1) / SEEK_RATE).toFixed(9), target],
    );
    assert.deepEqual(scene.view(), playedTo(target));
  }
});
