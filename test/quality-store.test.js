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
