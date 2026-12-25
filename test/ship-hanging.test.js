import assert from 'node:assert/strict';
import test from 'node:test';
import { SHIP_PRESETS } from '../geometry/ships/ship-presets.js';
import { createShipKit } from '../geometry/ships/ship-kit.js';
import { createShipMeshes, stationShip } from '../rendering/ships/ship-meshes.js';
import { pendulumLag, pendulumSwing } from '../motion/ships/ship-hanging.js';

test('pendulum phase lag and time lag increase monotonically with hanging length', () => {
  const rollFreq = 1.0; // rad/s (~6.3 s roll period)
  const lengths = [0.35, 0.85, 1.8, 3.4];
  const results = lengths.map(L => pendulumLag(L, rollFreq, 0.18, 4));
  for (let i = 1; i < results.length; i++) {
    assert.ok(results[i].period > results[i - 1].period, 'longer pendulum has longer natural period');
    assert.ok(results[i].phaseLag > results[i - 1].phaseLag, 'longer pendulum has larger phase lag');
    assert.ok(results[i].lag > results[i - 1].lag, 'longer pendulum lags further in seconds behind roll');
  }
});

test('hanging items stay plumb under static heel, lag dynamic roll by length and seek identically', () => {
  const omega = 1.1;
  const amp = 0.08;
  const staticHeel = -0.14;
  const sampleAt = (t, out) => {
    const waveRoll = amp * Math.sin(omega * t);
    out.roll = staticHeel + waveRoll;
    out.waveRoll = waveRoll;
    out.pitch = 0.02 * Math.sin(omega * 1.4 * t);
    out.wavePitch = out.pitch;
    return out;
  };

  // Pure static heel (zero wave roll): lantern hangs nearly plumb (local roll cancels hull heel).
  const staticOnly = (t, out) => Object.assign(out, { roll: staticHeel, waveRoll: 0, pitch: 0, wavePitch: 0 });
  const plumb = pendulumSwing(5, staticOnly(5, {}), staticOnly, { length: 0.6, kind: 'lantern', rollFreq: omega });
  assert.ok(plumb.roll > 0.11, `local roll should oppose static heel, got ${plumb.roll}`);
  assert.ok(Math.abs(plumb.worldRoll) < 0.025, `lantern should hang nearly plumb, worldRoll=${plumb.worldRoll}`);

  // Dynamic roll: longer hanging item reaches its world peak AFTER the hull roll peak and AFTER the shorter item.
  const shortItem = { length: 0.45, kind: 'lantern', rollFreq: omega };
  const longItem = { length: 2.8, kind: 'net', rollFreq: omega };
  const peakTime = item => {
    let bestT = 0,
      bestVal = -Infinity;
    for (let t = 0.5; t < 3.0; t += 0.005) {
      const m = sampleAt(t, {});
      const s = pendulumSwing(t, m, sampleAt, item);
      // Compare pure dynamic swing component (removing static heel offset).
      const dynWorld = s.worldRoll - (staticHeel - staticHeel * (item.kind === 'net' ? 0.78 : 0.92));
      if (dynWorld > bestVal) {
        bestVal = dynWorld;
        bestT = t;
      }
    }
    return bestT;
  };
  const hullPeak = Math.PI / (2 * omega); // ~1.428 s
  const shortPeak = peakTime(shortItem);
  const longPeak = peakTime(longItem);
  assert.ok(shortPeak > hullPeak + 0.03, `short lantern peaks after hull: hull=${hullPeak.toFixed(3)} short=${shortPeak.toFixed(3)}`);
  assert.ok(longPeak > shortPeak + 0.1, `long net peaks after short lantern: short=${shortPeak.toFixed(3)} long=${longPeak.toFixed(3)}`);

  // All five kinds (flag, pennant, sheet, lantern, net) evaluate finite and bit-identical on seek.
  const wind = { x: 0.8, z: 0.6, speed: 7 };
  for (const kind of ['flag', 'pennant', 'sheet', 'lantern', 'net']) {
    const item = { length: 1.4, kind, height: 6, rollFreq: omega };
    const m = sampleAt(12.4, {});
    const a = pendulumSwing(12.4, m, sampleAt, item, wind, 0.3, {});
    pendulumSwing(48.9, sampleAt(48.9, {}), sampleAt, item, wind, 0.3, {});
    const b = pendulumSwing(12.4, m, sampleAt, item, wind, 0.3, {});
    assert.deepEqual(a, b);
    assert.ok(Number.isFinite(a.roll) && Number.isFinite(a.pitch) && Number.isFinite(a.yaw));
  }
});

test('a full ship mounts pivoted stern lantern, riding light and masthead colours driven by stationShip', () => {
  const kit = createShipKit();
  const ship = createShipMeshes({ kit }).buildShip(SHIP_PRESETS.threeMaster, { riding: true });
  assert.ok(ship.ridingLight, 'riding light group present');
  assert.ok(ship.hanging.items.length >= 3, `expected riding light + stern lantern + colours, got ${ship.hanging.items.length}`);
  const kinds = new Set(ship.hanging.items.map(item => item.kind));
  assert.ok(kinds.has('lantern') && kinds.has('flag'));

  const station = stationShip(ship, SHIP_PRESETS.threeMaster, {
    x: 10,
    z: -30,
    yaw: 0.4,
    open: 1,
    wind: { x: 0.9, z: 0.4, speed: 8 },
  });
  let maxMove = 0;
  for (let t = 0; t < 12; t += 0.4) {
    station.update(t);
    for (const item of ship.hanging.items) {
      maxMove = Math.max(maxMove, Math.abs(item.object.rotation.z) + Math.abs(item.object.rotation.y));
    }
  }
  assert.ok(maxMove > 0.02, `hanging attachments should swing with roll and wind, max=${maxMove}`);
});
