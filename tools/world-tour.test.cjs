'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {
  endTourSceneInPage,
  enterVisionInPage,
  leaveVisionInPage,
  parseTourOptions,
  readTourLoadTimesInPage,
  readTourTitleInPage,
  startTourSceneInPage,
  waitSceneTimeInPage,
  waitSpaceInPage,
} = require('./world-tour.cjs');

test('parseTourOptions validates stops and applies defaults', () => {
  const opts = parseTourOptions({ stops: [{ type: 'enter', address: '' }] });
  assert.equal(opts.stops.length, 1);
  assert.equal(opts.timeoutSeconds, 7200);
  assert.deepEqual(opts.viewport, { width: 1280, height: 720 });
  assert.throws(() => parseTourOptions({ stops: 'bad' }), /stops must be an array/);
});

test('world-tour in-page helpers talk strictly through window[debug]', () => {
  const calls = [];
  const scenes = [
    { id: 'opening', group: 'first:1', space: 'valley', label: 'Dawn crossing' },
    { id: 'harbour', group: 'second:1', space: 'coast', label: 'Storm tide at Pier' },
  ];
  globalThis.window = {
    APP: {
      space: { id: 'valley' },
      state: { mode: 'play' },
      scenes,
      director: { ev: { title: 'Storm tide' }, t: 5.5 },
      loadTimes: [
        ['Boot', 100],
        ['Build', 420],
      ],
      enterVision(id) {
        calls.push(['enterVision', id]);
      },
      leaveVision() {
        calls.push(['leaveVision']);
      },
      startScene(id) {
        calls.push(['startScene', id]);
      },
      endScene() {
        calls.push(['endScene']);
      },
    },
  };
  try {
    assert.equal(waitSpaceInPage({ debug: 'APP', spaceId: 'valley' }), true);
    assert.equal(waitSpaceInPage({ debug: 'APP', spaceId: 'coast' }), false);
    enterVisionInPage({ debug: 'APP', id: 'keep' });
    leaveVisionInPage({ debug: 'APP' });
    startTourSceneInPage({ debug: 'APP', index: 1 });
    startTourSceneInPage({ debug: 'APP', group: 'second', textIncludes: 'Pier' });
    assert.throws(() => startTourSceneInPage({ debug: 'APP', group: 'second', textIncludes: 'Missing' }), /no scene matched/);
    assert.equal(waitSceneTimeInPage({ debug: 'APP', minTime: 4 }), true);
    assert.equal(waitSceneTimeInPage({ debug: 'APP', minTime: 9 }), false);
    assert.equal(readTourTitleInPage({ debug: 'APP' }), 'Storm tide');
    assert.deepEqual(readTourLoadTimesInPage({ debug: 'APP' }), [100, 420]);
    endTourSceneInPage({ debug: 'APP' });
    assert.deepEqual(calls, [['enterVision', 'keep'], ['leaveVision'], ['startScene', 'opening'], ['startScene', 'harbour'], ['endScene']]);
  } finally {
    delete globalThis.window;
  }
});
