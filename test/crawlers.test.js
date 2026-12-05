import assert from 'node:assert/strict';
import test from 'node:test';
import { BufferGeometry } from 'three';
import {
  ANT_LOOK,
  BEETLE_LOOK,
  RAT_LOOK,
  SNAKE_LOOK,
  SPIDER_LOOK,
  antGeometry,
  beetleGeometry,
  ratGeometry,
  snakeGeometry,
  spiderGeometry,
} from '../geometry/crawl-shapes.js';
import { GIANT_SPIDER_GAIT, GIANT_SPIDER_LOOK, giantSpiderMoment, giantSpiderMoments } from '../geometry/crawler-giant-spider.js';
import { CRAWLER_PACK_DEFAULTS, WALL_CRAWLER_DEFAULTS, createCrawlerPackMotion, createWallCrawlerMotion } from '../motion/crawler-pack.js';
import { createCrawlerPack, createGiantSpiderPack, createWallCrawlers } from '../rendering/crawler-pack.js';
import { mulberry32 } from '../math/random.js';

const finiteArray = arr => arr.every(Number.isFinite);

test('small crawler geometries build grounded, finite vertex buffers with expected attributes', () => {
  const beetle = beetleGeometry();
  const rat = ratGeometry();
  const ant = antGeometry();
  const antUntagged = antGeometry(undefined, ANT_LOOK, { tagged: false });
  const snake = snakeGeometry();
  const snakeUntagged = snakeGeometry(undefined, SNAKE_LOOK, { tagged: false });
  const spider = spiderGeometry();

  assert.ok(
    BEETLE_LOOK.shell.length === 3 && RAT_LOOK.coat.length === 3 && SNAKE_LOOK.scales.length === 3 && SPIDER_LOOK.legs.length === 3,
  );
  for (const geo of [beetle, rat, ant, antUntagged, snake, snakeUntagged, spider]) {
    assert.ok(geo instanceof BufferGeometry);
    assert.ok(geo.attributes.position.count > 0);
    assert.ok(finiteArray(geo.attributes.position.array));
    assert.ok(geo.attributes.color.count === geo.attributes.position.count);
  }
  assert.ok(ant.attributes.aTag && !antUntagged.attributes.aTag);
  assert.ok(snake.attributes.aTag && !snakeUntagged.attributes.aTag);
  assert.ok(!spider.attributes.aTag);
  // Snake spans roughly 1.3 m along z, grounded near y = 0.
  let minZ = Infinity,
    maxZ = -Infinity;
  const pos = snake.attributes.position.array;
  for (let i = 2; i < pos.length; i += 3) {
    minZ = Math.min(minZ, pos[i]);
    maxZ = Math.max(maxZ, pos[i]);
  }
  assert.ok(maxZ - minZ > 1.2 && maxZ - minZ < 1.6);
});

test('giantSpiderMoment builds alternating tetrapod gait phases with non-black default hide colours', () => {
  const moments = giantSpiderMoments();
  assert.equal(moments.length, GIANT_SPIDER_GAIT.moments);
  assert.equal(GIANT_SPIDER_LOOK.hide, 0x4a3c2e);
  for (const geo of moments) {
    assert.ok(geo instanceof BufferGeometry);
    assert.ok(geo.attributes.position.count > 0);
    assert.ok(finiteArray(geo.attributes.position.array));
  }
  // Opposite half-cycle phases have distinct leg positions.
  assert.notDeepEqual(moments[0].attributes.position.array, moments[4].attributes.position.array);
  // Default dusty-brown hide has non-zero vertex colours.
  assert.ok(moments[0].attributes.color.array.some(v => v > 0));
  // Explicit linear RGB look override is respected (including dark/black variants).
  const dark = giantSpiderMoment(0, { look: { hide: [0, 0, 0], band: [0, 0, 0], eye: [0, 0, 0] } });
  assert.ok(dark.attributes.color.array.every(v => v === 0));
});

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

test('createCrawlerPack and createGiantSpiderPack build tickable groups switching one visible moment per member', () => {
  const pack = createGiantSpiderPack({ ground: (x, z) => 0.2 * x + 0.1 * z });
  assert.equal(pack.children.length, CRAWLER_PACK_DEFAULTS.places.length);
  assert.equal(typeof pack.userData.tick, 'function');
  pack.position.set(1, 0, 2);
  pack.userData.tick(0.25);
  for (const body of pack.children) {
    const visibleCount = body.children.filter(m => m.visible).length;
    assert.equal(visibleCount, 1, 'exactly one gait moment mesh is visible per member');
  }

  const custom = createCrawlerPack({ moments: giantSpiderMoments({ moments: 4 }), places: [[0, 0, 1]] });
  assert.equal(custom.children.length, 1);
  assert.equal(custom.children[0].children.length, 4);
  custom.userData.tick(0.3);
  assert.equal(custom.children[0].children.filter(m => m.visible).length, 1);
});

test('createWallCrawlerMotion and createWallCrawlers dash along opposing walls, pause, and turn on new legs', () => {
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

  const wallSpiders = createWallCrawlers({
    count: 6,
    origin: { x: 10, z: -4 },
    x0: -6,
    x1: 6,
    y0: 0,
    height: 3,
    halfWidth: 1.2,
    sides: [1],
    random: mulberry32(13),
  });
  assert.equal(wallSpiders.mesh.count, 6);
  assert.equal(wallSpiders.mesh.frustumCulled, false);
  wallSpiders.crawl(0.5);
  const matA = wallSpiders.mesh.instanceMatrix.array.slice();
  wallSpiders.crawl(4.0);
  const matB = wallSpiders.mesh.instanceMatrix.array.slice();
  assert.notDeepEqual(matA, matB);
  assert.ok(
    wallSpiders.motion.runs.every(r => r.sg === 1),
    'explicit single-wall sides option respected',
  );
});
