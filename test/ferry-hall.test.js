import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { FERRY_HALLS, buildFerryHall } from '../geometry/towns/ferry-hall.js';
import { deckTop } from '../motion/solids/spaces.js';

const AT = { x: 40, y: 0, z: 100, ax: 0.96, az: -0.28, nx: 0.28, nz: 0.96, up: 1.5 };

function built(form, options) {
  const [faces, glass] = [new CityFaces(), new CityFaces({ panes: true })],
    made = buildFerryHall(faces, glass, AT, form, options);
  return { ...made, faces: faces.parts(), glass: glass.parts() };
}

test('a landing lies before the quay in every form, with its name on both sides and a way on to it', () => {
  const seen = new Set();
  for (const [name, form] of Object.entries(FERRY_HALLS)) {
    const { faces, glass, deck, decks, footprint } = built({ ...form, name: 'KARAKÖY' });
    assert.ok(faces.position.every(Number.isFinite), name);
    assert.equal(glass.faces > 0, !!form.hall, `${name}: panes where there is a room`);
    assert.ok(built(form).faces.faces < faces.faces, 'the name is written');
    seen.add(faces.faces);
    // out over the water from where it is said to lie
    for (const [x, z] of footprint) {
      const out = (x - AT.x) * AT.nx + (z - AT.z) * AT.nz;
      assert.ok(out > -0.01 && out < form.width + 0.01);
    }
    const on = (along, out) => deckTop(decks, AT.x + AT.ax * along + AT.nx * out, AT.z + AT.az * along + AT.nz * out);
    assert.equal(on(0, form.width / 2), deck);
    const path = -form.length / 2 + (0.5 * form.length) / form.bridges;
    assert.ok(Math.abs(on(path, -3) - AT.up) < 0.05, `${name}: its bridge begins on the quay, ${on(path, -3)}`);
    assert.ok(on(path, -1.4) > Math.min(deck, AT.up) - 0.01 && on(path, -1.4) < Math.max(deck, AT.up) + 0.01);
    assert.equal(on(0, form.width + 1), -Infinity);
  }
  assert.equal(seen.size, 3);
});
