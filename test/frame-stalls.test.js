import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFrameStalls, hidePageRound, measureFrameStalls } from '../rendering/measure/frame-stalls.js';
import { formatFrameStalls, summarizeFrameStalls } from '../runtime/frames/perf-probe.js';
import { fakeGL } from './fake-gl.js';

// A page whose frame clock, timers and messages are moved by hand: what the recorder is told, and when.
function fakePage() {
  let time = 0,
    nextHandle = 0;
  const frames = new Map(),
    timers = new Map(),
    messages = new Map(),
    page = {
      closed: 0,
      requestAnimationFrame(callback) {
        frames.set(++nextHandle, callback);
        return nextHandle;
      },
      cancelAnimationFrame(handle) {
        frames.delete(handle);
      },
      setTimeout(callback) {
        timers.set(++nextHandle, callback);
        return nextHandle;
      },
      clearTimeout(handle) {
        timers.delete(handle);
      },
      addEventListener() {},
      removeEventListener() {},
      MessageChannel: class {
        constructor() {
          this.port1 = { onmessage: null, close: () => page.closed++ };
          this.port2 = {
            close: () => page.closed++,
            postMessage: () => messages.set(++nextHandle, () => this.port1.onmessage?.({})),
          };
        }
      },
    };
  const answer = queue => {
    const [handle, callback] = [...queue][0] || [];
    if (!callback) return false;
    queue.delete(handle);
    callback();
    return true;
  };
  return {
    page,
    clock: () => time,
    add: ms => (time += ms),
    // the frame at `at`: the callbacks asked for, each moving the clock by its own script
    show(at) {
      time = at;
      for (const [handle, callback] of [...frames]) {
        frames.delete(handle);
        callback(at);
      }
    },
    // the thread answers its own request to be called back by timer, `ms` after it was last known free
    ping(ms) {
      time += ms;
      return answer(timers);
    },
    // ... and by message
    reply(ms) {
      time += ms;
      return answer(messages);
    },
    // the thread free, called back every millisecond both ways, until a moment before the next frame
    idle(until) {
      while (time + 1 < until) {
        time += 1;
        answer(timers);
        answer(messages);
      }
    },
    pending: () => timers.size + messages.size,
  };
}

test('a stall recorder splits each frame into the holds before its callbacks, the script in them and the holds after, by timers and by messages', () => {
  const world = fakePage(),
    { page } = world,
    requestFrame = page.requestAnimationFrame,
    recorder = createFrameStalls({ page, clock: world.clock });
  // the page's loop: it asks for the next frame first, as a page's own loop does, then works for five milliseconds
  let loops = 0;
  const loop = () => {
    page.requestAnimationFrame(loop);
    loops++;
    world.add(5);
  };
  page.requestAnimationFrame(loop); // asked for before the recorder ran: this one callback is not timed
  recorder.start();
  assert.notEqual(page.requestAnimationFrame, requestFrame, 'requestAnimationFrame is wrapped while the recorder runs');
  const at = [16.7, 33.4, 50.1, 66.8, 83.5, 100.2];
  for (let i = 0; i < at.length; i++) {
    world.show(at[i]);
    world.ping(1.2); // the browser's rendering steps for the frame, then the first callback back
    world.reply(0);
    if (i === 2 || i === 3) {
      // twice, something that is not the script keeps the thread from its timers for seven milliseconds while its
      // messages come back every millisecond
      for (let k = 0; k < 6; k++) world.reply(1);
      world.ping(1);
      world.reply(0);
    }
    if (i + 1 < at.length) world.idle(at[i + 1]);
  }
  const report = recorder.report();
  // the first frame is not timed and the one after it only opens the record: four are kept
  assert.equal(report.frames, 4);
  assert.equal(report.interval.toFixed(1), '16.7');
  assert.equal(report.script.toFixed(1), '5.0');
  assert.equal(report.before.toFixed(1), '0.5'); // the thread is called back every millisecond while free: half a millisecond before each frame
  assert.equal(report.hold.toFixed(1), '7.0'); // the timers' median wait: seven in two of the four frames
  assert.equal(report.messageHold.toFixed(1), '1.2'); // the messages': the rendering steps and the first callback back
  assert.equal(report.longest.toFixed(1), '7.0');
  assert.equal(report.free.toFixed(1), '10.0'); // reckoned from the shorter ask: the thread was free ten milliseconds
  assert.deepEqual(report.over, [0, 0, 0]);
  assert.equal(loops, at.length);
  assert.equal(
    formatFrameStalls(report),
    '4 frames; a frame stands 16.7 ms: the thread held before its callbacks 0.5 ms, the script in them 5.0 ms, the thread held ' +
      'after them 7.0 ms by its timers, 1.2 ms by its messages (at most 7.0), free 10.0 ms; standing over 20 ms: 0, 25 ms: 0, 34 ms: 0',
  );
  recorder.clear();
  assert.equal(recorder.report().frames, 0);
  recorder.stop();
  assert.equal(page.requestAnimationFrame, requestFrame);
  assert.equal(page.closed, 2, 'both ends of the channel are closed');
  recorder.stop(); // nothing left to undo
  assert.equal(page.requestAnimationFrame, requestFrame);
});

test('a frame standing over a refresh is counted, a hold before the callbacks is not taken for the script, and the shorter ask reckons the free time', () => {
  const samples = {
    count: 4,
    intervals: new Float64Array([16.7, 34, 25.5, 16.7]),
    befores: new Float64Array([0.5, 12, 0.5, 0.5]),
    scripts: new Float64Array([4, 4, 4, 4]),
    holds: new Float64Array([1, 1, 3, 1]),
  };
  const byTimers = summarizeFrameStalls(samples, [20, 34]);
  assert.equal(byTimers.frames, 4);
  assert.equal(byTimers.interval, 25.5); // the upper middle of 16.7, 16.7, 25.5 and 34
  assert.equal(byTimers.before, 0.5);
  assert.equal(byTimers.script, 4);
  assert.equal(byTimers.hold, 1);
  assert.equal(byTimers.messageHold, null, 'no messages were recorded');
  assert.equal(byTimers.longest, 3);
  assert.equal(byTimers.free, 25.5 - 0.5 - 4 - 1);
  assert.deepEqual(byTimers.over, [2, 0]);
  // the timers waited nine milliseconds in the median frame and the messages one: the thread was free eight of the nine
  const both = summarizeFrameStalls({
    ...samples,
    holds: new Float64Array([9, 9, 9, 9]),
    messageHolds: new Float64Array([1, 1, 1, 1]),
  });
  assert.equal(both.hold, 9);
  assert.equal(both.messageHold, 1);
  assert.equal(both.free, 25.5 - 0.5 - 4 - 1);
  assert.equal(both.longest, 9);
  assert.match(
    formatFrameStalls(both),
    /the thread held after them 9\.0 ms by its timers, 1\.0 ms by its messages \(at most 9\.0\), free 20\.0 ms; standing over 20 ms: 2, 25 ms: 2, 34 ms: 0$/,
  );
  const none = summarizeFrameStalls({ ...samples, count: 0 });
  assert.deepEqual(none, {
    frames: 0,
    interval: 0,
    before: 0,
    script: 0,
    hold: 0,
    messageHold: null,
    longest: 0,
    free: 0,
    over: [0, 0, 0], // one for each length asked by default
  });
  assert.match(formatFrameStalls(none, [20, 34]), /; standing over 20 ms: 0, 34 ms: 0$/);
});

test('a recorder stopping under another wrapper leaves that wrapper standing', () => {
  const { page } = fakePage(),
    recorder = createFrameStalls({ page });
  recorder.start();
  const wrapped = page.requestAnimationFrame,
    over = callback => wrapped(callback);
  page.requestAnimationFrame = over;
  recorder.stop();
  assert.equal(page.requestAnimationFrame, over);
});

test('hiding the page round a canvas hides every other element up to the body, and shows the page again as it was', () => {
  const element = () => ({ children: [], parentElement: null, style: { display: '' } }),
    body = element(),
    stage = element(),
    canvas = element(),
    beside = element(),
    hud = element(),
    title = element();
  stage.children = [canvas, beside];
  canvas.parentElement = beside.parentElement = stage;
  body.children = [stage, hud, title];
  stage.parentElement = hud.parentElement = title.parentElement = body;
  hud.style.display = 'block';
  const show = hidePageRound(canvas, { document: { body } });
  assert.deepEqual(
    [stage.style.display, beside.style.display, hud.style.display, title.style.display],
    ['', 'none', 'none', 'none'],
    'what lays the canvas out stays; all else in its ancestors up to the body is hidden',
  );
  show();
  assert.deepEqual([beside.style.display, hud.style.display, title.style.display], ['', 'block', '']);
});

test('a stall measurement keeps frames for each phase in turn, with what each handed the card, and undoes every change', async () => {
  // A page drawn on by hand: its clock, frames, timers and messages move as the probe waits
  const world = fakePage(),
    { page } = world;
  let draws = 40;
  const calls = [],
    logs = [],
    gl = fakeGL();
  const requestFrame = page.requestAnimationFrame,
    originalDraw = gl.drawArrays,
    renderer = { info: { programs: [] }, getContext: () => gl, renderBufferDirect() {} };
  // the page's own loop: it draws, and asks for the next frame
  const loop = () => {
    page.requestAnimationFrame(loop);
    for (let i = 0; i < draws; i++) gl.drawArrays(0, 0, 3);
  };
  page.requestAnimationFrame(loop);
  // the probe's wait: a millisecond at a time, the thread called back between frames
  const wait = async ms => {
    const until = world.clock() + ms;
    let lastFrame = world.clock();
    while (world.clock() < until) {
      world.add(1);
      world.ping(0);
      world.reply(0);
      if (world.clock() - lastFrame >= 16.7) {
        lastFrame = world.clock();
        world.show(world.clock());
      }
    }
  };
  const told = await measureFrameStalls({
    renderer,
    phases: [
      ['as it is'],
      [
        'with fewer draws',
        () => {
          calls.push('fewer');
          draws = 5;
        },
        () => {
          calls.push('again');
          draws = 40;
        },
      ],
    ],
    noteLog: (kind, text) => logs.push([kind, text]),
    wait,
    stallMs: 500,
    settleMs: 100,
    page,
    clock: world.clock,
  });
  assert.deepEqual(calls, ['fewer', 'again']);
  assert.equal(told.length, 2);
  assert.match(
    told[0],
    /^as it is: \d+ frames; a frame stands [\d.]+ ms: the thread held before its callbacks [\d.]+ ms, the script in them [\d.]+ ms, the thread held after them [\d.]+ ms by its timers, [\d.]+ ms by its messages \(at most [\d.]+\), free [\d.]+ ms; standing over 20 ms: \d+, 25 ms: \d+, 34 ms: \d+; each frame handed the card 40 draws and 0 target switches, 0 buffer writes of 0 B, 0 texture writes of 0 B, 0 links; 0 worker replies$/,
  );
  assert.match(told[1], /^with fewer draws: .*each frame handed the card 5 draws and /);
  assert.equal(logs.length, 1, "nothing is logged for a long frame meanwhile, only the recorder's one opening line");
  assert.equal(page.requestAnimationFrame, requestFrame, "the page's requestAnimationFrame is put back");
  assert.equal(gl.drawArrays, originalDraw, "the card's functions are put back");
  assert.equal(draws, 40);
  assert.equal(page.closed, 2);
});
