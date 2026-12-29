// What goes wrong on a page is written down, whoever tells it; and the links that open a page's own addresses in place.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPageLog } from '../runtime/pages/page-log.js';
import { openSiteLinks } from '../runtime/pages/site-links.js';

function pageOf() {
  const page = new EventTarget(),
    said = [];
  return Object.assign(page, {
    said,
    console: { error: (...args) => said.push(args), warn: (...args) => said.push(args) },
    navigator: { userAgent: 'A browser' },
    screen: { width: 800, height: 600 },
    devicePixelRatio: 2,
    performance,
    location: new URL('https://haven.test/world/wiki'),
    localStorage: { getItem: () => null, setItem() {} },
    setTimeout: () => 1,
  });
}

test('the console, what nobody caught and what the world notes are one log; the console says them still', () => {
  const page = pageOf();
  let missing = 0;
  const log = createPageLog({ storageKey: 'haven:log', page, onMissing: () => missing++ });
  page.console.warn('no wheel', { at: 'the mill' });
  page.dispatchEvent(Object.assign(new Event('error'), { message: 'Broken', filename: 'mill.js', lineno: 7 }));
  page.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: 'Failed to fetch dynamically imported module: mill.js' }));
  assert.deepEqual(
    log.readLog().map(({ kind, text }) => `${kind}: ${text}`),
    [
      'note: visit: A browser, 800 x 600 at 2',
      'warn: no wheel {"at":"the mill"}',
      'error: Broken (mill.js:7)',
      'error: unhandled: Failed to fetch dynamically imported module: mill.js',
    ],
  );
  assert.equal(page.said.length, 1);
  assert.equal(missing, 1);
  log.dispose();
  page.console.error('after');
  page.dispatchEvent(Object.assign(new Event('error'), { message: 'after' }));
  assert.equal(log.readLog('error').length, 2);
});

test('a link to a page of the site opens in place; a place, another site and a new tab are the browser’s', () => {
  const opened = [],
    page = {
      location: new URL('https://haven.test/world/'),
      history: { pushState: (_, __, to) => opened.push(to) },
      document: { title: '' },
    };
  let isOpenTo = true;
  const follow = openSiteLinks({
    ...{ base: '/world/', page, isOpenTo: () => isOpenTo, open: path => opened.push(path), titleOf: path => `Haven: ${path}` },
    isPage: path => !path.startsWith('location/'),
  });
  const click = (href, more = {}) => {
    let stopped = false;
    follow({ target: { closest: () => ({ href }) }, preventDefault: () => (stopped = true), ...more });
    return stopped;
  };
  assert.equal(click('/world/events/'), true);
  assert.deepEqual([...opened, page.document.title], ['/world/events/', 'events', 'Haven: events']);
  assert.equal(click('/world/location/mill'), false);
  assert.equal(click('https://other.test/world/events'), false);
  assert.equal(click('/world/'), false);
  assert.equal(click('/world/events', { metaKey: true }), false);
  isOpenTo = false;
  assert.equal(click('/world/events'), false);
  follow({ target: { closest: () => null } });
  assert.equal(opened.length, 2);
});
