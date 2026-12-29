import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { createPlaneFinder } from '../geometry/meshes/one-plane.js';
import { arcLine, buildScreens } from '../geometry/towns/screen-walls.js';
import { bodiesOfFaces } from '../tools/one-plane.mjs';

const near = (value, wanted, by = 0.01) => assert.ok(Math.abs(value - wanted) < by, `${value} is not ${wanted}`);

test('a flat screen stands before its line and looks to the right of it', () => {
  const { panels, face, lights } = buildScreens([
    { line: [[0, 0], [14, 0]], up: [5, 13], y: 2, out: 0.5 }, // prettier-ignore
  ]);
  assert.equal(panels.length, 1);
  near(panels[0].width, 14);
  near(panels[0].height, 8);
  assert.equal(face.index.length, 6);
  const heights = face.position.filter((_, i) => i % 3 === 1);
  near(Math.min(...heights), 7);
  near(Math.max(...heights), 15);
  near(face.position[2], 0.5);
  near(face.normal[2], 1);
  // what is broad lights its surroundings as several, which make it up together
  assert.equal(lights.length, 2);
  near(lights.reduce((sum, { along }) => sum + 2 * Math.hypot(...along), 0), 14); // prettier-ignore
});

test('one goes round a corner in one picture, and a drum bends without a fold in its light', () => {
  const folded = buildScreens([{ line: [[0, -8], [0, 0], [14, 0]], up: [5, 18], out: 0 }]), // prettier-ignore
    round = buildScreens([{ line: arcLine([0, 0], 9, 0.2, Math.PI - 0.2), up: [10, 40], out: 0 }]);
  assert.equal(folded.panels.length, 1);
  near(folded.panels[0].width, 22);
  assert.equal(folded.face.index.length, 12);
  for (let i = 0; i < round.face.position.length; i += 3) {
    const [x, , z] = round.face.position.subarray(i, i + 3),
      [nx, , nz] = round.face.normal.subarray(i, i + 3);
    near(Math.hypot(x, z), 9);
    assert.ok((x * nx + z * nz) / 9 > 0.98);
  }
});

test('several share a front by the metres each covers, from its start or its end', () => {
  const line = [[0, 0], [30, 0]], // prettier-ignore
    of = span => buildScreens([{ line, span, up: [4, 8] }]),
    reach = ({ face }) => [Math.min, Math.max].map(end => end(...face.position.filter((_, i) => i % 3 === 0)));
  assert.deepEqual(reach(of([2, 12])).map(Math.round), [2, 12]);
  assert.deepEqual(reach(of([-10, -1])).map(Math.round), [20, 29]);
  assert.throws(() => of([12, 12.1]), /no room/);
});

test('a wall of boards has a picture to each, with steel round them where it is asked for', () => {
  const faces = new CityFaces(),
    row = { line: [[0, 0], [40, 0]], up: [4.5, 17], cells: [4, 2], gap: 0.4 }, // prettier-ignore
    { panels } = buildScreens([row], { faces });
  assert.equal(panels.length, 8);
  near(panels[7].width, (40 - 1.2) / 4);
  assert.equal(panels[7].cell, 7);
  const framed = faces.faces,
    open = new CityFaces();
  buildScreens([{ ...row, lattice: 0 }], { faces: open });
  assert.ok(open.faces > framed);
});

const sidesOf = (line, up = [5, 15]) => buildScreens([{ line, up, out: 0 }]).panels[0],
  breadths = ({ stages }) => stages.map(({ from, to }) => Math.round(to - from));

test('each side of a folded screen has a stretch of its own, one too narrow goes with its neighbour', () => {
  const flat = sidesOf([[0, 0], [14, 0]]), // prettier-ignore
    folded = sidesOf([[0, -8], [0, 0], [14, 0]]), // prettier-ignore
    returned = sidesOf([[0, -1], [0, 0], [14, 0]]); // prettier-ignore
  assert.deepEqual([breadths(flat), flat.flat, flat.times], [[14], [0, 14], 1]);
  assert.deepEqual([breadths(folded), folded.stages.map(({ until }) => until)], [[8, 14], [8, 22]]); // prettier-ignore
  assert.deepEqual(folded.flat, [8, 22]);
  assert.deepEqual([breadths(returned), returned.stages[0].until], [[14], 15]);
  // the stretch itself stays on its side: no name is laid over the fold
  near(returned.stages[0].from, 1);
});

test('no more than three sides have a picture of their own, and together they are the whole screen', () => {
  const many = sidesOf([[0, -9], [0, 0], [12, 0], [12, -10], [24, -10], [24, -18]]), // prettier-ignore
    ends = many.stages.map(({ until }) => until);
  assert.equal(many.stages.length, 3);
  assert.deepEqual(
    ends,
    [...ends].sort((a, b) => a - b),
  );
  near(ends.at(-1), many.width);
  many.stages.forEach(({ from, to, until }, i) => assert.ok(from >= (ends[i - 1] ?? 0) - 0.01 && to <= until + 0.01));
});

test('a drum shows its picture over and over, each time as broad as can be seen from one place', () => {
  const drum = sidesOf(arcLine([0, 0], 9, 0, Math.PI * 2), [10, 40]);
  assert.ok(drum.times >= 3);
  assert.equal(drum.stages.length, 1);
  near(drum.flat[1] - drum.flat[0], drum.width / drum.times);
});

test('a side that bulges between flat ones bears no name, one that is all there is does', () => {
  const bulge = arcLine([0, 0], 8, Math.PI * 0.25, Math.PI * 0.75),
    edge = bulge[0][1],
    between = sidesOf([[-20, edge], ...bulge, [20, edge]]), // prettier-ignore
    bent = sidesOf(bulge);
  assert.deepEqual(
    between.stages.map(stage => stage.bent),
    [false, true, false],
  );
  assert.ok(bent.stages.every(stage => !stage.bent));
});

test("at a fold no end of one side lies in the plane of the next side's picture", () => {
  const faces = new CityFaces(),
    { face } = buildScreens([{ line: [[0, -8], [0, 0], [14, 0]], up: [5, 18] }], { faces }), // prettier-ignore
    finder = createPlaneFinder();
  finder.add({ name: 'picture', look: 1, position: face.position, index: face.index });
  for (const body of bodiesOfFaces(faces, 'frame')) finder.add(body);
  assert.deepEqual(
    finder.find().filter(({ area }) => area > 0.05),
    [],
  );
});
