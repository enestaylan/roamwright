// What stands about a film's people is told to them out of what is drawn, while the film lasts.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createSightSet } from '../rendering/camera/shot-sight-set.js';
import { createStageTops, stageBoxes } from '../rendering/camera/stage-tops.js';
import { atOnce } from '../runtime/frames/in-steps.js';

const camera = new THREE.PerspectiveCamera(),
  body = (x, more = {}) => ({ kind: 'human', active: true, x, y: 2, z: 0, ...more }),
  film = { dur: 4, space: 'here' },
  // one who walks past the table, one who lies far off with their head to the side, and one in another place
  forecast = {
    at: t => ({ cast: { one: body(t), two: body(41.4, { laid: 'lie', yaw: Math.PI / 2 }), three: body(60, { space: 'there' }) } }),
  };

function stood(...pieces) {
  const scene = new THREE.Scene();
  for (const [geometry, x, y, z] of pieces) {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
    mesh.position.set(x, y, z);
    scene.add(mesh);
  }
  scene.updateMatrixWorld(true);
  return scene;
}

function told(scene, tops, stage = createStageTops()) {
  const set = createSightSet({ scene, camera, leftOut: () => false }),
    boxes = atOnce(stageBoxes(forecast, film));
  atOnce(set.look(boxes, new Set()));
  return { many: atOnce(stage.tell(tops, set, boxes)), stage };
}

test('a table and a trunk near somebody’s way are told of until the film ends; what is far off is not', () => {
  const scene = stood(
      [new THREE.BoxGeometry(1.6, 0.06, 0.8), 2, 2.75, 1],
      [new THREE.CylinderGeometry(0.3, 0.3, 2, 12).rotateZ(Math.PI / 2), 3, 2.3, -1],
      [new THREE.BoxGeometry(1.6, 0.06, 0.8), 40, 2.75, 1],
      [new THREE.BoxGeometry(1.6, 0.06, 0.8), 60, 2.75, 1],
    ),
    tops = [];
  const { many, stage } = told(scene, tops);
  assert.equal(many, tops.length);
  assert.ok(
    tops.some(it => Math.abs(it.top - 2.78) < 0.01 && Math.abs(it.x - 2) < 0.01),
    'the table',
  );
  assert.ok(
    tops.some(it => Math.abs(it.top - 2.55) < 0.05 && Math.abs(it.z + 1) < 0.05),
    'the trunk',
  );
  assert.ok(
    tops.some(it => Math.abs(it.x - 40) < 0.01),
    'what stands about the arms of who lies',
  );
  assert.ok(tops.every(it => it.x < 50));
  const top = tops.find(it => Math.abs(it.top - 2.78) < 0.01),
    [table] = scene.children;
  table.position.y += 0.2;
  table.rotation.y = 0.1;
  scene.updateMatrixWorld(true);
  stage.follow();
  assert.ok(top.host.visible && Math.abs(top.top - 2.98) < 0.01, 'one on a deck that rocks goes with it');
  assert.ok(
    Math.abs(Math.abs(Math.atan(top.s / top.c)) - 0.1) < 0.01 || Math.abs(Math.abs(Math.atan(top.c / top.s)) - 0.1) < 0.01,
    'and turns with it',
  );
  table.position.x += 1;
  scene.updateMatrixWorld(true);
  stage.follow();
  assert.equal(top.host.visible, false, 'one carried off is there no more');
  stage.letGo();
  assert.equal(tops.length, 0);
});

test('a table its builder told of is not told of again, and stays when the film ends', () => {
  const scene = stood([new THREE.BoxGeometry(1.6, 0.06, 0.8), 2, 2.75, 1]),
    tops = [];
  told(scene, tops);
  const [own] = tops;
  own.host = null;
  const { many, stage } = told(scene, tops);
  assert.equal(many, 0);
  stage.letGo();
  assert.deepEqual(tops, [own]);
});

test('a mast that a film fells is told of where it lies, and no longer where it stood', () => {
  const scene = stood([new THREE.BoxGeometry(0.4, 1.2, 0.4), 1, 2.6, 0], [new THREE.BoxGeometry(1.6, 0.06, 0.8), 2, 2.75, 1]),
    [mast] = scene.children,
    set = createSightSet({ scene, camera, leftOut: () => false }),
    boxes = atOnce(stageBoxes(forecast, film)),
    stage = createStageTops(),
    tops = [];
  const look = () => {
    atOnce(set.look(boxes, new Set()));
    return atOnce(stage.tell(tops, set, boxes));
  };
  const highest = () => Math.max(...tops.filter(it => Math.abs(it.z) < 0.3).map(it => it.top));
  look();
  const table = tops.filter(it => it.z > 0.5);
  assert.ok(Math.abs(highest() - 3.2) < 0.01);
  assert.equal(look(), 0, 'what stands is told of once');
  mast.rotation.z = Math.PI / 2;
  mast.position.set(3, 2.2, 0);
  assert.ok(look() > 0);
  assert.ok(Math.abs(highest() - 2.4) < 0.01);
  assert.ok(tops.every(it => it.host.visible));
  assert.deepEqual(
    tops.filter(it => it.z > 0.5),
    table,
    'the table stays as it was told',
  );
  mast.position.x = 200;
  look();
  assert.deepEqual(tops, table, 'one that is gone altogether is told of no more');
  stage.letGo();
  assert.equal(tops.length, 0);
});

test('of a set only what reaches into the boxes asked for first is taken in and told of, the rest later as if it were the first', () => {
  const pieces = () =>
      stood(
        [new THREE.BoxGeometry(1.6, 0.06, 0.8), 2, 2.75, 1],
        [new THREE.BoxGeometry(1.6, 0.06, 0.8), 40, 2.75, 1],
        [new THREE.BoxGeometry(60, 0.06, 0.4), 21, 2.75, -1],
      ),
    boxes = atOnce(stageBoxes(forecast, film)),
    near = boxes.filter(b => b[3] < 20),
    spots = tops => tops.map(it => [it.x, it.top, it.z, it.hx].map(v => +v.toFixed(3)).join()).sort();
  const [start, , end] = boxes.toSorted((a, b) => a[0] - b[0]);
  assert.deepEqual([start.from, start.to, end.from, end.to], [0, 1, 0, 4], 'when somebody is there');
  const whole = [];
  told(pieces(), whole);
  const set = createSightSet({ scene: pieces(), camera, leftOut: () => false }),
    stage = createStageTops(),
    tops = [];
  atOnce(set.look(boxes, new Map(), near));
  const first = atOnce(stage.tell(tops, set, boxes, near));
  assert.ok(first > 0 && first < whole.length);
  assert.ok(!tops.some(it => Math.abs(it.x - 40) < 0.01));
  atOnce(set.look(boxes, new Map()));
  atOnce(stage.tell(tops, set, boxes));
  assert.deepEqual(spots(tops), spots(whole));
});
