'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { beginLookInPage, endLookInPage, lookSummary, pageScript, standInPage, stepLookInPage } = require('./look-run.cjs');

const at = (x, y, z) => ({ matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1] } });

// A page with no pictures: a camera that is turned by its lookAt, one actor on flat ground, and a film's clock.
function fakePage({ director = { ev: { id: 'duel' }, t: 0, ending: false }, blocked = () => false, flyable = true } = {}) {
  const position = {
    x: 0,
    y: 1.7,
    z: 8,
    set(x, y, z) {
      Object.assign(this, { x, y, z });
    },
    copy(p) {
      this.set(p.x, p.y, p.z);
    },
    clone: () => ({ x: position.x, y: position.y, z: position.z }),
  };
  const camera = {
    position,
    rotation: { set() {} },
    matrixWorld: { elements: [] },
    matrixWorldInverse: { elements: [] },
    projectionMatrix: { elements: [1, 0, 0, 0, 0, 1.8, 0, 0, 0, 0, -1, -1, 0, 0, -0.1, 0] },
    lookAt() {},
    updateMatrixWorld() {
      // looks along -z, as a camera that was never turned does
      camera.matrixWorld.elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, position.x, position.y, position.z, 1];
      camera.matrixWorldInverse.elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -position.x, -position.y, -position.z, 1];
    },
  };
  const joints = Object.fromEntries(
    ['L', 'R'].flatMap(s => [
      ['foot' + s, at(0, 0.08, 0)],
      ['toes' + s, at(0, 0, 0.15)],
    ]),
  );
  const actor = { id: 'guard', active: true, inScene: true, x: 0, y: 0, z: 0, height: 1.8, pose: 'idle', fixY: null, group: { visible: true, updateWorldMatrix() {} }, root: at(0, 0, 0), pelvis: at(0, 0.95, 0), chest: at(0, 1.35, 0), head: at(0, 1.6, 0), ...joints }; // prettier-ignore
  const app = {
    state: { measuring: false, mode: 'play' },
    camera,
    director,
    actors: { guard: actor },
    crowds: [],
    space: { id: 'yard', flyable, ground: () => 0 },
    drawn: 0,
    steps: 0,
    step(dt) {
      app.steps++;
      if (director.ev && director.t < 6) director.t += dt;
      else director.ending = true;
    },
    draw: () => app.drawn++,
    collide: (x, z) => blocked(x, z),
  };
  Object.assign(globalThis, { window: { APP: app }, document: { getElementById: () => null }, innerWidth: 1280, innerHeight: 720 });
  new Function('window', pageScript())(globalThis.window); // as the browser runs it
  return app;
}

test('a film is stepped by hand to a second, every body in view judged, and let go after', async () => {
  const app = fakePage();
  beginLookInPage({ debug: 'APP' });
  assert.equal(app.state.measuring, true);
  const came = await stepLookInPage({ debug: 'APP', to: 5 });
  assert.ok(Math.abs(came - 5) < 0.05);
  assert.equal(app.drawn, 1);
  const { faults, bodies } = endLookInPage({ debug: 'APP' });
  assert.deepEqual(bodies, ['guard']);
  assert.deepEqual(
    faults.map(fault => `${fault.kind} ${fault.body}`),
    ['STIFF guard'],
    'it stands like a post',
  );
  assert.equal(app.state.measuring, false);
});

test('a film with nothing to keep is judged to its end', async () => {
  fakePage();
  beginLookInPage({ debug: 'APP' });
  assert.ok((await stepLookInPage({ debug: 'APP', to: Infinity })) >= 6);
  endLookInPage({ debug: 'APP' });
});

test('a film that ends first says how far it came, and a view with nobody in it is no fault', async () => {
  const app = fakePage();
  app.actors = {};
  beginLookInPage({ debug: 'APP', views: [[0, 9]] });
  assert.ok((await stepLookInPage({ debug: 'APP', to: 8 })) < 6.1);
  assert.deepEqual(endLookInPage({ debug: 'APP' }).faults, []);
  fakePage().actors = {};
  beginLookInPage({ debug: 'APP' });
  await stepLookInPage({ debug: 'APP', to: 5 });
  assert.equal(endLookInPage({ debug: 'APP' }).faults[0].kind, 'EMPTY');
});

test('a walk begins where a person can stand, and a place with no such spot is told', async () => {
  const app = fakePage({ director: {}, blocked: (x, z) => Math.hypot(x, z - 8) < 10 });
  const way = beginLookInPage({ debug: 'APP', path: { fly: false, seed: 1, spots: [0.2, 0.5] } });
  assert.ok(Math.abs(way.seconds - 10) < 0.01);
  assert.equal(app.state.mode, 'inspect');
  await stepLookInPage({ debug: 'APP', to: 1.5 });
  assert.equal(app.steps, 45);
  assert.ok(Math.hypot(app.camera.position.x, app.camera.position.z - 8) >= 10);
  fakePage({ director: {}, blocked: () => true });
  assert.equal(beginLookInPage({ debug: 'APP', path: { fly: false, seed: 1, spots: [0.2] } }), null);
  const sea = fakePage({ director: {} });
  sea.space.waterLevel = 1;
  assert.equal(beginLookInPage({ debug: 'APP', path: { fly: false, seed: 1, spots: [0.2] } }).seconds, 0, 'nobody walks on open water');
  sea.space.ground = () => -30;
  window.__look.arrival = null;
  beginLookInPage({ debug: 'APP', path: { fly: true, seed: 1, spots: [] } });
  assert.ok(
    window.__look.points.every(p => p.y > 1),
    'and a flight there keeps over it',
  );
});

test('a walk in a room keeps within the bounds that hold a visitor', async () => {
  const app = fakePage({ director: {}, flyable: false });
  Object.assign(app.space, { cx: 0, cz: 8, bx: 2.5, bz: 2 });
  const way = beginLookInPage({ debug: 'APP', path: { fly: false, seed: 4, spots: [0.2] } });
  for (let to = 0.5; to <= way.seconds; to += 0.5) {
    await stepLookInPage({ debug: 'APP', to });
    assert.ok(Math.abs(app.camera.position.x) <= 2.5 && Math.abs(app.camera.position.z - 8) <= 2, `outside at ${to} s`);
  }
});

test('a spot out of doors stands at eye height, one in a room where a visitor can walk to', () => {
  const app = fakePage({ director: {} });
  standInPage({ debug: 'APP', spot: { bearing: Math.PI / 2, away: 20, hour: 0.5 }, setHour: false });
  assert.ok(Math.abs(app.camera.position.x - 20) < 1e-9 && app.camera.position.y === 1.7);
  const room = fakePage({ director: {}, flyable: false });
  Object.assign(room.space, { cx: 0, cz: 8, bx: 2.5, bz: 2 });
  for (const hour of [0.1, 0.4, 0.7, 0.9]) {
    standInPage({ debug: 'APP', spot: { bearing: 6 * hour, away: 20, hour }, setHour: false });
    const { x, z } = room.camera.position;
    assert.ok(Math.abs(x) <= 2.5 && Math.abs(z - 8) <= 2 && Math.hypot(x, z - 8) > 0.05, `at ${x}, ${z}`);
  }
});

test('the list names each fault by its body, its second and its measure', () => {
  const fault = { kind: 'SLIDE', body: 'guard', t: 3.2, measure: 'a standing foot goes 0.40 m', where: 'walk' };
  const text = lookSummary({ name: 'location/yard', stills: [{}, {}], bodies: ['guard'], faults: [fault], seconds: 21 });
  assert.match(
    text,
    /^location\/yard: 2 stills, 1 bodies, 1 faults \(21 s\)\n {2}SLIDE +walk 3\.2 s {2}guard: a standing foot goes 0\.40 m$/,
  );
});
