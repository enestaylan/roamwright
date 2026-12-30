/** A world holds what is near by itself: one that says nothing of it makes the far things only as somebody comes, and lets them go again. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { MessageChannel } from 'node:worker_threads';
import { MeshBasicMaterial } from 'three';
import { planQuarter } from '../geometry/towns/city-quarter.js';
import { buildNearAndFar } from '../geometry/towns/furnished-ways.js';
import { standCityQuarter } from '../rendering/towns/city-in-world.js';
import { nearFarMesh } from '../rendering/towns/near-far-mesh.js';
import { createWorld } from '../rendering/world/world.js';
import { worldJobs } from '../rendering/world/world-jobs.js';
import { attachWorker } from '../runtime/workers/worker.js';
import { fakePage } from '../tools/fake-page.mjs';
import { contextOf, crowdsOf, skyOf } from './world-around.js';

const FRAME = 17, // milliseconds
  SETTLED = 330, // frames, after which the place one was set down at is no longer kept
  { performance } = globalThis; // (that of a page made for a test stands still)

// The engine's own worker, on this very thread.
function HereWorker() {
  const { port1, port2 } = new MessageChannel();
  attachWorker({ port: port2, jobs: worldJobs() });
  return Object.assign(port1, { terminate: () => [port1, port2].forEach(port => port.close()) });
}

test('a plain world of a town makes the far things only for whoever comes, and lets go of those left behind', async t => {
  let frames = [],
    now = 0,
    city = null;
  Object.assign(globalThis, fakePage(), {
    ...{
      performance,
      Worker: HereWorker,
      devicePixelRatio: 1,
      requestAnimationFrame: work => frames.push(work),
      cancelAnimationFrame() {},
    },
  });
  const said = t.mock.method(console, 'warn', () => {}).mock,
    quarter = planQuarter({ seed: 5 }),
    streets = quarter.pieces.filter(({ kind }) => kind === 'fittings').length,
    [square] = buildNearAndFar([{ kind: 'bicycles', x: 0, z: 12, ax: 1, az: 0, pick: 0.4, count: 6, parked: 1 }], { heightAt: () => 0 }),
    bicycles = nearFarMesh(square, new MeshBasicMaterial()),
    world = await createWorld({
      ...{ name: 'A town', title: false, land: { size: 1200 }, houses: 2, people: { count: 4, createCrowds: crowdsOf() } },
      start: { x: 0, z: 20, look: [0, -80] },
      roads: [{ name: 'The lane', line: [[-300, 260], [-200, 260]] }], // prettier-ignore
      ...{ context: () => contextOf(), sky: () => skyOf(), picture: false }, // (there is no card here)
      ...{ stuffs: false, trees: false, grass: false }, // which would be nearly all of the time it takes
      build(made) {
        city = standCityQuarter({ world: made, quarter });
        made.worldGroup.add(bicycles);
      },
      onFrame: () => city.update(),
    });
  t.after(() => world.dispose());
  world.comers.follow(0, world.camera.position);
  const first = world.comers.near();
  assert.ok(first.length > 10 && first.every(({ stands }) => stands), 'what is near the first view stands as the world opens');
  world.visitor.begin(true);
  async function stay(x, z, count) {
    for (let i = 0; i < count; i++) {
      Object.assign(world.visitor.player, { x, y: 2, z });
      now += FRAME;
      frames.splice(0).forEach(work => work(now));
      await new Promise(resolve => setTimeout(resolve, 2));
    }
    const near = world.comers.near();
    return { near: near.length, standing: near.filter(({ stands }) => stands).length, bicycles: bicycles.children.length };
  }
  const none = { near: 0, standing: 0, bicycles: 0 },
    outOfTown = [530, 590];
  assert.ok(streets > 20);
  assert.deepEqual(await stay(...outOfTown, SETTLED), none);
  const within = await stay(0, 0, 200);
  assert.ok(within.near > streets / 2);
  assert.deepEqual({ ...within, standing: within.near }, within, 'all that is near stands');
  assert.equal(within.bicycles, 1);
  assert.deepEqual(await stay(...outOfTown, SETTLED), none);
  const back = await stay(0, 0, 2);
  assert.equal(back.near, within.near);
  assert.ok(back.standing < back.near / 4, `${back.standing} of ${back.near} had been kept`);
  assert.deepEqual(
    said.calls.map(({ arguments: [words] }) => words).filter(words => words.startsWith('pool:')),
    [],
    "the engine's own worker does it all",
  );
});
