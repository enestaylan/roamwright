/** The far places are seen from inside the border, by the same address on the map and on their own pages. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { farGroundOf } from '../geometry/land/ring-land.js';
import { farCountryJobs } from '../geometry/towns/far-country.js';
import { createSightRay } from '../rendering/world/world-tells.js';
import { bareLand } from '../examples/bilkent/levels.js';
import { createNamedViews } from '../runtime/visitor/named-views.js';
import { aroundCampus } from '../examples/bilkent/around/country.js';
import { LOOKOUTS } from '../examples/bilkent/around/skyline.js';
import { BORDER } from '../examples/bilkent/around/hold.js';
import { LANDMARKS } from '../examples/bilkent/around/landmarks.js';
import { groups, places, views } from '../examples/bilkent/place.js';
import { PAGES } from '../examples/bilkent/pages.js';
import { createWorldAddresses } from '../rendering/world/world-addresses.js';
import { worldData } from '../rendering/world/world-data.js';
import { fakePage } from '../tools/fake-page.mjs';

test('every skyline name has one view inside the border and the map leads to that view', () => {
  const { border } = BORDER,
    sights = places.filter(place => place.sight),
    { given } = worldData({ places, views, search: { entries: groups } }),
    stood = [],
    world = { views: { standAt: view => view, hover: view => stood.push(view) }, visitor: {} },
    { list, goTo } = createWorldAddresses(world, {
      given,
      name: 'Campus',
      start: {},
      isIn: () => true,
      host: { location: { pathname: '/campus.html' } },
    });
  for (const { x, z } of LANDMARKS) assert.ok(sights.some(({ sight }) => sight[0] === x && sight[2] === z));
  for (const place of sights) {
    const row = list.rowOf(place),
      slug = list.slugOf(row),
      view = views.find(each => each.place === place.name);
    assert.ok(
      PAGES.places.some(page => page.slug === slug),
      slug,
    );
    assert.equal(list.find('location/' + slug), row);
    assert.deepEqual([view.eye[0], view.eye[2]], [place.x, place.z]);
    assert.ok(border.away(place.x, place.z) < border.reach - BORDER.softBorder);
    assert.ok(border.away(place.sight[0], place.sight[2]) > border.reach);
    assert.deepEqual(view.look, place.sight);
    assert.equal(view.level, 0);
    goTo(place);
    assert.equal(stood.at(-1), view);
  }
});

test('passing a lookout leaves the skyline address alone, travelling to it and reopening it lead to the view', () => {
  const place = places.find(row => row.sight),
    view = views.find(row => row.place === place.name),
    host = fakePage(),
    { given } = worldData({ places: [place], views: [view] }),
    visits = [],
    world = { views: { standAt: row => row, hover: row => visits.push(row) }, visitor: { where: () => place } },
    open = () => createWorldAddresses(world, { given, name: 'Campus', start: {}, isIn: () => true, host });
  host.history.replaceState(null, '', '/campus/');
  const first = open();
  first.start();
  host.tick();
  assert.equal(host.location.pathname, '/campus/');
  first.goTo(place);
  assert.equal(host.location.pathname, '/campus/location/atakule/');
  first.dispose();
  const again = open();
  assert.equal(again.view(), view.name);
  again.begin();
  assert.deepEqual(visits, [view, view]);
  again.dispose();
});

test('a lookout keeps its lens on arrival until the visitor flies on', async () => {
  const host = fakePage(),
    camera = new PerspectiveCamera(68, 16 / 9),
    { given } = worldData({ places, views, search: { entries: groups } });
  let hour,
    flying = false,
    finish;
  const visitor = {
    where: () => camera.position,
    going: () => flying,
    begin: fly => (flying = fly),
    end: () => (flying = false),
    hover({ eye, look }) {
      flying = true;
      camera.position.set(...eye);
      camera.lookAt(...look);
    },
  };
  const named = createNamedViews({ views, host, camera, visitor, groundAt: () => 0, setHour: value => (hour = value) }),
    world = { views: named, visitor },
    open = () => createWorldAddresses(world, { given, name: 'Campus', start: {}, isIn: () => true, host });
  host.history.replaceState(null, '', '/campus/');
  const addresses = open();
  addresses.start();
  host.tick();
  for (const view of LOOKOUTS) {
    const place = places.find(row => row.name === view.place);
    for (const go of [
      () => addresses.goTo(place),
      () => addresses.goTo({ place }),
      () => {
        const page = open();
        assert.equal(page.view(), view.name);
        page.begin();
        page.dispose();
      },
    ]) {
      hour = 4;
      go();
      named.update(1 / 60);
      assert.ok(flying);
      assert.deepEqual(camera.position.toArray(), view.eye);
      assert.equal(camera.fov, view.fov, view.name);
      assert.equal(hour, view.hour);
      named.press({ code: 'KeyW' });
      assert.equal(camera.fov, 68);
      assert.equal(named.now(), null);
    }
  }
  const [first, last] = places.filter(row => row.sight);
  world.comeTo = () => new Promise(resolve => (finish = resolve));
  addresses.goTo(first);
  world.comeTo = () => null;
  addresses.goTo(last);
  finish();
  await Promise.resolve();
  assert.equal(named.now().place, last.name);
  camera.position.y += 0.1; // a touch control can lift the visitor without a key
  named.update(1 / 60);
  assert.equal(camera.fov, 68);
  assert.equal(named.now(), null);
  named.dispose();
  addresses.dispose();
});

test('the skyline views clear the intervening ridges down to the lower roofs', () => {
  const { heightAt } = aroundCampus(),
    hidden = [];
  for (const {
    name,
    eye: [x, y, z],
    look: [tx, top, tz],
  } of LOOKOUTS) {
    // A summit can clear a ridge while the whole district below it is still hidden.
    const roof = Math.min(top, heightAt(tx, tz) + 10),
      distance = Math.hypot(tx - x, tz - z);
    for (let r = 0; r < distance - 100; r += 20) {
      const t = r / distance;
      if (y + t * (roof - y) <= heightAt(x + t * (tx - x), z + t * (tz - z))) {
        hidden.push(name);
        break;
      }
    }
  }
  assert.deepEqual(hidden, []);
});

test('each skyline name has an open ray across the local and distant land', () => {
  const { relief } = farCountryJobs(aroundCampus)['far country']({ part: 'land' }),
    farGround = farGroundOf(relief),
    ray = createSightRay({ groundAt: (x, z) => farGround(x, z) ?? bareLand(x, z) }),
    met = new Vector3();
  for (const { name, eye, look } of LOOKOUTS) {
    const from = new Vector3(...eye),
      way = new Vector3(...look).sub(from),
      distance = way.length();
    assert.equal(farGround(from.x, from.z), null);
    assert.ok(Number.isFinite(farGround(look[0], look[2])));
    assert.equal(ray(from, way.normalize(), met, distance), null, name);
  }
});
