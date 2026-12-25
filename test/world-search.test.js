import assert from 'node:assert/strict';
import test, { mock } from 'node:test';
import { allowedEdits, editDistance } from '../runtime/kinds/nearest-word.js';
import { createWorldSearchIndex, normalizeSearchWords } from '../runtime/search/world-search.js';
import { createSpotPicker, findStandSpot } from '../runtime/search/world-search-spot.js';
import { WORLD_SEARCH_CSS } from '../runtime/search/world-search-style.js';
import { createWorldSearchBox } from '../runtime/search/world-search-box.js';

function makeDom() {
  const styles = [];
  const docListeners = new Map();
  let focused = null;

  function makeEl(tag) {
    const attrs = new Map();
    const classes = new Set();
    const listeners = new Map();
    const children = [];
    const el = {
      tagName: tag.toUpperCase(),
      id: '',
      className: '',
      hidden: false,
      value: '',
      placeholder: '',
      type: '',
      scrollTop: 0,
      dataset: {},
      children,
      parentNode: null,
      _text: '',
      _html: '',
      get textContent() {
        return this._text;
      },
      set textContent(v) {
        this._text = String(v);
        this._html = '';
      },
      get innerHTML() {
        return this._html;
      },
      set innerHTML(v) {
        this._html = String(v);
        if (v === '') children.length = 0;
      },
      setAttribute(k, v) {
        attrs.set(k, String(v));
      },
      getAttribute(k) {
        return attrs.has(k) ? attrs.get(k) : null;
      },
      removeAttribute(k) {
        attrs.delete(k);
      },
      classList: {
        add: (...c) => c.forEach(x => classes.add(x)),
        remove: (...c) => c.forEach(x => classes.delete(x)),
        contains: c => classes.has(c),
      },
      appendChild(child) {
        child.parentNode = el;
        children.push(child);
        return child;
      },
      remove() {
        if (!el.parentNode) return;
        const idx = el.parentNode.children.indexOf(el);
        if (idx >= 0) el.parentNode.children.splice(idx, 1);
        el.parentNode = null;
      },
      contains(target) {
        if (target === el) return true;
        return children.some(c => c.contains(target));
      },
      closest(selector) {
        if (selector === 'li[data-index]' && el.tagName === 'LI' && 'index' in el.dataset) return el;
        return el.parentNode?.closest?.(selector) ?? null;
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      removeEventListener(type, fn) {
        const list = listeners.get(type);
        if (list)
          listeners.set(
            type,
            list.filter(f => f !== fn),
          );
      },
      dispatch(type, evt = {}) {
        const e = { target: el, preventDefault() {}, stopPropagation() {}, ...evt };
        for (const fn of listeners.get(type) ?? []) fn(e);
        return e;
      },
      focus() {
        focused = el;
      },
      select() {},
      scrollIntoView() {},
    };
    return el;
  }

  const head = makeEl('head');
  const mount = makeEl('div');
  const doc = {
    head: {
      appendChild(s) {
        styles.push(s);
        head.appendChild(s);
      },
      prepend(s) {
        this.appendChild(s);
      },
    },
    getElementById(id) {
      return styles.find(s => s.id === id) ?? null;
    },
    createElement: makeEl,
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = docListeners.get(type);
      if (list)
        docListeners.set(
          type,
          list.filter(f => f !== fn),
        );
    },
    dispatch(type, evt = {}) {
      for (const fn of docListeners.get(type) ?? []) fn(evt);
    },
  };
  return { doc, mount, styles, getFocused: () => focused };
}

test('normalizeSearchWords strips diacritics and internal apostrophes', () => {
  assert.deepEqual(normalizeSearchWords("O'Brien's Crème Bay"), ['obriens', 'creme', 'bay']);
  assert.deepEqual(normalizeSearchWords('K’Rel N’Vahr'), ['krel', 'nvahr']);
  assert.deepEqual(normalizeSearchWords('North-East Gate'), ['north', 'east', 'gate']);
});

test('editDistance handles insertions, deletions, substitutions, transpositions, and early cutoff', () => {
  assert.equal(editDistance('harbor', 'harbour', 2), 1);
  assert.equal(editDistance('grifin', 'griffin', 2), 1);
  assert.equal(editDistance('oakhaven', 'oakheven', 2), 1);
  assert.equal(editDistance('wolf', 'dragon', 1), 2);
  assert.equal(allowedEdits(3), 0);
  assert.equal(allowedEdits(5), 1);
  assert.equal(allowedEdits(8), 2);
  assert.equal(allowedEdits(12), 3);
});

test('createWorldSearchIndex ranks exact, apostrophe-free, typo, alias, and nearest-fallback queries', () => {
  const entries = [
    { id: 'c1', name: 'Oakhaven', kind: 'city', spots: [{ space: 'main', x: 0, z: 0 }] },
    { id: 'c2', name: 'Oakhaven Harbour', kind: 'place', spots: [{ space: 'main', x: 40, z: 0 }] },
    {
      id: 'r1',
      name: "K'Rel Nomads",
      kind: 'people',
      spots: [
        { space: 'main', x: 10, z: 10 },
        { space: 'main', x: 20, z: 20 },
      ],
    },
    { id: 'r2', name: "K'Rel Nomads Camp", kind: 'place', spots: [{ space: 'main', x: 12, z: 12 }] },
    { id: 'a1', name: 'Steppe Bison', kind: 'animal', aliases: ['Bison'], spots: [{ space: 'main', x: 100, z: 100 }] },
    { id: 'p1', name: 'Captain Rowan', kind: 'person', aliases: ['Rowan the Grey'], spots: [{ space: 'main', x: 5, z: 5 }] },
    { id: 's1', name: 'Silver Hawk', kind: 'ship', sceneOnly: true, spots: [{ space: 'harbour', x: 0, z: 0 }] },
    { id: 'empty', name: 'Ghost Entry', kind: 'place', spots: [] },
  ];
  const index = createWorldSearchIndex(entries);
  assert.equal(index.byId.has('empty'), false);

  assert.equal(index.search('oakhaven').matches[0].id, 'c1');
  assert.equal(index.search('oakhven').matches[0].id, 'c1');
  assert.equal(index.search('krel nomads').matches[0].id, 'r1');
  assert.equal(index.search('krelnomads').matches[0].id, 'r1');
  assert.equal(index.search('bison').matches[0].id, 'a1');
  assert.equal(index.search('bisons').matches[0].id, 'a1');
  assert.equal(index.search('rowan').matches[0].id, 'p1');
  assert.equal(index.search('sliver hawk').matches[0].id, 's1');

  const miss = index.search('oakhxxxx');
  assert.equal(miss.matches.length, 0);
  assert.ok(miss.nearest.length > 0);
  assert.equal(miss.nearest[0].id, 'c1');
});

test('createSpotPicker visits all spots without immediate repeats across cycles and round-trips state', () => {
  let s = 12345;
  const rng = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const picker = createSpotPicker({ random: rng });

  // Single spot always returns 0.
  assert.deepEqual(picker.pick('solo', 1), { index: 0, visit: 1, total: 1 });
  assert.deepEqual(picker.pick('solo', 1), { index: 0, visit: 1, total: 1 });

  // Multi-spot: never repeats consecutive picks across 5 cycles, and covers every index each cycle.
  let prev = -1;
  for (let cycle = 0; cycle < 5; cycle++) {
    const seen = new Set();
    for (let step = 1; step <= 6; step++) {
      const res = picker.pick('herd', 6);
      assert.equal(res.visit, step);
      assert.equal(res.total, 6);
      assert.notEqual(res.index, prev, `repeated spot ${prev} on cycle ${cycle} step ${step}`);
      seen.add(res.index);
      prev = res.index;
    }
    assert.equal(seen.size, 6);
  }

  // Export/import across a simulated page reload keeps the cycle going without repeats.
  const picker2 = createSpotPicker({ random: rng });
  const first = picker2.pick('multi', 4);
  const saved = picker2.exportState('multi');
  const restored = createSpotPicker({ random: rng });
  restored.importState(saved);
  const seen = new Set([first.index]);
  for (let i = 0; i < 3; i++) {
    const next = restored.pick('multi', 4);
    assert.equal(next.visit, i + 2);
    assert.equal(seen.has(next.index), false);
    seen.add(next.index);
  }
  assert.equal(seen.size, 4);
});

test('spots that lie together count as one place: another is always another place, and a later visit takes another of its spots', () => {
  let s = 777;
  const random = () => (s = (s * 16807) % 2147483647) / 2147483647,
    places = ['village', ...Array(41).fill('war camp'), ...Array(4).fill('south camp')],
    placeOf = index => places[index];
  let picker = createSpotPicker({ random }),
    before = null;
  const spotsSeen = new Set();
  for (let round = 0; round < 4; round++) {
    const seen = new Set();
    for (let step = 1; step <= 3; step++) {
      const { index, visit, total } = picker.pick('elves', places.length, placeOf);
      assert.deepEqual([visit, total], [step, 3]);
      assert.notEqual(placeOf(index), before, `round ${round}, step ${step}: another place`);
      before = placeOf(index);
      seen.add(before);
      if (before !== 'village') {
        assert.equal(spotsSeen.has(index), false, 'a spot not seen yet');
        spotsSeen.add(index);
      }
      const kept = picker.exportState('elves'); // as over a page's reload
      picker = createSpotPicker({ random });
      picker.importState(kept);
    }
    assert.equal(seen.size, 3);
  }
  assert.deepEqual(picker.pick('host', 6, () => 'one city').total, 1);
  picker.reset('elves');
  assert.deepEqual(Object.keys(picker.exportState('elves')), []);
});

test('a row says how many places a name has, not how many spots', () => {
  const spots = [...Array(41).fill({ place: 'war camp' }), { place: 'village' }],
    entry = { id: 'e', name: 'Miller', kind: 'people', spots },
    alone = { id: 's', name: 'Smith', kind: 'person', spots: [{ place: 'village' }, { place: 'village' }] },
    said = widget => widget.list.children.map(row => row.innerHTML.match(/(\d+|one) places?(?=<)/)?.[0]),
    boxOf = options => {
      const { doc } = makeDom();
      const widget = createWorldSearchBox({
        mount: doc.createElement('div'),
        search: query => ({ query, matches: [entry, alone], nearest: [], total: 2 }),
        onPick() {},
        host: { document: doc },
        ...options,
      });
      widget.open();
      return widget;
    };
  assert.deepEqual(said(boxOf({ placeOf: spot => spot.place })), ['2 places', 'one place']);
  assert.deepEqual(said(boxOf({})), ['42 places', '2 places']);
});

test('the count under the search follows the list as it settles', () => {
  const { doc } = makeDom(),
    matches = Array.from({ length: 15 }, (_, i) => ({ id: `n${i}`, name: `Name ${i}`, kind: 'place', spots: [{}] }));
  let settle = null;
  const mount = doc.createElement('div'),
    widget = createWorldSearchBox({
      mount,
      search: query => ({ query, matches, nearest: [], total: 15 }),
      onPick() {},
      host: {
        document: doc,
        ResizeObserver: class {
          constructor(told) {
            settle = told;
          }
          observe() {}
          disconnect() {
            settle = null;
          }
        },
      },
    }),
    more = () => widget.box.children.find(child => child.className === 'ws-more').textContent;
  widget.open('name');
  for (const row of widget.list.children) row.offsetHeight = 36;
  widget.list.clientHeight = 180; // five rows in sight
  settle();
  assert.equal(more(), '… 10 more');
  widget.list.clientHeight = 160; // a line below it takes its height: four
  settle();
  assert.equal(more(), '… 11 more');
  widget.dispose();
  assert.equal(settle, null);
});

test('findStandSpot avoids water and solid walls while facing the target cleanly', () => {
  // Wall blocks +z side, water covers x < -2: only the east/north-east arc is dry and clear.
  const res = findStandSpot({
    target: { x: 0, z: 0 },
    minDist: 4,
    maxDist: 8,
    ground: (x, z) => (x < -2 ? -1 : 1),
    waterLevel: 0,
    blocked: (x, z) => z > 1 && Math.abs(x) < 10,
    preferredYaw: 0,
  });
  assert.equal(res.clear, true);
  assert.equal(res.flying, false);
  assert.ok(res.dist >= 4 && res.dist <= 8);
  assert.ok(res.x >= -2, 'kept out of water');
  assert.ok(res.z <= 1, 'kept clear of wall');
  const fx = -Math.sin(res.yaw);
  const fz = -Math.cos(res.yaw);
  const dot = fx * (0 - res.x) + fz * (0 - res.z);
  assert.ok(dot > 0.99 * res.dist, 'faces toward target');
});

test('findStandSpot stands further off where the whole ring is walled', () => {
  const { x, z, yaw, dist } = findStandSpot({
    target: { x: 0, z: 0 },
    minDist: 4,
    maxDist: 8,
    ground: () => 0,
    blocked: (px, pz) => Math.hypot(px, pz) < 14,
  });
  assert.ok(Math.hypot(x, z) >= 14 && dist <= 28, `${dist} m off`);
  assert.ok(Math.abs(-Math.sin(yaw) * -x - Math.cos(yaw) * -z - dist) < 0.01, 'faces toward target');
});

test('findStandSpot looks from the air at one whom bushes hide on every side', () => {
  const seen = findStandSpot({
    target: { x: 0, z: 0 },
    minDist: 4,
    maxDist: 8,
    ground: () => 0,
    sightBlocked: from => from.y < 3,
    allowFly: true,
  });
  assert.deepEqual([seen.flying, seen.clear], [true, true]);
});

test('findStandSpot keeps clear of eye-height tree crowns and lifts when surrounded', () => {
  const inCrown = (x, y, z) => x > -1 && y < 10;
  const clear = findStandSpot({
    target: { x: 0, z: 0 },
    minDist: 4,
    maxDist: 8,
    ground: () => 0,
    blockedEye: inCrown,
    preferredYaw: 0,
  });
  assert.equal(clear.clear, true);
  assert.equal(inCrown(clear.x, clear.y, clear.z), false);

  const canopy = (_x, y, _z) => y < 9;
  const lifted = findStandSpot({
    target: { x: 0, z: 0 },
    minDist: 4,
    maxDist: 8,
    ground: () => 0,
    blockedEye: canopy,
    allowFly: true,
  });
  assert.equal(lifted.flying, true);
  assert.ok(lifted.y >= 9);
});

test('createWorldSearchBox manages ARIA roles, keyboard navigation, selection, nearest fallback, and banner', () => {
  const { doc, mount, styles, getFocused } = makeDom();
  const button = doc.createElement('button');
  const entries = [
    { id: 'a', name: 'Alder Creek', kind: 'place', spots: [{ space: 'm', x: 0, z: 0 }] },
    {
      id: 'b',
      name: 'Ashwood',
      kind: 'city',
      spots: [
        { space: 'm', x: 1, z: 1 },
        { space: 'm', x: 2, z: 2 },
      ],
    },
    { id: 'c', name: 'Sunken Bell', kind: 'thing', sceneOnly: true, spots: [{ space: 'm', x: 3, z: 3 }] },
  ];
  const index = createWorldSearchIndex(entries);
  const picked = [];
  let anotherClicks = 0,
    free = true,
    extra = 0;

  assert.equal(/backdrop-filter|mix-blend-mode/.test(WORLD_SEARCH_CSS), false);

  const widget = createWorldSearchBox({
    mount,
    button,
    search: q => {
      const found = index.search(q);
      return { ...found, total: found.total + extra };
    },
    onPick: e => picked.push(e.id),
    onAnother: () => anotherClicks++,
    anotherKey: { code: 'KeyR', label: 'R' },
    keyFree: () => free,
    host: { document: doc },
  });

  assert.equal(styles.length, 1);
  assert.equal(widget.input.getAttribute('role'), 'combobox');
  assert.equal(widget.list.getAttribute('role'), 'listbox');
  assert.equal(button.getAttribute('aria-expanded'), 'false');

  widget.open();
  assert.equal(widget.isOpen(), true);
  assert.equal(button.getAttribute('aria-expanded'), 'true');
  assert.equal(widget.input.getAttribute('aria-expanded'), 'true');
  assert.equal(getFocused(), widget.input);
  assert.equal(widget.list.children.length, 3);
  assert.equal(widget.list.children[0].getAttribute('role'), 'option');
  assert.equal(widget.list.children[0].getAttribute('aria-selected'), 'true');

  // ArrowDown moves selection, Enter picks the highlighted row and closes the box.
  widget.input.dispatch('keydown', { key: 'ArrowDown' });
  assert.equal(widget.list.children[1].getAttribute('aria-selected'), 'true');
  assert.equal(widget.input.getAttribute('aria-activedescendant'), widget.list.children[1].id);
  widget.input.dispatch('keydown', { key: 'Enter' });
  assert.equal(picked.length, 1);
  assert.equal(widget.isOpen(), false);

  // Reopen, type a miss -> nearest suggestion shown and selectable with Enter.
  widget.open();
  widget.setQuery('ashwxxxd');
  assert.equal(widget.box.children[1].hidden, false);
  assert.ok(widget.list.children.length > 0);
  widget.input.dispatch('keydown', { key: 'Enter' });
  assert.equal(picked[1], 'b');

  // The last line says how many names are not listed, and goes when all are.
  const more = widget.box.children[3];
  widget.open();
  widget.setQuery('');
  assert.equal(more.hidden, true);
  extra = 1712;
  widget.setQuery('');
  assert.equal(more.hidden, false);
  assert.equal(more.textContent, '… 1,712 more: write to find them');
  extra = 0;
  widget.close();

  // What was written before the box was there is searched for at once.
  widget.open('ashw');
  assert.equal(widget.input.value, 'ashw');
  assert.ok(widget.list.children.length > 0);
  widget.close();

  // Escape closes and restores focus to button.
  widget.open();
  widget.input.dispatch('keydown', { key: 'Escape' });
  assert.equal(widget.isOpen(), false);
  assert.equal(getFocused(), button);

  // Banner shows text and fires Another.
  widget.showBanner({ text: 'Ashwood: Main, 1 of 2', hasAnother: true });
  assert.equal(widget.banner.hidden, false);
  widget.banner.children[1].dispatch('click');
  assert.equal(anotherClicks, 1);

  // Its key does the same, only while the button shows and the page leaves it free, and the button names it.
  const press = event => doc.dispatch('keydown', { code: 'KeyR', target: {}, ...event });
  assert.equal(widget.banner.children[1].children[0].textContent, ' (R)');
  press();
  assert.equal(anotherClicks, 2);
  press({ repeat: true });
  press({ metaKey: true });
  press({ target: { tagName: 'INPUT' } });
  free = false;
  press();
  free = true;
  widget.hideBanner();
  press();
  assert.equal(anotherClicks, 2);

  // It is shown for five seconds; its key goes on.
  mock.timers.enable({ apis: ['setTimeout'] });
  widget.showBanner({ text: 'Ashwood: Mill, 2 of 2', hasAnother: true });
  mock.timers.tick(4900);
  assert.equal(widget.banner.hidden, false);
  mock.timers.tick(200);
  assert.equal(widget.banner.hidden, true);
  press();
  assert.equal(anotherClicks, 3);
  mock.timers.reset();

  widget.dispose();
});

test('findStandSpot sees no one through a thin wall, and stands in a narrow corridor', () => {
  // a corridor 1.6 m wide along z, its walls a hand thick
  const blocked = (x, _z, r) => Math.abs(Math.abs(x) - 0.85) < 0.05 + r;
  const spot = findStandSpot({ target: { x: 0, z: 0 }, ground: () => 0, minDist: 2.2, maxDist: 4.8, blocked });
  assert.equal(spot.clear, true);
  assert.ok(Math.abs(spot.x) < 0.5, `beside the corridor at ${spot.x}`);
  assert.ok(Math.abs(spot.z) > 2);
});

test('findStandSpot stands in no pit from which the target is out of the picture', () => {
  const ground = (_x, z) => (z > 3 ? -20 : 0);
  const spot = findStandSpot({ target: { x: 0, z: 0 }, ground, minDist: 4, maxDist: 8, allowFly: true });
  assert.ok(spot.clear && spot.z < 3, `from (${spot.x}, ${spot.y}, ${spot.z})`);
});
