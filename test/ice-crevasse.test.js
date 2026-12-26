import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../math/numbers/random.js';
import { GB } from '../geometry/builder/builder.js';
import { createIceCliffField } from '../geometry/land/ice-cliff.js';
import { ICE_CREVASSE_DEFAULTS, buildIceCrevasse, crevasseWallSkin } from '../geometry/land/ice-crevasse.js';
import { buildFrozenFigures } from '../geometry/land/ice-shards.js';
import { FROZEN_BEASTS, buildFrozenBeast, buildFrozenHerd } from '../rendering/animals/ice-herds.js';

function assertFinite(gb, label) {
  const parts = gb.parts(false);
  assert.ok(parts.position.length > 0, `${label} emitted vertices`);
  assert.ok(parts.position.every(Number.isFinite), `${label} positions finite`);
  assert.ok(parts.normal.every(Number.isFinite), `${label} normals finite`);
}

test('buildIceCrevasse cuts a banded crevasse through an ice sheet with snow bridges, pillars and decks', () => {
  const into = { solid: new GB(), snow: new GB(), floor: new GB(), pillars: new GB() };
  const res = buildIceCrevasse(into, {
    pts: [
      [-35, -4],
      [-10, 3],
      [15, -3],
      [35, 4],
    ],
    width: 13,
    depth: 16,
    bands: 8,
    bridges: [
      { s: 24, width: 3.6 },
      { s: 48, width: 3.0 },
    ],
    pillars: true,
    pillarCount: 8,
    groundAt: () => 2,
  });

  assert.ok(res.totalLength > 68);
  assert.equal(res.bridges.length, 2);
  assert.equal(res.decks.length, 4, 'two sloped ramp decks per arched snow bridge');
  assertFinite(into.solid, 'crevasse walls');
  assertFinite(into.snow, 'snow bridges');
  assertFinite(into.floor, 'cavern floor');
  assertFinite(into.pillars, 'basal pillars');

  // Verify wall depth spans from floor (~2 - 16) up to top ice sheet (~2)
  const solidParts = into.solid.parts(false);
  let minY = Infinity,
    maxY = -Infinity;
  for (let i = 1; i < solidParts.position.length; i += 3) {
    const y = solidParts.position[i];
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  assert.ok(minY < 2 - 15 && maxY >= 1.5, `crevasse wall spans floor to sheet (${minY}..${maxY})`);

  // Wall skin channels stay inside [0, 1]
  const skin = crevasseWallSkin(12, 0.45, ICE_CREVASSE_DEFAULTS.bands, () => 0.5);
  assert.ok(skin.every(v => v >= 0 && v <= 1));
});

test('beasts caught in ice are the living ones stopped in their stride, or laid on their side', () => {
  const bounds = ({ position }) => {
    const low = [Infinity, Infinity, Infinity],
      high = [-Infinity, -Infinity, -Infinity];
    position.forEach((v, i) => {
      low[i % 3] = Math.min(low[i % 3], v);
      high[i % 3] = Math.max(high[i % 3], v);
    });
    return { low, high };
  };
  const still = { pitch: 0, roll: 0, girth: 1, tone: 1, detail: 0 };
  for (const kind of Object.keys(FROZEN_BEASTS)) {
    const moments = [0, 0.5].map(moment => {
      const gb = new GB();
      buildFrozenBeast(gb, mulberry32(11), { x: 0, y: 2, z: 0, colour: [0.1, 0.14, 0.18], look: { ...still, kind, moment } });
      assertFinite(gb, kind);
      return gb.parts(false);
    });
    const { low } = bounds(moments[0]);
    assert.ok(low[1] > 1.9 && low[1] < 2.35, `${kind}: its hooves are at the ground or a stride's leap over it: ${low[1]}`);
    assert.notDeepEqual(moments[0].position, moments[1].position, `${kind}: another moment is another pose`);
  }
  const down = new GB();
  buildFrozenBeast(down, mulberry32(13), {
    x: 4,
    y: 1,
    z: -2,
    colour: [0.12, 0.14, 0.16],
    look: { ...still, kind: { build: 'cow' }, fallen: true },
  });
  const { low, high } = bounds(down.parts(false));
  assert.ok(Math.abs(low[1] - 1) < 1e-3 && high[1] < 1.9, 'a fallen one lies on its flank');

  const field = createIceCliffField(),
    [one, other] = [new GB(), new GB()];
  for (const gb of [one, other]) buildFrozenFigures(field, gb, { x: 0, z: 0 }, { ground: () => 0, random: mulberry32(7) });
  assert.deepEqual(one.parts(false).position, other.parts(false).position);

  // Crevasse wall herd placement
  const crevasse = buildIceCrevasse({ solid: new GB() }, { bridges: [] });
  const herdWall = new GB();
  const placed = buildFrozenHerd(herdWall, {
    wallSampleAt: crevasse.wallSampleAt,
    s0: 12,
    s1: 54,
    side: 1,
    count: 12,
    kinds: ['deer', 'deer', 'wolf', 'cattle'],
    protrudeShare: 1,
    random: mulberry32(19),
  });
  assert.equal(placed.length, 12);
  assert.ok(
    placed.some(p => p.buried < 0),
    'some foreground beasts partially protrude from the ice face',
  );
  assertFinite(herdWall, 'crevasse entombed herd');
});

test('wall attachments follow the actual triangles on both sides, including the buried foot and sloping rim', () => {
  const solid = new GB();
  const { wallSampleAt } = buildIceCrevasse(
    { solid },
    {
      pts: [
        [0, 0],
        [12, 0],
      ],
      step: 3,
      wallRows: 4,
      sheetCols: 1,
      groundAt: (x, z) => x * 0.22 + z * 0.13,
      bridges: [],
      pillars: false,
    },
  );
  // Centroids are inside opposite triangles, away from grid points. The positive wall
  // runs from sheet to floor, so its first row is the apron and the fractions run down.
  for (const side of [-1, 1]) {
    for (const r of [0, 3]) {
      const row = side < 0 ? r : 4 - r;
      const cell = (side < 0 ? 0 : 4 * 5) + 5 + row;
      for (const tri of [0, 1]) {
        const first = cell * 18 + tri * 9,
          fraction = (r + (side < 0 ? 1 + tri : 2 - tri) / 3) / 4,
          point = wallSampleAt(3 + (2 - tri), side, fraction);
        for (const [axis, value] of [point.x, point.y, point.z].entries()) {
          const j = first + axis;
          const centroid = (solid.p[j] + solid.p[j + 3] + solid.p[j + 6]) / 3;
          assert.ok(Math.abs(value - centroid) < 1e-5, `side ${side}, axis ${axis} at ${value} should meet ${centroid}`);
        }
        assert.equal(point.nz, -side);
      }
    }
  }
});

test('a running animal has a continuous chest, a shaded coat and a bounded static mesh', () => {
  const gb = new GB();
  buildFrozenBeast(gb, mulberry32(42), {
    x: 0,
    y: 0,
    z: 0,
    colour: [0.26, 0.16, 0.12],
    look: { kind: 'deer', pitch: 0, roll: 0, girth: 1, tone: 1, detail: 0 },
  });
  const ribs = [];
  for (let i = 0; i < gb.count; i += 3) if (Math.abs(gb.p[i + 2]) < 0.1) ribs.push(gb.p[i]);
  assert.ok(Math.max(...ribs) - Math.min(...ribs) > 0.38, 'the ribcage has volume between shoulder and rump');
  assert.ok(Math.max(...gb.c) - Math.min(...gb.c) > 0.25, 'a pale throat and dark hooves');
  assert.ok(gb.count / 9 < 1700, 'one deep in the ice is a light mesh');
});

test('clear ice keeps the sampled face over a recessed wall, sealed at the lip and foot', () => {
  for (const side of [-1, 1]) {
    const solid = new GB(),
      pane = new GB();
    const { wallSampleAt } = buildIceCrevasse(
      { solid, pane },
      {
        pts: [
          [0, 0],
          [20, 0],
        ],
        step: 2,
        wallRows: 4,
        paneSide: side,
        paneDepth: 2,
        pillars: false,
      },
    );
    for (const f of [0, 0.5, 1]) {
      const { x, y, z } = wallSampleAt(10, side, f);
      const at = (mesh, depth) => {
        for (let i = 0; i < mesh.count; i += 3)
          if (Math.abs(mesh.p[i] - x) + Math.abs(mesh.p[i + 1] - y) + Math.abs(mesh.p[i + 2] - z - side * depth) < 1e-5) return true;
        return false;
      };
      assert.ok(at(pane, 0));
      assert.ok(at(solid, f === 0.5 ? 2 : 0));
    }
  }
});

test('a basal recess widens only its wall, attachments and floor, leaving the lip in place', () => {
  const build = undercut => {
    const floor = new GB();
    const { wallSampleAt } = buildIceCrevasse(
      { solid: new GB(), floor },
      {
        pts: [
          [0, 0],
          [40, 0],
        ],
        step: 2,
        wallRows: 10,
        pillars: false,
        undercut,
      },
    );
    return { at: (s, side, y) => wallSampleAt(s, side, y).z, edge: Math.max(...floor.parts(false).position.filter((_, i) => i % 3 === 2)) };
  };
  const flat = build(0),
    cove = build((s, side, f) => (s >= 12 && s <= 28 && side === 1 && f < 0.5 ? 18 : 0));
  assert.equal(cove.at(20, 1, 0.2), flat.at(20, 1, 0.2) + 18);
  assert.equal(cove.at(20, 1, 1), flat.at(20, 1, 1));
  assert.equal(cove.at(20, -1, 0.2), flat.at(20, -1, 0.2));
  assert.equal(cove.at(6, 1, 0.2), flat.at(6, 1, 0.2));
  assert.ok(cove.edge > flat.edge + 16);
});

test('a separate apron takes a local skin and meets both rims without reversing its top', () => {
  const sheet = new GB();
  const { wallSampleAt } = buildIceCrevasse(
    { solid: new GB(), sheet },
    {
      pts: [
        [0, 0],
        [40, 0],
      ],
      step: 2,
      pillars: false,
      groundAt: (x, z) => 0.12 * x + 0.06 * z,
      sheetSkin: (x, z) => [0.35, x / 40, z > 0 ? 1 : 0],
    },
  );
  const { position, normal, color } = sheet.parts(false);
  for (const side of [-1, 1]) {
    const { x, y, z } = wallSampleAt(20, side, 1);
    let found = false;
    for (let i = 0; i < position.length; i += 3) {
      assert.ok(normal[i + 1] > 0);
      if (Math.hypot(position[i] - x, position[i + 1] - y, position[i + 2] - z) < 1e-4) {
        assert.equal(color[i + 1], 0.5);
        assert.equal(color[i + 2], side > 0 ? 1 : 0);
        found = true;
      }
    }
    assert.ok(found);
  }
});

test('an apron asked for as rows is handed back, rim to edge on each side, and not built', () => {
  const solid = new GB(),
    sheet = new GB(),
    options = {
      pts: [
        [0, 0],
        [40, 0],
      ],
      step: 2,
      pillars: false,
      sheetReach: 30,
      sheetCols: 6,
      groundAt: (x, z) => 0.1 * x - 0.05 * z,
    };
  const { sheetRows, wallSampleAt } = buildIceCrevasse({ solid, sheet }, { ...options, sheetRows: true });
  assert.equal(sheet.parts(false).position.length, 0, 'the sheet builder is left empty');
  assert.equal(sheetRows.length, 2);
  for (const [k, side] of [-1, 1].entries()) {
    const strip = sheetRows[k];
    assert.equal(strip.length, 21, 'a row at each sample');
    for (const row of strip) {
      assert.equal(row.length, 7, 'the rim and six points out');
      for (const [x, y, z] of row) assert.ok(Math.abs(y - options.groundAt(x, z)) < 0.33, 'on the sheet, give or take its swell');
      assert.ok(Math.abs(row[6][2]) > Math.abs(row[0][2]) + 29, 'running outward from its rim');
    }
    assert.ok(Math.sign(strip[10][0][2]) !== Math.sign(sheetRows[1 - k][10][0][2]), 'one strip either side');
    const rim = wallSampleAt(20, side, 1),
      row = strip[10];
    assert.ok(Math.hypot(row[0][0] - rim.x, row[0][1] - rim.y, row[0][2] - rim.z) < 1e-4, 'meeting the wall at its rim');
  }
  // without it the same apron is built as before, and nothing comes back
  const built = new GB();
  assert.equal(buildIceCrevasse({ solid: new GB(), sheet: built }, options).sheetRows, null);
  assert.ok(built.parts(false).position.length > 0);
});
