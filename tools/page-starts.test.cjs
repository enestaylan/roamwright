'use strict';
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const test = require('node:test');
const { tellNoStart } = require('./page-starts.cjs');

test('a page that throws and does not start is said and closed, by whose it is; one that starts all the same is left alone', async t => {
  const said = [];
  t.mock.method(console, 'log', line => said.push(line));
  const page = (url, started) => ({
    events: new EventEmitter(),
    closed: false,
    once(name, call) {
      this.events.once(name, call);
    },
    evaluate: async () => started,
    url: () => url,
    async close() {
      this.closed = true;
    },
  });
  const pages = [page('http://after.test/', false), page('http://before.test/map/', false), page('http://after.test/map/', true)];
  const opened = [...pages];
  const chromium = { launch: async () => ({ newContext: async () => new EventEmitter(), newPage: async () => opened.shift() }) };
  const notStarted = tellNoStart(chromium, 'WORLD', 'http://before.test/', 1);
  const browser = await chromium.launch();
  for (const _ of pages) (await browser.newPage()).events.emit('pageerror', new Error('no such shader'));
  await new Promise(resolve => setTimeout(resolve, 50));
  assert.deepEqual(
    pages.map(({ closed }) => closed),
    [true, true, false],
  );
  assert.deepEqual(notStarted, ['http://after.test/', 'http://before.test/map/']);
  assert.deepEqual(said, [
    'PAGE ERROR the page does not start: no such shader (http://after.test/)',
    'PAGE ERROR the page it is compared with does not start: no such shader (http://before.test/map/)',
  ]);
});
