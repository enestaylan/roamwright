import assert from 'node:assert/strict';
import test from 'node:test';
import { DirectionalLight, OrthographicCamera, Vector3 } from 'three';
import {
  createShadowSnap,
  createShadowStabilizer,
  DEFAULT_SHADOW_STEP,
  DEFAULT_SHADOW_STILLNESS,
  fitOrthographicShadow,
} from '../rendering/shadows/shadow-alignment.js';

function shadowTexelCoord(point, target, direction, texelWidth, texelHeight = texelWidth) {
  const right = new Vector3(0, 1, 0).cross(direction);
  if (right.lengthSq() < 1e-8) right.set(1, 0, 0);
  right.normalize();
  const up = direction.clone().cross(right);
  const rel = point.clone().sub(target);
  return [rel.dot(right) / texelWidth, rel.dot(up) / texelHeight];
}

test('shadow center aligns with rectangular texels at the original light depth', () => {
  const snap = createShadowSnap();
  const point = new Vector3(6.7, -6.1, 4.4);
  const out = new Vector3();
  const direction = new Vector3(0.3, 0.8, 0.6).normalize();
  const right = new Vector3(0, 1, 0).cross(direction).normalize();
  const up = direction.clone().cross(right);
  assert.equal(snap(out, point.x, point.y, point.z, direction, 0.4, 0.9), out);
  assert.ok(Math.abs(out.dot(direction) - point.dot(direction)) < 1e-12);
  assert.ok(Math.abs(out.dot(right) / 0.4 - Math.round(point.dot(right) / 0.4)) < 1e-12);
  assert.ok(Math.abs(out.dot(up) / 0.9 - Math.round(point.dot(up) / 0.9)) < 1e-12);
  snap(out, 0.2, 3, 1.3, new Vector3(0, 1, 0), 1);
  assert.deepEqual(out.toArray(), [0, 3, 1]);
});

test('anchored shadow snapping at stillness=1 keeps world points on exact integer texels at 0, 5 and 50 km', () => {
  const stepAngle = DEFAULT_SHADOW_STEP;
  const range = 85;
  const mapSize = 2048;
  const texel = (range * 2) / mapSize;
  const shadowDist = 300;

  for (const distMeters of [0, 5000, 50000]) {
    const stabilizer = createShadowStabilizer({ stepAngle, stillness: 1 });
    const light = new DirectionalLight(0xffffff, 3);
    light.shadow.mapSize.set(mapSize, mapSize);
    fitOrthographicShadow(light.shadow.camera, range, 20, 560);

    const camX = distMeters * 0.6;
    const camY = 12;
    const camZ = distMeters * 0.8;
    // Fixed world point 11 m away from the camera.
    const worldPoint = new Vector3(camX + 7.3, camY + 2.1, camZ - 8.4);

    const baseAngle = 0.65;
    const dir = new Vector3();
    let prevUv = null;
    let steps = 0;

    // Advance the sun across ~2 degrees in small per-frame increments (0.006 deg/frame).
    const perFrame = (0.006 * Math.PI) / 180;
    for (let f = 0; f < 340; f++) {
      const a = baseAngle + f * perFrame;
      dir.set(Math.cos(a), Math.sin(a) * 0.9, 0.32 + 0.2 * Math.sin(a)).normalize();
      const aligned = stabilizer.align(light.target.position, camX, camY, camZ, dir, texel);
      light.position.copy(light.target.position).addScaledVector(aligned.direction, shadowDist);
      light.updateMatrixWorld(true);
      light.target.updateMatrixWorld(true);
      light.shadow.updateMatrices(light);

      // Direction must never lag the true sun by more than the configured step.
      const lag = Math.acos(Math.min(1, Math.max(-1, aligned.direction.dot(dir))));
      assert.ok(lag <= stepAngle + 1e-7, `dist=${distMeters}m frame=${f}: lag ${lag} exceeded step ${stepAngle}`);

      const uv = worldPoint.clone().applyMatrix4(light.shadow.matrix);
      if (aligned.stepped) {
        steps++;
      } else {
        assert.ok(prevUv !== null);
        // Between steps with a still camera, the world point must keep its exact place in the shadow grid.
        assert.equal(uv.x, prevUv.x, `dist=${distMeters}m frame=${f}: shadow u drifted between steps`);
        assert.equal(uv.y, prevUv.y, `dist=${distMeters}m frame=${f}: shadow v drifted between steps`);
        assert.equal(uv.z, prevUv.z, `dist=${distMeters}m frame=${f}: shadow z drifted between steps`);
      }
      prevUv = uv;
    }
    assert.ok(steps >= 6 && steps <= 12, `dist=${distMeters}m: expected stepped progression, saw ${steps} steps`);

    // While walking between steps, a fixed world point shifts only by exact integer texels.
    const [u0, v0] = shadowTexelCoord(worldPoint, light.target.position, stabilizer.direction, texel);
    for (let step = 1; step <= 20; step++) {
      const aligned = stabilizer.align(light.target.position, camX + step * 0.37, camY, camZ - step * 0.29, dir, texel);
      assert.equal(aligned.stepped, false);
      const [u, v] = shadowTexelCoord(worldPoint, light.target.position, aligned.direction, texel);
      const du = u - u0;
      const dv = v - v0;
      assert.ok(Math.abs(du - Math.round(du)) < 1e-8, `dist=${distMeters}m walk step=${step}: fractional u drift ${du}`);
      assert.ok(Math.abs(dv - Math.round(dv)) < 1e-8, `dist=${distMeters}m walk step=${step}: fractional v drift ${dv}`);
    }

    // Force (clock jump) snaps to the new direction immediately.
    const jumped = new Vector3(-0.4, 0.7, 0.5).normalize();
    const forced = stabilizer.align(light.target.position, camX, camY, camZ, jumped, texel, texel, true);
    assert.equal(forced.stepped, true);
    assert.ok(forced.direction.distanceTo(jumped) < 1e-12);
  }
});

test('stillness blends smoothly between world-origin snapping (0) and still (1) with zero camera-walk wobble', () => {
  const range = 85;
  const mapSize = 2048;
  const texel = (range * 2) / mapSize;
  const rawSnap = createShadowSnap();
  assert.ok(DEFAULT_SHADOW_STILLNESS > 0 && DEFAULT_SHADOW_STILLNESS < 1, 'default stillness sits between 0 and 1');

  for (const distMeters of [50, 600, 5000, 16500, 50000]) {
    const camX = distMeters * 0.6;
    const camY = 12;
    const camZ = distMeters * 0.8;
    const worldPoint = new Vector3(camX + 7.3, camY + 2.1, camZ - 8.4);

    // stillness = 0 reproduces world-origin snapping and continuous light direction identically.
    const zero = createShadowStabilizer({ stillness: 0 });
    const half = createShadowStabilizer({ stillness: 0.5 });
    const full = createShadowStabilizer({ stillness: 1 });
    const tZero = new Vector3();
    const tHalf = new Vector3();
    const tFull = new Vector3();
    const tRaw = new Vector3();
    const dir = new Vector3();

    const perFrame = (0.006 * Math.PI) / 180;
    let jumpZero = 0;
    let jumpHalf = 0;
    let jumpFull = 0;
    let prevZero = null;
    let prevHalf = null;
    let prevFull = null;

    for (let f = 0; f < 30; f++) {
      const a = 0.65 + f * perFrame;
      dir.set(Math.cos(a), Math.sin(a) * 0.9, 0.32 + 0.2 * Math.sin(a)).normalize();
      const a0 = zero.align(tZero, camX, camY, camZ, dir, texel);
      const a5 = half.align(tHalf, camX, camY, camZ, dir, texel);
      const a1 = full.align(tFull, camX, camY, camZ, dir, texel);

      rawSnap(tRaw, camX, camY, camZ, dir, texel);
      assert.ok(tZero.distanceTo(tRaw) < 1e-9, `dist=${distMeters}m: stillness=0 must match world-origin snap`);
      assert.ok(a0.direction.distanceTo(dir) < 1e-12, `dist=${distMeters}m: stillness=0 tracks raw lightDir`);

      const lagHalf = Math.acos(Math.min(1, Math.max(-1, a5.direction.dot(dir))));
      assert.ok(lagHalf <= DEFAULT_SHADOW_STEP + 1e-7, `dist=${distMeters}m: stillness=0.5 lag within step`);

      const uv0 = shadowTexelCoord(worldPoint, tZero, a0.direction, texel);
      const uv5 = shadowTexelCoord(worldPoint, tHalf, a5.direction, texel);
      const uv1 = shadowTexelCoord(worldPoint, tFull, a1.direction, texel);
      if (f > 0) {
        const dFrac = (cur, prev) => {
          const du = cur[0] - prev[0];
          const dv = cur[1] - prev[1];
          return Math.hypot(du - Math.round(du), dv - Math.round(dv));
        };
        jumpZero += dFrac(uv0, prevZero);
        jumpHalf += dFrac(uv5, prevHalf);
        jumpFull += dFrac(uv1, prevFull);
      }
      prevZero = uv0;
      prevHalf = uv5;
      prevFull = uv1;
    }

    assert.ok(jumpFull < 1e-9, `dist=${distMeters}m: stillness=1 has zero sub-texel drift between steps`);
    const ratio = jumpHalf / jumpZero;
    assert.ok(
      ratio > 0.25 && ratio < 0.65,
      `dist=${distMeters}m: stillness=0.5 strictly reduces sub-texel motion while keeping a living shimmer (got ${ratio.toFixed(3)})`,
    );

    // While walking with fixed sun at intermediate stillness (0.5), world points still advance by exact integer texels.
    const [u0, v0] = shadowTexelCoord(worldPoint, tHalf, half.direction, texel);
    for (let step = 1; step <= 20; step++) {
      const aligned = half.align(tHalf, camX + step * 0.37, camY, camZ - step * 0.29, dir, texel);
      const [u, v] = shadowTexelCoord(worldPoint, tHalf, aligned.direction, texel);
      const du = u - u0;
      const dv = v - v0;
      assert.ok(Math.abs(du - Math.round(du)) < 1e-8, `dist=${distMeters}m walk step=${step}: stillness=0.5 u wobble ${du}`);
      assert.ok(Math.abs(dv - Math.round(dv)) < 1e-8, `dist=${distMeters}m walk step=${step}: stillness=0.5 v wobble ${dv}`);
    }
  }
});

test('the orthographic fit updates the projection matrix', () => {
  const camera = new OrthographicCamera();
  fitOrthographicShadow(camera, 10, 5, 75);
  assert.equal(camera.far, 75);
  assert.equal(camera.near, 5);
  assert.equal(camera.left, -10);
  const edge = new Vector3(10, 10, -5).applyMatrix4(camera.projectionMatrix);
  assert.ok(edge.distanceTo(new Vector3(1, 1, -1)) < 1e-12);
});
