/** A glasshouse: its frame, its panes and vents, what grows in it, and the glass one sees through. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildGlasshouse, glasshouseBeds } from '../geometry/towns/glasshouse.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { createSheetGlass } from '../rendering/towns/sheet-glass.js';

const FORM = { at: [40, -12], turn: 0.3, y: 3, spans: 2, span: 6, long: 24, eave: 2.5, rise: 1.5 };

test('its glass is closed over its whole plan, and what grows in it stands inside', () => {
  const faces = new CityFaces(),
    { panes, solids } = buildGlasshouse(faces, { ...FORM, vent: 0 }),
    beds = glasshouseBeds(FORM),
    // the plan's area that the panes of the roof cover: those whose upper edge is a ridge along the house
    roof = panes.filter(({ foot: [a, b], top: [c] }) => Math.abs(a[1] - b[1]) < 1e-9 && Math.hypot(a[0] - c[0], a[2] - c[2]) > 1),
    covered = roof.reduce((sum, { foot: [a, b], top: [c] }) => {
      return sum + Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]));
    }, 0);
  assert.ok(Math.abs(covered - 24 * 12) < 1e-6, `${covered}`);
  assert.equal(Math.max(...panes.flatMap(({ top }) => top.map(([, y]) => y))), 7);
  assert.ok(beds.length > 40 && beds.every(([x, z]) => insidePolygon(solids[0].points, x, z)));
  assert.ok(faces.faces > 400);
  assert.throws(() => buildGlasshouse(faces, { ...FORM, rize: 2 }), /did you mean "rise"/);
});

test('its vents stand out from its sides, each before a gap in the glass', () => {
  const run = vent => buildGlasshouse(new CityFaces(), { ...FORM, turn: 0, vent }).panes,
    outside = panes => panes.filter(({ foot: [a] }) => Math.abs(a[2] + 12) > 6.2).length;
  assert.equal(outside(run(0)), 0);
  assert.equal(outside(run(4)), 12);
});

test('its glass is one body of all panes', () => {
  const { panes } = buildGlasshouse(new CityFaces(), FORM),
    mesh = createSheetGlass(panes);
  assert.equal(mesh.geometry.attributes.position.count, panes.length * 4);
  assert.ok(mesh.material.transparent);
});
