import assert from 'node:assert/strict';
import test from 'node:test';
import { createSiteAddresses } from '../runtime/pages/site-addresses.js';

const shut = { id: 'quay', name: 'Northport Quay', space: 'valley' };
const coast = createSiteAddresses({
  getEvents: () => [{ id: 'dawn', title: 'The Harbour Dawn', space: 'valley' }],
  getLocations: () => [
    shut,
    { id: 'spire', name: 'The High Spire', space: 'highlands' },
    { id: 'shelf', name: 'The Long Shelf', space: 'cellar' },
  ],
  getVisions: () => [{ id: 'cellar', title: 'The Old Cellar' }],
  lands: ['valley', 'highlands'],
  setHosts: { cellar: 'highlands' },
  readingKinds: ['graph'],
  outsideOf: name => (['net-loft', 'loft'].includes(name) ? shut : undefined),
  movedScenes: {
    'the-last-bell': { at: 'spire', id: 'last_bell' },
    'a-net-mended': { space: 'loft' },
    'the-dark-stair': { space: 'cellar' },
    'over-the-hills': { space: 'highlands' },
  },
});

test('an address raises its land, or the space that stands alone', () => {
  assert.equal(coast.pageOfPath('scene/harbour-dawn'), 'valley', 'the first "the" may be left out');
  assert.equal(coast.pageOfPath('location/the-high-spire'), 'highlands');
  assert.equal(coast.pageOfPath('location/old-cellar'), 'cellar', 'a room is raised alone');
  assert.equal(coast.pageOfPath('location/long-shelf'), 'cellar', 'and so is it for a place within');
  assert.equal(coast.landOfPath('location/old-cellar'), 'highlands', 'though it stands on a land');
  assert.equal(coast.pageOfSpace('cellar'), 'cellar');
  assert.equal(coast.pageForSet('cellar', 'valley'), 'valley', 'a room goes on the page the visitor is on');
  assert.equal(coast.pageForSet('cellar'), 'highlands');
  assert.equal(coast.standsAlone('valley'), false);
});

test('an old address leads to where its room or its scene was', () => {
  assert.equal(coast.outdoors('location/net-loft'), 'location/northport-quay');
  assert.equal(coast.outdoors('scene/the-last-bell'), 'location/the-high-spire');
  assert.equal(coast.outdoors('scene/last-bell'), 'location/the-high-spire');
  assert.equal(coast.outdoors('scene/last_bell'), 'location/the-high-spire', 'by its old id too');
  assert.equal(coast.outdoors('scene/a-net-mended'), 'location/northport-quay', 'a room that is shut leads on outside');
  assert.equal(coast.outdoors('scene/the-dark-stair'), 'location/the-old-cellar');
  assert.equal(coast.outdoors('scene/over-the-hills'), 'location/highlands');
  assert.equal(coast.outdoors('scene/harbour-dawn'), 'scene/harbour-dawn');
  assert.equal(coast.outdoors(''), '');
});

test('an address that names nothing is known, and a page to read is no such address', () => {
  assert.deepEqual(coast.pageKinds, ['events', 'map', 'wiki', 'person', 'graph', 'settings', 'controls']);
  for (const known of ['', 'graph', 'wiki/craft/cog', 'location/valley', 'location/net-loft', 'location/cellar', 'scene/none'])
    assert.equal(coast.unknownPlace(known), false, known);
  for (const unknown of ['location/atlantis', 'nowhere', 'location/100%']) assert.equal(coast.unknownPlace(unknown), true, unknown);
});
