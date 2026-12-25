import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, MeshStandardMaterial, Vector3 } from 'three';
import {
  bindGangwayPassenger,
  createFigureAssembler,
  createFigureBuilder,
  createMovingGangway,
  createPassageQueue,
  geometryOf,
  mooredMatrix,
} from '../index.js';
import { gripPlace } from '../motion/people/figure-grip.js';
import { ANKLE } from '../geometry/bodies/figure-bones.js';

function passenger(h) {
  const look = { h, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, hairStyle: 'short', garb: 'tunic', grip: true };
  const { buildBody } = createFigureBuilder();
  const body = level => {
    const part = buildBody(look, 7, level);
    return { ...part, geo: geometryOf(part.parts) };
  };
  return createFigureAssembler({ material: new MeshStandardMaterial() }).assembleFigure(look, 'human', body(1), body(0));
}

for (const direction of [1, -1])
  test('articulated contacts stay on their own supports going ' + direction, () => {
    const h = direction === 1 ? 1.04 : 0.94;
    const figure = passenger(h);
    const shore = new Matrix4().makeRotationY(Math.PI).setPosition(7, 1.9, 9);
    const shoe = new Matrix4().makeRotationY(Math.PI / 2).setPosition(-2, 1.18, 0);
    const berth = { x: 7, y: 0, z: 3, ry: Math.PI / 2, k: 1, ph: 0.1 };
    const span = createMovingGangway({ shore, shoe, length: 4 });
    const pose = bindGangwayPassenger(figure, span, 0.6);
    const queue = createPassageQueue({
      start: 2 - direction * 3,
      end: 2 + direction * 3,
      barrier: 2 + direction * 2,
      count: 1,
      release: 8,
    });
    const hull = new Matrix4(),
      point = new Vector3(),
      want = new Vector3();
    let gripError = 0,
      bootError = 0,
      frames = 0;
    function at(t) {
      span.update(mooredMatrix(hull, berth, t));
      const row = queue.sample(t)[0];
      pose(row, t);
      figure.group.updateMatrixWorld(true);
      return row;
    }
    for (let frame = 0; frame < 720; frame++) {
      const row = at(frame / 60);
      const station = row.station + direction * 0.16;
      if (station >= 0.13 && station <= 3.87) {
        gripPlace(figure.gripR, figure.handR, 0.022 / h, point);
        span.sample(want, station, -direction * 1.1, span.railHeight);
        gripError = Math.max(gripError, point.distanceTo(want));
        frames++;
      }
      for (const [boot, foot, leg] of [
        [row.left, figure.footL, figure.legL],
        [row.right, figure.footR, figure.legR],
      ]) {
        point.set(0, -ANKLE, 0).applyMatrix4(foot.matrixWorld);
        span.sample(want, boot.station, -direction * (0.67 + leg.position.x * h));
        assert.ok(point.y >= want.y + boot.lift - 1e-6);
        if (Math.min(Math.abs(boot.station), Math.abs(boot.station - 4)) > 0.25 && !boot.lift)
          bootError = Math.max(bootError, point.distanceTo(want));
      }
    }
    assert.ok(frames > 200);
    assert.ok(gripError < 0.0001, 'grip error ' + gripError);
    assert.ok(bootError < 0.0001, 'boot error ' + bootError);
    at(5.7);
    const bones = figure.hi.skeleton.bones.map(b => b.matrixWorld.clone());
    at(10.6);
    at(5.7);
    assert.deepEqual(
      figure.hi.skeleton.bones.map(b => b.matrixWorld),
      bones,
    );
  });
