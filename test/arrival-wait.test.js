import assert from 'node:assert/strict';
import test from 'node:test';
import { createArrivalWait } from '../runtime/loading/arrival-wait.js';
import { fakePage } from '../tools/fake-page.mjs';

const later = ms => new Promise(resolve => setTimeout(resolve, ms));

test('whoever goes to a place that is not ready is told so after a moment, and only of the last they asked for', async () => {
  const { document } = fakePage(),
    wait = createArrivalWait({ text: 'Preparing the place', doc: document, after: 20 }),
    bar = () => document.body.children.find(({ className }) => className.includes('ld-bar'));
  assert.equal(wait(null), null);
  assert.equal(await wait(later(1)), true);
  await later(40);
  assert.equal(bar(), undefined, 'nothing flashes by');
  let come;
  const first = wait(later(60));
  const last = wait(new Promise(resolve => (come = resolve)));
  assert.equal(await first, false);
  await later(100);
  assert.equal(bar().hidden, false, 'the place first asked for is ready, the last not');
  assert.equal(bar().querySelector('span').textContent, 'Preparing the place');
  come();
  assert.equal(await last, true);
  await later(0);
  assert.equal(bar().hidden, true);
  await assert.rejects(wait(Promise.reject(new Error('missing ground'))), /missing ground/);
  const pending = wait(new Promise(() => {}));
  wait.dispose();
  assert.equal(await pending, false);
});
