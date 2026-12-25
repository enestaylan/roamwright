// Things a scene asks for by a row of data: a fiddle and its bow, what is shot, a boot, cast-off irons, a travois, a handcart, a roof tile by tile, an owl.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, MeshBasicMaterial, Vector3 } from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { fiddle } from '../geometry/props/fiddle-parts.js';
import { buildGroup } from '../geometry/props/thing-group.js';
import { tiledSlope } from '../geometry/towns/tiled-slope.js';
import { buildCart } from '../geometry/vehicles/cart-kinds.js';
import { createHuntingBird } from '../rendering/animals/hunting-bird.js';

/** What a builder was given: the box round it, its size and how many corners it has. */
function made(write) {
  const builder = new GeometryBuilder();
  write(builder);
  const geometry = builder.build(),
    { position, normal } = geometry.attributes,
    box = new Box3().setFromBufferAttribute(position);
  for (let i = 0; i < normal.count; i++) {
    const long = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
    assert.ok(Math.abs(long - 1) < 0.03, `corner ${i} faces nowhere: ${long}`);
  }
  return { box, size: box.getSize(new Vector3()), corners: position.count };
}
const rows = (...list) => made(builder => buildGroup(builder, list));
const near = (value, wanted, by, what) => assert.ok(Math.abs(value - wanted) <= by, `${what}: ${value}, not ${wanted}`);

test('a fiddle is as long and as broad as it is told, and is held by its neck as a tool', () => {
  const { size, box } = made(into => fiddle(into));
  near(size.x, 0.208, 0.002, 'its breadth');
  near(size.z, 0.58, 0.02, 'from its foot to its scroll');
  near(box.min.z, 0, 0.002, 'its foot at the joint');
  const held = rows({ tool: 'fiddle' }).box;
  assert.ok(held.min.z < -0.4 && held.max.z > 0.1, 'the neck is at the hand, the body behind it');
  const { size: viol } = made(into => fiddle(into, { long: 0.7, wide: 0.4, waist: 0.4, strings: 6 }));
  near(viol.x, 0.4, 0.004, 'a viol');
  assert.throws(() => fiddle(new GeometryBuilder(), { long: 9 }), /long/);
});

test('an arrow is long and a quarrel short, their vanes at the tail, of feather or of bone', () => {
  const arrow = rows({ tool: 'arrow' }),
    quarrel = rows({ tool: 'quarrel' }),
    bone = rows({ tool: 'quarrel', fletching: { of: 'bone', vanes: 3 } });
  assert.ok(arrow.size.z > 0.75 && quarrel.size.z < 0.45);
  assert.ok(quarrel.size.x > quarrel.size.y * 1.8, 'two vanes: it lies flat on the rail');
  assert.ok(bone.size.y > quarrel.size.y * 1.5, 'three stand out all round');
});

test('a boot stands on its sole; irons lie flat; a travois rises to the shoulders that draw it', () => {
  const boot = rows({ thing: 'boot' }),
    shoe = rows({ thing: 'boot', high: 0.11, cuff: 0 }),
    irons = rows({ thing: 'irons' }),
    travois = rows({ thing: 'travois' });
  near(boot.box.min.y, 0, 0.002, 'the sole');
  near(boot.size.y, 0.34, 0.01, 'its height');
  near(boot.size.z, 0.28, 0.03, 'its length');
  assert.ok(shoe.size.y < 0.13);
  near(irons.size.x, 0.48 + 0.1, 0.03, 'from cuff to cuff');
  assert.ok(irons.box.min.y > -0.015 && irons.size.y < 0.06);
  assert.ok(travois.box.max.y > 0.7 && Math.abs(travois.box.min.y) < 0.03);
});

test('a handcart is low and narrow, its shafts at one end', () => {
  const { box, size } = made(into => buildCart(into, 'handcart'));
  near(box.min.y, 0, 0.02, 'it stands on its wheels');
  assert.ok(size.y < 1.1 && size.x < 1.35);
  assert.ok(box.max.z > 1.6 && box.min.z > -1, 'its shafts to the front');
});

test('a slope of tiles keeps to its eaves and its ridge, and a hole leaves tiles out', () => {
  const told = { wide: 4, long: 3, pitch: 0.6 },
    whole = made(into => tiledSlope(into, told)),
    torn = made(into => tiledSlope(into, { ...told, hole: { x: 0, up: 1.5, wide: 2, long: 1.6 } }));
  near(whole.size.x, 4, 0.06, 'along the eaves');
  near(whole.box.max.y, 3 * Math.sin(0.6), 0.06, 'its ridge');
  near(whole.box.min.z, -3 * Math.cos(0.6), 0.06, 'and how far back that is');
  assert.ok(torn.corners < whole.corners * 0.85);
  let ridge;
  made(into => ({ ridge } = tiledSlope(into, told)));
  near(ridge.at.elements[13], 3 * Math.sin(0.6), 1e-9, 'the joint');
});

test('an owl glides down, strikes, and climbs away with what it caught', () => {
  const { group, update, gone } = createHuntingBird({ material: new MeshBasicMaterial(), far: 20, seconds: 8, strike: 0.5 }),
    [, caught] = group.children,
    at = seconds => (update(seconds), group.position.clone());
  assert.ok(at(0).y > 2);
  assert.equal(caught.visible, false);
  const strike = at(4);
  assert.ok(strike.y < 0.6 && Math.abs(strike.z - 10) < 1e-9);
  assert.ok(at(7).y > 4 && caught.visible);
  assert.ok(caught.position.y < 0, 'under it, in its feet');
  assert.ok(!gone(7.9) && gone(8));
  at(8);
  assert.equal(group.visible, false);
});

test('a sack stands open with its grain in it, as high as it is told', () => {
  const open = rows({ thing: 'openSack', wide: 0.4, long: 0.5 });
  near(open.size.y, 0.5, 0.001, 'its height');
  assert.ok(open.corners > rows({ thing: 'sack', wide: 0.4, long: 0.5 }).corners, 'what is in it is drawn too');
});
