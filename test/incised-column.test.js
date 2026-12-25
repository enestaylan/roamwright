import assert from 'node:assert/strict';
import test from 'node:test';
import { INCISED_COLUMN, incisedColumnArrays } from '../geometry/towns/incised-column.js';

// The faces whose winding agrees with their vertices' normals, as a share of all of them.
function outwardShare({ position: p, normal: n, index }) {
  let agree = 0;
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
    const e1 = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
    const e2 = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    const face = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (face[0] * n[a] + face[1] * n[a + 1] + face[2] * n[a + 2] > 0) agree++;
  }
  return agree / (index.length / 3);
}

test('an incised column stands on its foot within its girth, its normals whole and its faces outward', () => {
  const column = incisedColumnArrays({ height: 3.2, seed: 4 });
  const { position, normal, color, index } = column;
  assert.equal(position.length, normal.length);
  assert.equal(position.length, color.length);
  assert.ok(index instanceof Uint16Array && index.length % 3 === 0);
  assert.ok(index.every(i => i < position.length / 3));
  const reach = INCISED_COLUMN.radius * (1 + INCISED_COLUMN.swell + INCISED_COLUMN.wobble + INCISED_COLUMN.flare);
  for (let i = 0; i < position.length; i += 3) {
    assert.ok(Math.hypot(position[i], position[i + 2]) <= reach + 1e-6, 'within its girth');
    assert.ok(position[i + 1] >= 0 && position[i + 1] <= 3.2 + INCISED_COLUMN.dome + 1e-6, 'between its foot and its top');
    assert.ok(Math.abs(Math.hypot(normal[i], normal[i + 1], normal[i + 2]) - 1) < 1e-5, 'unit normals');
  }
  assert.ok(outwardShare(column) > 0.99, 'triangles wound to face out');
});

test('its incisions are cut into the surface, darker at their floor, and turn their normals with their walls', () => {
  const plain = incisedColumnArrays({ grooves: 0, seed: 4 });
  const cut = incisedColumnArrays({ seed: 4 });
  assert.ok(cut.position.length > plain.position.length * 3, 'the grooves ask for rows that follow them');
  // at mid height, the floor of a groove lies inside the surface beside it, and its shade is darker
  const radii = [];
  for (let i = 0; i < cut.position.length; i += 3) {
    const y = cut.position[i + 1];
    if (Math.abs(y - 1.5) < 0.05) radii.push([Math.hypot(cut.position[i], cut.position[i + 2]), cut.color[i]]);
  }
  const deepest = Math.min(...radii.map(([radius]) => radius));
  const fullest = Math.max(...radii.map(([radius]) => radius));
  assert.ok(fullest - deepest > INCISED_COLUMN.grooveDepth * 0.5, 'a groove is cut in');
  assert.ok(Math.min(...radii.map(([, shade]) => shade)) < INCISED_COLUMN.grooveShade + 0.1, 'its floor is shaded');
  // a groove's walls turn their normals away from straight out (the plain column's stay near it)
  const tilt = ({ position: p, normal: n }) => {
    let most = 0;
    for (let i = 0; i < p.length; i += 3) {
      const y = p[i + 1];
      if (y < 0.5 || y > 2.5) continue;
      const out = Math.hypot(p[i], p[i + 2]);
      most = Math.max(most, 1 - (n[i] * p[i] + n[i + 2] * p[i + 2]) / out);
    }
    return most;
  };
  assert.ok(tilt(cut) > tilt(plain) + 0.05, 'groove walls light as walls');
});

test('a broken column has a ragged rim over a sunken core, and the same seed makes the same column', () => {
  const broken = incisedColumnArrays({ height: 1.2, broken: 0.15, seed: 9 });
  const top = broken.position.length / 3 - 1;
  assert.ok(broken.position[top * 3 + 1] < 1.2, 'the core sinks below the rim');
  assert.ok(Math.min(...broken.color) <= INCISED_COLUMN.coreShade, 'the exposed core is darker');
  assert.ok(outwardShare(broken) > 0.98);
  const lying = incisedColumnArrays({ height: 1.2, broken: 0.15, seed: 9, foot: true });
  assert.ok(lying.index.length > broken.index.length, 'a closed foot adds its faces');
  assert.ok(outwardShare(lying) >= outwardShare(broken) - 0.01, 'facing down and out');
  const again = incisedColumnArrays({ height: 1.2, broken: 0.15, seed: 9 });
  assert.deepEqual(again.position, broken.position);
  assert.notDeepEqual(incisedColumnArrays({ height: 1.2, broken: 0.15, seed: 10 }).position, broken.position);
});
