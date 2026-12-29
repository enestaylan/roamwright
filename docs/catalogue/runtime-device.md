---
title: runtime/device
---

# runtime/device

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `runtime/device/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A check that the highest quality level holds nothing back

`levelFaults` of `runtime/device/level-faults.js` ([Parts](part.md)). Says what is wrong with the figures of a world's quality levels: whether the highest, which holds nothing back, really has every figure and none at less than the level below it, and whether anything but the visitor's hand could take it.

```js
import assert from 'node:assert/strict';
import { levelFaults } from 'roamwright/runtime/device/level-faults.js';

const levels = { high: { trees: 75, shadowEvery: 2 }, ultra: { trees: 400, shadowEvery: 1 } };
assert.deepEqual(levelFaults({ levels, fuller: { trees: 'more', shadowEvery: 'less' }, automatic: ['low', 'medium', 'high'] }), []);
```

## A first guess at what a device can draw

`createDeviceQuality` of `runtime/device/device-quality.js` ([Parts](part.md)). The first guess at how much a device can draw, made before any frame is timed, and the choices that follow from it: the presets offered, how the picture is finished, when the ground is drawn.

```js
import { createDeviceQuality } from 'roamwright/runtime/device/device-quality.js';
import { readDevice } from 'roamwright/runtime/device/device.js';

const { deviceQuality } = createDeviceQuality({ renderer, device: readDevice() });
deviceQuality(); // 'low', 'medium' or 'high'
```

**Gives back:** `deviceQuality`, `drawnInSoftware`.

## A page that comes back when the graphics card has dropped it

`watchContextLost` of `runtime/device/context-lost.js` ([A world](world.md)). WebGL context-loss recovery controller: steps down quality for one visit when a visible page drops its GPU context, preserves manual Settings choices, ignores background-tab or pagehide losses, caps consecutive renewals per session, and reloads or renews the page in place. A page that is not shown is renewed only when it is shown again: renewed unseen, it would take from the page that is looked at. Worker-safe: canvas and browser host enter via parameters.

```js
import { watchContextLost } from 'roamwright/runtime/device/context-lost.js';

const stop = watchContextLost({ canvas, getQuality, isInWorld, keepOnce, keepFit, hasManualChoice, onRenew, onReload });
```

**Gives back:** `dispose`. **Ends:** `dispose()`.

## A picture that keeps its frame rate on every device

`createQualityFit` of `runtime/device/quality-fit.js` ([Parts](part.md)). Finds, while the world is shown, the best preset the device can hold: it times the graphics card once a second and moves a step down or up.

```js
import { createQualityFit } from 'roamwright/runtime/device/quality-fit.js';
import { createGpuTiming } from 'roamwright/runtime/frames/gpu-timing.js';

const page = { state, post, store, emit, noteLog: console.log },
  card = createGpuTiming(renderer),
  fit = createQualityFit({ ...page, ...card, deviceQuality, applyQuality, setDrawScale, warmShaders });
fit.startQuality();
```

**Gives back:** `cardTime` is called round each drawn frame, `chooseQuality` when a visitor picks a preset by hand; `levelNow` is the level in use, a preset or one of the ladder's; `suggestedQuality` the preset Automatic draws with, and `recommendedQuality` what to tell a visitor would suit the device, which may be the one of `offers`; the rest starts, stops and reads the fit.

**Made of:**

- `runtime/device/quality-patience.js`: How long a level of quality that missed the target is left alone before it is tried again: a load that has gone is to be forgotten within the minute, and a level that truly does not hold is not to come and go before the visitor's eye.
- `runtime/device/quality-reckoning.js`: What a level of quality is reckoned to cost on this device, and which one to go to from the one in use: the thinking of runtime/device/quality-fit.js, which times the frames and makes the change.

## A visitor's choice of quality, kept for the next visit

`createQualityStore` of `runtime/device/quality-store.js` ([Matter and motion](matter.md)). Remembers which preset a visitor chose, or was found to suit the device, from one visit to the next.

```js
import { createQualityStore } from 'roamwright/runtime/device/quality-store.js';

const store = createQualityStore('meadow');
```

**Gives back:** `keepTrial(name)` marks a preset as being tried while its page is shown, null when it is hidden or left: a page lost meanwhile leaves the mark, and the next store in the tab reads the preset as too much for the device. `keptTooMuch()` gives that preset for a week: another version of the world, or fewer other pages open, may fit. `keepOffer(name)` keeps that a preset of `byHand` may be suggested here, null that it may not: a word for the settings, which opens no page. One a page was lost with is not offered for that week either. `opensAt` is the preset no page opens below by itself, if there is one.

## Levels of quality between Medium and High, one small part of the picture at a time

`createQualityLadder` of `runtime/device/quality-ladder.js` ([Parts](part.md)). The levels between two quality presets, one small step of the picture at a time: what is hardly seen and costs much goes first, and comes back last.

```js
import { createQualityLadder } from 'roamwright/runtime/device/quality-ladder.js';

const glow = { name: 'glow', settings: [{ glow: 1 }, { glow: 0.5 }], down: [{ card: 0.4, loss: 0.3 }] },
  grass = { name: 'grass', settings: [{ grass: 42 }, { grass: 14 }], down: [{ card: 0.3, loss: 3.3 }] },
  ladder = createQualityLadder({ steps: [glow, grass] });
ladder.figuresOf('medium+card1'); // { glow: 0.5, grass: 42 }: the glow is the first to go
```

**Gives back:** `orders`: every level from the lowest, for each side. `placeOf`, `figuresOf`: the settings and figures of a level, null for a preset off the ladder. `timesOf`: how many times what `from` costs `to` is reckoned to cost, the steps that are `idle` in this place left out, or null where it is not known. `reduced`: what a level has at less than the upper preset, in words, the most missed first.

## One table of what every level of quality draws with on each device

`createQualityLevels` of `runtime/device/quality-levels.js` ([Parts](part.md)). All the levels of quality of a world on the device it is shown on, in one table: what each draws with, the steps Automatic goes between them, and the level this browser keeps.

```js
import { createQualityLevels } from 'roamwright/runtime/device/quality-levels.js';

const boats = { name: 'boats', words: 'boats', settings: [{ boats: 40 }, { boats: 12 }], down: [{ card: 1, script: 0.2, loss: 2 }] },
  levels = createQualityLevels({ name: 'harbour', desk: { steps: [boats] }, whole: { ultra: { boats: 200 } } });
levels.figuresOf('medium'); // { boats: 12 }: what a level draws with
levels.store.keptChoice(); // the level a visitor picked on a former visit, or null
```

**Gives back:** `figuresOf(level)`; `presets` by name and `steps`, the parts here; `ladder` for `createQualityFit`, null without steps; `store`; `reduced(level)` in words; `start` and `full`, the places on the steps a tool begins at and measures against, and `figuresAt(place, under)`, what such a place draws with, over the preset `under`; `opensDirect()`, whether this page may open with its picture drawn straight on the canvas, which then has to be smooth itself: only a preset with `post` needs none.

## Small steps of quality all the way from High to Low

`createWholeLadder` of `runtime/device/whole-ladder.js` ([Parts](part.md)). The levels all the way from High to Low, one small step of the picture at a time: a ladder between each two presets (`createQualityLadder`), joined at Medium.

```js
import assert from 'node:assert/strict';
import { createWholeLadder } from 'roamwright/runtime/device/whole-ladder.js';

const grass = { name: 'grass', settings: [{ grass: 42 }, { grass: 14 }, { grass: 5 }], down: [{ card: 0.3, loss: 3 }, { card: 0.2, loss: 2 }] },
  glow = { name: 'glow', settings: [{ glow: 1 }, { glow: 0.5 }], down: [{ card: 0.4, loss: 0.3 }] },
  people = { name: 'people', settings: [{ people: 1 }, { people: 0.5 }], down: [{ card: 1, loss: 5, last: true }] },
  lamps = { name: 'lamps', settings: [{ lamps: 1 }, { lamps: 0.5 }], down: [{ card: 0.3, loss: 1 }] },
  ladder = createWholeLadder({ steps: [grass, glow, people, lamps], medium: { grass: 1, people: 0, lamps: 0 } });
assert.deepEqual(ladder.orders.card, ['low', 'low+card1', 'medium', 'medium+card1', 'high']);
assert.deepEqual(ladder.figuresOf('low'), { grass: 5, glow: 0.5, people: 0.5, lamps: 0.5 }); // people go at Low itself, with the last step
```

**Gives back:** One ladder: its `orders` and `names` go from Low to High. `reduced` tells all that a level has at less than High.

## The largest picture a world draws, on a desk and on a phone

`pictureLimit` of `runtime/device/picture-limits.js` ([Matter and motion](matter.md)). The largest picture that is ever drawn, on every level of quality: on a desk 3840 x 2160, on a phone 1920 x 1080. They are ceilings: a screen of fewer dots is drawn at its own. The most frames a second are in `frame-cap`.

```js
import assert from 'node:assert/strict';
import { drawnRatio, pictureLimit } from 'roamwright/runtime/device/picture-limits.js';

const limit = pictureLimit({ kind: 'desktop' });
assert.equal(drawnRatio(3008, 1692, 2, limit) * 3008, 3840); // a screen of 6016 x 3384
assert.equal(drawnRatio(1366, 768, 1, limit), 1);
```

**Gives back:** `width`, `height`.

## To suggest a finer picture to a visitor whose device could draw it, and not take it unasked

`offerFor` of `runtime/device/quality-offer.js` ([Parts](part.md)). A preset that a page suggests and never takes by itself: which one, on what device, and what its frames must have shown.

```js
import { offerFor } from 'roamwright/runtime/device/quality-offer.js';

const offer = offerFor({ kind: 'desktop', handheld: false }); // its `level`; null on a phone, which is offered nothing
```

**Gives back:** `level`.

## Whether the page is on a phone, asked once

`readDevice` of `runtime/device/device.js` ([Matter and motion](matter.md)). Tells a page what kind of device it is on, once and in one shape. Everything that behaves differently on a phone takes this description as an option in place of testing the screen for itself.

```js
import { readDevice } from 'roamwright/runtime/device/device.js';

const { handheld } = readDevice();
```
