import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createPerson } from '../rendering/people/person.js';
import { personJobs } from '../rendering/people/person-jobs.js';
import { standPerson } from '../rendering/people/standing-person.js';
import { createWorldComers } from '../motion/visitor/world-comers.js';

globalThis.requestAnimationFrame ??= done => setTimeout(done, 0);
globalThis.cancelAnimationFrame ??= clearTimeout;

test('who is with somebody at a place is there from the first moment, stays there, and is seen only while they are', async () => {
  const scene = new THREE.Scene(),
    worldGroup = new THREE.Group(),
    camera = new THREE.PerspectiveCamera(),
    posts = [],
    asked = [],
    made = {},
    nothing = () => {},
    named = name => () => (made[name] = createPerson({ seed: name.length, grip: true, leftGrip: true }, { detail: 1 }));
  scene.add(worldGroup);
  const keeper = standPerson(
    {
      ...{ scene, worldGroup, camera },
      renderer: new Proxy(
        { shadowMap: {}, getViewport: out => out, getScissor: out => out },
        { get: (own, key) => own[key] ?? nothing, set: () => true },
      ),
      workers: { run: async (job, words) => (job === 'person bodies' && asked.push(words.name), {}) },
      spaces: { solids: { add: solid => (posts.push(solid), nothing) }, addOverhead: () => nothing },
      land: { groundAt: x => (x > 30 ? 2 : 0) },
    },
    {
      ...{ name: 'keeper', make: named('keeper'), as: { holds: { right: 'cup' } } },
      at: [
        { x: 0, z: 0, yaw: Math.PI / 2, with: [{ name: 'one', make: named('one'), at: [0, 1.2] }] },
        { x: 200, z: 0, with: [{ name: 'farther', make: named('farther'), at: [0.8, 0.9] }] },
        { x: 60, z: 0, with: [{ name: 'other', make: named('other'), at: [0.8, 0.9], holds: { left: 'telephone' } }] },
        { x: -60, z: 0 },
      ],
    },
  );
  await keeper.ready;
  assert.deepEqual(asked.slice(0, 2), ['keeper', 'one'], 'built at once, each by a worker');
  assert.ok(made.one.group.visible && made.one.group.parent === worldGroup);
  const { x, z } = made.one.group.position;
  assert.ok(Math.hypot(x - 1.2, z) < 1e-9, `${x} ${z}`);
  assert.equal(posts.length, 7, 'nobody walks through any of them');
  const cups = () => made.keeper.figure.handR.children.filter(({ name }) => name === 'cup');
  assert.deepEqual(cups().map(({ visible }) => visible), [true]); // prettier-ignore
  camera.position.set(60, 1.7, 5);
  for (let i = 0; i < 20; i++) keeper.update(0.05);
  assert.equal(made.keeper.group.position.x, 0, 'they are at no place before their company is');
  camera.position.set(0, 1.7, 5);
  for (let i = 0; i < 20; i++) keeper.update(0.05);
  while (!made.farther?.group.parent) await new Promise(done => setTimeout(done, 5));
  assert.deepEqual(asked.slice(2), ['other', 'farther'], 'then those of the nearest place');
  assert.ok(!made.other.group.visible, 'the company of the other place waits for them');
  const goes = to => {
    camera.position.set(to, 1.7, 5);
    camera.lookAt(to, 1.7, 0);
    for (let i = 0; i < 20; i++) keeper.update(0.05);
    return [made.keeper.group.position.x, made.one.group.visible, made.other.group.visible];
  };
  assert.deepEqual(goes(60), [60, false, true]);
  assert.deepEqual([made.other.group.position.x, made.other.group.position.y], [60.8, 2]);
  assert.deepEqual(goes(0), [0, true, false]);
  assert.equal(made.one.group.position.x, x);
  made.keeper.group.visible = false;
  assert.deepEqual(goes(0), [0, false, false], 'a picture without them is without their company');
  made.keeper.group.visible = true;
  assert.deepEqual(goes(0), [0, true, false]);
  assert.equal(scene.getObjectByName('keeper'), made.keeper.group, 'found by their name');
  goes(-60);
  assert.ok(!cups()[0].visible, 'where nobody is with them their hands are empty');
  goes(0);
  assert.deepEqual(cups().map(({ visible }) => visible), [true], 'and it is still their one cup'); // prettier-ignore
});

test('the company of a place is there while the visitor is by it, and holds nothing on the card while they are not', async () => {
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(),
    comers = createWorldComers(),
    asked = [],
    made = {},
    nothing = () => {},
    bodies = personJobs({ one: { person: { seed: 3 } } })['person bodies']({ name: 'one' }),
    named = name => given => (made[name] = createPerson({ seed: 3 }, { bodies: given })),
    worldGroup = scene.add(new THREE.Group()).children[0],
    keeper = standPerson(
      {
        ...{ scene, worldGroup, camera, comers },
        renderer: new Proxy(
          { shadowMap: {}, getViewport: out => out, getScissor: out => out },
          { get: (own, key) => own[key] ?? nothing, set: () => true },
        ),
        workers: { run: async (job, words) => (job === 'person bodies' && asked.push(words.name), structuredClone(bodies)) },
        spaces: { solids: { add: () => nothing }, addOverhead: () => nothing },
        land: { groundAt: () => 0 },
      },
      {
        name: 'keeper',
        make: named('keeper'),
        as: { rests: ['pocket'] },
        at: { x: 600, z: 0, with: [{ name: 'one', make: named('one'), at: [0, 1.2] }] },
      },
    ),
    // the card takes what it is told it may keep alone
    draw = () =>
      scene.traverse(({ geometry }) => {
        for (const attribute of Object.values(geometry?.attributes ?? {})) attribute.onUploadCallback?.();
      }),
    goes = async x => {
      camera.position.set(x, 1.7, 5);
      for (let i = 0; i < 40; i++) {
        comers.follow(1, camera.position);
        keeper.update(0.05);
        draw();
        await new Promise(done => setTimeout(done, 1));
      }
      return made.one
        ? [
            !!made.one.group.parent && made.one.group.visible,
            [made.one.figure.lo, made.one.figure.hi].every(({ geometry }) => geometry.attributes.position),
          ]
        : null;
    };
  await keeper.ready;
  assert.equal(await goes(0), null, 'nobody is by them');
  assert.deepEqual(await goes(560), [true, true]);
  const { one } = made;
  assert.deepEqual(await goes(0), [false, false]);
  assert.deepEqual(await goes(560), [true, true]);
  assert.equal(made.one, one, 'the same bones and stuffs');
  assert.deepEqual(asked, ['keeper', 'one', 'one']);
});
