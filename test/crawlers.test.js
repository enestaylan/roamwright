import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CRAWLER_PACK_DEFAULTS,
  WALL_CRAWLER_DEFAULTS,
  createCrawlerPackMotion,
  createWallCrawlerMotion,
} from '../motion/animals/crawler-pack.js';
import { createCrawlerScatterMotion } from '../motion/animals/crawler-scatter.js';
import { mulberry32 } from '../math/numbers/random.js';

const finiteArray = arr => arr.every(Number.isFinite);

test('createCrawlerPackMotion mills while standing, turns into travel direction, ignores teleport jumps and grounds members', () => {
  const ground = (x, z) => 2 + 0.1 * x - 0.05 * z;
  const motion = createCrawlerPackMotion();
  assert.equal(motion.members.length, CRAWLER_PACK_DEFAULTS.places.length);

  // Standing still: members mill and sit on terrain relative to packY.
  motion.step(0.5, 0, 2, 0, ground);
  const phaseAfterMill = motion.members[0].phase;
  assert.ok(phaseAfterMill > 0);
  const m0 = motion.members[0];
  assert.ok(Math.abs(m0.localY - (ground(m0.localX, m0.localZ) - 2)) < 1e-6);

  // Running along +x: heading updates to ~+pi/2 and members turn smoothly toward it.
  motion.step(0.5, 1.5, 2, 0, ground);
  assert.ok(motion.members[0].yaw > 0.5 && motion.members[0].yaw <= Math.PI / 2 + 1e-6);
  const phaseAfterRun = motion.members[0].phase;
  assert.ok(phaseAfterRun - phaseAfterMill > 1.0, 'running advances gait faster than milling');

  // Teleport jump (> jump metres): treated as placement, not a sprint.
  const yawBeforeJump = motion.members[0].yaw;
  motion.step(0.2, 100, 12, -50, ground);
  assert.ok(motion.members[0].phase - phaseAfterRun < 0.5, 'teleport does not spin gait phase');
  assert.ok(Math.abs(motion.members[0].yaw - yawBeforeJump) < 0.5);
});

test('createWallCrawlerMotion dashes along opposing walls, pause, and turn on new legs', () => {
  const motion = createWallCrawlerMotion({
    count: 8,
    origin: { x: 100, z: 20 },
    x0: -12,
    x1: -2,
    y0: 5,
    height: 3.1,
    halfWidth: 1.4,
    random: mulberry32(7),
  });
  assert.equal(WALL_CRAWLER_DEFAULTS.count, 16);
  assert.equal(motion.runs.length, 8);
  motion.step(0);
  const firstPos = motion.runs.map(r => [r.posX, r.posY, r.posZ, r.rx, r.rz]);
  // Alternating sides sit on opposing walls inset by wallOffset.
  assert.ok(Math.abs(motion.runs[0].posZ - (20 - (1.4 - WALL_CRAWLER_DEFAULTS.wallOffset))) < 1e-6);
  assert.ok(Math.abs(motion.runs[1].posZ - (20 + (1.4 - WALL_CRAWLER_DEFAULTS.wallOffset))) < 1e-6);
  assert.ok(Math.abs(motion.runs[0].rx + Math.PI / 2) < 1e-6);
  assert.ok(Math.abs(motion.runs[1].rx - Math.PI / 2) < 1e-6);

  motion.step(3.5);
  const movedPos = motion.runs.map(r => [r.posX, r.posY, r.posZ, r.rx, r.rz]);
  assert.notDeepEqual(firstPos, movedPos, 'wall crawlers should move across legs over time');
});

test('a crowd scatters from one place, each goes its own way to ground, and any moment can be asked for', () => {
  const scatter = createCrawlerScatterMotion({ count: 40, from: 0.5, far: [2, 4], pace: [1, 2], late: 0.5, seed: 3 }),
    all = seconds => Array.from({ length: scatter.count }, (_, i) => scatter.at(i, seconds)),
    out = ({ x, z }) => Math.hypot(x, z),
    [first, middle, last] = [0, 1, 9].map(all);
  assert.ok(first.every(spot => out(spot) <= 0.5 && spot.share === 1));
  assert.ok(middle.some(spot => spot.x > 0.3) && middle.some(spot => spot.x < -0.3) && middle.some(spot => spot.z > 0.3));
  assert.ok(last.every(spot => spot.share === 0 && out(spot) >= 2 && out(spot) <= 4.5));
  assert.deepEqual(all(1), middle, 'the same again, though a later moment was asked for between');
  assert.equal(createCrawlerScatterMotion({ sinks: 0 }).at(3, 60).share, 1, 'one that does not sink stays in sight');
  // headed the way it goes
  for (let i = 0; i < 40; i++) {
    const [now, next] = [1.2, 1.21].map(seconds => scatter.at(i, seconds)),
      [dx, dz] = [next.x - now.x, next.z - now.z];
    if (Math.hypot(dx, dz) > 1e-6) assert.ok(Math.cos(Math.atan2(dx, dz) - now.yaw) > 0.95, `the ${i}th`);
  }
});
