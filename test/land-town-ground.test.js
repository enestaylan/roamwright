import assert from 'node:assert/strict';
import test from 'node:test';
import { createTownGround, TOWN_GROUND_SHAPE } from '../geometry/towns/land-town-ground.js';
import { gateFrame, townFrame, townMask } from '../geometry/towns/town-frame.js';
import { createLandWaters } from '../geometry/land/land-waters.js';
import { createNoise } from '../math/numbers/noise.js';

const { fbm, vnoise } = createNoise(5);
const port = {
  yaw: 0.6,
  half: 200,
  depth: 300,
  quayHalf: 150,
  quay: 2,
  rise: 12,
  gates: [
    { side: 'back', u: 20 },
    { side: 'left', v: 150 },
  ],
  hill: { u: 60, v: 180, h: 15, r: 50 },
  keep: { u: -80, v: 200, w: 40, d: 30, terrace: 4 },
  parade: { u: -80, v: 120, w: 50, d: 40 },
};
const inland = { yaw: -1.1, half: 120, depth: 160, inland: true, gates: [{ side: 'front', u: 0 }], keep: {} };
const blankSite = () => ({ paved: 0, track: 0, yard: 0, chalk: 0, water: 0 });

test("a town's frame turns the world into along-the-front and inland, and back", () => {
  const f = townFrame({ id: 'port', plan: port, x: 1000, z: -500, water: 0 });
  assert.ok(Math.abs(f.u(1000, -500)) < 1e-12 && Math.abs(f.v(1000, -500)) < 1e-12);
  for (const [u, v] of [
    [0, 0],
    [120, 40],
    [-70, 280],
  ]) {
    const [x, z] = f.world(u, v);
    assert.ok(Math.abs(f.u(x, z) - u) < 1e-9 && Math.abs(f.v(x, z) - v) < 1e-9);
  }
  // a frame not turned looks towards -Z: inland is north on a map whose north is -Z
  const straight = townFrame({ id: 'a', plan: { ...port, yaw: 0 }, x: 0, z: 0, water: 0 });
  assert.deepEqual(straight.world(10, 30), [10, -30]);
});

test('a gate stands in its wall and leads out of it', () => {
  assert.deepEqual(gateFrame(port, port.gates[0]), { u: 20, v: 300, out: [0, 1] });
  assert.deepEqual(gateFrame(port, port.gates[1]), { u: -200, v: 150, out: [-1, 0] });
  assert.deepEqual(gateFrame(port, { side: 'right', v: 90 }), { u: 200, v: 90, out: [1, 0] });
  assert.deepEqual(gateFrame(inland, inland.gates[0]), { u: 0, v: 0, out: [0, -1] });
});

test("a land's towns are masked out to their walls and a way beyond", () => {
  const frames = [
      townFrame({ id: 'port', plan: port, x: 0, z: 0, water: 0 }),
      townFrame({ id: 'in', plan: inland, x: 3000, z: 0, water: 0 }),
    ],
    at = (f, u, v) => townMask(frames, ...f.world(u, v));
  assert.equal(at(frames[0], 0, 150), 1);
  assert.equal(at(frames[0], 0, -150), 1, "a port's mask reaches out over its harbour");
  assert.ok(at(frames[0], 0, -300) > 0.5);
  assert.equal(at(frames[1], 0, -300), 0, "an inland town's ends a little way before its front");
  assert.equal(at(frames[1], 0, -40), 1);
  assert.equal(at(frames[0], 500, 150), 0);
  assert.ok(at(frames[0], 300, 150) > 0 && at(frames[0], 300, 150) < 1);
  assert.equal(townMask([], 0, 0), 0);
});

test("a narrower reach marks only the foot of a town's walls", () => {
  const frames = [townFrame({ id: 'in', plan: inland, x: 3000, z: 0, water: 0 })],
    foot = { near: 2, far: 12 },
    f = frames[0],
    at = (u, v, reach) => townMask(frames, ...f.world(u, v), reach);
  assert.equal(at(0, 100), 1, 'whole inside the walls');
  assert.equal(at(0, -1, foot), 1, 'and at their foot');
  assert.equal(at(0, -30, foot), 0, 'gone a few metres out, where the wide mask is whole');
  assert.equal(at(0, -30), 1);
  assert.equal(at(inland.half + 20, 100, foot), 0);
  assert.equal(at(0, -40), townMask(frames, ...f.world(0, -40), { near: 60, far: 260 }), 'the default reach is 60 to 260 m');
});

test('a port has a dug harbour, a quay, climbing streets, a hill and a terrace under its keep', () => {
  const site = blankSite(),
    ground = createTownGround({ fbm, vnoise, site }),
    f = townFrame({ id: 'port', plan: port, x: 0, z: 0, water: 0 }),
    at = (u, v, h = 5) => ground.groundAt(f, ...f.world(u, v), h);
  assert.equal(at(0, -60, -2), -TOWN_GROUND_SHAPE.harbourDepth, 'the harbour is dug off the quay');
  assert.equal(at(0, -60, -20), -20, 'never filled where the sea is deeper');
  assert.equal(at(0, 20), port.quay - 1, 'the quay is level');
  assert.ok(at(0, 290) > at(0, 100) + 6, 'the streets climb inland');
  assert.ok(at(60, 180) > at(160, 180) + 10, 'the hill stands over the streets');
  assert.ok(Math.abs(at(-80, 200) - at(-80, 235) - 4) < 2.5, 'the keep stands on a terrace');
  assert.equal(at(900, 100, 7), 7, 'far from the town the land is left');
  Object.assign(site, blankSite());
  at(-80, 120);
  assert.equal(site.chalk, 1);
  assert.equal(site.paved, 1, "inside the walls the ground is the town's own");
});

test("a port's ground never fills the bed of a river that runs by it, nor its cut on into the sea", () => {
  // a river comes down past the port's flank, where the town's ground fades out over the land, to the sea before its front
  const site = { ...blankSite(), wet: 0, silt: 0, mud: 0, toSea: 0, chasm: 0, riverWater: -Infinity },
    { groundAt } = createTownGround({ fbm, vnoise, site }),
    river = {
      id: 'by',
      pts: [
        [port.half + 90, -700],
        [port.half + 90, -300],
        [port.half + 100, 0],
        [port.half + 100, 80],
      ],
      level: [8, 0],
      width: 18,
      depth: 2,
    },
    waters = createLandWaters({ vnoise, site }),
    f = townFrame({ id: 'port', plan: { ...port, yaw: 0 }, x: 0, z: 0, water: 0 }),
    land = (x, z) => (z > 40 ? -4 : 3); // the sea lies before the port's front, inland the land stands 3 m up
  waters.layOut({ rivers: [river], lakes: [], sea: 0 });
  const [c] = waters.channels;
  let raised = 0;
  for (let i = 0; i < c.n; i++) {
    const [x, z] = c.line[i];
    for (const off of [-6, 0, 6]) {
      const cut = waters.carve(x + off, z, land(x + off, z)),
        water = site.riverWater,
        laid = groundAt(f, x + off, z, cut);
      assert.ok(water > -Infinity, `the river's water is recorded on its bed (${x + off}, ${z})`);
      assert.ok(laid <= cut + 1e-9, `its bed at (${x + off}, ${z}) is left as cut (${laid} over ${cut})`);
      // from where it has grown from the rill it begins as to its whole width
      if (z > river.pts[0][1] + 10 * river.width && i / (c.n - 1) <= c.mouthT)
        assert.ok(laid < water - 0.4, `with water over it (${laid} under ${water})`);
    }
  }
  // its banks over the water, and the land beyond, are still the town's to lay
  for (const [u, v] of [
    [port.half + 60, 150],
    [port.half + 150, 150],
  ]) {
    const [x, z] = f.world(u, v),
      cut = waters.carve(x, z, land(x, z));
    raised = Math.max(raised, groundAt(f, x, z, cut) - cut);
  }
  assert.ok(raised > 1, `beside the river the town's ground is laid (${raised})`);
  waters.carve(5000, 5000, 3);
  assert.equal(site.riverWater, -Infinity, 'away from the river none is recorded');
});

test('a port grown round several rises raises each of its hills', () => {
  const ground = createTownGround({ fbm, vnoise, site: blankSite() }),
    plan = { ...port, hill: null, hills: [port.hill, { u: -120, v: 90, h: 22, r: 40 }] },
    one = townFrame({ id: 'one', plan: port, x: 0, z: 0, water: 0 }),
    several = townFrame({ id: 'several', plan, x: 0, z: 0, water: 0 }),
    at = (f, u, v) => ground.groundAt(f, ...f.world(u, v), 5);
  assert.equal(at(several, 60, 180), at(one, 60, 180), 'a hill of the list stands as the single hill does');
  assert.ok(at(several, -120, 90) > at(one, -120, 90) + 20, 'and the second rises where the plan puts it');
  assert.equal(at(several, 0, 20), at(one, 0, 20), 'the quay between them is left level');
  const broad = townFrame({
      id: 'broad',
      plan: { ...port, hill: null, hills: [{ u: 60, v: 180, h: 15, r: 50, top: 0.3, skirt: 0 }] },
      x: 0,
      z: 0,
      water: 0,
    }),
    bare = townFrame({ id: 'bare', plan: { ...port, hill: null }, x: 0, z: 0, water: 0 });
  assert.ok(at(broad, 60, 180) > at(bare, 60, 180) + 14, 'a broad rise keeps its height at its middle');
  assert.ok(at(broad, 60, 180 + 30) - at(bare, 60, 210) < at(one, 60, 210) - at(bare, 60, 210) - 3, 'and falls sooner, on a gentler flank');
  assert.equal(at(broad, 60, 180 + 120), at(bare, 60, 300), 'with no skirt about its foot');
});

test("a port's water's edge can step off its line, its apron run deeper, and a low shore stand in for its quay", () => {
  const site = blankSite(),
    ground = createTownGround({ fbm, vnoise, site }),
    plan = {
      ...port,
      hill: null,
      waterline: [
        [-40, 20],
        [-30, 0],
        [30, 0],
        [40, -15],
      ],
      quayApron: 80,
      shore: { slope: 20, keep: [-10, 10] },
    },
    f = townFrame({ id: 'shore', plan, x: 0, z: 0, water: 0 }),
    at = (u, v, h = 5) => ground.groundAt(f, ...f.world(u, v), h);
  assert.equal(at(0, 20), plan.quay - 1, 'the landing the shore keeps is a level quay');
  assert.equal(at(0, 60), plan.quay - 1, 'its apron runs as deep as the plan says');
  assert.equal(at(0, -60, -2), -TOWN_GROUND_SHAPE.harbourDepth, 'the harbour is dug off the landing');
  assert.ok(at(-60, 25) < 0.5 && at(-60, 25) > -1, 'set back, the water reaches further in, and the beach meets it low');
  assert.ok(at(60, -10) > at(60, -25) + 0.5, 'where the line is built forward, the shore begins further out');
  assert.ok(at(-20, -30, -1) > -TOWN_GROUND_SHAPE.harbourDepth && at(-20, -30, -1) < -1.5, 'off a beach the bed shelves');
  assert.ok(at(-20, 2) < at(-20, 18), 'a beach rises from the water');
  Object.assign(site, blankSite());
  at(-20, 4);
  assert.equal(site.paved, 0, 'the beach is not paved');
  Object.assign(site, blankSite());
  at(-20, 60);
  assert.equal(site.paved, 1);
});

test('a terraced port climbs in level steps instead of a steady rise', () => {
  const site = blankSite(),
    ground = createTownGround({ fbm, vnoise, site }),
    terraced = {
      ...port,
      hill: undefined,
      keep: { ...port.keep, terrace: 0 },
      tiers: [
        { v: 120, h: 9 },
        { v: 200, h: 8, w: 16 },
      ],
    },
    f = townFrame({ id: 'terraced', plan: terraced, x: 0, z: 0, water: 0 }),
    at = (u, v) => ground.groundAt(f, ...f.world(u, v), 5),
    // the streets' noise is under a metre either way, so a level terrace reads within it
    level = (a, b) => Math.abs(at(-150, a) - at(-150, b)) < 1.7;
  assert.ok(level(140, 180) && level(215, 280), 'level between the steps');
  assert.ok(at(-150, 160) - at(-150, 95) > 7, 'the first step');
  assert.ok(at(-150, 240) - at(-150, 160) > 6, 'the second');
});

test('outside a gate lie its apron, its tracks and its grounds', () => {
  const site = blankSite(),
    ground = createTownGround({
      fbm,
      vnoise,
      site,
      gateGrounds: (frame, gate) => (frame.id === 'port' && gate === 0 ? [[60, 40, 30, 20]] : []),
    }),
    f = townFrame({ id: 'port', plan: port, x: 0, z: 0, water: 0 }),
    ask = (u, v) => {
      Object.assign(site, blankSite());
      ground.groundAt(f, ...f.world(u, v), 5);
      return { ...site };
    };
  assert.ok(ask(20, 304).paved > 0.9, 'setts before the threshold');
  assert.equal(ask(20, 340).paved, 0, 'the apron ends a few paces out');
  let tracked = 0;
  for (let u = -80; u <= 120; u += 2) tracked = Math.max(tracked, ask(u, 360).track);
  assert.ok(tracked > 0.8, 'tracks fan out from the gate');
  assert.equal(ask(20, 300 + TOWN_GROUND_SHAPE.trackReach + 5).track, 0);
  assert.ok(ask(20 - 40, 360).yard > 0.9, 'the ground to the right of the way out is beaten bare');
  assert.equal(ask(20 + 40, 360).yard, 0);
  assert.equal(ask(-260, 150).yard, 0, 'the other gate has no ground');
});

test('a hill with a scarp stands lower past its line, and as it was short of it', () => {
  const site = blankSite(),
    ground = createTownGround({ fbm, vnoise, site }),
    scarped = { ...port, hill: { ...port.hill, scarp: { at: [70, 180], out: [1, 0], keep: 0.3, run: 3 } } },
    whole = townFrame({ id: 'whole', plan: port, x: 0, z: 0, water: 0 }),
    cut = townFrame({ id: 'cut', plan: scarped, x: 0, z: 0, water: 0 }),
    at = (f, u, v) => ground.groundAt(f, ...f.world(u, v), 5);
  assert.equal(at(cut, 60, 180), at(whole, 60, 180), 'short of the line the hill is whole');
  assert.ok(at(cut, 76, 180) < at(whole, 76, 180) - 8, 'past it the hill keeps a share of its height');
  assert.ok(at(cut, 76, 180) > at(whole, 140, 180) + 2, 'and its lower flank still runs up to the step');
});

test("a gate's own tracks leave the way out along it, away from the gate", () => {
  const site = blankSite(),
    ground = createTownGround({ fbm, vnoise, site }),
    plan = { ...port, gates: [{ side: 'back', u: 20, tracks: [{ bearing: 0.6, from: 50, bend: 30, reach: 160 }] }, port.gates[1]] },
    f = townFrame({ id: 'own', plan, x: 0, z: 0, water: 0 }),
    trackAt = (u, v) => {
      Object.assign(site, blankSite());
      ground.groundAt(f, ...f.world(u, v), 5);
      return site.track;
    },
    // across the way out at `out` metres from the gate: the most worn place either side of the way, and where it lies
    sweep = out => {
      let best = { on: 0, u: 0 };
      for (let u = -120; u <= 160; u += 1) {
        const on = trackAt(u, 300 + out);
        if (on > best.on) best = { on, u };
      }
      return best;
    };
  assert.equal(sweep(30).on, 0, 'no track short of where it leaves the way: nothing fans from the gate');
  const near = sweep(62),
    far = sweep(120);
  assert.ok(near.on > 0.5 && Math.abs(near.u - 20) < 12, `just past where it leaves, it runs beside the way (${near.u})`);
  assert.ok(far.on > 0.5 && Math.abs(far.u - 20) > 24, `further out it has bent away (${far.u})`);
  assert.equal(sweep(170).on, 0, 'and faded past its reach');
});

test('an inland town stands on the land as it lies', () => {
  const site = blankSite(),
    ground = createTownGround({ fbm, vnoise, site }),
    f = townFrame({ id: 'in', plan: inland, x: 0, z: 0, water: 0 });
  for (const [u, v] of [
    [0, 80],
    [0, -40],
    [100, 200],
  ])
    assert.equal(ground.groundAt(f, ...f.world(u, v), 33.5), 33.5);
  Object.assign(site, blankSite());
  ground.groundAt(f, ...f.world(0, 80), 33.5);
  assert.equal(site.paved, 1);
  Object.assign(site, blankSite());
  ground.groundAt(f, ...f.world(0, -6), 33.5);
  assert.ok(site.paved > 0.5, 'the apron before its front gate');
});

test('inland street grades keep river beds, and canal cuts end inside their retaining walls', () => {
  const site = blankSite(),
    { groundAt } = createTownGround({ fbm, vnoise, site }),
    pts = [
      [-30, 60],
      [0, 60],
      [0, 100],
    ],
    plan = {
      ...inland,
      streetY: 8,
      tiers: [{ v: 130, h: 4 }],
      canals: [
        { pts, width: 12, cutY: 3, overdig: 2 },
        { pts, width: 60 },
      ],
    },
    f = townFrame({ id: 'town', plan, x: 10, z: 20, water: 0 }),
    at = (u, v, h = 17) => groundAt(f, ...f.world(u, v), h);
  assert.equal(at(-10, 80), 8);
  assert.equal(at(50, 146), 12);
  assert.equal(at(50, 120), 8);
  assert.equal(at(300, 80), 17);
  assert.equal(at(-29, 67), 3);
  assert.equal(at(-29, 69), 8);
  assert.equal(at(-33, 60), 8);
  assert.equal(at(7, 74), 3);
  assert.equal(at(0, 101), 3);
  assert.equal(at(0, 103), 8);
  site.water = 5;
  assert.equal(at(0, 60, 1), 1);
  assert.equal(at(45, 55, 4), 4);
  assert.equal(at(45, 55, 6), 8);
});

test('a sunken plot follows the local tier and rejoins both axes of a rotated street', () => {
  const { groundAt } = createTownGround({ fbm, vnoise, site: blankSite() });
  const plan = { ...inland, streetY: 14, tiers: [{ v: 60, h: 2 }], sinks: [{ u: 28, v: 105, ru: 18, rv: 9, depth: 4 }] };
  const f = townFrame({ id: 'town', plan, x: 30, z: 40, water: 0 });
  const at = (u, v) => groundAt(f, ...f.world(u, v), 1);
  assert.equal(at(28, 105), 12);
  assert.equal(at(46, 105), 16);
  assert.equal(at(28, 96), 16);
  assert.equal(at(42, 112), 16);
  assert.ok(at(37, 105) > 12 && at(37, 105) < 16);
  assert.ok(Math.abs(at(37, 105) - at(28, 109.5)) < 1e-9);
});
