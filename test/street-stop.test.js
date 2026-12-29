import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { planQuarter } from '../geometry/towns/city-quarter.js';
import { STOP_FORM, buildStop, stopPlaces } from '../geometry/towns/street-stop.js';
import { quarterRounds, roundStops } from '../motion/towns/street-rounds.js';
import { streetLanes } from '../motion/towns/street-lanes.js';
import { createSignals } from '../motion/towns/signal-phases.js';
import { createStreetWalkers } from '../motion/towns/street-walkers.js';

function built(form) {
  const faces = new CityFaces();
  faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
  buildStop(faces, form);
  const { position } = faces.parts(),
    low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < position.length; i++) {
    low[i % 3] = Math.min(low[i % 3], position[i]);
    high[i % 3] = Math.max(high[i % 3], position[i]);
  }
  return { faces: faces.faces, low, high };
}

test('a stop stands on the pavement, as long as it is told, and is a post alone where there is no room', () => {
  for (const form of [{}, { long: 3, back: 'boards', roof: 'arched', poster: false }, { long: 6, back: null, bench: false }]) {
    const { low, high } = built(form),
      { long, deep } = { ...STOP_FORM, ...form };
    assert.ok(Math.abs(low[1]) < 0.01, `its foot is at ${low[1]}`);
    assert.ok(high[0] - low[0] > long && high[0] - low[0] < long + 0.8, `${high[0] - low[0]} m long, told ${long}`);
    assert.ok(high[2] - low[2] < deep + 0.4);
  }
  const post = built({ long: 0 });
  assert.ok(post.high[0] - post.low[0] < 0.2 && post.high[1] > 2.5);
});

test('its roof has the colour it is told, and it stands without its post where it is told so', () => {
  const coloursOf = form => {
      const faces = new CityFaces();
      faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
      buildStop(faces, form);
      const { paint } = faces.parts();
      return new Set(Array.from({ length: paint.length / 4 }, (_, i) => paint.slice(i * 4, i * 4 + 3).join()));
    },
    plain = coloursOf({}),
    covered = coloursOf({ cover: [1, 0, 0] });
  assert.ok([...covered].some(colour => !plain.has(colour)));
  assert.ok(built({ post: false }).faces < built({}).faces);
});

test('who waits has a seat or a place of their own under the roof or by it', () => {
  const { sits, stands } = stopPlaces();
  assert.ok(sits.length > 2 && stands.length > 4);
  for (const places of [sits, stands])
    places.forEach(([u, out], i) => {
      assert.ok(Math.abs(out) < STOP_FORM.deep / 2, 'nobody waits in the road');
      if (i) assert.ok(u - places[i - 1][0] >= 0.59, 'they do not stand in one another');
    });
  assert.equal(stopPlaces({ bench: false }).sits.length, 0);
});

test('a town has a stop wherever its trams and buses halt, with nothing else in its place and people waiting at it', () => {
  const { plan, fittings, heightAt } = planQuarter({ seed: 7, stands: roundStops }),
    stops = fittings.items.filter(({ kind }) => kind === 'stop'),
    halts = new Set(quarterRounds(plan, streetLanes(plan)).flatMap(({ stops: at }) => [...at.keys()]));
  assert.equal(stops.length, new Set([...halts]).size);
  for (const stop of stops)
    for (const other of fittings.items)
      assert.ok(other === stop || Math.hypot(other.x - stop.x, other.z - stop.z) > STOP_FORM.long / 2, `a ${other.kind} stands in a stop`);
  const lamps = items => items.filter(({ kind }) => kind === 'lamp' || kind === 'lantern').length;
  assert.equal(lamps(fittings.items), lamps(planQuarter({ seed: 7 }).fittings.items), 'the lamps make way, and none is lost');
  const walkersWith = waiting =>
      createStreetWalkers({ plan, heightAt, signals: createSignals(plan), items: stops, count: 10, talking: 0, waiting }).figures.slice(10),
    waits = walkersWith(1);
  assert.equal(walkersWith(0).length, 0);
  assert.ok(waits.length > stops.length * 6);
  for (const { ax, az } of waits) assert.ok(stops.some(({ x, z }) => Math.hypot(ax - x, az - z) < 3.6));
});
