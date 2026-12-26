// Journeys to a point of a land and to a named place, on a world that only writes down what is asked of it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createLandTravel } from '../runtime/visitor/land-travel.js';
import { createPlaceTravel } from '../runtime/visitor/place-travel.js';

function havenOn({ built = ['north'], mode = 'play', crossed = null, framed = { changed: false } } = {}) {
  const seen = [],
    say =
      name =>
      (...given) =>
        void seen.push([name, ...given]),
    page = { mode, fly: false },
    spaces = {
      north: { id: 'north', flyable: true, ground: () => 5 },
      cellar: { id: 'cellar', origin: { x: 100, z: 0 }, ground: () => 0 },
    },
    isBuilt = id => built.includes(id);
  let told = Promise.resolve();
  async function journey({ name, steps, arrived, count, lifts = true }) {
    seen.push(['journey', name, steps.map(([line]) => line), count ?? steps.length, lifts]);
    for (const [, work] of steps) await work();
    const line = typeof arrived === 'function' ? arrived() : arrived;
    if (line) seen.push(['said', line]);
  }
  const land = createLandTravel({
    page,
    lands: { spaces, first: 'north', isBuilt, ensure: say('ensure'), enter: say('enter') },
    notes: { take: () => crossed, note: say('note'), arrive: say('arrive') },
    stand: { eyeAt: () => ({ x: 0, y: 6, z: 0 }), face: say('face'), fly: say('fly'), view: () => framed },
    journey: given => (told = journey(given)),
    stage: async ({ prepare, place }) => (prepare.forEach(work => work()), place()),
    prepare: () => [say('prepare')],
    wayBack: { from: () => 'here', offer: say('way back') },
    markerAt: (id, x) => (x === 11 ? { x: 11, z: 20 } : undefined),
    onCross: say('cross'),
    onChoose: say('choose'),
  });
  const place = createPlaceTravel({
    ...{ page, spaces, isBuilt, land },
    current: () => spaces.north,
    ensure: say('ensure'),
    pageOf: id => id,
    pathOf: ({ id }) => `place/${id}`,
    first: 'north',
    beside: 9,
    isInside: ({ off }) => !!off,
    view: () => null,
    journey: given => (told = journey(given)),
    stand: { stand: say('stand'), spotOf: () => ({ x: 1, y: 2, z: 3, yaw: 0 }), fly: say('fly') },
    enter: async (id, { stand }) => (seen.push(['go in', id]), stand()),
    show: say('show'),
    kinds: { boat: ({ id }) => seen.push(['aboard', id]) },
    onChoose: say('choose'),
    onCross: say('cross'),
  });
  return { ...land, ...place, seen, names: () => seen.map(([name]) => name), done: () => told };
}
const TO = { x: 10, z: 20, lookX: 60, lookZ: 20, name: 'the mill' };

test('a journey makes ready, sets down and says so; its aim is done before the dark lifts', async () => {
  const haven = havenOn();
  haven.travel({ ...TO, aim: { kind: 'place', id: 'mill', fly: true } });
  await haven.done();
  assert.deepEqual(haven.names(), ['note', 'journey', 'ensure', 'prepare', 'enter', 'fly', 'face', 'arrive', 'way back', 'said']);
  assert.deepEqual(haven.seen.at(-1), ['said', 'You arrive at the mill.']);
});

test('a journey beside a marker is stepped back until it is well seen', async () => {
  const haven = havenOn({ framed: { changed: true, x: 14, y: 7, z: 24, pitch: -0.1, flying: false } });
  haven.travel({ ...TO, lookX: 11 });
  await haven.done();
  assert.deepEqual(haven.seen.find(([name]) => name === 'face')[1], { x: 14, z: 24, lookX: 11, lookZ: 20, up: { y: 7, pitch: -0.1 } });
});

test('one that crosses says so first, and is taken up with what it carried', async () => {
  const haven = havenOn({ built: [], crossed: { from: 'there', aim: { kind: 'place', id: 'mill' }, up: 4, fly: true } });
  haven.travel(TO);
  await haven.done();
  assert.deepEqual(haven.seen.find(([name]) => name === 'cross').slice(1), ['Travelling to the mill', 'north']);
  assert.deepEqual(haven.seen.find(([name]) => name === 'face')[1].up, 4);
  assert.deepEqual(
    haven.seen.find(([name]) => name === 'way back'),
    ['way back', 'there', 'north'],
  );
});

test('over the title a land is raised for the journey, and nothing else is begun', () => {
  const haven = havenOn({ mode: 'choosing' });
  haven.travel(TO);
  haven.travelTo({ id: 'mill', name: 'The mill', x: 10, z: 20 });
  assert.deepEqual(haven.names(), ['choose', 'ensure', 'choose', 'ensure']);
  assert.deepEqual(haven.seen[3][2], { kind: 'path', path: 'place/mill' });
});

test('a place is gone to by where it stands: beside it, into its space, over a crossing, or by its kind', async () => {
  const beside = havenOn();
  beside.travelTo({ id: 'mill', name: 'the mill', x: 10, z: 20 }, 'city');
  await beside.done();
  assert.deepEqual(beside.seen.find(([name]) => name === 'face')[1], { x: 19, z: 29, lookX: 10, lookZ: 20, up: 0 });
  assert.deepEqual(beside.seen.find(([name]) => name === 'arrive')[1], { kind: 'city', id: 'mill' });

  const inside = havenOn(),
    cask = { id: 'cask', name: 'the cask', space: 'cellar', off: [2, 3] };
  inside.travelTo(cask);
  await inside.done();
  assert.deepEqual(inside.names(), ['journey', 'ensure', 'go in', 'stand', 'show']);
  assert.deepEqual(inside.seen.at(-1), ['show', cask, { at: { x: 102, z: 3 }, hasArrived: true }]);

  const away = havenOn();
  away.travelTo({ id: 'quay', name: 'the quay', land: 'south', x: 1, z: 1 });
  await away.done();
  assert.deepEqual(away.seen.slice(0, 2), [
    ['cross', 'Crossing to the quay', 'south'],
    ['journey', 'the quay', ['Crossing to the quay'], 2, false],
  ]);

  const boat = havenOn();
  boat.travelTo({ id: 'gull', name: 'the Gull', kind: 'boat', x: 1, z: 1 });
  assert.deepEqual(boat.seen, [['aboard', 'gull']]);
});
