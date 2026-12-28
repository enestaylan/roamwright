import assert from 'node:assert/strict';
import { test } from 'node:test';
import { layRing, layRound } from '../geometry/builder/city-round.js';
import { CityFaces, SURFACE } from '../geometry/builder/city-surface.js';
import { CART_FORMS } from '../geometry/towns/cart-forms.js';
import { FOOD_PICTURES, layFoodPicture } from '../geometry/towns/food-pictures.js';
import { buildStreetCart } from '../geometry/towns/street-cart.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';

const near = (value, wanted, by, what) => assert.ok(Math.abs(value - wanted) <= by, `${what}: ${value} is not ${wanted}`);

function built(form, at) {
  const faces = new CityFaces(),
    cart = buildStreetCart(faces, form, at),
    { position, normal: packed } = faces.parts(),
    normal = Array.from(packed, n => n / 127), // four numbers a corner
    low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < position.length; i++) {
    low[i % 3] = Math.min(low[i % 3], position[i]);
    high[i % 3] = Math.max(high[i % 3], position[i]);
  }
  return { faces: faces.faces, cart, position, normal, low, high };
}

test('every cart stands on the street, whole, no larger than it says', () => {
  for (const name of Object.keys(CART_FORMS)) {
    const { position, normal, low, high, cart, faces } = built(name);
    assert.ok(position.every(Number.isFinite) && normal.every(Number.isFinite), `${name} has a corner nowhere`);
    near(low[1], 0, 0.02, `${name}, its foot`);
    assert.ok(high[2] - low[2] < cart.size[1] + 1.2 && high[0] - low[0] < cart.size[0] + 0.9, `${name}: ${low} ${high} ${cart.size}`);
    assert.ok(built(name, { plain: true }).faces < faces, `${name} is no lighter from afar`);
  }
});

test('a cart turns with those who stand at it: who sells behind, who buys ahead', () => {
  const { cart } = built('grill', { x: 30, z: -8 }),
    { cart: turned } = built('grill', { x: 30, z: -8, turn: Math.PI / 2 });
  assert.ok(cart.seller.at[2] < -8 && cart.buyers.every(({ at }) => at[2] > -8));
  assert.ok(turned.seller.at[0] < 30 && turned.buyers.every(({ at }) => at[0] > 30));
  assert.equal(cart.smoke.length, 1); // over its grill
});

test('a cart of a world’s own begins from another, and says what it cannot be', () => {
  const list = createKindList();
  defineKind('cart', 'tea', { base: 'chest', long: 1.6, paint: 0x2d6a8a, name: 'TEA' }, { list });
  assert.ok(built('tea', { list }).faces > 100);
  assert.throws(() => built('chst'), /chest/);
  assert.throws(() => built({ long: 0.1 }), RangeError);
});

test('every picture on a board faces whoever looks at the cart', () => {
  for (const picture of FOOD_PICTURES) {
    const plain = built({ long: 1, fields: 1, pictures: [] }),
      { position, normal } = built({ long: 1, fields: 1, pictures: [picture] });
    const looking = cart => cart.position.filter((z, i) => i % 3 === 2 && z > 0.3 && cart.normal[((i - 2) / 3) * 4 + 2] > 0.99).length;
    assert.ok(looking({ position, normal }) > looking(plain), picture);
    for (let i = 0; i < normal.length; i += 4) near(Math.hypot(normal[i], normal[i + 1], normal[i + 2]), 1, 0.03, `${picture}, a normal`);
  }
});

test('a round body and a ring about any line are as long and as thick as they are told', () => {
  const reach = lay => {
    const faces = new CityFaces().use(SURFACE.steel, [0.7, 0.7, 0.7]);
    lay(faces);
    const { position } = faces.parts();
    return [0, 1, 2].map(axis => Math.max(...position.filter((_, i) => i % 3 === axis)));
  };
  const pipe = reach(faces => layRound(faces, [0, 1, 0], [3, 0, 0], [[0.05, 0], [0.05, 2]], 16)), // prettier-ignore
    hoop = reach(faces => layRing(faces, [0, 1, 0], [0, 0, 1], { radius: 0.3, thick: 0.05, round: 24, sides: 8 }));
  near(pipe[0], 2, 1e-6, 'a pipe, its length');
  near(pipe[1], 1.05, 0.002, 'a pipe, its top');
  near(hoop[0], 0.35, 0.002, 'a hoop, its breadth');
  near(hoop[1], 1.35, 0.002, 'a hoop, its top');
  near(hoop[2], 0.05, 0.002, 'a hoop, its thickness');
});

test('a picture of food is painted in the colours it is given, and an unknown one is named with those there are', () => {
  const painted = tones => {
    const faces = new CityFaces();
    layFoodPicture(faces, 'cone', { at: [0, 1, 0.01], size: 0.2, tones });
    return faces.parts();
  };
  const [plain, mint] = [painted(), painted({ upper: [0x4f7a3a, 0x9cc76a, 0xd6ecb8] })];
  assert.deepEqual(mint.position, plain.position);
  assert.notDeepEqual(mint.paint, plain.paint);
  assert.throws(() => layFoodPicture(new CityFaces(), 'soup', { at: [0, 0, 0] }), /cone/);
});
