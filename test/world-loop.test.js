import assert from 'node:assert/strict';
import test from 'node:test';
import { ARRIVAL_AWAY } from '../runtime/frames/arrival-frames.js';
import { createWorldLoop } from '../runtime/frames/world-loop.js';
import { createShadeTurns } from '../rendering/shadows/shade-turns.js';
import { createFramePicture } from '../rendering/world/frame-picture.js';

function aLoop(more = {}, state = {}) {
  const told = [],
    say = word => () => void told.push(word),
    heard = {},
    page = { mode: 'play', elapsed: 0, frame: 0, arrivalFrame: -1, panel: null, ...state },
    doc = { hidden: false, addEventListener: (name, run) => (heard[name] = run), removeEventListener: name => delete heard[name] },
    loop = createWorldLoop({
      page,
      doc,
      requestFrame: () => {},
      modes: { play: say('visitor'), scene: say('film') },
      steps: [
        say('wind'),
        { from: 'people', steps: [say('crowd'), { isSeenOnly: true, steps: [say('names')] }] },
        { from: 'towns', isSeenOnly: true, steps: [say('towns')] },
      ],
      render: say('picture'),
      ...more,
    });
  return { told, page, doc, heard, loop, taken: () => told.splice(0).join(' ') };
}

test('a frame does its rows in order, then draws', () => {
  const { loop, page, taken } = aLoop();
  loop.frame(1000); // the first only marks the time
  assert.equal(taken(), '');
  loop.frame(1016);
  assert.equal(taken(), 'visitor wind crowd names towns picture');
  assert.equal(page.frame, 1);
  assert.ok(Math.abs(page.elapsed - 0.016) < 1e-9);
});

test('what an arrival hides rests in its first frames, and all of it while the place is built', () => {
  const { loop, page, taken } = aLoop();
  for (const [frame, does] of [
    [ARRIVAL_AWAY, ''],
    [0, 'visitor wind'],
    [2, 'visitor wind crowd names'],
    [5, 'visitor wind crowd names towns'],
  ]) {
    page.arrivalFrame = frame;
    loop.update(0.1);
    assert.equal(taken(), does, `hidden frame ${frame}`);
  }
  assert.equal(page.frame, 3, 'the place left behind is not stepped');
});

test('a step nobody sees leaves out what follows the eye, and tells the others so', () => {
  const seen = [],
    { loop, taken } = aLoop({
      steps: [(_, { isUnseen, isPassing }) => seen.push([isUnseen, isPassing]), { isSeenOnly: true, steps: [() => seen.push('eye')] }],
    });
  loop.update(0.1, 0, true, true);
  loop.update(0.1, 0, true);
  loop.update(0.1);
  assert.deepEqual(seen, [[true, true], [true, false], [false, false], 'eye']);
  taken();
});

test('a film held still catches up without a step, and is not drawn while it is wound on', () => {
  const film = { held: true, seeking: false },
    { loop, page, told, taken } = aLoop(
      {
        film: {
          isHeld: () => film.held,
          isSeeking: () => film.seeking,
          tick: () => told.push('tick'),
          steps: [() => told.push('camera')],
        },
      },
      { mode: 'scene' },
    );
  loop.frame(1000);
  loop.frame(1016);
  assert.equal(taken(), 'tick camera picture');
  assert.equal(page.elapsed, 0);
  film.seeking = true;
  loop.frame(1032);
  assert.equal(taken(), 'tick');
  film.held = false;
  loop.frame(1048);
  assert.equal(taken(), 'film wind crowd names towns picture');
  film.held = true;
  page.mode = 'play'; // held only in its own mode
  loop.frame(1064);
  assert.equal(taken(), 'visitor wind crowd names towns picture');
});

test('under a panel on a small screen every frame is stepped and one in four drawn', () => {
  const drawn = (panel, underPanel) => {
    const { loop, taken } = aLoop({ underPanel }, { panel });
    loop.frame(1000);
    for (let i = 1; i <= 8; i++) loop.frame(1000 + i * 16);
    return taken()
      .split(' ')
      .filter(word => word === 'picture').length;
  };
  assert.equal(drawn('map', {}), 2);
  assert.equal(drawn('settings', { except: ['settings'] }), 8);
  assert.equal(drawn(null, {}), 8);
  assert.equal(drawn('map', null), 8);
});

test('a hidden page rests, and time does not run on meanwhile', () => {
  const seen = [],
    { loop, page, doc, heard, taken } = aLoop({ onVisibility: hidden => seen.push(hidden) });
  loop.frame(1000);
  doc.hidden = true;
  heard.visibilitychange();
  loop.frame(1016);
  assert.equal(taken(), '');
  doc.hidden = false;
  heard.visibilitychange();
  loop.frame(9000);
  loop.frame(9016);
  assert.ok(Math.abs(page.elapsed - 0.016) < 1e-9);
  assert.deepEqual(seen, [true, false]);
  page.measuring = true;
  taken();
  loop.frame(9032);
  assert.equal(taken(), '');
  loop.dispose();
  assert.deepEqual(heard, {});
});

test('a row that waits for something unknown is told at once', () => {
  assert.throws(() => aLoop({ steps: [{ from: 'cities', steps: [() => {}] }] }), /people or towns, not "cities"/);
});

test('the far shadow, the near one and the sky are never drawn in one frame', () => {
  const asked = [],
    page = { arrivalFrame: -1 },
    sun = { shadow: { autoUpdate: false, needsUpdate: true } };
  let isFarDue = true;
  const follow = createShadeTurns({
    page,
    sun,
    far: (_, { defer }) => (asked.push(`far ${defer}`), isFarDue && !defer),
    sky: (_, { defer }) => asked.push(`sky ${defer}`),
    isSkyPending: () => true,
  });
  follow(0.1);
  assert.deepEqual(asked.splice(0), ['far false', 'sky true']);
  assert.equal(sun.shadow.needsUpdate, false);
  assert.equal(page.skyOpenPending, true);
  isFarDue = false;
  sun.shadow.needsUpdate = true;
  follow(0.1);
  assert.deepEqual(asked.splice(0), ['far false', 'sky false']);
  assert.equal(sun.shadow.needsUpdate, true);
  page.arrivalFrame = 0;
  follow(0.1);
  assert.deepEqual(asked, ['far true', 'sky true']);
});

test('a picture is drawn whole, and an arrival’s hidden frames each draw one heavy pass', () => {
  const told = [],
    say = word => () => told.push(word),
    page = { elapsed: 0, arrivalFrame: -1 },
    busy = { isWarming: false },
    draw = createFramePicture({
      renderer: { info: { reset() {} }, render: say('scene') },
      scene: {},
      camera: {},
      post: { on: false },
      page,
      before: [say('place')],
      passes: [say('mirror')],
      shadows: { sun: { castShadow: true }, near: say('near'), far: say('far') },
      drawParticles: say('smoke'),
      drawOverlay: say('names'),
      card: { isWarming: () => busy.isWarming, onFrame: say('.') },
    }),
    drawn = frame => {
      page.arrivalFrame = frame;
      draw(0.1);
      return told.splice(0).join(' ');
    };
  assert.equal(drawn(-1), 'place mirror far scene smoke names .');
  assert.deepEqual([0, 1, 2, 3, 4].map(drawn), ['.', 'place far .', '.', '.', 'place near .']);
  assert.equal(drawn(5), 'place mirror far scene smoke names .');
  busy.isWarming = true;
  assert.equal(drawn(5), '.', 'no picture while its pipelines are made');
});
