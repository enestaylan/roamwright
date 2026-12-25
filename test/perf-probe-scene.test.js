import assert from 'node:assert/strict';
import test from 'node:test';

import { runSelfProbe } from '../rendering/measure/perf-probe.js';

function visit(query) {
  const logs = [],
    state = { mode: 'scene', quality: 'medium' };
  let now = 0,
    drawn = 0;
  const options = {
    query: new URLSearchParams(query),
    state,
    getFrame: () => drawn,
    getScene: () => ({ id: 'arrival', active: now < 5000, seconds: now / 1000 }),
    post: { on: true, scale: 0.8 },
    noteLog: (_, text) => logs.push(text),
    holdQuality() {},
    holdPace() {},
    holdScene() {},
    clock: () => now,
    async seekScene() {
      now += 1700;
    },
    async wait(ms) {
      drawn += (ms / 1000) * (now === 1700 && ms === 3000 ? 53 : 60);
      now += ms;
    },
  };
  return { options, logs };
}

test('a held count separates undrawn seek time and the first slow frames from all three settled samples', async () => {
  const { options, logs } = visit('probe=count&sceneAt=33&still');
  await runSelfProbe(options);
  assert.deepEqual(logs, [
    'probe seek to 33s took 1700 ms, first 3.0s at 53.0 FPS',
    'probe at medium, through the passes: 60 60 60 frames shown',
  ]);
  assert.equal(options.clock(), 1700 + 12000 + 3 * 3300);
});

test('playback counts draws and charges a seek against the same window', async () => {
  const { options, logs } = visit('probe=scene');
  const advance = options.wait;
  options.wait = async ms => {
    if (options.clock() === 1000) await options.seekScene();
    await advance(ms);
  };
  await runSelfProbe(options);
  assert.match(logs[0], /39.6 FPS over 5.0s/);
});
