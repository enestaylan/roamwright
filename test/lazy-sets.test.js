import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bindSceneOnlySet,
  createBreather,
  createBuildVeil,
  createLazySets,
  createSceneOnlyHost,
  RAISE_SLICE_MS,
  raiseSliceMs,
} from '../runtime/loading/lazy-sets.js';

test('a set is fetched and built once, after the sets it needs, and only when asked for', async () => {
  const order = [],
    loads = [];
  const sets = createLazySets({
    build: async (id, builder) => {
      await builder();
      order.push(id);
    },
  });
  const set = (id, needs = []) => ({
    x: 0,
    z: 0,
    range: 50,
    needs,
    load: async () => {
      loads.push(id);
      return async () => {};
    },
  });
  sets.declare('place', set('place'));
  sets.declare('camp', set('camp', ['place']));
  sets.declare('far', { ...set('far'), x: 1000 });
  assert.equal(sets.stands('camp'), false);
  assert.equal(sets.stands('never declared'), true);
  assert.equal(loads.length, 0, 'nothing is fetched until someone asks');
  const [first, second] = await Promise.all([sets.raise('camp'), sets.raise('camp')]);
  assert.equal(first && second, true);
  assert.deepEqual(order, ['place', 'camp']);
  assert.deepEqual(loads.sort(), ['camp', 'place']);
  assert.equal(sets.stands('camp') && sets.stands('place'), true);
  assert.equal(await sets.raise('camp'), true, 'a set that stands is not built again');
  assert.deepEqual(order, ['place', 'camp']);
  assert.deepEqual(
    sets.declared().map(s => s.id),
    ['far'],
  );
});

test('settled waits for every set being raised, failed ones included, and is kept at once when none is', async () => {
  const releases = [];
  const sets = createLazySets({ build: () => new Promise((resolve, reject) => releases.push({ resolve, reject })) });
  const at = x => ({ x, z: 0, range: 40, load: async () => () => {} });
  sets.declare('camp', at(0));
  sets.declare('ruin', at(5));
  await sets.settled();
  const camp = sets.raise('camp'),
    ruin = sets.raise('ruin').catch(() => 'failed');
  let done = false;
  const settled = sets.settled().then(() => (done = true));
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(releases.length, 2);
  releases[0].resolve();
  await camp;
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(done, false, 'one set still rising');
  releases[1].reject(new Error('builder failed'));
  await settled;
  assert.equal(await ruin, 'failed');
  assert.equal(done, true);
});

test('a set whose builder fails stops no other set from rising, and is built again only when asked for', async () => {
  const built = [];
  let broken = true;
  const sets = createLazySets({
    build: async id => {
      built.push(id);
      if (id === 'ruin' && broken) throw new Error('builder failed');
    },
  });
  sets.declare('ruin', { x: 0, z: 0, range: 40, load: async () => () => {} });
  sets.declare('camp', { x: 5, z: 0, range: 40, load: async () => () => {} });
  await assert.rejects(sets.raise('ruin'), /builder failed/);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(sets.stands('ruin'), false);
  sets.raiseNearest(0, 0);
  await sets.settled();
  assert.deepEqual(built, ['ruin', 'camp'], 'the next set rises, not the broken one again');
  broken = false;
  assert.equal(await sets.raise('ruin'), true);
  assert.equal(sets.stands('ruin'), true);
});

test('sets within reach are raised, the nearest one at a time as a visitor comes near', async () => {
  const built = [];
  let release;
  const sets = createLazySets({
    build: (id, builder) =>
      new Promise(resolve => {
        built.push(id);
        release = resolve;
        builder();
      }),
  });
  const at = (x, range) => ({ x, z: 0, range, load: async () => () => {} });
  sets.declare('near', at(10, 40));
  sets.declare('nearer', at(4, 40));
  sets.declare('far', at(500, 40));
  sets.raiseNearest(0, 0);
  sets.raiseNearest(0, 0);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(built, ['nearer'], 'one at a time, the nearest first');
  release();
  await sets.raise('nearer');
  sets.raiseNearest(0, 0);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(built, ['nearer', 'near']);
  release();
  await sets.raise('near');
  const within = sets.raiseWithin(490, 0);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(built, ['nearer', 'near', 'far']);
  release();
  assert.deepEqual(await within, [true]);
});

test('a set whose builder cannot be fetched is told once and asked for again the next time', async () => {
  const told = [];
  let online = false;
  const sets = createLazySets({ build: async () => {}, unfetched: id => told.push(id) });
  const load = () => (online ? Promise.resolve(() => {}) : Promise.reject(new Error('offline')));
  sets.declare('place', { x: 0, z: 0, range: 10, load });
  sets.declare('camp', { x: 0, z: 0, range: 10, load, needs: ['place'] });
  assert.equal(await sets.raise('camp'), false);
  assert.deepEqual(told, ['camp'], 'the needed set fails quietly: its asker tells');
  assert.equal(sets.stands('camp'), false);
  online = true;
  assert.equal(await sets.raise('camp'), true);
  assert.equal(sets.stands('camp') && sets.stands('place'), true);
});

test('a breather gives a frame back only after its budget of building, and never behind a loading bar', async () => {
  let now = 0,
    frames = 0,
    bar = true;
  const breathe = createBreather({ budgetMs: 6, behindBar: () => bar, yieldFrame: async () => void frames++, clock: () => now });
  now = 50;
  await breathe();
  assert.equal(frames, 0, 'behind the bar nothing is given back');
  bar = false;
  await breathe();
  assert.equal(frames, 1);
  now = 53;
  await breathe();
  assert.equal(frames, 1, 'within the budget it goes on');
  now = 57;
  await breathe();
  assert.equal(frames, 2);
});

test('a set raise is sliced by the device: a phone gets the smaller slice, a desk the larger', async () => {
  assert.equal(raiseSliceMs({ aim: 'performance' }), RAISE_SLICE_MS.performance);
  assert.equal(raiseSliceMs({ aim: 'quality' }), RAISE_SLICE_MS.quality);
  assert.equal(raiseSliceMs(), RAISE_SLICE_MS.quality, 'a world that tells no device is sliced as a desk');
  assert.ok(RAISE_SLICE_MS.performance < RAISE_SLICE_MS.quality);
  let now = 0,
    frames = 0;
  const breather = device => createBreather({ device, yieldFrame: async () => void frames++, clock: () => now });
  const phone = breather({ aim: 'performance' }),
    desk = breather({ aim: 'quality' });
  now = RAISE_SLICE_MS.performance;
  await desk();
  assert.equal(frames, 0, "the desk's slice is not spent yet");
  await phone();
  assert.equal(frames, 1, "the phone's is");
});

test('a step whose last of its kind would not fit in what is left of the slice waits for the next frame', async () => {
  let now = 0,
    frames = 0;
  const breathe = createBreather({ budgetMs: 6, yieldFrame: async () => void frames++, clock: () => now });
  const step = ms => () => (now += ms);
  await breathe.step('commit', step(4)); // the first of its kind, at the frame's start: run, and timed
  assert.equal(frames, 0);
  await breathe.step('commit', step(4)); // 4 ms spent, 4 more would pass 6: the next frame
  assert.equal(frames, 1);
  await breathe.step('plan', step(1)); // 4 spent, 1 more fits
  assert.equal(frames, 1);
  await breathe.step('plan', step(1)); // 5 spent, 1 more fits exactly
  assert.equal(frames, 1);
  await breathe.step('plan', step(1)); // the slice is spent
  assert.equal(frames, 2);
  await breathe.step('big', step(20)); // the first of its kind, too big for any slice: run, never put off for ever
  assert.equal(frames, 2);
  await breathe.step('big', step(20)); // after it the slice is spent: the next frame, then run alone
  assert.equal(frames, 3);
  assert.equal(await breathe.step('plan', () => 'its result'), 'its result');
});

test('behind a bar nothing is given back, behind a closed curtain only after a long slice, and steps that upload get a frame each', async () => {
  let now = 0,
    frames = 0,
    bar = true,
    curtain = false;
  const breathe = createBreather({
    device: { aim: 'performance' },
    behindBar: () => bar,
    unseen: () => curtain,
    yieldFrame: async () => void frames++,
    clock: () => now,
  });
  now = 100;
  await breathe();
  await breathe.uploaded();
  assert.equal(frames, 0, 'behind the bar no frame is given back, not even after an upload');
  bar = false;
  curtain = true;
  await breathe(); // 100 ms since the breather began: past even the long slice
  assert.equal(frames, 1);
  now += RAISE_SLICE_MS.unseen - 1;
  await breathe();
  await breathe.uploaded();
  assert.equal(frames, 1, 'behind the curtain the long slice holds, uploads too: no frame would send them');
  now += 1;
  await breathe.uploaded();
  assert.equal(frames, 2, 'past the long slice a frame is given back');
  curtain = false;
  await breathe.uploaded();
  await breathe.uploaded();
  assert.equal(frames, 4, 'while frames are drawn, each step that uploads is followed by a frame of its own');
});

test('raiseWithin prefetches due sets in parallel and builds them one at a time, nearest first', async () => {
  const fetched = [],
    started = [],
    finished = [];
  let inFlight = 0,
    maxConcurrent = 0;
  const sets = createLazySets({
    build: async (id, builder) => {
      started.push(id);
      inFlight++;
      maxConcurrent = Math.max(maxConcurrent, inFlight);
      await builder();
      await new Promise(resolve => setTimeout(resolve, 5));
      inFlight--;
      finished.push(id);
    },
  });
  const make = (id, x) => ({
    x,
    z: 0,
    range: 100,
    load: async () => {
      fetched.push(id);
      return async () => {};
    },
  });
  sets.declare('farther', make('farther', 50));
  sets.declare('closest', make('closest', 10));
  sets.declare('middle', make('middle', 30));
  const res = await sets.raiseWithin(0, 0);
  assert.deepEqual(res, [true, true, true]);
  assert.equal(fetched.length, 3);
  assert.deepEqual(started, ['closest', 'middle', 'farther']);
  assert.deepEqual(finished, ['closest', 'middle', 'farther']);
  assert.equal(maxConcurrent, 1, 'never builds two sets concurrently');
});

test('bindSceneOnlySet and createSceneOnlyHost toggle visibility on exact cues and hide on scene end', () => {
  const listeners = new Map();
  const on = (event, fn) => {
    if (!listeners.has(event)) listeners.set(event, []);
    listeners.get(event).push(fn);
  };
  const emit = (event, payload) => {
    for (const fn of listeners.get(event) ?? []) fn(payload);
  };

  const events = [];
  const children = [];
  const land = {
    id: 'coast',
    group: { add: g => children.push(g) },
    ground: (x, z) => x * 0.1 + z * 0.2,
    origin: { x: 40, z: -7 },
    ticks: [],
  };
  const host = createSceneOnlyHost({
    id: 'harbourDrop',
    land,
    createGroup: () => ({ name: '', visible: true }),
    on,
    onShow: () => events.push('show'),
    onHide: () => events.push('hide'),
  });

  assert.equal(children.length, 1);
  assert.equal(host.group.name, 'harbourDrop');
  assert.equal(host.group.visible, false, 'hidden while its set is built: nothing is drawn before it is warmed');
  assert.equal(host.space.id, 'coast');
  assert.equal(host.space.ground(10, 5), 2);
  assert.equal(host.space.ticks, land.ticks);
  assert.equal(host.space.origin, land.origin, 'a set placed from the origin stands on its land');

  host.ready();
  assert.equal(host.group.visible, false, 'ready hides the freshly built set');

  // Length-5 child troop cue must not toggle the set group
  emit('scene:cue', [5, 'cue', 'harbourDrop', 'show', 'squadA']);
  assert.equal(host.group.visible, false);

  // Length-4 show cue reveals the set and invokes onShow
  emit('scene:cue', [0, 'cue', 'harbourDrop', 'show']);
  assert.equal(host.group.visible, true);
  assert.deepEqual(events, ['show']);

  // Length-5 child hide cue leaves the set visible
  emit('scene:cue', [12, 'cue', 'harbourDrop', 'hide', 'squadA']);
  assert.equal(host.group.visible, true);

  // Explicit length-4 hide cue hides it
  emit('scene:cue', [20, 'cue', 'harbourDrop', 'hide']);
  assert.equal(host.group.visible, false);
  assert.deepEqual(events, ['show', 'hide']);

  // Show again, then scene:end hides it
  emit('scene:cue', [22, 'cue', 'harbourDrop', 'show']);
  assert.equal(host.group.visible, true);
  emit('scene:end');
  assert.equal(host.group.visible, false);
  assert.deepEqual(events, ['show', 'hide', 'show', 'hide']);

  // Standalone bindSceneOnlySet with custom cueId
  const extraGroup = { visible: false };
  bindSceneOnlySet({ cueId: 'raidSet', group: extraGroup, on });
  emit('scene:cue', [0, 'cue', 'raidSet', 'show']);
  assert.equal(extraGroup.visible, true);
  emit('scene:end');
  assert.equal(extraGroup.visible, false);
});

test('a build veil hides what a builder adds at each breath and shows it again when lifted', async () => {
  const before = { visible: true },
    parent = { children: [before] };
  let breaths = 0;
  const seenAtBreath = [];
  const veil = createBuildVeil(parent, async () => {
    breaths++;
    seenAtBreath.push(parent.children.map(c => c.visible));
  });
  const shown = { visible: true },
    hiddenByBuilder = { visible: false };
  parent.children.push(shown, hiddenByBuilder);
  await veil.breathe();
  // what stood before is untouched; the new mesh is hidden while the frame is given back; one added hidden stays as it was
  assert.deepEqual(seenAtBreath[0], [true, false, false]);
  const late = { visible: true };
  parent.children.push(late);
  await veil.breathe();
  assert.deepEqual(seenAtBreath[1], [true, false, false, false]);
  assert.equal(breaths, 2);
  veil.lift();
  assert.deepEqual(
    parent.children.map(c => c.visible),
    [true, true, false, true],
  );
  // after the lift its breaths only wait: what a builder adds later (a camp raised at its chapter) is never hidden
  const after = { visible: true };
  parent.children.push(after);
  await veil.breathe();
  assert.equal(breaths, 3);
  assert.equal(after.visible, true);
  assert.deepEqual(seenAtBreath[2], [true, true, false, true, true]);
});

test('a breath between which nothing was added goes only through what the builder made', async () => {
  let asked = 0;
  const child = shown => ({
      get visible() {
        asked++;
        return shown;
      },
      set visible(value) {
        shown = value;
      },
    }),
    stood = Array.from({ length: 500 }, () => child(true)),
    parent = { children: [...stood] },
    veil = createBuildVeil(parent, async () => {}),
    made = child(true);
  parent.children.push(made);
  await veil.breathe();
  assert.equal(made.visible, false);
  made.visible = true; // the builder shows it again
  await veil.breathe();
  assert.equal(made.visible, false);
  // another takes the place of one that stood
  const other = child(true);
  parent.children.shift();
  parent.children.push(other);
  await veil.breathe();
  assert.equal(other.visible, false);
  assert.ok(asked < 12, `${asked} asked`);
});
