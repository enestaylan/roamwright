import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { roomOf } from '../geometry/props/spread.js';
import { buildThing, THINGS } from '../geometry/props/thing-kinds.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { researchFittings } from '../geometry/rooms/research-uses.js';
import { furnishRoom } from '../geometry/rooms/room-uses.js';

test('a cylinder fits its wall at both bands and its valve stays on the neck', () => {
  for (const detail of [0, 1, 2])
    for (const high of [1.2, 1.65]) {
      const { body, head, straps } = buildThing(new GB(), 'gasBottle', { detail, high, wide: 0.29, gap: 0.05, reading: 0.2 });
      assert.equal(body.rim.at.elements[13], high);
      assert.equal(head.wheel.at.elements[13], high + 0.14);
      assert.ok(Math.abs(straps.back.at.elements[14] + 0.195) < 1e-6);
    }
});

test('equipment, including the handles and regulator, fits at each distance', () => {
  for (const { thing, told = {}, joint, at } of [
    { thing: 'gasBottle' },
    { thing: 'processTool' },
    { thing: 'inspectionStation' },
    { thing: 'wetBench' },
    { thing: 'socketBench' },
    { thing: 'socketBench', told: { wide: 2.6, deep: 0.9, frame: { sockets: 4 } } },
    { thing: 'kitchenCounter' },
    { thing: 'warningPlate', joint: 'middle' },
    ...researchFittings(),
  ]) {
    const { wide, deep, high, back = deep / 2 } = roomOf(THINGS[thing], told),
      foot = at === 'ceiling' ? -high : joint === 'middle' ? -high / 2 : 0,
      low = [-wide / 2, foot, -back],
      top = [wide / 2, foot + high, deep - back];
    for (const detail of [0, 1, 2]) {
      const into = new GB();
      buildThing(into, thing, { detail, ...told });
      const { position } = into.parts(false);
      assert.ok(position.length > 0);
      for (const [i, v] of position.entries()) {
        const axis = i % 3;
        if (!(v >= low[axis] - 0.003 && v <= top[axis] + 0.003))
          assert.fail(`${thing}, detail ${detail}, axis ${axis}: ${v} outside ${low[axis]} to ${top[axis]}`);
      }
    }
  }
});

test('the rooms of a research building keep their work stations and leave the way in clear', () => {
  for (const [use, needs] of Object.entries({
    cleanRoom: ['inspectionStation', 'microscope', 'wetBench', 'processTool', 'highStool'],
    wetLab: ['gasBottle', 'wetBench', 'microscope'],
    physicsLab: ['socketBench', 'highStool', 'glassCabinet', 'whiteboard'],
    gowningRoom: ['lockers', 'shoeRack', 'coatRail', 'changingBench'],
    kitchenette: ['kitchenCounter', 'teaUrn', 'snackOven', 'refrigerator'],
  })) {
    const wide = use === 'kitchenette' || use === 'gowningRoom' ? 4 : 7,
      deep = wide - 0.5;
    const { placed } = furnishRoom(startRoom(use, { x: 0, z: 0 }), use, { wide, deep, doors: [[0, deep / 2]] });
    for (const thing of needs)
      assert.ok(
        placed.some(row => row.thing === thing),
        `${use} needs ${thing}`,
      );
    for (const { thing, x, z } of placed) assert.ok(Math.abs(x) > 0.45 || z < deep / 2 - 0.8, `${thing} at ${use} door`);
  }
});
