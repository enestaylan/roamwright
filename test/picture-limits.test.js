// The largest picture and the most frames: ceilings on every level, a desk's and a phone's, for any screen.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createViewportSizer } from '../rendering/gpu/viewport.js';
import { drawnRatio, pictureLimit } from '../runtime/device/picture-limits.js';
import { createFrameCap } from '../runtime/frames/frame-cap.js';
import { createFrameLoop } from '../runtime/frames/frame-loop.js';

const DESK = pictureLimit({ kind: 'desktop' }),
  PHONE = pictureLimit({ kind: 'phone' });

/** What a page of so many of its own pixels is drawn at on a screen of this density, at a share of the limit. */
function drawnAt(limit, [width, height], density, share = 1) {
  const domElement = { width: 0, height: 0 },
    sizer = createViewportSizer({
      renderer: { domElement },
      size: (wide, high, ratio) => Object.assign(domElement, { width: Math.floor(wide * ratio), height: Math.floor(high * ratio) }),
      ...{ width: () => width, height: () => height, limit, density: () => density },
    });
  sizer.setShare(share);
  sizer.resize();
  return sizer.drawnSize();
}

test('a desk draws the dots of its screen, and no more than 3840 x 2160', () => {
  for (const [page, density, drawn] of [
    [[3008, 1692], 2, [3840, 2160]], // a screen of 6016 x 3384
    [[1920, 1080], 2, [3840, 2160]],
    [[2560, 1440], 1, [2560, 1440]],
    [[1280, 720], 2, [2560, 1440]],
    [[1366, 768], 1, [1366, 768]],
    [[1080, 1920], 2, [2160, 3840]], // a screen that stands upright
  ])
    assert.deepEqual(drawnAt(DESK, page, density), drawn);
  assert.deepEqual(pictureLimit({ kind: 'tablet' }), DESK);
});

test('a phone draws no more than 1920 x 1080 either way up, one of fewer dots its own, and a lower level a share of the limit', () => {
  for (const page of [
    [932, 430],
    [430, 932],
  ]) {
    // prettier-ignore
    const drawn = drawnAt(PHONE, page, 3);
    assert.ok(Math.max(...drawn) === 1920 && Math.min(...drawn) <= 1080, `${drawn}`);
  }
  assert.deepEqual(drawnAt(PHONE, [800, 360], 2), [1600, 720]);
  assert.deepEqual(drawnAt(PHONE, [800, 360], 2, 0.75), [1440, 648]);
  assert.equal(drawnRatio(100, 400, 2, 40000), 1, 'a count of pixels does as well');
});

test('no screen is shown more than sixty frames a second, and one of sixty or fewer misses none', () => {
  const shown = (hertz, most) => {
    const isDue = createFrameCap(most);
    let count = 0;
    for (let i = 0; i < hertz * 10; i++) count += isDue((i * 1000) / hertz + (i % 3) * 0.2) ? 1 : 0;
    return count / 10;
  };
  for (const hertz of [30, 59.94, 60, 60.05]) assert.ok(Math.abs(shown(hertz) - hertz) < 0.2, `${hertz} Hz: ${shown(hertz)}`);
  for (const hertz of [75, 90, 120, 144, 165, 240, 1200])
    assert.ok(shown(hertz) > 56 && shown(hertz) <= 60.2, `${hertz} Hz: ${shown(hertz)}`);
  assert.equal(shown(120, Infinity), 120);
  let drawn = 0;
  const loop = createFrameLoop({ step: () => true, render: () => drawn++, requestFrame() {}, clock: () => 0 });
  for (let i = 0; i <= 120; i++) loop.frame(1000 + (i * 1000) / 120);
  assert.equal(drawn, 60);
});
