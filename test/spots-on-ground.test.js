import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { todaysBodies } from '../geometry/people/crowd-today.js';
import { placeBankedAt } from 'roamwright/geometry/builder/placement.js';
import { spotsOnGround } from 'roamwright/motion/towns/spots-on-ground.js';
import { personToday } from './posed-people.js';

const person = personToday(todaysBodies(), 'tee'),
  isFree = () => true,
  at = (rest, spots) => ({ rest, spots }),
  fitted = (stay, heightAt) => spotsOnGround([stay], { heightAt, isFree });

// How far the lowest points of a body are over the ground it is laid on: the median of the nearest hundred, and the least.
function lying(rest, spot, heightAt) {
  const points = person.pose({ focus: rest, settled: 1 }),
    matrix = new Matrix4(),
    point = new Vector3(),
    over = [];
  placeBankedAt(matrix.elements, 0, { ...spot, y: spot.y ?? heightAt(spot.x, spot.z), s: 1, ry: spot.yaw, rx: spot.tilt?.pitch ?? 0, rz: spot.tilt?.roll ?? 0 }); // prettier-ignore
  for (let i = 0; i < points.length; i += 3) {
    point.set(points[i], points[i + 1], points[i + 2]).applyMatrix4(matrix);
    over.push(point.y - heightAt(point.x, point.z));
  }
  over.sort((a, b) => a - b);
  return { least: over[0], common: over[100] };
}

test('whoever lies or sits on a slope lies along it, whichever way it falls and they look', () => {
  for (const rest of ['ground', 'cross', 'lie', 'prone']) {
    const level = lying(rest, { x: 0, z: 0, yaw: 0 }, () => 0);
    for (const [gx, gz] of [[0.18, 0], [0, -0.18], [-0.12, 0.12]]) // prettier-ignore
      for (const yaw of [0, 1.3, -2.4]) {
        const heightAt = (x, z) => 2 + x * gx + z * gz,
          [stay] = fitted(at(rest, [{ x: 1, z: 2, yaw }]), heightAt),
          found = lying(rest, stay.spots[0], heightAt);
        assert.ok(Math.abs(found.least - level.least) < 0.03, `${rest} at ${yaw}: ${found.least} against ${level.least}`);
        assert.ok(Math.abs(found.common - level.common) < 0.03, `${rest} at ${yaw}: ${found.common} against ${level.common}`);
      }
  }
});

test('a place over an edge, in a wall or on too steep a bank is left out, and one that is good stays', () => {
  const spot = { x: 0, z: 0, yaw: 0 };
  assert.equal(fitted(at('ground', [spot]), () => 0).length, 1);
  assert.equal(fitted(at('ground', [spot]), (_x, z) => (z > 0.3 ? 0 : -1)).length, 0, 'over an edge');
  assert.equal(fitted(at('ground', [spot]), (_x, z) => z * 0.6).length, 0, 'on a bank');
  assert.equal(spotsOnGround([at('ground', [spot])], { heightAt: () => 0, isFree: () => false }).length, 0, 'in a wall');
});

test('two who talk stay together or not at all', () => {
  const spots = [{ x: 0, z: 0, yaw: 0 }, { x: 0, z: 1, yaw: Math.PI }], // prettier-ignore
    onRoof = (_x, z) => (z > 0.5 ? 0.1 : 0);
  assert.equal(fitted(at('talk', spots), () => 0)[0].spots.length, 2);
  for (const { spots: left } of fitted(at('talk', spots), (x, z) => (Math.abs(z - 1) < 0.1 ? 0.2 : onRoof(x, z))))
    assert.ok(left.length > 1);
});
