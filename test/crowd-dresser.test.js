// What the people of a crowd wear, from their kinds' rows: three worlds, each with a people of its own, and none of them the engine's.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createCrowdDresser, lookSeed } from '../geometry/people/crowd-dresser.js';
import { DEFAULT_CROWD_LOOKS } from '../geometry/people/crowd-looks.js';
import { crowdHead } from '../geometry/people/crowd-head.js';
import { createCrowdLookBuilder } from '../geometry/people/crowd-look.js';
import { todaysCrowd } from '../geometry/people/crowd-today.js';
import { CROWD_DYE, CROWD_PANTS, PAINTED_SKIN } from '../geometry/people/crowd-weld.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { STUDENT_LOOKS } from '../geometry/people/looks-students.js';
import { TODAY_LOOKS } from '../geometry/people/looks-today.js';
import { wardrobeOf } from '../geometry/people/peoples-today.js';
import { STREET_TRADES, tradesOf } from '../geometry/people/street-trades.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';

const first = (_index, _salt, list) => list[0],
  last = (_index, _salt, list) => list.at(-1),
  nameAt = ({ looks }, index) => looks[index][0];

function world(...peoples) {
  const kinds = createKindList();
  for (const [name, row] of peoples) defineKind('people', name, row, { list: kinds });
  return createCrowdDresser({ looks: DEFAULT_CROWD_LOOKS, kinds });
}

test('a people written out in its row joins the table after the looks that stand, and theirs keep their seeds', () => {
  const station = world([
    'pilots',
    {
      title: 'Pilots',
      looks: [{ garb: 'tunic', item: 'torch', either: [[{ h: 1.1 }, { h: 0.9 }]] }],
      look: { skin: 0x3a6fd0, hair: 0xe8f0ff },
    },
  ]);
  const { lookOf, palette } = station.dress({ kind: 'pilots' }),
    worn = lookOf({}, 0, first);
  assert.ok(worn >= DEFAULT_CROWD_LOOKS.length);
  assert.deepEqual(station.looks[worn][1].gear, ['torch']);
  assert.deepEqual(station.looks.slice(0, DEFAULT_CROWD_LOOKS.length), DEFAULT_CROWD_LOOKS);
  assert.deepEqual(palette, { skins: [0x3a6fd0], hair: [0xe8f0ff] });
  // whoever holds their standard is one of them, with the pole and nothing else in the hands
  const bearer = station.looks[lookOf({ held: {} }, 0, first)][1];
  assert.equal(bearer.h, 1.1);
  assert.ok(bearer.fist && !bearer.gear.includes('torch') && !bearer.either);
});

test("a people's own words hold over whatever it wears, by the part each plays and in another's dress", () => {
  const town = world(
      ['fishers', { roles: { sell: ['basket'], other: ['walker', 'hood'] }, look: { h: 1.2 } }],
      ['watch', { looks: ['soldier'], armed: true }],
    ),
    fishers = town.dress({ kind: 'fishers' }),
    sells = fishers.lookOf({ role: 'sell' }, 0, first),
    walks = fishers.lookOf({ role: 'walk' }, 0, last);
  assert.equal(nameAt(town, sells), 'basket, fishers');
  assert.equal(nameAt(town, walks), 'hood, fishers');
  assert.equal(town.looks[sells][1].h, 1.2);
  const basket = DEFAULT_CROWD_LOOKS.findIndex(([name]) => name === 'basket');
  assert.equal(town.looks[sells][2], lookSeed(basket), 'they are the same people as wear it elsewhere');
  const dressedUp = town.dress({ kind: 'fishers', uniform: 'watch' }).lookOf({ role: 'sell' }, 0, first);
  assert.equal(nameAt(town, dressedUp), 'soldier, fishers');
});

test('one people is dressed once, and one that is not known is refused by the nearest name', () => {
  const city = world(['couriers', { looks: ['cap'] }]);
  assert.equal(city.dress({ kind: 'couriers' }), city.dress({ kind: 'couriers' }));
  assert.equal(city.looks.length, DEFAULT_CROWD_LOOKS.length, 'a people that wears what there is adds nothing');
  assert.throws(() => city.dress({ kind: 'courier' }), /no people "courier"\. Did you mean "couriers"/);
});

test('a whole people has hands of another color, near and far, and the skin of their arms and faces stays their own', () => {
  const blue = 0x3f6fae,
    { buildBody } = createFigureBuilder(),
    build = createCrowdLookBuilder({ buildBody });
  for (const wears of [{ garb: 'tunic' }, { garb: 'tunic', person: {} }]) {
    const dyers = world(['dyers', { looks: [wears], look: { hands: { skin: blue } } }], ['pale', { looks: [wears] }]),
      look = kind => dyers.looks[dyers.dress({ kind }).lookOf({}, 0, first)][1],
      made = build(look('dyers'), 7).figures,
      others = !wears.person && build(look('pale'), 7).figures;
    made.forEach((figure, level) => {
      let dyed = 0;
      figure.aPalette.forEach((slot, i) => {
        if (slot !== PAINTED_SKIN) return;
        dyed++;
        const [red, , deep] = figure.color.subarray(i * 3, i * 3 + 3);
        assert.ok(deep > red * 2, 'blue');
        assert.ok(Math.abs(figure.position[i * 3]) > 0.09 && figure.position[i * 3 + 1] < 1.1, 'a hand, and no more of them');
      });
      assert.ok(dyed > 20, `level ${level}: ${dyed}`);
      if (others) assert.equal(figure.position.length, others[level].position.length, 'at no further cost');
    });
  }
  // the near hands, whose fingers bend, are of the same color
  const near = { garb: 'tunic', person: {}, skin: 0xd8a888, hair: 0x30241c },
    { flesh, hands } = crowdHead(buildBody, { ...near, hands: { skin: blue } }, 7),
    bare = crowdHead(buildBody, near, 7).flesh;
  assert.ok(hands);
  let changed = 0;
  for (let i = 0; i < flesh.color.length; i += 4)
    if (flesh.color[i] !== bare.color[i]) {
      assert.ok(flesh.color[i + 2] > flesh.color[i] * 2);
      changed++;
    }
  assert.ok(changed > 200);
});

test('people of today told to have hands of another color have them, holding what they held', () => {
  const blue = 0x3f6fae,
    today = todaysCrowd({ looks: TODAY_LOOKS }),
    list = createKindList();
  defineKind('people', 'dyers', { title: 'Dyers', look: { hands: { skin: blue }, skin: 0xc09070 } }, { list });
  const { looks, dress } = createCrowdDresser({ looks: today.looks, byRole: today.byRole, kinds: list }),
    { lookOf, palette } = dress({ kind: 'dyers' }),
    [name, look] = looks[lookOf({ role: 'phone' }, 0, first)],
    before = today.looks.find(([known]) => name.startsWith(known))[1];
  assert.deepEqual(look.hands, { ...before.hands, skin: blue });
  assert.deepEqual(palette.skins, [0xc09070]);
  const marks = { c1: CROWD_DYE, c2: CROWD_PANTS, skin: 0xededed, hair: 0x0000e7 },
    stained = one =>
      today.buildCrowdLook({ ...marks, ...one }, 7).figures.map(({ aPalette }) => aPalette.filter(slot => slot === PAINTED_SKIN).length);
  for (const count of stained(look)) assert.ok(count > 20, `${count} points of blue`);
  assert.deepEqual(stained(before), [0, 0, 0]);
});

test('who is told a look by its name has that, and works in the street by their part', () => {
  const today = todaysCrowd({ looks: wardrobeOf({ city: 'turkish' }), characters: tradesOf() }),
    { looks, dress } = createCrowdDresser({ looks: today.looks, byRole: today.byRole }),
    { lookOf } = dress({ kind: 'city' }),
    named = member => looks[lookOf(member, 0, first)][0];
  assert.equal(named({ role: 'play', look: 'old lute player' }), 'old lute player');
  assert.equal(named({ role: 'serve' }), 'waiter');
  assert.ok(!STREET_TRADES.some(({ name }) => name === named({ role: 'walk', look: 'nobody here' })));
  assert.throws(() => tradesOf('juggler'), /Unknown trade/);
});

test('a look that is not worn at a place is nobody’s there by chance, but whose row names it', () => {
  const today = todaysCrowd({ looks: wardrobeOf({ city: 'turkish' }) }),
    { looks, dress } = createCrowdDresser({ looks: today.looks, byRole: today.byRole }),
    everyone = group => {
      const { lookOf } = dress({ kind: 'city', ...group });
      return new Set(
        today.byRole.walk.map((_, n) => looks[lookOf({ role: 'walk' }, 0, (_index, _salt, list) => list[n % list.length])][0]),
      );
    },
    [some] = today.byRole.walk;
  assert.ok(everyone({}).has(some));
  const others = everyone({ without: [some] });
  assert.ok(!others.has(some) && others.size > 3);
  assert.equal(looks[dress({ kind: 'city', without: [some] }).lookOf({ role: 'walk', look: some }, 0, first)][0], some);
});

test('a look met only out of doors is on nobody who is in a room, whatever they do there', () => {
  const { looks, byRole } = todaysCrowd({ looks: TODAY_LOOKS.map(look => ({ ...look, onlyOutside: look.does.includes('phone') })) }),
    outside = new Set(TODAY_LOOKS.filter(({ does }) => does.includes('phone')).map(({ name }) => name)),
    place = createCrowdDresser({ looks, byRole }).dress({ kind: 'city' }),
    worn = member =>
      Array.from({ length: 400 }, (_, i) => looks[place.lookOf(member, i, (index, _salt, list) => list[index % list.length])][0]);
  for (const role of ['walk', 'sit', 'talk', 'draw'])
    assert.ok(
      worn({ role, inRoom: true }).every(name => !outside.has(name)),
      role,
    );
  assert.ok(worn({ role: 'phone' }).every(name => outside.has(name)));
  const same = todaysCrowd().byRole;
  assert.ok(
    Object.keys(same).every(role => !role.endsWith('indoors')),
    'nothing is told twice where all are met everywhere',
  );
});

test('who is dressed for sport wears nothing else, sits or walks as they may, and nobody else wears that', () => {
  const { looks, byRole } = todaysCrowd({ looks: wardrobeOf({ season: 'warm', city: 'turkish', looks: STUDENT_LOOKS }) }),
    forSport = new Set(STUDENT_LOOKS.filter(({ does }) => does.includes('sport')).map(({ name }) => name)),
    place = createCrowdDresser({ looks, byRole }).dress({ kind: 'city' }),
    share = member =>
      Array.from({ length: 300 }, (_, i) => looks[place.lookOf(member, i, (index, _salt, list) => list[index % list.length])][0]).filter(
        name => forSport.has(name),
      ).length / 300;
  for (const role of ['walk', 'sit', 'talk'])
    assert.deepEqual([share({ role, dressedFor: 'sport', inRoom: true }), share({ role })], [1, 0], role);
  assert.equal(looks.length - forSport.size, 22, 'they take the place of no other look');
  const town = todaysCrowd(),
    street = createCrowdDresser({ looks: town.looks, byRole: town.byRole }).dress({ kind: 'city' });
  assert.ok(
    street.lookOf({ role: 'walk', dressedFor: 'sport' }, 3, (_index, _salt, list) => list[0]) >= 0,
    'as those who walk, where no look is for it',
  );
});
