/** What is worn, written on, folded up and carried together: the parts of worn-parts, writing-parts, folding-parts, ware-parts, and thing-group. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Matrix4, Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { plainUnitShapes } from '../geometry/builder/primitives.js';
import { flamesOf } from '../geometry/props/craft.js';
import { tableCloth } from '../geometry/props/cloth-parts.js';
import { card, cardSpill } from '../geometry/props/game-parts.js';
import { openSatchel } from '../geometry/props/satchel-part.js';
import { barbedSpine } from '../geometry/props/skeleton-parts.js';
import { carryingPoles, underBlanket } from '../geometry/props/stretcher-parts.js';
import { tassel } from '../geometry/props/tassel-parts.js';
import { clothDoll, ragBeast } from '../geometry/props/toy-parts.js';
import { holeThrough } from '../geometry/props/wall-hole.js';
import { easel, paintedBoard } from '../geometry/props/easel-parts.js';
import { waterskin } from '../geometry/props/waterskin-part.js';
import { flake } from '../geometry/props/flake-part.js';
import { bowStave } from '../geometry/props/bow-parts.js';
import { hilt } from '../geometry/props/tool-parts.js';
import { crossedLegs, slungCloth } from '../geometry/props/folding-parts.js';
import { severedHead } from '../geometry/props/remains.js';
import { spread } from '../geometry/props/spread.js';
import { buildGroup } from '../geometry/props/thing-group.js';
import { THINGS, buildThing } from '../geometry/props/thing-kinds.js';
import { brokenSkull, faceMask, goredCap, soakedStain, woundBand } from '../geometry/props/worn-parts.js';
import { clayTablet, rodBundle } from '../geometry/props/writing-parts.js';

function made(build) {
  const into = new GB(),
    joints = build(into),
    { position, normal, color, index } = into.parts(false),
    corners = index ?? Array.from({ length: position.length / 3 }, (_, i) => i),
    bounds = new Box3().setFromArray(position);
  let inward = 0;
  const [a, b, c, n] = [0, 1, 2, 3].map(() => new Vector3());
  for (let i = 0; i < corners.length; i += 3) {
    const of = [0, 1, 2].map(k => corners[i + k] * 3);
    [a, b, c].forEach((corner, k) => corner.fromArray(position, of[k]));
    const face = b.sub(a).cross(c.sub(a)),
      long = face.length();
    if (long < 1e-10) continue;
    n.set(0, 0, 0);
    for (const at of of) for (let k = 0; k < 3; k++) n.setComponent(k, n.getComponent(k) + normal[at + k]);
    if (face.dot(n) < -0.2 * long) inward++;
  }
  assert.ok(
    [position, normal, color].every(numbers => numbers.every(Number.isFinite)),
    'every number is one',
  );
  return { joints, bounds, size: bounds.getSize(new Vector3()), triangles: corners.length / 3, inward };
}
const near = (value, wanted, by) => assert.ok(Math.abs(value - wanted) <= by, `${value} beside ${wanted}`);

for (const [name, build, size] of [
  ['a mask', (into, own) => faceMask(into, { marks: [{ points: [[0.6, 0], [0.6, -0.5]] }], cracks: [[[0, 0.8], [0, 0.2]]], ...own }), [0.15, 0.21, 0.055]], // prettier-ignore
  ['a wound band', (into, own) => woundBand(into, { tail: 0, tilt: 0, stain: 0x6a3a2c, ...own }), [0.17, 0.05, 0.21]],
  ['a gored cap', (into, own) => goredCap(into, { other: 0xd8b45a, button: 0xd8b45a, ...own }), [0.258, 0.133, 0.268]],
  ['a folding chair’s legs', (into, own) => crossedLegs(into, { back: 0.5, ...own }), [0.513, 0.95, 0.56]],
  ['slung cloth', (into, own) => slungCloth(into, { wide: 0.5, deep: 0.4, band: 0x222222, ...own }), [0.5, 0.055, 0.44]],
  ['a clay tablet', (into, own) => clayTablet(into, own), [0.15, 0.027, 0.19]],
  ['a painted board', (into, own) => paintedBoard(into, { wide: 1, high: 0.7, rough: 0, ...own }), [1, 0.7, 0.023]],
  ['a broken skull', (into, own) => brokenSkull(into, own), [0.15, 0.16, 0.034]],
  ['a bundle of rods', (into, own) => rodBundle(into, own), [0.17, 0.028, 0.029]],
])
  test(`${name} is as large as it is told, looks outward and is lighter from afar`, () => {
    const [close, far] = [0, 2].map(detail => made(into => build(into, { detail })));
    size.forEach((wanted, axis) => near(close.size.getComponent(axis), wanted, 0.012));
    assert.ok(close.inward <= close.triangles / 100, `${close.inward} faces look inward`);
    assert.ok(far.triangles <= close.triangles);
  });

test('a chair’s cloth lies between its rails and stands against its back', () => {
  const { joints } = made(into => buildThing(into, 'foldingChair')),
    [seat, rest] = ['seat', 'rest'].map(name => new Vector3().setFromMatrixPosition(joints[name].top.at));
  assert.ok(seat.y > 0.38 && seat.y < 0.44);
  assert.ok(rest.y > 0.65 && rest.z < -0.2);
});

test('a bucket that is full says where its water is, and leaves lie on it', () => {
  const full = made(into => buildThing(into, 'bucket', { body: { full: 0.8 } })),
    dry = made(into => buildThing(into, 'bucket'));
  assert.ok(full.triangles > dry.triangles);
  near(new Vector3().setFromMatrixPosition(full.joints.body.surface.at).y, 0.24, 0.01);
  assert.equal(dry.joints.body.surface, undefined);
});

test('a pan has a handle to hold it by, over its rim and out from it', () => {
  const { joints, bounds } = made(into => buildThing(into, 'pan'));
  assert.ok(bounds.max.z > 0.3 && bounds.min.z > -0.14);
  assert.ok(new Vector3().setFromMatrixPosition(joints.handle.grip.at).z > 0.2);
});

test('an unstrung bow has no string, and less of a bend', () => {
  const [strung, slack] = [true, false].map(is => made(into => bowStave(into, { strung: is })));
  assert.ok(slack.triangles < strung.triangles && slack.size.y < strung.size.y * 0.8);
});

test('things in courses lie side by side, and on those under them', () => {
  const { joints } = made(into =>
      spread(into, { things: [THINGS.clayTablet], lay: 'courses', wide: 0.55, deep: 0.45, gap: 0.03, count: 10, told: { detail: 2 } }),
    ),
    places = joints.places.map(({ at }) => new Vector3().setFromMatrixPosition(at));
  assert.equal(places.length, 10);
  assert.equal(places.filter(({ y }) => y === 0).length, 6, 'three by two in a course');
  near(places[9].y, 0.026, 1e-6);
});

test('a group in a kit of builders puts each stuff where it belongs, and a tool whole into one of them', () => {
  const kit = { wood: new GB(), stone: new GB(), cloth: new GB(), clay: new GB() };
  buildGroup(kit, [{ thing: 'bedroll' }, { tool: 'spear', at: [1, 0, 0] }]);
  assert.ok(kit.cloth.parts().position.length && kit.wood.parts().position.length);
  assert.ok(!kit.stone.parts().position.length);
});

test('a candelabra has a flame over every candle', () => {
  const { joints, bounds } = made(into => buildThing(into, 'candelabra', { stand: { arms: 5, crown: true, high: 0.4 } })),
    flames = flamesOf(joints);
  assert.equal(flames.length, 6);
  const [crown, ...others] = flames.sort((a, b) => b[1] - a[1]);
  assert.ok(crown[1] > others[0][1] + 0.05 && Math.hypot(crown[0], crown[2]) < 1e-6);
  assert.ok(others.every(([x, , z]) => Math.abs(Math.hypot(x, z) - Math.hypot(others[0][0], others[0][2])) < 1e-6));
  assert.ok(crown[1] - bounds.max.y < 0.02);
});

test('a cloth lies on a table and hangs over its ends', () => {
  const { size, bounds, inward } = made(into => {
    const { board } = buildThing(into, 'table', { wide: 2, deep: 1, high: 0.7 });
    return tableCloth(into, { at: board.top.at, fits: board.top, drop: 0.3 });
  });
  assert.ok(size.x > 2.02 && size.x < 2.1);
  near(bounds.max.y, 0.706, 0.002);
  assert.ok(inward < 10);
});

test('a head may have a beard', () => {
  const head = beard => made(into => severedHead(into, plainUnitShapes(), { x: 0, y: 0, z: 0 }, { braids: 0, beard })).triangles;
  assert.ok(head(0x444444) > head(null));
});

test('a group stands each of its rows where it says, and tells the rest to the thing', () => {
  const at = new Matrix4().makeTranslation(0, 10, 0),
    { joints, bounds } = made(into =>
      buildGroup(
        into,
        [
          { thing: 'plate', wide: 0.3 },
          { thing: 'cup', at: [0.4, 0, 0], size: 2, high: 0.08 },
          { tool: 'sword', at: [-0.4, 1, 0], towards: [0, -1, 0], sheathed: true },
        ],
        { at },
      ),
    );
  assert.equal(joints.length, 3);
  near(bounds.min.y, 10, 0.02);
  near(new Vector3().setFromMatrixPosition(joints[1].body.rim.at).y, 10.16, 0.001);
  assert.equal(joints[2].blade, undefined, 'a blade in its scabbard is not built');
  assert.ok(bounds.max.y > 11 && bounds.max.y < 11.3);
  assert.throws(() => buildGroup(new GB(), [{ at: [0, 0, 0] }]), /names no thing, no tool and no house/);
  assert.throws(() => buildGroup(new GB(), [{ tool: 'axe', sheathed: true }]), /nothing to be put into/);
});

test('a board of cups has every cup where it says, with its pieces in them and a place beside it', () => {
  const { joints, bounds } = made(into => buildThing(into, 'pitBoard', { wide: 0.7, board: { rows: 2, cups: 6 } })),
    { cups, beside, top } = joints.board,
    places = cups.map(({ at }) => new Vector3().setFromMatrixPosition(at));
  assert.equal(cups.length, 12);
  assert.ok(places[0].z > 0 && places[6].z < 0 && places[0].x < places[5].x, 'the front row first, from the left');
  assert.ok(places.every(({ x, y, z }) => y > top.at.elements[13] && x > bounds.min.x && x < bounds.max.x && Math.abs(z) < bounds.max.z));
  assert.ok(new Vector3().setFromMatrixPosition(beside.at).z > bounds.max.z);
  const pieces = sown => made(into => buildThing(into, 'pitBoard', { board: { sown } })).triangles;
  assert.ok(pieces([0]) < pieces([1, 0]) && pieces([1, 0]) < pieces([3]));
});

test('counters stand one on another, in as many piles as they are told', () => {
  const [one, two] = [1, 2].map(piles => made(into => buildThing(into, 'counters', { count: 8, piles, wide: 0.04, thick: 0.01 })));
  near(one.size.y, 0.08, 1e-6);
  near(two.size.y, 0.04, 1e-6);
  assert.ok(two.size.x > one.size.x + 0.04);
});

test('a place that is gone stays empty and moves no other', () => {
  const laid = gone =>
      made(into =>
        spread(into, { things: [THINGS.clayTablet], lay: 'courses', wide: 0.55, deep: 0.45, count: 6, gone, told: { detail: 2 } }),
      ).joints.places,
    [all, some] = [laid(null), laid([4])];
  assert.equal(some.length, 5);
  assert.deepEqual(some[4].at.elements, all[5].at.elements);
});

for (const [name, part, own] of [
  ['doll', clothDoll, {}],
  ['hooded doll', clothDoll, { hood: true }],
  ['beast of rags', ragBeast, { tooth: 0xffffff }],
  ['open satchel', openSatchel, {}],
  ['card with lines on it', card, { border: 0.1, face: 0x333333, lines: [[[-0.5, 0], [0.5, 0.5], [0.8, -0.2]]] }], // prettier-ignore
  ['spill of cards', cardSpill, { marked: 0.5 }],
  ['fish’s spine', barbedSpine, {}],
  ['stretcher’s poles', carryingPoles, {}],
  ['somebody under a blanket', underBlanket, {}],
  ['tassel', tassel, {}],
  ['hole through a wall', holeThrough, { fallen: 30 }],
  ['flake', flake, {}],
  ['waterskin', waterskin, {}],
])
  test(`a ${name} goes whole to where it is told, turned and moved, and is lighter from afar`, () => {
    const at = new Matrix4().makeRotationY(Math.PI / 2).setPosition(10, 2, -5),
      [here, there, far] = [{}, { at }, { detail: 2 }].map(more => made(into => part(into, { seed: 5, ...own, ...more }))),
      moved = here.bounds.clone().applyMatrix4(at);
    for (const end of ['min', 'max']) for (const k of [0, 1, 2]) near(there.bounds[end].getComponent(k), moved[end].getComponent(k), 1e-4);
    assert.ok(far.triangles <= here.triangles, `${far.triangles} from afar, ${here.triangles} close by`);
  });

test('`false` leaves out what a doll wears, and `null` leaves it as it usually is', () => {
  const [usual, none, bare] = [{}, { hair: null, cord: null, eyes: null }, { hair: false, cord: false, eyes: false }].map(
    own => made(into => clothDoll(into, own)).triangles,
  );
  assert.equal(none, usual);
  assert.ok(bare < usual / 1.5);
});

test('the lines on a card are only as broad as they are told, wherever on it they run', () => {
  const plain = made(into => card(into, {})).triangles,
    into = new GB();
  card(into, { lines: [[[0.8, -0.8], [0.8, 0.8]]], line: 0.05 }); // prettier-ignore
  const { position, index } = into.parts(false),
    stroke = new Set(index.slice(plain * 3)),
    across = [...stroke].map(i => position[i * 3]);
  assert.ok(Math.max(...across) - Math.min(...across) < 0.05 * 0.068 * 1.01);
});

test('a stain follows a round chest, runs down the cloth and is flat on a flat one', () => {
  const [round, flat] = [2, 0].map(is => made(into => soakedStain(into, { wide: 0.2, aside: 0.1, round: is, slant: 0 })));
  assert.ok(round.size.y > 1.6 * round.size.x);
  assert.ok(round.bounds.min.z < -0.03 && flat.size.z < 1e-9);
  assert.equal(round.inward, 0);
});

test('an easel holds a board on its ledge, and stands on three feet', () => {
  const { joints, bounds } = made(into => easel(into, { high: 1.8, up: 0.9 })),
    { y, z } = new Vector3().setFromMatrixPosition(joints.ledge.at);
  near(y, 0.9, 1e-6);
  assert.ok(z < 0.05 && bounds.min.z < -0.5, 'it leans back on the one behind');
  const { bounds: whole } = made(into => buildThing(into, 'easel'));
  assert.ok(whole.max.y > 1.5);
});

test('an open book has gilt on its pages and metal on its corners only where they are told', () => {
  const [plain, gilded, bound] = [{}, { gilt: 0xb58b41 }, { corners: 0x91784a }].map(told =>
    made(into => buildThing(into, 'openBook', told)),
  );
  assert.ok(gilded.triangles > plain.triangles && bound.triangles > plain.triangles);
  near(gilded.size.y, plain.size.y, 1e-6);
  assert.ok(bound.size.x > plain.size.x && bound.size.z > plain.size.z, 'the corners reach round the cover');
});

test('a grip has the rings it is told', () => {
  const [plain, ringed] = [0, 4].map(bands => made(into => hilt(into, { bands })));
  assert.ok(ringed.triangles > plain.triangles);
  near(ringed.size.y, plain.size.y, 1e-3);
});

test('a chart lies flat within its sheet, its ends lifting a little, and is drawn on with as many shores as it is told', () => {
  const made = told => {
      const into = new GB();
      return { top: buildThing(into, 'chart', told).chart.top, box: new Box3().setFromArray(into.parts(true).position), into };
    },
    { box } = made({ wide: 1.2, deep: 0.8, curl: 0.02 });
  assert.ok(Math.abs(box.max.x - 0.6) < 1e-6 && Math.abs(box.max.z - 0.4) < 1e-6);
  assert.ok(box.min.y > -1e-6 && box.max.y > 0.01 && box.max.y < 0.025);
  const size = told => made(told).into.parts(true).position.length;
  assert.ok(size({ coasts: 3 }) > size({ coasts: 1 }) && size({ sailed: false }) < size({}) && size({ points: 0 }) < size({}));
});
