/** Lamps, torches and braziers: where they burn, what they light and what they let by. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { BRAZIER_COALS } from '../geometry/props/brazier-fire.js';
import { burningIn, flamesOf } from '../geometry/props/craft.js';
import { LIGHTS } from '../geometry/props/light-kinds.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { createRoomKit } from '../geometry/rooms/room-kit.js';

// they hang by their cap, or are let into a ceiling, and shine under it; the others over where they stand; a lit sign at its own height
const UNDER = ['hangingGlobe', 'ceilingBox', 'tubeLight', 'downlight', 'shadeLamp', 'wallGlobe'];
const near = (a, b, off = 1e-6) => assert.ok(Math.abs(a - b) <= off, `${a} is not ${b}`);
const lit = (name, options) => {
  const sites = [],
    kit = createRoomKit({ addSite: site => sites.push(site) }),
    room = kit.startRoom('lit', { x: 40, z: -10 }),
    joints = kit.lamp(room, name, options);
  return { room, sites, joints };
};

test('every light burns where its own flame joints are, and gives the room and the world its light at each', () => {
  for (const name of Object.keys(LIGHTS).filter(name => LIGHTS[name].flame)) {
    const { room, sites, joints } = lit(name, { x: 1, y: 0.5, z: 2, lit: true, light: 0.7 }),
      flames = flamesOf(joints),
      many = { candelabra: 4, twinSpot: 2 }[name] ?? 1; // what has arms or heads burns at each of them, everything else once
    assert.equal(new Set(flames.map(String)).size, many, `${name}: no two of its lights at one place`);
    assert.deepEqual([flames.length, room.lamps.length, sites.length, room.occluders.length], [many, many, many, 0], name);
    flames.forEach(([x, y, z], i) => {
      assert.deepEqual([room.lamps[i].x, room.lamps[i].y, room.lamps[i].z], [x, y, z], name);
      assert.deepEqual([sites[i].x, sites[i].z], [x, z], name);
      near(sites[i].y + sites[i].lift, y + (LIGHTS[name].flame.lift ?? 0.04)); // a fire's site lies on its coals, its light where any flame's is
      near(room.lamps[i].power, 0.7 * 1.35);
      assert.equal(sites[i].light, 0.7);
      const low = name === 'ringChandelier' ? -LIGHTS[name].takesRoom({}).high : UNDER.includes(name) ? -0.7 : 0.5; // its rings hang far down a hall
      if (name === 'exitSign' || name === 'wordSign') near(y, 0.5);
      else if (name === 'twinSpot')
        near(y, 0.65 + (i ? -0.16 : 0.16)); // one can over its arm and one under it
      else assert.ok(y > low, name);
      assert.ok(Math.hypot(x - 41, z + 8) < 0.6, name);
    });
  }
});

test('a floor spot puts its lens and light above the paving and leaves the walk clear', () => {
  for (const can of [{}, { stem: 0.35, out: 0.16, tilt: 0.4 }]) {
    const { room, sites } = lit('uplight', { can }),
      below = lit('downlight', { can }).room,
      lens = room.B.flame,
      heights = lens.positions.subarray(0, lens.count).filter((_, i) => i % 3 === 1);
    assert.ok(heights.length && heights.every(y => y > 0 && y < room.lamps[0].y));
    near(room.lamps[0].y, -below.lamps[0].y);
    near(room.lamps[0].z, below.lamps[0].z);
    assert.equal(room.solid.length, 0);
    assert.equal(sites.length, 1);
  }
  assert.equal(lit('uplight', { lit: false }).room.lamps.length, 0);
});

test('what burns on coals is a fire seated on them, with no still flame over its bowl', () => {
  for (const name of ['brazier', 'columnBrazier', 'wallCresset', 'tallBrazier']) {
    const { room, sites, joints } = lit(name, { y: 1 }),
      [{ place, bed }] = burningIn(joints);
    assert.deepEqual([sites[0].type, sites[0].bed], ['fire', bed.wide], name);
    near(sites[0].y, place[1] - bed.under);
    const highest = room.B.flame.positions
      .subarray(0, room.B.flame.count)
      .reduce((top, value, i) => (i % 3 === 1 ? Math.max(top, value) : top), 0);
    assert.ok(highest < sites[0].y + 0.06, `${name}: nothing glows over its coals`);
  }
  assert.ok(lit('hangingLamp', { y: 2, ceiling: 3 }).room.B.flame.count > 0, 'a wick has its small flame');
});

test("a brazier's fire stands where its coals are", () => {
  const [{ place, bed }] = burningIn(lit('brazier', {}).joints);
  near(BRAZIER_COALS.top, Math.round((place[1] - bed.under) * 100) / 100);
  near(BRAZIER_COALS.wide, bed.wide);
});

test("a lantern's own frame and foot stand clear of its light, which throws no shadow of them", () => {
  const { sites, joints } = lit('hangingLantern', { y: 1.8, ceiling: 2.6 }),
    [[, y]] = flamesOf(joints);
  near(sites[0].clear, y + sites[0].lift - 1.8);
  assert.equal(lit('candlestick', {}).sites[0].clear, undefined);
});

test('one that is out lights nothing, and its coals and glass do not glow', () => {
  for (const name of [
    'brazier',
    'lantern',
    'wallCresset',
    'candlestick',
    'ceilingBox',
    'tubeLight',
    'downlight',
    'shadeLamp',
    'pathLamp',
  ]) {
    const { room, sites } = lit(name, { lit: false });
    assert.deepEqual([room.lamps.length, sites.length, room.B.flame.count], [0, 0, 0], name);
  }
  assert.equal(lit('censer').sites.length, 0, 'a censer smokes until it is told to burn');
});

test('what hangs or is on a wall lets a walker by, what stands does not', () => {
  for (const name of ['hangingLamp', 'hangingLantern', 'wallTorch', 'wallCresset', 'wallSconce', 'ceilingBox', 'shadeLamp', 'wallGlobe'])
    assert.equal(lit(name, { y: 2 }).room.solid.length, 0, name);
  for (const name of ['brazier', 'columnBrazier', 'censer']) assert.equal(lit(name).room.solid.length, 1, name);
});

test('a chain goes up to the ceiling from wherever it hangs', () => {
  for (const y of [1, 2.2]) {
    const into = { cloth: new GB() },
      { chain } = buildThing(into, 'chain', { at: new Matrix4().makeTranslation(0, y, 0), ceiling: 3 }),
      { position } = into.cloth.parts(false),
      heights = position.filter((_, i) => i % 3 === 1);
    near(chain.end.at.elements[13], 3);
    assert.ok(Math.min(...heights) < y + 0.01 && Math.max(...heights) >= 3 && Math.max(...heights) < 3.09);
  }
});

test('what is fixed to a wall keeps before it', () => {
  for (const name of ['wallTorch', 'wallCresset', 'wallSconce', 'wallGlobe', 'exitSign', 'wordSign']) {
    const into = { wood: new GB(), cloth: new GB() };
    buildThing(into, name);
    for (const { positions } of Object.values(into))
      assert.ok(
        positions.every((metres, i) => i % 3 !== 2 || metres > -0.001),
        name,
      );
  }
});

test('a drum shade hangs by both rods and casts light at its diffuser', () => {
  const options = { shape: 'drum', wide: 1, high: 0.2, drop: 1.3, twin: true, diffuser: true, y: 4, lit: true };
  const { room, joints } = lit('shadeLamp', options);
  const [[, height]] = flamesOf(joints);
  near(height, 2.506);
  const top = [];
  for (const builder of Object.values(room.B)) {
    for (let i = 0; i < builder.count; i += 3) if (builder.positions[i + 1] > 3.99) top.push(builder.positions[i] - 40);
  }
  for (const side of [-1, 1]) assert.ok(top.some(x => Math.abs(x - side * 0.1) < 0.01));
  assert.ok(top.every(x => Math.abs(x) > 0.05));
  assert.equal(lit('shadeLamp', { ...options, lit: false }).room.lamps.length, 0);
  assert.throws(() => lit('shadeLamp', { ...options, shape: 'cone' }), /drum/);
});
