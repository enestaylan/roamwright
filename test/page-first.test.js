import assert from 'node:assert/strict';
import test from 'node:test';
import { createPageFirst } from '../runtime/loading/page-first.js';

const PAGE_KINDS = ['map', 'events', 'wiki', 'person'];

function recording(result = true) {
  const raises = [];
  let finish;
  const raise = (land, path) => {
    raises.push([land, path]);
    return new Promise(resolve => (finish = () => resolve(result)));
  };
  return { raises, raise, finish: () => finish() };
}

test('a page address opens with no land, and any other waits for one', () => {
  const pages = createPageFirst({ pageKinds: PAGE_KINDS, raise: async () => true });
  for (const path of ['map', 'events', 'wiki', 'wiki/places/the-harbour', 'person/a-ferryman', '/map/']) {
    assert.equal(pages.isPage(path), true, path);
    assert.equal(pages.opens(path), true, path);
  }
  for (const path of ['location/harbour-gate', 'scene/the-crossing', '', null]) {
    assert.equal(pages.isPage(path), false, String(path));
    assert.equal(pages.opens(path), false, String(path));
  }
  assert.equal(pages.stands(), false);
});

test('the first need raises its land once; needs while it rises wait on the same raise', async () => {
  const { raises, raise, finish } = recording();
  const pages = createPageFirst({ pageKinds: PAGE_KINDS, raise });
  const first = pages.need('coast', 'location/harbour-gate'),
    second = pages.need('hills', 'scene/the-crossing');
  assert.equal(first, second, 'one raise is shared');
  assert.deepEqual(raises, [['coast', 'location/harbour-gate']], 'raised at once, inside the caller');
  assert.equal(pages.stands(), false, 'not standing while it rises');
  finish();
  assert.equal(await first, true);
  assert.equal(pages.stands(), true);
  assert.equal(pages.opens('scene/the-crossing'), true, 'every address opens once a land stands');
  assert.equal(await pages.need('hills'), true, 'a later need resolves at once');
  assert.equal(raises.length, 1, 'no second land is raised');
});

test('a raise that fails is forgotten, so the next need raises again', async () => {
  let fail = true;
  const raises = [];
  const pages = createPageFirst({
    pageKinds: PAGE_KINDS,
    raise: async land => {
      raises.push(land);
      return !fail;
    },
  });
  assert.equal(await pages.need('coast'), false);
  assert.equal(pages.stands(), false);
  fail = false;
  assert.equal(await pages.need('coast'), true);
  assert.deepEqual(raises, ['coast', 'coast']);
});

test('a raise that throws rejects its needs and is tried again on the next', async () => {
  let calls = 0;
  const pages = createPageFirst({
    pageKinds: PAGE_KINDS,
    raise: () => {
      calls += 1;
      if (calls === 1) throw new Error('builder failed');
      return Promise.resolve(true);
    },
  });
  await assert.rejects(pages.need('coast'), /builder failed/);
  assert.equal(await pages.need('coast', null), true);
  assert.equal(calls, 2);
});

test('a land the world raised its own way stands, and no need raises another', async () => {
  const { raises, raise } = recording();
  const pages = createPageFirst({ pageKinds: PAGE_KINDS, raise });
  pages.landRaised();
  assert.equal(pages.stands(), true);
  assert.equal(pages.opens('location/harbour-gate'), true);
  assert.equal(await pages.need('coast', 'location/harbour-gate'), true);
  assert.deepEqual(raises, []);
});
