import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { stairOf, buildEmbankment, buildQuay, postHeads } from '../geometry/towns/city-embankment.js';
import { buildHouse, houseLook } from '../geometry/towns/city-building.js';
import { planQuarter } from '../geometry/towns/city-quarter.js';
import { GLOW, houseGlows, shopsOf } from '../geometry/towns/city-shops.js';
import { CityFaces, SURFACE, SURFACES } from '../geometry/builder/city-surface.js';
import {
  GOODS,
  GOODS_KINDS,
  SHOP_PLACES,
  SHOP_TRADES,
  SQUARE_TRADES,
  dealTrades,
  nameShop,
  windowNumber,
} from '../geometry/towns/shop-trades.js';
import { layWriting, textWidth, writeText } from '../geometry/towns/sign-letters.js';
import { glowTexels } from '../math/light/lamp-texels.js';
import { mulberry32 } from '../math/numbers/random.js';
import { awakeAt } from '../rendering/towns/city-glass.js';
import { cityUniforms } from '../rendering/towns/city-material.js';
import { createStreetBeams } from '../rendering/vehicles/street-beams.js';

const finite = array => array.every(Number.isFinite);

const ALPHABET = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];

test('every letter from A to Z and every digit is drawn, and each is another one', () => {
  const signs = [...ALPHABET, ...'abcdefghijklmnopqrstuvwxyzı0123456789'];
  // an l is a capital I in letters without serifs
  const told = signs.filter(letter => letter !== 'l');
  assert.deepEqual(writeText('l'), writeText('I'));
  assert.equal(new Set(told.map(letter => JSON.stringify(writeText(letter)))).size, told.length);
  for (const letter of signs) {
    const faces = new CityFaces();
    layWriting(faces, letter, { u: 0, v: 0, high: 0.4, out: 0.02 });
    const { position } = faces.parts();
    assert.ok(faces.faces > 0 && finite([...position]), `letter ${letter}`);
    for (let i = 1; i < position.length; i += 3)
      assert.ok(position[i] > ('gjpqy'.includes(letter) ? -0.12 : -0.1) && position[i] < 0.5, `letter ${letter} leaves its line`);
  }
  assert.throws(() => writeText('OLD ?'), RangeError);
});

test('a sign keeps the case, marks and baseline of its words', () => {
  const ys = text =>
    writeText(text)
      .flat()
      .map(([, y]) => y);
  assert.ok(Math.max(...ys('can')) < Math.max(...ys('Can')));
  assert.ok(Math.min(...ys('gyp')) < 0 && Math.min(...ys('ş')) < 0);
  assert.ok(Math.max(...ys('ı')) < Math.max(...ys('i')));
  assert.equal(writeText('í').length, writeText('i').length);
  assert.deepEqual(writeText('Giriş'), writeText('Giriş'.normalize('NFD')));
  assert.ok(Math.max(...ys('ö')) < Math.max(...ys('Ö')));
});

test('a text is as broad as it says', () => {
  for (const text of ['TEA', 'PARK LAMPS', 'OLD HARBOUR BOOKS', 'Çiçek Evi', 'Reading Room']) {
    const reach = Math.max(...writeText(text).flatMap(stroke => stroke.map(([x]) => x)));
    assert.ok(reach <= textWidth(text) + 1e-6 && reach > textWidth(text) * 0.8, text);
  }
});

test('a sign says what the shop sells, and every word can be written', () => {
  const random = mulberry32(4);
  assert.deepEqual(new Set([...SHOP_TRADES, ...SQUARE_TRADES].map(({ goods }) => goods)), new Set(Object.keys(GOODS)));
  for (const trade of [...SHOP_TRADES, ...SQUARE_TRADES])
    for (let i = 0; i < 20; i++) {
      const { goods, sign, badge } = nameShop(trade, random),
        words = sign.split(' ');
      assert.equal(goods, trade.goods);
      assert.ok(trade.words.includes(words.at(-1)) && words.at(-1)[0] === badge, sign);
      assert.ok(words.length === 1 || SHOP_PLACES.includes(words[0]), sign);
      assert.ok(textWidth(sign) > 0);
    }
});

test('no sign hangs twice while there are other words for a trade', () => {
  const random = mulberry32(3),
    signs = dealTrades(
      Array.from({ length: 40 }, (_, i) => ({ x: i * 9, z: 0 })),
      random,
    ).map(({ sign }) => sign);
  assert.equal(new Set(signs).size, signs.length);
});

test('no two shops near one another sell the same, round a corner and over the street too', () => {
  const at = Array.from({ length: 60 }, (_, i) => ({ x: (i % 30) * 6, z: i < 30 ? 0 : 18 })),
    dealt = dealTrades(at, mulberry32(9), { apart: 20 });
  assert.deepEqual(dealt, dealTrades(at, mulberry32(9), { apart: 20 }));
  dealt.forEach(({ goods }, i) => {
    for (let j = 0; j < i; j++)
      if (dealt[j].goods === goods) assert.ok(Math.hypot(at[i].x - at[j].x, at[i].z - at[j].z) > 11, `${i} and ${j} both sell ${goods}`);
  });
  // a street of one trade, but for a few
  const known = dealTrades(at, mulberry32(9), { apart: 20, known: [{ line: [[-5, 0], [180, 0]], goods: 'instruments', reach: 6 }] }), // prettier-ignore
    [there, over] = [known.slice(0, 30), known.slice(30)].map(row => row.filter(({ goods }) => goods === 'instruments').length);
  assert.ok(there >= 18 && there < 30 && over < 5, `${there} there, ${over} over the way`);
  assert.throws(() => dealTrades(at, mulberry32(9), { known: [{ line: [[0, 0], [180, 0]], goods: 'anvils' }] }), /anvils/); // prettier-ignore
  const { houses } = planQuarter({ seed: 7, trade: { trades: [{ goods: 'bread', words: ['FIRIN'] }], places: [] } }),
    signs = houses.flatMap(house => shopsOf(house).flatMap(({ units }) => units.map(({ deal }) => deal.sign)));
  assert.ok(signs.length > 20 && signs.every(sign => sign === 'FIRIN'));
});

test('the badge of a hanging sign stands on both its sides at the same place', () => {
  const footprint = [[0, 0], [24, 0], [24, -12], [0, -12]], // prettier-ignore
    style = { like: 'apartment', grounds: [['shop', 1]] },
    { walls } = buildHouse({ footprint, sides: ['street', 'back', 'back', 'back'], height: 16, style, seed: 1 }),
    outs = { left: [], right: [] };
  // the letters: paint that looks along the street, clear of the front
  for (let i = 0; i < walls.position.length / 3; i++) {
    const along = walls.normal[i * 4],
      out = walls.position[i * 3 + 2];
    if (walls.kind[i * 4] % SURFACES === SURFACE.paint && Math.abs(along) > 120 && out > 0.25) outs[along > 0 ? 'right' : 'left'].push(out);
  }
  assert.ok(outs.left.length > 8);
  assert.equal(outs.left.length, outs.right.length);
  for (const end of [Math.min, Math.max]) assert.ok(Math.abs(end(...outs.left) - end(...outs.right)) < 0.05);
});

test('a shop with words for its window has them there in lit tubes, behind the pane and within its front', () => {
  const footprint = [[0, 0], [24, 0], [24, -12], [0, -12]], // prettier-ignore
    house = { footprint, sides: ['street', 'back', 'back', 'back'], height: 16, style: { like: 'apartment', grounds: [['shop', 1]] }, seed: 1 }, // prettier-ignore
    tubesOf = window => {
      const deal = { ...nameShop(SQUARE_TRADES[0], mulberry32(3)), window },
        look = houseLook(house),
        { walls } = buildHouse({ ...house, look, trades: [Array(12).fill(deal)] }),
        places = [];
      for (let i = 0; i < walls.position.length / 3; i++)
        if (walls.kind[i * 4] % SURFACES === SURFACE.signal) places.push(walls.position.slice(i * 3, i * 3 + 3));
      return places;
    },
    tubes = tubesOf('OPEN');
  assert.equal(tubesOf(undefined).length, 0);
  assert.ok(tubes.length > 100);
  for (const [x, y, z] of tubes) assert.ok(x > 0 && x < 24 && y > 0.6 && y < 3 && z < 0 && z > -0.2, `${x} ${y} ${z}`);
});

test('light falls out of a window to its street side only, and each kind into its own channel', () => {
  const window = { x: 0, z: 0, to: [4, 0], out: [0, 1], channel: GLOW.window, reach: 8 },
    { data, width, height, rect } = glowTexels([window, { x: 30, z: 0, reach: 20 }], { texel: 0.5 }),
    at = (x, z, channel) =>
      data[(Math.floor((z - rect[1]) * rect[3] * height) * width + Math.floor((x - rect[0]) * rect[2] * width)) * 4 + channel];
  assert.ok(at(2, 1, GLOW.window) > at(2, 4, GLOW.window) && at(2, 4, GLOW.window) > 0);
  assert.equal(at(2, -1, GLOW.window), 0);
  assert.equal(at(2, 1, GLOW.lamp), 0);
  assert.ok(at(30, 0, GLOW.lamp) > 200 && at(30, 0, GLOW.window) === 0);
});

test('the shops of a quarter shine on the street before them', () => {
  const { houses } = planQuarter({ seed: 7 }),
    shops = houses.filter(({ look }) => look.dress.ground === 'shop'),
    glows = shops.flatMap(house => houseGlows(house));
  assert.ok(glows.length > shops.length);
  for (const { x, z, to, out, channel } of glows) {
    assert.ok(finite([x, z, ...to, ...out]) && channel > GLOW.lamp);
    assert.ok(Math.abs(Math.hypot(...out) - 1) < 1e-6);
  }
  assert.deepEqual(
    houses.filter(({ look }) => look.dress.ground === 'home').flatMap(house => houseGlows(house)),
    [],
  );
});

test('homes go dark round midnight and offices before them, and never all', () => {
  const [home, office] = awakeAt(20.5),
    [lateHome, lateOffice] = awakeAt(28);
  assert.ok(home > 0.4 && home <= 1 && office < home);
  assert.ok(lateHome < 0.1 && lateHome > 0 && lateOffice < 0.1 && lateOffice > 0);
});

test('a stair leads from the street down to a landing over the water, and breaks the railing', () => {
  const level = -4.2,
    build = stairs => {
      const faces = new CityFaces();
      buildEmbankment(faces, [0, 0], [60, 0], { level, stairs });
      return faces.parts();
    },
    plain = build([]),
    { position, kind, faces } = build([20]),
    { steps, long } = stairOf(level);
  assert.ok(steps > 10 && long < 25 && faces > plain.faces);
  let out = 0,
    treads = 0;
  for (let i = 0; i < position.length / 3; i++) {
    if (kind[i * 4] % SURFACES === SURFACE.granite && position[i * 3 + 2] > 1.5) treads++;
    out = Math.max(out, position[i * 3 + 2]);
  }
  assert.ok(treads > steps * 4 && out > 1.6 && out < 2.4, `${treads}, ${out}`);
});

test('head lamps are drawn round the viewer, and by day nothing is', () => {
  const uniforms = cityUniforms(),
    drawn = [],
    renderer = {
      shadowMap: { needsUpdate: true },
      getClearAlpha: () => 1,
      getClearColor: colour => colour,
      setClearColor() {},
      setRenderTarget() {},
      clear() {},
      render: scene => drawn.push(scene.children[0].geometry.instanceCount),
    },
    beams = createStreetBeams({ renderer, uniforms, capacity: 2 }),
    camera = new THREE.PerspectiveCamera();
  camera.position.set(500, 2, 500);
  camera.updateMatrixWorld();
  beams.begin(camera);
  beams.put(500, 480, 0, 1.8, 4.4, { head: 1 });
  beams.put(-500, 480, 0, 1.8, 4.4, { head: 1 }); // too far off to be seen
  beams.draw(true);
  assert.deepEqual(drawn, [1]);
  assert.ok(renderer.shadowMap.needsUpdate, 'the shadows still wait to be drawn');
  const { x, y, z } = uniforms.uBeamRect.value;
  assert.ok((500 - x) * z > 0 && (500 - x) * z < 1 && (480 - y) * z > 0 && (480 - y) * z < 1);
  beams.draw(false);
  assert.deepEqual(drawn, [1]);
  assert.equal(uniforms.uBeamRect.value.z, 0);
  beams.dispose();
});

test('the heads of the mooring posts are where the quay sets them', () => {
  const faces = new CityFaces(),
    line = [[0, 0], [30, 0], [30, 25]], // prettier-ignore
    heads = postHeads(line, { y: 1.5 });
  buildQuay(faces, line, { level: -1.5, railed: false, bollards: 9, y: 1.5 });
  const { position } = faces.parts();
  assert.equal(heads.length, 5);
  for (const { x, y, z } of heads) {
    let near = Infinity;
    for (let i = 0; i < position.length; i += 3)
      near = Math.min(near, Math.hypot(position[i] - x, position[i + 1] - y, position[i + 2] - z));
    assert.ok(near < 0.03, `${near} m off`);
  }
});

test("a window's number says its goods, fits a byte and leaves many shops of each kind", () => {
  for (const goods of Object.keys(GOODS)) {
    const numbers = Array.from({ length: 256 }, (_, i) => windowNumber(goods, i / 256));
    assert.ok(
      numbers.every(number => number <= 255 && number % GOODS_KINDS === GOODS[goods]),
      goods,
    );
    assert.ok(new Set(numbers).size >= 12, `${new Set(numbers).size} shops of ${goods}`);
  }
});
