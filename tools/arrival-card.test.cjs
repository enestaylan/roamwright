'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { followArrivalCard } = require('./arrival-card.cjs');
const { fakeDriver } = require('./fake-driver.cjs');

test('the card is read at even steps, and a hidden one is told as such', async t => {
  t.mock.method(console, 'log', () => {});
  let looks = 0;
  const document = {
      querySelector: selector =>
        selector.includes(':not([hidden])') ? (++looks > 1 && looks < 4 ? {} : null) : { textContent: 'The mill' },
    },
    driver = fakeDriver({ space: { id: 'valley' } }, { globals: { document, location: { pathname: '/location/mill' } } });
  assert.deepEqual(await followArrivalCard(driver, { seconds: 1 }), {
    land: 'valley',
    path: '/location/mill',
    seen: ['-', 'The mill', 'The mill', '-'],
  });
  assert.deepEqual(driver.did.filter(([deed]) => deed === 'wait').length, 4);
  assert.deepEqual(driver.did.at(-1), ['close', 'browser']);
});
