import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createScenePerformer } from '../motion/films/scene-performer.js';
import { isSceneSeat, sceneSeat } from '../runtime/films/scene-script.js';

// A world that writes down whatever it is told, with two people in it.
function world(options = {}) {
  const calls = [],
    say =
      name =>
      (...args) => {
        calls.push([name, ...args]);
        return true;
      },
    person = (id, x, z) => ({ id, x, y: 0, z, yaw: 0, height: 1.8, active: true, move: null, group: { scale: { y: 1 } } }),
    actors = { ada: person('ada', 0, 0), ben: person('ben', 4, 0) },
    playback = { ev: { n: 2, cast: { ada: {}, ben: {} }, steps: [] }, t: 0, si: 0, A: { x: 0, y: 0, z: 0 }, l: { x: 1, y: 2, z: 3 } },
    named = names => Object.fromEntries(names.map(name => [name, say(name)])),
    sites = [{ type: 'smoke' }];
  const performer = createScenePerformer({
    playback,
    actors,
    points: {
      position: (spec, out) => (typeof spec === 'string' ? out.set(actors[spec].x, 1, actors[spec].z) : out.set(...spec)),
      height: h => h,
      anchorAt: (_ev, key, out) => Object.assign(out, { x: key.length }),
    },
    figures: {
      ...named(['turnActor', 'startAct', 'heed', 'takeGear', 'giveGear', 'releaseGrip', 'gripAt', 'actorPlace', 'setFigurePose']),
      actorMoveTo(a, x, z, dur, y, how) {
        a.move = how;
        calls.push(['actorMoveTo', a.id, x, z, dur, y, how]);
      },
    },
    props: named(['show', 'moveTo', 'tie', 'wear']),
    coverage: named(['coverArrival', 'coverCue', 'coverPose', 'coverQuiet']),
    combat: { combat: { duels: [] }, ...named(['startAttack', 'startDuel']) },
    effects: { ...named(['burst', 'scar', 'wear', 'impulse', 'boom']), shaken: {}, sites },
    air: { override: -1, time: 9 },
    getSpace: () => ({ id: 'yard' }),
    ...options,
  });
  const run = (...step) => {
    calls.length = 0;
    performer.runStep([playback.t, ...step]);
    return calls.map(c => c[0]);
  };
  return { ...performer, actors, calls, playback, run, sites };
}

test('a walk is cut in to if it goes anywhere, and a passenger is carried', () => {
  const w = world();
  assert.deepEqual(w.run('move', 'ada', 0.5, 0, 1), ['actorMoveTo']);
  assert.deepEqual(w.run('move', 'ada', 5, 0, 3), ['actorMoveTo', 'coverCue', 'heed']);
  assert.deepEqual(w.run('back', 'ada', 5, 0, 3, undefined, 'ride'), ['actorMoveTo']);
  const how = w.calls[0].at(-1);
  assert.equal(how.back, true);
  assert.equal(how.ride, true);
  // a chest hauled along beside them, however long it takes, does not: they walk
  w.playback.ev.steps = [[0, 'prop', 'chest', 'to', 5, 0, 0, 0, 3]];
  w.run('move', 'ada', 5, 0, 3);
  assert.equal(w.actors.ada.move.ride, false);
});

test('one set down with no way to face keeps the one they have', () => {
  const w = world();
  w.actors.ada.yaw = 0.7;
  w.run('place', 'ada', 2, 3);
  assert.deepEqual(w.calls[0].slice(2, 5), [2, 3, 0.7]);
  w.run('place', 'ada', 2, 3, null, 5, 3);
  assert.equal(w.calls[0][4], Math.PI / 2);
});

test('a knife thrown at somebody flies there; a sword, or a throw at nobody, does not', () => {
  const flown = [],
    figures = { startAct: () => true, turnActor() {}, heed() {} },
    effects = { projectile: (...shot) => flown.push(shot) },
    w = world({ figures, effects });
  w.actors.ada.hold = { shoots: 'knife' };
  w.run('act', 'ada', 'throw', 'ben');
  w.run('act', 'ada', 'throw');
  w.run('act', 'ada', 'wave', 'ben');
  w.run('act', 'ben', 'throw', 'ada');
  assert.deepEqual(flown, [['knife', 'ada', 'ben', 0.34, 0.14]]);
});

test('only a burst that would shakes the ground', () => {
  const w = world();
  assert.ok(w.run('burst', 'fire', [1, 0, 1], 20, 2).includes('impulse'));
  assert.ok(!w.run('burst', 'fire', [1, 0, 1], 20, 0.5).includes('impulse'));
  assert.ok(!w.run('burst', 'dust', [1, 0, 1], 20, 2).includes('impulse'));
  assert.ok(
    !world({ blastKinds: ['steam'] })
      .run('burst', 'fire', [1, 0, 1], 20, 2)
      .includes('impulse'),
  );
});

test('a world adds its own verbs, hears of each step, and an unknown verb does nothing', () => {
  const done = [],
    w = world({ verbs: { tide: (s, A, a) => done.push(['tide', s[3], A.x, a.id]) }, onStep: s => done.push(s[1]) });
  w.run('tide', 'ada', 3);
  w.run('nothing of the kind', 'ada');
  w.run('constructor', 'ada');
  assert.deepEqual(done, [['tide', 3, 0, 'ada'], 'tide', 'nothing of the kind', 'constructor']);
  assert.deepEqual(w.calls, []);
});

test("the scene's columns are put out, and no others", () => {
  const w = world();
  w.run('column', 'fire', [3, 0, 4], 2, 5);
  assert.equal(w.sites.length, 2);
  assert.equal(w.sites[1].space, 'yard');
  w.clearColumns();
  assert.deepEqual(w.sites, [{ type: 'smoke' }]);
});

test('the hour glides from the day it is, or is there at once', () => {
  const air = { override: -1, time: 9 },
    w = world({ air });
  w.run('hour', 18);
  assert.deepEqual([air.override, air.ovTarget], [9, 18]);
  w.run('hour', 5, true);
  assert.deepEqual([air.override, air.ovTarget], [5, 5]);
  assert.equal(air.ovPace, 0);
  w.run('hour', 0.98, true);
  w.run('hour', 0.23, false, 50); // through midnight to dawn, in fifty seconds
  assert.ok(Math.abs(air.ovPace - 0.005) < 1e-9);
});

test('a duel is seeded by its scene, and needs two', () => {
  const w = world();
  assert.equal(w.run('duel', 'ada', 'ben', 6).at(-1), 'startDuel');
  assert.equal(w.calls.at(-1).at(-1), 26);
  assert.deepEqual(w.run('duel', 'ada', 'nobody', 6), []);
});

test('a seat is a height or a record, and a named way of sitting is neither', () => {
  assert.deepEqual([0.45, { y: 1 }, 'rise', undefined, null].map(isSceneSeat), [true, true, false, false, false]);
  assert.deepEqual(sceneSeat(0.45, 'hall'), { y: 0.45, table: 0, tuckRobe: false, sp: 'hall' });
  assert.equal(sceneSeat({ y: 0.5, blade: 'both' }, 'hall').blade, 'both');
  assert.equal(sceneSeat({ y: 0.5 }, 'hall').blade, false);
});

test('a load is worn by one of the cast, or lashed to the beast beside them', () => {
  const w = world(),
    mesh = {};
  w.actors.ben.beside = { H: { mesh } };
  w.run('prop', 'pack', 'wear', 'ben', 'back');
  assert.equal(w.calls[0][2], w.actors.ben);
  w.run('prop', 'pack', 'wear', 'ben', 'horse');
  assert.deepEqual(w.calls[0], ['wear', 'pack', { x: 4, y: 0, z: 0, group: mesh, horse: mesh }, 'horse']);
});
