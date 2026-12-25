import assert from 'node:assert/strict';
import test from 'node:test';
import { SHIP_PRESETS } from '../geometry/ships/ship-presets.js';
import { shipLines } from '../geometry/ships/ship-lines.js';
import { MIDSTROKE, oarBladeTip, oarMatrix, oarPorts, oarPose, oarStrokeSurge } from '../geometry/ships/ship-oars.js';
import { TAU } from '../math/numbers/scalar.js';

test('five-phase rowing stroke squares and submerges blades on drive, clears and feathers flat on recovery', () => {
  for (const name of ['rowingBoat', 'longboat', 'galley']) {
    const spec = SHIP_PRESETS[name],
      lines = shipLines(spec),
      ports = oarPorts(spec, lines);
    for (const port of ports) {
      // Mid-drive (MIDSTROKE = pi/2, u = 0.25): blade deeply submerged (< -0.15 m) and squared vertically (~pi/2).
      const drive = oarPose(port, MIDSTROKE);
      const driveTip = oarBladeTip(port, drive);
      assert.ok(driveTip[1] < -0.15, `${name} drive blade should enter water, got y=${driveTip[1]}`);
      assert.ok(Math.abs(drive.feather - Math.PI / 2) < 0.05, `${name} drive blade should be squared, got ${drive.feather}`);

      // Mid-recovery (MIDSTROKE + pi, u = 0.75): blade clear above water (> 0.15 m) and feathered flat (~0).
      const rec = oarPose(port, MIDSTROKE + Math.PI);
      const recTip = oarBladeTip(port, rec);
      assert.ok(recTip[1] > 0.15, `${name} recovery blade should clear water, got y=${recTip[1]}`);
      assert.ok(Math.abs(rec.feather) < 0.05, `${name} recovery blade should be feathered flat, got ${rec.feather}`);

      // Blade stays strictly outboard of the hull planking across the entire stroke cycle (never enters hull).
      for (let step = 0; step < 32; step++) {
        const pose = oarPose(port, (step / 32) * TAU);
        const tip = oarBladeTip(port, pose);
        const hullHalf = lines.half(Math.max(-lines.L, Math.min(lines.L, tip[2])));
        assert.ok(Math.abs(tip[0]) > hullHalf + 0.5, `${name} blade struck hull at step ${step}: |x|=${Math.abs(tip[0])} half=${hullHalf}`);
      }
    }
  }
});

test('blades adapt to hull roll and heave so high-side blades enter water and low-side blades clear waves', () => {
  const spec = SHIP_PRESETS.longboat,
    lines = shipLines(spec),
    ports = oarPorts(spec, lines);
  const stbd = ports.find(p => p.side > 0),
    port = ports.find(p => p.side < 0);

  // Starboard lifted (+roll = +0.12 rad), hull heaved up (+0.12 m): starboard blade must still reach water on drive!
  const roll = 0.12,
    heave = 0.12;
  const worldY = tip => heave + tip[1] * Math.cos(roll) + tip[0] * Math.sin(roll);

  const highDrive = oarBladeTip(stbd, oarPose(stbd, MIDSTROKE, {}, { roll, heave }));
  assert.ok(worldY(highDrive) < -0.05, `high-side blade should still enter water, worldY=${worldY(highDrive)}`);

  // Port dipped down (-X lower when +roll): port blade on recovery must still clear the water surface!
  const lowRec = oarBladeTip(port, oarPose(port, MIDSTROKE + Math.PI, {}, { roll, heave }));
  assert.ok(worldY(lowRec) > 0.08, `low-side recovery blade should still clear water, worldY=${worldY(lowRec)}`);
});

test('a bank pulls together with slight deterministic per-oar timing and height variation, identical on seek', () => {
  const spec = SHIP_PRESETS.galley,
    lines = shipLines(spec),
    ports = oarPorts(spec, lines).filter(p => p.side > 0 && p.bank === 0);
  // Sample near catch/entry where timing offsets produce clear centimetre-scale differences.
  const phase = 0.18;
  const tips = ports.map(p => oarBladeTip(p, oarPose(p, phase)));
  const heights = tips.map(t => t[1]);
  const spread = Math.max(...heights) - Math.min(...heights);
  assert.ok(spread > 0.015 && spread < 0.25, `bank height spread should be a few centimetres, got ${spread.toFixed(3)} m`);

  // Exact seek determinism: same phase produces bit-identical matrix every time.
  const p = ports[3];
  const m1 = oarMatrix(p, oarPose(p, 2.31)).clone();
  oarMatrix(p, oarPose(p, 9.74));
  const m2 = oarMatrix(p, oarPose(p, 2.31)).clone();
  assert.ok(m1.equals(m2));
});

test('backing, resting, shipped oars and one-sided turning work cleanly clear of hull', () => {
  const spec = SHIP_PRESETS.longboat,
    lines = shipLines(spec),
    ports = oarPorts(spec, lines);
  const stbd = ports.find(p => p.side > 0),
    port = ports.find(p => p.side < 0);

  // Resting: square (swing = 0), feathered flat (feather = 0), blade just above water.
  const rest = oarPose(stbd, null);
  assert.equal(rest.swing, 0);
  assert.equal(rest.feather, 0);
  const restTip = oarBladeTip(stbd, rest);
  assert.ok(restTip[1] > 0 && restTip[1] < 0.1);

  // Backing reverses sweep direction relative to pulling.
  const pullEarly = oarPose(stbd, 0.2, {}, { mode: 'pull', variation: 0 });
  const backEarly = oarPose(stbd, 0.2, {}, { mode: 'back', variation: 0 });
  assert.ok(pullEarly.swing < -0.2 && backEarly.swing > 0.2, `pull=${pullEarly.swing} back=${backEarly.swing}`);

  // Shipped oars trail cleanly aft alongside the hull, clear of planking and water, feathered flat.
  const shipped = oarPose(stbd, 1.2, {}, { mode: 'shipped' });
  const shipTip = oarBladeTip(stbd, shipped);
  assert.ok(shipped.swing > 1.0 && shipped.feather === 0);
  assert.ok(shipTip[1] > 0.2, `shipped blade should clear water, y=${shipTip[1]}`);
  assert.ok(shipTip[2] > stbd.z + 1.5, 'shipped blade trails aft');
  assert.ok(Math.abs(shipTip[0]) > lines.half(Math.min(lines.L, shipTip[2])), 'shipped blade stays outboard of hull');

  // Turning hard to port (turn = +0.9): starboard pulls forward while port backs water.
  const stbdTurn = oarPose(stbd, 0.2, {}, { turn: 0.9, variation: 0 });
  const portTurn = oarPose(port, 0.2, {}, { turn: 0.9, variation: 0 });
  assert.ok(stbdTurn.swing < -0.15 && portTurn.swing > 0.1, `turn port: stbd=${stbdTurn.swing} port=${portTurn.swing}`);

  // Rowing surge matches drive/recovery and integrates to ~0 over a cycle.
  let mean = 0;
  for (let i = 0; i < 64; i++) mean += oarStrokeSurge((i / 64) * TAU);
  assert.ok(Math.abs(mean / 64) < 1e-6);
  assert.ok(oarStrokeSurge(MIDSTROKE) > 0.15);
  assert.ok(oarStrokeSurge(MIDSTROKE + Math.PI) < -0.1);
  assert.equal(oarStrokeSurge(null), 0);
  assert.equal(oarStrokeSurge(MIDSTROKE, { mode: 'shipped' }), 0);
  assert.ok(oarStrokeSurge(MIDSTROKE, { mode: 'back' }) < -0.15);
});
