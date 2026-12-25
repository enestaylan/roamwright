import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { colonnade, columnStack, plainColumn } from '../geometry/towns/portico.js';
import { C, plainUnitShapes } from '../geometry/builder/primitives.js';

const shapes = plainUnitShapes();

// A builder that only remembers what it was asked for.
function ledger() {
  const calls = [];
  return {
    calls,
    add: (geometry, color, matrix) => calls.push({ kind: 'add', color, y: matrix.elements[13], sy: matrix.elements[5] }),
    box: (x, y, z, w, h, d, color) => calls.push({ kind: 'box', x, y, z, w, h, d, color }),
  };
}

test('a column stacks its drums from its floor up and returns its top', () => {
  const B = ledger(),
    top = columnStack(B, 2, 1, 3, { parts: plainColumn(0.6, 4), color: C(0x808080), shapes });
  assert.equal(B.calls.length, 4);
  assert.deepEqual(
    B.calls.map(c => c.kind),
    ['add', 'add', 'add', 'box'],
  );
  assert.ok(Math.abs(B.calls[1].y - 1.32) < 1e-9, 'the shaft stands on its base');
  assert.ok(Math.abs(top - (1 + 0.32 + 4 + 0.24 + 0.3)) < 1e-9);
  assert.equal(B.calls[3].z, -3, 'placed at (u, y, -v)');
});

test('a colonnade lays its columns along its axis about its middle, and its beams over their tops', () => {
  for (const axis of ['u', 'v']) {
    const B = ledger(),
      solid = [],
      top = colonnade(B, {
        along: axis,
        line: 5,
        center: 10,
        count: 4,
        spacing: 3,
        y: 0,
        parts: [{ width: 0.6, height: 3 }],
        beams: [
          { length: 11, height: 0.5, depth: 1 },
          { at: 7, up: 0.5, length: 11, height: 0.2, depth: 4 },
        ],
        color: C(0xaaaaaa),
        solid: (u, v) => solid.push([u, v]),
        shapes,
      });
    assert.equal(top, 3);
    const spots = solid.map(([u, v]) => (axis === 'u' ? u : v));
    assert.deepEqual(spots, [5.5, 8.5, 11.5, 14.5]);
    const [ent, roof] = B.calls.filter(c => c.kind === 'box');
    assert.equal(ent.y, 3);
    assert.equal(roof.y, 3.5);
    if (axis === 'u') assert.deepEqual([ent.x, ent.z, ent.w, ent.d, roof.z], [10, -5, 11, 1, -7]);
    else assert.deepEqual([ent.x, ent.z, ent.w, ent.d, roof.x], [5, -10, 1, 11, 7]);
  }
});

test('a shade given as a function of the column alternates its colour; none leaves the colour as it is', () => {
  const B = new GB();
  const parts = [{ width: 0.6, height: 3, shade: i => (i % 2 ? 0.8 : 1) }];
  const L = ledger();
  colonnade(L, { line: 0, center: 0, count: 2, spacing: 2, y: 0, parts, color: C(0x808080), shapes });
  assert.notDeepEqual(L.calls[0].color, L.calls[1].color);
  const P = ledger(),
    grey = C(0x808080);
  colonnade(P, { line: 0, center: 0, count: 1, spacing: 2, y: 0, parts: [{ width: 0.6, height: 3 }], color: grey, shapes });
  assert.equal(P.calls[0].color, grey);
  colonnade(B, { line: 0, center: 0, count: 3, spacing: 2, y: 0, parts: plainColumn(0.5, 3), color: C(0x808080), shapes });
  assert.ok(B.count > 0, 'it builds into a real builder');
});
