/** What a film brings to a page and a visitor, each part alone: its rows, its screen, the visitor's leave and return, the way kept clear, the grass. */
import assert from 'node:assert/strict';
import test, { mock } from 'node:test';
import * as THREE from 'three';
import { createFilmVisitor } from '../motion/films/film-visitor.js';
import { createClearView } from '../rendering/camera/clear-view.js';
import { createScenePlayback } from '../rendering/films/scene-playback.js';
import { createPressedDiscs } from '../rendering/plants/pressed-cover.js';
import { createTreading } from '../rendering/plants/treading.js';
import { checkFilm, filmLength, filmThings, lineAt } from '../runtime/films/film-rows.js';
import { anchoredHomes, sceneClearing } from '../runtime/films/scene-clearings.js';
import { SCENE_SCREEN_CSS, SCENE_SCREEN_PARTS, createSceneScreen, sceneScreenHtml } from '../runtime/films/scene-screen.js';
import { fakePage } from '../tools/fake-page.mjs';

const bread = steps => ({ name: 'Bread', cast: { ann: { p: [0, 0] }, bo: { p: [2, 0] } }, steps });

test('a film lasts until a little after the last thing told of it, or as long as it says', () => {
  assert.equal(filmLength({ length: 12, steps: [[40, 'act', 'ann', 'wave']] }), 12);
  assert.equal(filmLength({ steps: [[4, 'act', 'ann', 'wave']] }), 7);
  assert.equal(filmLength({ steps: [[4, 'act', 'ann', 'wave']], lines: [[1, 9, 'Bread.']] }), 9.5);
  assert.equal(filmLength({ camera: [[0], [30]] }), 30);
});

test('the line of a second, and the things a film names', () => {
  const lines = [[1, 3, 'Bread.'], [3, 5, 'And salt.']]; // prettier-ignore
  assert.deepEqual([0, 1, 2.9, 3, 5].map(at => lineAt(lines, at)), ['', 'Bread.', 'Bread.', 'And salt.', '']); // prettier-ignore
  assert.equal(lineAt(undefined, 1), '');
  assert.deepEqual(filmThings(bread([[0, 'prop', 'loaf', 'hand', 'ann'], [1, 'act', 'ann', 'give'], [2, 'prop', 'loaf', 'hand', 'bo']])), ['loaf']); // prettier-ignore
});

test('a film that is wrong is told of in one line, with what is allowed there', () => {
  const verbs = ['act', 'move', 'prop'],
    names = { act: ['wave', 'bow'] },
    check = film => checkFilm('play', film, { verbs, propVerbs: ['hand', 'at'], names });
  const right = bread([[0, 'act', 'ann', 'wave'], [1, 'prop', 'loaf', 'hand', 'bo']]); // prettier-ignore
  assert.equal(check(right), right);
  for (const [film, told] of [
    [{ name: 'Bread', cast: { ann: {} } }, /^play: the film "Bread", "ann" of its cast: has no place, p: \[/],
    [bread([['soon', 'act', 'ann']]), /step 0 .* begins with the second/],
    [bread([[2, 'act', 'ann'], [1, 'act', 'ann']]), /step 1 .* comes before the one above it, at 2/], // prettier-ignore
    [bread([[0, 'dance', 'ann']]), /there is no "dance", only: act, move, prop/],
    [bread([[0, 'prop', 'loaf', 'sing', 'ann']]), /a thing cannot "sing", only: hand, at/],
    [bread([[0, 'act', 'cy', 'wave']]), /"cy" is not one of its cast: ann, bo/],
    [bread([[0, 'act', 'ann', 'wav']]), /wave/],
  ])
    assert.throws(() => check(film), error => error instanceof TypeError && told.test(error.message) && !error.message.includes('\n')); // prettier-ignore
});

test('a town is told the spots of a film, and of the homes that stand at a place of its own', () => {
  const film = {
    cast: { smith: { p: [2, 1] }, watcher: { p: [0, 9], y: 'roof' }, kite: { p: [1, 1], y: 12 }, voice: {} },
    steps: [[1, 'move', 'smith', 5, 1, 2], [2, 'burst', 'dust', [3, 0, 4]], [3, 'move', 'smith', 'kite'], [4, 'act', 'smith', 'bow']], // prettier-ignore
    cam: [[0, 1, 2, 3, 0, 0, 0]],
  };
  const { spots, cam } = sceneClearing(film, { up: 20 });
  assert.deepEqual(spots, [[2, 1, 0], [0, 9, 20], [1, 1, 12], [5, 1, 0], [3, 4, 0]]); // prettier-ignore
  assert.equal(cam, film.cam);
  const homes = [{ at: 'mill', d: [1, 2] }, { at: 'inn', in: 'cellar' }, { at: [4, 4] }, { at: 'ford', in: 'land', y: 3 }]; // prettier-ignore
  assert.deepEqual(anchoredHomes(homes, 'land'), [{ at: 'mill', d: [1, 2] }, { at: 'ford', d: undefined, y: 3 }]); // prettier-ignore
  assert.deepEqual(anchoredHomes(undefined, 'land'), []);
});

test('a page without a screen gets one, which shows a film’s words and takes them away', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const host = fakePage(),
      { body } = host.document,
      opened = mock.fn(),
      screen = createSceneScreen({ host, mark: film => film.no, source: film => film.tale, onOpen: opened }),
      { part } = screen,
      caption = part('caption');
    assert.equal(host.document.getElementById('sc-style').textContent.includes(SCENE_SCREEN_CSS), true);
    assert.equal(part('root').hidden, true);
    assert.equal(part('skip'), null, 'a button that would leave nothing');
    screen.open({ no: 'IV', title: 'The ford', where: 'Below the mill', tale: 'The miller’s tale' });
    assert.equal(part('root').hidden, false);
    assert.ok(body.classList.contains('in-scene'));
    assert.deepEqual(['mark', 'title', 'where', 'source'].map(name => part(name).textContent), ['IV', 'The ford', 'Below the mill', 'The miller’s tale']); // prettier-ignore
    assert.equal(opened.mock.callCount(), 1);

    screen.caption('Nobody had crossed.');
    assert.ok(!caption.classList.contains('on')); // the last words go first
    mock.timers.tick(260);
    assert.deepEqual([caption.textContent, caption.classList.contains('on')], ['Nobody had crossed.', true]);
    screen.caption('Too late.', () => false);
    mock.timers.tick(260);
    assert.deepEqual([caption.textContent, caption.classList.contains('on')], ['Nobody had crossed.', false]);
    screen.showCaption('Sought.');
    assert.deepEqual([caption.textContent, caption.classList.contains('on')], ['Sought.', true]);
    screen.setCurtain(true);
    assert.ok(part('seek').classList.contains('on'));
    screen.cardOut();
    screen.afresh();
    assert.deepEqual([caption.textContent, part('card').classList.contains('out')], ['', false]);
    screen.close();
    assert.deepEqual([part('root').hidden, body.classList.contains('in-scene')], [true, false]);
    screen.dispose();
    assert.equal(host.document.getElementById('sc-root'), null);
  } finally {
    mock.timers.reset();
  }
});

test('a page that was built with a screen keeps it: the same parts, and nothing put in', () => {
  const host = fakePage(),
    doc = host.document,
    skipped = mock.fn();
  doc.body.innerHTML = `<div id="hud"></div>${sceneScreenHtml({ skip: 'Leave' })}`;
  const root = doc.getElementById('sc-root'),
    screen = createSceneScreen({ host, onSkip: skipped });
  assert.deepEqual(SCENE_SCREEN_PARTS.filter(name => !screen.part(name)), []); // prettier-ignore
  screen.open({ title: 'The ford' });
  assert.deepEqual([screen.part('root') === root, root.hidden, doc.getElementById('hud').hidden], [true, false, true]);
  screen.part('skip').click();
  assert.equal(skipped.mock.callCount(), 1);
  screen.close();
  screen.dispose();
  screen.part('skip').click();
  assert.equal(skipped.mock.callCount(), 1);
  assert.deepEqual([doc.getElementById('hud').hidden, doc.getElementById('sc-root') === root, doc.getElementById('sc-style')], [false, true, null]); // prettier-ignore

  const bare = fakePage(),
    put = createSceneScreen({ host: bare, onSkip: skipped, words: { skip: 'Leave <it>' } });
  assert.deepEqual(SCENE_SCREEN_PARTS.filter(name => !put.part(name)), []); // prettier-ignore
  assert.ok(put.part('skip').textContent.startsWith('Leave &lt;it&gt;'));
});

test('a visitor lets go of what they hold for a film, and is where they were after it', () => {
  const player = { x: 4, y: 1.7, z: 9, yaw: 1, pitch: 0.2 },
    land = { id: 'land', flyable: true },
    keys = new Set(['w']),
    pad = { x: 1, y: -1 },
    camera = { position: {}, rotation: { order: 'XYZ' } },
    told = [];
  let flying = false,
    unlocked = 0;
  const visitor = createFilmVisitor({
    ...{ camera, player, keys, pad },
    space: () => land,
    place: (...at) => told.push(['place', ...at]),
    applyCamera: () => told.push(['camera', camera.rotation.order]),
    onHandBack: () => told.push(['back']),
    onView: () => told.push(['view']),
    isFlying: () => flying,
    setFlying: on => (flying = on),
    host: { document: { pointerLockElement: {}, exitPointerLock: () => unlocked++ } },
  });
  const before = visitor.whereabouts();
  visitor.halt();
  assert.deepEqual([keys.size, pad, unlocked], [0, { x: 0, y: 0 }, 1]);
  Object.assign(player, { x: 90, yaw: 3 });
  flying = true;
  visitor.goBack(before);
  assert.deepEqual([player, flying], [{ x: 4, y: 1.7, z: 9, yaw: 1, pitch: 0.2 }, false]);
  visitor.standBy({ x: 10, z: 20 });
  assert.equal(flying, true);
  visitor.takeOver();
  assert.deepEqual(told, [['place', 16, 26, Math.PI / 4], ['back'], ['camera', 'YXZ'], ['view']]);
});

test('a camera in an oak steps out of it and keeps looking at the same point; one that stands clear stays', () => {
  const camera = new THREE.PerspectiveCamera(),
    clearView = createClearView({
      camera,
      space: () => ({ id: 'wood', ground: () => 0 }),
      collide: (x, z, room) => Math.hypot(x, z) < 1 + room,
    });
  camera.position.set(0, 1.7, 0);
  camera.lookAt(0, 1.7, -50);
  assert.equal(clearView(), true);
  assert.ok(Math.hypot(camera.position.x, camera.position.z) >= 1.6);
  const looks = camera.getWorldDirection(new THREE.Vector3()),
    meant = new THREE.Vector3(0, 1.7, -50).sub(camera.position).normalize();
  assert.ok(looks.dot(meant) > 0.9999);
  assert.equal(clearView(), false);
});

test('grass lies down under those on stage and before the lens, and rises as the film ends', () => {
  const pressed = createPressedDiscs(),
    counts = [],
    { count } = pressed;
  pressed.count = n => (counts.push(n), count(n));
  const treading = createTreading({
    pressed,
    eye: () => ({ x: 0, y: 1.6, z: 8 }),
    actors: { ann: { x: 2, z: 1, active: true }, bo: { x: 9, z: 9, active: false } },
  });
  treading.watch({ ann: {}, bo: {} }, { x: 2, y: 1, z: 1 });
  assert.ok(counts.at(-1) > 1, 'one disc for ann, and more along the line of sight');
  assert.ok(
    pressed.discs.some(disc => Math.abs(disc.x - 2) < 0.01 && Math.abs(disc.y - 1) < 0.01),
    'none lies under ann',
  );
  assert.ok(!pressed.discs.some(disc => Math.abs(disc.x - 9) < 0.01), 'bo is not there');
  treading.stand();
  assert.equal(counts.at(-1), 0);
  treading.walk(0.1, { x: 0, z: 7 });
  treading.tread(1, 7, 0.4);
});

test('a film that has not begun is at its first step, with nothing on', () => {
  const { playback, cues } = createScenePlayback();
  assert.deepEqual([playback.ev, playback.si, playback.t, playback.cap, cues.nextIndex], [null, 0, 0, -1, 0]);
});
