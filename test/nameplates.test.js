import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createLabelRange } from '../rendering/label-range.js';
import { createNameplateGroups } from '../rendering/nameplate-groups.js';
import { createNameplates, renderNameplateCanvas, wrapSubtitle } from '../rendering/nameplates.js';

function createStubCanvas() {
  const ops = [];
  let font = '16px sans-serif';
  const sizeOf = () => Number(/(\d+)px/.exec(font)?.[1] ?? 16);
  const ctx = {
    get font() {
      return font;
    },
    set font(v) {
      font = v;
    },
    fillStyle: '',
    textAlign: '',
    textBaseline: '',
    shadowColor: '',
    shadowBlur: 0,
    measureText: text => ({ width: text.length * sizeOf() * 0.55 }),
    createRadialGradient: () => ({ addColorStop() {} }),
    save() {},
    restore() {},
    translate() {},
    scale() {},
    fillRect() {},
    fillText(text, x, y) {
      ops.push([text, x, y]);
    },
  };
  return { width: 0, height: 0, getContext: () => ctx, ops };
}

test('wrapSubtitle keeps short lines single and balances long lines across separator', () => {
  const measure = s => s.length * 20;
  assert.deepEqual(wrapSubtitle('Watch Captain', measure, 480), ['Watch Captain', '']);
  assert.deepEqual(wrapSubtitle('Northern Highlander · Harbour Watch', measure, 480), ['Northern Highlander', 'Harbour Watch']);
  const [l1, l2] = wrapSubtitle('Captain of the Eastern Harbour Watch', measure, 480);
  assert.ok(l1.length > 0 && l2.length > 0);
});

test('renderNameplateCanvas adjusts canvas height for single vs wrapped subtitles', () => {
  const single = renderNameplateCanvas('Alden', 'Scout', '#e0c080', { createCanvas: createStubCanvas });
  assert.equal(single.canvas.width, 512);
  assert.equal(single.canvas.height, 128);
  assert.equal(single.plateH, 1);
  assert.ok(single.plateWide > 0);

  const wrapped = renderNameplateCanvas('Bram', 'Quartermaster · Garrison of the Outer Wall', '#e0c080', {
    createCanvas: createStubCanvas,
  });
  assert.equal(wrapped.canvas.height, 164);
  assert.equal(wrapped.plateH, 164 / 128);
});

test('createNameplateGroups retains the nearest in-frustum member per frame', () => {
  const camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.2, 500);
  camera.position.set(0, 2, 0);
  camera.lookAt(0, 2, 20);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  let frame = 1;
  const labelRange = createLabelRange(5, 8);
  const groups = createNameplateGroups({ labelRange, getCamera: () => camera, getFrame: () => frame });
  const squad = groups.attachGroup({ id: 'squad' }, { name: 'Harbour Guard', sub: 'City Watch', color: '#c8a878' });
  assert.equal(groups.groupList.length, 1);

  groups.considerMember(squad.bodyPlate, 0, 0, 7, 1.8);
  groups.considerMember(squad.bodyPlate, 0, 0, 5, 1.85);
  groups.considerMember(squad.bodyPlate, 0, 0, -3, 1.8); // behind camera
  assert.equal(squad.bodyPlate.z, 5);
  assert.equal(squad.bodyPlate.height, 1.85);
  assert.ok(Math.abs(squad.bodyPlate.selection.distance(1) - Math.hypot(0, 2 - 0.925, 5)) < 1e-4);

  frame = 2;
  assert.equal(squad.bodyPlate.selection.distance(2), Infinity);
  groups.clearGroups();
  assert.equal(groups.groupList.length, 0);
});

test('createNameplates paces creation, defers initTexture, deduplicates, avoids HUD and fades', () => {
  const camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.2, 500);
  camera.position.set(0, 1.7, 0);
  camera.lookAt(0, 1.5, 10);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  let frame = 1;
  let active = true;
  let hudRect = null;
  const uploaded = [];
  const overlaySprites = [];
  const labelRange = createLabelRange(5, 8);
  const groups = createNameplateGroups({ labelRange, getCamera: () => camera, getFrame: () => frame });
  const squad = groups.attachGroup({}, { name: 'Harbour Guard', sub: 'City Watch', color: '#c8a878' });

  const makeActor = (id, name, x, z, pose = 'idle') => ({
    id,
    def: { name, sub: 'Scout' },
    group: { visible: true },
    x,
    y: 0,
    z,
    height: 1.9,
    dist: Math.hypot(x, 0.2, z),
    range: labelRange.far,
    pose,
    plate: null,
    plateH: 1,
    plateOnCard: false,
    plateA: 0,
    plateBeside: false,
    sx: 0,
    sy: 0,
    ph: 0,
    want: 0,
  });

  const a1 = makeActor('a1', 'Alden', 0, 4.0);
  const a2 = makeActor('a2', 'Alden', 0.3, 4.6); // duplicate name
  const a3 = makeActor('a3', 'Bram', -1.0, 4.2, 'dead'); // dead excluded
  const a4 = makeActor('a4', 'Cora', 1.2, 4.1); // will be HUD-blocked overhead -> shoulder fallback
  const actors = [a1, a2, a3, a4];

  const plates = createNameplates({
    camera,
    renderer: { initTexture: tex => uploaded.push(tex) },
    labelRange,
    actors,
    groups: groups.groupList,
    getViewportWidth: () => 1280,
    getViewportHeight: () => 720,
    getFrame: () => frame,
    isActive: () => active,
    blocked: (l, t, r, b) => !!hudRect && r > hudRect[0] && l < hudRect[2] && b > hudRect[1] && t < hudRect[3],
    onSpriteCreated: sp => overlaySprites.push(sp),
    createCanvas: createStubCanvas,
  });

  // Block overhead area of a4 so shoulder fallback triggers.
  const hv = new THREE.Vector3(a4.x, a4.y + a4.height + 0.35, a4.z).project(camera);
  const hx = (hv.x * 0.5 + 0.5) * 1280;
  const hy = (-hv.y * 0.5 + 0.5) * 720;
  hudRect = [hx - 80, hy - 120, hx + 80, hy + 20];

  // Frame 1: creates at most 2 plates, none uploaded yet -> opacity stays 0
  groups.considerMember(squad.bodyPlate, -0.8, 0, 4.5, 1.85);
  plates.updatePlates(0.1);
  assert.equal(overlaySprites.length, 2);
  assert.equal(uploaded.length, 0);
  assert.equal(a1.plateOnCard, false);
  assert.equal(a1.plate.visible, false);
  assert.equal(a2.plate, null); // deduplicated
  assert.equal(a3.plate, null); // dead

  // Frame 2: previous frame's 2 textures upload via initTexture; remaining group plate created
  frame = 2;
  groups.considerMember(squad.bodyPlate, -0.8, 0, 4.5, 1.85);
  plates.updatePlates(0.1);
  assert.equal(uploaded.length, 2);
  assert.equal(a1.plateOnCard, true);
  assert.equal(a1.plate.visible, true);
  assert.ok(a1.plateA > 0);
  assert.equal(a4.plateBeside, true);
  assert.equal(plates.onPlates(a1.sx - 10, a1.sy - 30, a1.sx + 10, a1.sy), true);
  assert.equal(plates.onPlates(0, 0, 4, 4), false);

  // Inactive mode fades out
  active = false;
  frame = 3;
  plates.updatePlates(0.2);
  assert.equal(a1.plate.visible, false);
});
