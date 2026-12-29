import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createQualityStore } from '../runtime/device/quality-store.js';

// A browser's storage, in memory.
function browser(kept = {}) {
  const box = new Map(Object.entries(kept)),
    area = {
      getItem: key => box.get(key) ?? null,
      setItem: (key, value) => box.set(key, String(value)),
      removeItem: key => box.delete(key),
    };
  return { box, storage: { localStorage: area, sessionStorage: area } };
}

test('a preset chosen by hand holds from visit to visit until another is chosen or it is taken back', () => {
  const { box, storage } = browser(),
    open = () => createQualityStore('w', { storage });
  assert.equal(open().keptChoice(), null);
  open().keepChoice('high');
  assert.equal(open().keptChoice(), 'high');
  open().keepChoice('low');
  assert.equal(open().keptChoice(), 'low');
  open().keepChoice(null);
  assert.equal(open().keptChoice(), null);
  assert.equal(box.size, 0);
});

test('without storage a choice is not kept, and nothing throws', () => {
  const refuse = () => {
      throw new Error('no storage');
    },
    area = { getItem: refuse, setItem: refuse, removeItem: refuse },
    store = createQualityStore('w', { storage: { localStorage: area, sessionStorage: area } });
  store.keepChoice('high');
  assert.equal(store.keptChoice(), null);
});

test('a world that opens on a level keeps it until the visitor chooses, Automatic too', () => {
  const { storage } = browser(),
    open = (more = {}) => createQualityStore('w', { storage, first: 'high', ...more });
  assert.equal(open().keptChoice(), 'high');
  assert.equal(open({ device: { aim: 'performance' } }).keptChoice(), null, 'a phone opens on what suits it');
  open().keepChoice(null);
  assert.equal(open().keptChoice(), null, 'Automatic was chosen, and holds on the next visit');
  open().keepChoice('low');
  assert.equal(open().keptChoice(), 'low');
});
