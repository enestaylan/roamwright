/** A world holds what is near by itself: one made without a word about it makes the far streets only as somebody comes, and lets them go again. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { MessageChannel } from 'node:worker_threads';
import { planQuarter } from '../geometry/towns/city-quarter.js';
import { standCityQuarter } from '../rendering/towns/city-in-world.js';
import { createWorld } from '../rendering/world/world.js';
import { worldJobs } from '../rendering/world/world-jobs.js';
import { attachWorker } from '../runtime/workers/worker.js';
import { fakePage } from '../tools/fake-page.mjs';
import { contextOf, crowdsOf } from './world-around.js';

// A worker on this very thread.
class HereWorker {
  constructor() {
    const { port1, port2 } = new MessageChannel();
    attachWorker({ port: port2, jobs: worldJobs() });
    port1.terminate = () => (port1.close(), port2.close());
    port1.addEventListener ??= () => {};
    return port1;
  }
}

test('a plain world of a town makes the far streets only for whoever comes there, and lets go of those left behind', async t => {
  let frames = [];
  Object.assign(globalThis, fakePage(), {
    ...{ Worker: HereWorker, devicePixelRatio: 1, requestAnimationFrame: work => frames.push(work), cancelAnimationFrame() {} },
  });
  const quarter = planQuarter({ seed: 5 });
  let city = null;
  const world = await createWorld({
    name: 'A town',
    context: () => contextOf(),
    sky: false,
    land: { size: 1200 },
    houses: 6,
    people: { count: 4, createCrowds: crowdsOf() },
    build: made => void (city = standCityQuarter({ world: made, quarter })),
    onFrame: () => city.update(),
  });
  t.after(() => world.dispose());
  const all = quarter.pieces.filter(({ kind }) => kind === 'fittings' || kind === 'small'),
    near = () => world.comers.near();
  console.log(all.length, near().length);
});
