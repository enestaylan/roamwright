// What a page lays over its world by the visitor's own hand: panels, the list of films, the card, the keys, Esc, the switches, and the
// caption that keeps clear of faces.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createCaptionKeeper } from '../runtime/films/caption-keeper.js';
import { createFilmList, scrollToRow } from '../runtime/films/film-list.js';
import { INFO_CARD_PARTS, createInfoCard } from '../runtime/pages/info-card.js';
import { createKeyTable } from '../runtime/pages/key-table.js';
import { createPanelFrame } from '../runtime/pages/panel-frame.js';
import { createPanelGroup } from '../runtime/pages/panel-group.js';
import { createStepBack } from '../runtime/pages/step-back.js';
import { createDaySwitch, createFlySwitch } from '../runtime/visitor/visitor-switches.js';
import { fakePage } from '../tools/fake-page.mjs';

const soon = () => new Promise(done => setTimeout(done, 0));

test('of a group of panels one is open at a time, and asking for it again shuts it', () => {
  const host = fakePage(),
    told = [];
  let hasRoom = true;
  const button = host.document.createElement('button');
  const panels = createPanelGroup({
    panels: [
      { id: 'notes', title: 'Notes', buttons: [button] },
      { id: 'atlas', title: 'Atlas', size: 'wide', bare: true },
    ],
    elementId: id => `p-${id}`,
    mayOpen: () => hasRoom,
    onBeforeOpen: id => told.push(`before ${id}`),
    onChange: id => told.push(id),
    host,
  });
  panels.whenOpens('atlas', () => told.push('drawn'));
  panels.beforeAny(() => told.push('card away'));
  panels.toggle('notes');
  panels.toggle('atlas');
  assert.deepEqual(told, ['before notes', 'card away', 'notes', 'before atlas', 'card away', null, 'atlas', 'drawn']);
  assert.equal(panels.active(), 'atlas');
  assert.equal(host.document.getElementById('p-notes').hidden, true);
  assert.equal(panels.frame('atlas').head.hidden, true, 'what stands in a bare one has a heading of its own');
  panels.toggle('atlas');
  assert.equal(panels.active(), null);
  button.click();
  assert.equal(panels.active(), 'notes', 'a button of the page opens its panel');
  button.click();
  hasRoom = false;
  panels.toggle('notes');
  assert.equal(panels.active(), null);
  assert.throws(() => panels.toggle('note'), /no panel "note", only: notes, atlas/);
  assert.throws(() => createPanelGroup({ panels: [{ id: 'notes' }], host }), /no text title/);
});

test('a panel keeps its keys, or hands them on to a page that hears them all', () => {
  const host = fakePage(),
    heard = [];
  host.addEventListener('keydown', event => heard.push(event.code));
  const own = createPanelFrame({ title: 'Own', host }),
    passing = createPanelFrame({ title: 'Passing', keepKeys: false, host });
  own.open();
  own.element.tell('keydown', { code: 'Escape' });
  assert.deepEqual([own.isOpen(), heard], [false, []]);
  passing.open();
  passing.element.tell('keydown', { code: 'Escape' });
  assert.deepEqual([passing.isOpen(), heard], [true, ['Escape']]);
  const dim = passing.element.querySelector('.pf-dim');
  passing.body.tell('pointerdown');
  assert.equal(passing.isOpen(), true, 'a press in the sheet is no press beside it');
  dim.tell('pointerdown');
  assert.equal(passing.isOpen(), false);
});

test('films are filed under groups that fold, found by any word, and their texts are fetched when they are first asked for', async () => {
  const { document: doc } = fakePage(),
    done = [],
    waits = [];
  let here = false;
  const films = [
    { id: 'race', name: 'The race', where: 'Harbour', group: 'Summer', mark: '1' },
    { id: 'feast', name: 'Bread & salt', where: 'Hall', group: 'Summer', mark: '2' },
    { id: 'frost', name: 'First frost', where: 'Mill', group: 'Winter', mark: '3' },
  ];
  const list = createFilmList({
    films,
    whereNow: () => ({ next: 'feast' }),
    textOf: film => (film.id === 'frost' ? 'The wheel stands still.' : ''),
    texts: { areHere: () => here, fetch: async () => (here = true), onWait: isWaiting => waits.push(isWaiting) },
    watch: film => done.push(`watch ${film.id}`),
    go: film => done.push(`go ${film.id}`),
    doc,
  });
  list.draw();
  const rows = () => list.element.querySelectorAll('[data-film]').map(row => row.dataset.film),
    count = doc.querySelector('p');
  assert.deepEqual(rows(), ['race', 'feast', 'frost']);
  assert.equal(count.textContent, '3 films');
  assert.ok(list.element.querySelector('.fl-is-next').textContent.includes('Suggested next'));
  list.element.querySelector('[data-fold]').click();
  assert.deepEqual(rows(), ['frost']);

  list.field.value = 'wheel still';
  list.field.tell('input');
  await soon();
  assert.deepEqual([rows(), count.textContent, waits], [['frost'], '1 of 3 films', [true, false]]);
  list.field.value = 'nobody';
  list.field.tell('input');
  assert.equal(list.element.textContent, 'No film has those words');
  list.field.value = 'race';
  list.field.tell('input');
  assert.deepEqual(rows(), ['race'], 'a search reads what is folded away too');

  list.element.querySelector('[data-watch]').click();
  list.element.querySelector('[data-go]').click();
  assert.deepEqual(done, ['watch race', 'go race']);
  assert.throws(() => createFilmList({ films: [{ id: 'x' }], watch() {}, doc }).draw(), /no text name/);
});

test('a list says that its texts did not come, and a row is scrolled to', async () => {
  const { document: doc } = fakePage(),
    failed = [];
  const list = createFilmList({
    films: [{ id: 'race', name: 'The race' }],
    texts: { areHere: () => false, fetch: () => Promise.reject(new Error('gone')) },
    onFail: error => failed.push(error.message),
    watch() {},
    doc,
  });
  list.field.value = 'race';
  list.field.tell('input');
  await soon();
  assert.deepEqual([failed, doc.querySelector('p').textContent], [['gone'], 'The stories did not arrive. Try again.']);
  assert.equal(list.element.querySelector('[data-go]'), null);
  const scroller = { offsetTop: 10, offsetParent: null, scrollTop: 0 };
  scrollToRow(scroller, { offsetTop: 200, offsetParent: null }, 50);
  assert.equal(scroller.scrollTop, 140);
});

test('a card shows who was pressed, drops a portrait that comes too late, and goes by itself', async () => {
  const { document: doc } = fakePage(),
    done = [],
    pictures = {};
  const card = createInfoCard({ acts: { go: 'Go there', read: 'Read' }, onHide: () => done.push('hidden'), doc }),
    face = card.element.querySelector('img'),
    portrait = id => () => new Promise(bring => (pictures[id] = bring));
  card.show({ of: 'old', name: 'Peer', face: portrait('old') });
  card.show({
    of: 'young',
    name: 'Peer',
    face: portrait('young'),
    tag: { text: 'Miller', color: '#d9a441' },
    acts: { go: () => done.push('go') },
  });
  pictures.young('new.png');
  await soon();
  pictures.old('old.png');
  await soon();
  assert.deepEqual([face.src, face.hidden, card.of()], ['new.png', false, 'young']);
  assert.deepEqual(
    card.element.querySelectorAll('button').map(button => button.hidden),
    [false, false, true],
  );
  assert.equal(card.act('read'), false);
  assert.equal(card.act('go'), true);
  assert.deepEqual([done, card.isShown(), card.of()], [['hidden', 'go'], false, null]);
  card.show({ name: 'Mill', seconds: 2 });
  card.update(1.5);
  assert.equal(card.element.hidden, false);
  card.update(0.6);
  assert.equal(card.element.hidden, true);
  let paces = 40;
  card.show({ name: 'The mill', tag: { text: () => `${paces} paces away` } });
  paces = 12;
  card.update(0.6);
  assert.equal(card.element.querySelector('.ic-tag').textContent, '12 paces away', 'a tag that is a function stays true');
});

test('a check from outside finds the card and its close button by what each is, with no other button named alike', () => {
  const { element } = createInfoCard({ acts: { go: { text: 'Go there', key: 'Space' }, read: 'Read' }, doc: fakePage().document }),
    named = element.children.filter(child => child.getAttribute('aria-label') !== null);
  assert.equal(INFO_CARD_PARTS.close, `${INFO_CARD_PARTS.card} > [aria-label]`);
  assert.deepEqual([element.getAttribute('role'), named.length, named[0].textContent], ['dialog', 1, '×']);
  assert.equal(element.children.filter(child => child.tagName === 'H3').length, 1, 'the heading that makes the dialog a card');
  assert.equal(INFO_CARD_PARTS.act('read'), `${INFO_CARD_PARTS.card} > [data-act="read"]`);
  assert.equal(element.children.filter(child => child.dataset.act === 'read').length, 1);
});

test('a key does what its row says in its moment, once, and nothing in a field or for the browser', () => {
  const done = [];
  let moment = 'world';
  const keys = createKeyTable({
    now: () => moment,
    rows: [
      { key: '*', in: 'panel', does: event => event.code === 'KeyE' && !!done.push('the panel has it') },
      { key: 'KeyM', in: 'world panel', does: () => void done.push('map') },
      { key: '/', in: 'world', does: () => void done.push('search') },
      { key: 'Equal', repeats: true, does: () => void done.push('nearer') },
    ],
  });
  const press = given => keys.press({ preventDefault: () => done.push('kept'), ...given });
  assert.equal(press({ code: 'KeyM', key: 'm' }), true);
  assert.equal(press({ code: 'Slash', key: '/' }), true);
  assert.equal(press({ code: 'KeyM', key: 'm', repeat: true }), false);
  assert.equal(press({ code: 'Equal', key: '=', repeat: true }), true);
  assert.equal(press({ code: 'KeyM', key: 'm', ctrlKey: true }), false);
  assert.equal(press({ code: 'KeyM', key: 'm', target: { tagName: 'INPUT' } }), false);
  moment = 'panel';
  assert.equal(press({ code: 'KeyE', key: 'e' }), true);
  assert.equal(press({ code: 'KeyM', key: 'm' }), true, 'a row that leaves the key hands it to those below');
  moment = 'film';
  assert.equal(press({ code: 'KeyM', key: 'm' }), false);
  assert.deepEqual(done, ['map', 'kept', 'search', 'kept', 'nearer', 'kept', 'the panel has it', 'kept', 'map', 'kept']);
});

test('Esc puts away the topmost, and the press that gave the mouse back counts', () => {
  let timer = null;
  const over = ['panel', 'card'],
    left = [],
    doc = { pointerLockElement: null, exitPointerLock: () => (doc.pointerLockElement = null), hasFocus: () => true };
  const back = createStepBack({
    steps: [
      () => over[0] === 'panel' && !!over.shift(),
      () => over[0] === 'card' && !!over.shift(),
      byKey => byKey && !!left.push('the room'),
    ],
    host: { document: doc, setTimeout: work => (timer = work) },
  });
  assert.equal(back.step(false), true);
  assert.deepEqual(over, ['card']);
  back.step(false);
  assert.equal(back.step(false), false, 'a double click leaves no room');
  back.mouseFreed();
  timer();
  assert.deepEqual(left, ['the room']);
  timer = null;
  doc.pointerLockElement = {};
  back.step(false);
  back.mouseFreed();
  assert.equal(timer, null, 'the page gave this one back itself');
});

test('flying and the hour are turned, or the reason is told', () => {
  const { document: doc } = fakePage(),
    told = [],
    button = doc.createElement('button'),
    lifts = doc.createElement('div');
  let isFlying = false,
    hasRoom = false,
    isLow = false,
    hour = 0.5,
    fixed = false;
  const fly = createFlySwitch({
    isFlying: () => isFlying,
    turn: on => (isFlying = on),
    mayFly: () => hasRoom,
    mayWalk: () => isLow,
    tell: words => told.push(words),
    button,
    riseAndSink: lifts,
  });
  assert.equal(fly.toggle(), false);
  hasRoom = true;
  button.click();
  assert.deepEqual([isFlying, button.classList.contains('on'), lifts.hidden], [true, true, false]);
  assert.equal(fly.set(false), false);
  isLow = true;
  fly.set(false);
  assert.deepEqual(told.splice(0), ['There is no room to fly here.', 'Flying.', 'Too high to walk: fly down first.', 'Walking.']);

  const day = createDaySwitch({
    hourOf: () => hour,
    turnTo: to => (hour = to),
    fixed: () => fixed,
    tell: words => told.push(words),
    button,
  });
  day.toggle();
  assert.equal(hour, 0.92);
  day.toggle();
  assert.equal(hour, 0.45);
  fixed = 'No sun comes here.';
  day.show();
  assert.equal(day.toggle(), false);
  assert.deepEqual([button.title, button.getAttribute('aria-disabled')], ['No sun comes here.', 'true']);
  assert.deepEqual(told, ['Night', 'Day', 'No sun comes here.']);
});

test('a caption leaves the face it hides: at once at a cut, gliding within a shot', () => {
  const host = fakePage(),
    caption = host.document.createElement('p'),
    camera = new THREE.PerspectiveCamera(50, 1280 / 720, 0.1, 100);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  caption.className = 'on';
  caption.textContent = 'Nobody rows today.';
  const head = new THREE.Object3D(),
    group = new THREE.Group().add(head);
  group.position.set(0, -0.7, -2);
  const speaker = { id: 'a', active: true, inScene: true, group, head, talking: true, def: {} };
  const captions = createCaptionKeeper({
    caption: () => caption,
    camera,
    people: () => [speaker],
    screen: () => ({ width: 1280, height: 720 }),
    rectOf: () => ({ left: 400, top: 620, width: 480, height: 90 }),
    host,
  });
  captions.update(1 / 60);
  assert.notEqual(caption.dataset.place ?? 'bottom', 'bottom');
  assert.ok(caption.className.includes('cap-snap'));
  captions.update(1 / 60);
  assert.ok(!caption.className.includes('cap-snap'));
  captions.reset();
  assert.equal(caption.dataset.place, 'bottom');
});
