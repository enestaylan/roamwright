import assert from 'node:assert/strict';
import test from 'node:test';
import { createDitchedGround } from '../geometry/land/land-ditches.js';
import { createEarthworks, EARTHWORK_SHAPE } from '../geometry/land/land-earthworks.js';
import { createMoundFaces } from '../geometry/land/land-mound-faces.js';
import { gridTriangleHeight } from '../geometry/land/grid-sample.js';
import { createNoise } from '../math/numbers/noise.js';
import { createHash } from '../math/numbers/random.js';

const { fbm, vnoise } = createNoise(7);
const hash2 = createHash(7);
const PLAIN = 20; // the level ground every earthwork here is laid over
const base = () => PLAIN;
const land = {
  mounds: [
    { kind: 'tel', x: 0, z: 0, r: 120, h: 18, cliff: 0 },
    { kind: 'barrow', x: 600, z: 0, r: 40, h: 9 },
  ],
  hollows: [{ x: -600, z: 0, rx: 150, rz: 120, floor: -10, benches: 3, bench: 8, inner: 0.4 }],
  roads: [
    {
      pts: [
        [-400, 500],
        [0, 500],
        [400, 500],
      ],
      w: 8,
      bank: 2,
      ditch: 1.2,
      dyke: 1,
    },
    {
      pts: [
        [0, 900],
        [300, 900],
      ],
      w: 5,
    },
  ],
};
function laidOut(shape) {
  const earthworks = createEarthworks({ fbm, vnoise, shape });
  earthworks.layOut(land, base);
  return earthworks;
}
// A sheet of level ground with the earthworks baked on it, a point every 6 m.
function bakedSheet(earthworks) {
  const stride = 241,
    sheet = { x0: -720, z0: -200, spacing: 6, stride, rows: stride, heights: new Float32Array(stride * stride) };
  for (let j = 0; j < stride; j++)
    for (let i = 0; i < stride; i++) sheet.heights[j * stride + i] = earthworks.heightAt(sheet.x0 + i * 6, sheet.z0 + j * 6, PLAIN);
  return sheet;
}

test('a tel has a level top, a barrow a rounded head, and the plain beyond them is left as it was', () => {
  const e = laidOut();
  assert.equal(e.mounds()[0].top, PLAIN + 18);
  const onTop = e.heightAt(-30, 10, PLAIN);
  assert.ok(Math.abs(onTop - (PLAIN + 18)) < 1, `a tel's top is level but for its weathering (${onTop})`);
  assert.ok(e.work.tel > 0.99 && e.work.bare > 0.99);
  assert.equal(e.heightAt(-30, 170, PLAIN), PLAIN);
  assert.deepEqual({ ...e.work }, { paved: 0, turf: 0, bare: 0, tel: 0, cut: 0, ditch: 0 });
  const head = e.heightAt(600, 0, PLAIN);
  assert.ok(head > PLAIN + 8 && head <= PLAIN + 9);
  assert.ok(e.work.turf > 0.7);
  assert.equal(e.heightAt(600, 60, PLAIN), PLAIN);
});

test('a turfed tel is grassed over its top and flanks, not blown bare', () => {
  const e = createEarthworks({ fbm, vnoise });
  e.layOut({ ...land, mounds: [{ kind: 'tel', x: 0, z: 0, r: 120, h: 18, turfed: true }] }, base);
  e.heightAt(-30, 10, PLAIN);
  assert.ok(e.work.turf > 0.95 && e.work.bare === 0, `turf ${e.work.turf}, bare ${e.work.bare}`);
});

test("a tel's cliff side is steeper than its other flanks", () => {
  const e = laidOut(),
    [tel] = e.mounds();
  assert.equal(e.onCliff(tel, 1, 0), 1);
  assert.equal(e.onCliff(tel, -1, 0), 0);
  assert.equal(e.onCliff({ ...tel, cliff: undefined }, 1, 0), 0);
  // a tel's reach wanders by some metres, so its brow is looked for: the most the ground falls over any 7 m out from its middle
  const steepest = (dx, dz) => {
    let most = 0;
    for (let d = 60; d < 150; d += 0.5)
      most = Math.max(most, e.telHeight(tel, dx * d, dz * d, d, PLAIN) - e.telHeight(tel, dx * (d + 7), dz * (d + 7), d + 7, PLAIN));
    return most;
  };
  assert.ok(steepest(1, 0) > 12, 'most of its height falls at the cliff');
  assert.ok(steepest(1, 0) > 2 * steepest(-1, 0), 'the cliff is far steeper than the gullied flank');
  assert.ok(e.heap.share >= e.heap.rise);
});

test('a banked road has a paved crown, a ditch dug under the plain and a dyke raised over it', () => {
  const e = laidOut(),
    [bank] = e.ditchedBanks(),
    [floor, , dyke, outer, plain] = bank.at;
  assert.equal(e.ditchedBanks().length, 1, 'a road with no bank is not laid out');
  assert.equal(e.heightAt(0, 500, PLAIN), PLAIN + 2);
  assert.equal(e.work.paved, 1);
  assert.ok(e.onRoadPaving(0, 503) && !e.onRoadPaving(0, 510));
  assert.equal(e.heightAt(0, 500 + floor + 1, PLAIN), PLAIN - 1.2);
  assert.equal(e.work.ditch, 1);
  assert.equal(e.heightAt(0, 500 + (dyke + outer) / 2, PLAIN), PLAIN + 1);
  assert.equal(e.heightAt(0, 500 + plain + 2, PLAIN), PLAIN);
  assert.equal(e.dykeMiddle(land.roads[0]), (dyke + outer) / 2);
  assert.equal(e.dykeMiddle(land.roads[1]), null);
  // at its ends the bank has sunk to the ground and no ditch is dug
  assert.ok(Math.abs(e.heightAt(-398, 500, PLAIN) - PLAIN) < 0.05);
  assert.ok(Math.abs(e.heightAt(-398, 500 + floor + 1, PLAIN) - e.bankHeight(bank, 2 / bank.step, floor + 1, PLAIN)) < 1e-9);
  assert.ok(e.heightAt(-398, 500 + floor + 1, PLAIN) > PLAIN - 0.1, 'no ditch is dug there');
});

test('the works of a road reach to the foot of its bank or of its dyke, and the ground is as it was past it', () => {
  const e = createEarthworks({ fbm, vnoise }),
    roads = [{ w: 9, bank: 2, ditch: 1.4 }, { w: 9, bank: 2 }].map((road, i) => ({ ...road, pts: [[-400, i * 500], [400, i * 500]] })); // prettier-ignore
  e.layOut({ roads }, () => PLAIN);
  roads.forEach((road, i) => {
    const out = e.roadworks(road);
    assert.ok(Math.abs(e.heightAt(0, i * 500 + out, 40) - 40) < 1e-9, 'worn or not, what lies past the works is left');
    assert.ok(Math.abs(e.heightAt(0, i * 500 + out - 3, 40) - 40) > 0.1);
  });
  assert.equal(e.roadworks({ w: 5 }), 2.5, 'a road with no bank is its paving alone');
});

test('a pit is cut in benches down to a level floor and never raises the ground round it', () => {
  const e = laidOut(),
    [pit] = land.hollows;
  assert.ok(Math.abs(e.heightAt(-600, 0, PLAIN) - pit.floor) < 0.5);
  assert.equal(e.work.cut, 1);
  // out from its middle: the floor and the tops of its three benches each lie level for a stretch, and then the ground
  const onLevel = [0, 0, 0, 0];
  for (let x = -600; x < -430; x += 0.5) {
    const h = e.heightAt(x, 0, PLAIN);
    assert.ok(h <= PLAIN, 'a pit only lowers the ground');
    for (let k = 0; k < 4; k++) if (Math.abs(h - (pit.floor + k * pit.bench)) < 0.5) onLevel[k]++;
  }
  assert.ok(
    onLevel.every(count => count > 6),
    `the floor and each bench's top: ${onLevel}`,
  );
  assert.equal(e.heightAt(-600, 400, PLAIN), PLAIN);
});

test('the shape is a parameter, and the same inputs give the same ground', () => {
  const a = laidOut(),
    b = laidOut(),
    taller = laidOut({ bankShoulder: EARTHWORK_SHAPE.bankShoulder + 3 });
  for (const [x, z] of [
    [5, 507],
    [110, 20],
    [-520, 30],
    [612, 9],
  ])
    assert.equal(a.heightAt(x, z, PLAIN), b.heightAt(x, z, PLAIN));
  assert.equal(a.heightAt(5, 507.5, PLAIN) < PLAIN + 2, true);
  assert.equal(taller.heightAt(5, 507.5, PLAIN), PLAIN + 2);
});

test('the finer ground beside a ditched road holds the ditch the mesh rounds off', () => {
  const e = laidOut(),
    ditched = createDitchedGround({ earthworks: e });
  assert.equal(ditched.sunkAt(0), 0);
  assert.deepEqual(ditched.strips(), []);
  const sheet = bakedSheet(e);
  ditched.layOver(sheet);
  const [bank] = e.ditchedBanks(),
    at = (x, z) => Math.round((z - sheet.z0) / 6) * sheet.stride + Math.round((x - sheet.x0) / 6);
  assert.equal(ditched.sunkAt(at(0, 500 + bank.at[0] + 1)), 2.5, 'the mesh is drawn sunk under the ditch');
  assert.equal(ditched.sunkAt(at(0, 500)), 2.5, "and under the bank's top, whose triangles reach down into the ditch");
  assert.equal(ditched.sunkAt(at(0, 0)), 0);
  assert.equal(ditched.relief(0, 0), 0);
  // what stands in the ditch stands on its floor, not on the mesh's triangles over it
  const x = 3,
    z = 500 + bank.at[0] + 1.5,
    stood = gridTriangleHeight(sheet, sheet.heights, x, z) + ditched.relief(x, z);
  assert.ok(Math.abs(stood - (PLAIN - 1.2)) < 1e-4, `${stood}`);

  // the bank's top is level from its middle to its brink, though a point of the mesh beside it lies in the ditch
  for (let across = -bank.top; across <= bank.top; across += 0.5)
    for (let along = -20; along <= 20; along += 1.7) {
      const top = gridTriangleHeight(sheet, sheet.heights, along, 500 + across) + ditched.relief(along, 500 + across);
      assert.ok(Math.abs(top - (PLAIN + 2)) < 1e-4, `${along} ${across}: ${top}`);
    }

  const strips = ditched.strips();
  assert.ok(strips.length > 1);
  for (const { near, far } of strips) {
    assert.ok(far.position.length < near.position.length / 3, 'the far version is far lighter');
    for (const part of [near, far]) {
      const count = part.position.length / 3;
      assert.equal(part.normal.length, count * 3);
      assert.equal(part.uv.length, count * 2);
      assert.equal(part.index.length % 3, 0);
      assert.ok(part.index.every(i => i < count));
      for (let v = 0; v < count; v++) {
        assert.ok(Number.isFinite(part.position[v * 3 + 1]));
        assert.ok(Math.abs(Math.hypot(part.normal[v * 3], part.normal[v * 3 + 1], part.normal[v * 3 + 2]) - 1) < 1e-4);
        assert.ok(part.normal[v * 3 + 1] > 0, 'every normal is turned up');
      }
    }
  }
  ditched.forget();
  assert.equal(ditched.sunkAt(at(0, 500 + bank.at[0] + 1)), 0);
});

test("a cliff's face is laid over the mesh, ribbed, and stood on", () => {
  const e = laidOut(),
    faces = createMoundFaces({ vnoise, hash2, earthworks: e }),
    sheet = bakedSheet(e),
    cliffs = faces.cliffMounds();
  assert.equal(cliffs.length, 1, 'only a tel with a cliff side has a face');
  const laid = faces.layFaces(cliffs, sheet);
  assert.equal(laid.length, 1);
  const [face] = laid;
  assert.ok(face.lighter.position.length < face.arrays.position.length / 2);
  for (const arrays of [face.arrays, face.lighter]) {
    const count = arrays.position.length / 3;
    assert.ok(arrays.index.every(i => i < count));
    assert.ok(arrays.box[0] < arrays.box[2] && arrays.box[1] < arrays.box[3]);
    for (let v = 0; v < count; v++) assert.ok(Number.isFinite(arrays.position[v * 3 + 1]));
  }
  assert.equal(faces.heightAt(110, 0), -Infinity, 'nothing is stood on until the faces are adopted');
  // what a worker laid comes back as a copy
  faces.adopt(structuredClone(laid));
  assert.equal(faces.faces.length, 1);
  const mesh = gridTriangleHeight(sheet, sheet.heights, 110, 0);
  assert.ok(faces.heightAt(110, 0) >= mesh - 0.11, 'the face lies on the mesh or over it');
  let over = 0;
  for (let d = 100; d < 122; d += 0.5) over = Math.max(over, faces.heightAt(d, 4) - gridTriangleHeight(sheet, sheet.heights, d, 4));
  assert.ok(over > 0.5, `ribs and the sharp brow stand over the mesh (${over})`);
  assert.equal(faces.heightAt(-110, 0), -Infinity, 'no face on the side that is no cliff');
  assert.equal(faces.heightAt(600, 0), -Infinity);
  assert.equal(faces.heightAt(NaN, 0), -Infinity, 'a place that is not a number lies on no face');
  assert.equal(faces.heightAt(110, NaN), -Infinity);
  faces.forget();
  assert.equal(faces.faces.length, 0);
});

test('the faces laid on a mound are told once they are adopted', async () => {
  const e = laidOut(),
    faces = createMoundFaces({ vnoise, hash2, earthworks: e }),
    laid = faces.layFaces(faces.cliffMounds(), bakedSheet(e));
  let adopt;
  faces.layingFaces(new Promise(resolve => (adopt = resolve)));
  const asked = faces.facesOf({ x: 0, z: 0 });
  faces.adopt(laid);
  adopt();
  assert.equal((await asked).length, 1);
  assert.equal((await faces.facesOf({ x: 600, z: 0 })).length, 0);
});

test('a ditched bank with no dyke beyond its ditches gives finite ground across it', () => {
  const earthworks = createEarthworks({ fbm, vnoise });
  earthworks.layOut(
    {
      roads: [
        {
          pts: [
            [-300, 0],
            [300, 0],
          ],
          w: 8,
          bank: 2,
          ditch: 1.2,
        },
      ],
    },
    base,
  );
  for (let z = -40; z <= 40; z += 2) {
    const y = earthworks.heightAt(0, z, PLAIN);
    assert.ok(Number.isFinite(y), `ground at ${z} m from the road's middle is ${y}`);
  }
});

test('a ravine hollow carves a sunken floor below the plain with sloped mouth and blind headwall', () => {
  const earthworks = createEarthworks({ fbm, vnoise });
  earthworks.layOut(
    {
      roads: [],
      hollows: [
        {
          line: [
            [0, 120],
            [0, 0],
            [0, -120],
          ],
          half: 5,
          wall: 10,
          depth: 8,
          mouth: 60,
          headwall: 12,
        },
      ],
    },
    base,
  );
  const floor = earthworks.heightAt(0, 0, PLAIN);
  const mouthStart = earthworks.heightAt(0, 120, PLAIN);
  const mouthMid = earthworks.heightAt(0, 90, PLAIN);
  const headEnd = earthworks.heightAt(0, -120, PLAIN);
  const outside = earthworks.heightAt(30, 0, PLAIN);
  assert.ok(floor < PLAIN - 7.5, `ravine floor lies below plain (${floor} vs ${PLAIN})`);
  assert.equal(mouthStart, PLAIN, 'mouth start meets the plain');
  assert.ok(mouthMid < PLAIN - 2 && mouthMid > floor + 2, 'mouth slopes smoothly into the ravine');
  assert.equal(headEnd, PLAIN, 'blind headwall closes back to the plain');
  assert.equal(outside, PLAIN, 'plain beyond the ravine walls is untouched');
  earthworks.heightAt(9, 0, PLAIN);
  assert.ok(earthworks.work.cut > 0.1 && earthworks.work.bare > 0.1, 'walls and rim expose weathered rock');
});
