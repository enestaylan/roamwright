import assert from 'node:assert/strict';
import test from 'node:test';
import { farNet } from '../geometry/people/far-face.js';
import { hangBeard } from '../geometry/people/far-beard.js';
import { beardOutline } from '../geometry/people/beard-outline.js';
import { growShapedBeard } from '../geometry/people/facial-hair.js';
import { growMoustache } from '../geometry/people/moustache.js';
import { BEARDS, beard, hairlineAt } from '../geometry/people/hair-cuts.js';
import { FleshMesh, STRANDS } from '../geometry/people/flesh-mesh.js';
import { headMesh } from '../geometry/people/head-mesh.js';
import { cutOf, moustacheOf } from '../geometry/people/hair-choice.js';
import { fromAfar } from '../geometry/people/hair-single.js';

const FRONT = [0, -108, 80],
  SIDE = [54, -80, 4];

test('a shaped beard falls as far as it is long, and its sides less far than its middle', () => {
  const { endOf, low } = beardOutline(100);
  const middle = endOf(FRONT, 0.45, []).slice(),
    side = endOf(SIDE, 0.45, []).slice();
  assert.ok(Math.abs(middle[1] - low) < 2);
  assert.ok(side[1] > middle[1] + 30 && side[0] > 40);
});

test('its end is a point, round or broad by its numbers alone', () => {
  // how low a lock hangs that springs halfway out along the chin
  const lowAt = shape => {
    const { endOf, low } = beardOutline(100, shape);
    return endOf([30, -108, 78], 0.45, [])[1] - low;
  };
  const [point, round, broad] = [BEARDS.pointed, BEARDS.broad, BEARDS.spade].map(({ shape }) => lowAt(shape));
  assert.ok(point > round + 10 && round > broad + 5, `${point}, ${round} and ${broad} mm above the lowest`);
});

test('its end is round from front to back as well', () => {
  const { endOf } = beardOutline(100),
    [face, middle, back] = [0, 0.45, 1].map(within => endOf(FRONT, within, [])[1]);
  assert.ok(face > middle + 5 && back > middle + 5);
});

test('a beard kept low beside the mouth leaves the cheek bare and stays before the ear', () => {
  const cheek = [44, -61, 62],
    ear = [70, -34, 10];
  assert.ok(beard(...cheek, {}) > 0.5);
  assert.ok(beard(...cheek, { drop: 22 }) < 0.2);
  assert.ok(Math.abs(beard(...ear, {}) - beard(...ear, { drop: 22 })) < 0.2);
});

test('a fade shortens the sides and keeps the top', () => {
  const plain = cutOf({ cut: 'short' }),
    { long } = cutOf({ cut: 'short', fade: { from: 60, to: 0, least: 1 } });
  assert.equal(long(0, 95, 0), plain.long(0, 95, 0));
  assert.equal(long(70, -10, 0), 1);
  assert.ok(long(70, 30, 0) > 1 && long(70, 30, 0) < plain.long(70, 30, 0));
});

test('the side the top is combed over to is clipped as high as it is told', () => {
  const at = over => cutOf({ cut: 'combed', combed: 'left', fade: { from: 98, to: 0, least: 1, sides: 8, over } }).long(60, 60, 0);
  assert.ok(at(6) < at(34) - 3, `${at(6)} and ${at(34)} mm`);
});

test('a squared hairline runs level across the brow and turns down at its corners', () => {
  const { line } = cutOf({ cut: 'short', hairline: { square: 1 } }),
    at = degrees => hairlineAt(degrees) + line(degrees);
  for (const degrees of [-40, -20, 20, 40]) assert.ok(Math.abs(at(degrees) - at(0)) < 0.5);
  assert.ok(at(46) - at(55) > 25);
});

test('grey said for parts of a head makes it a little lighter from afar, and none leaves it as it was', () => {
  const dark = [0.01, 0.01, 0.01];
  assert.deepEqual(fromAfar(dark, 0), dark);
  const grey = fromAfar(dark, { temples: 0.3, top: 0.1 });
  assert.ok(grey[0] > dark[0] && grey[0] < 0.2);
});

test('the side hair is combed to is the person`s own, whichever way the figure is drawn', () => {
  const cut = { cut: 'combed', fade: { from: 90, sides: 6 } },
    longAt = (look, x) => cutOf({ ...cut, ...look }).long(x, 84, 0);
  assert.ok(longAt({ combed: 'left' }, 60) > longAt({ combed: 'left' }, -60) + 5);
  assert.ok(longAt({ combed: 'right' }, -60) > longAt({ combed: 'right' }, 60) + 5);
  assert.equal(longAt({ combed: 'left', mirrored: true }, -60), longAt({ combed: 'left' }, 60));
});

test('a sideburn joins a beard to the hair of the temple only where it is asked for', () => {
  const beside = [66, 4, 22];
  assert.ok(beard(...beside, { burns: 1 }) > beard(...beside, {}) + 0.3);
});

test("a barber's line runs evenly over the cheek, and does not hang through", () => {
  // how high the beard is half as thick as it gets, along the cheek
  const lineOf = parts =>
      Array.from({ length: 21 }, (_, i) => {
        const at = ((36 + i * 1.4) * Math.PI) / 180;
        let y = 0;
        while (y > -90 && beard(80 * Math.sin(at), y, 80 * Math.cos(at), parts) < 0.5) y -= 0.25;
        return y;
      }),
    // how much its steps differ from one to the next
    unrest = line => line.slice(2).reduce((sum, y, i) => sum + Math.abs(y - 2 * line[i + 1] + line[i]), 0),
    grown = lineOf({}),
    cut = lineOf({ even: 1, sag: 0 });
  assert.ok(unrest(cut) < unrest(grown) * 0.6, `${unrest(cut)} against ${unrest(grown)}`);
  assert.ok(cut[10] > grown[10] + 3, 'it stands higher in the middle of the cheek');
});

test('what a beard is behind the ear is told apart from its front', () => {
  const ear = [60, -70, 4],
    endOf = behind => beardOutline(100, { swell: 1.1, jaw: 80, behind }).endOf(ear, 0.4, []).slice(),
    [plain, closed, broad] = [undefined, [0.8, 10], [1.2, 10]].map(endOf);
  assert.ok(closed[1] > plain[1] + 30, 'it hangs less far before the ear than before the chin');
  assert.ok(closed[0] < broad[0]);
});

test('a long beard is one closed body from afar, as long as near by, and a short one has none', () => {
  const hung = beardLong => {
    const points = [],
      corners = [];
    hangBeard(
      { beard: { long: beardLong, full: 12, lift: 0.7, bend: 0.7, parts: {}, shape: { swell: 1.4 } }, colour: [0, 0, 0] },
      { add: p => points.push(p.slice()) - 1, warp: (p, out) => p.map((v, k) => (out[k] = v)), colour: [0, 0, 0], corners },
    );
    return { points, corners };
  };
  assert.equal(hung(12).points.length, 0);
  const { points, corners } = hung(90),
    sides = new Map();
  const short = Math.min(...points.map(p => p[1])) - beardOutline(90).low;
  assert.ok(short > 0 && short < 25, `it ends ${short} mm above the tips of the longest hairs`);
  for (let t = 0; t < corners.length; t += 3)
    for (let k = 0; k < 3; k++) {
      const side = [corners[t + k], corners[t + ((k + 1) % 3)]].join();
      assert.ok(!sides.has(side), 'two triangles face against each other');
      sides.set(side, true);
    }
  // only its upper rim is open, inside the jaw
  const open = [...sides.keys()].filter(side => !sides.has(side.split(',').reverse().join()));
  assert.ok(open.every(side => side.split(',').every(i => points[i][1] > -90)));
});

test('a moustache is as long, as broad and as high at its tips as it is told', () => {
  assert.equal(typeof growMoustache, 'function');
  const { long, tips } = moustacheOf({ moustache: { long: 70, tips: 12 } });
  assert.deepEqual([long, tips], [70, 12]);
});

// Where the hairs lie that something grows, in the face's own millimetres.
function hairsOf(grow, own, warp = (p, out) => Object.assign(out, p)) {
  const points = [];
  let seed = 1;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    set = (p, out) => {
      points.push([p[0], p[1]]);
      return Object.assign(out, p);
    },
    colour = [0.1, 0.1, 0.1];
  grow({ mesh: new FleshMesh(90000, STRANDS), warp, set, chance, before: new Set() }, { mesh: headMesh() }, { colour, ...own }, own);
  return points;
}

test('a combed beard closes to one rounded end, and one that is not hangs side by side', () => {
  // how much of its breadth is left at its end
  const kept = close => {
    const points = hairsOf(growShapedBeard, {
        long: 90,
        full: 12,
        lift: 0.6,
        bend: 0.7,
        parts: {},
        shape: { ...BEARDS.broad.shape, close },
      }),
      low = points.reduce((least, [, y]) => Math.min(least, y), 0),
      breadth = (from, to) => {
        const there = points.filter(([, y]) => y >= low + from && y < low + to);
        return there.reduce((sum, [x]) => sum + Math.abs(x), 0) / there.length;
      };
    return breadth(0, 25) / breadth(40, 65);
  };
  const [closed, open] = [kept(1), kept(0)];
  assert.ok(closed < open - 0.02, `${closed} and ${open}`);
});

test('a tall moustache covers the red of the upper lip all across the mouth, and a common one leaves it bare', () => {
  const overLip = covers =>
    hairsOf(growMoustache, { long: 60, covers, dense: 3 }).filter(([x, y]) => Math.abs(x) < 16 && y < -66 && y > -76).length;
  assert.ok(overLip(14) > 2 * overLip(0), `${overLip(14)} and ${overLip(0)} points`);
});

test('over a smile a moustache rises in one sweep, and does not fold where the skin is drawn up', () => {
  // the skin lifted by 20 mm beside the corners of the mouth, and nowhere else
  const smile = (p, out) => {
      out[0] = p[0];
      out[1] = p[1] + 20 * Math.exp(-(((Math.abs(p[0]) - 28) / 9) ** 2));
      out[2] = p[2];
      return out;
    },
    highest = warp =>
      Math.max(
        ...hairsOf(growMoustache, { long: 60, wide: 1.4 }, warp)
          .filter(([x]) => Math.abs(x) > 20 && Math.abs(x) < 36)
          .map(([, y]) => y),
      ),
    still = highest((p, out) => Object.assign(out, p)),
    risen = highest(smile) - still;
  assert.ok(risen > 2 && risen < 14, `${risen} mm`);
});

test('from afar the chin under a long beard is covered where a head keeps its likeness', () => {
  const skin = [0.5, 0.3, 0.2],
    hair = { cut: 'short', beard: 'broad', colour: [0.01, 0.01, 0.01] };
  const least = alike => {
    const { mesh, grows } = farNet({ skin, lips: skin, traits: {}, warmth: 0.5, alike }, hair, 3);
    let bare = 1;
    for (let i = 0; i < mesh.at.length / 3; i++) {
      const [x, y, z] = [mesh.at[i * 3], mesh.at[i * 3 + 1], mesh.at[i * 3 + 2]];
      if (Math.abs(x) < 25 && y < -91 && y > -100 && z > 65) bare = Math.min(bare, grows.jaw[i]);
    }
    return bare;
  };
  assert.ok(least(true) > 0.95 && least(false) < 0.85, `${least(true)}, ${least(false)}`);
});
