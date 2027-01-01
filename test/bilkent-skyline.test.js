/** The far places are seen from inside the border, by the same address on the map and on their own pages. */
import test from 'node:test';
import assert from 'node:assert/strict';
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
    world = { views: { standAt: view => view }, visitor: { hover: stand => stood.push(stand) } },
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
    world = { views: { standAt: row => row }, visitor: { where: () => place, hover: row => visits.push(row) } },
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
