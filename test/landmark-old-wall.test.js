import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { OLD_WALLS, buildOldWall } from '../geometry/towns/landmark-old-wall.js';
import { buildIvy } from '../geometry/towns/wall-ivy.js';

const LINE = [[0, 0], [12, 0], [20, 6]]; // prettier-ignore

function built(form) {
  const faces = new CityFaces(),
    { solids } = buildOldWall(faces, { line: LINE, seed: 3, ...form }),
    parts = faces.parts(),
    axis = k => Array.from({ length: parts.position.length / 3 }, (_, i) => parts.position[i * 3 + k]);
  return { parts, solids, faces: faces.faces, x: axis(0), y: axis(1), z: axis(2) };
}

test('an old wall stands along its line, as high and as thick as told, and a broken one lower', () => {
  const kept = built(OLD_WALLS.kept);
  assert.ok(kept.parts.position.every(Number.isFinite));
  assert.ok(Math.abs(Math.max(...kept.y) - 8.3) < 0.01, `its teeth end at ${Math.max(...kept.y)}`);
  assert.ok(kept.solids.every(({ y1 }) => Math.abs(y1 - 7) < 1e-9));
  const broken = built({ ivy: 0, weeds: 0, fallen: 0 }),
    tops = broken.solids.map(({ y1 }) => y1);
  assert.ok(Math.max(...tops) <= 4 && Math.min(...tops) < 3 && Math.min(...tops) > 0.5, tops.join(' '));
  assert.ok(new Set(tops.map(top => top.toFixed(2))).size > 4, 'its head is no straight line');
  // the first stretch lies along x: nothing of it stands out farther than its half and the roughness of a stone
  broken.x.forEach((x, i) => x > 1 && x < 10 && assert.ok(Math.abs(broken.z[i]) < 0.75 + 0.12, `${x}: ${broken.z[i]}`));
});

test('its faces look out, and it follows a slope', () => {
  const { parts, y, z, x } = built({ ivy: 0, weeds: 0, fallen: 0, holes: false, broken: 0, heightAt: at => at / 10 });
  for (let i = 0; i < y.length; i += 4) {
    if (!(x[i] > 1 && x[i] < 10) || Math.abs(parts.normal[i * 4 + 2]) < 100) continue;
    const across = (x[i + 1] - x[i]) * (y[i + 2] - y[i]) - (y[i + 1] - y[i]) * (x[i + 2] - x[i]);
    assert.ok(Math.sign(across) === Math.sign(z[i]), 'wound the way it looks');
    assert.ok(Math.sign(parts.normal[i * 4 + 2]) === Math.sign(z[i]));
  }
  assert.ok(Math.max(...y) > 5.9);
  assert.throws(() => built({ stuff: ['marzipan', 0, 0] }), /marzipan/);
});

test('ivy covers as much as told, is thinner far from its root, and keeps off where there is no wall', () => {
  const grown = more => {
    const faces = new CityFaces().place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
    buildIvy(faces, { at: (u, v) => (u > 4 ? null : { point: [u, v, 0], looks: [0, 0, 1] }), long: 8, high: 3, ...more });
    const { position } = faces.parts(),
      up = Array.from({ length: faces.faces }, (_, i) => position[i * 12 + 1]);
    assert.ok(position.every((n, i) => i % 3 || n < 4.2));
    return { count: faces.faces, low: up.filter(v => v < 1.5).length };
  };
  const [thin, thick, over] = [grown({ share: 0.35 }), grown({ share: 0.8 }), grown({ share: 0.5, hangs: true })];
  assert.ok(thick.count > thin.count * 1.8 && thin.count > 20, `${thin.count} ${thick.count}`);
  assert.ok(thin.low > thin.count * 0.55 && over.low < over.count * 0.5);
});
