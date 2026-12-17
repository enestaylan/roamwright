import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createStageFrame } from '../runtime/stage-frame.js';
import { createWorldControls } from '../runtime/world-controls.js';
import { COMPASS_POINTS, compassStripHtml, createCompassStrip } from '../runtime/compass-strip.js';
import { createWayBack } from '../runtime/way-back.js';
import { createHudFrame, formatDayClock } from '../runtime/hud-frame.js';
import { bearingOf, createWhereabouts, distanceText, inSentence, roundedDistance } from '../runtime/whereabouts.js';
import { createUrlRouter, decodeRouteSegment, defaultSlug, normalizeSlash, parseRoutePath } from '../runtime/url-router.js';
import { createPanelShell, scrollItemIntoView } from '../runtime/panel-shell.js';
import { convertPortraitPixels } from '../rendering/portrait-studio.js';
import { boxesOverlapOBB, placeLinkLabel, renderRelationGraph } from '../runtime/relation-graph.js';
import { lowerQualityLevel, watchContextLost } from '../runtime/context-lost.js';
import { extractBuildId, watchBuildFreshness } from '../runtime/build-freshness.js';
import { pickScreenActor, pickScreenTag } from '../rendering/screen-pick.js';
import { findClearExit, stepDoorwayTrigger } from '../runtime/doorways.js';

function makeEl(tag = 'div') {
  const classes = new Set();
  const listeners = new Map();
  const children = [];
  return {
    tagName: tag.toUpperCase(),
    hidden: false,
    textContent: '',
    innerHTML: '',
    clientWidth: 320,
    clientHeight: 200,
    scrollTop: 0,
    offsetTop: 0,
    offsetParent: null,
    style: {
      setProperty(k, v) {
        this[k] = v;
      },
    },
    children,
    classList: {
      add: (...c) => c.forEach(x => classes.add(x)),
      remove: (...c) => c.forEach(x => classes.delete(x)),
      toggle: (c, f) => {
        const on = f === undefined ? !classes.has(c) : !!f;
        if (on) classes.add(c);
        else classes.delete(c);
        return on;
      },
      contains: c => classes.has(c),
    },
    appendChild(child) {
      children.push(child);
      return child;
    },
    append(...cs) {
      for (const c of cs) children.push(c);
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type);
      if (list)
        listeners.set(
          type,
          list.filter(f => f !== fn),
        );
    },
    dispatch(type, evt = {}) {
      for (const fn of listeners.get(type) || []) fn(evt);
    },
    remove() {},
  };
}

test('whereabouts computes bearings, distances, place names and anchors', () => {
  assert.equal(bearingOf(0, -10), 0);
  assert.equal(bearingOf(10, 0), 90);
  assert.equal(bearingOf(0, 10), 180);
  assert.equal(bearingOf(-10, 0), 270);
  assert.equal(roundedDistance(124), 120);
  assert.equal(roundedDistance(1450), 1500);
  assert.equal(distanceText(240), '240 m');
  assert.equal(distanceText(1500), '1.5 km');
  assert.equal(distanceText(12000), '12 km');
  assert.equal(inSentence('The Old Mill'), 'the Old Mill');
  assert.equal(inSentence('Harbour Gate'), 'Harbour Gate');

  const sp = { id: 'valley', flyable: true, name: 'Valley' };
  const locs = [
    { id: 'valley', space: 'valley', kind: 'region', name: 'River Valley', x: 0, z: 0 },
    { id: 'town', space: 'valley', kind: 'city', name: 'Alderford', x: 100, z: -100 },
    { id: 'mill', space: 'valley', kind: 'landmark', name: 'The Old Mill', x: -500, z: -500 },
  ];
  const wb = createWhereabouts({ getLocations: () => locs, getSpace: () => sp });
  assert.equal(wb.update(100, -100), true);
  assert.equal(wb.where.name, 'Alderford');
  assert.equal(wb.where.way, '');
  assert.equal(wb.update(100, -100), false);
  assert.equal(wb.update(-500, -700), true);
  assert.equal(wb.where.name, 'River Valley');
  assert.equal(wb.where.way, '200 m north of the Old Mill');
  // a small region with its own reach is named only within it, the nearer wide region beyond
  locs.push({ id: 'meadow', space: 'valley', kind: 'region', name: 'The Meadow', x: -900, z: -700, reach: 300 });
  locs.push({ id: 'hills', space: 'valley', kind: 'region', name: 'The Hills', x: -1600, z: -700 });
  assert.equal(wb.update(-1000, -700), true);
  assert.equal(wb.where.name, 'The Meadow');
  assert.equal(wb.update(-1250, -700), true);
  assert.equal(wb.where.name, 'The Hills');

  // isLocationShown hides places that do not yet stand from both place names and distance anchors
  let millShown = false;
  const gated = createWhereabouts({
    getLocations: () => locs,
    getSpace: () => sp,
    isLocationShown: loc => loc.id !== 'mill' || millShown,
  });
  assert.equal(gated.update(-500, -500), true);
  assert.equal(gated.where.name, 'The Hills');
  assert.notEqual(gated.where.loc?.id, 'mill');
  millShown = true;
  assert.equal(gated.update(-500, -500), true);
  assert.equal(gated.where.name, 'The Old Mill');
});

test('compass strip generates ticks and updates headings and waypoint captions', () => {
  assert.equal(COMPASS_POINTS.length, 8);
  const html = compassStripHtml();
  assert.ok(html.includes('>N<') && html.includes('>NW<'));

  const stripEl = makeEl('div');
  const boxEl = makeEl('div');
  boxEl.clientWidth = 360;
  const sp = { id: 'world', flyable: true };
  const locs = [{ id: 't1', kind: 'city', name: 'Northport', x: 0, z: -600 }];
  const wb = createWhereabouts({ getLocations: () => locs, getSpace: () => sp });
  const compass = createCompassStrip({
    getStrip: () => stripEl,
    getContainer: () => boxEl,
    getLocations: () => locs,
    getCamera: () => ({ x: 0, z: 0, yaw: 0 }),
    getWaypoint: () => ({ pos: { x: 200, z: -200 }, title: 'Watchtower' }),
    kindOf: wb.kindOf,
    placeOf: (loc, out) => {
      if (!wb.placeOf(loc)) return false;
      out.x = wb.placeAt.x;
      out.z = wb.placeAt.z;
      return true;
    },
    bearingOf,
    roundDistance: roundedDistance,
    formatDistance: distanceText,
    createElement: makeEl,
  });
  compass.build();
  assert.equal(stripEl.children.length, 5);
  compass.update(0.6);
  assert.ok(stripEl.style.transform.startsWith('translateX('));
  assert.equal(stripEl.children[0].children[0].textContent, 'Northport · 600 m');
});

test('hud frame, day clock, way-back and panel shell manage UI state cleanly', () => {
  assert.equal(formatDayClock(0), '00:00');
  assert.equal(formatDayClock(0.5), '12:00');
  assert.equal(formatDayClock(0.25), '06:00');

  const locName = makeEl();
  const locWay = makeEl();
  const card = makeEl();
  const toastEl = makeEl();
  let calls = 0;
  const hud = createHudFrame({
    getLocName: () => locName,
    getLocWay: () => locWay,
    getCard: () => card,
    getToast: () => toastEl,
    readWhereabouts: () => (++calls === 1 ? { name: 'Harbour', way: '200 m east of Pier' } : null),
  });
  hud.toast('Saved.', 1.0);
  assert.equal(toastEl.classList.contains('show'), true);
  hud.update(0.6);
  assert.equal(locName.textContent, 'Harbour');
  hud.update(0.5);
  assert.equal(toastEl.classList.contains('show'), false);

  const backBtn = makeEl('button');
  backBtn.hidden = true;
  let returnedTo = null;
  const wb = createWayBack({
    getButton: () => backBtn,
    onReturn: at => {
      returnedTo = at;
    },
    host: { setTimeout: () => 1, clearTimeout() {}, requestAnimationFrame: fn => fn() },
  });
  const unbind = wb.bind();
  wb.offer({ land: 'a', x: 0, z: 0 }, 'a', 10, 10);
  assert.equal(backBtn.hidden, true); // too close
  wb.offer({ land: 'a', x: 0, z: 0 }, 'a', 200, 0);
  assert.equal(backBtn.hidden, false);
  backBtn.dispatch('click');
  assert.deepEqual(returnedTo, { land: 'a', x: 0, z: 0 });
  unbind();

  let active = null;
  const panelEl = makeEl();
  panelEl.hidden = true;
  const shell = createPanelShell({
    canOpen: () => true,
    getActive: () => active,
    setActive: id => {
      active = id;
    },
    getElement: () => panelEl,
    host: { document: { pointerLockElement: null } },
  });
  shell.open('map');
  assert.equal(active, 'map');
  assert.equal(panelEl.hidden, false);
  shell.open('map');
  assert.equal(active, null);
  assert.equal(panelEl.hidden, true);
  const scroller = { offsetTop: 10, offsetParent: null, scrollTop: 0 };
  scrollItemIntoView(scroller, { offsetTop: 200, offsetParent: null }, 50);
  assert.equal(scroller.scrollTop, 140);
});

test('stage frame and world controls handle rotation, keyboard, touch and double-Space', () => {
  const body = makeEl('body');
  const root = makeEl('html');
  root.clientWidth = 390;
  root.clientHeight = 844;
  const win = makeEl('window');
  win.innerWidth = 390;
  win.innerHeight = 844;
  win.screen = { width: 390, height: 844 };
  win.scrollTo = () => {};
  const doc = makeEl('document');
  doc.body = body;
  doc.documentElement = root;
  doc.createElement = makeEl;
  const view = { rot: false, width: 0, height: 0 };
  let resized = 0;
  const stage = createStageFrame({
    view,
    isPhone: true,
    isTouch: true,
    onResize: () => resized++,
    host: {
      window: win,
      document: doc,
      getComputedStyle: () => ({ paddingLeft: '0px', paddingRight: '0px', paddingTop: '47px', paddingBottom: '34px' }),
      setTimeout: () => 1,
      clearTimeout() {},
      setInterval: () => 1,
      clearInterval() {},
      performance: { now: () => 1000 },
    },
  });
  assert.equal(view.rot, true);
  assert.equal(body.classList.contains('turned'), true);
  assert.ok(resized >= 1);
  stage.dispose();

  const canvas = makeEl('canvas');
  const keys = new Set();
  const pad = { joyId: -1, lookId: -1, x: 0, y: 0, up: 0, mouseDown: false, lockFail: false };
  let doubleSpaced = 0;
  const ctrl = createWorldControls({
    canvas,
    keys,
    pad,
    isPlaying: () => true,
    look() {},
    canDoubleSpace: () => true,
    onDoubleSpace: () => doubleSpaced++,
    host: { window: win, document: doc, performance: { now: () => 2000 } },
  });
  win.dispatch('keydown', { code: 'Space', timeStamp: 100, preventDefault() {} });
  win.dispatch('keydown', { code: 'Space', timeStamp: 250, preventDefault() {} });
  assert.equal(doubleSpaced, 1);
  win.dispatch('keyup', { code: 'Space' });
  assert.equal(keys.has('Space'), false);
  ctrl.dispose();
});

test('url router normalises slashes, parses slug routes, and dispatches deep links', () => {
  assert.equal(normalizeSlash('//world//map'), '/world/map');
  assert.equal(defaultSlug("The King's Gate"), 'the-king-s-gate');
  assert.equal(decodeRouteSegment('100%25'), '100%');
  assert.equal(decodeRouteSegment('100%'), '100%');
  assert.equal(decodeRouteSegment('%E0%A4%A'), '%E0%A4%A');
  assert.equal(parseRoutePath('location/100%').id, '100');
  const parsed = parseRoutePath('location/harbour-gate');
  assert.equal(parsed.kind, 'location');
  assert.equal(parsed.is('hg', 'The Harbour Gate'), true);
  assert.equal(parsed.is('other', 'West Wall'), false);

  const histCalls = [];
  const win = makeEl('window');
  const router = createUrlRouter({
    basePath: '/world/',
    isActive: () => true,
    getCurrentPath: () => 'map',
    onNavigate() {},
    getTitle: p => 'World: ' + p,
    host: {
      location: { pathname: '/world/', search: '?r=location/pier' },
      history: { replaceState: (...a) => histCalls.push(a), pushState() {} },
      document: { title: '' },
      window: win,
      performance: { now: () => 0 },
      setInterval: () => 1,
      clearInterval() {},
      setTimeout: () => 1,
    },
  });
  assert.equal(router.startPath, 'location/pier');
  assert.equal(histCalls[0][2], '/world/location/pier');
  router.forgetAddress();
  assert.equal(histCalls[1][2], '/world/');
});

test('url router follows a path at once or after arrival, holding the address bar while it settles', () => {
  const went = [],
    shown = [];
  let tick = null,
    now = 1000;
  const router = createUrlRouter({
    basePath: '/',
    isActive: () => true,
    getCurrentPath: () => 'title',
    onNavigate: p => went.push(p),
    getTitle: p => p,
    host: {
      location: { pathname: '/events', search: '' },
      history: { replaceState: (_s, _t, url) => shown.push(url), pushState() {} },
      document: { title: '' },
      window: makeEl('window'),
      performance: { now: () => now },
      setInterval: fn => ((tick = fn), 1),
      clearInterval() {},
      setTimeout: fn => fn(),
    },
  });
  router.start();
  router.follow('events');
  assert.deepEqual(went, ['events'], 'followed at once');
  tick();
  assert.deepEqual(went, ['events'], 'the start path is not followed a second time');
  assert.deepEqual(shown, ['/events'], 'the address bar is held while the page settles');
  now += 3000;
  tick();
  assert.equal(shown.at(-1), '/title');
  router.follow('location/pier', { afterArrival: true });
  assert.deepEqual(went, ['events'], 'not yet');
  tick();
  assert.deepEqual(went, ['events', 'location/pier'], 'followed on the next active poll');
});

test('url router syncs the address bar at once for a view a click changed, through a settle window', () => {
  const shown = [],
    doc = { title: '' };
  let tick = null,
    now = 1000,
    path = 'map',
    steps = 0, // new steps of history the next write is to take
    active = true;
  const router = createUrlRouter({
    basePath: '/',
    isActive: () => active,
    getCurrentPath: () => path,
    onNavigate() {},
    getTitle: p => 'World: ' + p,
    consumeHistoryMode: () => {
      const push = steps > 0;
      if (push) steps--;
      return { push, state: { page: true } };
    },
    host: {
      location: { pathname: '/map', search: '' },
      history: {
        replaceState: (_s, _t, url) => shown.push(url),
        pushState: (s, _t, url) => shown.push([url, s]),
      },
      document: doc,
      window: makeEl('window'),
      performance: { now: () => now },
      setInterval: fn => ((tick = fn), 1),
      clearInterval() {},
      setTimeout: fn => fn(),
    },
  });
  assert.deepEqual(shown, ['/map'], 'the address the page opened at');
  router.start();
  router.follow('events'); // a travel: the address bar is held for the settle window while it arrives
  path = 'wiki/location/pier'; // …and a click opens a page meanwhile, a new step of history
  steps = 1;
  tick();
  assert.deepEqual(shown, ['/map'], 'the poll waits out the settle window');
  router.sync();
  assert.deepEqual(shown.at(-1), ['/wiki/location/pier', { page: true }], 'sync writes what is shown at once, as a new step');
  assert.equal(doc.title, 'World: wiki/location/pier');
  router.sync();
  assert.equal(shown.length, 2, 'nothing new to write: nothing written, and the step is not spent twice');
  assert.equal(steps, 0, 'the step was taken by the write it was set for');
  path = 'map';
  tick();
  assert.equal(shown.length, 2, 'the settle window runs on: the poll is still held');
  now += 3000;
  tick();
  assert.equal(shown.at(-1), '/map', 'and writes what is shown once it has passed');
  router.follow('location/harbour-gate', { afterArrival: true });
  path = 'title';
  router.sync();
  assert.equal(shown.at(-1), '/map', 'a deep link still to arrive is left to arrive');
  tick();
  assert.deepEqual(shown.at(-1), '/map', 'and the bar is held while it arrives');
  active = false;
  router.sync();
  assert.equal(shown.at(-1), '/map', 'nothing is written while the world is not active');
});

test('relation graph OBB collision and SVG generation are deterministic', () => {
  assert.equal(boxesOverlapOBB({ x: 0, y: 0, w: 10, h: 10, angle: 0 }, { x: 15, y: 0, w: 10, h: 10, angle: 0 }), true);
  assert.equal(boxesOverlapOBB({ x: 0, y: 0, w: 10, h: 10, angle: 0 }, { x: 30, y: 0, w: 10, h: 10, angle: 0 }), false);

  const obstacles = [{ x: 100, y: 100, w: 23, h: 23 }];
  const placed = placeLinkLabel(
    { x: 100, y: 100, nameWidth: 30, cluster: 0 },
    { x: 260, y: 140, nameWidth: 30, cluster: 0 },
    'allies',
    obstacles,
  );
  assert.ok(Number.isFinite(placed.x1) && Number.isFinite(placed.label.x));

  const svg = renderRelationGraph({
    clusters: [{ title: 'Guild', people: ['a', 'b'] }],
    links: [{ title: 'Ties', rows: [['a', 'mentors', 'b']] }],
    layout: [
      {
        color: '#c88',
        box: [10, 10, 300, 200],
        spots: [
          [80, 90],
          [220, 90],
        ],
      },
    ],
    getName: id => (id === 'a' ? 'Mira' : 'Tovan'),
    renderAvatar: (id, name) => `<span>${name[0]}</span>`,
  });
  assert.ok(svg.includes('<svg class="pweb"') && svg.includes('Mira mentors Tovan'));
});

test('context-lost, build-freshness, portrait pixel conversion, screen picking and doorways', async () => {
  assert.equal(lowerQualityLevel('high'), 'medium');
  assert.equal(lowerQualityLevel('low'), 'low');

  const canvas = makeEl('canvas');
  const win = makeEl('window');
  const storage = new Map();
  const kept = [];
  let renewed = 0;
  const ctxWatch = watchContextLost({
    canvas,
    getQuality: () => 'high',
    isInWorld: () => true,
    keepOnce: q => kept.push(['once', q]),
    keepFit: q => kept.push(['fit', q]),
    hasManualChoice: () => null,
    onRenew: () => renewed++,
    host: {
      window: win,
      document: { hidden: false },
      sessionStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) },
      setTimeout: fn => fn(),
    },
  });
  canvas.dispatch('webglcontextlost');
  assert.deepEqual(kept, [
    ['once', 'medium'],
    ['fit', 'medium'],
  ]);
  assert.equal(renewed, 1);
  ctxWatch.dispose();

  assert.equal(extractBuildId('https://example.com/world/app-a1b2c3/main.js'), 'a1b2c3');
  assert.equal(extractBuildId('https://example.com/world/app/main.js'), null);
  const notified = [];
  const fresh = watchBuildFreshness({
    scriptUrl: 'https://example.com/world/app-111111/main.js',
    versionUrl: '/world/version.json',
    isInWorld: () => true,
    canRenewInWorld: () => false,
    onRenewInWorld() {},
    onNotify: msg => notified.push(msg),
    host: {
      document: { hidden: false, addEventListener() {}, removeEventListener() {} },
      location: { href: 'https://example.com/world/', replace() {} },
      sessionStorage: { getItem: () => null, setItem() {} },
      fetch: async () => ({ json: async () => ({ build: '222222' }) }),
      setTimeout: () => 1,
      clearTimeout() {},
      setInterval: () => 1,
      clearInterval() {},
    },
  });
  await fresh.ask(false);
  assert.equal(notified.length, 1);
  fresh.dispose();

  // Portrait pixel flip + gamma conversion
  // Portrait pixel flip + gamma conversion
  const src = new Uint8Array(2 * 2 * 4);
  src.set([128, 64, 32, 255], 0); // bottom-left -> top-left after flip
  const dst = new Uint8ClampedArray(2 * 2 * 4);
  const lit = convertPortraitPixels(src, 2, dst);
  assert.equal(lit, 1);
  assert.equal(dst[(1 * 2 + 0) * 4 + 3], 255);
  assert.ok(dst[(1 * 2 + 0) * 4] > 180);

  // Screen actor & tag picking
  const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 1000);
  cam.position.set(0, 2, 0);
  cam.lookAt(0, 2, -20);
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();
  const picked = pickScreenActor(
    [{ id: 'hero', x: 0, y: 1, z: -15, dist: 15, height: 1.8, group: { visible: true } }],
    cam,
    640,
    360,
    1280,
    720,
  );
  assert.equal(picked?.id, 'hero');
  const tag = pickScreenTag(
    [{ id: 'gate', x: 0, y: 2, z: -20, d: 20, a: 0.9, tw: 0.5, sp: { visible: true, scale: { x: 0.2, y: 0.04 } } }],
    cam,
    640,
    355,
    1280,
    720,
  );
  assert.equal(tag?.id, 'gate');

  // Doorway exit clearance & arming trigger
  const wallSouth = (x, z) => z > 0.5; // building lies to +z, open street to -z
  const exit = findClearExit(0, 0, wallSouth, () => 4);
  assert.ok(exit.z < -0.5 && !wallSouth(exit.x, exit.z));
  assert.equal(exit.y, 5.7);

  const door = { x: 0, y: 0, z: 0, armed: false };
  assert.equal(stepDoorwayTrigger(door, { x: 0, y: 1.7, z: 0 }, false), false); // unarmed
  assert.equal(stepDoorwayTrigger(door, { x: 10, y: 1.7, z: 0 }, false), false); // arms
  assert.equal(door.armed, true);
  assert.equal(stepDoorwayTrigger(door, { x: 0.5, y: 1.7, z: 0 }, false), true); // enters
  assert.equal(door.armed, false);
});
