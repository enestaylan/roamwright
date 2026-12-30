import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces, SURFACE, SURFACES } from '../geometry/builder/city-surface.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildingSolids } from '../geometry/premises/building-solids.js';
import { buildFoldedRoof } from '../geometry/premises/folded-roof.js';

const outline = [[0, 0], [0, 30], [18, 30], [18, 0]], // prettier-ignore
  roof = { outline, y: 7, ridge: [[9, 0], [9, 30]], slope: 0.1, eave: [1.5, 0.8, 1.2, 0.8], thick: 0.3 }; // prettier-ignore

// Every face with its stuff, its corners and which way it looks by the order of them.
function facesOf(faces) {
  const { position, normal, kind } = faces.parts(),
    list = [];
  for (let i = 0; i < position.length / 3; i += 4)
    list.push({
      kind: kind[i * 4] % SURFACES,
      corners: [0, 1, 2, 3].map(k => [...position.slice((i + k) * 3, (i + k) * 3 + 3)]),
      looks: [...normal.slice(i * 4, i * 4 + 3)].map(value => value / 127),
    });
  return list;
}
const area = ([[ax, , az], [bx, , bz], [cx, , cz], [dx, , dz]]) =>
  (Math.abs((bx - ax) * (cz - az) - (cx - ax) * (bz - az)) + Math.abs((cx - bx) * (dz - bz) - (dx - bx) * (cz - bz))) / 2;

test('a folded sheet leaves the flat slab over the hall', () => {
  const hall = readBuilding({
      name: 'Hall',
      outline,
      roof: { kind: 'folded', ridge: roof.ridge, slope: roof.slope },
      storeys: [{ height: 7, rooms: { name: 'hall', doors: [{ at: [9, 0] }] } }],
    }),
    upper = buildingSolids(hall).filter(({ floor, y1 }) => floor && y1 > 0);
  assert.equal(hall.roof.hasPitches, false);
  assert.ok(upper.length && upper.every(({ y1 }) => y1 === 7));
});

test('a folded roof falls from its ridge to eaves as deep as told', () => {
  const faces = new CityFaces(),
    { heightAt } = buildFoldedRoof(faces, roof),
    sheet = facesOf(faces).filter(({ kind, looks }) => kind === SURFACE.seamed && looks[1] > 0);
  assert.ok(Math.abs(heightAt(9, 12) - 8.2) < 1e-9 && Math.abs(heightAt(0, 5) - 7.3) < 1e-9);
  for (const { corners, looks } of sheet)
    assert.ok(corners.reduce((sum, [x]) => sum + x - 9, 0) * looks[0] > 0, 'each side looks its own way');
  for (const { corners } of sheet) for (const [x, y, z] of corners) assert.ok(Math.abs(y - heightAt(x, z)) < 1e-5);
  const all = sheet.flatMap(({ corners }) => corners);
  assert.deepEqual(
    [Math.min, Math.max].map(most => +most(...all.map(([x]) => x)).toFixed(3)),
    [-1.5, 19.2],
  );
  assert.ok(Math.abs(sheet.reduce((sum, { corners }) => sum + area(corners), 0) - 20.7 * 31.6) < 0.05);
});

test('its openings are cut out of the sheet, and dormers and boxes stand on it', () => {
  const whole = new CityFaces(),
    cut = new CityFaces();
  buildFoldedRoof(whole, roof);
  buildFoldedRoof(cut, {
    ...{ ...roof, openings: [[4, 10, 2, 3]] },
    ...{ dormers: [{ at: [4, 20], wide: 3, deep: 1.8, high: 1 }], boxes: [{ at: [13, 24], wide: 2, deep: 1, high: 1.5 }] },
  });
  const flat = faces => facesOf(faces).filter(({ kind, looks, corners }) => kind === SURFACE.seamed && looks[1] > 0.98 && corners.every(([, y]) => y < 8.3)); // prettier-ignore
  const [before, after] = [whole, cut].map(faces => flat(faces).reduce((sum, { corners }) => sum + area(corners), 0));
  assert.ok(Math.abs(before - after - 6) < 0.05, `${before - after} square metres are open`);
  assert.ok(Math.max(...facesOf(cut).flatMap(({ corners }) => corners.map(([, y]) => y))) > 9);
});

test('the eave spans a recessed entrance and the lining meets the wall behind it', () => {
  const plain = new CityFaces(),
    recessed = new CityFaces(),
    openings = [[5, 16, 2, 3]],
    walls = [[0, 0], [0, 12], [3, 12], [3, 18], [0, 18], ...outline.slice(1)]; // prettier-ignore
  buildFoldedRoof(plain, { ...roof, openings });
  // A plan can give its original perimeter in either order. The eave depths follow the cleaned wall order.
  const { heightAt } = buildFoldedRoof(recessed, { ...roof, outline: walls, eaveOutline: [...outline].reverse(), openings });
  const before = facesOf(plain),
    after = facesOf(recessed),
    sheet = face => face.looks[1] > 0,
    lining = list => list.filter(face => face.looks[1] < 0).reduce((sum, face) => sum + area(face.corners), 0);
  assert.deepEqual(after.filter(sheet), before.filter(sheet));
  assert.ok(Math.abs(lining(after) - lining(before) - 3 * 6) < 0.001);
  const back = after.find(({ corners }) => corners.every(([x]) => x === 3) && corners.some(([, y]) => y === roof.y));
  assert.ok(back && Math.abs(Math.max(...back.corners.map(([, y]) => y)) - (heightAt(3, 12) - roof.thick)) < 1e-5);
});
