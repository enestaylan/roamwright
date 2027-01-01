// Every drive comes out on the boulevard as a road does: within its kerbs, by round corners, and what stands at its gate leaves it open.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DRIVE_WIRE, buildSideDrives } from '../examples/bilkent/around/side-drives.js';
import { WALK_WIRE } from '../examples/bilkent/around/boulevard.js';
import { plans } from '../examples/bilkent/buildings.js';
import { DRIVE_THINGS } from '../examples/bilkent/data/side-drives.js';
import { campusGround, isSoil } from '../examples/bilkent/ground.js';
import { driven } from '../examples/bilkent/life/roads.js';
import { FAR_ROADS, PLAIN, ROUND_ROADS, roadSheet } from '../examples/bilkent/outskirts.js';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { roadsEndingOn } from '../geometry/ground/road-mouths.js';
import { standFitting } from '../geometry/towns/feet-on-ground.js';
import { nearestOnLine } from '../math/plane/along-line.js';
import { insidePolygon, polygonArea } from '../math/plane/polygon.js';

const land = layCountry(campusGround(plans)),
  legs = ROUND_ROADS.filter(({ leg }) => leg === 'south' || leg === 'north'),
  drives = ROUND_ROADS.filter(({ isDrive }) => isDrive),
  { isOnRoad } = roadSheet();

test('no strip ends on the boulevard, and nothing drives through the gates of its side drives', () => {
  assert.deepEqual(roadsEndingOn(FAR_ROADS, legs), []);
  assert.ok(drives.length >= 13);
  for (const { line } of drives) assert.ok(line.every(([x, z]) => isOnRoad(x, z)));
  // the road behind the railing ends in its yard (road/33)
  for (let x = 1234; x < 1241; x += 0.5) assert.ok(!isOnRoad(x, -1110), `${x}`);
  const bars = DRIVE_THINGS.filter(({ kind }) => kind === 'boom').map(({ x, z, ax, az, long }) => [
    x + (ax * long) / 2,
    z + (az * long) / 2,
  ]);
  for (const [x, z] of bars)
    assert.ok(
      driven.legs.every(({ line }) => nearestOnLine(line, x, z).away > 6),
      `cars drive under the bar at ${x},${z}`,
    );
});

test('no edge line is painted round a corner the road runs over', () => {
  const inMouths = [[1236.4, -866.6], [1289, -600], [1270.6, -682.6]], // prettier-ignore
    { ways } = campusGround(plans).round,
    arcs = ways.filter(({ group, surface, line, width }) => group === 'road' && surface === 'marking' && width < 0.2 && line?.length > 4);
  assert.ok(
    roadSheet().kerbs.every(
      kerb => Math.abs(polygonArea(kerb)) > 12 || !inMouths.some(([x, z]) => Math.hypot(kerb[0][0] - x, kerb[0][1] - z) < 25),
    ),
  );
  for (const { line } of arcs) {
    const middle = line[line.length >> 1];
    if (!inMouths.some(([x, z]) => Math.hypot(middle[0] - x, middle[1] - z) < 25)) continue;
    const long = Math.hypot(line.at(-1)[0] - line[0][0], line.at(-1)[1] - line[0][1]);
    const isStraight = line.every(point => nearestOnLine([line[0], line.at(-1)], ...point).away < 0.05);
    assert.ok(long > 2 || isStraight, `a loose arc at ${middle.map(v => v.toFixed(1))}`);
  }
});

test('the asphalt of a mouth lies as deep as the boulevard, and the land beside it on the kerb', () => {
  for (const [x, z] of [[1262, -682.4], [1229.6, -854], [1265, -776.3], [1284, -692.4], [1284, -597]]) // prettier-ignore
    assert.ok(!isSoil(land.surfaceAt(x, z)), `${x},${z} is ${land.surfaceAt(x, z)}`);
});

test('fences, bars, cabins and posts at the mouths stand on the ground and clear of the roads and houses', () => {
  const faces = new CityFaces(),
    stood = [],
    solids = buildSideDrives(row => {
      const at = standFitting(faces, row, { heightAt: land.heightAt });
      stood.push(at);
      return at;
    });
  assert.equal(stood.length, DRIVE_THINGS.length);
  for (const { kind, x, y, z } of stood) {
    assert.ok(Math.abs(y - land.heightAt(x, z)) < 0.2, `${kind} at ${x},${z}`);
    assert.ok(!PLAIN.some(({ points }) => insidePolygon(points, x, z)), `${kind} in a house`);
    if (kind !== 'cones' && kind !== 'flexPosts') assert.ok(!isOnRoad(x, z), `${kind} on the road at ${x},${z}`);
  }
  assert.ok(solids.every(({ points, y0, y1 }) => y1 > y0 && points.every(point => point.every(Number.isFinite))));
  const wires = [DRIVE_WIRE, ...WALK_WIRE].map(({ line }) => line);
  for (const line of wires)
    for (let i = 1; i < line.length; i++)
      for (let k = 0; k <= 10; k++) {
        const at = line[i - 1].map((v, axis) => v + ((line[i][axis] - v) * k) / 10);
        assert.ok(!isOnRoad(...at), `a fence crosses the road at ${at.map(v => v.toFixed(1))}`);
      }
  // the bar reaches over the whole drive
  for (const { x, z, ax, az, long } of DRIVE_THINGS.filter(({ kind }) => kind === 'boom')) {
    const end = [x + ax * (long + 0.3), z + az * (long + 0.3)];
    assert.ok(!isOnRoad(...end), `the bar at ${x},${z} ends over the road`);
    assert.ok(drives.some(({ line }) => nearestOnLine(line, x + (ax * long) / 2, z + (az * long) / 2).away < 1.2));
  }
});

test('at the eastern gate the two carriageways meet on open asphalt, and one drives up into the car park south of it', () => {
  for (let z = -16; z <= -2; z += 1) for (let x = 1397; x <= 1413; x += 1) assert.ok(isOnRoad(x, z), `an island at ${x},${z}`);
  const way = [[1355.5, 48.4], [1370, 48.4], [1377, 46], [1377, 20]], // prettier-ignore
    along = way.slice(1).flatMap(([x, z], i) => {
      const [fromX, fromZ] = way[i],
        long = Math.hypot(x - fromX, z - fromZ);
      return Array.from({ length: Math.ceil(long) }, (_, k) => [fromX + ((x - fromX) * k) / long, fromZ + ((z - fromZ) * k) / long]);
    });
  for (const [x, z] of along) assert.ok(isOnRoad(x, z), `no asphalt at ${x.toFixed(1)},${z.toFixed(1)}`);
  for (let i = 1; i < along.length; i++) {
    const climb = Math.abs(land.heightAt(...along[i]) - land.heightAt(...along[i - 1]));
    assert.ok(climb < 0.12, `${climb.toFixed(2)} m in a metre at ${along[i].map(v => v.toFixed(1))}`);
  }
});
