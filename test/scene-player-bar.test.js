import assert from 'node:assert/strict';
import test from 'node:test';
import { createScenePlayerBar } from 'roamwright/runtime/films/scene-player-bar.js';

// The least of a DOM the bar touches: classes, attributes, style, children, listeners and a fixed box.
class FakeElement {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.attrs = {};
    this.style = {};
    this.listeners = {};
    this.writes = 0;
    this._text = '';
    const set = new Set();
    this.classList = {
      toggle: (c, on) => (on ? set.add(c) : set.delete(c)),
      contains: c => set.has(c),
    };
  }
  set textContent(v) {
    this._text = v;
    this.writes++;
    if (v === '') this.children = [];
  }
  get textContent() {
    return this._text;
  }
  append(...els) {
    this.children.push(...els);
  }
  setAttribute(k, v) {
    this.attrs[k] = v;
  }
  addEventListener(type, fn) {
    (this.listeners[type] ??= []).push(fn);
  }
  removeEventListener(type, fn) {
    this.listeners[type] = (this.listeners[type] ?? []).filter(f => f !== fn);
  }
  fire(type, event = {}) {
    for (const fn of this.listeners[type] ?? []) fn({ button: 0, pointerId: 1, preventDefault() {}, ...event });
  }
  getBoundingClientRect() {
    return { left: 100, width: 400 };
  }
  setPointerCapture() {}
  releasePointerCapture() {}
}

function makeBar(overrides = {}) {
  const root = new FakeElement('div');
  const host = { t: 12.4, len: 90, paused: false, seeks: [], toggles: 0 };
  const bar = createScenePlayerBar({
    root,
    duration: () => host.len,
    time: () => host.t,
    paused: () => host.paused,
    onToggle: () => host.toggles++,
    onSeek: s => host.seeks.push(s),
    createElement: tag => new FakeElement(tag),
    ...overrides,
  });
  const [play, back, forward, now, track, len] = root.children;
  return { root, host, bar, play, back, forward, now, track, len };
}

test('builds its controls and shows the clock and the length', () => {
  const { root, bar, play, back, forward, now, track, len } = makeBar();
  assert.equal(root.children.length, 6);
  assert.equal(back.textContent, '−10');
  assert.equal(forward.textContent, '+10');
  bar.update(0.016);
  assert.equal(now.textContent, '0:12');
  assert.equal(len.textContent, '1:30');
  assert.equal(track.attrs['aria-valuemax'], '90');
  assert.equal(play.attrs['aria-label'], 'Pause');
  const [fill, knob] = track.children;
  assert.equal(fill.style.transform, 'scaleX(0.1378)');
  assert.equal(knob.style.left, '13.78%');
});

test('writes to the page only when the shown second or place changes', () => {
  const { host, bar, now, track } = makeBar();
  const [fill] = track.children;
  bar.update(0);
  const texts = now.writes,
    transform = fill.style.transform;
  host.t += 0.01; // less than a second, and less than a thousandth of the length
  bar.update(0.01);
  assert.equal(now.writes, texts);
  assert.equal(fill.style.transform, transform);
  host.t = 13.1;
  bar.update(0.01);
  assert.equal(now.writes, texts + 1);
  assert.notEqual(fill.style.transform, transform);
});

test('buttons and keys pause and nudge; a drag previews and seeks once on release', () => {
  const { host, bar, root, play, back, forward, now, track } = makeBar();
  play.fire('click');
  assert.equal(host.toggles, 1);
  back.fire('click');
  forward.fire('click');
  assert.deepEqual(
    host.seeks.map(s => s.toFixed(1)),
    ['2.4', '22.4'],
  );
  host.seeks.length = 0;
  host.t = 4;
  back.fire('click'); // never before the start
  assert.deepEqual(host.seeks, [0]);
  host.seeks.length = 0;
  const key = code => bar.handleKey({ code, preventDefault() {} });
  assert.equal(key('Space'), true);
  assert.equal(key('ArrowRight'), true);
  assert.equal(key('ArrowLeft'), true);
  assert.equal(key('Home'), true);
  assert.equal(key('KeyW'), false);
  assert.equal(host.toggles, 2);
  assert.deepEqual(host.seeks, [14, 0, 0]);
  host.seeks.length = 0;
  track.fire('pointerdown', { clientX: 300 }); // half way along a 400 px track that starts at 100
  assert.equal(bar.dragging, true);
  assert.equal(root.classList.contains('dragging'), true);
  track.fire('pointermove', { clientX: 400 });
  bar.update(0);
  assert.equal(now.textContent, '1:07', 'the drag shows the moment under the pointer');
  assert.deepEqual(host.seeks, [], 'nothing is sought while dragging');
  track.fire('pointerup', { clientX: 400 });
  assert.deepEqual(host.seeks, [67.5]);
  assert.equal(bar.dragging, false);
  track.fire('pointerdown', { clientX: 200 });
  track.fire('pointercancel', { clientX: 200 });
  assert.deepEqual(host.seeks, [67.5], 'a cancelled drag seeks nothing');
});

test('a running seek shows its target, and nudges count from it', () => {
  let target = 50;
  const { host, bar, root, forward, now } = makeBar({ seeking: () => target !== null, target: () => target });
  bar.update(0);
  assert.equal(root.classList.contains('seeking'), true);
  assert.equal(now.textContent, '0:50');
  forward.fire('click');
  assert.deepEqual(host.seeks, [60]);
  target = null;
  bar.update(0);
  assert.equal(root.classList.contains('seeking'), false);
});

test('fades idle while playing, never while paused, and wakes on activity', () => {
  const { host, bar, root, play } = makeBar({ idleSeconds: 1 });
  bar.update(0.6);
  assert.equal(root.classList.contains('idle'), false);
  bar.update(0.6);
  assert.equal(root.classList.contains('idle'), true);
  bar.wake();
  assert.equal(root.classList.contains('idle'), false);
  host.paused = true;
  bar.update(5);
  assert.equal(root.classList.contains('idle'), false);
  assert.equal(root.classList.contains('paused'), true);
  assert.equal(play.attrs['aria-label'], 'Play');
  bar.dispose();
  assert.equal(root.children.length, 0);
  assert.equal(play.listeners.click.length, 0);
});

test('a track turned clockwise follows the finger down the screen and drops a lost drag', () => {
  const { host, bar, track } = makeBar({ turned: () => true });
  track.getBoundingClientRect = () => ({ top: 140, height: 400, left: 40, width: 32 });
  track.fire('pointerdown', { clientX: 56, clientY: 180 });
  track.fire('pointerup', { clientX: 56, clientY: 240 });
  assert.deepEqual(host.seeks, [22.5]);
  track.fire('pointerdown', { clientX: 56, clientY: 250 });
  track.fire('lostpointercapture');
  assert.equal(bar.dragging, false);
  assert.deepEqual(host.seeks, [22.5]);
});

test('shows itself while a scene stands ready, wakes with the pointer, and hears no key else', () => {
  let isReady = false;
  const page = new FakeElement('window'),
    { bar, root, host } = makeBar({ ready: () => isReady, host: page });
  assert.equal(root.hidden, true);
  assert.equal(bar.handleKey({ code: 'Space' }), false);
  isReady = true;
  bar.update(0.1);
  assert.equal(root.hidden, false);
  bar.update(4);
  assert.equal(root.classList.contains('idle'), true);
  page.fire('pointermove');
  assert.equal(root.classList.contains('idle'), false);
  assert.equal(bar.handleKey({ code: 'Space' }), true);
  assert.equal(host.toggles, 1);
  isReady = false;
  bar.update(0.1);
  assert.equal(root.hidden, true);
  bar.dispose();
  assert.deepEqual(page.listeners.pointermove, []);
});
