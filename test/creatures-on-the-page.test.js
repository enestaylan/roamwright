import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { GB as GeometryBuilder } from '../geometry/builder/builder.js';
import { mulberry32 } from '../math/numbers/random.js';
import { castWork } from '../rendering/animals/animal-cattle-cast.js';
import { stillHorses } from '../rendering/animals/animal-horse-still.js';
import { HORSE_HERD, createHerdSkins } from '../rendering/animals/crowd-herd.js';
import { createLivestockCache } from '../rendering/animals/farm-livestock.js';
import { canineStrideSteps } from '../rendering/animals/flier-carpet.js';
import { createTroopMounts } from '../rendering/people/troop-mounts.js';
import { overFrames } from '../runtime/frames/in-steps.js';
import { createKindList } from '../runtime/kinds/kinds.js';
import { attachWorker } from '../runtime/workers/worker.js';

// A set raised while the visitor looks on may hold no frame longer than this, whatever creature it asks for and though nobody made one of
// its kind before, on a page that has no workers to give the work to.
const HELD_MS = 40;

const turn = () => new Promise(resolve => setImmediate(resolve));
// What this thread has worked, in milliseconds: not what it waited while the machine ran other programs.
const worked = () => {
  const { user, system } = process.threadCpuUsage();
  return (user + system) / 1000;
};
/** The longest the thread was held, in milliseconds, while what `ask` promises was made. */
async function held(ask) {
  let longest = 0,
    going = true,
    last = worked();
  const look = () => {
    const now = worked();
    longest = Math.max(longest, now - last);
    last = now;
  };
  const asked = Promise.resolve(ask()).finally(() => (going = false));
  do {
    look();
    await turn();
  } while (going);
  look();
  await asked;
  return longest;
}
// a world of its own each time, so that nothing made for another is found ready
const world = () => ({ kinds: createKindList() });

const HERD = { speed: 1.3, moments: 8, levels: HORSE_HERD.levels, rests: HORSE_HERD.rests };
const herd = async (build, coat, kind) => {
  const skins = createHerdSkins({ animals: world() }),
    look = skins.herdLook(build, coat, kind);
  assert.equal(skins.herdPoses(look), null, 'a herd not cast yet is not drawn');
  await skins.herdsCast();
  assert.ok(skins.herdPoses(look)?.length > 0);
};
const ASKED = {
  'a standing and a fallen horse': async () => {
    const horses = await stillHorses({ options: world() }),
      camp = new GeometryBuilder(),
      R = mulberry32(3);
    await turn();
    horses.standing(camp, 0, 0, 0, 0, [0.3, 0.2, 0.12], R);
    horses.fallen(camp, 3, 0, 0, 1, [0.4, 0.4, 0.41], R);
    assert.ok(camp.count > 9000);
  },
  'a herd of horses': () => herd('horse', 0x6a4630, HERD),
  'a herd of cattle': () => herd('cow', null),
  'a pack of dogs': () =>
    herd('cur', 'streetDog', { look: { kind: 'hound', breed: 'streetDog', h: 1, c1: 0xc8b090, c2: 0x8a7050 }, rests: ['sniff', 'lie'] }),
  'a flock of hens': () => herd('hen', null, { rests: ['peck', 'settle'] }),
  'a troop, mounted, with its ox teams': async () => {
    const mounts = createTroopMounts({ animals: world() });
    await mounts.orderBeasts();
    mounts.makeMounts(new THREE.Group(), 4);
  },
  'a fallen ox': () => createLivestockCache({ animals: world() }).cattleGeometry(false, 2, 'ox', true),
  'a tide of rats': () => overFrames(canineStrideSteps({ look: { breed: 'streetDog' }, material: null, options: world() })),
};

for (const [what, ask] of Object.entries(ASKED))
  test(`a set that asks for ${what} gives the page its frames back`, async () => {
    let least = Infinity; // the best of three: the first runs the code before it is compiled
    for (let i = 0; i < 3 && least > HELD_MS; i++) least = Math.min(least, await held(ask));
    assert.ok(least <= HELD_MS, `the page was held for ${least.toFixed(0)} ms, not ${HELD_MS} at most`);
  });

test('a worker casts beasts of one build again and again, though it gives each answer away', async () => {
  const { port1: page, port2: worker } = new MessageChannel(),
    options = world();
  attachWorker({ port: worker, jobs: { beasts: spec => castWork(spec, options) } });
  try {
    for (const casts of [
      [
        [true, true],
        [false, true],
      ],
      [[true, true]],
    ]) {
      const answered = new Promise(resolve => (page.onmessage = ({ data }) => data.isUp || resolve(data)));
      page.postMessage({ job: 'beasts', input: { build: 'sheep', casts } });
      const { result, error } = await answered;
      assert.equal(error, undefined);
      assert.equal(result.length, casts.length);
      for (const { position, color } of result) assert.equal(color.length, position.length);
    }
  } finally {
    page.close();
  }
});
