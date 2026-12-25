import assert from 'node:assert/strict';
import test from 'node:test';
import { Group } from 'three';
import { createSkyImpact } from '../rendering/index.js';
import { createImpactPath } from '../motion/index.js';

const options = {
  origin: [100, 102, -190],
  contact: [0, 2, 10],
  bend: [10, 0, 0],
  start: 3,
  impact: 7,
  level: -1,
  delay: 1,
  speed: 10,
  duration: 5,
  width: 4,
};

test('bent flight has fixed world endpoints and midpoint across seeks', () => {
  const path = createImpactPath(options);
  const point = {};
  assert.equal(path.positionAt(7, point), point);
  assert.deepEqual(point, { x: 0, y: 2, z: 10 });
  assert.deepEqual(path.positionAt(5, point), { x: 60, y: 52, z: -90 });
  assert.deepEqual(path.positionAt(0, point), { x: 100, y: 102, z: -190 });
  assert.deepEqual(path.positionAt(15, point), { x: 0, y: 2, z: 10 });
});

test('delayed crest reaches equal distances together and fades completely', () => {
  const path = createImpactPath(options);
  assert.equal(path.level, -1);
  assert.equal(path.launch, 8);
  assert.equal(path.arrivalAt(12, 26), 10);
  assert.equal(path.arrivalAt(-20, 10), 10);
  assert.equal(path.arrivalAt(51, 10), Infinity);
  assert.equal(path.liftAt(7.8, 0, 10), 0);
  assert.equal(path.radiusAt(10), 20);
  const peak = path.liftAt(10, 12, 26);
  assert.ok(peak > 0);
  assert.equal(path.liftAt(10, 22, 10), peak * 0.5);
  assert.equal(path.liftAt(9, 12, 26), 0);
  assert.equal(path.liftAt(11, 12, 26), 0);
  assert.equal(path.liftAt(13, 50, 10), 0);
  assert.equal(path.liftAt(10, 12, 26), peak);
});

test('reject degenerate paths and invalid coordinates', () => {
  for (const bad of [{ impact: 0 }, { speed: 0 }, { width: 0 }, { delay: -1 }, { origin: [0, 1] }, { level: 1 }, { duration: NaN }])
    assert.throws(() => createImpactPath(bad), RangeError);
});

test('contact, spray and crest share a clock even on a cold seek', () => {
  const path = createImpactPath(options);
  const event = createSkyImpact({ path });
  const [light, spray, wave] = event.group.children;
  for (const mesh of event.group.children) assert.ok(mesh.geometry.boundingSphere);
  assert.equal(event.group.visible, false);
  assert.equal(event.update(7), 1);
  assert.equal(light.visible, true);
  assert.equal(spray.visible, false);
  assert.equal(wave.visible, false);
  assert.deepEqual(Array.from(light.geometry.attributes.position.array.slice(0, 3)), [0, 2, 10]);
  assert.deepEqual(spray.position.toArray(), [0, -1, 10]);
  assert.ok(wave.position.equals(spray.position));
  assert.equal(event.update(8), 0);
  assert.equal(light.visible, false);
  assert.equal(spray.visible, true);
  assert.equal(spray.material.uniforms.uAge.value, 0);
  event.update(10);
  assert.equal(wave.material.uniforms.uRadius.value, 20);
  assert.equal(wave.material.uniforms.uHeight.value, path.liftAt(10, 12, 26));
  assert.equal(event.update(event.end), 0);
  assert.equal(event.group.visible, false);
  event.update(2);
  assert.equal(event.group.visible, false);
  event.dispose();
});

test('play, rewind and direct entry restore one trail and the same seeded drops', () => {
  const a = createSkyImpact(),
    b = createSkyImpact();
  for (let i = 0; i <= 62; i++) a.update(i / 10);
  b.update(6.2);
  function snapshot(e) {
    const [light, plume, front] = e.group.children;
    return [
      light.geometry.attributes.position.array.slice(),
      light.geometry.attributes.tangentPath.array.slice(),
      plume.geometry.attributes.velocity.array.slice(),
      plume.material.uniforms.uAge.value,
      front.material.uniforms.uRadius.value,
    ];
  }
  const expected = snapshot(b);
  assert.deepEqual(snapshot(a), expected);
  a.update(11);
  a.update(2);
  a.update(6.2);
  assert.deepEqual(snapshot(a), expected);
  assert.equal(a.group.children.length, 3);
  a.dispose();
  b.dispose();
});

test('unload while throwing spray releases all resources once and cannot resurrect', () => {
  const parent = new Group(),
    event = createSkyImpact({ parent, trail: 0 });
  const brightness = event.update(4);
  assert.ok(brightness > 0 && brightness < 1);
  assert.equal(event.update(4, 0.25), brightness * 0.25);
  const light = event.group.children[0];
  assert.equal(light.geometry.drawRange.count, 6);
  assert.equal(light.material.uniforms.uVeil.value, 0.25);
  assert.ok(light.material.depthTest);
  event.update(6.4);
  assert.equal(event.group.children[1].visible, true);
  let releases = 0;
  for (const mesh of event.group.children) {
    mesh.geometry.addEventListener('dispose', () => releases++);
    mesh.material.addEventListener('dispose', () => releases++);
  }
  event.dispose();
  event.dispose();
  event.update(6.4);
  assert.equal(releases, 6);
  assert.equal(parent.children.length, 0);
  assert.equal(event.group.children.length, 0);
  assert.equal(event.group.visible, false);
});

test('mist fades on its own clock and never extends playback as a falling drop', () => {
  const path = createImpactPath({ impact: 5 });
  const event = createSkyImpact({ path, seed: 42 });
  assert.equal(event.end, path.end);
  event.update(path.end - 0.1);
  assert.equal(event.group.children[1].visible, false);
  event.update(path.end);
  assert.equal(event.group.visible, false);
  event.dispose();
});
