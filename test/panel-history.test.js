import assert from 'node:assert/strict';
import test from 'node:test';
import { createPanelHistory, pathUnderPanel } from '../runtime/pages/panel-history.js';

// A browser's history with the router's one write: pushes or replaces as `next` says.
function world({ inWorld = true } = {}) {
  const steps = [{ path: 'location/harbour', state: null }];
  let at = 0,
    panel = null;
  const kept = new Map();
  const host = {
    opened: 'reload',
    performance: { getEntriesByType: () => [{ type: host.opened }] },
    sessionStorage: {
      getItem: key => kept.get(key) ?? null,
      setItem: (key, text) => kept.set(key, text),
      removeItem: key => kept.delete(key),
    },
    history: {
      get state() {
        return steps[at].state;
      },
      go(by) {
        at += by;
      },
    },
  };
  const history = createPanelHistory({ getPanel: () => panel, inWorld: () => inWorld, shownPath: () => steps[at].path, host });
  return {
    host,
    history,
    path: () => steps[at].path,
    at: () => at,
    show(next, path, stepped = false) {
      panel = next;
      const { push, state } = history.next(stepped),
        step = { path, state };
      if (push) steps.splice(++at, Infinity, step);
      else steps[at] = step;
    },
  };
}

test('a panel opened over the world is a step, and closing it by hand takes the step back', () => {
  const w = world();
  w.show('settings', 'settings');
  assert.equal(w.at(), 1);
  assert.equal(pathUnderPanel('settings', { host: w.host }), 'location/harbour');
  w.show('map', 'map'); // another panel in its place is the same step, over the same place
  assert.equal(w.at(), 1);
  assert.equal(pathUnderPanel('map', { host: w.host }), 'location/harbour');
  w.history.next();
  assert.equal(w.at(), 1);
});

test('closing goes back past every page the panel turned', () => {
  const w = world();
  w.show('book', 'book');
  w.show('book', 'book/first', true);
  w.show('book', 'book/second', true);
  assert.deepEqual([w.at(), w.host.history.state.page, w.host.history.state.steps], [3, true, 3]);
  w.host.history.go(0);
  let went = 0;
  w.host.history.go = by => (went = by);
  w.show(null, 'location/harbour');
  assert.equal(went, -3);
});

test('a page over the title is no step of its own, and pages turned in it are not taken back', () => {
  const w = world({ inWorld: false });
  w.show('book', 'book');
  assert.equal(w.at(), 0);
  assert.equal(pathUnderPanel('book', { host: w.host }), null);
  w.show('book', 'book/first', true);
  assert.deepEqual([w.at(), w.host.history.state.page, w.host.history.state.steps], [1, true, 0]);
  let went = 0;
  w.host.history.go = by => (went = by);
  w.show(null, '');
  assert.equal(went, 0);
});

test('a panel the browser opened or closed itself is not a new step', () => {
  const w = world();
  w.show('settings', 'settings');
  w.host.history.go(-1);
  let panel = 'settings';
  const history = createPanelHistory({ getPanel: () => panel, inWorld: () => true, shownPath: () => 'location/harbour', host: w.host });
  panel = null;
  history.moved();
  assert.deepEqual(history.next(), { push: false, state: null });
  panel = 'settings';
  history.moved();
  assert.equal(history.next().push, false);
});

test("only a reload at the same panel returns to the place under it, also when the browser dropped the step's state", () => {
  const w = world();
  const under = panel => pathUnderPanel(panel, { host: w.host });
  w.show('map', 'map');
  const { history } = w.host;
  w.host.history = { state: null }; // a redirect on the way back in
  assert.equal(under('map'), 'location/harbour');
  assert.equal(under('settings'), null);
  assert.equal(under(undefined), null);
  w.host.opened = 'navigate';
  assert.equal(under('map'), null);
  w.host.opened = 'reload';
  w.host.history = history;
  w.show(null, 'location/harbour');
  assert.equal(under('map'), null);
});

test('a browser that refuses storage still opens and closes panels', () => {
  const w = world();
  delete w.host.sessionStorage;
  w.show('map', 'map');
  assert.equal(w.at(), 1);
  assert.equal(pathUnderPanel('map', { host: w.host }), null);
});
