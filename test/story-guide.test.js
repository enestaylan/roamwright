/** The way through a world's films (rendering/marks/story-guide.js): a mark at each, the line that says what to do, and the pointer to the next. */
import assert from 'node:assert/strict';
import test, { afterEach, beforeEach } from 'node:test';
import * as THREE from 'three';
import { createLabelRange } from '../rendering/marks/label-range.js';
import { STORY_GUIDE_WORDS, createStoryGuide, markerFoot } from '../rendering/marks/story-guide.js';
import { fakePage } from '../tools/fake-page.mjs';

let before, host;
beforeEach(() => {
  before = globalThis.document;
  host = fakePage();
  globalThis.document = host.document;
});
afterEach(() => (before === undefined ? delete globalThis.document : (globalThis.document = before)));

/** A land with two films and a cellar with a third, its marks, its page, and a visitor to walk about in it. */
function around() {
  const camera = new THREE.PerspectiveCamera(50, 1280 / 720, 0.2, 900);
  camera.position.set(0, 2, 20);
  camera.lookAt(0, 2, 0);
  camera.updateMatrixWorld();
  const films = [
      { id: 'ford', title: 'The ford', space: 'land', marker: [0, 0] },
      { id: 'mill', title: 'The mill', space: 'land', marker: [60, 0] },
      { id: 'oath', title: 'The oath', space: 'cellar', marker: [0, 0] },
    ],
    spaces = {
      land: { id: 'land', flyable: true, ground: () => 1, group: new THREE.Group() },
      cellar: { id: 'cellar', ground: () => 0, group: new THREE.Group() },
    },
    seen = new Set(),
    begun = [],
    player = { x: 30, y: 2, z: 30 },
    is = { space: spaces.land, film: false, busy: false, standing: ['land', 'cellar'] },
    parts = Object.fromEntries(['line', 'pointer', 'map', 'bar'].map(part => [part, host.document.createElement('div')])),
    guide = createStoryGuide({
      films,
      markers: { camera, defaultParent: new THREE.Group(), getViewport: () => ({ width: 1280, height: 720 }), labelRange: createLabelRange(4, 30) }, // prettier-ignore
      space: () => is.space,
      spaceOf: id => (is.standing.includes(id) ? spaces[id] : null),
      placeOf: (film, out) => Object.assign(out, { x: 0, y: 0, z: 0 }),
      isSeen: film => seen.has(film.id),
      begin: film => begun.push(film.id),
      visitor: { player, isFlying: () => false, isBusy: () => is.busy, inFilm: () => is.film },
      element: part => parts[part],
    });
  let seconds = 0;
  const look = (dt = 1) => guide.update(dt, (seconds += dt));
  return { guide, films, spaces, seen, begun, player, is, parts, look };
}

test('the first film not seen is pointed to, and the line says how to leave a place it is not in', () => {
  const { guide, films, spaces, seen, is, parts, look } = around();
  guide.stand();
  guide.stand(); // each stands once
  assert.equal(guide.markers.length, 3);
  assert.deepEqual(films[1].pos, { x: 60, y: 1, z: 0 });
  guide.suggest();
  guide.refresh();
  assert.equal(guide.story.next, films[0]);
  look();
  assert.equal(parts.pointer.hidden, false);
  assert.match(parts.pointer.style.transform, /^translate\(/);
  assert.equal(parts.line.hidden, true);

  is.space = spaces.cellar;
  look();
  assert.deepEqual([parts.line.textContent, parts.pointer.hidden], [STORY_GUIDE_WORDS.leave, true]);
  is.space = spaces.land;
  seen.add('ford').add('mill');
  guide.suggest();
  look();
  assert.equal(guide.story.next, films[2]);
  assert.ok(parts.map.classList.contains('pulse'), 'the next is in another land: the map is where to look');
  seen.add('oath');
  guide.suggest();
  look();
  assert.deepEqual([guide.story.next, parts.line.textContent], [null, STORY_GUIDE_WORDS.allSeen]);
});

test('a film begins when somebody steps into its mark, never where they woke', () => {
  const { guide, begun, player, is, look } = around();
  guide.stand();
  guide.refresh();
  Object.assign(player, { x: 0, z: 0 });
  guide.arrived();
  look();
  assert.deepEqual(begun, []);
  Object.assign(player, { x: 12, z: 12 });
  look();
  is.busy = true;
  Object.assign(player, { x: 0, z: 0 });
  look();
  assert.deepEqual(begun, [], 'a panel is open');
  Object.assign(player, { x: 12, z: 12 });
  is.busy = false;
  look();
  Object.assign(player, { x: 0, z: 0 });
  look();
  assert.deepEqual(begun, ['ford']);
});

test('a space that goes takes its marks, and has them again when it is made anew', () => {
  const { guide, films, is } = around();
  guide.stand();
  guide.letGo('cellar');
  is.standing = ['land'];
  assert.deepEqual([guide.markers.length, films[2].pos], [2, null]);
  guide.stand();
  assert.equal(guide.markers.length, 2);
  is.standing = ['land', 'cellar'];
  guide.stand();
  assert.equal(guide.markers.length, 3);
});

test('a mark stands on the water where its place is waded, and on the ground beside it, above it and under deep water', () => {
  const space = (bed, waters) => ({ ground: () => bed, group: { userData: { waters } } }),
    pool = { y: 1.58, over: [-4.5, -10.5, 4.5, 10.5] };
  assert.equal(markerFoot(space(0.9, [pool]), 0, -2), 1.58);
  assert.equal(markerFoot(space(0.9, [pool]), 6, -2), 0.9);
  assert.equal(markerFoot(space(2.1, [pool]), 0, -2), 2.1);
  assert.equal(markerFoot(space(-3, [pool]), 0, -2), -3);
  assert.equal(markerFoot({ ground: () => 4 }, 0, 0), 4);
});
