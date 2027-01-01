import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { roundOutline } from '../geometry/ground/basin.js';
import { ironCover, slotDrain } from '../geometry/ground/drains.js';
import { layGround } from '../geometry/ground/laid-ground.js';
import { inSquares, strewPaving } from '../geometry/ground/strewn-paving.js';
import { flowerBed } from '../geometry/plants/flower-bed.js';
import { createFlowerBeds } from '../rendering/plants/flower-beds.js';
import { groundBearing, standFitting } from '../geometry/towns/feet-on-ground.js';
import { boomSolids } from '../geometry/towns/parking-boom.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { SQUARE_FITTINGS } from '../geometry/towns/square-fittings.js';
import { FITTING_KINDS, buildFitting } from '../geometry/towns/street-fittings.js';
import { createStrewnPaving } from '../rendering/land/strewn-paving.js';

const box = (x0, z0, x1, z1) => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], // prettier-ignore
  flat = () => 0;

const cornersOf = item => {
  const faces = new CityFaces();
  buildFitting(faces, { x: 5, y: 2, z: -3, ax: 1, az: 0, pick: 0.3, ...item });
  const { position } = faces.parts();
  return Array.from({ length: position.length / 3 }, (_, i) => [position[i * 3] - 5, position[i * 3 + 1] - 2, position[i * 3 + 2] + 3]);
};
const highest = item => Math.max(...cornersOf(item).map(([, y]) => y));

test('each thing of a square is a street fitting by its name, stands on its foot and is as high as it is told', () => {
  for (const kind of Object.keys(SQUARE_FITTINGS)) {
    assert.ok(FITTING_KINDS.includes(kind));
    const lowest = Math.min(...cornersOf({ kind }).map(([, y]) => y));
    assert.ok(lowest < 0.02 && lowest > -0.5, kind); // a foot of concrete is set in the ground
  }
  assert.ok(Math.abs(highest({ kind: 'globe', up: 4, round: 0.2 }) - 4.2) < 0.01);
  assert.ok(Math.abs(highest({ kind: 'flagpole', up: 6 }) - 6.06) < 0.01);
  assert.ok(Math.abs(highest({ kind: 'planter', high: 0.8 }) - 0.8) < 0.01);
  // clipped balls stand over it, and two globes hang on both sides of their post
  assert.ok(highest({ kind: 'planter', high: 0.8, balls: 2 }) > 1.2);
  const across = cornersOf({ kind: 'globe', globes: 2 }).map(([x]) => x);
  assert.ok(Math.max(...across) > 0.6 && Math.min(...across) < -0.6);
  // A cluster has distinct cups on both axes, with every globe at the same height.
  const tips = cornersOf({ kind: 'globe', globes: 4, up: 4 }).filter(([, y]) => y > 4.23);
  for (const [a, b] of [
    [0.44, 0],
    [-0.44, 0],
    [0, 0.44],
    [0, -0.44],
  ])
    assert.ok(tips.some(([x, , z]) => Math.hypot(x - a, z - b) < 0.01));
  // a boom lies across the way as long as told, or stands up
  assert.ok(Math.max(...cornersOf({ kind: 'boom', long: 4 }).map(([x]) => x)) > 4);
  assert.ok(highest({ kind: 'boom', long: 4 }) < 1.2 && highest({ kind: 'boom', long: 4, open: 1.4 }) > 4.5);
  // more posters, more paper
  assert.ok(cornersOf({ kind: 'pillar', posters: 20 }).length > cornersOf({ kind: 'pillar', posters: 2 }).length);
});

test('leaves lie near their tree and along a kerb, and nothing lies where it may not', () => {
  const { things, films, count } = strewPaving({
    groundAt: flat,
    isOpen: x => x < 20,
    leaves: [{ x: 0, z: 0, reach: 5, count: 200 }],
    kerbs: [{ line: [[10, 0], [40, 0]], each: 4, reach: 0.4 }], // prettier-ignore
    trodden: [{ points: box(0, 5, 30, 15), gum: 0.5, ends: 0.1, papers: 0.05, stains: 0.05 }],
    stains: [{ x: 5, z: -5, reach: 1 }],
  });
  assert.ok(count > 300);
  let near = 0;
  for (let i = 0; i < things.position.length; i += 3) {
    assert.ok(things.position[i] < 20.2);
    assert.ok(things.position[i + 1] > 0 && things.position[i + 1] < 0.12);
    if (Math.hypot(things.position[i], things.position[i + 2]) < 5) near++;
  }
  assert.ok(near > 1000);
  assert.equal(films.color.length / 4, films.position.length / 3);
  // the same seed strews the same
  assert.deepEqual(strewPaving({ groundAt: flat, leaves: [{ x: 0, z: 0, reach: 5, count: 9 }] }), strewPaving({ groundAt: flat, leaves: [{ x: 0, z: 0, reach: 5, count: 9 }] })); // prettier-ignore
  assert.equal(createStrewnPaving({ groundAt: flat }).group.children.length, 0);
});

test('a growing mesh keeps the first fallen leaves and the final triangle beyond 65535 corners', () => {
  const leaves = count => strewPaving({ groundAt: flat, leaves: [{ x: 0, z: 0, reach: 5, count, shape: 'plain' }] }).things,
    first = leaves(8),
    full = leaves(13111); // five corners each, past the range of a short index
  for (const field of ['position', 'color', 'index']) {
    assert.deepEqual(full[field].subarray(0, first[field].length), first[field]);
    assert.equal(full[field].byteLength, full[field].buffer.byteLength);
  }
  assert.equal(full.position.length, 13111 * 5 * 3);
  assert.equal(full.color.length, full.position.length);
  assert.equal(full.index.length, 13111 * 4 * 3);
  assert.equal(Math.max(...full.index.subarray(-3)), 13111 * 5 - 1);
});

test('weeds come up beside a line, none higher than told, and what lies along a road is drawn by squares', () => {
  const road = { weeds: [{ line: [[0, 0], [200, 0]], each: 1, reach: 0.1, tall: 0.2 }], groundAt: () => 2 }, // prettier-ignore
    { things, count } = strewPaving(road);
  assert.ok(count > 180 && count < 220);
  for (let i = 0; i < things.position.length; i += 3) {
    const [, y, z] = things.position.subarray(i, i + 3);
    assert.ok(y >= 2 && y < 2.25 && Math.abs(z) < 0.6);
  }
  const squares = inSquares(things, 50);
  assert.equal(squares.reduce((sum, { index }) => sum + index.length, 0), things.index.length); // prettier-ignore
  for (const { position } of squares) for (let i = 0; i < position.length; i += 3) assert.ok(Math.abs(position[i]) < 25.5);
  const { group } = createStrewnPaving({ ...road, square: 50, seenTo: 90 });
  const [held] = group.children,
    camera = new THREE.PerspectiveCamera();
  const seenFrom = x => {
    camera.position.set(x, 2, 0);
    camera.updateMatrixWorld();
    held.update(camera);
    return held.children.filter(({ visible }) => visible);
  };
  assert.equal(held.children.length, squares.length);
  const near = seenFrom(0);
  assert.ok(near.length && near.length < squares.length && near.every(({ position }) => position.x < 90));
  assert.equal(seenFrom(600).length, 0);
});

test('drains and covers lie in the paving, each over what it is let into', () => {
  const paving = { points: box(-10, -10, 10, 10), y: 0, surface: 'setts', colour: 0x998877 },
    [slabs, slot] = slotDrain([[-9, 0], [9, 0]], { y: 0 }), // prettier-ignore
    cover = ironCover(3, 5, { y: 0, square: true });
  assert.ok(slot.width < slabs.width && slot.y > slabs.y);
  assert.equal(cover.length, 3);
  const ground = layGround({ rect: { x0: -12, z0: -12, x1: 12, z1: 12 }, heightAt: flat, areas: [paving, slabs, slot, ...cover] });
  assert.equal(ground.surfaceAt(0, 0), 'metal');
  assert.equal(ground.surfaceAt(3, 5), 'metal');
  assert.equal(ground.surfaceAt(0, 0.15), 'concrete');
});

test('flowers fill their outline and leave the trunk its room', () => {
  const { position, count, index } = flowerBed({ points: roundOutline(2, 3, 1), hollow: { x: 2, z: 3, r: 0.4 }, groundAt: () => 1 });
  assert.ok(count > 60);
  assert.ok(Math.max(...index) < position.length / 3);
  for (let i = 0; i < position.length; i += 3) {
    assert.ok(Math.hypot(position[i] - 2, position[i + 2] - 3) < 1.3);
    assert.ok(position[i + 1] >= 1 && position[i + 1] < 1.4);
  }
});

test('a full head of petals stands higher and is lit from more sides than an open flower, on the same plants', () => {
  const bed = { points: roundOutline(0, 0, 1), groundAt: flat, head: 0.034 },
    [open, full] = [1, 3].map(layers => flowerBed({ ...bed, layers })),
    sides = ({ normal }) => normal.filter((up, i) => i % 3 === 1 && up < 0.7).length;
  assert.equal(full.position.length % 3, 0);
  assert.ok(full.index.length > open.index.length * 1.5);
  assert.ok(sides(full) > sides(open));
  assert.ok(Math.max(...full.index) < full.position.length / 3);
});

test('beds of flowers are one mesh, with the plants of all of them', () => {
  const beds = [0, 5].map(x => ({ points: roundOutline(x, 0, 1), groundAt: () => 0, seed: x + 1 })),
    { mesh, count } = createFlowerBeds(beds);
  assert.equal(
    count,
    beds.reduce((sum, bed) => sum + flowerBed(bed).count, 0),
  );
  mesh.geometry.computeBoundingBox();
  assert.ok(mesh.geometry.boundingBox.min.x < 0 && mesh.geometry.boundingBox.max.x > 5);
});

test('a boom stays level between unequal kerbs and only blocks the height of its arm', () => {
  const faces = new CityFaces(),
    heightAt = (x, z) => 3 + (z - 2) * 0.05,
    row = standFitting(
      faces,
      { kind: 'boom', x: 8, z: 2, ax: 0, az: 1, pick: 0.5, long: 4, stripe: 0.2, beacon: 0xffaa33, pad: 0xcfcfcf },
      { heightAt },
    ),
    [box, rest, bar] = boomSolids(row),
    { position } = faces.parts(),
    corners = Array.from({ length: position.length / 3 }, (_, i) => position.slice(i * 3, i * 3 + 3)),
    arm = corners.filter(([, , z]) => z > 3 && z < 5.9);
  assert.ok(arm.length && arm.every(([, y]) => Math.abs(Math.abs(y - 3.92) - 0.035) < 1e-5));
  assert.ok(corners.some(([x, y, z]) => z > 6 && Math.abs(y - heightAt(x, z)) < 1e-5));
  assert.ok(insidePolygon(box.points, 8, 2) && box.y1 > 4.25);
  assert.ok(insidePolygon(rest.points, 8, 6.14));
  assert.ok(insidePolygon(bar.points, 8, 4) && bar.y0 > 3.88 && bar.y1 < 3.96);
  const raised = boomSolids({ ...row, open: 1.35 });
  assert.ok(raised.every(({ points }) => !insidePolygon(points, 8, 4)));
  const lifted = boomSolids({ ...row, open: Math.PI / 4, rest: true });
  assert.ok(lifted.some(({ points, y0 }) => insidePolygon(points, 8, 4) && y0 > 5));
  assert.ok(lifted.every(({ points, y0 }) => !insidePolygon(points, 8, 4) || y0 > 5));
  assert.ok(lifted.some(({ points }) => insidePolygon(points, 8, 6.14)));
});

test('a drive can drop between the two feet of a boom', () => {
  const row = { kind: 'boom', x: 0, z: 0, ax: 1, az: 0, long: 4, pick: 0.2 },
    place = heightAt => groundBearing({ heightAt, reach: 0 })(row);
  assert.equal(
    place(x => (x > 0.4 && x < 3.9 ? -0.25 : 0)),
    row,
  );
  assert.equal(
    place(x => (x > 4.14 ? -0.25 : 0)),
    null,
  );
  assert.equal(
    place(x => (x > 0.1 ? -0.25 : 0)),
    null,
  );
});
