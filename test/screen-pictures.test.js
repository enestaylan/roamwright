import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { screenHorseJobs } from '../geometry/animals/screen-horse-jobs.js';
import { screenActorJobs } from '../geometry/people/screen-actor-jobs.js';
import { createScreenCast } from '../rendering/light/screen-cast.js';
import { CAST_SHEET } from '../rendering/light/screen-cast-sheet.js';
import { SCREEN_SHOTS, SCREEN_SIDES, screenPictures } from '../rendering/light/screen-pictures.js';

const take = (name, filmed) => ({
  ...{ object: new THREE.Group(), from: [0, 1, 4], at: [0, 1, 0], high: 2 },
  update: () => filmed.push(name),
});

// A card that draws nothing and keeps what it is told.
function noCard() {
  const told = { target: 'the page', clears: true, alpha: 0.5 };
  return {
    ...{ told, xr: { enabled: true } },
    getRenderTarget: () => told.target,
    setRenderTarget: target => (told.target = target),
    getClearAlpha: () => told.alpha,
    getClearColor: into => into,
    setClearColor: (_colour, alpha) => (told.alpha = alpha),
    clear() {},
    render() {},
    get autoClear() {
      return told.clears;
    },
    set autoClear(to) {
      told.clears = to;
    },
  };
}

test('all are filmed at first, then some by turns, faces half as often as who moves', () => {
  const filmed = [],
    renderer = noCard(),
    cast = createScreenCast(
      { faces: [take('face', filmed)], figures: [take('dancer', filmed)], things: [take('horse', filmed)] },
      { pixels: 8, each: 1 },
    );
  assert.deepEqual(cast.counts, [1, 1, 1]);
  cast.update(renderer, 0);
  assert.deepEqual([...filmed].sort(), ['dancer', 'face', 'horse']);
  filmed.length = 0;
  for (let i = 0; i < 50; i++) cast.update(renderer, i / 60);
  const times = name => filmed.filter(other => other === name).length;
  assert.deepEqual([times('face'), times('dancer'), times('horse')], [10, 20, 20]);
  // the page is drawn on as before
  assert.deepEqual(renderer.told, { target: 'the page', clears: true, alpha: 0.5 });
  assert.equal(renderer.xr.enabled, true);
  cast.dispose();
});

test('who is filmed stays where they were in their own world', () => {
  const home = new THREE.Group(),
    one = take('one', []);
  home.add(one.object);
  const cast = createScreenCast({ figures: [one] }, { pixels: 8 });
  cast.update(noCard(), 0);
  assert.equal(one.object.parent, home);
  cast.dispose();
});

test('a sheet takes no more than it has room for', () => {
  const room = CAST_SHEET.columns * CAST_SHEET.rows,
    many = count => Array.from({ length: count }, () => take('one', []));
  createScreenCast({ things: many(room) }, { pixels: 8 }).dispose();
  assert.throws(() => createScreenCast({ faces: many(1), things: many(room) }, { pixels: 8 }), /There is room for 12/);
});

test('every picture has a name of its own, a place among the bits of the table and a branch that draws it', () => {
  assert.equal(new Set(SCREEN_SHOTS).size, SCREEN_SHOTS.length);
  assert.ok(SCREEN_SHOTS.length <= 24); // a float keeps no more bits
  const drawn = new Set([...screenPictures.matchAll(/kind == (\d+)/g)].map(([, kind]) => Number(kind)));
  assert.deepEqual(
    SCREEN_SHOTS.map((_, i) => i).filter(i => !drawn.has(i)).length <= 1, // the last is what is left over
    true,
  );
  assert.ok(screenPictures.includes(`i < ${SCREEN_SIDES}`));
});

test('workers build a person and a horse for a screen, each near by and from afar', () => {
  const corners = body => {
    const found = [];
    JSON.stringify(body, (key, value) => {
      if (ArrayBuffer.isView(value)) found.push(value.length);
      return ArrayBuffer.isView(value) ? null : value;
    });
    return found.reduce((sum, length) => sum + length, 0);
  };
  const [far, near] = screenActorJobs()['screen person']({ look: { person: {}, wears: [] }, seed: 3 }),
    [close, away] = screenHorseJobs()['screen horse']({ hex: 0x5a3420 });
  assert.ok(corners(near) > corners(far) && corners(far) > 0);
  assert.ok(corners(close) > corners(away) && corners(away) > 0);
});
