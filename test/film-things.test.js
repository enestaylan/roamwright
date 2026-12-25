// Things a scene asks for by a row of data: a fiddle and its bow, what is shot, a boot, cast-off irons, a travois, a handcart, a roof tile by tile, an owl,
// a sack that stands open, a marching pack, a torc, a fire arrow; and how a fiddle is played.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, MeshBasicMaterial, Vector3 } from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { fiddle } from '../geometry/props/fiddle-parts.js';
import { buildGroup } from '../geometry/props/thing-group.js';
import { tiledSlope } from '../geometry/towns/tiled-slope.js';
import { buildCart } from '../geometry/vehicles/cart-kinds.js';
import { createFiddlePlaying } from '../motion/people/fiddle-playing.js';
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

test('a marching pack is as large as told, its flap before and its straps behind, and has the pouches it is told', () => {
  const pack = more => rows({ thing: 'pack', wide: 0.4, high: 0.44, deep: 0.26, ...more });
  near(pack().size.x, 0.4, 0.02, 'its breadth');
  near(pack().size.y, 0.46, 0.02, 'its height');
  assert.ok(pack().box.min.z < -0.19 && pack().box.max.z < 0.16, 'the shoulder straps stand out behind');
  assert.ok(pack({ straps: 0 }).box.min.z > -0.15);
  assert.ok(pack({ pouches: 'left' }).box.max.x > 0.24 && pack({ pouches: 'left' }).box.min.x > -0.22, 'one pouch, on the left');
  assert.ok(rows({ thing: 'marchingPack' }).box.max.y > 0.6, 'a roll lies on it');
});

test('a torc is open on one side and as wide as told', () => {
  const { size, box } = rows({ thing: 'torc', wide: 0.2, thick: 0.01, knob: 0 });
  near(size.x, 0.21, 0.003, 'its breadth');
  assert.ok(size.y < 0.012);
  const wideOpen = rows({ thing: 'torc', wide: 0.2, thick: 0.01, knob: 0, gap: 3 }).box;
  assert.ok(wideOpen.min.z > box.min.z + 0.05, 'the opening is behind');
});

test('a fire arrow has its tow behind its head', () => {
  const plain = rows({ tool: 'arrow' }),
    wrapped = rows({ tool: 'fireArrow' });
  near(wrapped.size.z, plain.size.z, 0.001, 'as long as another');
  assert.ok(wrapped.size.y > plain.size.y * 1.5);
});

test('a fiddle is played under the chin, its bow across the strings, on whichever side the left is', () => {
  const playing = createFiddlePlaying(),
    at = (seconds, left) => {
      playing.set(seconds, { left, high: 1.4 });
      const [x, y, z] = [0, 1, 2].map(k => new Vector3().setFromMatrixColumn(playing.bow, k));
      return {
        foot: new Vector3().setFromMatrixPosition(playing.fiddle),
        hand: playing.bowHand.clone(),
        neck: playing.neckHand.clone(),
        x,
        y,
        z,
      };
    };
  for (const left of [1, -1])
    for (const seconds of [0, 0.4, 1.1, 1.9]) {
      const { foot, hand, neck, x, y, z } = at(seconds, left);
      assert.ok(foot.x * left > 0 && neck.x * left > foot.x * left, 'the neck goes out to the left');
      assert.ok(foot.y > 1.4 && neck.z > foot.z + 0.2, 'from the chin forwards');
      near(new Vector3().crossVectors(x, y).dot(z), 1, 1e-6, 'the bow is not mirrored');
      assert.ok(hand.clone().addScaledVector(z, 0.6).x * left > hand.x * left, 'the bow points across to the left');
    }
  const far = [0, 0.3, 0.6, 0.9, 1.2, 1.5, 1.8, 2.1].map(seconds => at(seconds, 1).hand.x);
  assert.ok(Math.max(...far) - Math.min(...far) > 0.2, 'it goes to and fro');
});

test('a tool in its sheath takes the length of blade its row says', () => {
  const sheathed = blade => rows({ tool: 'knife', sheathed: true, blade }).size.z;
  near(sheathed({ long: 0.5 }) - sheathed({ long: 0.24 }), 0.26, 0.02, 'the sheath');
});

test('a sprig hangs from its broken end, as long as told', () => {
  const { box } = rows({ thing: 'sprig', long: 0.2, leaf: 0.02 });
  near(box.min.y, -0.2, 0.025, 'its tip');
  assert.ok(box.max.y < 0.012 && box.max.z > 0.05, 'and droops forwards');
});
