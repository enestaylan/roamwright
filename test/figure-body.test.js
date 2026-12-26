import assert from 'node:assert/strict';
import test from 'node:test';
import { createBodyOrders, createFigureAssembler, createFigureBuilder, geometryOf, GeometryBuilder } from '../index.js';
import { bladeKind } from '../geometry/props/blade-kind.js';
import { buildTool, lyingFlat } from '../geometry/props/build-tool.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';
import { EYE_L } from '../geometry/bodies/figure-bones.js';
import { handOf } from '../motion/people/figure-fingers.js';
import { HAND_JOINTS } from '../geometry/people/hand-bones.js';

const LOOK = { garb: 'tunic', h: 1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, hairStyle: 'short' };
const vertices = body => body.parts.position.length / 3;
const sameArrays = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

test('the default kit builds a plain person, the same from the same seed, the far body lighter than the near', () => {
  const { buildBody } = createFigureBuilder(),
    near = buildBody(LOOK, 7, 0),
    far = buildBody(LOOK, 7, 1);
  assert.ok(vertices(near) > 2 * vertices(far));
  for (const v of near.parts.position) assert.ok(Number.isFinite(v));
  assert.ok(sameArrays(near.parts.position, createFigureBuilder().buildBody(LOOK, 7, 0).parts.position));
  assert.ok(!sameArrays(near.parts.position, buildBody(LOOK, 8, 0).parts.position));
});

test('a face follows the person across outfits, a beard and different body seeds', () => {
  const { buildBody } = createFigureBuilder();
  const eyes = ({ parts }) => {
    const colours = [];
    for (let i = 0; i < parts.skinIndex.length; i += 4) {
      if (parts.skinIndex[i] !== EYE_L) continue;
      const j = (i / 4) * 3;
      colours.push(parts.color[j], parts.color[j + 1], parts.color[j + 2]);
    }
    return colours;
  };
  for (const faceSeed of [0, 3, 9]) {
    const first = buildBody({ ...LOOK, faceSeed }, 7, 0);
    const later = buildBody({ ...LOOK, faceSeed, beard: 'full', garb: 'armor' }, 18, 0);
    assert.deepEqual(first.eyeP, later.eyeP);
    assert.deepEqual(first.browP, later.browP);
    assert.ok(eyes(first).length);
    assert.deepEqual(eyes(first), eyes(later));
    assert.notDeepEqual(first.eyeP, buildBody(LOOK, 7, 0).eyeP);
  }
});

test("a world's kit is asked what it adds: paint, its own wear and a last touch", () => {
  const asked = { worn: 0, finish: 0 };
  const { buildBody } = createFigureBuilder({
    paints: { blue: { colour: [0, 0, 1], at: () => 1 } },
    worn: fig => {
      asked.worn++;
      assert.equal(fig.L.tattoo, 'blue');
    },
    finish: (parts, L) => {
      asked.finish++;
      assert.ok(parts.position.length > 0 && L.tattoo === 'blue');
    },
  });
  const painted = buildBody({ ...LOOK, tattoo: 'blue' }, 7, 0);
  assert.equal(asked.worn, 1);
  assert.equal(asked.finish, 1);
  const plain = createFigureBuilder().buildBody(LOOK, 7, 0);
  assert.equal(vertices(painted), vertices(plain)); // paint is colour, not geometry
});

test('a look has bands on its arms and rings on its fingers, near by only', () => {
  const { buildBody } = createFigureBuilder(),
    band = { heights: [-0.5, -0.52], width: 0.01, colour: 0xc8c4b8 },
    more = (look, lod = 0) => vertices(buildBody({ ...LOOK, ...look }, 7, lod)) - vertices(buildBody(LOOK, 7, lod)),
    one = more({ armBands: { left: band } });
  assert.ok(one > 0);
  assert.equal(more({ armBands: { left: band, right: band } }), 2 * one);
  assert.equal(more({ armBands: { left: band } }, 1), 0);
  assert.ok(more({ fingerRings: { left: { 1: 0xc8c4b8 } } }) >= 0);
  const plain = buildBody(LOOK, 7, 0).parts,
    ringed = buildBody({ ...LOOK, fingerRings: { left: { 1: 0xc8c4b8 } } }, 7, 0).parts;
  assert.ok(!sameArrays(plain.color, ringed.color));
});

test("a world's own blade is carried, stowed on the back where its row says, and laid loose", () => {
  const leaf = (long, wide) => [
      [0, 0.01, wide / 2],
      [long, 0.001, 0.001],
    ],
    told = hold => {
      const kinds = createKindList();
      defineKind(
        'tool',
        'glaive',
        bladeKind('Glaive', { long: 1.2, wide: 0.1, steel: 0x8a7a62, guard: 0, line: leaf }, { r: 0.016, stow: 'back', ...hold }),
        { list: kinds, replace: true },
      );
      return kinds;
    },
    own = createFigureBuilder({ kinds: told() }),
    slung = createFigureBuilder({ kinds: told({ lies: [0.1, 1.4, 0, -0.3, -0.9, -0.1, 0] }) }),
    armed = own.buildBody({ ...LOOK, item: 'glaive' }, 7, 0),
    elsewhere = slung.buildBody({ ...LOOK, item: 'glaive' }, 7, 0);
  assert.equal(armed.sheaths.kind, 'back');
  assert.ok(vertices(armed) > vertices(own.buildBody(LOOK, 7, 0)));
  assert.ok(!sameArrays(armed.parts.position, elsewhere.parts.position));
  assert.throws(() => own.buildBody({ ...LOOK, item: 'glave' }, 7, 0), /glaive/);
  const gb = new GeometryBuilder();
  buildTool(gb, 'glaive', { at: lyingFlat(), hilt: { iron: 0x6a5a3a } }, { list: own.kit.kinds });
  assert.ok(gb.parts().position.length > 0);
});

test('a hand of other finger bones has its own chains, kept for the same list', () => {
  const long = [0.036, 0.026, 0.023, 0.019];
  assert.equal(handOf(), handOf(HAND_JOINTS));
  assert.equal(handOf(long), handOf(long));
  assert.ok(handOf(long).length.length > handOf().length.length);
});

test('bodies are ordered from a pool, and the page builds them where it has none', async () => {
  const ran = [];
  const pool = {
    pooled: () => true,
    ready: job => ran.push(['ready', job]),
    run: (job, input) => {
      ran.push([job, input.lods ?? input.seed]);
      return job === 'figure bodies' ? Promise.resolve(['far']) : Promise.reject(new Error('no'));
    },
  };
  const orders = createBodyOrders(pool);
  orders.readyBodies();
  const order = orders.orderBodies(LOOK, 7, [1]),
    look = orders.orderCrowdLook(LOOK, 7);
  await Promise.all([order.done, look.done]);
  assert.deepEqual(order.bodies, ['far']);
  assert.ok(look.failed && !look.bodies);
  assert.deepEqual(ran, [
    ['ready', 'figure bodies'],
    ['figure bodies', [1]],
    ['crowd look', 7],
  ]);
  assert.equal(createBodyOrders({ ...pool, pooled: () => false }).orderBodies(LOOK, 7, [1]), null);
});

test('a grilled helm closes the face with bars where a plain helm has its nasal bar, and a far head has fewer of them', () => {
  const { buildBody } = createFigureBuilder(),
    look = { ...LOOK, garb: 'armor', helm: 1 },
    grilled = { ...look, helm: 'grille' },
    frontOf = body => {
      // the furthest forward a vertex stands at the face's height, under the brim
      let front = -Infinity;
      const p = body.parts.position;
      for (let i = 0; i < p.length; i += 3)
        if (p[i + 1] > 1.5 && p[i + 1] < 1.62 && Math.abs(p[i]) < 0.03) front = Math.max(front, p[i + 2]);
      return front;
    };
  const plain = buildBody(look, 7, 0),
    near = buildBody(grilled, 7, 0),
    far = buildBody(grilled, 7, 1);
  assert.ok(vertices(near) > vertices(plain), 'the bars and bands are drawn');
  assert.ok(vertices(near) - vertices(plain) > vertices(far) - vertices(buildBody(look, 7, 1)), 'a far head has fewer bars');
  assert.ok(near.parts.position.every(Number.isFinite));
  assert.ok(frontOf(near) > frontOf(plain), 'the grille stands before the face');
  assert.ok(sameArrays(plain.parts.position, createFigureBuilder().buildBody(look, 7, 0).parts.position), 'a plain helm is as it was');
});

test('a look says who is built: a woman, an old body, a beard, tusks, a hat, a hood, antlers, a helm, mail, a cloak, a scar, a missing hand and a slender build', () => {
  const { buildBody } = createFigureBuilder(),
    { assembleFigure } = createFigureAssembler();
  const plain = buildBody(LOOK, 7, 0),
    count = vertices(plain);
  const another = body => ['position', 'color', 'aTag'].some(name => !sameArrays(body.parts[name], plain.parts[name]));
  const built = look => buildBody({ ...LOOK, ...look }, 7, 0);
  for (const look of [{ fem: 1 }, { age: 1 }, { scar: 1 }, { mail: true }, { helm: 1 }, { hood: 0x445566 }]) {
    const body = built(look);
    assert.ok(another(body), `${Object.keys(look)[0]} makes another body`);
    assert.ok(body.parts.position.every(Number.isFinite), `${Object.keys(look)[0]}: finite places`);
  }
  for (const look of [
    { beard: 'full' },
    { beard: 'goatee' },
    { beard: 'short' },
    { tusks: 1 },
    { hat: 0x6a5a3a },
    { antler: 1 },
    { cloak: 0x778899 },
  ]) {
    const body = built(look);
    assert.ok(vertices(body) > count, `${Object.keys(look)[0]} adds what it draws`);
    assert.ok(body.parts.position.every(Number.isFinite), `${Object.keys(look)[0]}: finite places`);
  }
  assert.ok(vertices(built({ handless: 1 })) < count, 'a missing hand is not drawn');
  // a slender people is as tall and narrower: the whole figure is scaled, not its body rebuilt
  const figureOf = look => {
    const far = buildBody(look, 7, 1),
      near = buildBody(look, 7, 0);
    return assembleFigure(look, 'human', { ...far, geo: geometryOf(far.parts) }, { ...near, geo: geometryOf(near.parts) }).group.scale;
  };
  const plainScale = figureOf(LOOK),
    slender = figureOf({ ...LOOK, slim: 0.8 });
  assert.deepEqual(
    [slender.x, slender.z, slender.y],
    [plainScale.x * 0.8, plainScale.z * 0.8, plainScale.y],
    'slender: as tall, four fifths as broad',
  );
});

test('a mace is built on the shared stowed and drawn weapon path', () => {
  const { buildBody } = createFigureBuilder(),
    plain = buildBody(LOOK, 7, 0),
    mace = buildBody({ ...LOOK, item: 'mace' }, 7, 0),
    far = buildBody({ ...LOOK, item: 'mace' }, 7, 1);
  assert.ok(vertices(mace) > vertices(plain));
  assert.ok(mace.parts.position.every(Number.isFinite));
  assert.ok(far.parts.position.every(Number.isFinite));
  assert.equal(mace.sheaths.kind, 'back');
});

test('a fitted mask joins the body, follows its head and leaves the default figure unchanged', () => {
  const plain = createFigureBuilder().buildBody(LOOK, 7, 0),
    { buildBody } = createFigureBuilder({
      masks: {
        marked: {
          colour: 0xe3ded2,
          markColour: 0x282526,
          marks: [
            {
              points: [
                [0, 0.72],
                [0, 0.18],
              ],
              width: 0.025,
            },
          ],
        },
      },
    }),
    masked = buildBody({ ...LOOK, mask: 'marked' }, 7, 0),
    far = buildBody({ ...LOOK, mask: 'marked' }, 7, 1);
  assert.ok(vertices(masked) > vertices(plain), 'the shell and its openings add geometry');
  assert.ok(vertices(masked) > vertices(far), 'the far mask uses fewer vertices');
  assert.ok(masked.parts.position.every(Number.isFinite), 'finite fitted positions');
  assert.ok(!sameArrays(masked.parts.color, plain.parts.color), 'its lacquer is not skin');
  assert.ok(sameArrays(plain.parts.position, createFigureBuilder().buildBody(LOOK, 7, 0).parts.position));
});

test("a fur look's pelt colours the mantle over its shoulders alone, and without one the furs are built as before", () => {
  const { buildBody } = createFigureBuilder(),
    FURS = { garb: 'fur', h: 1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, fur: 0x7a6248, legs: 'bare' },
    plain = buildBody(FURS, 7, 0),
    named = buildBody({ ...FURS, pelt: 0x7a6248 }, 7, 0),
    white = buildBody({ ...FURS, pelt: 0xdcd8ce }, 7, 0);
  // naming the furs' own colour as the pelt changes nothing
  assert.ok(sameArrays(plain.parts.position, named.parts.position));
  assert.ok(sameArrays(plain.parts.color, named.parts.color));
  // a white pelt: the same shapes, pale above the belt, the furs' brown still below it
  assert.ok(sameArrays(plain.parts.position, white.parts.position));
  // the mantle hangs from the shoulders to above the belt; the skirts below the belt keep the furs' colour
  const BELT_HEIGHT = 1.1,
    changed = { mantle: 0, skirt: 0 };
  for (let i = 0; i < plain.parts.color.length / 3; i++) {
    if (plain.parts.color[i * 3] === white.parts.color[i * 3]) continue;
    assert.ok(white.parts.color[i * 3] > plain.parts.color[i * 3]);
    if (plain.parts.position[i * 3 + 1] > BELT_HEIGHT) changed.mantle++;
    else changed.skirt++;
  }
  assert.ok(changed.mantle > 100, `mantle vertices recoloured: ${changed.mantle}`);
  assert.equal(changed.skirt, 0);
});

test('a deep cowl hides the face in its shadow: what is seen of the face from before the head is dark, where a hood shows the face', () => {
  const { buildBody } = createFigureBuilder(),
    HOOD = { ...LOOK, garb: 'robe', hood: 0x6a6058, cloak: 0x6a6058, hairStyle: 'bald' };
  // the head's points (the top fifth of the figure), each [x, y, z, brightness as a share of white]
  const headPoints = body => {
    const p = body.parts.position,
      c = body.parts.color,
      scale = c instanceof Uint8Array ? 255 : 1,
      stride = c.length / (p.length / 3);
    let top = -Infinity;
    for (let i = 1; i < p.length; i += 3) top = Math.max(top, p[i]);
    const out = [];
    for (let i = 0; i < p.length / 3; i++)
      if (p[i * 3 + 1] > top * 0.8)
        out.push([p[i * 3], p[i * 3 + 1], p[i * 3 + 2], (c[i * stride] + c[i * stride + 1] + c[i * stride + 2]) / (3 * scale)]);
    return out;
  };
  // the frontmost point near the line from before the head through (0, y)
  const frontAt = (points, y) =>
    points.filter(v => Math.abs(v[0]) < 0.03 && Math.abs(v[1] - y) < 0.02).reduce((a, v) => (v[2] > a[2] ? v : a));
  const hooded = headPoints(buildBody(HOOD, 7, 0)),
    cowled = headPoints(buildBody({ ...HOOD, cowl: true }, 7, 0));
  assert.ok(cowled.length > hooded.length, 'a cowl draws its hollow');
  assert.ok(cowled.every(v => v.every(Number.isFinite)));
  const nose = frontAt(hooded, hooded.filter(v => Math.abs(v[0]) < 0.03).reduce((a, v) => (v[2] > a[2] ? v : a))[1]);
  assert.ok(nose[3] > 0.3, `a hood shows the face (${nose[3].toFixed(2)})`);
  const before = frontAt(cowled, nose[1]);
  assert.ok(before[2] >= nose[2], 'the cowl reaches past the face');
  assert.ok(before[3] < 0.1, `and what is before the face is its dark (${before[3].toFixed(2)})`);
  // the hollow lies in the cowl's mouth: seen from the side or from above, no part of its dark stands before the cloth round it
  const has = new Set(hooded.map(v => v.slice(0, 3).join())),
    hollow = cowled.filter(v => v[3] < 0.06 && !has.has(v.slice(0, 3).join())),
    rest = cowled.filter(v => !hollow.includes(v));
  assert.ok(hollow.length > 100);
  for (const [at, near, beside] of [
    [1, 0.006, () => true], // from the side: the cloth's front at the same height
    [0, 0.006, (q, d) => q[1] > d[1]], // from above: the cloth's front above, at the same breadth
  ]) {
    const proud = hollow.filter(d => {
      let front = -Infinity;
      for (const q of rest) if (Math.abs(q[at] - d[at]) < near && beside(q, d)) front = Math.max(front, q[2]);
      return d[2] > front + 0.001;
    });
    assert.equal(
      proud.length,
      0,
      `${proud.length} of the hollow's points stand before the cloth seen ${at ? 'from the side' : 'from above'}`,
    );
  }
});

test('a starved look (gaunt) draws the waist in and wastes the limbs, the bones in deeper relief, on the same skeleton', () => {
  const { buildBody } = createFigureBuilder();
  const bare = { ...LOOK, bare: true, legs: 'bare', barefoot: true };
  // the body's half-width in a band of heights, from its positions
  const width = (parts, lo, hi, outside = 0) => {
    let most = 0;
    const p = parts.position;
    for (let i = 0; i < p.length; i += 3)
      if (p[i + 1] > lo && p[i + 1] < hi && Math.abs(p[i]) >= outside) most = Math.max(most, Math.abs(p[i]));
    return most;
  };
  const fed = buildBody(bare, 7, 0).parts,
    starved = buildBody({ ...bare, gaunt: 1 }, 7, 0).parts;
  // how far the belly stands before the spine's line, under the ribs
  const belly = parts => {
    let most = 0;
    const p = parts.position;
    for (let i = 0; i < p.length; i += 3) if (p[i + 1] > 1.03 && p[i + 1] < 1.1 && Math.abs(p[i]) < 0.06) most = Math.max(most, p[i + 2]);
    return most;
  };
  assert.ok(
    belly(starved) < belly(fed) - 0.01,
    `the belly drawn in under the ribs: ${belly(starved).toFixed(3)} against ${belly(fed).toFixed(3)}`,
  );
  assert.ok(width(starved, 0.3, 0.45, 0.04) < width(fed, 0.3, 0.45, 0.04), 'the shins thinner');
  assert.ok(starved.position.every(Number.isFinite));
  // the ribs stand out on the front and flanks: the chest's front lower in the groove under a rib than on the rib
  const front = (parts, y) => {
    let most = -1;
    const p = parts.position;
    for (let i = 0; i < p.length; i += 3)
      if (Math.abs(p[i + 1] - y) < 0.003 && Math.abs(p[i]) > 0.06 && Math.abs(p[i]) < 0.12) most = Math.max(most, p[i + 2]);
    return most;
  };
  const rib = (front(starved, 1.204) + front(starved, 1.232)) / 2,
    groove = front(starved, 1.218);
  assert.ok(groove > 0 && groove < rib - 0.003, `a groove between two ribs: ${groove.toFixed(4)} under ${rib.toFixed(4)}`);
  assert.ok(starved.skinIndex.length * 3 === starved.position.length * 4, 'every vertex on the one skeleton');
});

test('a bandage round the throat adds a band of its cloth over the neck', () => {
  const { buildBody } = createFigureBuilder();
  const plain = buildBody(LOOK, 7, 0).parts,
    bound = buildBody({ ...LOOK, bandage: 0xd0c4a8 }, 7, 0).parts;
  assert.ok(bound.position.length > plain.position.length, 'more surface');
  assert.ok(bound.position.every(Number.isFinite));
  assert.equal(bound.skinIndex.length * 3, bound.position.length * 4, 'every vertex bound to the skeleton');
});

test('a hood slipped back (hoodDown) bares the hair and lies round the neck', () => {
  const { buildBody } = createFigureBuilder();
  const top = parts => {
    let most = -Infinity;
    for (let i = 1; i < parts.position.length; i += 3) most = Math.max(most, parts.position[i]);
    return most;
  };
  const up = buildBody({ ...LOOK, hood: true, cloak: 0x333333 }, 7, 0).parts,
    down = buildBody({ ...LOOK, hood: true, cloak: 0x333333, hoodDown: true }, 7, 0).parts,
    bare = buildBody({ ...LOOK, cloak: 0x333333 }, 7, 0).parts;
  assert.ok(top(down) < top(up) - 0.005, 'nothing stands over the head as a hood does');
  assert.ok(Math.abs(top(down) - top(bare)) < 0.01, 'the hair is as it is bare-headed');
  assert.ok(down.position.every(Number.isFinite));
});
