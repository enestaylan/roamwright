import assert from 'node:assert/strict';
import test from 'node:test';
import { createTownFields, GeometryBuilder as GB, mulberry32, mudRun, PLANT_NAMES, TOWN_FIELDS_DEFAULTS } from '../index.js';
import { defaultUnitShapes } from '../geometry/builder/primitives.js';

function makeKit() {
  return {
    wall: new GB(),
    plain: new GB(),
    water: new GB(),
    cloth: new GB(),
    stone: new GB(),
    wood: new GB(),
  };
}

test('mudRun builds stepped mud-wall panels along a span', () => {
  const gb = new GB();
  mudRun(gb, mulberry32(11), { x0: -6, z0: 0, x1: 6, z1: 0, height: 1.35, color: [0.5, 0.4, 0.3] });
  const pos = gb.parts().position;
  assert.ok(pos.length > 0, 'adds wall panel geometry');
  assert.equal(pos.length % 3, 0);
  for (let i = 0; i < pos.length; i++) {
    assert.ok(Number.isFinite(pos[i]), 'wall vertices are finite');
  }
});

test('createTownFields builds walled fieldPlot with beds, channels, crops and palm spots', () => {
  const tilledCalls = [];
  const crops = [];
  const { fieldPlot } = createTownFields({
    shapes: defaultUnitShapes(),
    kitTilled: (kit, x, y, z, w, d) => {
      tilledCalls.push({ x, y, z, w, d });
    },
  });

  const kit = makeKit();
  const palms = fieldPlot(kit, mulberry32(42), 20, 16, (kind, col, m) => crops.push({ kind, col, m }));

  assert.ok(kit.wall.parts().position.length > 0, 'mud perimeter walls built');
  assert.ok(kit.cloth.parts().position.length > 0, 'watered soil beds and central channel built');
  assert.ok(tilledCalls.length >= 2, 'each bed invokes kitTilled');
  assert.ok(crops.length > 10, 'plants crop instances along rows');
  assert.ok(
    crops.every(c => PLANT_NAMES.includes(c.kind)),
    'sows plants there are',
  );
  assert.ok(palms.length > 0, 'returns palm coordinates along the walls');
  for (const [x, z] of palms) {
    assert.ok(Math.abs(x) <= 10 && Math.abs(z) <= 8, 'palm coordinates stay inside plot footprint');
  }
});

test('createTownFields builds threshingFloor and near/far thornPen cleanly', () => {
  const { threshingFloor, thornPen } = createTownFields({
    shapes: defaultUnitShapes(),
    earthColor: TOWN_FIELDS_DEFAULTS.earth,
  });

  const kit = makeKit();
  threshingFloor(kit, mulberry32(5), 7.5);
  assert.ok(kit.wall.parts().position.length > 0, 'beaten earth pad built');
  assert.ok(kit.cloth.parts().position.length > 0, 'straw cover and heaps built');
  assert.ok(kit.stone.parts().position.length > 0, 'stone kerb built');
  assert.ok(kit.wood.parts().position.length > 0, 'threshing sled built');

  const sp = { ground: (x, z) => 1.5 + 0.02 * x - 0.01 * z };
  const nearGb = new GB();
  const farGb = new GB();
  thornPen(nearGb, mulberry32(9), sp, 12, -8, false);
  thornPen(farGb, mulberry32(9), sp, 12, -8, true);
  assert.ok(nearGb.parts().position.length > farGb.parts().position.length, 'near thorn pen has richer branch geometry than far');
  assert.ok(farGb.parts().position.length > 0, 'far thorn pen still produces ring geometry');
});
