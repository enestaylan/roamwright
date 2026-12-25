// The title's backdrop covers the page with an opaque canvas: black until painted, so it is unseen until its first picture.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createTitleBackdrop } from '../rendering/pages/title-backdrop.js';

test('the canvas is unseen until its first picture is painted, from the back to the front, with kinds of the world’s own', () => {
  const waiting = [],
    painted = [];
  const canvas = {
    style: {},
    clientWidth: 320,
    clientHeight: 200,
    getContext: () => ({}),
    toBlob() {},
  };
  const host = {
    document: { createElement: () => assert.fail('the world paints its own picture here') },
    performance: { now: () => 0 },
    requestAnimationFrame: run => waiting.push(run),
    cancelAnimationFrame() {},
  };
  const backdrop = createTitleBackdrop(canvas, {
    host,
    shade: null,
    veil: null,
    layers: [{ kind: 'near' }, { kind: 'far', depth: -1, reach: 3 }],
    kinds: {
      near: { make: () => 'near', draw: ({ width }, made) => painted.push([made, width, canvas.style.visibility]) },
      far: {
        row: { reach: 2 },
        make: (_, { reach }) => `far ${reach}`,
        draw: ({ width }, made) => painted.push([made, width, canvas.style.visibility]),
      },
    },
  });
  assert.equal(canvas.style.visibility, 'hidden');
  while (!painted.length) waiting.shift()(100);
  assert.deepEqual(painted, [
    ['far 3', 320, 'hidden'],
    ['near', 320, 'hidden'],
  ]);
  assert.equal(canvas.style.visibility, '');
  backdrop.stop();
});

test('a kind that is not there is told, with the one that was meant', () => {
  const canvas = { style: {}, getContext: () => ({}) };
  assert.throws(() => createTitleBackdrop(canvas, { layers: [{ kind: 'cloud' }] }), /no kind of layer "cloud" \(did you mean "clouds"\?\)/);
});
