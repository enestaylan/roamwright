import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createOpenCountry, layOpenCountry } from '../geometry/land/open-country.js';
import { createWildCountry } from '../geometry/land/wild-country.js';
import { createIrrigatedFields, IRRIGATED_FIELDS } from '../geometry/plants/irrigated-fields.js';
import { colourOpenCountry, sheetSlope } from '../geometry/land/open-country-colour.js';
import { createFieldHedges } from '../geometry/land/field-hedges.js';
import { wildCountryDrawnGLSL, wildCountryGLSL, wildCountryMapGLSL } from '../rendering/land/wild-country-surface.js';
import { createNoise } from '../math/numbers/noise.js';
import { createHash } from '../math/numbers/random.js';

const noise = createNoise(13),
  { vnoise, fbm } = noise,
  stride = 129,
  spacing = 24,
  grid = { x0: 0, z0: 0, spacing, stride };
// a land of hills and hollows 800 m across, with a road down its middle
const heightAt = (x, z) => 30 + 18 * Math.sin(x / 127) * Math.sin(z / 127);
const heights = Float32Array.from({ length: stride * stride }, (_, k) =>
  heightAt((k % stride) * spacing, Math.floor(k / stride) * spacing),
);
const road = x => Math.abs(x - 1536) < 40;
const lay = look => layOpenCountry({ grid, heights, noise: vnoise, look, free: (_, x) => (road(x) ? 0 : 1) });

describe('layOpenCountry', () => {
  const country = lay({ woods: 0.15 }),
    { at } = createOpenCountry({ country, noise: vnoise }),
    here = { wood: 0, lush: 0 },
    seen = [];
  for (let z = 60; z < 3000; z += 13) for (let x = 60; x < 3000; x += 13) seen.push([x, z, ...Object.values(at(x, z, here))]);

  it('gives the same land for the same place', () => {
    assert.deepEqual(lay({ woods: 0.15 }).plan, country.plan);
  });
  it('woods about the share it is asked for, and none where there is to be none', () => {
    const share = seen.filter(([, , wood]) => wood > 0.5).length / seen.length;
    assert.ok(share > 0.08 && share < 0.22, `${share} of the land is wooded`);
    const bare = createOpenCountry({ country: lay({ woods: 0 }), noise: vnoise });
    const few = seen.filter(([x, z]) => bare.at(x, z, here).wood > 0.5).length / seen.length;
    assert.ok(few < 0.01, `${few} of a woodless land is wooded`);
  });
  it('keeps every wood off the ground that is not free', () => {
    for (const [x, z, wood] of seen) if (Math.abs(x - 1536) < 20) assert.equal(wood, 0, `a wood on the road at ${x}, ${z}`);
  });
  it('has its woods lower, and its lush ground lower, than the rest', () => {
    const mean = list => list.reduce((sum, [x, z]) => sum + heightAt(x, z), 0) / list.length;
    assert.ok(mean(seen.filter(s => s[2] > 0.5)) < mean(seen.filter(s => s[2] === 0)) - 3);
    assert.ok(mean(seen.filter(s => s[3] > 0.2)) < mean(seen.filter(s => s[3] < -0.2)) - 5);
  });
});

describe('createWildCountry', () => {
  const country = createWildCountry({ noise, look: { woods: 0.2 } }),
    here = { wood: 0, lush: 0 };
  it('woods about the share it is asked for, less where the ground is barer', () => {
    let wooded = 0,
      barer = 0,
      all = 0;
    for (let z = -9000; z < 9000; z += 190)
      for (let x = -9000; x < 9000; x += 190) {
        all++;
        if (country.at(x, z, here).wood > 0.5) wooded++;
        if (country.at(x, z, here, 0.7).wood > 0.5) barer++;
      }
    assert.ok(wooded / all > 0.14 && wooded / all < 0.26, `${wooded / all}`);
    assert.ok(barer < wooded * 0.6);
  });
  it('is drawn by the shader from the numbers the page has', () => {
    const tones = { lush: [70, 90, 50], dry: [140, 130, 90], floor: [40, 60, 40], strength: 0.6 },
      laid = { country, worldSeed: 13, map: { centre: [40, 60], reach: 4000 } },
      wild = wildCountryGLSL({ ...laid, tones }),
      farmed = wildCountryGLSL({ ...laid, tones, farms: {} }),
      map = wildCountryMapGLSL(laid),
      farmedMap = wildCountryMapGLSL({ ...laid, farms: {} }),
      drawn = wildCountryDrawnGLSL({ ...laid, tones, farms: {} });
    assert.ok(map.includes(`- ${country.least}`));
    assert.ok(map.includes('#ifndef WORLD_NOISE') && wild.includes('#ifndef WORLD_NOISE'));
    assert.ok(!wild.includes('strips') && farmed.includes('strips'));
    assert.ok(map.includes('farmed = 0.0') && !farmedMap.includes('farmed = 0.0'));
    assert.ok(!/NaN|undefined/.test(wild + farmed + map + farmedMap + drawn));
    assert.ok(drawn.includes(farmed)); // the far country is the near one, seen from further off
  });
});

describe("a farm's edge and its hedges", () => {
  const fields = createIrrigatedFields({ noise: vnoise, hash: createHash(13) });
  it('asks a parcel at one place, whichever of its points is asked', () => {
    const middles = new Map(),
      out = [0, 0];
    for (let z = 9000; z < 9400; z += 7)
      for (let x = 9000; x < 9400; x += 7) {
        const { id, row } = fields.fieldsAt(x, z, [], Infinity, true);
        fields.parcelMiddle(x, z, out);
        const key = `${id} ${row}`,
          first = middles.get(key) ?? middles.set(key, [...out]).get(key);
        assert.ok(Math.hypot(first[0] - out[0], first[1] - out[1]) < 4 * IRRIGATED_FIELDS.bend[0], `parcel ${key}`);
      }
    assert.ok(middles.size > 60);
  });
  it('plants its hedges on the headlands, the same from either side', () => {
    const spot = [0, 0],
      seen = [];
    for (let z = 9000; z < 9400; z += 12)
      for (let x = 9000; x < 9400; x += 12) {
        fields.fieldsAt(x, z, [], Infinity, true);
        fields.hedgePoints(5, (a, b) => seen.push([...fields.planToLand(a, b, x, z, spot)]));
      }
    assert.ok(seen.length > 100);
    for (const [x, z] of seen)
      assert.ok(fields.fieldsAt(x, z, [], Infinity, true).water < 0.6, `a hedge ${fields.field.water} m off its headland`);
  });
});

describe('what the open country lays on a land', () => {
  it('colours lush and parched ground and the floor of a wood, and leaves alone what is not its own', () => {
    const colors = new Uint8Array(9 * 3).fill(120),
      sheet = { heights: Float32Array.from({ length: 9 }, (_, k) => (k % 3) * 2), colors, stride: 3, spacing: 4, x0: 0, z0: 0 },
      tones = { lush: [72, 94, 48], dry: [146, 134, 86], floor: [40, 60, 40], strength: 1 },
      at = (x, z, out) => Object.assign(out, { wood: z === 8 ? 1 : 0, lush: x < 6 ? 1 : -1 });
    colourOpenCountry({ sheet, tones, at, own: k => (k === 0 ? 0 : 1), shade: 1 });
    const seen = k => [...colors.subarray(k * 3, k * 3 + 3)];
    assert.deepEqual([0, 1, 2, 6].map(seen), [[120, 120, 120], tones.lush, tones.dry, tones.floor]);
    assert.ok(Math.abs(sheetSlope(sheet, 4) - 0.5) < 1e-9);
  });
  it('plants one hedge across the border of two squares', () => {
    const hash = createHash(13),
      fields = createIrrigatedFields({ noise: vnoise, hash }),
      plant = createFieldHedges({ fields, parcelAt: (x, z) => fields.fieldsAt(x, z, [], Infinity, true), hash }),
      planted = square => {
        const all = [];
        plant(square, (kind, x, z) => all.push(`${kind} ${x.toFixed(3)} ${z.toFixed(3)}`));
        return all.sort();
      },
      whole = planted([9000, 9200, 9000, 9200]);
    assert.ok(whole.length > 50 && new Set(whole).size === whole.length);
    assert.deepEqual([...planted([9000, 9100, 9000, 9200]), ...planted([9100, 9200, 9000, 9200])].sort(), whole);
  });
});
