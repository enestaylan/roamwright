import assert from 'node:assert/strict';
import test from 'node:test';
import { createEvents } from '../runtime/pages/events.js';

test('an event owner withdraws only its own listener', () => {
  const events = createEvents();
  const calls = [];
  events.on('visit', () => calls.push('kept'));
  const leave = events.on('visit', () => calls.push('released'));
  events.emit('visit');
  leave();
  leave();
  events.emit('visit');
  assert.deepEqual(calls, ['kept', 'released', 'kept']);
});

test('the first listener of an event can be withdrawn', () => {
  const events = createEvents();
  const calls = [];
  const leave = events.on('visit', () => calls.push('first'));
  leave();
  events.emit('visit');
  assert.deepEqual(calls, []);
});

test('a listener withdrawn while its event runs does not stop the listeners after it', () => {
  const events = createEvents();
  const calls = [];
  const leave = events.on('end', () => {
    calls.push('first');
    leave();
  });
  events.on('end', () => calls.push('second'));
  events.emit('end');
  events.emit('end');
  assert.deepEqual(calls, ['first', 'second', 'second']);
});

test("an owner's listeners are released together and no other owner's", () => {
  const events = createEvents();
  const calls = [];
  const place = {},
    other = {};
  events.onFor(place, 'cue', () => calls.push('place cue'));
  events.onFor(place, 'end', () => calls.push('place end'));
  events.onFor(other, 'cue', () => calls.push('other cue'));
  assert.equal(events.releaseListeners(place), 2);
  assert.equal(events.releaseListeners(place), 0);
  events.emit('cue');
  events.emit('end');
  assert.deepEqual(calls, ['other cue']);
});
