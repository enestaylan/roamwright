/** A harness laid out piece by piece, a blade stood on its point, and what floats over a place: cowled shades on their ways, a dome of darkness. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { DoubleSide, FrontSide, Matrix4, Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { cowledShade } from '../geometry/props/cowled-shade.js';
import { gauntlet, limbGuard, quiltedCloth, visoredHelm } from '../geometry/props/harness-parts.js';
import { looseTool } from '../geometry/props/hung-tools.js';
import { createCirclingShapes } from '../rendering/effects/circling-shapes.js';
import { createFaintMaterial } from '../rendering/materials/faint-material.js';
import { createDarkDome } from '../rendering/sky/dark-dome.js';

const made = build => {
  const builder = new GB();
  build(builder);
  const geometry = builder.build();
  assert.ok(geometry.attributes.position.array.every(Number.isFinite));
  geometry.computeBoundingBox();
  return geometry;
};
const near = (value, wanted, off, what) => assert.ok(Math.abs(value - wanted) <= off, `${what}: ${value}, not ${wanted}`);

test('each piece of a harness rests on what it is laid on, as wide as it is told', () => {
  for (const [part, wide] of [
    [visoredHelm, 0.354],
    [limbGuard, 0.18],
    [gauntlet, 0],
    [quiltedCloth, 0],
  ]) {
    const { min, max } = made(into => part(into, wide ? { wide } : {})).boundingBox;
    near(min.y, 0, 0.03, `the foot of ${part.name}`);
    assert.ok(max.y > 0.02 && max.y < 0.6);
    if (wide) near(max.x - min.x, wide, wide * 0.35, 'its width');
  }
  const big = made(into => visoredHelm(into, { wide: 0.708 })).boundingBox,
    small = made(into => visoredHelm(into)).boundingBox;
  near(big.max.y / small.max.y, 2, 0.05, 'a helm twice as wide is twice as high');
});

test('a tool stands on the end it is told to', () => {
  // a sword is broadest at its guard, which is by its butt
  const guardAt = down => {
    const { position } = made(into => looseTool(into, { tool: 'sword', leans: 1.57, down })).attributes,
      points = Array.from({ length: position.count }, (_, i) => new Vector3().fromBufferAttribute(position, i)),
      high = Math.max(...points.map(({ y }) => y)),
      broad = points.reduce((most, point) => (Math.hypot(point.x, 0) > Math.abs(most.x) ? point : most));
    near(Math.min(...points.map(({ y }) => y)), 0, 1e-6, 'its lowest point');
    return broad.y / high;
  };
  assert.ok(guardAt('butt') < 0.35);
  assert.ok(guardAt('head') > 0.65);
});

test('a cowled shade hangs over the origin, narrow above and swept back below', () => {
  const { min, max } = made(into => cowledShade(into, { high: 2, wisps: 0, reach: 0 })).boundingBox;
  near(max.y, 2, 0.05, 'the tip of its cowl');
  assert.ok(min.y < 0 && min.y > -0.5, 'its rags hang a quarter of its height under the origin at most');
  assert.ok(-min.z > max.z, 'its hem trails behind it');
  assert.ok(
    made(into => cowledShade(into, { wisps: 6 })).attributes.position.count >
      made(into => cowledShade(into, { wisps: 1 })).attributes.position.count,
  );
});

test('circling shapes keep to their ovals, look where they go and make nothing new', () => {
  const orbits = [
      { x: 1, z: 2, wide: 3, deep: 3, high: 1, speed: 0.5 },
      { x: 0, z: 0, wide: 2, deep: 2, high: 1, speed: -0.5, size: 0.5 },
    ],
    { mesh, at } = createCirclingShapes({
      ...{ geometry: made(cowledShade), material: createFaintMaterial(), orbits, bob: 0, order: 4 },
      place: spot => {
        spot.y = 10;
      },
    }),
    matrix = new Matrix4(),
    spotOf = i => {
      mesh.getMatrixAt(i, matrix);
      return new Vector3().setFromMatrixPosition(matrix);
    };
  assert.equal(mesh.renderOrder, 4);
  for (const time of [0, 1.7, 40]) {
    at(time);
    const spot = spotOf(0);
    near(Math.hypot(spot.x - 1, spot.z - 2), 3, 1e-4, 'its way from the middle');
    near(spot.y, 11, 1e-4, 'its height over the ground it is put on');
    const before = spot.clone(),
      ahead = new Vector3(0, 0, 1).transformDirection(matrix);
    at(time + 0.01);
    assert.ok(spotOf(0).sub(before).normalize().dot(ahead) > 0.9, 'it looks where it goes');
  }
  at(3, { reach: 0.5, asides: [[4, 0]] });
  const moved = spotOf(0);
  near(Math.hypot(moved.x - 5, moved.z - 2), 1.5, 1e-4, 'half as far out, about a middle four metres off');
  const other = spotOf(1);
  near(Math.hypot(other.x, other.z), 1, 1e-4, 'the one that was told no aside');
});

test('a faint material is seen from one side, or from both', () => {
  assert.equal(createFaintMaterial().side, FrontSide);
  assert.equal(createFaintMaterial({ both: true }).side, DoubleSide);
});

test('a dark dome is as wide and as high as told and hides nothing by its depth', () => {
  const dome = createDarkDome({ wide: 580, high: 24, most: 0.7 });
  assert.deepEqual(dome.scale.toArray(), [290, 24, 290]);
  assert.equal(dome.material.depthWrite, false);
  assert.equal(dome.material.uniforms.uMost.value, 0.7);
  dome.geometry.computeBoundingBox();
  near(dome.geometry.boundingBox.min.y, 0, 1e-6, 'its rim');
});
