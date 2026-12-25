import assert from 'node:assert/strict';
import test from 'node:test';
import { CLOTH_HOLD, clothTag } from '../geometry/cloth/cloth-tags.js';
import { WIND_GUST_GLSL, WIND_SWAY_GLSL } from '../motion/weather/wind.js';
import {
  clothBuilder,
  flownFlag,
  hangLampBanner,
  hungCloth,
  shopAwning,
  stretchedCanvas,
  stringBanners,
  washingCut,
  washingLine,
} from '../geometry/cloth/hung-cloth.js';
import { mulberry32 } from '../math/numbers/random.js';
import { facePut } from '../geometry/towns/house-kit-frame.js';

const GREY = [0.5, 0.5, 0.5];
// what the shader reads back of a tag held as a float: its kind, its hold in metres, its slack
const read = tag => {
  const t = Math.fround(tag),
    kind = Math.floor(t / 32),
    steps = Math.floor(Math.fround(t - kind * 32) * 1600 + 0.5);
  return { kind, hold: Math.floor(steps / 16) / 100, slack: (steps % 16) / 15 };
};
// every triangle's normal by its winding, against the normal its corners were given
function check(builder) {
  const { p, n } = builder;
  assert.equal(builder.tg.length, p.length / 3, 'a tag to a vertex');
  for (let i = 0; i < p.length; i += 9) {
    const a = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]],
      b = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]],
      w = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    assert.ok(Math.hypot(...w) > 1e-9, 'no triangle without breadth');
    assert.ok(w[0] * n[i] + w[1] * n[i + 1] + w[2] * n[i + 2] > 0, 'wound the way it faces');
  }
  return builder.tg.map(read);
}

test('a cloth vertex tag carries how it is held, how far from it and how slack its line is, through a float', () => {
  for (const kind of Object.values(CLOTH_HOLD))
    for (const hold of [0, 0.01, 0.37, 2.31, 12.04, 31.9])
      for (const slack of [0, 1 / 15, 0.6, 1]) {
        const got = read(clothTag(kind, hold, slack));
        assert.equal(got.kind, kind);
        assert.ok(Math.abs(got.hold - hold) < 0.0051, `${hold} read as ${got.hold}`);
        assert.ok(Math.abs(got.slack - slack) < 0.034);
      }
  assert.equal(read(clothTag(CLOTH_HOLD.flown, 500)).kind, CLOTH_HOLD.flown, 'a hold out of range stays in its kind');
});

test('washing hangs from its line, every cut of it, and is held at its top', () => {
  for (const cut of ['sheet', 'shirt', 'hose']) {
    const B = clothBuilder();
    hungCloth(B, { x: 1, y: 3, z: 2, ry: 0.5, w: 0.8, h: 0.9, color: GREY, cut, slack: 0.5, seed: 0.3 });
    const tags = check(B);
    tags.forEach((t, i) => {
      assert.equal(t.kind, CLOTH_HOLD.hung);
      assert.ok(Math.abs(3 - B.p[i * 3 + 1] - t.hold) < 0.09, 'its hold is how far it hangs below the line');
    });
  }
  assert.equal(washingCut(1.5, 0.8, 0.9), 'sheet', 'a broad piece is a sheet whatever its roll');
});

test('a flag is flat at rest, its two faces told apart, held at its pole', () => {
  const B = clothBuilder();
  flownFlag(B, { x: 0, y: 5, z: 0, ry: 0.7, length: 2, height: 1.2, color: GREY });
  const tags = check(B);
  assert.deepEqual(new Set(tags.map(t => t.kind)), new Set([CLOTH_HOLD.flown, CLOTH_HOLD.flownBack]));
  tags.forEach((t, i) => {
    const [x, , z] = B.p.subarray(i * 3, i * 3 + 3),
      nx = B.n[i * 3],
      nz = B.n[i * 3 + 2],
      back = t.kind === CLOTH_HOLD.flownBack ? -1 : 1;
    assert.ok(Math.abs(Math.hypot(x, z) - t.hold) < 0.006);
    // the way out from the pole, as the shader finds it from the normal and the face
    assert.ok(Math.abs(nz * back * t.hold - x) < 0.01 && Math.abs(-nx * back * t.hold - z) < 0.01);
  });
});

test('a canvas does not give where it is held, and an awning hangs from its wall to its bar', () => {
  const B = clothBuilder();
  stretchedCanvas(B, {
    corners: [
      [-1, 2, 1],
      [1, 2, 1],
      [1, 2.4, -1],
      [-1, 2.4, -1],
    ],
    color: GREY,
    give: 0.1,
  });
  check(B).forEach((t, i) => {
    const [x, , z] = B.p.subarray(i * 3, i * 3 + 3);
    if (Math.abs(x) > 0.999 || Math.abs(z) > 0.999) assert.equal(t.hold, 0);
  });
  const A = clothBuilder();
  shopAwning(A, facePut(0, 3, 2), 0, 2.4, { wall: 2.9, front: 2.4, out: 1.5, stripes: 5, colors: [GREY, [1, 0, 0]] });
  check(A);
  const zs = Array.from(A.p).filter((_, i) => i % 3 === 2);
  assert.ok(Math.min(...zs) >= 2 && Math.max(...zs) < 3.6);
});

test('washing hangs where its line is, and the line gives with it', () => {
  const B = clothBuilder(),
    at = washingLine(B, [0, 2, 0], [4, 2, 0]);
  const slack = check(B).map(t => t.slack);
  assert.equal(slack[0], 0);
  assert.ok(Math.max(...slack) > 0.9);
  assert.ok(at(0.5).y < 2 && at(0).y === 2 && at(0.5).slack > at(0.1).slack);
});

test("plants and cloth read one gust: the plants' sway is built on it", () => {
  assert.ok(WIND_SWAY_GLSL.includes(WIND_GUST_GLSL));
});

test('a line of banners hangs whole between its ends, and a lamp banner under its iron', () => {
  const line = clothBuilder(),
    span = (list, axis) => Array.from(list).filter((_, i) => i % 3 === axis);
  stringBanners(line, [0, 5, 0], [8, 5, 0], mulberry32(3), { dyes: [0xffffff], cord: 0x000000 });
  const tags = check(line);
  assert.ok(Math.min(...span(line.p, 0)) >= -0.02 && Math.max(...span(line.p, 0)) <= 8.02);
  assert.ok(Math.max(...span(line.p, 1)) < 5.05 && Math.min(...span(line.p, 1)) < 4);
  assert.ok(tags.some(({ hold }) => hold > 0.4), 'its cloths swing'); // prettier-ignore
  const iron = clothBuilder(),
    cloth = clothBuilder();
  hangLampBanner({ iron, cloth }, { x: 0, y: 0, z: 0, h: 3.5 }, mulberry32(3));
  assert.ok(Math.max(...span(cloth.p, 1)) <= Math.max(...span(iron.p, 1)) && cloth.count > 0);
});
