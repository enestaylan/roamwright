import assert from 'node:assert/strict';
import test from 'node:test';
import { Euler, Matrix4, Vector3 } from 'three';
import { SHIP_PRESETS } from '../geometry/ships/ship-presets.js';
import { createShipKit } from '../geometry/ships/ship-kit.js';
import { createShipMeshes, stationShip } from '../rendering/ships/ship-meshes.js';
import { mooredMatrix } from '../rendering/ships/moored-fleet.js';
import { hullDimensions, hullPeriods } from '../motion/ships/hull-hydrostatics.js';
import { solveHullMotion, vesselDeckHeight } from '../motion/ships/vessel-motion.js';
import { createWaterRide } from '../motion/ships/water-ride.js';

test('solveHullMotion reuses output record and matches Euler deck displacement', () => {
  const record = {};
  const returned = solveHullMotion(3, 9, 7.2, 0.4, hullPeriods({ length: 24 }), { open: 1, heelOffset: 0.03 }, record);
  assert.equal(returned, record);
  assert.ok(Number.isFinite(record.roll) && Number.isFinite(record.pitch) && Number.isFinite(record.heave));

  const point = new Vector3(2.4, 1.8, -6.5).applyEuler(new Euler(record.pitch, 0, record.roll, 'YXZ'));
  const exactY = vesselDeckHeight(1.8, 2.4, -6.5, record);
  assert.ok(Math.abs(point.y + record.heave - exactY) < 1e-12);
});

test('natural roll, pitch and heave periods follow published naval-architecture formulas by hull size and weight', () => {
  const skiff = hullPeriods(hullDimensions(SHIP_PRESETS.rowingBoat));
  const cog = hullPeriods(hullDimensions(SHIP_PRESETS.cog));
  const longboat = hullPeriods(hullDimensions(SHIP_PRESETS.longboat));
  const ship = hullPeriods(hullDimensions(SHIP_PRESETS.threeMaster));
  const galley = hullPeriods(hullDimensions(SHIP_PRESETS.galley));

  // Published IMO 2008 IS Code §2.3.4 & Bhattacharyya / Lewis ordering: small skiff quick, large ship slow.
  assert.ok(skiff.rollPeriod > 2.0 && skiff.rollPeriod < 3.4, `skiff T_roll=${skiff.rollPeriod}`);
  assert.ok(longboat.rollPeriod > skiff.rollPeriod + 0.8 && longboat.rollPeriod < 5.0, `longboat T_roll=${longboat.rollPeriod}`);
  assert.ok(ship.rollPeriod > longboat.rollPeriod + 1.5 && ship.rollPeriod < 9.5, `ship T_roll=${ship.rollPeriod}`);
  assert.ok(galley.rollPeriod > longboat.rollPeriod + 1.5, `galley T_roll=${galley.rollPeriod}`);
  assert.ok(skiff.pitchPeriod < cog.pitchPeriod && cog.pitchPeriod < ship.pitchPeriod);
  assert.ok(skiff.heavePeriod < cog.heavePeriod && cog.heavePeriod < ship.heavePeriod);

  // Explicit heavier displacement lengthens heave and pitch periods (T ~ sqrt(Delta)).
  const light = hullPeriods({ length: 24, beam: 6, draught: 1.8, weight: 100 });
  const heavy = hullPeriods({ length: 24, beam: 6, draught: 1.8, weight: 200 });
  assert.ok(heavy.heavePeriod > light.heavePeriod * 1.35);
  assert.ok(heavy.pitchPeriod > light.pitchPeriod * 1.35);

  // Motion depends strictly on length, beam, draught and weight — never on hull mesh shape (strakes, stern, build, paint).
  const reshaped = hullPeriods(
    hullDimensions({
      ...SHIP_PRESETS.cog,
      stern: 'pointed',
      build: 'carvel',
      strakes: 24,
      hull: 0x112233,
      wales: [0.2, 0.8],
    }),
  );
  assert.equal(reshaped.rollPeriod, cog.rollPeriod);
  assert.equal(reshaped.pitchPeriod, cog.pitchPeriod);
  assert.equal(reshaped.heavePeriod, cog.heavePeriod);
});

test('the same time gives the exact same pose on seek across solveHullMotion, stationShip and mooredMatrix', () => {
  const hull = hullPeriods(hullDimensions(SHIP_PRESETS.threeMaster));
  const state = {
    open: 1,
    gust: 0.3,
    wind: { x: 0.8, z: 0.6, speed: 7 },
    sailing: true,
    speed: 4,
    turnRate: 0.08,
    rowing: true,
    strokePhase: 1.7,
  };
  const a = solveHullMotion(120, -85, 17.35, 0.9, hull, state, {});
  solveHullMotion(120, -85, 84.9, 0.9, hull, state, {});
  solveHullMotion(120, -85, 0.0, 0.9, hull, state, {});
  const b = solveHullMotion(120, -85, 17.35, 0.9, hull, state, {});
  assert.deepEqual(a, b);

  // stationShip seek determinism including position, rotation and hanging attachments.
  const kit = createShipKit();
  const ship = createShipMeshes({ kit }).buildShip(SHIP_PRESETS.threeMaster, { riding: true });
  const station = stationShip(ship, SHIP_PRESETS.threeMaster, {
    x: 40,
    z: -20,
    yaw: 0.5,
    open: 1,
    wind: { x: 0.7, z: 0.7, speed: 6 },
    sailing: true,
  });
  station.update(14.2);
  const pos1 = ship.group.position.clone();
  const rot1 = ship.group.rotation.clone();
  const hang1 = ship.hanging.items.map(item => item.object.rotation.clone());
  station.update(63.8);
  station.update(0);
  station.update(14.2);
  assert.ok(ship.group.position.equals(pos1));
  assert.ok(ship.group.rotation.equals(rot1));
  ship.hanging.items.forEach((item, i) => assert.ok(item.object.rotation.equals(hang1[i])));

  // mooredMatrix seek determinism.
  const berth = { x: 15, y: 0.2, z: -30, ry: 1.1, ph: 0.7, k: 1, len: 18, beam: 4.5, draught: 1.2 };
  const m1 = mooredMatrix(new Matrix4(), berth, 22.6);
  mooredMatrix(new Matrix4(), berth, 91.2);
  const m2 = mooredMatrix(new Matrix4(), berth, 22.6);
  assert.ok(m1.equals(m2));
});

test('motion is irregular (never a single sine), moored hulls are snubbed and ashore hulls are still', () => {
  const hull = hullPeriods(hullDimensions(SHIP_PRESETS.cog));
  const out = {};
  const samples = [];
  for (let i = 0; i < 600; i++) {
    solveHullMotion(50, -30, i * 0.1, 0.4, hull, { open: 1 }, out);
    samples.push(out.roll);
  }
  // Collect local positive peaks; a pure sine has identical peaks, whereas an irregular sea varies wave to wave.
  const peaks = [];
  for (let i = 1; i < samples.length - 1; i++) {
    if (samples[i] > 0.01 && samples[i] > samples[i - 1] && samples[i] >= samples[i + 1]) peaks.push(samples[i]);
  }
  assert.ok(peaks.length >= 6, `expected multiple roll cycles, got ${peaks.length}`);
  const minPeak = Math.min(...peaks);
  const maxPeak = Math.max(...peaks);
  assert.ok(maxPeak > minPeak * 1.25, `roll peaks should vary irregularly: min=${minPeak} max=${maxPeak}`);

  // Moored hull is held tighter than open water; ashore hull is identically still.
  let openMax = 0,
    mooredMax = 0,
    ashoreMax = 0;
  for (let t = 0; t < 40; t += 0.25) {
    solveHullMotion(50, -30, t, 0.4, hull, { open: 1 }, out);
    openMax = Math.max(openMax, Math.abs(out.roll) + Math.abs(out.heave));
    solveHullMotion(50, -30, t, 0.4, hull, { open: 0.45, moored: true }, out);
    mooredMax = Math.max(mooredMax, Math.abs(out.roll) + Math.abs(out.heave));
    solveHullMotion(50, -30, t, 0.4, hull, { open: 1, ashore: true }, out);
    ashoreMax = Math.max(ashoreMax, Math.abs(out.roll) + Math.abs(out.pitch) + Math.abs(out.heave) + Math.abs(out.yaw));
  }
  assert.ok(mooredMax > 0.01 && mooredMax < openMax * 0.55, `moored=${mooredMax} open=${openMax}`);
  assert.equal(ashoreMax, 0, 'a hull ashore must lie completely still');
});

test('under sail she heels to wind, leans out in a turn, yaws under helm and surges under oars', () => {
  const cog = hullPeriods(hullDimensions(SHIP_PRESETS.cog));
  const out = {};

  // Wind blowing toward starboard (+X) on yaw = 0 heels starboard down (-roll), increasing with wind strength & sail share.
  const lightWind = solveHullMotion(0, 0, 5, 0, cog, { open: 0.001, sailing: true, wind: { x: 1, z: 0, speed: 4 } }, {}).windHeel;
  const strongWind = solveHullMotion(0, 0, 5, 0, cog, { open: 0.001, sailing: true, wind: { x: 1, z: 0, speed: 9 } }, {}).windHeel;
  const reefed = solveHullMotion(
    0,
    0,
    5,
    0,
    cog,
    { open: 0.001, sailing: true, sailShare: 0.4, wind: { x: 1, z: 0, speed: 9 } },
    {},
  ).windHeel;
  const furled = solveHullMotion(0, 0, 5, 0, cog, { open: 0.001, sailing: false, wind: { x: 1, z: 0, speed: 9 } }, {}).windHeel;
  assert.ok(lightWind < -0.002 && strongWind < lightWind * 2.5, `windHeel light=${lightWind} strong=${strongWind}`);
  assert.ok(Math.abs(reefed) < Math.abs(strongWind) * 0.6, `reefed=${reefed} strong=${strongWind}`);
  assert.equal(furled, 0);

  // Turning port (+turnRate) pushes CG outward to starboard, heeling starboard down (-roll).
  const portTurn = solveHullMotion(0, 0, 5, 0, cog, { open: 0.001, speed: 4, turnRate: 0.25 }, {}).turnHeel;
  const stbdTurn = solveHullMotion(0, 0, 5, 0, cog, { open: 0.001, speed: 4, turnRate: -0.25 }, {}).turnHeel;
  assert.ok(portTurn < -0.005, `port turn should heel outward (-roll), got ${portTurn}`);
  assert.ok(stbdTurn > 0.005, `starboard turn should heel outward (+roll), got ${stbdTurn}`);

  // Helm checks yaw tighter when underway with rudder headway than when drifting.
  let driftYaw = 0,
    wayYaw = 0;
  for (let t = 0; t < 60; t += 0.25) {
    driftYaw = Math.max(driftYaw, Math.abs(solveHullMotion(20, -20, t, 0.5, cog, { open: 1, speed: 0 }, out).yaw));
    wayYaw = Math.max(wayYaw, Math.abs(solveHullMotion(20, -20, t, 0.5, cog, { open: 1, speed: 5 }, out).yaw));
  }
  assert.ok(driftYaw > 0.005 && wayYaw < driftYaw, `helm should check yaw: drift=${driftYaw} way=${wayYaw}`);

  // Under oars, hull surges forward during the drive and averages ~0 over a full stroke cycle.
  const longboat = hullPeriods(hullDimensions(SHIP_PRESETS.longboat));
  const driveSurge = solveHullMotion(0, 0, 0, 0, longboat, { open: 0.001, rowing: true, strokePhase: Math.PI * 0.6 }, {}).surge;
  const recSurge = solveHullMotion(0, 0, 0, 0, longboat, { open: 0.001, rowing: true, strokePhase: Math.PI * 1.5 }, {}).surge;
  assert.ok(driveSurge > 0.03 && recSurge < -0.02, `rowing surge drive=${driveSurge} rec=${recSurge}`);

  // Dynamic list/heel updates (e.g. a foundering vessel) apply smoothly as stationShip asks for them.
  const kit = createShipKit();
  const ship = createShipMeshes({ kit }).buildShip(SHIP_PRESETS.cog);
  let list = 0;
  const station = stationShip(ship, SHIP_PRESETS.cog, { x: 0, z: 0, open: 0.2, heelOffset: () => list });
  station.update(4);
  const uprightRoll = ship.group.rotation.z;
  list = 0.18;
  station.update(4);
  assert.ok(ship.group.rotation.z > uprightRoll + 0.14, `expected live list increase, got ${ship.group.rotation.z} vs ${uprightRoll}`);
});

test('no deck or open gunwale goes under water for any preset in open or rough seas', () => {
  const ride = createWaterRide({ gust: () => 0.4 });
  const out = {};
  for (const [name, spec] of Object.entries(SHIP_PRESETS)) {
    const hull = hullPeriods(hullDimensions(spec));
    const baseY = spec.open ? spec.waist + spec.rail : spec.waist;
    let lowest = Infinity;
    for (const open of [1, 1.5]) {
      for (let t = 0; t < 60; t += 0.2) {
        ride(35, -70, t, 0.6, hull, open, out, { wind: { x: 0.9, z: 0.4, speed: 9 }, sailing: !!spec.masts?.length, speed: 3 });
        for (const sx of [-1, 1]) {
          for (const sz of [-0.6, 0, 0.6]) {
            const y = vesselDeckHeight(baseY, sx * spec.beam, sz * spec.L, out);
            if (y < lowest) lowest = y;
          }
        }
      }
    }
    assert.ok(lowest > 0, `${name}: deck/gunwale went under calm waterline (${lowest.toFixed(3)} m)`);
  }
});
