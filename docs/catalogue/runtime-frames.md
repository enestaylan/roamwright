---
title: runtime/frames
---

# runtime/frames

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `runtime/frames/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A clock for each frame that never jumps and rests while the page is hidden

`createFrameLoop` of `runtime/frames/frame-loop.js` ([A world](world.md)). The animation loop of a world: one step and one drawing per screen refresh, at most sixty a second, paused while the page is hidden, with the world's step held to a longest one, the script's work watched, and the frame rate read out now and then.

```js
import { createFrameLoop } from 'roamwright/runtime/frames/frame-loop.js';

const loop = createFrameLoop({
  isPaused: () => document.hidden,
  step: dt => dt > 0, // the world moves by `dt` seconds, never more than a tenth
  render: () => renderer.render(scene, camera),
  requestFrame: () => {},
});
loop.frame(0); // one frame by hand; `loop.start()` lets them follow the screen
```

**Gives back:** `start` has the first frame drawn at the screen's next refresh, and the others after it. `readings`: `fps`, `ms` (a frame), `scriptMs` (the script's part of a frame), and the `seconds` and `frames` they were read over. `rest()` forgets when the last frame was, so the next only marks the time; `readOutSoon()` reads out at the next frame; `uncap()` draws at every refresh, for a tool that times frames, until `uncap(false)`.

## A note of each time the world stood still, and what held it

`formatLongFrameMessage` of `runtime/frames/perf-watch.js` ([A page](page.md)). Watches a world while somebody visits it and writes down when it stalled, for how long and what held it.

```js
import { createPerfWatch, formatLongFrameMessage } from 'roamwright/runtime/frames/perf-watch.js';

const watch = createPerfWatch({ noteLog: (kind, text) => console.log(kind, text) });
console.log(formatLongFrameMessage(2, 340, 'paintMap 280 ms'));
watch.stop?.();
```

## A page that measures itself, wound on to a second of a film and held there

`createProbeFilm` of `runtime/frames/probe-world.js` ([A world](world.md)). What only the world knows of a page that measures itself (`rendering/measure/perf-probe.js`): the films it can wind on and hold, its light, and changes of its own to try.

```js
import { createProbeFilm } from 'roamwright/runtime/frames/probe-world.js';

const director = { ev: { id: 'arrival' }, t: 0, ready: true, ending: false, paused: false };
const film = createProbeFilm({ director, page: { mode: 'scene' }, step: seconds => (director.t += seconds) });
await film.seekScene(12); // twelve seconds in, without a picture between
film.holdScene(true);
```

**Gives back:** `getScene`, `seekScene`, `holdScene`.

## A small box on the screen with the frames a second and what they cost

`createPerfBoxState` of `runtime/frames/perf-box-text.js` ([A page](page.md)). The words and numbers of an on-screen readout of performance; drawing the box is the page's own.

```js
import { createPerfBoxState } from 'roamwright/runtime/frames/perf-box-text.js';

const kept = createPerfBoxState();
```

**Gives back:** `memory`.

## A thing drawn finely near by, with no flicker at the edge

`detailLens` of `runtime/frames/detail-range.js` ([Matter and motion](matter.md)). Decides how finely a thing is drawn by how far it is, with a little room at each edge so that nothing flickers between two levels as the visitor sways.

```js
import { detailLens, withinDetailRange } from 'roamwright/runtime/frames/detail-range.js';

let near = false;
near = withinDetailRange(38 ** 2, near, detailLens(camera), [40, 46]); // comes at forty metres, goes at forty-six
```

## A tool or a journey that goes on once something else has happened

`until` of `runtime/frames/wait-until.js` ([A page](page.md)). Waits until something is so, looking now and then, and no longer than it is told.

```js
import { until } from 'roamwright/runtime/frames/wait-until.js';

let isOpen = false;
setTimeout(() => (isOpen = true), 30);
await until(() => isOpen, { every: 10 }); // true, some 30 milliseconds on
await until(() => false, { every: 10, most: 50 }); // false: it never came
```

**Gives back:** Whether it was so in the end.

## An arrival behind the dark whose first view is spread over frames

`movesPeople` of `runtime/frames/arrival-frames.js` ([A world](world.md)). What each frame does behind the dark curtain of an arrival (`runtime/loading/arrival-stage.js`), so that no two heavy parts of the first view fall into one frame. Frames count from 0, where the visitor is set down; `ARRIVAL_AWAY` is the time before, while the place is being prepared, and any other number below 0 is a frame of no arrival, which does everything.

```js
import { drawnInArrival, movesPeople } from 'roamwright/runtime/frames/arrival-frames.js';

drawnInArrival(1); // 'farShadow': of the hidden frames, the second draws only that
movesPeople(1); // false: people are stepped from the third on
```

**Gives back:** Whether people, crowds, labels and effects are stepped in it.

## An even rate of frames on a device that cannot always keep up

`createSteadyFrames` of `runtime/frames/steady-frames.js` ([A page](page.md)). Holds an even rate of frames on a device that cannot always keep up: an even 30 looks smoother than an uneven 45.

```js
import { createSteadyFrames } from 'roamwright/runtime/frames/steady-frames.js';

let scale = 1;
const steady = createSteadyFrames({
  ownScale: () => 1,
  leastScale: () => 0.7,
  setScale: to => (scale = to), // the world is drawn smaller inside the same picture
  judged: () => true,
});
if (steady.frame(performance.now())) console.log('this refresh is drawn'); // asked at each refresh
```

**Gives back:** `pace` is its state, to read: `halved`, `scale` (0 while the preset's own).

## Building work done all at once, for a test or a tool that shows no frames

`unpaced` of `runtime/frames/unpaced-budget.js` ([Matter and motion](matter.md)). The budget of a world that paces nothing: every step runs at once (frame-budget.js is the one that spreads them over frames).

```js
import { unpaced } from 'roamwright/runtime/frames/unpaced-budget.js';

await unpaced.task();
```

## Costly work left out for what stands behind a wall

`createVisibilityQueries` of `runtime/frames/seen.js` ([Parts](part.md)). Asks the graphics card whether a mesh can be seen at all or stands behind something, so that costly work for hidden things can be left out.

```js
import { createVisibilityQueries } from 'roamwright/runtime/frames/seen.js';

const { isSeen } = createVisibilityQueries({ renderer, camera, frame: () => frame });
```

## Detail that comes and goes as one, though a world keeps it in several lists

`listTogether` of `runtime/frames/listed-together.js` ([Parts](part.md)). Puts what one thing has in several lists of a world into them at once, and takes it out again at once: the near groups, the cells and the ticks of a town's detail, which come as the visitor nears it and go when it is long behind.

```js
import { listTogether } from 'roamwright/runtime/frames/listed-together.js';

const ticks = [], groups = ['the road'],
  detail = listTogether([[ticks, [() => {}]], [groups, ['a stall', 'a cart']]]);
detail.add(); // three groups, one tick
detail.remove(); // 'the road' alone again
```

**Gives back:** `add` puts them at the ends of their lists; `remove` takes them out, wherever they are.

## How long the graphics card works on a frame

`createGpuTiming` of `runtime/frames/gpu-timing.js` ([Matter and motion](matter.md)). Per-renderer WebGL2 fence and timer queries for measuring frame cost.

```js
import { createGpuTiming } from 'roamwright/runtime/frames/gpu-timing.js';

const { cardDone } = createGpuTiming(renderer);
await cardDone();
```

**Gives back:** `cardBlocks`, `cardDone`, `cardWork`, `timeCard`.

## Long work cut into small pieces that run at once and still let the page breathe

`createNextTask` of `runtime/frames/next-task.js` ([Matter and motion](matter.md)). Runs small pieces of work one after another as soon as the page has a turn, without the four milliseconds a nested timer waits.

```js
import { createNextTask } from 'roamwright/runtime/frames/next-task.js';

const next = createNextTask();
next(() => {}); // runs as the next task
```

**Gives back:** Queues `run` as the next task.

## Long work that lets the page draw between its steps

`nextFrame` of `runtime/frames/frame-yield.js` ([Matter and motion](matter.md)). Waits that give the page back its frame: for the next frame, or until that frame can be seen. For long jobs on the page's own thread.

```js
import { nextFrame } from 'roamwright/runtime/frames/frame-yield.js';

for (const house of ['mill', 'inn']) {
  console.log('raising the ' + house);
  await nextFrame(); // the page draws, and the visitor sees how far it has come
}
```

**Gives back:** Kept when the next frame begins. **Shown by:** [from-map.js](../../examples/from-map.js).

## Many kinds of work in the background that together never hold a frame

`createFrameShare` of `runtime/frames/frame-share.js` ([Matter and motion](matter.md)). What of a frame may go to work nobody waits for, once for the whole page: rooms being furnished, long work in steps, kerbs laid ahead, people who settle in a house. Each keeps to a few milliseconds by itself; all in the same frame they would hold it for many times that. Here the first takes what it needs, and the others what that leaves or the next frame.

```js
import { createFrameShare } from 'roamwright/runtime/frames/frame-share.js';

const share = createFrameShare();
share.shareOut(); // once the page is seen: until then nobody notices a long frame, and all go on at once
const things = [{}, {}],
  began = performance.now(),
  until = began + share.left(6); // no milliseconds at all where others had them
while (things.length && performance.now() < until) things.pop();
share.took(performance.now() - began);
```

**Gives back:** `left` how many milliseconds of this frame are left for one who would take `most`; `took` tells how many it was; `turn` waits for a frame that has room, three at the most.

## Many long jobs at once that together may not hold a frame

`createSharedTurns` of `runtime/frames/shared-turns.js` ([Matter and motion](matter.md)). One budget of a frame's time for many long jobs at once: rooms that are furnished, houses that go up. Each job by itself holds a frame for a few milliseconds and waits for the next; thirty of them side by side would hold it for thirty times as long. Here they take turns, and the one that began first goes on first, so that things come whole one after another rather than all of them at the very end.

```js
import { createSharedTurns } from 'roamwright/runtime/frames/shared-turns.js';

const turns = createSharedTurns();
async function furnish(room) {
  const nextTurn = turns.join(); // this job's own place in the row
  for (const thing of room.things) {
    await nextTurn();
    thing.stands = true;
  }
}
await Promise.all([{ things: [{}, {}] }, { things: [{}] }].map(furnish));
```

**Gives back:** `join` gives a job its place: a function that waits for its next turn, to be called between two of its pieces.

## No more than sixty frames a second on a screen that shows more

`createFrameCap` of `runtime/frames/frame-cap.js` ([Matter and motion](matter.md)). At most sixty frames a second, on every level of quality: a screen of 120 or 144 Hz costs no more than one of 60.

```js
import assert from 'node:assert/strict';
import { createFrameCap } from 'roamwright/runtime/frames/frame-cap.js';

const isDue = createFrameCap();
assert.deepEqual([0, 8.3, 16.7, 25, 33.3].map(isDue), [true, false, true, false, true]); // a screen of 120 Hz
```

**Gives back:** Asked at each refresh with its time in milliseconds: whether a frame is drawn at this one.

## One long piece of work spread over frames, or done at once where nobody waits

`atOnce` of `runtime/frames/in-steps.js` ([Matter and motion](matter.md)). Long work written as a generator that yields every fraction of a millisecond, so that the same code runs at once where nothing waits for it (a worker) and a few milliseconds a frame where a page is drawing (a browser with no workers to give).

```js
import { atOnce, overFrames } from 'roamwright/runtime/frames/in-steps.js';

function* paintHouses(houses) {
  for (const house of houses) {
    house.isPainted = true;
    yield; // here a frame may be drawn
  }
}
const houses = [{}, {}, {}];
await overFrames(paintHouses(houses));
atOnce(paintHouses(houses)); // the same work, for a test or a build
```

**Gives back:** What it returns. **Shown by:** [bilkent/estates/stand.js](../../examples/bilkent/estates/stand.js), [bilkent/life/one-house.js](../../examples/bilkent/life/one-house.js).

## Small jobs done in what a frame has to spare

`createFrameBudget` of `runtime/frames/frame-budget.js` ([Matter and motion](matter.md)). Shares what a frame has to spare among jobs that would rather be done now than later: uploads, small builds, detail near the eye. Each asks before it runs, and is refused when the frame is full.

```js
import { createFrameBudget } from 'roamwright/runtime/frames/frame-budget.js';

const budget = createFrameBudget();
```

**Gives back:** `begin()` at the start of each frame; `task(step)` registers a job and gives the function that tries it, which tells whether it ran. **Shown by:** [from-map.js](../../examples/from-map.js).

## Something large that is built bit by bit as the visitor nears, and must stand when he arrives

`stepsAhead` of `runtime/frames/steps-ahead.js` ([Parts](part.md)). What is built ahead of need: a few milliseconds a frame while the visitor is still on the way, made ready to be drawn once it stands, and finished at once if he is there first. It is told as a generator that yields between its slices.

```js
import { stepsAhead } from 'roamwright/runtime/frames/steps-ahead.js';

function* build() { for (const part of ['walls', 'nests']) { raise(part); yield; } }
const raise = part => part,
  ahead = stepsAhead(build(), { prepare: async signal => {} });
ahead.step(); // each frame, as he comes nearer
ahead.finish(); // he is there
```

**Gives back:** `step` builds one slice if there is time in the frame, `stepNow` one whatever the time; `ready` settles when it can be drawn; `between` builds it a slice at a time with the caller's own breaths between, and waits for that; `finish` builds all that is left.

## The order of all that a world does in a frame, and what of it rests unseen

`createWorldLoop` of `runtime/frames/world-loop.js` ([A world](world.md)). The frame of a whole world: who moves, what follows them, what is drawn, each a row in the order it is done, and each resting when nobody would see it: behind the dark of an arrival, in the steps of a film that is wound on, while a film is held still, under a panel, or while the page is hidden.

```js
import { createWorldLoop } from 'roamwright/runtime/frames/world-loop.js';

const page = { mode: 'play', elapsed: 0, frame: 0, arrivalFrame: -1, panel: null },
  told = [];
const loop = createWorldLoop({
  page,
  modes: { play: seconds => told.push('the visitor') },
  steps: [
    seconds => told.push('the wind'),
    { from: 'people', steps: [seconds => told.push('the crowd')] },
    { isSeenOnly: true, steps: [seconds => told.push('the names over the houses')] },
  ],
  render: seconds => told.push('the picture'),
  requestFrame: () => {},
});
loop.frame(0); // one frame by hand; `loop.start()` lets them follow the screen
loop.update(1 / 60); // one step by hand, for a check
```

**Gives back:** `frame`, `readings`, `rest`, `readOutSoon` and `uncap` as `createFrameLoop` gives them; `update` is one step of the world without its picture; `dispose()` stops listening to the page. **Ends:** `dispose()`.

## To know all that stands somewhere, though only a part of it is drawn now

`standingCopies` of `runtime/frames/detail-forms.js` ([Matter and motion](matter.md)). What stands somewhere, however little of it is drawn just now. Level of detail hides a mesh, or fills it with other copies, by where the camera is; whoever asks what another camera would meet there (shot-sight-set.js) asks here instead. Those that hide things tell it once, as they make them; it keeps nothing alive.

```js
import * as THREE from 'three';
import { standingCopies } from 'roamwright/runtime/frames/detail-forms.js';

const copies = standingCopies(new THREE.Mesh(geometry)); // null: nothing noted, so what is drawn is all
```

**Gives back:** The lots of them; null for a mesh whose own instances are all there is to it.

## To measure what a feature costs by switching it off and on by turns

`formatTurnsResult` of `runtime/frames/perf-probe.js` ([A world](world.md)). A page that measures itself: what a route is flown over, how a feature is switched off and on by turns, and how the frame times that come of it are summed up in words. `rendering/measure/perf-probe.js` runs it.

```js
import { formatTurnsResult } from 'roamwright/runtime/frames/perf-probe.js';

const told = formatTurnsResult([58, 60, 59], [52, 51, 53]); // without it, and with it
```

## To notice that a page has been slow for a while and draw less

`createFramePacingMonitor` of `runtime/frames/frame-pacing.js` ([A world](world.md)). Notices when a page has been slow for a while, not for one frame, so that it can step its quality down.

```js
import { createFramePacingMonitor } from 'roamwright/runtime/frames/frame-pacing.js';

const pacing = createFramePacingMonitor({ minimumFps: 30, onSlow: fps => {} });
pacing.sample(16.7); // each frame, the milliseconds it took
```

## Work that waits until the page has a moment to spare

`whenIdle` of `runtime/frames/when-idle.js` ([Matter and motion](matter.md)). Runs a piece of work when the page has nothing better to do, and no later than it is told.

```js
import { whenIdle } from 'roamwright/runtime/frames/when-idle.js';

whenIdle(() => console.log('the map is made ready, though nobody asked for it yet'), { timeout: 2000 });
```
