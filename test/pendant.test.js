import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { KIND } from '../geometry/bodies/garment-tags.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { putParts } from '../geometry/people/person-parts.js';
import { PENDANT_FORMS, pendant } from '../geometry/people/pendant-part.js';
import { todaysGarments } from '../geometry/people/wardrobe-today.js';
import { drawRelief } from '../geometry/shapes/drawn-relief.js';
import { personLook } from '../rendering/people/person.js';

const kinds = todaysGarments(),
  { buildBody } = createFigureBuilder({ kinds, putParts }),
  bodyOf = words => buildBody(personLook({ wears: [{ cut: 'buttoned shirt', open: [[1.47, 0.036], [1.39, 0.002], [1.38, -0.01]] }], ...words }, kinds), 5, 0).parts, // prettier-ignore
  boxOf = words => {
    const into = new GeometryBuilder(),
      joints = pendant(into, words),
      geometry = into.build();
    geometry.computeBoundingBox();
    return { ...geometry.boundingBox, geometry, joints };
  },
  // the points of polished metal on somebody: [x, y, z]
  metalOf = ({ position, aTag }) =>
    Array.from(aTag, (tag, i) =>
      tag < -KIND.polished && tag > -KIND.polished - 1 ? Array.from(position.slice(i * 3, i * 3 + 3)) : null,
    ).filter(Boolean),
  ends = (points, k) => [Math.min(...points.map(p => p[k])), Math.max(...points.map(p => p[k]))];

test('every form of pendant is as high and as deep as it is told, and hangs under its loop', () => {
  for (const form of PENDANT_FORMS) {
    const { min, max } = boxOf({ form, high: 0.03, deep: 0.004, loop: 0.002 });
    assert.ok(Math.abs(min.y + 0.03 + 0.0016) < 0.0012, `${form} ends at ${min.y}`);
    assert.ok(max.z > 0.003 && max.z < 0.0056, `${form} stands out ${max.z}`);
  }
  assert.throws(() => boxOf({ form: 'anchor' }), /drop/);
});

test('one that looks to a side is turned about, and strokes of your own are a form like any other', () => {
  const [right, left] = ['right', 'left'].map(looks => boxOf({ form: 'eagle', looks }));
  assert.ok(Math.abs(right.min.x + left.max.x) < 1e-6 && Math.abs(right.min.x + right.max.x) > 1e-4);
  const own = boxOf({ strokes: [{ line: [[0, 0], [0, 1]], wide: [0.2, 0.05], high: 0.15 }] }); // prettier-ignore
  assert.ok(own.max.x > 0.003 && own.joints.foot);
});

test('a relief is dark in its grooves and bright on its ridges', () => {
  const shades = dark => {
    const into = new GeometryBuilder(),
      stroke = x => ({ line: [[x, 0], [x, 1]], wide: [0.1], high: 0.1 }); // prettier-ignore
    drawRelief(into, [stroke(0), stroke(0.2)], { size: 1, colour: [0.5, 0.5, 0.5], dark });
    return ends(
      Array.from(into.build().attributes.color.array, v => [v]),
      0,
    );
  };
  const [plain, old] = [shades(0), shades(0.9)];
  assert.ok(plain[1] - plain[0] < 0.01);
  assert.ok(old[0] < 0.2 * old[1] && Math.abs(old[1] - plain[1]) < 0.05);
});

test('somebody wears one on a chain round the neck, over the breast and clear of the chin', () => {
  const metal = metalOf(bodyOf({ pendant: { form: 'eagle', falls: 0.01 } })),
    [low, high] = ends(metal, 1),
    [behind, before] = ends(metal, 2);
  assert.equal(metalOf(bodyOf({})).length, 0);
  assert.ok(low > 1.37 && low < 1.43 && high > 1.48 && high < 1.56, `${low} to ${high}`);
  assert.ok(before > 0.03 && behind < -0.02, `${behind} to ${before}`);
  const lower = ends(metalOf(bodyOf({ pendant: { form: 'eagle', falls: 0.04 } })), 1)[0];
  assert.ok(Math.abs(low - lower - 0.03) < 0.004);
  const [hung, alone] = [{}, null].map(chain => ends(metalOf(bodyOf({ pendant: { form: 'disc', chain } })), 2));
  assert.ok(hung[0] < -0.02 && alone[0] > 0.03);
});
