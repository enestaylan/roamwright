/** `createWorld`: a world from its data alone, each part off, by option and replaced, and what it says to a wrong option. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test, { afterEach, beforeEach } from 'node:test';
import * as THREE from 'three';
import { createNewcomers } from '../rendering/loading/newcomers.js';
import { treesInPlan } from '../rendering/world/world-trees.js';
import { createWorldLand } from '../rendering/world/world-land.js';
import { createWorld as makeWorld } from '../rendering/world/world.js';
import { openTitle } from '../rendering/pages/open-title.js';
import { PAGE_PARTS, WORLD_PARTS } from '../rendering/world/world-parts.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';
import { fakePage } from '../tools/fake-page.mjs';
import { contextOf, crowdsOf } from './world-around.js';

let drawn = 0,
  frames = [],
  body;
const crowds = [];
const context = () => contextOf(() => drawn++);
const createCrowds = crowdsOf(people => crowds.push(people));
const street = {
  name: 'The valley',
  seed: 7,
  roads: [{ name: 'The street', line: [[-50, 0], [50, 0]] }], // prettier-ignore
  houses: 10,
  trees: false,
  grass: false,
  places: [{ name: 'The western hill', x: -190, z: -30 }],
  context,
  sky: false,
  warm: false,
  workers: false,
  stuffs: false, // to paint walls and grow trees and grass is nearly all of a world's making: the first test has them
  people: { count: 20, createCrowds },
};
const small = { ...street, title: false, land: { size: 160 }, houses: 2, people: { count: 2, createCrowds } }; // quick to make, many times
const run = count => {
  for (let i = 0; i < count; i++) frames.splice(0).forEach(work => work(100 + 16 * i));
};

// A world goes on looking for what to send to the card until it is closed: one that a test leaves open would keep this file from ending.
const open = new Set();
async function createWorld(given) {
  const world = await makeWorld(given),
    { dispose } = world;
  open.add(world);
  world.dispose = () => {
    open.delete(world);
    dispose();
  };
  return world;
}
afterEach(() => {
  for (const world of open) world.dispose();
});

beforeEach(() => {
  const page = fakePage();
  body = page.document.body;
  drawn = 0;
  frames = [];
  crowds.length = 0;
  Object.assign(globalThis, page, { devicePixelRatio: 1, requestAnimationFrame: work => frames.push(work), cancelAnimationFrame() {} });
});

test('a street of ten houses and twenty people from its data alone', async () => {
  const world = await createWorld({ ...street, title: false, stuffs: undefined, trees: 0, grass: undefined });
  assert.equal(world.homes.length, 10);
  assert.ok(world.stuffs.materials, 'built of weathered stuffs');
  assert.equal(world.people.people.length, 20);
  assert.ok(
    world.homes.every(({ x, z, y }) => Math.abs(y + 0.15 - world.ground(x, z)) < 1.5),
    'each stands on the ground',
  );
  assert.equal(world.visitor.going(), 'fly');
  assert.equal(globalThis.ROAMWRIGHT.state.mode, 'title', 'a ready tool waits for the first picture');
  run(4);
  assert.equal(drawn, 3, 'the first frame marks the time, the others are drawn');
  assert.equal(globalThis.ROAMWRIGHT.state.mode, 'play');
  assert.equal(globalThis.ROAMWRIGHT.world, world);
  const { state, holdQuality, bench } = globalThis.ROAMWRIGHT;
  assert.equal(globalThis.ROAMWRIGHT.env, null, 'no sky, no hour');
  world.sky = { env: { time: 0.5, flow: true } };
  assert.equal(globalThis.ROAMWRIGHT.env.time, 0.5, 'a tool holds the hour');
  world.sky = null;
  holdQuality(true);
  holdQuality(false);
  state.measuring = true;
  run(3);
  assert.equal(drawn, 3, 'the page draws none while a tool measures');
  state.measuring = false;
  assert.equal(typeof (await bench(2)).ms, 'number');
  for (const part of ['map', 'search', 'controls', 'guide', 'buttons', 'sound']) assert.ok(world[part], part);
  await world.search.go(world.search.entries.find(({ name }) => name === 'The western hill'));
  assert.equal(world.visitor.going(), 'fly');
  world.dispose();
  assert.equal(globalThis.ROAMWRIGHT, undefined);
  assert.equal(world.worldGroup.children.length, 0);
});

const settled = () => new Promise(resolve => setTimeout(resolve, 5));

test('the title tells each step on its one bar and goes by itself once the first picture is there', async () => {
  const told = [],
    say = () => told.push(body.querySelector('.ld-bar span').textContent);
  const world = await createWorld({
    ...street,
    trees: 0,
    title: { sub: 'By the water' },
    async build(_, tell) {
      say();
      await tell('Raising the towers');
      say();
    },
  });
  say();
  assert.deepEqual(told, ['6 of 10 · Building the place', '6 of 10 · Raising the towers', '9 of 10 · Drawing the first picture']);
  assert.equal(body.querySelectorAll('.ld-bar').length, 1, 'and nothing else tells of it');
  assert.match(world.title.element.textContent, /The valleyBy the water/);
  assert.equal(world.canvas.getAttribute('aria-label'), 'The valley', 'the world is not drawn on the title');
  await settled();
  assert.equal(world.title.isOpen(), true, 'the title went before a picture');
  assert.equal(world.page.element.hidden, true);
  run(9);
  await settled();
  assert.equal(world.title.isOpen(), false);
  assert.equal(world.page.element.hidden, false);
  assert.equal(world.visitor.going(), 'fly');
  world.dispose();
});

test('the title tells the keys of the page’s corner, the world’s own among them, unless it has lines of its own', async () => {
  const linesOf = element => element.querySelectorAll('b').map(({ textContent }) => textContent),
    world = await createWorld({ ...street, title: {}, keys: [['R', 'rain', () => {}]] });
  assert.ok(linesOf(world.title.element).some(line => line.includes('R')));
  assert.deepEqual(linesOf(world.title.element), linesOf(world.guide.element));
  world.dispose();
  const own = await createWorld({ ...street, title: { hints: [['Any key', 'go on']] } });
  assert.deepEqual(linesOf(own.title.element), ['Any key']);
  own.dispose();
});

test('a world that goes on raising houses by its frames keeps its title until they stand', async () => {
  const world = await createWorld({
    ...street,
    title: {},
    build() {},
    onFrame: (_, { tellRaised }) =>
      tellRaised({ 'Raising the houses': Math.min(1, drawn / 6), 'Calling the people': Math.min(1, drawn / 12) }),
  });
  const bar = body.querySelector('.ld-bar'),
    full = () => 100 * parseFloat(bar.querySelector('i').style.transform.match(/scaleX\((.+)\)/)[1]);
  run(5);
  await settled();
  assert.match(bar.querySelector('span').textContent, /· Raising the houses$/);
  const early = full();
  run(4);
  await settled();
  assert.equal(world.title.isOpen(), true);
  assert.match(bar.querySelector('span').textContent, /· Calling the people$/, 'what comes next, in the same step');
  assert.ok(full() > early && full() < 100, `${early} to ${full()}`);
  run(9);
  await settled();
  assert.equal(world.title.isOpen(), false);
  assert.equal(full(), 100, 'the title goes with a full bar');
  assert.ok(world.took.settling >= 0);
  world.dispose();
});

test('only a skyline arrival needs the distant country, with the loop running behind the title', async () => {
  const sight = [0, 15, -2800],
    hill = { name: 'Hill', x: 5, z: 2, sight },
    well = { name: 'Well', x: 30, z: 6 },
    town = {
      ...small,
      title: {},
      places: [hill, well],
      views: [
        { name: 'street', eye: [0, 2, 14], look: [0, 0, 0] },
        { name: 'hill', place: hill.name, eye: [5, 20, 2], look: sight, level: 0 },
        { name: 'well', place: well.name, eye: [30, 2, 14], look: [30, 1, 6] },
      ],
    };
  function country() {
    let finish,
      visible = false;
    const ready = new Promise(resolve => (finish = resolve));
    return {
      build(world) {
        world.farLand = {
          group: new THREE.Group(),
          heightAt: () => null,
          stands: () => visible,
          beforeView: () => (visible ? null : ready),
        };
      },
      show() {
        visible = true;
        finish();
      },
    };
  }
  history.replaceState(null, '', '/town/location/hill/');
  const first = country(),
    world = await createWorld({ ...town, build: first.build });
  run(9);
  await settled();
  assert.ok(drawn > 0);
  assert.equal(world.title.isOpen(), true);
  let linked;
  const slope = world.farLand.group,
    trees = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  world.newcomers = createNewcomers({ root: slope, link: () => new Promise(resolve => (linked = resolve)) });
  slope.add(trees);
  first.show();
  await settled();
  assert.equal(world.title.isOpen(), true, 'the card has not drawn the country yet');
  run(9);
  await settled();
  assert.equal(trees.layers.test(world.camera.layers), false);
  assert.equal(world.title.isOpen(), true, 'the trees are still hidden by the shader queue');
  linked();
  await settled();
  run(12);
  await settled();
  assert.ok(trees.layers.test(world.camera.layers));
  run(15);
  await settled();
  assert.equal(world.title.isOpen(), false);
  world.newcomers.dispose();
  world.dispose();

  const alone = await createWorld(town);
  run(9);
  await settled();
  assert.equal(alone.title.isOpen(), false, 'a world without a separate country has nothing to wait for');
  alone.dispose();

  history.replaceState(null, '', '/town/');
  const second = country(),
    visit = await createWorld({ ...town, build: second.build });
  run(9);
  await settled();
  assert.equal(visit.title.isOpen(), false, 'the ordinary start is not held');
  visit.views.go('hill');
  assert.notEqual(visit.views.now()?.place, hill.name);
  visit.addresses.goTo(well);
  second.show();
  await settled();
  assert.equal(Math.round(visit.camera.position.x), 30, 'the new destination won');
  visit.addresses.goTo(hill);
  assert.equal(visit.views.now().place, hill.name);
  visit.dispose();

  history.replaceState(null, '', '/town/');
  const third = country(),
    reverse = await createWorld({ ...town, build: third.build });
  run(9);
  await settled();
  reverse.addresses.goTo(hill);
  assert.notEqual(reverse.views.now()?.place, hill.name);
  reverse.views.go('well');
  third.show();
  await settled();
  assert.equal(reverse.views.now().place, well.name, 'a key supersedes the map too');
  reverse.dispose();
});

test('a page that opens within a house keeps its title until the rooms stand that are seen from there', async () => {
  let come;
  const made = new Promise(resolve => (come = resolve)),
    world = await createWorld({
      ...{ ...street, title: {}, houses: 0, people: false },
      build({ comers, camera }) {
        const { x, y, z } = camera.position;
        comers.add([
          {
            ...{ x, y, z, radius: 9, reach: () => 60, isWithin: true, contains: () => true, make: () => made },
            stand: () => ({ show() {}, letGo() {} }),
          },
        ]);
      },
    });
  async function draw(times) {
    for (let i = 0; i < times; i++) {
      run(3); // (each at a time of its own)
      await settled();
    }
  }
  await draw(8);
  assert.equal(world.title.isOpen(), true);
  come(1);
  await draw(8);
  assert.equal(world.title.isOpen(), false);
  world.dispose();
});

test('a title that the page opened on is taken as it stands', async () => {
  const opened = openTitle({ name: 'Haven', opening: 'One moment' }, globalThis);
  assert.equal(opened.querySelector('.ld-bar span').textContent, 'One moment');
  const world = await createWorld({ ...small, title: {} });
  assert.equal(world.title.element, opened);
  assert.equal(body.querySelectorAll('.tt-page').length, 1);
  assert.equal(opened.querySelectorAll('.ld-bar').length, 1);
  world.dispose();
  assert.equal(opened.parentNode, null);
});

test('the search on the title opens over it, holds it, and leads there once the visitor is in', async () => {
  const world = await createWorld({
    ...street,
    places: [{ name: 'The well', x: 12, z: 6, called: 'Brunnen', aliases: ['Spring'] }],
    title: { waits: true },
  });
  run(9);
  const element = world.title.element,
    button = element.querySelector('.tt-search');
  button.click();
  await settled();
  assert.equal(world.search.isOpen(), true);
  assert.equal(world.search.box.box.parentNode, element.parentNode, 'over the title');
  const isIn = world.title.choose('Enter');
  await settled();
  assert.equal(button.hidden, false, 'it stays while the way is gone');
  assert.equal(world.title.isOpen(), true, 'nobody is taken from their search');
  const went = [];
  world.visitor.hover = ({ look }) => void went.push(look[0]);
  const well = world.search.entries.find(({ name }) => name === 'The well');
  assert.deepEqual(well.aliases, ['Brunnen', 'Spring']);
  void world.search.go(well);
  assert.deepEqual(went, [], 'not before the visitor is in');
  assert.equal(await isIn, true);
  await settled();
  assert.deepEqual(went, [12], 'before the well');
  world.dispose();
  const bare = await createWorld({ ...street, search: false, title: { waits: true } });
  assert.equal(bare.title.element.querySelector('.tt-search'), null);
  bare.dispose();
});

test('a world that cannot be made says so on its title, with a button that loads the page again', async t => {
  t.mock.method(console, 'error', () => {});
  const loads = [];
  globalThis.location.reload = () => loads.push('again');
  const broken = () => {
    throw new Error('no ground');
  };
  await assert.rejects(createWorld({ ...small, title: {}, build: broken }), /no ground/);
  await settled();
  const element = body.querySelector('.tt-page'),
    button = element.querySelectorAll('button').find(each => !each.hidden);
  assert.match(element.querySelector('.ld-bar').textContent, /could not be made/);
  assert.equal(button.textContent, 'Try again');
  button.click();
  assert.deepEqual(loads, ['again']);
});

test('behind a title that waits the world is made at once, draws a few frames and waits', async () => {
  const world = await createWorld({ ...street, title: { waits: true } });
  run(9);
  assert.equal(drawn, 3);
  assert.equal(world.page.element.hidden, true);
  assert.equal(world.visitor.going(), null);
  assert.equal(await world.title.choose('Enter'), true);
  assert.equal(world.page.element.hidden, false);
  assert.equal(world.visitor.going(), 'fly');
  run(3);
  assert.ok(drawn > 3);
  world.dispose(); // or it would draw on among the next test's frames
});

test('each part can be left out', async () => {
  const off = Object.fromEntries(
    Object.keys(WORLD_PARTS)
      .filter(part => part !== 'context' && part !== 'land')
      .map(part => [part, false]),
  );
  const world = await createWorld({ ...street, ...off });
  for (const part of Object.keys(off)) assert.equal(world[part], null, part);
  run(3);
  assert.equal(drawn, 2);
  world.dispose();
  for (const part of Object.keys(off).filter(name => name !== 'people' && !['sky', 'warm', 'workers', 'title'].includes(name))) {
    const one = await createWorld({ ...small, [part]: false });
    assert.equal(one[part], null, part);
    one.dispose();
  }
});

test('each part of the page and the visitor can be another', async () => {
  for (const part of [...PAGE_PARTS.filter(name => name !== 'buttons'), 'visitor', 'sound', 'trees']) {
    let told = null;
    const mine = { mine: part, dispose() {} },
      world = await createWorld({ ...small, [part]: options => ((told = options), { ...mine, update() {} }) });
    assert.equal(world[part].mine, part);
    assert.equal(typeof told, 'object', part);
    world.dispose();
  }
});

test('every place of a world has its address: the page opens there, and the bar follows a search, a key and Back', async () => {
  const places = [
      { name: 'The well', x: 40, z: 0, reach: 4 },
      { name: 'Çarşı', called: 'The market', x: -40, z: 30, reach: 4 },
    ],
    views = [
      { name: 'street', eye: [0, 1.7, 14], look: [0, 0, 0], begins: true },
      { name: 'well', eye: [40, 1.7, 14], look: [40, 0, 0], place: 'The well' },
    ],
    town = { ...small, places, views, title: { waits: true } },
    { location, history } = globalThis,
    at = () => globalThis.location.pathname + globalThis.location.search,
    where = world => [world.visitor.where().x, world.visitor.where().z].map(Math.round);
  history.replaceState(null, '', '/town/location/the-market/?quality=low');
  const world = await createWorld(town),
    [x, z] = where(world);
  assert.ok(Math.hypot(x + 40, z - 30) < 25, `set down at the market (${x}, ${z})`);
  assert.ok(world.free.holds(x, z) && !world.free.holds(0, 14), 'nobody is about them, and the street is not kept');
  assert.equal(world.visitor.going(), 'fly');
  assert.ok(world.visitor.where().y - world.ground(x, z) < 2.2, 'just over the ground');
  run(9);
  await settled();
  const isIn = world.title.choose('Enter');
  await settled();
  await isIn;
  globalThis.tick();
  assert.equal(at(), '/town/location/the-market/?quality=low');
  assert.equal(globalThis.document.title, 'The market (Çarşı) · The valley');
  await world.search.go(world.search.entries.find(({ name }) => name === 'The well'));
  assert.deepEqual(where(world), [40, 14], 'at the view of that place');
  assert.equal(at(), '/town/location/the-well/?quality=low');
  assert.equal(history.steps.length, 2);
  history.back();
  assert.deepEqual(where(world), [x, z]);
  globalThis.tick();
  assert.equal(at(), '/town/location/the-market/?quality=low');
  assert.ok(world.search.entries.find(({ name }) => name === 'Çarşı').aliases.includes('The market'));
  world.dispose();
  history.replaceState(null, '', '/town/location/the-old-well/');
  const lost = await createWorld({ ...town, title: false });
  run(9);
  assert.deepEqual(where(lost), [0, 14], 'the world as it always opens');
  assert.equal(at(), '/town/');
  assert.match(body.textContent, /no place called “the old well”/);
  lost.dispose();
  const alone = await createWorld({ ...town, title: false, addresses: false });
  assert.equal(alone.addresses, null);
  alone.dispose();
  await assert.rejects(createWorld({ ...small, places: [places[0], { ...places[1], called: 'The Well' }] }), /location\/the-well/);
  await assert.rejects(createWorld({ ...town, views: [{ ...views[1], place: 'The wel' }] }), /there is no such place/);
  Object.assign(globalThis, { location, history });
});

test('a page with views: its keys, its keys, its map, and what a thing in it is', async () => {
  const world = await createWorld({
    ...small,
    tells: true,
    controls: false,
    buttons: false,
    places: [{ name: 'The well', x: 0, z: 0, reach: 6, desc: 'Never dry.' }],
    views: [
      { name: 'well', eye: [0, 1.7, 14], look: [0, 0, 0] },
      { name: 'street', eye: [-40, 1.7, 0], look: [0, 2, 0] },
    ],
  });
  for (const part of ['buttons', 'controls']) assert.equal(world[part], null, part);
  assert.ok(world.map.elements.mini, 'the small map');
  assert.match(world.guide.textContent ?? world.guide.element?.textContent ?? '', /1 – 2/, 'the keys tell of the views');
  assert.equal(world.visitor.going(), 'fly', 'the visit begins in the air');
  world.views.go('well');
  assert.equal(world.visitor.going(), null, 'the camera drifts');
  run(4);
  const press = event => globalThis.tell('keydown', { repeat: false, timeStamp: 0, preventDefault() {}, stopPropagation() {}, ...event });
  press({ code: 'Digit2', key: '2' });
  assert.equal(world.views.now().name, 'street');
  press({ code: 'KeyM', key: 'm' });
  assert.equal(world.map.isOpen(), true, 'the whole map');
  assert.equal(world.tells.tap(640, 400), null, 'and nothing is told of under it');
  world.map.close();
  world.views.go('well');
  Object.assign(world.canvas, { clientWidth: 1280, clientHeight: 800 });
  assert.equal(world.tells.tap(640, 400)?.name, 'The well');
  assert.equal(world.tells.card.isShown(), true);
  assert.equal(world.tells.tap(640, 5), null, 'the sky');
  assert.equal(world.tells.card.isShown(), false);
  press({ code: 'KeyW', key: 'w' });
  assert.equal(world.visitor.going(), 'walk');
  world.dispose();
});

test('the edges of the view: the buttons of what a world has, the compass, the name of the place, and what each button does', async () => {
  const world = await createWorld({
      ...small,
      sound: false,
      bird: false, // whose own switch would stand in the settings
      tells: true,
      buttons: { without: ['metrics'], names: { map: 'The chart' }, buttons: [{ name: 'Rain', letter: 'R', press: () => pressed++ }] },
    }),
    { at } = world.page.edges,
    ids = at('btns').children.map(({ id }) => id);
  let pressed = 0;
  assert.deepEqual(ids, ['b-map', 'b-search', 'b-fly', 'b-full', 'b-controls', 'b-own-1'], 'none for what there is not');
  assert.match(at('b-map').getAttribute('title') ?? at('b-map').textContent, /The chart/);
  at('b-own-1').tell('click');
  assert.equal(pressed, 1);
  at('b-map').tell('click');
  assert.equal(world.map.isOpen(), true);
  world.map.close();
  at('b-fly').tell('click');
  assert.equal(world.visitor.going(), 'walk', 'down from the air it begins in');
  at('b-fly').tell('click');
  assert.equal(world.visitor.going(), 'fly');
  assert.match(at('toast').textContent, /fly/i);
  run(80);
  assert.ok(at('compass-strip').childElementCount > 4, 'the points of the compass and the hill');
  assert.match(
    at('loc-at').textContent + at('loc-way').textContent,
    /western hill/,
    'where one stands, though the land has a name of its own',
  );
  assert.equal(at('debug').hidden, false, 'the numbers, at a desk');
  assert.match(at('debug-t').textContent, /fps/i);
  world.dispose();
  await assert.rejects(createWorld({ ...small, buttons: { without: ['maps'] } }), /there is no button "maps"/);
});

test('on a phone the page turns on its side, the panel of controls tells what a finger does, and no key is told', async t => {
  globalThis.matchMedia = query => ({
    matches: /pointer: ?coarse|hover: none/.test(query),
    addEventListener() {},
    removeEventListener() {},
  });
  Object.assign(globalThis, { innerWidth: 430, innerHeight: 932, screen: { width: 430, height: 932 } });
  t.after(() => delete globalThis.matchMedia);
  const world = await createWorld({ ...small, tells: true }),
    told = world.controls.element.textContent;
  for (const line of [/Thumb on the lower left/, /Tap.*what a thing is/]) assert.match(told, line);
  assert.doesNotMatch(told, /WASD/);
  for (const name of ['touch', 'phone', 'turned']) assert.ok(body.classList.contains(name), name);
  assert.equal(world.page.edges.at('debug').hidden, true, 'the numbers are asked for');
  world.dispose();
});

test('a key of the world’s own is told and does what it says, and a repeat of it nothing', async () => {
  let pressed = 0;
  const world = await createWorld({ ...small, keys: [['R', 'rain', () => pressed++], ['H', 'only told']] }), // prettier-ignore
    press = (code, more) =>
      globalThis.tell('keydown', { code, repeat: false, timeStamp: 0, preventDefault() {}, stopPropagation() {}, ...more });
  press('KeyR');
  press('KeyR', { repeat: true });
  press('KeyH');
  assert.equal(pressed, 1);
  const { textContent } = world.guide.element;
  assert.ok(textContent.includes('rain') && !textContent.includes('=>'), textContent);
  world.dispose();
});

test('a land that others draw says how far one gets and what the map shows, and its water holds a visitor', async () => {
  const groundAt = (x, z) => (z > 40 ? -9 : 0),
    land = { groundAt, seaLevel: -3, size: 900, bound: 200, extent: { cx: 20, cz: -30, bx: 80, bz: 90 }, roads: [] },
    world = await createWorld({ ...small, houses: false, land: () => ({ ...land, map: { x0: -100, z0: -150, size: 240 } }) }),
    { space } = world.spaces;
  assert.deepEqual([space.cx, space.cz, space.bx, space.bz], [20, -30, 80, 90]);
  assert.equal(space.water, true, 'nobody walks on the bed of the river');
  assert.equal(world.map.state.land.size, 240);
  world.dispose();
  const dry = await createWorld(small);
  assert.equal(dry.spaces.space.water, false);
  dry.dispose();
});

test('the author adds what is the world’s own, and is told of each frame', async () => {
  const seen = [];
  const world = await createWorld({
    ...street,
    title: false,
    land: { size: 400, hills: 0, rim: 0 },
    start: { x: 3, z: 4, look: [0, 0] },
    build: ({ worldGroup, ground }) => void worldGroup.add(new THREE.Group()) ?? seen.push(ground(0, 0)),
    onFrame: (seconds, { name }) => seen.push(name),
  });
  assert.equal(world.land.size, 400);
  assert.equal(world.spaces.worldSpace.rim, 0, 'the haze leaves open what lies beyond');
  assert.deepEqual([world.camera.position.x, world.camera.position.y.toFixed(1), world.camera.position.z], [3, '1.8', 4]);
  run(2);
  assert.deepEqual(seen, [0, 'The valley']);
  world.dispose();
});

test('where what stands on a land is still worked out, its people come once that is told, and the builder makes way for them', async () => {
  const seen = [];
  let tell;
  const world = await createWorld({
    ...small,
    land: given => Object.assign(createWorldLand({ ...given, size: 160 }), { told: new Promise(resolve => (tell = resolve)) }),
    async build(world) {
      const { position } = world.camera,
        at = position.toArray();
      seen.push(world.people ? 'people' : 'nobody yet');
      tell();
      await world.land.told;
      await world.breathe();
      seen.push(world.people ? 'people' : 'nobody yet');
      assert.deepEqual(position.toArray(), at, 'the camera is where it was');
    },
  });
  assert.deepEqual(seen, ['nobody yet', 'people']);
  assert.equal(world.people.people.length, 2);
  world.dispose();
});

test('a land made in parts does not wait for frames that show nothing', async () => {
  let now = 0,
    asked;
  globalThis.performance = { now: () => now };
  const world = await createWorld({
    ...small,
    land: async ({ breathe, ...given }) => {
      now += 12; // longer than the slice of a frame that is seen
      await breathe();
      asked = frames.length;
      now += 60;
      const breath = breathe();
      asked = [asked, frames.length];
      await breath;
      return createWorldLand({ ...given, size: 160 });
    },
  });
  assert.deepEqual(asked, [0, 1], 'it goes on, but the page is answered in time');
  world.dispose();
});

test('a world passes the colours and crown light of a courtyard tree to the stand', async () => {
  const world = await createWorld({
    ...small,
    trees: {
      ...treesInPlan([{ kind: 'ash', places: [[2, 1]].values() }], ([x, y, z]) => [30 + z, y, 20 - x]),
      growth: { ash: { form: 1, greens: [0x879745], wood: 0xa39a85 } },
      canopy: { light: { about: 0.27 } },
    },
  });
  assert.deepEqual(world.trees.places, [{ x: 31, z: 18 }]);
  const tree = world.worldGroup.children.find(mesh => mesh.geometry?.attributes.aBark);
  assert.match(tree.material.customProgramCacheKey(), /"about":0.27/);
  world.dispose();
});

test('trees keep off what the visitor sees first, and the author’s rule adds to that', async () => {
  const world = await createWorld({
      ...street,
      title: false,
      houses: 2,
      people: false,
      trees: { count: 300, clearAt: x => x < 150 },
      start: { x: -80, z: 60, look: [0, 60] },
      views: [{ name: 'field', eye: [20, 1.7, -30], look: [90, 3, -30] }],
    }),
    { places } = world.trees;
  assert.ok(places.length > 50);
  assert.ok(
    places.every(({ x, z }) => x < 150 && (Math.abs(x) > 50 || Math.abs(z) > 5) && Math.hypot(x + 80, z - 60) > 10),
    'off the road and the start, and where the author said',
  );
  assert.ok(!places.some(({ x, z }) => x > -80 && x < -40 && Math.abs(z - 60) < 4), 'none in the first view');
  assert.ok(!places.some(({ x, z }) => x > 20 && x < 60 && Math.abs(z + 30) < 4), 'nor before a named view on foot');
  world.dispose();
});

test('a road that leads nowhere is worn away at its end, and one that meets another goes on into it', async () => {
  const world = await createWorld({
      ...small,
      ...{ houses: 0, people: false },
      roads: [{ line: [[-50, 0], [0, 0]] }, { line: [[0, -40], [0, 40]] }], // prettier-ignore
    }),
    [mill] = world.worldGroup.children.filter(({ geometry }) => geometry?.getAttribute('road')),
    held = mill.geometry.getAttribute('color'),
    middle = i => held.getW(i * across + (across >> 1)),
    across = 1 + [...Array(held.count).keys()].findIndex(i => mill.geometry.getAttribute('road').getY(i + 1) > 0);
  assert.ok(middle(0) < 0.1 && middle(held.count / across - 1) === 1);
  world.dispose();
});

test('the small map dims with the day, and the open one lies on the place', async () => {
  const world = await createWorld({ ...small, start: { x: -58, z: 2 } }),
    { map } = world;
  map.setDay(0);
  assert.equal(map.elements.mini.style.filter, 'brightness(0.45)');
  map.open();
  assert.deepEqual([map.state.cx, map.state.cz], [0, 0]);
  const { size } = world.land,
    shown = size / map.state.zoom;
  assert.ok(shown >= 100 && shown <= size, `${shown} m of a street of 100`);
  world.dispose();
});

test('who begins on the wing begins over the ground', async () => {
  const world = await createWorld({ ...small, start: { x: 3, z: 4, look: [0, 0], fly: true, up: 9 } });
  assert.ok(
    ['land', 'build', 'waiting'].every(step => world.took[step] >= 0),
    'it tells how long each step took',
  );
  assert.ok(world.took.waits.ground >= 0, 'and what it waited for');
  assert.equal(world.visitor.going(), 'fly');
  assert.ok(world.camera.position.y > 8);
  world.dispose();
});

test('a row may name a house or a people of the world’s own, which the search finds and another world does not know', async () => {
  const built = [],
    kinds = createKindList(),
    form = (kit, house, spec, options, houses) => void built.push(spec) ?? houses.forms.flat(kit, house, spec, options);
  defineKind('house', 'mine', { title: 'Pointed house', form }, { list: kinds });
  defineKind('people', 'dyers', { title: 'Dyers', also: ['guild'], looks: ['apron'] }, { list: kinds });
  const rows = { houses: [{ x: 4, z: 12, form: 'mine' }], people: { list: [{ x: 9, z: 3, kind: 'dyers' }], createCrowds } }, // prettier-ignore
    world = await createWorld({
      ...small,
      ...rows,
      kinds,
    });
  assert.deepEqual([built.length, built[0].x, world.homes[0].form], [1, 4, 'mine']);
  assert.ok(world.spaces.overhead.ground(4, 12, Infinity) > 3, 'one stands on its roof');
  const found = title => world.search.entries.find(({ name }) => name === title);
  assert.deepEqual(found('Pointed house').spots, [{ x: 4, z: 12 }]);
  assert.deepEqual([found('Dyers').spots, found('Dyers').aliases], [[{ x: 9, z: 3 }], ['guild']]);
  assert.equal(crowds[0][0].ax, 9);
  world.dispose();
  await assert.rejects(createWorld({ ...small, houses: rows.houses }), /houses\[0\] has the form "mine", which is not one of: gable, hip/);
  await assert.rejects(createWorld({ ...small, people: rows.people }), /people\[0\] has the kind "dyers", which is not one of: city/);
  await assert.rejects(createWorld({ ...small, people: { kind: 'dyer' }, kinds }), /There is no people "dyer". Did you mean "dyers"/);
  await assert.rejects(createWorld({ ...small, kinds: { house: {} } }), /kinds is a list of createKindList\(\)/);
});

test('one person of the data stands among many, and the search finds them by name', async () => {
  const world = await createWorld({
    ...small,
    people: { list: [{ name: 'The smith', x: 4, z: 8, hair: 0x2a5fd0, build: 1.2 }], count: 5, createCrowds },
  });
  assert.equal(world.people.people.length, 6);
  assert.deepEqual([crowds.length, crowds[0][0].ax, crowds[0][0].az], [2, 4, 8]);
  assert.equal(world.search.entries.find(({ name }) => name === 'The smith').kind, 'Person');
  world.dispose();
});

test('a film takes the camera and gives it back', async () => {
  const world = await createWorld({
    ...street,
    title: false,
    films: [{ name: 'Morning', x: 0, z: 0, camera: [[0, -60, 30, 20, 0, 3, 0], [0.05, 40, 30, 12, 0, 3, 0]], lines: [[0, 1, 'The street wakes.']] }], // prettier-ignore
  });
  run(2);
  const was = world.camera.position.clone(),
    over = world.films.play('Morning');
  await new Promise(done => setTimeout(done, 480));
  run(2);
  assert.equal(world.films.isPlaying(), true);
  assert.equal(world.page.element.hidden, true);
  assert.ok(world.camera.position.distanceTo(was) > 5);
  run(6);
  await over;
  assert.equal(world.page.element.hidden, false);
  assert.ok(world.camera.position.distanceTo(was) < 1e-6);
  await assert.rejects(world.films.play('Evening'), /there is no film "Evening", only: Morning/);
  world.dispose();
});

test('a film with a cast needs no camera: its people are raised, act out their steps and go again', async () => {
  const jug = {
      name: 'The jug',
      ...{ x: 0, z: 6 },
      cast: { livia: { look: { garb: 'gown' }, p: [-1, 0], face: [1, 0] } },
      steps: [[0, 'prop', 'jug', 'hand', 'livia'], [0.2, 'act', 'livia', 'bow'], [0.4, 'cue', 'bell', 'rings']], // prettier-ignore
      lines: [[0, 0.6, 'The last of the oil.']],
      length: 1,
    },
    told = [],
    films = { films: [jug], stage: { performer: { onCue: ([, , what, how]) => told.push(`${what} ${how}`) } } },
    world = await createWorld({ ...small, films }),
    was = world.camera.position.clone(),
    over = world.films.play('The jug');
  while (!world.films.isPlaying()) await Promise.race([over, new Promise(done => setTimeout(done, 20))]); // or what is wrong with it is thrown
  const shown = body.querySelector('.fm-line');
  assert.equal(shown.textContent, 'The last of the oil.');
  assert.ok(world.camera.position.distanceTo(was) > 0.5, 'the film has no camera of its own making');
  run(80);
  assert.deepEqual(told, ['bell rings']);
  await over;
  assert.ok(world.camera.position.distanceTo(was) < 1e-6);
  world.dispose();
  await assert.rejects(
    createWorld({ ...small, films: [{ name: 'Nobody', x: 0, z: 0 }] }),
    /the film "Nobody" has neither a camera nor a cast/,
  );
});

test('a wrong option is told in one line, before anything is made', async () => {
  const wrong = async (options, message) => {
    await assert.rejects(createWorld({ ...street, ...options }), error => {
      assert.match(error.message, message);
      assert.doesNotMatch(error.message, /\n/);
      return true;
    });
    assert.equal(body.children.length, 0, 'nothing stands on the page');
  };
  await wrong({ hous: 3 }, /createWorld: there is no option "hous", only: name, seed/);
  await wrong({ sky: { our: 3 } }, /createWorld, sky: there is no option "our"/);
  await wrong({ map: { mimi: true } }, /createWorld, map: there is no option "mimi"/);
  await wrong({ people: 'many' }, /createWorld: people is false, true, its options or a function/);
  await wrong({ land: false }, /createWorld: a world has a land/);
  await wrong({ places: [{ name: 'Hill', x: 0 }] }, /createWorld: places\[0\] \("Hill"\) has no number z/);
  await wrong({ start: { x: 0, z: 0, look: [1] } }, /createWorld: start looks at a point/);
  await wrong({ start: { x: 0, z: 0, up: 5, fly: false } }, /start.up is how high one begins who flies/);
  // rows of data: a field that is not there, and one that holds what it may not
  const line = [[-50, 0], [50, 0]]; // prettier-ignore
  await wrong(
    { roads: [{ line: [[0, 0]] }] },
    /createWorld: roads\[0\] has no line of two points or more, \[\[x, z\], \.\.\.\] \(it is \[\[0,0\]\]\)/,
  );
  await wrong(
    { roads: [{ name: 'Mill road', line, of: 'cobbles' }] },
    /roads\[0\] \("Mill road"\): there is no field "of", only: line, name, width, surface, riser/,
  );
  await wrong(
    { houses: [{ x: 0, z: 9, stories: 3 }] },
    /createWorld: houses\[0\]: there is no field "stories" \(did you mean "storeys"\?\), only: x, z/,
  );
  await wrong(
    { places: [{ name: 'Hill', x: 0, z: 0, dsec: 'High.' }] },
    /places\[0\] \("Hill"\): there is no field "dsec" \(did you mean "desc"\?\)/,
  );
  await wrong({ people: [{ x: 0, z: 0, hiar: 1 }] }, /createWorld: people\[0\]: there is no field "hiar" \(did you mean "hair"\?\)/);
});

test('machines from rows: they work by the hour, one finds them, and nothing grows or stands in them', async () => {
  const machines = [
      { kind: 'gate', x: 20, z: 30, name: 'The mill gate' },
      { kind: 'jibCrane', x: -20, z: 30, works: null, state: { haul: 1 } },
    ],
    world = await createWorld({ ...small, machines });
  const [gate, crane] = world.machines.machines;
  assert.deepEqual([gate.name, crane.name], ['The mill gate', 'Jib crane']);
  assert.ok(Math.abs(gate.y - world.ground(20, 30)) < 1e-6);
  assert.ok(world.search.entries.some(({ name, kind }) => name === 'The mill gate' && kind === 'Machine'));
  run(4);
  assert.equal(gate.state.open, 1, 'noon where there is no sky');
  assert.ok(world.spaces.overheads.length > 0);
  world.dispose();
  assert.equal(world.worldGroup.children.length, 0);
  await assert.rejects(createWorld({ ...small, machines: [{ kind: 'gate', x: 0 }] }), /machines\[0\] has no number z/);
  await assert.rejects(createWorld({ ...small, machines: [{ kind: 'gate', x: 0, z: 0, works: 3 }] }), /has no works: a function/);
  const plain = await createWorld(small);
  assert.equal(plain.machines, null);
  plain.dispose();
});

test('the options told of each part are those its module takes', () => {
  const from = {
      houses: ['geometry/towns/home-rows', 'rendering/world/world-homes'],
      map: ['rendering/maps/world-map'],
      context: ['rendering/gpu/context'],
      title: ['rendering/world/world-title', 'rendering/pages/open-title', 'runtime/loading/lay-title', 'runtime/loading/title-markup'],
    },
    folders = ['rendering', 'runtime', 'motion', 'geometry'];
  const index = folders.map(folder => readFileSync(new URL(`../${folder}/index.js`, import.meta.url), 'utf8')).join('\n');
  for (const [part, { call, options }] of Object.entries(WORLD_PARTS)) {
    const files = from[part] ?? [fileOf(call, folders, index)],
      source = files.map(file => readFileSync(new URL(`../${file}.js`, import.meta.url), 'utf8')).join('\n');
    for (const option of options)
      assert.match(source, new RegExp(`options\\.${option}\\b|\\b${option}( = |,|:)`), `${part}: ${call} takes no ${option}`);
  }
});
function fileOf(call, folders) {
  const names = {
    createWorldWorkers: 'rendering/world/world-workers',
    createWorldLand: 'rendering/world/world-land',
    createBuildingStuffs: 'rendering/towns/building-stuffs',
    standWorldMachines: 'rendering/world/world-machines',
    standWorldLamps: 'rendering/world/world-lamps',
    standWorldTrees: 'rendering/world/world-trees',
    standWorldPeople: 'rendering/world/world-people',
    createWorldSky: 'rendering/world/world-sky',
    createWorldPicture: 'rendering/world/world-picture',
    createWorldQuality: 'rendering/world/world-quality',
    createWorldFilms: 'rendering/world/world-films',
    createShaderWarmup: 'rendering/loading/shader-warmup',
    growGrass: 'rendering/plants/grass-about',
    createWalkAndFly: 'motion/visitor/walk-and-fly',
    createVisitorBird: 'rendering/animals/visitor-bird',
    createNamedViews: 'runtime/visitor/named-views',
    createWorldTells: 'rendering/world/world-tells',
    createWorldNames: 'rendering/world/world-names',
    createWorldSound: 'runtime/sound/world-sound',
    createWorldTitle: 'rendering/world/world-title',
    createWorldSearch: 'runtime/search/world-search-page',
    createWorldWiki: 'runtime/wiki/world-wiki',
    createSettings: 'runtime/pages/settings-panel',
    createControlsPanel: 'runtime/pages/key-guide',
    createKeyGuide: 'runtime/pages/key-guide',
    hudButtons: 'runtime/visitor/hud-buttons',
  };
  assert.ok(names[call], call);
  return names[call];
}
