import assert from 'node:assert/strict';
import test from 'node:test';
import { createIrrigatedFields } from '../geometry/plants/irrigated-fields.js';
import { createFarmPlots } from '../geometry/land/farm-plots.js';
import { createLandSite } from '../geometry/land/land-site.js';
import { createHeldSwells, createLandSwells } from '../geometry/land/land-swells.js';
import { createRidgedHollow } from '../geometry/land/ridged-hollow.js';
import { createWorkedGround } from '../geometry/land/worked-ground.js';
import { trailTreads, WORN_TRAIL } from '../geometry/land/worn-trail.js';
import { createTownFray } from '../geometry/towns/town-fray.js';
import { createNoise } from '../math/numbers/noise.js';
import { createHash } from '../math/numbers/random.js';

const noise = createNoise(7),
  { vnoise, fbm } = noise,
  farm = { x: 0, z: 0, rx: 400, rz: 300, yard: 30 },
  square = Array.from({ length: 900 }, (_, k) => [((k % 30) - 15) * 24, (Math.floor(k / 30) - 15) * 18]);

// A land of one farm, or of a whole plain that is watered by a river along x = 0.
function farmed(land, plotsOnly) {
  const site = createLandSite(),
    fields = createIrrigatedFields({ noise: vnoise, hash: createHash(7) }),
    plots = createFarmPlots({ noise: vnoise, parcelMiddle: fields.parcelMiddle }),
    waters = { bankDistance: (x, _z, far) => (Math.abs(x) < far ? Math.abs(x) : Infinity), onDryBank: () => false },
    worked = createWorkedGround({ fields, plots, site, waters });
  plots.layOut(land);
  worked.layOut({ plotsOnly });
  return { site, plots, worked };
}

test("a farm's yard and a hamlet's gardens are left, and its fields thin out past its edge", () => {
  const plots = createFarmPlots({ noise: vnoise });
  assert.equal(plots.clearOfYards(0, 0), 1, 'a land without farms keeps no yard');
  plots.layOut({ farms: [farm], hamlets: [{ x: 200, z: 0, houses: 4 }] });
  assert.equal(plots.farmedAt(10, 0), 0);
  assert.equal(plots.farmedAt(200, 20), 0);
  assert.equal(plots.farmedAt(100, 60), 1);
  assert.equal(plots.within(4000, 0), 0);
});

test('fields keep to the ground a farmer could work', () => {
  const { site, worked } = farmed({ farms: [farm] }, true),
    share = () => square.filter(([x, z]) => worked.workAt(x, z, 900, 0) > 0.5).length / square.length;
  assert.ok(share() > 0.2);
  assert.ok(
    square.every(([x, z]) => worked.workAt(x, z, 20, 0) === 0),
    'none on the shore',
  );
  assert.ok(
    square.every(([x, z]) => worked.workAt(x, z, 900, 20) === 0),
    'none in the hills',
  );
  site.sand = 1;
  assert.ok(
    square.every(([x, z]) => worked.workAt(x, z, 900, 0) === 0),
    'none on sand',
  );
});

test('a parcel is read back from the sheet as it was baked', () => {
  const { site, worked } = farmed({}, false),
    sheet = { x0: -360, z0: -360, spacing: 6, stride: 121, worked: new Uint8Array(121 * 121 * 2) },
    baked = [];
  for (let k = 0; k < 121 * 121; k++) {
    const share = worked.workAt(sheet.x0 + (k % 121) * 6, sheet.z0 + Math.floor(k / 121) * 6, 900, 0);
    worked.write(sheet.worked, k);
    baked.push([share, site.riverD]);
  }
  let same = 0,
    asked = 0;
  for (let j = 10; j < 110; j += 5)
    for (let i = 10; i < 110; i += 5) {
      const share = worked.fieldAt(sheet, sheet.x0 + i * 6, sheet.z0 + j * 6).k;
      asked++;
      if (Math.abs(share - baked[j * 121 + i][0]) < 0.05) same++;
    }
  assert.ok(baked.some(([share]) => share > 0.9));
  assert.ok(same > 0.95 * asked, `${same} of ${asked} read back`);
});

test("a town's bare ground reaches out in tongues and never nearer its walls", () => {
  const wornAbout = createTownFray({ noise: vnoise }),
    worn = square.map(([x, z]) => wornAbout(0.4, x, z));
  assert.ok(worn.every(share => share >= 0.4 && share <= 1));
  assert.ok(Math.max(...worn) - Math.min(...worn) > 0.3);
  assert.equal(wornAbout(0, 5, 5), 0);
  assert.equal(wornAbout(1, 5, 5), 1);
});

test('swells are level about what people built, and as they were far from it', () => {
  const swells = { height: 6 },
    plain = createLandSwells({ noise: fbm, swells }),
    held = createHeldSwells({
      noise: fbm,
      swells,
      holds: [
        [[{ x: 0, z: 0 }], 100],
        [undefined, 40],
      ],
      fade: 50,
    });
  assert.equal(held(60, 40, 2000), 0);
  assert.equal(held(400, 90, 2000), plain(400, 90, 2000));
  assert.ok(Math.abs(held(125, 0, 2000)) < Math.abs(plain(125, 0, 2000)));
});

test('a ridged hollow has its floor, its ridge on one side, and leaves the land beyond it', () => {
  const groundAt = createRidgedHollow({ noise }),
    middle = { x: 500, z: 300 },
    rim = dx => groundAt(middle, middle.x + dx, middle.z, 60);
  assert.ok(Math.abs(rim(0) - 22) < 1e-9);
  assert.ok(rim(-112) > rim(112) + 6);
  assert.equal(rim(300), 60);
});

test("a trail's tread is worked out once, at its widest", () => {
  const trail = { pts: [[0, 0], [200, 30]], w: 2, foot: { seed: 3 } }, // prettier-ignore
    [tread, ...rest] = trailTreads([trail, { pts: trail.pts, w: 8 }]);
  assert.equal(rest.length, 0);
  assert.equal(tread.w, 2 * WORN_TRAIL.width[1]);
  assert.equal(trailTreads([trail])[0], tread);
});
