import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Group, PerspectiveCamera, Vector3 } from 'three';
import { GeometryBuilder } from '../index.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { shareOut, shopArcade } from '../geometry/premises/shop-arcade.js';
import { displayShelves, GOODS, shelfGoods } from '../geometry/props/goods-shelves.js';
import { MARKET } from '../geometry/props/market-kinds.js';
import {
  FORM_NAMES,
  formShape,
  labelAcross,
  labelSpan,
  OUTLINE_STEPS,
  outlineAt,
  outlineTable,
  STOCK_FORMS,
} from '../geometry/props/stock-forms.js';
import { gatherStock, tellRow } from '../geometry/props/stock-rows.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { MALL_USES, stockedWith } from '../geometry/rooms/mall-uses.js';
import { furnishRoom } from '../geometry/rooms/room-uses.js';
import { createGoodsStock } from '../rendering/props/goods-stock.js';
import { startRoom } from '../geometry/rooms/room-frame.js';

const STUFFS = ['wood', 'metal', 'polished', 'mirror', 'clear', 'stone', 'cloth', 'flame'],
  table = () => Object.fromEntries(STUFFS.map(stuff => [stuff, new GeometryBuilder()])),
  corner = new Vector3();

// Where the corners of a row's block are, in the frame it was told in.
function boxOf({ matrix, size, count, gap }) {
  const whole = [(size[0] + gap) * count[0], size[1] * count[1], (size[2] + gap) * count[2]],
    points = [-0.5, 0.5].flatMap(x =>
      [0, 1].flatMap(y =>
        [0, -1].map(z =>
          corner
            .set(x * whole[0], y * whole[1], z * whole[2])
            .applyMatrix4(matrix)
            .toArray(),
        ),
      ),
    );
  return [0, 1, 2].map(axis => [Math.min(...points.map(p => p[axis])), Math.max(...points.map(p => p[axis]))]);
}

test('a good of every form is closed, no larger than a metre, and faces outward', () => {
  for (const name of FORM_NAMES) {
    const { position, normal, index } = formShape(STOCK_FORMS[name]);
    for (let i = 0; i < position.length; i += 3) {
      assert.ok(Math.abs(position[i]) <= 0.501 && Math.abs(position[i + 2]) <= 0.501 && position[i + 1] >= 0 && position[i + 1] <= 1, name);
      assert.ok(Math.abs(Math.hypot(normal[i], normal[i + 1], normal[i + 2]) - 1) < 1e-4, `${name}: a normal is one long`);
    }
    // what it holds, by its faces: more than nothing means that they look outward
    let holds = 0;
    const at = i => position.subarray(index[i] * 3, index[i] * 3 + 3);
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [at(i), at(i + 1), at(i + 2)];
      holds += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    }
    assert.ok(holds > 0.08 && holds <= 1.001, `${name} holds ${holds.toFixed(3)}`);
  }
});

test('the painted front of a good has the outline of the good', () => {
  const { data, height } = outlineTable();
  assert.equal(height, FORM_NAMES.length);
  FORM_NAMES.forEach((name, row) => {
    for (let i = 0; i < OUTLINE_STEPS; i++) {
      const [half, cover] = outlineAt(STOCK_FORMS[name].line, (i + 0.5) / OUTLINE_STEPS),
        at = (row * OUTLINE_STEPS + i) * 4;
      assert.ok(Math.abs(data[at] / 255 - half) < 0.003 && Math.round(data[at + 1] / 127.5) === cover, name);
    }
    const [from, to] = labelSpan(STOCK_FORMS[name]);
    assert.ok(from < to, name);
  });
});

test('goods told stand on their boards and under the next, whatever the shelf is', () => {
  let rows = 0;
  for (const goods of [...Object.keys(GOODS), ['tins', 'bottles', 'boxes']])
    for (const [wide, high, shelves] of [
      [1.2, 1.3, 3],
      [4, 2, 6],
      [9, 2.4, 7],
    ]) {
      // prettier-ignore
      const into = gatherStock(table()),
        { boards } = displayShelves(into, { wide, high, shelves, sides: 2, goods, tickets: null, seed: 5 }),
        levels = boards.map(({ at, high: room }) => [at.elements[13], room]);
      for (const row of into.stock) {
        const [[x0, x1], [y0, y1]] = boxOf(row);
        const hangs = goods === 'hung'; // it reaches up to the rail, the others stand on their board
        assert.ok(
          levels.some(([y, room]) => (hangs ? Math.abs(y + room - y1) < 0.02 : Math.abs(y - y0) < 1e-6) && y1 - y0 <= room),
          `${goods}: ${y0} to ${y1}`,
        );
        assert.ok(x0 > -wide / 2 && x1 < wide / 2, `${goods} lie within ${wide} m`);
        rows++;
      }
    }
  assert.ok(rows > 400, `${rows} rows were looked at`);
});

test('without a painter a shelf draws its goods itself, and a painter costs no faces', () => {
  const [drawn, told] = [table(), gatherStock(table())];
  for (const into of [drawn, told]) shelfGoods(into, { wide: 2, deep: 0.3, high: 0.3, goods: 'tins' });
  assert.ok(drawn.polished.count > 0);
  assert.equal(
    STUFFS.reduce((sum, stuff) => sum + told[stuff].count, 0),
    0,
  );
  assert.ok(told.stock.length > 2);
  assert.deepEqual(Object.keys(told), STUFFS, 'whoever goes through the builders does not meet the rows');
});

// The gap behind the last good counts too: a painted block ends behind it, and through a wall rack's board one saw its sides.
test('no goods come out behind the shelf they stand on', () => {
  for (const goods of Object.keys(GOODS))
    for (const deep of [0.12, 0.2, 0.26, 0.3, 0.4, 0.6]) {
      const [drawn, told] = [table(), gatherStock(table())];
      for (const into of [drawn, told]) shelfGoods(into, { wide: 2, deep, high: 1.3, goods });
      const backs = [
        ...told.stock.map(row => boxOf(row)[2][0]),
        new Box3().setFromArray(drawn[GOODS[goods].stuff].parts(false).position).min.z,
      ];
      assert.ok(
        Math.min(...backs) >= -deep / 2 - 1e-6,
        `${goods} on ${deep} m: ${(-deep / 2 - Math.min(...backs)).toFixed(3)} m behind it`,
      );
    }
});

test('a form or goods that are not there are refused by name', () => {
  assert.throws(() => tellRow(gatherStock(table()), {}, { form: 'cube', size: [1, 1, 1] }), /no form "cube"/);
  assert.throws(() => shelfGoods(table(), { goods: 'stars' }), /no goods "stars"/);
});

test('every thing of a market is built in three forms, on the floor and within the room it says it takes', () => {
  const FORMS = {
    longShelves: [{}, { wide: 3, sides: 1 }, { wide: 11, high: 2.3, shelves: 7 }],
    coolShelves: [{}, { wide: 6, shelves: 4 }, { wide: 1.3, high: 1.5, shelves: 3 }],
    coolDoors: [{}, { wide: 0.8, doors: 1 }, { wide: 6, doors: 8, high: 2.2 }],
    coolChest: [{}, { parts: 1, wide: 1.1, lids: false }, { wide: 4, parts: 6 }],
    fruitStand: [{}, { sides: 2, wide: 4 }, { rows: 4, wide: 1.2 }],
    breadStand: [{}, { rows: 2 }, { wide: 3.6 }],
    fishCounter: [{}, { wide: 1.4 }, { wide: 5 }],
    freshCounter: [{}, { wide: 1.4 }, { wide: 5 }],
    meatCounter: [{}, { wide: 1.4 }, { wide: 5 }],
    checkout: [{}, { counter: { wide: 2.4 } }, { counter: { wide: 4.4, wing: 0 }, sign: { isOpen: false } }],
    shoppingTrolley: [{}, { long: 0.7, high: 0.95 }, { count: 2 }],
    trolleyRow: [{}, { count: 3 }, { count: 20 }],
    handBaskets: [{}, { count: 1 }, { count: 14 }],
    watchedWay: [{}, { wide: 0.9, arms: true }, { wide: 3 }],
    palletPile: [{}, { wide: 0.8, deep: 0.6 }, { goods: { goods: 'boxes' } }],
    clothesRail: [{}, { wall: true, wide: 3 }, { shelf: true, high: 1.3 }],
    dressForm: [{}, { high: 1.2 }, { skirt: 0x222222, hem: 0.2 }],
    shopFront: [{}, { door: 0, wide: 3 }, { shut: 1, side: true, wide: 12 }],
  };
  let built = 0;
  for (const [name, forms] of Object.entries(FORMS))
    for (const told of forms) {
      const into = table(),
        { usual } = MARKET[name];
      buildThing(into, name, told);
      let [low, high] = [Infinity, -Infinity];
      for (const stuff of STUFFS)
        for (let i = 1; i < into[stuff].count; i += 3) {
          low = Math.min(low, into[stuff].positions[i]);
          high = Math.max(high, into[stuff].positions[i]);
        }
      assert.ok(
        low > -0.011 && (low < 0.03 || told.wall), // on brackets from a wall it hangs
        `${name} ${JSON.stringify(told)} stands at ${low.toFixed(3)} m`,
      );
      const { high: says } = MARKET[name].takesRoom?.({ ...usual, ...told }) ?? {};
      if (says && !told.counter && name !== 'checkout')
        assert.ok(high < says + 0.6, `${name} is ${high.toFixed(2)} m high and says ${says}`);
      built++;
    }
  assert.equal(built, Object.keys(FORMS).length * 3);
});

// The least and the greatest of what a table of builders holds, along x, y and z.
function boundsOf(into) {
  const bounds = [0, 1, 2].map(() => [Infinity, -Infinity]);
  for (const stuff of Object.keys(into))
    for (let i = 0; i < into[stuff].count; i++) {
      const [span, value] = [bounds[i % 3], into[stuff].positions[i]];
      span[0] = Math.min(span[0], value);
      span[1] = Math.max(span[1], value);
    }
  return bounds;
}

test('cloth that hangs goes in waves from its shoulder to its hem, and looks the way its faces do', () => {
  const { position: p, normal: n, index } = formShape(STOCK_FORMS.garment),
    middles = height => {
      const by = new Map();
      for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i + 1] - height) < 1e-6) by.set(p[i + 2].toFixed(4), [...(by.get(p[i + 2].toFixed(4)) ?? []), p[i]]); // prettier-ignore
      return [...by.values()].map(xs => (Math.min(...xs) + Math.max(...xs)) / 2);
    },
    sway = height => Math.max(...middles(height)) - Math.min(...middles(height));
  assert.ok(sway(0) > 0.3 && sway(0.5) > 0.1 && sway(0.5) < sway(0), `${sway(0)} at the hem, ${sway(0.5)} half way up`);
  assert.ok(sway(0.965) < 1e-6, 'the shoulder is straight');
  // as large as a coat is, for a metre each way its waves are far steeper
  const SIZE = new Vector3(0.055, 1, 0.46),
    corner = i => new Vector3().fromArray(p, i * 3).multiply(SIZE),
    looks = i => new Vector3().fromArray(n, i * 3).divide(SIZE).normalize(); // prettier-ignore
  let [agree, all] = [0, 0];
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => index[i + k]),
      face = corner(b)
        .sub(corner(a))
        .cross(corner(c).sub(corner(a)));
    if (face.length() < 1e-12) continue;
    face.normalize();
    all++;
    if ([a, b, c].every(i => face.dot(looks(i)) > 0.5)) agree++;
  }
  assert.ok(agree / all > 0.9, `${agree} of ${all} faces look where their corners do`);
  // a closed skin: each edge between two faces is gone along once each way, so no face is turned inward and none lets one see through
  const name = i => [0, 1, 2].map(k => p[i * 3 + k].toFixed(4)).join(),
    edges = new Map();
  for (let i = 0; i < index.length; i += 3)
    for (const [from, to] of [
      [0, 1],
      [1, 2],
      [2, 0],
    ]) {
      // prettier-ignore
      const [one, other] = [name(index[i + from]), name(index[i + to])];
      if (one !== other) edges.set(`${one} ${other}`, (edges.get(`${one} ${other}`) ?? 0) + 1);
    }
  const twice = [...edges.values()].filter(many => many > 1).length;
  assert.equal(twice, 0, `${twice} edges have two faces that look opposite ways`);
});

test('a shop of the mall takes the goods of a world for those it names, and leaves its own list alone', () => {
  const PILLS = { form: 'carton', wide: 0.09, high: 0.06, deep: 0.05, labels: ['pills'] },
    before = structuredClone(MALL_USES.chemistShop),
    use = stockedWith(MALL_USES.chemistShop, { boxes: [PILLS] }, { tickets: ['price'] }),
    shelves = use.filter(({ thing }) => thing === 'displayShelves');
  assert.deepEqual(MALL_USES.chemistShop, before);
  assert.equal(use.length, before.length);
  for (const { told } of shelves) {
    assert.ok(told.goods.includes(PILLS) && told.goods.includes('bottles') && !told.goods.includes('boxes'));
    assert.deepEqual(told.tickets, ['price']);
  }
  const into = gatherStock(table());
  displayShelves(into, { ...shelves[0].told, seed: 3 });
  assert.ok(into.stock.some(({ label }) => label === 'pills') && into.stock.some(({ label }) => label === 'price'));
  assert.equal(stockedWith(MALL_USES.shoeShop, { boxes: PILLS })[0], MALL_USES.shoeShop[0], 'what holds none of them stays');
});

test('a kerb with its bumper is as long as its cabinet, before it and in the room it takes, whatever the cabinet is told', () => {
  for (const name of ['coolShelves', 'coolDoors', 'fishCounter', 'freshCounter', 'meatCounter'])
    for (const told of [{}, { wide: 4 }, { color: 0xffffff }, { kerb: { step: 0, out: 0.2 } }]) {
      const [guarded, bare] = [table(), table()],
        { usual, takesRoom } = MARKET[name],
        made = buildThing(guarded, name, told);
      buildThing(bare, name, { ...told, kerb: null });
      const [front, face] = [guarded, bare].map(into => boundsOf(into)[2][1]),
        rail = made.kerb.rail,
        [size, without] = [told, { ...told, kerb: null }].map(all => takesRoom({ ...usual, ...all })),
        out = told.kerb?.out ?? 0.11;
      assert.equal(rail.wide, size.wide, `${name}: the bumper is as long as the cabinet`);
      assert.ok(Math.abs(rail.at.elements[13] - 0.26) < 1e-6, `${name}: the bumper is low`);
      assert.ok(front > face, `${name} ${JSON.stringify(told)}: the bumper stands before the face`);
      assert.ok(front <= size.deep - size.back + 0.03, `${name}: ${front.toFixed(3)} is within the room it takes`);
      const top = size.deep - without.deep;
      assert.ok(top > 0 && top < out, `${name}: without a kerb it takes less, but for its top or its handles`);
    }
  const chest = buildThing(table(), 'coolChest', { wide: 3 });
  assert.deepEqual(
    chest.kerb.map(({ rail }) => [Math.sign(rail.at.elements[14]), rail.wide]),
    [
      [1, 3],
      [-1, 3],
    ],
    'a chest has one on both its long sides',
  );
});

test('posters and the names of departments hold their words within them, in three forms', () => {
  const FORMS = {
    pricePoster: [
      { title: { text: 'ELMA' }, price: { text: '39,90' } },
      { wide: 1, high: 1.4, title: { text: 'TAZE EKMEK', fit: 0.85 }, price: { text: '12', high: 0.5, fit: 0.85 } },
      { drop: 0, thick: 0.02, head: 0, title: null, price: { text: '7' } },
    ],
    departmentBand: [
      { words: { text: 'MANAV' } },
      { wide: 14, high: 1, words: { text: 'ET VE TAVUK', high: 0.4 } },
      { wide: 3, strip: 0, glow: 0, words: { text: 'BALIK', fit: 2 } },
    ],
  };
  for (const [name, forms] of Object.entries(FORMS))
    for (const told of forms) {
      const [whole, bare] = [table(), table()],
        silent = Object.fromEntries(Object.keys(MARKET[name].recipe).slice(1).map(part => [part, null])); // prettier-ignore
      whole.iron = whole.glow = whole.metal;
      bare.iron = bare.glow = bare.metal;
      buildThing(whole, name, told);
      buildThing(bare, name, { ...told, ...silent });
      const [all, board] = [boundsOf(whole), boundsOf(bare)];
      for (const axis of [0, 1])
        assert.ok(
          all[axis][0] >= board[axis][0] - 1e-6 && all[axis][1] <= board[axis][1] + 1e-6,
          `${name} ${JSON.stringify(told)}: the words are within the board`,
        );
      assert.ok(all[2][1] > board[2][1], `${name}: the words are on its face`);
    }
});

test('a shop of the mall is fitted out in a small, a deep and a broad room', () => {
  for (const use of Object.keys(MALL_USES))
    for (const [wide, deep] of [
      [5, 6],
      [6, 14],
      [16, 9],
    ]) {
      // prettier-ignore
      const room = startRoom(use, { x: 0, z: 0 }, { surfaces: STUFFS });
      gatherStock(room.B);
      furnishRoom(room, use, { wide, deep, doors: [[0, deep / 2]] });
      const parts = STUFFS.reduce((sum, stuff) => sum + room.B[stuff].count, 0);
      assert.ok(parts > 3000 && room.solid.length > 1, `${use} in ${wide} x ${deep} m has ${room.solid.length} things that stand`);
    }
});

test('an arcade shares its length among its shops, each with its front in its own open side', () => {
  assert.deepEqual(shareOut([{ wide: 6 }, {}, {}], 20), [6, 7, 7]);
  assert.throws(() => shareOut([{ wide: 16 }, {}, {}], 20), /find no room/);
  for (const [area, along] of [
    [[0, 0, 40, 22], 'x'],
    [[3, -2, 21, 42], 'z'],
    [[0, 0, 30, 14], 'x'],
  ]) {
    // prettier-ignore
    const [x0, z0, x1, z1] = area,
      isOne = z1 - z0 === 14,
      { rooms, shops } = shopArcade({
        area,
        walk: { doors: [{ at: along === 'x' ? [x1, (z0 + z1) / 2 + (isOne ? 3 : 0)] : [(x0 + x1) / 2, z1] }] },
        back: { deep: 6, shops: [{ sign: 'BİR', use: 'shoeShop' }, { sign: 'İKİ', use: 'toyShop' }, { sign: 'ÜÇ', use: 'cafe', wide: 12 }] },
        ...(!isOne && { front: { deep: 6, shops: [{ sign: 'DÖRT', use: 'homeShop' }, { sign: 'BEŞ', use: 'chemistShop' }] } }),
      }),
      building = readBuilding({ name: 'Arcade', outline: [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], storeys: [{ height: 6, rooms }] }); // prettier-ignore
    assert.equal(shops.length, isOne ? 3 : 5);
    assert.equal(building.rooms.length, shops.length + 1);
    const walk = building.rooms.find(({ name }) => name === 'walk'),
      fronts = walk.told.things.filter(({ thing }) => thing === 'shopFront');
    assert.equal(fronts.length, shops.length);
    for (const [i, { wide, middle, out }] of shops.entries()) {
      assert.deepEqual(fronts[i].places[0].slice(0, 2), middle);
      const yaw = fronts[i].places[0][2];
      assert.ok(Math.abs(Math.sin(yaw) - out[0]) < 1e-9 && Math.abs(Math.cos(yaw) - out[1]) < 1e-9, 'it looks into the walk');
      assert.equal(fronts[i].wide, wide);
    }
    for (const cell of building.cells) {
      const { floors } = buildCell(building, cell);
      for (const room of cell.rooms)
        assert.ok(fitRoom(building, room, floors.get(room.id), { isStocked: true }).solids.length > 3, room.name);
    }
  }
});

test('what a shop shows at its front stands by the walk, not at its far wall', () => {
  for (const area of [
    [0, 0, 40, 22],
    [0, 0, 22, 40],
  ]) {
    // prettier-ignore
    const [, , wide, long] = area,
      isX = wide > long,
      use = [{ thing: 'dressForm', against: 'front', along: 0.5 }],
      { rooms } = shopArcade({
        area,
        walk: { doors: [{ at: isX ? [wide, long / 2] : [wide / 2, long] }] },
        back: { deep: 7, shops: [{ sign: 'BİR', use }] },
        front: { deep: 7, shops: [{ sign: 'İKİ', use }] },
      }),
      building = readBuilding({ name: 'A', outline: [[0, 0], [0, long], [wide, long], [wide, 0]], storeys: [{ height: 6, rooms }] }), // prettier-ignore
      middle = (isX ? long : wide) / 2;
    let seen = 0;
    for (const cell of building.cells) {
      const { floors } = buildCell(building, cell);
      for (const room of cell.rooms.filter(({ told }) => told.use))
        for (const { builders, matrix } of fitRoom(building, room, floors.get(room.id)).fits)
          for (const { positions, count } of Object.values(builders)) {
            if (!count) continue;
            corner.fromArray(positions).applyMatrix4(matrix);
            const off = Math.abs((isX ? corner.z : corner.x) - middle);
            assert.ok(off > 4 && off < 6, `it stands ${off.toFixed(1)} m from the middle of the walk, whose edge is at 4 m`);
            seen++;
          }
    }
    assert.ok(seen > 1, `${seen} forms were looked at`);
  }
});

test('clothes hang from their rail and end over the floor', () => {
  for (const told of [{}, { wide: 3, wall: true, high: 1.7 }, { high: 1.3, foot: 0.2 }]) {
    const high = told.high ?? 1.5,
      into = gatherStock(table());
    buildThing(into, 'clothesRail', told);
    assert.ok(into.stock.length > 0);
    for (const row of into.stock) {
      const [, [low, top]] = boxOf(row);
      assert.ok(high - top > 0.01 && high - top < 0.06, `its shoulders are ${(high - top).toFixed(3)} m under the rail`);
      assert.ok(low > (told.foot ?? 0.34) - 0.01, `its hem is at ${low.toFixed(2)} m`);
    }
  }
});

test('a freezer is well filled, and its goods stay under the lids', () => {
  for (const told of [{}, { parts: 1, wide: 1.1, lids: false }, { wide: 4, parts: 6 }]) {
    const into = gatherStock(table());
    buildThing(into, 'coolChest', told);
    for (const row of into.stock) {
      const [, [, top]] = boxOf(row);
      assert.ok(top > 0.88 - 0.2 && top < 0.88 - 0.04, `they reach ${top.toFixed(2)} m, the rim is at 0.88 m`);
    }
  }
});

test('nearly all of a label is read from before a good, whatever its form', () => {
  for (const name of FORM_NAMES) {
    const { round } = STOCK_FORMS[name],
      sharp = 1 - 2 / round,
      seen = labelAcross(0.86, sharp) - labelAcross(-0.86, sharp); // what lies further out is seen too aslant
    assert.ok(seen > 0.85, `${name} shows ${seen.toFixed(2)} of its label`);
    assert.ok(Math.abs(labelAcross(0, sharp) - 0.5) < 1e-9 && labelAcross(0.5, sharp) > labelAcross(0.3, sharp));
  }
});

test('machines that serve and a lit cross stand before their wall, and say what they are told', () => {
  for (const name of ['bankMachine', 'ticketMachine', 'crossSign']) {
    const into = table();
    buildThing(into, name, {});
    const [[, right], [foot, top], [back, front]] = boundsOf(into);
    assert.ok(back > -0.005, `${name} is in its wall by ${back} m`);
    if (name === 'crossSign') assert.ok(front > 0.85 && right < 0.1, 'the cross stands out from the wall');
    else assert.ok(foot >= 0 && top < 2.1, `${name} stands on its floor, ${top} m high`);
  }
  const sizes = [1, 4].map(lines => {
    const into = table();
    buildThing(into, 'crossSign', { lines });
    return Object.values(into).reduce((sum, { count = 0 }) => sum + count, 0);
  });
  assert.ok(sizes[1] > sizes[0], 'more lines of light within the cross');
});

test('a stationary visitor sees the shelves revealed by a door and only those still in the room', t => {
  const before = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {} }) }) };
  t.after(() => (before === undefined ? delete globalThis.document : (globalThis.document = before)));
  const stock = createGoodsStock({ labels: {}, size: 8 }),
    camera = new PerspectiveCamera(),
    room = new Group(),
    shelf = new Group(),
    into = gatherStock(table());
  t.after(() => stock.dispose());
  camera.position.z = 2;
  camera.updateMatrixWorld();
  tellRow(into, {}, { form: 'tin', size: [0.07, 0.12, 0.07], count: [3, 1, 2] });
  const set = stock.stand(into.stock);
  shelf.add(set.mesh);
  room.add(shelf);
  stock.update(camera);
  assert.deepEqual(stock.told, { rows: 1, near: 3 });
  const [tins] = stock.near.children,
    version = tins.instanceMatrix.version;
  stock.update(camera);
  assert.equal(tins.instanceMatrix.version, version);
  room.visible = false;
  stock.update(camera);
  assert.deepEqual(stock.told, { rows: 0, near: 0 });
  assert.equal(set.mesh.geometry.attributes.aCount.array[3], 0);
  room.visible = true;
  stock.update(camera);
  assert.equal(set.mesh.geometry.attributes.aCount.array[3], 0.5);
  set.light([1, 0, 0, 0], [0.5, 0.5, 0.5]);
  stock.update(camera);
  assert.equal(tins.geometry.attributes.aInteriorLamp.array[0], 0.5);
  set.dispose();
  stock.update(camera);
  assert.equal(tins.count, 0);
  assert.deepEqual(stock.told, { rows: 0, near: 0 });
});
