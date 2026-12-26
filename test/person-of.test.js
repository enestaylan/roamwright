import assert from 'node:assert/strict';
import test from 'node:test';
import { headAhead, headMesh } from '../geometry/people/head-mesh.js';
import { headFromText } from '../geometry/people/head-mesh-text.js';
import { clothesAhead, partsFor } from '../geometry/people/clothes-ahead.js';
import { clothesOf } from '../geometry/people/clothes-of.js';
import { garment, hangAhead, seedOf } from '../geometry/people/garment-fit.js';
import { garmentFromText, netFromText } from '../geometry/people/garment-data.js';
import { hungFrom } from '../geometry/people/garment-sew.js';
import { netAhead } from '../geometry/people/body-net.js';
import { numbersAsText, textAsNumbers } from '../geometry/meshes/number-text.js';
import { cutsOf } from '../geometry/people/outfit.js';
import { BEARDS, CUTS } from '../geometry/people/hair-cuts.js';
import { measuresOf } from '../geometry/people/face-measures.js';
import { ofPeople } from '../geometry/people/people-look.js';
import { light, personOf } from '../geometry/people/person-of.js';
import { GARMENTS } from '../geometry/people/garment-kinds.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';
import { createFigureBuilder } from '../index.js';
import { FORE_R } from '../geometry/bodies/figure-bones.js';

const GARBS = ['tunic', 'leather', 'armor', 'robe', 'gown', 'fur', 'skin'];

test('someone is the same person whenever they are made, and nobody else', () => {
  const look = { skin: 0xc09a7a, hair: 0x3a2a1e };
  assert.deepEqual(personOf(look, 7), personOf(look, 7));
  const faces = Array.from({ length: 60 }, (_, seed) => personOf(look, seed).traits);
  for (let i = 0; i < faces.length; i++)
    for (let j = 0; j < i; j++) {
      let apart = 0;
      for (const name of Object.keys(faces[i])) apart += Math.abs(faces[i][name] - faces[j][name]);
      assert.ok(apart > 1.2, `faces ${i} and ${j} are ${apart.toFixed(2)} apart`);
    }
});

test('what is known of someone goes over what chance gives them', () => {
  const known = { age: 0.77, traits: { nose: 1.3 }, hair: { recede: 0.6 } },
    plain = personOf({ skin: 0xc09a7a }, 3),
    made = personOf({ skin: 0xc09a7a, person: known }, 3);
  assert.equal(made.age, 0.77);
  assert.equal(made.traits.nose, 1.3);
  assert.equal(made.traits.jaw, plain.traits.jaw);
  assert.equal(made.hair.recede, 0.6);
  assert.equal(made.hair.cut, plain.hair.cut);
});

test('a people has a face, years, hair and eyes of its own, and pale hair does not make them old', () => {
  const list = createKindList(),
    face = { man: { years: 0.15, spread: 0.7, jaw: 0.4, eyes: [0x111111, 0x222222], hair: { brow: 0.5 } } };
  defineKind('people', 'tall', { title: 'Tall ones', face }, { list });
  const look = { people: 'tall', skin: 0x2a2627, hair: 0xc8c8cc },
    all = Array.from({ length: 40 }, (_, seed) => personOf(ofPeople(look, list), seed * 7919 + 1)),
    other = personOf({ ...look, people: undefined }, 1);
  assert.ok(all.every(({ age }) => age < 0.4) && other.age > 0.7);
  assert.ok(all.every(({ iris, hair }) => face.man.eyes.includes(iris) && hair.brow === 0.5));
  assert.equal(new Set(all.map(({ iris }) => iris)).size, 2);
});

test('the blackest skin keeps enough of its colour to be lit, and lips and brows of a tone of their own', () => {
  const { skin, lips, hair } = personOf({ skin: 0x111118, hair: 0xd8d8dc }, 4);
  assert.ok(light(skin) > light(0x111118) && light(skin) < 0.22);
  assert.ok(light(lips) > light(skin) * 1.1 && light(lips) < light(skin) * 4);
  assert.ok(light(hair.browColour) < light(hair.colour));
});

test('a fresh wound on the face is an open cut, a healed one is not', () => {
  const wound = [47, 19, 31, -26, 6, 3];
  assert.deepEqual(personOf({ wound }, 1).scars, [wound.slice(0, 5)]);
  assert.equal(personOf({ wound }, 1).raw, true);
  assert.equal(personOf({ wound, healed: 1 }, 1).raw, undefined);
});

test('women, children, the old and the heavy differ as they do in life', () => {
  const mean = (look, trait) => Array.from({ length: 40 }, (_, seed) => personOf(look, seed).traits[trait]).reduce((a, b) => a + b) / 40;
  assert.ok(mean({ fem: 1 }, 'jaw') < mean({}, 'jaw'));
  assert.ok(mean({ child: 1 }, 'eye') > mean({}, 'eye'));
  const share = (look, part, whole) => {
    const faces = Array.from({ length: 12 }, (_, seed) => measuresOf(personOf(look, seed).traits));
    return faces.reduce((sum, face) => sum + part(face) / face[whole], 0) / faces.length;
  };
  const face = ({ noseLong, lipLong, chinLong }) => noseLong + lipLong + chinLong;
  assert.ok(share({ child: 1 }, face, 'skull') < share({ fem: 1 }, face, 'skull') - 0.05, "a child's face is short under the skull");
  assert.ok(share({ child: 1 }, ({ jaw }) => jaw, 'skull') < share({ fem: 1 }, ({ jaw }) => jaw, 'skull') - 0.03, 'and its jaw narrow');
  assert.ok(mean({ w: 1.4 }, 'fat') > mean({}, 'fat') + 0.4);
  assert.ok(personOf({ hair: 0xb0aca6 }, 1).age > 0.7);
  assert.equal(personOf({ fem: 1, beard: 1 }, 1).hair.beard, undefined);
});

test('ordinary faces differ in flesh, in the set of the mouth and brows and in how far their lids come down', () => {
  const { buildBody } = createFigureBuilder({}),
    spread = values => Math.max(...values) - Math.min(...values),
    middle = values => values.toSorted((a, b) => a - b)[values.length >> 1],
    people = look => Array.from({ length: 40 }, (_, seed) => personOf(look, seed * 7919 + 1).traits);
  for (const look of [{}, { fem: 1 }])
    for (const [trait, least] of [
      ['full', 0.5],
      ['corners', 0.6],
      ['browIn', 0.8],
      ['open', 1],
      ['lips', 0.3],
    ])
      assert.ok(spread(people(look).map(face => face[trait])) > least, `${trait} of ${JSON.stringify(look)}`);
  const lids = (age, fem) =>
    middle(
      Array.from(
        { length: 9 },
        (_, i) => buildBody({ h: 1, w: 1, skin: 0xb98f6e, garb: 'tunic', fem, age, person: { age } }, i, 1).lidRest,
      ),
    );
  assert.ok(lids(0.95, 0) > lids(0.1, 0) + 0.05, 'the lids of the old hang lower');
  assert.ok(middle(people({ fem: 1 }).map(({ eye }) => eye)) < 1.05, "women's eyes are open no wider than life");
});

test('every kind of clothes is made of pieces the wardrobe has, few enough that a crowd shares them', () => {
  for (const garb of GARBS)
    for (const fem of [0, 1]) {
      const names = new Set();
      for (let seed = 0; seed < 200; seed++) {
        const clothes = clothesOf({ garb, fem, cloak: 0x333333, ragged: seed % 2 }, seed);
        assert.ok(clothes.every(({ cut }) => GARMENTS[cut]));
        for (const { name } of cutsOf(clothes, fem, false)) names.add(name);
      }
      assert.ok(names.size <= 40, `${garb} of ${names.size} garments`);
    }
});

test('someone bare to the waist wears nothing above it but what is thrown over them', () => {
  const cuts = clothesOf({ garb: 'leather', bare: 1, cloak: 0x333333 }, 4).map(({ cut }) => cut);
  assert.ok(cuts.includes('hose') && cuts.includes('cloak'));
  assert.ok(!cuts.some(cut => ['shirt', 'jack', 'tunic', 'hauberk'].includes(cut)));
});

test('nobody is left with nothing on: bare to the waist, bare of leg or both, something covers the hips, and a woman her breast', () => {
  const hips = new Set(['hose', 'kilt', 'tunic', 'robe']);
  for (const garb of GARBS)
    for (const fem of [0, 1])
      for (const bare of [0, 1])
        for (const legs of [undefined, 'bare'])
          for (let seed = 0; seed < 20; seed++) {
            const clothes = clothesOf({ garb, fem, bare, legs, barefoot: 1, c1: 0x675846 }, seed),
              has = set => clothes.some(({ cut }) => set.has(cut)),
              who = `${garb}, fem ${fem}, bare ${bare}, legs ${legs}: ${clothes.map(({ cut }) => cut)}`;
            assert.ok(has(hips) || has(new Set(['jack'])), who);
            if (fem) assert.ok(has(new Set(['tunic', 'robe', 'shirt', 'hauberk'])), who);
            if (fem && bare)
              assert.ok(
                clothes.every(({ sleeve }) => !sleeve),
                who,
              );
          }
});

test('numbers come back from their text', () => {
  const numbers = [0, 1, -1, 17, -300, 4000, -4000];
  assert.deepEqual([...textAsNumbers(numbersAsText(Int32Array.from(numbers)))], numbers);
});

test('a garment written down hangs as it was hung, and one cut otherwise is refused', () => {
  // a tunic is worn on the body, a cloak thrown over it and gathered in folds of its own
  for (const cut of ['tunic', 'cloak']) {
    const [piece] = cutsOf([{ cut, colour: 0 }], 0, true),
      hung = garment(piece.cut, 0, piece.name, true),
      text = hangAhead(piece, true),
      read = hungFrom(text, piece.cut, 0, true, seedOf(piece.name));
    assert.equal(read.at.length, hung.at.length);
    assert.deepEqual([...read.index], [...hung.index]);
    const off = read.at.reduce((most, v, i) => Math.max(most, Math.abs(v - hung.at[i])), 0);
    assert.ok(off < 1 / 8000, `${cut}: ${off} m`);
  }
  assert.equal(garmentFromText('x'.repeat(30), { start: new Float64Array(9), index: Uint32Array.of(0, 1, 2) }), null);
});

test('a body mesh comes back from its text whole', () => {
  const net = netFromText(netAhead('body', 1, 0.03));
  assert.equal(net.position.length, net.normal.length);
  assert.equal(net.middle.length * 3, net.position.length);
  assert.ok(net.index.every(i => i < net.middle.length));
});

test('the net of a head comes back from its text as it was made', () => {
  const made = headMesh(4),
    read = headFromText(headAhead(4));
  assert.deepEqual([...read.corners], [...made.index.subarray(0, read.corners.length)]);
  assert.ok(read.at.every((v, i) => Math.abs(v - made.at[i]) < 0.02));
  assert.deepEqual(read.loops, made.loops);
});

test('the parts somebody needs are all among those made ahead', () => {
  const look = { garb: 'tunic', cloak: 0x333333 },
    parts = clothesAhead([look]);
  for (let seed = 0; seed < 100; seed++) for (const part of partsFor(look, seed, [1, 0])) assert.ok(parts[part], part);
  assert.deepEqual(partsFor(look, 1, [1]), ['far-0']);
});

test('hair is of no stronger red than grows, and plain hair keeps its colour', () => {
  const strong = ({ hair }) => {
    const [r, b] = [hair.colour >> 16, hair.colour & 255];
    return (r - b) / r;
  };
  assert.ok(strong(personOf({ hair: 0xc8401a }, 2)) < 0.66);
  assert.equal(personOf({ hair: 0x3a2a1e }, 2).hair.colour, 0x3a2a1e);
});

test('no height of a forearm is empty under a sleeve that ends at the elbow', () => {
  const { buildBody } = createFigureBuilder({}),
    look = { h: 1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, hairStyle: 'cropped', person: {} };
  for (const sleeve of [0.36, 0.62])
    for (const lod of [0, 1]) {
      const { parts, head } = buildBody({ ...look, garb: 'tunic', wears: [{ cut: 'tunic', colour: 0x445566, sleeve }] }, 5, lod),
        drawn = new Set();
      for (const { position, index, skinIndex, skinWeight } of [parts, head?.flesh].filter(Boolean)) {
        const onForearm = i =>
          [0, 1, 2, 3].reduce((sum, k) => sum + (skinIndex[i * 4 + k] === FORE_R ? skinWeight[i * 4 + k] : 0), 0) > 127;
        for (let t = 0; t < index.length; t += 3) {
          const corners = [index[t], index[t + 1], index[t + 2]];
          if (!corners.every(onForearm)) continue;
          const heights = corners.map(i => Math.round(position[i * 3 + 1] * 100));
          for (let y = Math.min(...heights); y <= Math.max(...heights); y++) drawn.add(y);
        }
      }
      const [low, high] = [Math.min(...drawn), Math.max(...drawn)];
      assert.ok(high - low > 14, `a forearm of ${high - low} cm`);
      assert.equal(drawn.size, high - low + 1, `sleeve ${sleeve}, level ${lod}`);
    }
});

test('round welts lie on a face as rings, and leave the rest of the look as it was', () => {
  const plain = personOf({ skin: 0xb98f6e }, 5),
    welted = personOf({ skin: 0xb98f6e, welts: 3 }, 5);
  assert.equal(welted.scars.length, 18);
  assert.deepEqual(
    welted.scars[0].slice(0, 2),
    welted.scars[5].slice(2, 4).map((v, i) => (Math.abs(v - welted.scars[0][i]) < 1e-9 ? welted.scars[0][i] : v)),
  );
  assert.deepEqual({ ...welted, scars: null }, { ...plain, scars: null });
});

test('a world adds garments, kinds of clothes, cuts of hair and beards of its own', () => {
  const kinds = createKindList(),
    surcoat = { ...GARMENTS.tunic, usual: { hem: 0.36, sleeve: 0, cuffs: false } };
  defineKind('garment', 'surcoat', surcoat, { list: kinds });
  defineKind(
    'garb',
    'herald',
    L => [
      { cut: 'hose', colour: 0x222222 },
      { cut: 'surcoat', colour: L.c1 },
    ],
    { list: kinds },
  );
  const own = {
      kinds,
      hairCuts: { crest: { ...CUTS.short, long: () => 90, full: 16, like: 'wild' } },
      beards: { forked: { ...BEARDS.long, long: 160, like: 'long' } },
    },
    engine = createFigureBuilder(),
    { buildBody } = createFigureBuilder(own),
    hairs = body => body.head.hair.position.length,
    herald = { person: {}, garb: 'herald', c1: 0x884422, hairStyle: 'crest', beard: 'forked' };
  assert.throws(
    () => engine.buildBody({ person: {}, wears: [{ cut: 'surcoat', colour: 0 }] }, 5, 1),
    /no garment "surcoat"/,
    'another world does not have them',
  );
  const built = [0, 1].map(lod => buildBody(herald, 5, lod));
  for (const body of built) assert.ok(body.parts.position.every(Number.isFinite));
  for (const plainer of [{ hairStyle: 'bald' }, { beard: undefined }])
    assert.ok(hairs(built[0]) > hairs(buildBody({ ...herald, ...plainer }, 5, 0)), JSON.stringify(plainer));
  assert.notDeepEqual(built[1].parts.position, buildBody({ ...herald, garb: 'tunic' }, 5, 1).parts.position);

  // a figure built in steps wears the ones they are like
  const plain = { c1: 0x884422, hair: 0x2b2118 };
  for (const lod of [0, 1])
    assert.deepEqual(
      buildBody({ ...plain, hairStyle: 'crest', beard: 'forked' }, 5, lod).parts.position,
      engine.buildBody({ ...plain, hairStyle: 'wild', beard: 'long' }, 5, lod).parts.position,
    );

  // what is made ahead takes the same kinds
  const parts = clothesAhead([herald], kinds);
  for (const part of partsFor(herald, 5, [1, 0], kinds)) assert.ok(parts[part], part);

  // another world's garment of the same name is another garment
  const others = createKindList();
  defineKind('garment', 'surcoat', { ...GARMENTS.robe }, { list: others });
  const [mine, theirs] = [kinds, others].map(list => cutsOf([{ cut: 'surcoat' }], 0, true, list)[0].name);
  assert.notEqual(mine, theirs);
});
