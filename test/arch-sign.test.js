/** The steel and the letters meet, even in the least fineness. The cut in the badge is open all the way through it. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { piercedBadge } from '../geometry/props/arch-sign.js';
import { MALL } from '../geometry/props/mall-kinds.js';
import { buildThing } from '../geometry/props/thing-kinds.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, `${a} != ${b}`);

test('a steel arch spans both piers and its letters follow the rail', () => {
  for (const options of [
    { wide: 9.6, deep: 0.42, text: 'MARKET', detail: 0 },
    { wide: 6, deep: 0.24, text: 'SOUTH PIER', detail: 1, span: 0.8, badge: { sides: 6 } },
    { wide: 12, deep: 0.56, text: 'İ', detail: 2, bays: 10, badge: { sides: 4 } },
  ]) {
    const metal = new GeometryBuilder(),
      polished = new GeometryBuilder(),
      { frame, name } = buildThing({ metal, polished }, 'archSign', options),
      { wide, high } = MALL.archSign.takesRoom(options),
      steel = metal.build(),
      letters = polished.build();
    for (const shape of [steel, letters]) {
      shape.computeBoundingBox();
      for (const key of ['position', 'normal']) assert.ok(shape.attributes[key].array.every(Number.isFinite));
    }
    close(steel.boundingBox.min.x, -wide / 2);
    close(steel.boundingBox.max.x, wide / 2);
    // Six sides at middle distance leave at most the sagitta of a sixth of a 44 mm tube.
    const sagitta = 0.022 * (1 - Math.cos(Math.PI / 6)) + 1e-6;
    assert.ok(steel.boundingBox.max.y <= high + 1e-6 && steel.boundingBox.max.y >= high - sagitta);
    assert.ok(steel.boundingBox.min.y >= -1e-6 && steel.boundingBox.min.y <= sagitta);
    assert.ok(letters.boundingBox.min.z < steel.boundingBox.max.z);
    assert.ok(letters.boundingBox.max.z > steel.boundingBox.max.z);
    assert.equal(name.feet.length, options.text.length);
    const centre = frame.name.at.elements[13];
    let last = -Infinity;
    for (const { at } of name.feet) {
      const { elements: m } = at;
      assert.ok(m[12] > last);
      close(m[12] * m[0] + (m[13] - centre) * m[1], 0);
      assert.ok(m[5] > 0);
      last = m[12];
    }
  }
});

test('both faces of a pierced badge meet the bore, and all corners reach its hoop', () => {
  for (const sides of [3, 4, 7]) {
    const builder = new GeometryBuilder();
    piercedBadge(builder, { radius: 1, sides, hole: 0.6, thick: 0.04 });
    const { position } = builder.build().attributes,
      bore = 0.6 * Math.cos(Math.PI / sides);
    for (const z of [0, 0.04]) {
      const radii = [];
      for (let i = 0; i < position.count; i++)
        if (Math.abs(position.getZ(i) - z) < 1e-5) radii.push(Math.hypot(position.getX(i), position.getY(i)));
      close(Math.min(...radii), bore);
      close(Math.max(...radii), 1);
    }
  }
});
