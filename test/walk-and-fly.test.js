// The visitor's way about a world and the guide to its keys, on the least of a page: elements that keep what they are told.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { addHouses } from '../motion/solids/house-solids.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { BIRD_KEYS, WALK_AND_FLY_KEYS, WALK_AND_FLY_TOUCHES, createKeyGuide } from '../runtime/pages/key-guide.js';
import { createWalkAndFly } from '../motion/visitor/walk-and-fly.js';

function element(tag) {
  const heard = {};
  return {
    tag,
    children: [],
    style: {},
    attributes: {},
    hidden: false,
    set textContent(text) {
      this.text = text;
      if (!text) this.children = [];
    },
    append(...more) {
      this.children.push(...more);
    },
    prepend(...more) {
      this.children.unshift(...more);
    },
    remove() {
      this.gone = true;
    },
    setAttribute(name, value) {
      this.attributes[name] = value;
    },
    addEventListener: (type, hear) => (heard[type] ??= new Set()).add(hear),
    removeEventListener: (type, hear) => heard[type]?.delete(hear),
    tell: (type, event = {}) => heard[type]?.forEach(hear => hear({ preventDefault() {}, stopPropagation() {}, timeStamp: 0, ...event })),
  };
}

function page() {
  const document = Object.assign(element('document'), { body: element('body'), head: element('head'), createElement: element });
  document.getElementById = id => document.head.children.find(child => child.id === id) ?? null;
  return { window: element('window'), document, performance: { now: () => 0 } };
}

const HOUSE = {
  points: [
    [-5, -30],
    [5, -30],
    [5, -20],
    [-5, -20],
  ],
  y0: 0,
  y1: 9,
};

function visitorIn(options = {}) {
  const host = page(),
    spaces = createSpaces({ id: 'yard', flyable: true, bound: 200 }),
    camera = new THREE.PerspectiveCamera(),
    orbit = { controls: { enabled: true, target: new THREE.Vector3() } },
    told = [];
  addHouses(spaces, [HOUSE]);
  camera.position.set(0, 1.7, 0);
  const visitor = createWalkAndFly({
    camera,
    canvas: element('canvas'),
    spaces,
    orbit,
    host,
    onChange: going => told.push(going),
    ...options,
  });
  const key = (type, code, more) => host.window.tell(type, { code, ...more });
  const go = (seconds, ...codes) => {
    codes.forEach(code => key('keydown', code));
    for (let i = 0; i < seconds * 60; i++) visitor.update(1 / 60);
    codes.forEach(code => key('keyup', code));
  };
  return { visitor, camera, orbit, told, key, go, host };
}

test('W sets off on the wing from where the camera is, and the end hands the view back', () => {
  const { visitor, camera, orbit, told, go } = visitorIn();
  go(1, 'KeyW');
  assert.equal(visitor.going(), 'fly');
  assert.equal(orbit.controls.enabled, false);
  assert.ok(camera.position.z < -10 && Math.abs(camera.position.x) < 1e-6, 'forward is where the camera looked');
  visitor.end();
  assert.equal(orbit.controls.enabled, true);
  assert.ok(orbit.controls.target.z < camera.position.z - 30, 'the orbit turns about what lies ahead');
  assert.deepEqual(told, ['fly', null]);
});

test('a flyer is stopped by a house and may come down on its roof, and a walker walks about on it', () => {
  const { visitor, camera, key, go } = visitorIn();
  go(4, 'KeyW');
  assert.ok(camera.position.z > -20 && camera.position.z < -18, `at the wall, z ${camera.position.z}`);
  go(1, 'Space');
  go(0.3, 'KeyW');
  key('keydown', 'KeyF');
  assert.equal(visitor.going(), 'walk');
  go(3);
  assert.ok(Math.abs(camera.position.y - 9 - 1.7) < 0.05, `stands on the roof, eye at ${camera.position.y}`);
});

test('a walker is stopped by a house, and Space twice changes between walking and flying', () => {
  const { visitor, camera, key, go } = visitorIn();
  visitor.begin(false);
  go(9, 'KeyW');
  assert.ok(camera.position.z > -20 && camera.position.z < -18.5, `before the wall, z ${camera.position.z}`);
  assert.ok(Math.abs(camera.position.y - 1.7) < 0.06);
  for (const timeStamp of [1000, 1200]) key('keydown', 'Space', { timeStamp });
  assert.equal(visitor.going(), 'fly');
});

test('a key written into a field, or dealt with by the page, moves nobody', () => {
  const heard = [];
  const { visitor, key } = visitorIn({ onKey: event => event.code === 'KeyN' && heard.push('N') > 0 });
  key('keydown', 'KeyW', { target: { closest: () => ({}) } });
  key('keydown', 'KeyW', { ctrlKey: true });
  key('keydown', 'KeyN');
  assert.equal(visitor.going(), null);
  assert.deepEqual(heard, ['N']);
});

test('the guide tells the keys in two columns and brings its style once', () => {
  const { document } = page();
  const guide = createKeyGuide({ doc: document });
  createKeyGuide({ doc: document, root: element('div'), corner: false });
  assert.match(createKeyGuide({ doc: document, corner: 'bottom right' }).element.className, /kg-corner kg-right/);
  const texts = () => guide.element.children.map(({ tag, text }) => [tag, text]);
  assert.equal(document.head.children.length, 1);
  assert.deepEqual(texts().slice(0, 2), [
    ['b', WALK_AND_FLY_KEYS[0][0]],
    ['span', WALK_AND_FLY_KEYS[0][1]],
  ]);
  assert.equal(texts().length, WALK_AND_FLY_KEYS.length * 2);
  guide.tell([['Esc', 'leave the boat']]);
  assert.deepEqual(texts(), [
    ['b', 'Esc'],
    ['span', 'leave the boat'],
  ]);
  guide.dispose();
  assert.equal(guide.element.gone, true);
});

test('what the bird adds makes the card no wider', () => {
  for (const column of [0, 1]) {
    const longest = lines => Math.max(...lines.map(line => line[column].length));
    assert.ok(longest(BIRD_KEYS) <= longest(WALK_AND_FLY_KEYS), BIRD_KEYS.map(line => line[column]).join(' | '));
  }
});

test('where there is only a finger the guide tells what it does, and a mouse is told its keys', () => {
  const { document } = page(),
    pointer = matches => ({ matchMedia: () => ({ matches }) }),
    first = (touches, onlyFingers) => {
      const { element } = createKeyGuide({ doc: document, touches, host: pointer(onlyFingers) });
      return [element.children[0].text, element.className.includes('kg-touches')];
    };
  assert.deepEqual(first(WALK_AND_FLY_TOUCHES, true), [WALK_AND_FLY_TOUCHES[0][0], true]);
  assert.deepEqual(first(WALK_AND_FLY_TOUCHES, false), [WALK_AND_FLY_KEYS[0][0], false]);
  assert.deepEqual(first(null, true), [WALK_AND_FLY_KEYS[0][0], false], 'and with nothing for a finger it is not shown there');
});

test('a visitor who arrives at a place is in flight before it, over what stands about, and looks at it', () => {
  const { visitor, camera } = visitorIn();
  visitor.arrive({ x: 0, z: -25 });
  assert.equal(visitor.going(), 'fly');
  const to = new THREE.Vector3(0, 4.5, -25).sub(camera.position),
    look = camera.getWorldDirection(new THREE.Vector3());
  assert.ok(Math.hypot(to.x, to.z) > 20, 'clear of the house');
  assert.ok(to.normalize().dot(look) > 0.99, 'facing it');
  assert.ok(visitor.where().y >= 9, 'as high as its roof');
  visitor.arrive({ x: 199, z: 199 });
  assert.ok(Math.abs(visitor.where().x) <= 200 && Math.abs(visitor.where().z) <= 200, 'within what can be flown in');
});

test('on a touch screen one arrow takes off, and the other sinks and lands', () => {
  const { visitor, host, go } = visitorIn(),
    lift = host.document.body.children.find(child => child.className === 'vc-lift'),
    [rise, sink] = lift.children;
  assert.equal(lift.hidden, true, 'nothing to press before the visitor sets off');
  visitor.begin(false);
  assert.deepEqual([lift.hidden, sink.hidden], [false, true], 'on foot the rising arrow alone');
  rise.tell('pointerdown');
  assert.deepEqual([visitor.going(), sink.hidden], ['fly', false]);
  go(1);
  rise.tell('pointerup');
  const high = visitor.player.y;
  assert.ok(high > 5);
  sink.tell('pointerdown');
  go(0.2);
  assert.equal(visitor.going(), 'fly', 'not before the ground');
  go(4);
  assert.equal(visitor.going(), 'walk');
});
