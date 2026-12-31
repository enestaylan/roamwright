/** Courts in the open: their floors and lines on the land, the mesh fence with its gates, the net, the masts, and the mesh one sees through. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { COURTS } from '../geometry/props/court-lines.js';
import { buildMeshFence } from '../geometry/towns/mesh-fence.js';
import { NET_WEAVE, buildPlayCourt, playCourt } from '../geometry/towns/play-court.js';
import { insidePolygon, polygonArea } from '../math/plane/polygon.js';
import { createWireMesh } from '../rendering/towns/wire-mesh.js';

const square = [[0, 0], [30, 0], [30, 20], [0, 20]], // prettier-ignore
  lengthOf = panels => panels.reduce((sum, { foot: [a, b] }) => sum + Math.hypot(b[0] - a[0], b[2] - a[2]), 0);

test('a mesh fence closes its line, and only an open gate lets one through', () => {
  const run = gates => buildMeshFence(new CityFaces(), { line: square, closed: true, gates });
  assert.ok(Math.abs(lengthOf(run([]).panels) - 100) < 1e-6);
  // whether a step over the line at x is barred
  const isBarred = ({ solids }, x) => solids.some(({ points }) => insidePolygon(points, x, 0));
  assert.ok(isBarred(run([]), 5) && isBarred(run([{ at: 4, width: 2 }]), 5));
  const open = run([{ at: 4, width: 2, open: 1.5 }]);
  assert.ok(!isBarred(open, 5) && isBarred(open, 9));
  assert.throws(() => buildMeshFence(new CityFaces(), { line: square, hihg: 2 }), /did you mean "high"/);
});

test('its posts and its mesh climb with the ground', () => {
  const { panels } = buildMeshFence(new CityFaces(), { line: [[0, 0], [20, 0]], high: 2, heightAt: x => x * 0.1 }); // prettier-ignore
  for (const { foot, top } of panels)
    foot.forEach(([x, y], i) => assert.ok(Math.abs(y - x * 0.1 - 0.05) < 1e-9 && Math.abs(top[i][1] - x * 0.1 - 1.97) < 1e-9));
});

test('mesh fence collisions climb over a crest and stay low across the level ends', () => {
  const { solids } = buildMeshFence(new CityFaces(), {
    line: [
      [0, 0],
      [18, 0],
    ],
    high: 1.8,
    post: 3,
    heightAt: x => Math.max(0, 3 - Math.abs(x - 9)),
  });
  assert.deepEqual(
    solids.map(({ points, y1 }) => [points[0][0], points[1][0], y1]),
    [
      [0, 6, 1.8],
      [6, 9, 4.8],
      [9, 12, 4.8],
      [12, 18, 1.8],
    ],
  );
});

test('a court lies on the land as its game has it, however many there are and whichever way they run', () => {
  const at = [140, -640],
    court = playCourt({ game: 'tennis', at, turn: 1.5, count: 2, ends: 5, sides: 3, between: 4 }),
    { long, wide } = COURTS.tennis,
    [surround, ...rest] = court.areas,
    floors = rest.filter(({ surface }) => surface === 'paint'),
    lines = rest.filter(({ surface }) => surface === 'marking');
  assert.ok(Math.abs(Math.abs(polygonArea(surround.points)) - (long + 10) * (wide * 2 + 4 + 6)) < 1e-6);
  assert.equal(floors.length, 2);
  assert.ok(floors.every(({ points }) => Math.abs(Math.abs(polygonArea(points)) - long * wide) < 1e-6));
  assert.equal(lines.length, 2 * 9);
  assert.ok(lines.every(({ line }) => line.every(([x, z]) => insidePolygon(court.points, x, z))));
  assert.throws(() => playCourt({ cuont: 2 }), /did you mean "count"/);
  assert.throws(() => playCourt({ count: 0 }), /whole number/);
  assert.throws(() => playCourt({ masts: 3 }), /0, 2, 4 or 6/);
});

test('its fence, nets, masts and benches stand on its level, and each can be left out', () => {
  const court = playCourt({ at: [140, -640], count: 2 }),
    faces = new CityFaces(),
    { panels, nets, solids, glows } = buildPlayCourt(faces, court, { y: 12 }),
    { position } = faces.parts(),
    ups = Array.from({ length: position.length / 3 }, (_, i) => position[i * 3 + 1]);
  assert.ok(ups.every(up => Number.isFinite(up) && up > 11 && up < 12 + 13));
  assert.equal(glows.length, 4);
  assert.ok(panels.length > 40 && solids.length >= 4 + 4 + 4);
  const middle = Math.min(...nets.flatMap(({ top }) => top.map(([, y]) => y)));
  assert.ok(middle > 12.8 && middle < 12.93, `${middle}: lowest in its middle`);
  const bare = buildPlayCourt(new CityFaces(), playCourt({ net: null, fence: null, masts: 0, benches: 0 }));
  assert.deepEqual(bare, { panels: [], nets: [], solids: [], glows: [] });
});

test('panels of mesh are one mesh, seen through, counted in metres along and up', () => {
  const { panels } = buildMeshFence(new CityFaces(), { line: [[0, 0], [9, 0]], high: 3 }), // prettier-ignore
    mesh = createWireMesh(panels),
    along = mesh.geometry.getAttribute('aAlong');
  assert.equal(mesh.geometry.index.count, panels.length * 6);
  assert.ok(mesh.material.transparent && !mesh.material.depthWrite);
  assert.ok(Math.abs(along.getX(1) - lengthOf([panels[0]])) < 1e-5);
  createWireMesh(panels, NET_WEAVE);
  assert.throws(() => createWireMesh(panels, { weave: 'round' }), /diamond or square/);
});

test('stays lean on both sides of every corner of a yard and change nothing one walks into', () => {
  const yard = stays => {
    const faces = new CityFaces(),
      line = [
        [0, 0],
        [9, 0],
        [9, 6],
        [0, 6],
      ],
      { solids, panels } = buildMeshFence(faces, { line, closed: true, gates: [{ at: 3 }], stays });
    return { solids, panels, count: faces.faces };
  };
  const [plain, stayed] = [yard(false), yard(true)],
    one = (stayed.count - plain.count) / 8; // two at each of four corners, none at the gate
  assert.ok(Number.isInteger(one) && one > 0);
  assert.deepEqual([stayed.solids, stayed.panels], [plain.solids, plain.panels]);
});

test('separate mesh runs leave a clear path and a braced pair opens both leaves to the same side', () => {
  const run = (open, braced = true, high = 2) => {
    const faces = new CityFaces();
    const result = buildMeshFence(faces, {
      high,
      braced,
      roundPosts: true,
      post: 3,
      heightAt: (x, z) => 0.04 * x + 0.08 * z,
      runs: [
        {
          line: [
            [0, 0],
            [10, 0],
          ],
          gates: [{ at: 3, width: 4, pair: true, open }],
        },
        {
          line: [
            [12, 0],
            [15, 0],
          ],
        },
      ],
    });
    return { ...result, count: faces.faces };
  };
  const opened = run(Math.PI / 2);
  assert.equal(opened.panels.length, 5);
  assert.ok(opened.count > run(Math.PI / 2, false).count);
  const barred = ({ solids }, x, z) => solids.some(({ points }) => insidePolygon(points, x, z));
  assert.ok(barred(opened, 3.05, 1) && barred(opened, 6.95, 1));
  assert.ok(!barred(opened, 5, 0) && !barred(opened, 11, 0) && barred(opened, 13, 0));
  const shut = run(0);
  assert.ok(barred(shut, 4, 0) && barred(shut, 6, 0));
  assert.equal(run(0, true, 3.5).panels.length, 6);
  for (const { foot, top } of opened.panels)
    foot.forEach(([x, y, z], i) => {
      assert.ok(y >= 0.04 * x + 0.08 * z && y < top[i][1]);
    });
});
