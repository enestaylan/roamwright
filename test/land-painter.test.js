import assert from 'node:assert/strict';
import test from 'node:test';
import { createLandGrowth } from '../geometry/land/land-growth.js';
import { DRY_LAND_TONES } from '../geometry/land/land-paint-dry.js';
import { createLandPainter } from '../geometry/land/land-painter.js';
import { createLandSite, mostOf, UNFARMED } from '../geometry/land/land-site.js';
import { createNoise } from '../math/numbers/noise.js';

const noise = createNoise(7),
  wood = { x: 0, z: 0, rx: 400, rz: 300 };

// The colour and cover of one inland place, `found` noted of it, in a land.
function painted(land, found = {}, options = {}, height = 40) {
  const site = Object.assign(createLandSite(), { shore: 900 }, found),
    painter = createLandPainter({ noise, site, ...options }),
    sheet = { colors: new Uint8Array(3), cover: new Uint8Array(4) };
  painter.layOut({ waterLevel: 0, ...land });
  painter.paint(sheet, 0, 20, 30, height, 1);
  return { rgb: [...sheet.colors], cover: [...sheet.cover], painter };
}

test('a wood lies whole in its ellipse, not past it, and leaves a hamlet at its edge free', () => {
  const growth = createLandGrowth({ noise: noise.vnoise });
  growth.layOut({});
  assert.equal(growth.cover([wood], 0, 0), 1);
  assert.equal(growth.cover([wood], 900, 0), 0);
  const free = (x, z) => growth.cover([wood], x, z),
    lobe = Array.from({ length: 90 }, (_, k) => [Math.cos(k / 14.3) * 450, Math.sin(k / 14.3) * 340]).find(([x, z]) => free(x, z) > 0.5);
  assert.ok(lobe, 'no lobe of the wood runs past its ellipse');
  growth.layOut({ hamlets: [{ x: lobe[0], z: lobe[1] }] });
  assert.equal(free(...lobe), 0);
});

test('a green land is greener than a dry one, and a wood darker than its meadow', () => {
  const meadow = painted({ climate: 'temperate' }),
    dry = painted({}),
    woods = painted({ climate: 'temperate', forests: [{ ...wood, kind: 'conifer' }] });
  assert.ok(meadow.rgb[1] > meadow.rgb[0]);
  assert.ok(dry.rgb[0] > dry.rgb[1]);
  assert.ok(woods.rgb.every((channel, i) => channel < meadow.rgb[i]));
});

test('sand, a worked field and paving show in the covers', () => {
  assert.ok(painted({}, { sand: 1 }).cover[0] > 250);
  const field = { use: 'grove', tone: 0.5, canal: 0, net: 0 },
    farmed = painted({}, { field: 1, worked: 1 }, { field });
  assert.ok(farmed.cover[1] > 100 && farmed.cover[2] === 0);
  assert.equal(painted({}, { paved: 1 }).painter.townCover(), 1);
  assert.equal(painted({}).painter.townCover(), 0);
});

test("a world's own tones take the place of the engine's", () => {
  const { painter, rgb } = painted({}, { sand: 1 }, { tones: { sand: [20, 200, 20] } });
  assert.deepEqual(painter.tones.sand, [20, 200, 20]);
  assert.equal(painter.tones.plain, DRY_LAND_TONES.plain);
  assert.ok(rgb[1] > rgb[0] + 80);
});

test('steep ground is bare rock, and a high slope of a snowy land keeps none in the wind', () => {
  const site = createLandSite(),
    painter = createLandPainter({ noise, site }),
    stride = 5,
    count = stride * stride,
    sheet = { heights: Float32Array.from({ length: count }, (_, k) => 40 + (k % stride) * 12), spacing: 6, stride, x0: 0, z0: 0 };
  painter.layOut({ waterLevel: 0 });
  Object.assign(sheet, { colors: new Uint8Array(count * 3).fill(220), cover: new Uint8Array(count * 4), tel: new Uint8Array(count) });
  painter.slope(sheet, 12, 2, 0);
  assert.ok(sheet.colors[36] < 180);
  painter.slope(sheet, 11, 0, 0); // its cells fall sheer, whatever the slope that is given
  assert.ok(sheet.colors[33] < 180);
});

test('the record says the most of what is asked of it', () => {
  const site = createLandSite({ ash: 0.2 });
  assert.equal(site.ash, 0.2);
  assert.equal(mostOf(site, UNFARMED), 0);
  site.tel = 0.7;
  assert.equal(mostOf(site, UNFARMED), 0.7);
});
