import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSceneStage } from '../motion/films/scene-stage.js';
import { CueCursor } from '../runtime/films/cue-cursor.js';
import { createSceneDirector } from '../runtime/films/scene-director.js';

const settled = async () => {
  for (let i = 0; i < 20; i++) await new Promise(resolve => setImmediate(resolve));
};
const spot = () => ({ x: 0, y: 0, z: 0, copy: () => {} });
const nothing = () => {};
const soon = async () => {};

// Two yards, one built and one not, with a visitor in the first and a person to play in either.
function world(over = {}) {
  const said = [],
    say =
      (name, answer) =>
      (...args) => {
        said.push([name, ...args]);
        return answer;
      },
    spaces = { yard: { id: 'yard', ground: () => 0 }, barn: { id: 'barn', ground: () => 0 } },
    built = new Set(['yard']),
    ada = { id: 'ada', active: true, space: 'yard', x: 0, z: 0, wear: { z: 1 } },
    bystander = { id: 'cat', active: true, space: 'yard', x: 3, z: 0 },
    actors = { ada, cat: bystander },
    page = { mode: 'play', arrivalFrame: -1 },
    air = { override: -1, ovTarget: -1, time: 12 },
    clock = { elapsed: 100 },
    playback = { ev: null, preparing: null, ready: false, paused: false, ending: false, spaceState: null, away: [], t: 0, cap: -1 },
    cues = new CueCursor(),
    seen = new Set();
  Object.assign(playback, { A: spot(), l: spot(), fromPos: spot(), fromQuat: spot() });
  let here = spaces.yard,
    dark = false;
  const anchorAt = (_ev, _key, out) => Object.assign(out, { x: 10, y: 0, z: 0 }),
    runStep = step => said.push(['step', step[1]]),
    stage = createSceneStage({
      playback,
      cues,
      runStep,
      anchorAt,
      heightAt: h => h,
      groundColour: (_x, _z, out) => Object.assign(out, [0.9, 0.9, 0.9]),
      actors,
      figures: {
        ...Object.fromEntries(
          ['raiseActor', 'actorHome', 'settlePose', 'releaseCast', 'giveGear', 'setAfoot', 'setCarrier', 'linkActors'].map(n => [
            n,
            nothing,
          ]),
        ),
        clearLinks: nothing,
        resetWear: nothing,
        actorPlace: (a, x, z) => Object.assign(a, { x, z }),
        motionOf: () => null,
        rememberPoseTurn: () => nothing,
      },
      air,
      clock,
      getSpace: () => here,
      onAgain: when => said.push([`again ${when}`]),
    });
  const director = createSceneDirector({
    playback,
    cues,
    runStep,
    page,
    places: {
      spaces,
      current: () => here,
      isBuilt: id => built.has(id),
      ensure: async ev => void built.add(ev.space),
      anchorAt,
      prepareZones: soon,
      prepareShot: () => [say('shot made ready')],
    },
    sets: { stands: () => true, fetch: nothing, raise: async () => true, settled: soon },
    cast: { list: Object.values(actors), actors, order: nothing, prepare: soon, release: say('cast let go') },
    fetchScript: soon,
    prepareProps: soon,
    passage: {
      isDark: () => dark,
      fadeTo: async share => void (dark = share === 1),
      cutToBlack: () => (dark = true),
      setSpace: sp => (here = sp),
      stageArrival: async ({ prepare, place }) => {
        for (const step of prepare) await step();
        place();
      },
    },
    stage: { stage: stage.stage, clear: stage.clear, rememberOpening: stage.rememberOpening },
    visitor: {
      eye: spot,
      view: () => ({ position: spot(), quaternion: spot() }),
      halt: nothing,
      whereabouts: () => ({ sp: here }),
      goBack: say('gone back'),
      standBy: say('stands by'),
      gaze: nothing,
      takeOver: nothing,
    },
    screen: {
      clear: nothing,
      progress: (_step, _steps, text) => said.push(['told', text]),
      done: nothing,
      open: nothing,
      close: nothing,
      caption: text => said.push(['caption', text]),
      cardOut: nothing,
      say: say('said'),
    },
    shoot: nothing,
    shadows: { autoUpdate: false },
    nextFrame: soon,
    markSeen: ev => !seen.has(ev.id) && !!seen.add(ev.id),
    onEnd: (_ev, first) => said.push(['ended', first]),
    ...over,
  });
  const names = () => said.splice(0).map(s => (s.length > 1 ? `${s[0]}: ${s[1]}` : s[0]));
  return { ...director, actors, air, clock, names, page, playback, space: () => here.id, stage };
}
const scene = (space, over = {}) => ({
  id: space,
  title: 'The barn door',
  space,
  dur: 8,
  narration: ['It opens.', 'It shuts.'],
  cast: { ada: { p: [1, 2], seat: 0.5 } },
  steps: [
    [0, 'open'],
    [3, 'shut'],
  ],
  cam: [[0, 0, 2, 5, 0, 1, 0]],
  ...over,
});

test('a scene close by is walked into, played to its end, and leaves its land as it was', async () => {
  const w = world();
  w.start(scene('yard', { bloodMost: { ada: 0.3 } }));
  await settled();
  assert.equal(w.page.mode, 'scene');
  assert.equal(w.playback.cut, false);
  assert.deepEqual([w.actors.ada.x, w.actors.ada.z, w.actors.ada.seat.y], [11, 2, 0.5]);
  assert.equal(w.actors.cat.active, false); // sent away while it plays
  assert.equal(w.air.sceneSnow, 1);
  for (let i = 0; i < 16; i++) w.update(0.5);
  assert.equal(w.actors.ada.wear.z, 0.3);
  await settled();
  assert.equal(w.page.mode, 'play');
  assert.equal(w.playback.ev, null);
  assert.deepEqual(w.names(), [
    'step: open',
    'caption: It opens.',
    'step: shut',
    'caption: It shuts.',
    'told: Returning to the world',
    'ended: true',
  ]);
});

test('a place not built yet is made behind the dark, and the visitor goes back to theirs', async () => {
  const w = world();
  w.start(scene('barn'), true);
  assert.equal(w.playback.preparing.id, 'barn');
  await settled();
  assert.equal(w.space(), 'barn');
  assert.equal(w.playback.cut, true);
  assert.deepEqual(
    w.names().filter(n => n.startsWith('told')),
    ['told: Raising its place', 'told: Raising its set', 'told: Bringing its people', 'told: Setting the first shot'],
  );
  w.end();
  await settled();
  assert.equal(w.space(), 'yard');
  assert.ok(w.names().includes('ended: true'));
});

test('what cannot be made ready is said, and the world given back', async () => {
  const w = world({
    prepareProps: async () => {
      throw new Error('no props');
    },
  });
  const warn = console.warn;
  console.warn = nothing;
  w.start(scene('yard'));
  await settled();
  console.warn = warn;
  assert.equal(w.page.mode, 'play');
  assert.equal(w.playback.preparing, null);
  assert.ok(w.names().some(n => n.startsWith('said: The barn door could not be prepared')));

  const lost = world({ prepareProps: () => new Promise(nothing) });
  lost.start(scene('yard'));
  lost.placeLost('barn');
  assert.ok(lost.playback.preparing);
  lost.placeLost('yard');
  assert.equal(lost.playback.preparing, null);
});

test('a scene whose putting away fails still gives the visitor back the world, and says what failed', async t => {
  const said = t.mock.method(console, 'error', nothing),
    broken = () => {
      throw new Error('its points are gone');
    },
    w = world({ stage: { stage: nothing, clear: broken, rememberOpening: nothing } });
  w.start(scene('yard'));
  await settled();
  w.end();
  await settled();
  assert.equal(w.page.mode, 'play');
  assert.equal(w.playback.ev, null);
  assert.ok(w.names().includes('ended: true'));
  assert.match(said.mock.calls[0].arguments[1].message, /points are gone/);
});

test('a scene ends when the visitor goes elsewhere, and is not returned from', async () => {
  const w = world();
  w.start(scene('yard'));
  await settled();
  w.moved({ id: 'yard' });
  assert.equal(w.playback.ending, false);
  w.moved({ id: 'barn' });
  await settled();
  assert.equal(w.playback.ev, null);
  assert.ok(!w.names().some(n => n.startsWith('gone back') || n.startsWith('stands by')));
});

test('a scene taken back stands as it began, on the clock it began by', async () => {
  const w = world();
  w.start(scene('yard', { time: 20 }));
  await settled();
  assert.deepEqual([w.air.override, w.air.ovTarget], [12, 20]); // close by, the hour glides
  w.clock.elapsed += 4;
  w.update(4);
  w.air.override = 17;
  w.names();
  w.stage.rewind();
  assert.equal(w.playback.t, 0);
  assert.equal(w.clock.elapsed, 100);
  assert.deepEqual([w.air.override, w.air.ovTarget], [12, 20]);
  assert.deepEqual(w.names(), ['again end', 'again begin', 'step: open']);
});
