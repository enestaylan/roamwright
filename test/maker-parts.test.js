/** What stands in a workshop of circuits and one of metal: that each is as large as it is told, and that a few words make another thing of it. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import {
  circuitBoard,
  magnifierLamp,
  multicopter,
  smallDrawers,
  solderStation,
  wheeledRobot,
} from '../geometry/props/electronics-parts.js';
import { postGrinder, turningLathe, uprightMill } from '../geometry/props/machine-tool-parts.js';

// What a part comes to: how many faces, and how far it reaches from its joint.
function built(part, told) {
  const into = new GB(),
    joints = part(into, told),
    { position, index } = into.parts(false),
    reach = [0, 1, 2].map(axis => {
      const all = position.filter((_, i) => i % 3 === axis);
      return [Math.min(...all), Math.max(...all)];
    });
  return {
    joints,
    faces: (index ?? position).length / (index ? 3 : 9),
    wide: reach[0][1] - reach[0][0],
    low: reach[1][0],
    high: reach[1][1],
  };
}
const heightOf = ({ at }) => new Vector3().setFromMatrixPosition(at).y;

// each part, three forms of it by words alone, and how wide each should be
const FORMS = [
  [
    circuitBoard,
    [{}, 0.14],
    [{ wide: 0.17, deep: 0.06, wires: 14, color: 0xe9e6dc }, 0.17],
    [{ wide: 0.9, deep: 0.6, chips: 40, wires: 0, foot: 0 }, 0.9],
  ],
  [solderStation, [{}, 0.34], [{ wide: 0.6, high: 0.3 }, 0.6], [{ wide: 0.24, reel: false }, 0.2]],
  [
    smallDrawers,
    [{}, 0.38],
    [{ wide: 1.6, high: 2, rows: 24, across: 12, ajar: 0 }, 1.6],
    [{ wide: 0.2, high: 0.12, rows: 2, across: 3, ajar: 1 }, 0.2],
  ],
  [magnifierLamp, [{}, 0.18], [{ high: 1, reach: 0.9, lens: 0.3 }, 0.33], [{ high: 0.2, reach: 0.12, lens: 0.06, foot: 0.05 }, 0.09]],
  [
    wheeledRobot,
    [{}, 0.24],
    [{ wheels: 2, mast: 0, wide: 0.14, deep: 0.16 }, 0.14],
    [{ wheels: 6, wide: 1.2, deep: 1.8, wheel: 0.4, mast: 1.1 }, 1.2],
  ],
  [multicopter, [{}, 0.6], [{ rotors: 6, wide: 0.9, blade: 0.3 }, 1.15], [{ rotors: 3, wide: 0.12, blade: 0.05, high: 0.05 }, 0.14]],
  [turningLathe, [{}, 1.7], [{ wide: 4, high: 1.5, guard: false, carriage: 0.1 }, 4], [{ wide: 0.8, high: 0.6, deep: 0.35 }, 0.8]],
  [
    uprightMill,
    [{}, 1.14],
    [{ high: 3, wide: 1.4, deep: 1.8, table: 2.4 }, 2.5],
    [{ high: 1, wide: 0.3, deep: 0.45, table: 0.4, raised: 0 }, 0.5],
  ],
  [postGrinder, [{}, 0.5], [{ high: 0.25, wide: 0.4, wheel: 0.15 }, 0.38], [{ wide: 1.2, wheel: 0.6, high: 1 }, 1.1]],
];

for (const [part, ...forms] of FORMS)
  test(`${part.partName ?? part.name}: three forms by words alone, each as wide as told and lighter from afar`, () => {
    for (const [told, wide] of forms) {
      const near = built(part, told),
        off = Math.abs(near.wide - wide);
      assert.ok(off < 0.04 + wide * 0.16, `${JSON.stringify(told)}: ${near.wide.toFixed(2)} m wide`);
      assert.ok(near.low > -0.02, `it stands ${near.low} m under its foot`);
      const [mid, far] = [1, 2].map(detail => built(part, { ...told, detail }).faces);
      assert.ok(near.faces > mid && mid > far && far > 0, `${near.faces}, ${mid}, ${far} faces`);
      for (const joint of Object.values(near.joints)) assert.ok(heightOf(joint) > 0 && heightOf(joint) <= near.high + 0.01);
    }
  });

test('the knee of a mill lifts its table, and the carriage of a lathe bears its bar to where it stands', () => {
  const [low, up] = [0, 1].map(raised => heightOf(uprightMill(new GB(), { raised }).table));
  assert.ok(up - low > 0.15);
  const [head, tail] = [0, 1].map(carriage => new Vector3().setFromMatrixPosition(turningLathe(new GB(), { carriage }).work.at).x);
  assert.ok(tail - head > 0.2);
});
