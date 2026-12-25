'use strict';
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const test = require('node:test');
const { openDone } = require('./page-done.cjs');

/** A page that loads and says it is done, each when `loads` and `done` settle. */
const pageOf = (loads, done) => Object.assign(new EventEmitter(), { goto: () => loads, waitForFunction: () => done });
const never = new Promise(() => {});
const answer = (status, type) => ({ status: () => status, url: () => `/${type}.js`, request: () => ({ resourceType: () => type }) });

test('a page that breaks ends the wait at its first error, while it loads or after; one that draws is waited for', async () => {
  for (const page of [pageOf(never, never), pageOf(Promise.resolve(), never)]) {
    const open = openDone(page, 'figure.html', 180_000);
    setImmediate(() => page.emit('pageerror', new TypeError("reading 'look'")));
    await assert.rejects(open, /the page broke: reading 'look'/);
  }
  const lacks = pageOf(never, never);
  const open = openDone(lacks, 'figure.html', 180_000);
  lacks.emit('response', answer(200, 'script'));
  lacks.emit('response', answer(404, 'image'));
  lacks.emit('response', answer(404, 'script'));
  await assert.rejects(open, /lacks a script: 404 \/script\.js/);
  const fine = pageOf(Promise.resolve(), Promise.resolve());
  await openDone(fine, 'figure.html', 1000);
  assert.deepEqual([fine.listenerCount('pageerror'), fine.listenerCount('response')], [0, 0]);
  await assert.rejects(openDone(pageOf(Promise.reject(new Error('Timeout 1000ms')), never), 'figure.html', 1000), /Timeout/);
});
