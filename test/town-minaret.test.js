import assert from 'node:assert/strict';
import test from 'node:test';
import { MINARET, minaretParts, partsAt, SPIRE_TOWER, spireCap, spireTower, towerParts } from '../geometry/towns/town-minaret.js';
import { DRESS_LAYOUT, NO_DOOR_FACE, unpackFarDress } from '../geometry/towns/window-dress.js';

const top = parts => Math.max(...parts.map(p => p.y + (p.kind === 'dome' ? p.sy / 2 : p.sy)));
const finite = parts => parts.every(p => ['x', 'y', 'z', 'sx', 'sy', 'sz', 'ry'].every(k => Number.isFinite(p[k])));

test('a minaret rises from its foot to its height, every part finite and standing on the one below', () => {
  for (const cap of ['onion', 'needle']) {
    const parts = minaretParts({ height: 24, cap });
    assert.ok(finite(parts));
    assert.equal(Math.min(...parts.map(p => p.y)), 0);
    assert.ok(Math.abs(top(parts) - 24) < 1e-9, `${cap} tops out at ${top(parts)}`);
    assert.ok(parts.every(p => p.sx > 0 && p.sy > 0 && p.sz > 0));
  }
});

test('each balcony is a ring wider than the shaft, and the shaft narrows above the lowest', () => {
  const one = minaretParts(),
    two = minaretParts({ balconies: [0.45, 0.7] });
  const rings = parts => parts.filter(p => p.kind === 'cyl' && p.sx > MINARET.radius * 2 * 1.1).length;
  assert.equal(rings(two) - rings(one), 3, 'a balcony adds a corbel, a floor and a parapet');
  const shafts = two.filter(p => p.kind === 'cyl' && p.col === MINARET.stone && p.sy > 1);
  assert.ok(shafts.at(-1).sx < shafts[0].sx);
});

test('the far outline keeps the foot, the shaft and the cap, and leaves out the small trim', () => {
  const parts = minaretParts();
  const far = parts.filter(p => p.far);
  assert.ok(far.length > 2 && far.length < parts.length);
  assert.equal(far[0].kind, 'box');
  assert.ok(Math.abs(top(far) - MINARET.height) < 0.05 * MINARET.height, 'the far outline reaches nearly the tip');
});

test('a spire is a drum under a cone, its finial at its height, widest at its cornice', () => {
  const parts = spireCap({ radius: 1.2, height: 10 });
  assert.ok(finite(parts));
  assert.ok(Math.abs(top(parts) - 10) < 1e-9);
  const cone = parts.find(p => p.kind === 'cone');
  assert.equal(cone.sx, 2.4);
  assert.ok(Math.max(...parts.map(p => p.sx)) > cone.sx);
});

test('parts placed in the world are moved and turned about the foot, their sizes kept', () => {
  const parts = [{ kind: 'box', x: 1, y: 2, z: 0, sx: 1, sy: 1, sz: 1, ry: 0.1, col: 0, far: true }];
  const [p] = partsAt(parts, 10, 5, -3, Math.PI / 2);
  assert.ok(Math.abs(p.x - 10) < 1e-12 && Math.abs(p.z - -4) < 1e-12, 'a quarter turn takes local east to north');
  assert.equal(p.y, 7);
  assert.equal(p.ry, 0.1 + Math.PI / 2);
  assert.equal(parts[0].x, 1, 'the frame list is left as it was');
});

test('a spire tower is a square shaft under a needle, its tip at the shaft and needle together, and towerParts picks by form', () => {
  const parts = spireTower({ shaft: 12, needle: 7 });
  assert.ok(finite(parts));
  assert.ok(Math.abs(top(parts) - 19) < 1e-9);
  assert.equal(parts[0].kind, 'box');
  assert.equal(parts[0].sx, SPIRE_TOWER.width);
  assert.ok(Math.abs(top(parts.filter(p => p.far)) - 19) < 0.1 * 19, 'the far outline keeps the needle');
  assert.deepEqual(towerParts({ form: 'spire', shaft: 12, needle: 7 }), parts);
  assert.deepEqual(towerParts({ height: 22 }), minaretParts({ height: 22 }));
});

test("a tower's walls dress far as plain stone: every face blank, no door", () => {
  for (const form of ['minaret', 'spire'])
    for (const p of towerParts({ form }).filter(q => q.far && (q.kind === 'box' || q.kind === 'cyl'))) {
      const d = unpackFarDress(p.dress);
      assert.equal(d.layout, DRESS_LAYOUT.courtyard, `${form} ${p.kind}`); // a dressed layout: an undressed wall draws its own grid
      assert.equal(d.blank, 15, `${form} ${p.kind}`);
      assert.equal(d.doorFace, NO_DOOR_FACE, `${form} ${p.kind}`);
    }
});
