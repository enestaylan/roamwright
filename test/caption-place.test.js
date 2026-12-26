import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCaptionPlacer } from '../runtime/films/caption-place.js';
import {
  CAPTION_PLACES,
  CAPTION_PLACE_DEFAULTS,
  captionSlotRect,
  chooseCaptionPlace,
  projectScreenFaces,
} from '../runtime/films/caption-slots.js';

const DESK = { width: 1280, height: 720 };
const PHONE = { width: 932, height: 430 };
const CAP_SIZE = { width: 520, height: 56 };
const PHONE_CAP = { width: 460, height: 40 };

const face = (id, x, y, over = {}) => ({ id, x, y, tall: 48, speaking: true, turned: true, ...over });

test('caption stays at bottom-centre when no speaking face lies behind it or speaker is turned away', () => {
  const placer = createCaptionPlacer();
  // Speaker high in the frame (clear of bottom caption)
  const atCut = placer.update({ dt: 0.05, shown: true, screen: DESK, captionSize: CAP_SIZE, faces: [face('a', 640, 260)] });
  assert.equal(atCut.place, 'bottom');
  // Speaker behind bottom caption, but turned away from the lens (back of head) -> stays put
  for (let i = 0; i < 45; i++) {
    const r = placer.update({
      dt: 1 / 30,
      shown: true,
      screen: DESK,
      captionSize: CAP_SIZE,
      faces: [face('a', 640, 680, { turned: false })],
    });
    assert.equal(r.place, 'bottom');
  }
  // A silent face that goes by behind it within the hold -> stays put
  for (let i = 0; i < 30; i++) {
    const r = placer.update({
      dt: 1 / 30,
      shown: true,
      screen: DESK,
      captionSize: CAP_SIZE,
      faces: [face('b', 640, 680, { speaking: false })],
    });
    assert.equal(r.place, 'bottom');
  }
});

test('a silent or a dead face that stays behind the caption has it move once, and only to where it hides nobody', () => {
  const quiet = (...faces) => {
    const placer = createCaptionPlacer(),
      frame = { dt: 1 / 30, shown: true, screen: DESK, captionSize: CAP_SIZE };
    placer.update({ ...frame, faces: [] });
    let last;
    for (let i = 0; i < 60; i++) last = placer.update({ ...frame, faces }).place;
    return last;
  };
  assert.notEqual(quiet(face('b', 640, 680, { speaking: false })), 'bottom');
  const everywhere = [160, 640, 1120].flatMap(x => [90, 680].map(y => face(`${x} ${y}`, x, y, { speaking: false })));
  assert.equal(quiet(...everywhere), 'bottom');
});

test('mid-shot: speaking face behind caption for > 1 s moves caption smoothly to the free side, never oscillating back', () => {
  const placer = createCaptionPlacer();
  // Open clear at cut
  assert.equal(placer.update({ dt: 0.05, shown: true, screen: DESK, captionSize: CAP_SIZE, faces: [face('a', 820, 240)] }).place, 'bottom');
  // Speaker crouches into bottom-right behind the caption for 0.8 s (< 1 s): stays at bottom
  for (let i = 0; i < 24; i++) {
    const r = placer.update({ dt: 1 / 30, shown: true, screen: DESK, captionSize: CAP_SIZE, faces: [face('a', 800, 680)] });
    assert.equal(r.place, 'bottom');
  }
  // Continues past 1.0 s -> moves to 'left' (the other side) with a soft move (animate: true)
  let moved = null;
  for (let i = 0; i < 10; i++) {
    const r = placer.update({ dt: 1 / 30, shown: true, screen: DESK, captionSize: CAP_SIZE, faces: [face('a', 800, 680)] });
    if (r.changed) moved = { ...r };
  }
  assert.ok(moved, 'caption must move once covered for 1 second');
  assert.equal(moved.place, 'left');
  assert.equal(moved.animate, true);

  // Even when the speaker stands up clear of bottom OR walks to the left side, it NEVER bounces back within the same shot.
  for (let i = 0; i < 60; i++) {
    const r = placer.update({ dt: 1 / 30, shown: true, screen: DESK, captionSize: CAP_SIZE, faces: [face('a', 200, 680)] });
    assert.equal(r.place, 'left');
    assert.equal(r.changed, false);
  }

  // On a camera cut to a clear shot, it snaps back to 'bottom' with no slide.
  placer.cut();
  const afterCut = placer.update({ dt: 1 / 30, shown: true, screen: DESK, captionSize: CAP_SIZE, faces: [face('a', 640, 220)] });
  assert.equal(afterCut.place, 'bottom');
  assert.equal(afterCut.animate, false);
  assert.equal(afterCut.changed, true);
});

test('a caption stays along the lower edge, over the player while it shows, and goes to the top only in a world that allows it', () => {
  const both = {
    screen: DESK,
    captionSize: CAP_SIZE,
    faces: [face('speaker', 300, 680), face('listener', 980, 680, { speaking: false })],
    allowBottom: false,
  };
  assert.equal(chooseCaptionPlace(both), 'right', 'where every place hides somebody, the one that hides who is silent');
  assert.equal(chooseCaptionPlace({ ...both, options: { places: CAPTION_PLACES } }), 'top');

  for (const [screen, size] of [
    [DESK, CAP_SIZE],
    [PHONE, PHONE_CAP],
  ])
    for (const place of ['bottom', 'left', 'right']) {
      const foot = playerVisible => captionSlotRect(place, screen, size, [0, 0, 0, 0], { safe: { bottom: 20 }, playerVisible })[3];
      assert.equal(foot(false), screen.height - 20 - CAPTION_PLACE_DEFAULTS.bottomPx);
      assert.equal(foot(true), screen.height - 20 - CAPTION_PLACE_DEFAULTS.playerBottomPx);
    }

  // three faces along the foot of a phone's page: it stays where it is and does not wander
  const placer = createCaptionPlacer(),
    faces = [face('a', 466, 390, { tall: 64 }), face('b', 180, 390), face('c', 760, 390)];
  for (let i = 0; i < 90; i++)
    assert.equal(placer.update({ dt: 1 / 30, shown: true, screen: PHONE, captionSize: PHONE_CAP, faces }).place, 'bottom');
});

test('at a cut with a speaking face already behind bottom-left, caption snaps right with zero animation', () => {
  const placer = createCaptionPlacer();
  const res = placer.update({
    dt: 0.05,
    shown: true,
    screen: DESK,
    captionSize: CAP_SIZE,
    faces: [face('speaker', 430, 680)],
  });
  assert.equal(res.place, 'right');
  assert.equal(res.animate, false);
  assert.equal(res.changed, true);
});

test('reduced motion disables soft-move animation', () => {
  const placer = createCaptionPlacer();
  placer.update({ dt: 0.05, shown: true, screen: DESK, captionSize: CAP_SIZE, faces: [face('a', 430, 200)] });
  let moved = null;
  for (let i = 0; i < 36; i++) {
    const r = placer.update({
      dt: 1 / 30,
      shown: true,
      screen: DESK,
      captionSize: CAP_SIZE,
      faces: [face('a', 430, 680)],
      reducedMotion: true,
    });
    if (r.changed) moved = { ...r };
  }
  assert.ok(moved);
  assert.equal(moved.place, 'right');
  assert.equal(moved.animate, false, 'reduced motion must never animate position');
});

test('a caption makes room at once for somebody who falls, though their face is turned away', () => {
  const camera = {
    matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1.6, 5, 1] },
    matrixWorldInverse: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -1.6, -5, 1] },
    projectionMatrix: { elements: [1.0125, 0, 0, 0, 0, 1.8, 0, 0, 0, 0, -1, -1, 0, 0, -0.1, 0] },
  };
  let falls = true;
  const inSight = out => falls && (out.splice(0, 9, 0, 1.4, 0, 0, -0.5, 0, 0, 1.6, 0), true);
  const actors = [{ id: 'fallen', active: true, inScene: true, pose: 'dead', group: { visible: true }, falls: { inSight } }];
  const out = [];
  assert.equal(projectScreenFaces(actors, camera, DESK, out), 3);
  assert.ok(out[0].falling && out[1].falling && out[1].y > out[0].y, 'where they are, and where they come down');

  const placer = createCaptionPlacer(),
    frame = { dt: 0.05, shown: true, screen: DESK, captionSize: CAP_SIZE, faces: out };
  for (let n = 0; n < 12; n++) placer.update({ ...frame, faceCount: 0 });
  let moved = { changed: false };
  for (let n = 0; n < 3 && !moved.changed; n++) moved = placer.update({ ...frame, faceCount: 3 });
  assert.ok(moved.changed && moved.animate && moved.place !== 'bottom', 'before the body is down');
  const atCut = createCaptionPlacer();
  atCut.update({ ...frame, faceCount: 0 });
  moved = atCut.update({ ...frame, faceCount: 3 });
  assert.ok(moved.changed && !moved.animate, 'who falls as the shot begins: no glide');
  falls = false;
  assert.equal(projectScreenFaces(actors, camera, DESK, out), 0, 'the dead who lie there are let be');
});

test('projectScreenFaces and detectCameraCut read live camera and head matrices with zero allocations', () => {
  const at = (x, y, z, fz = 1) => ({ matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, fz, 0, x, y, z, 1] } });
  const camera = {
    matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1.6, 5, 1] },
    matrixWorldInverse: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -1.6, -5, 1] },
    projectionMatrix: { elements: [1.0125, 0, 0, 0, 0, 1.8, 0, 0, 0, 0, -1, -1, 0, 0, -0.1, 0] },
  };
  const actors = [
    { id: 'talker', active: true, inScene: true, pose: 'talk', group: { visible: true }, head: at(0, 1.5, 0, 1) },
    { id: 'turnedAway', active: true, inScene: true, pose: 'talk', group: { visible: true }, head: at(1, 1.5, 0, -1) },
  ];
  const out = [];
  const count = projectScreenFaces(actors, camera, DESK, out);
  assert.equal(count, 2);
  assert.equal(out[0].id, 'talker');
  assert.equal(out[0].speaking, true);
  assert.equal(out[0].turned, true);
  assert.equal(out[1].turned, false);
  assert.equal(CAPTION_PLACES.length, 4);

  const placer = createCaptionPlacer();
  assert.equal(placer.detectCameraCut(camera, 1 / 30), false);
  camera.matrixWorld.elements[12] = 3.5; // 3.5 m jump -> cut
  assert.equal(placer.detectCameraCut(camera, 1 / 30), true);
});
