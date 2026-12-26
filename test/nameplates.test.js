import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createLabelRange } from '../rendering/marks/label-range.js';
import { createNameplateGroups } from '../rendering/marks/nameplate-groups.js';
import { actorPlateAnchor, createNameplates } from '../rendering/marks/nameplates.js';
import { renderNameplateCanvas, wrapSubtitle } from '../rendering/marks/nameplate-canvas.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { geometryOf } from '../geometry/meshes/geometry-view.js';
import { createFigurePose, figureActor } from '../motion/people/figure-pose.js';
import { createFigureAssembler } from '../rendering/people/figure-skeleton.js';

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
  const other = groups.attachGroup({}, { name: 'Ferrymen' });
  groups.releaseGroup(squad);
  assert.deepEqual([groups.groupList, squad.bodyPlate], [[other.bodyPlate], null]);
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

test('createNameplates anchors standing, seated, lying, and eligible dead actors on their posed heads', () => {
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.2, 100);
  camera.position.set(0, 1.5, 4.2);
  camera.lookAt(0, 1.0, 0);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  const material = new THREE.MeshStandardMaterial();
  const { buildBody } = createFigureBuilder();
  const { assembleFigure } = createFigureAssembler({ material });
  const motion = createFigurePose({ clock: () => 1, random: () => 0.5 });
  const scene = new THREE.Scene();

  const makePosed = (id, name, look, x, z, pose, seat = null) => {
    const far = buildBody(look, 7, 1);
    far.geo = geometryOf(far.parts);
    const fig = assembleFigure(look, 'human', far, null);
    scene.add(fig.group);
    const a = figureActor(fig, { id, look, x, z });
    a.def = { name, sub: 'Guest' };
    a.pose = pose;
    a.seat = seat;
    a.dist = camera.position.distanceTo(new THREE.Vector3(x, 0.9, z));
    a.range = 10;
    a.plate = null;
    a.plateH = 1;
    a.plateOnCard = false;
    a.plateA = 0;
    a.plateBeside = false;
    a.sx = 0;
    a.sy = 0;
    a.ph = 0;
    a.want = 0;
    motion.takePose(a);
    for (let k = 0; k < 45; k++) motion.poseActor(a, 0, 1 / 60, 1 + k / 60);
    return a;
  };

  const look = { h: 0.86, w: 1.5, belly: 0.13, garb: 'robe', c1: 0x902020, c2: 0xd0a840 };
  const standing = makePosed('stand', 'Alden', look, -1.6, 0, 'idle');
  const seated = makePosed('sit', 'Bram', look, -0.3, 0, 'sit', { y: 0.46, table: 0.76, tuckRobe: true });
  const lying = makePosed('lie', 'Cora', { ...look, h: 1, w: 1, belly: 0 }, 1.1, 0, 'lie');
  const fallen = makePosed('dead', 'Doran', { ...look, h: 1, w: 1, belly: 0 }, 2.2, 0, 'dead');
  const actors = [standing, seated, lying, fallen];

  // Direct anchor check across all four postures (including dead when explicitly queried).
  const headCentre = a => {
    a.head.updateWorldMatrix(true, false);
    return new THREE.Vector3(0, 0.14, 0).applyMatrix4(a.head.matrixWorld);
  };
  const standAnchor = actorPlateAnchor(standing, false, new THREE.Vector3(), { headClearance: 0.2 });
  const seatAnchor = actorPlateAnchor(seated, false, new THREE.Vector3(), { headClearance: 0.2 });
  const lieAnchor = actorPlateAnchor(lying, false, new THREE.Vector3(), { headClearance: 0.2 });
  const deadAnchor = actorPlateAnchor(fallen, false, new THREE.Vector3(), { headClearance: 0.2 });
  const standHead = headCentre(standing),
    seatHead = headCentre(seated),
    lieHead = headCentre(lying),
    deadHead = headCentre(fallen);

  assert.ok(standAnchor.y - seatAnchor.y > 0.22, `seated anchor lowers with head (${standAnchor.y} vs ${seatAnchor.y})`);
  assert.ok(Math.abs(seatAnchor.y - (seatHead.y + 0.13 * 0.86 + 0.2)) < 0.01);
  assert.ok(Math.hypot(lieAnchor.x - lieHead.x, lieAnchor.z - lieHead.z) < 0.01, 'lying anchor tracks horizontal head offset');
  assert.ok(Math.abs(lieAnchor.z - lying.z) > 1.2, 'lying head moves over a metre from feet origin');
  assert.ok(lieAnchor.y < 0.65, `lying anchor stays low over the head (${lieAnchor.y})`);
  assert.ok(Math.hypot(deadAnchor.x - deadHead.x, deadAnchor.z - deadHead.z) < 0.01 && deadAnchor.y < 0.65);

  // Full controller run: standing, seated, and lying sprites land on their posed heads; dead stays hidden by default.
  const labelRange = createLabelRange(6, 10);
  const plates = createNameplates({
    camera,
    renderer: { initTexture() {} },
    labelRange,
    actors,
    getViewportWidth: () => 1280,
    getViewportHeight: () => 720,
    getFrame: () => 1,
    platesPerFrame: 4,
    createCanvas: createStubCanvas,
  });
  plates.updatePlates(0.1);
  plates.updatePlates(0.2);

  assert.equal(fallen.plate, null);
  assert.ok(standing.plate.visible && seated.plate.visible && lying.plate.visible);
  assert.ok(seated.plate.position.y < standing.plate.position.y - 0.2, 'seated sprite sits lower than standing');
  assert.ok(Math.hypot(seated.plate.position.x - seatHead.x, seated.plate.position.z - seatHead.z) < 0.02);
  assert.ok(Math.hypot(lying.plate.position.x - lieHead.x, lying.plate.position.z - lieHead.z) < 0.02);
  assert.ok(lying.plate.position.y < 0.65, `lying sprite stays low over head (${lying.plate.position.y})`);
  assert.ok(standing.plate.position.y - lying.plate.position.y > 1.0, 'lying sprite sits far lower than standing');
  assert.ok(Math.hypot(standing.plate.position.x - standHead.x, standing.plate.position.z - standHead.z) < 0.02);
});

test('colliding labels stack over their own heads or drop, and never step beside onto a neighbour', () => {
  const camera = new THREE.PerspectiveCamera(50, 1100 / 620, 0.2, 100);
  camera.position.set(0, 1.95, 4.0);
  camera.lookAt(0, 1.4, 0);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  const makeStub = (id, name, x, z) => ({
    id,
    def: { name, sub: 'Guest' },
    group: { visible: true, scale: { y: 1 } },
    x,
    y: 0,
    z,
    height: 1.5,
    dist: Math.hypot(x, 0.45, z - 4.0),
    range: 10,
    pose: 'sit',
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

  // Near and far sit along the same camera ray so their overhead plates collide; neighbour sits to their right.
  const near = makeStub('near', 'Alden', 0, 2.0),
    far = makeStub('far', 'Bram', 0.02, 1.5),
    neighbour = makeStub('nbr', 'Cora', 0.72, 1.5);
  let topBlockY = 0;
  const plates = createNameplates({
    camera,
    renderer: { initTexture() {} },
    labelRange: createLabelRange(6, 10),
    actors: [near, far, neighbour],
    getViewportWidth: () => 1100,
    getViewportHeight: () => 620,
    getFrame: () => 1,
    platesPerFrame: 4,
    blocked: (_l, t) => t < topBlockY,
    createCanvas: createStubCanvas,
  });

  // Case 1: With vertical room above, both near and far stay centered over their own heads (near lower, far stacked higher).
  plates.updatePlates(0.1);
  plates.updatePlates(0.2);
  assert.ok(near.plate.visible && far.plate.visible && neighbour.plate.visible);
  assert.equal(near.plateBeside, false);
  assert.equal(far.plateBeside, false);
  assert.ok(far.plate.center.y < near.plate.center.y, `farther label stacks higher (${far.plate.center.y} vs ${near.plate.center.y})`);

  // Case 2: When HUD blocks the stacked slot above near, far drops/fades instead of stepping beside onto neighbour.
  const nearTop = near.sy - 40;
  topBlockY = nearTop - 6;
  plates.updatePlates(0.2);
  assert.equal(near.plateBeside, false);
  assert.equal(far.plateBeside, false);
  assert.equal(far.want, 0, 'farther colliding label drops instead of stepping beside onto a neighbour');
  assert.ok(neighbour.want > 0.01 && neighbour.plateBeside === false);
});

test('overhead label avoids a towering non-human creature even when the creature is beyond label range', () => {
  const camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.2, 100);
  camera.position.set(2.8, 1.5, 23.6);
  camera.lookAt(0.2, 1.2, 29.6);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  // Giant rigged creature beyond its own label range (dist > 8) whose head bone overhangs a captive held beneath it.
  const headBone = new THREE.Bone();
  headBone.name = 'head';
  headBone.position.set(0, 2.64, 29.75);
  headBone.updateMatrixWorld(true);
  const creature = {
    id: 'creature',
    kind: 'beast',
    def: { name: 'Great Beast', sub: 'Ancient' },
    group: { visible: true, scale: { y: 1 } },
    hi: { skeleton: { bones: [headBone] } },
    x: 0,
    y: 0,
    z: 31.6,
    height: 3.05,
    dist: 8.66,
    range: 8,
    pose: 'idle',
    plate: null,
    plateH: 1,
    plateOnCard: false,
    plateA: 0,
    plateBeside: false,
    sx: 0,
    sy: 0,
    ph: 0,
    want: 0,
  };
  const captiveHead = new THREE.Object3D();
  captiveHead.position.set(0.14, 2.06, 30.78);
  captiveHead.updateMatrixWorld(true);
  const captive = {
    id: 'captive',
    kind: 'human',
    def: { name: 'Scout', sub: 'Held captive' },
    group: { visible: true, scale: { y: 1 } },
    head: captiveHead,
    x: 0.2,
    y: 1.2,
    z: 30.0,
    height: 1.78,
    dist: 6.96,
    range: 8,
    pose: 'cower',
    plate: null,
    plateH: 1,
    plateOnCard: false,
    plateA: 0,
    plateBeside: false,
    sx: 0,
    sy: 0,
    ph: 0,
    want: 0,
  };

  const plates = createNameplates({
    camera,
    renderer: { initTexture() {} },
    labelRange: createLabelRange(5, 8),
    actors: [captive, creature],
    getViewportWidth: () => 1120,
    getViewportHeight: () => 630,
    getFrame: () => 1,
    platesPerFrame: 4,
    createCanvas: createStubCanvas,
  });

  plates.updatePlates(0.1);
  plates.updatePlates(0.2);
  // The captive's label must not sit over the creature's head: either moved clear beside or faded out.
  if (captive.want > 0.01) {
    assert.equal(captive.plateBeside, true, 'if shown, captive label must move beside and clear of the creature head');
  } else {
    assert.equal(captive.plate.visible, false, 'captive label buried behind the creature head cleanly gives way');
  }
});
