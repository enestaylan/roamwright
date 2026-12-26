import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../math/numbers/random.js';
import { GB } from '../geometry/builder/builder.js';
import { CANAL_NETWORK, canalReachRuns, createCanalNetwork } from '../geometry/towns/canal-network.js';
import { canalFootprints, canalSampleAt } from '../geometry/towns/canal-line.js';
import { buildCanalStreetBridge } from '../geometry/towns/canal-structures.js';
import { townFrame } from '../geometry/towns/land-town-ground.js';
import { TOWN_CELL, keepCanals, layTown } from '../geometry/towns/town-plan.js';
import { townLots } from '../geometry/towns/town-lots.js';

const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

test('canalReachRuns splits polylines cleanly at bends, max step and requested chainages', () => {
  const pts = [
    [0, 0],
    [40, 0],
    [40, 30],
  ];
  const runs = canalReachRuns(pts, { step: 12, breaks: [15, 55] });
  assert.ok(runs.every(r => r.len <= 12 + 1e-9));
  assert.ok(
    near(
      runs.reduce((sum, r) => sum + r.len, 0),
      70,
    ),
  );
  assert.ok(runs.some(r => near(r.s1, 15)));
  assert.ok(runs.some(r => near(r.s1, 55)));

  const sMid = canalSampleAt(pts, 50);
  assert.ok(near(sMid.u, 40) && near(sMid.v, 10));
  assert.ok(near(sMid.du, 0) && near(sMid.dv, 1));
  assert.ok(near(sMid.nu, -1) && near(sMid.nv, 0));
});

test('buildCanalNetwork builds cut canals, rings, stairs, locks, street and high bridges, galleries, bulges and still water', () => {
  const grey = new GB();
  const wood = new GB();
  const iron = new GB();
  const solids = [];
  const K = {
    f: townFrame({ id: 'canal-city', plan: { yaw: 0.2 }, x: 100, z: 200 }),
    Y: () => 6,
    grey,
    wood,
    iron,
    orders: [],
    sp: { decks: [] },
    solid: (...b) => solids.push(b),
  };

  const { buildCanalNetwork } = createCanalNetwork();
  const out = buildCanalNetwork(K, {
    seed: 11,
    canals: [
      {
        id: 'main',
        pts: [
          [-50, 20],
          [10, 20],
          [50, 40],
        ],
        width: 9,
        freeboard: 2.4,
        ringStep: 8,
        locks: [{ s: 32, length: 16, drop: 1.8 }],
        stairs: [{ s: 14, side: 1 }],
        bridges: [{ s: 52, width: 6.4 }],
        highBridges: [{ s: 78, height: 11.5, width: 3.2 }],
        galleries: [{ s0: 6, s1: 24, side: -1, tiers: 2 }],
        bulges: [{ s: 64, side: 1, protrude: 1.0 }],
      },
    ],
  });

  assert.equal(K.orders.length, 1);
  assert.equal(K.orders[0].mat, 'pool');
  assert.equal(K.orders[0].shadow, false);
  assert.equal(K.orders[0].mesh, out.water);
  assert.ok(grey.count > 0 && wood.count > 0 && iron.count > 0 && out.water.count > 0);
  assert.equal(out.locks.length, 1);
  assert.ok(near(out.locks[0].upperY - out.locks[0].lowerY, 1.8));
  assert.equal(out.bridges.length, 1);
  assert.equal(out.highBridges.length, 1);
  assert.ok(out.highBridges[0].deckY >= 6 + 11.5 - 1e-6);
  assert.ok(solids.length > 4);
  assert.ok(out.decks.length >= 6, 'lock footwalks, water stairs, street bridge, high bridge and gallery decks');

  // Canal water stands below street level (Y = 6) and steps down past the lock
  const wParts = out.water.parts(false);
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 1; i < wParts.position.length; i += 3) {
    const y = wParts.position[i];
    assert.equal(wParts.normal[i], 1, 'no vertical faces in the water at the mouth or between reaches');
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  assert.ok(maxY < 6, `canal water (${maxY}) must sit below street level (6)`);
  assert.ok(near(maxY - minY, 1.8), 'the surface drops by the full height of the lock');
  for (const b of [grey, wood, iron, out.water]) {
    const p = b.parts(false);
    assert.ok(p.position.every(Number.isFinite));
    assert.ok(p.normal.every(Number.isFinite));
  }
});

test('town-plan keepCanals and layTown keep lots and lanes off canal water without changing towns without canals', () => {
  const basePlan = {
    half: 80,
    depth: 120,
    inland: true,
    town: {
      margin: 6,
      kept: [],
      squares: [{ u: 0, v: 60, w: 18, d: 18 }],
      streets: [
        {
          pts: [
            [-60, 60],
            [60, 60],
          ],
          w: 6,
        },
        {
          pts: [
            [0, 10],
            [0, 110],
          ],
          w: 6,
        },
      ],
      districts: [
        { id: 'west', u0: -70, u1: -4, v0: 10, v1: 110, lane: 3.4, lanes: 22, alleys: 24, crook: 4, cobbled: true },
        { id: 'east', u0: 4, u1: 70, v0: 10, v1: 110, lane: 3.4, lanes: 22, alleys: 24, crook: 4, cobbled: true },
      ],
    },
  };

  // Identical when p.canals is omitted
  const a = layTown(basePlan, mulberry32(42));
  const b = layTown(basePlan, mulberry32(42));
  assert.deepEqual(a.cells, b.cells);

  // With a canal cutting along u = 28, water cells stay KEPT and zero house lots land on the canal
  const canals = [
    {
      pts: [
        [28, 8],
        [28, 112],
      ],
      width: 9,
      wallWidth: 1.2,
      margin: 1.5,
    },
  ];
  const withCanal = layTown({ ...basePlan, canals }, mulberry32(42));
  for (let v = 14; v <= 106; v += 4) {
    assert.equal(withCanal.at(28, v), TOWN_CELL.KEPT, `canal centreline at v=${v} stays KEPT even across streets`);
  }
  const lanes = withCanal.lines.filter(l => l.kind === 'lane');
  assert.ok(lanes.length > 0);
  for (const line of lanes) {
    for (let i = 1; i < line.pts.length; i++) {
      const [u, v] = line.pts[i - 1],
        [x, y] = line.pts[i];
      for (let j = 0; j <= 20; j++) assert.notEqual(withCanal.at(u + ((x - u) * j) / 20, v + ((y - v) * j) / 20), TOWN_CELL.KEPT);
    }
  }
  const lots = townLots(withCanal, mulberry32(99));
  const footprints = canalFootprints(canals);
  const half = footprints[0].halfWidth;
  assert.ok(lots.length > 0, 'lots are still placed outside the canal');
  for (const lot of lots) {
    assert.ok(Math.abs(lot.u - 28) > half - 0.5, `lot at u=${lot.u} must not sit in the canal corridor`);
  }

  // Standalone keepCanals stamps KEPT cleanly
  keepCanals(a, canals);
  assert.equal(a.at(28, 50), TOWN_CELL.KEPT);
});

test('canal boats clear masonry and the bed with their keel below and their gunwale above the local waterline', () => {
  const { buildCanalNetwork } = createCanalNetwork();
  for (const [s, waterY] of [
    [10, 3],
    [32, 2],
    [60, 1],
  ]) {
    const wood = new GB();
    const canal = {
      pts: [
        [0, 0],
        [45, 0],
        [45, 30],
      ],
      width: 2.5,
      bedDepth: 1,
      waterY: 3,
      locks: [{ s: 32, length: 14, drop: 2 }],
    };
    const draw = boats => buildCanalNetwork({ grey: new GB(), wood, iron: new GB(), Y: () => 5.4 }, { canals: [{ ...canal, boats }] });
    draw([]);
    const without = wood.count;
    draw([{ s, length: 12 }]);
    const { u, v, nu, nv } = canalSampleAt(canal.pts, s);
    let bottom = Infinity,
      top = -Infinity,
      beam = 0;
    for (let i = without * 2; i < wood.count; i += 3) {
      const x = wood.positions[i],
        y = wood.positions[i + 1],
        z = wood.positions[i + 2];
      beam = Math.max(beam, Math.abs((x - u) * nu + (-z - v) * nv));
      bottom = Math.min(bottom, y);
      top = Math.max(top, y);
    }
    assert.ok(beam > 0.5 && beam < canal.width / 2, 'half beam ' + beam);
    assert.ok(bottom > waterY - canal.bedDepth && bottom < waterY && top > waterY, [bottom, waterY, top].join(' '));
    assert.equal(wood.M, null);
  }
});

test('the stone street bridge meets the walkable slopes at the crown and both banks', () => {
  const grey = new GB();
  const { bridges } = createCanalNetwork().buildCanalNetwork(
    { grey, Y: () => 3 },
    {
      canals: [
        {
          pts: [
            [-20, 0],
            [20, 0],
          ],
          bridges: [{ s: 20 }],
        },
      ],
    },
  );
  const { span, crownY } = bridges[0],
    p = grey.positions;
  const ends = new Set();
  for (let i = 0; i < grey.count; i += 3) {
    const x = Math.abs(p[i]);
    // Sample the clear lane and the outer edges of the slabs, excluding the raised parapets.
    if ((x > 2.6 && !near(x, 3.1)) || Math.abs(p[i + 2]) > span / 2 + 1e-5) continue;
    const top = crownY - ((crownY - 3) * Math.abs(p[i + 2]) * 2) / span;
    assert.ok(p[i + 1] <= top + 1e-5, 'paving stays underfoot');
    if (near(p[i + 1], top, 1e-5)) ends.add(Math.round(p[i + 2]));
  }
  assert.deepEqual(
    [...ends].sort((a, b) => a - b),
    [-Math.round(span / 2), 0, Math.round(span / 2)],
  );
});

test('street bridge masonry courses touch the spandrel along the full span', () => {
  const masonry = [];
  const width = 7;
  buildCanalStreetBridge(
    {
      CANAL_NETWORK,
      canalSampleAt,
      stone: { box: (x, y, z, length, height, depth) => masonry.push({ x, y, z, length, height, depth }) },
      stoneCol: [0.5, 0.5, 0.5],
      copingCol: [0.6, 0.6, 0.6],
      groundAt: () => 3,
      solid: () => {},
      decks: [],
      addedDecks: [],
    },
    {
      pts: [
        [-20, 0],
        [20, 0],
      ],
    },
    { s: 20, width },
    0,
  );
  const spandrels = masonry.filter(piece => piece.depth === width && piece.x === 0 && piece.length < 3);
  assert.equal(spandrels.length, 12);
  for (const spandrel of spandrels) {
    const courses = masonry.filter(piece => piece.z === spandrel.z);
    const parapets = courses.filter(piece => piece.depth === 0.42);
    const ring = courses.filter(piece => piece.depth === 0.22);
    assert.equal(parapets.length, 2);
    assert.equal(ring.length, 2);
    for (const parapet of parapets) assert.ok(near(parapet.y, spandrel.y + spandrel.height));
    for (const course of ring) {
      assert.ok(near(course.y, spandrel.y));
      assert.ok(Math.abs(course.x) - course.depth / 2 < width / 2);
      assert.ok(course.length >= spandrel.length - 0.02 - 1e-6);
    }
  }
});

test('a graded canal turns without a hole, closes blind ends and opens just one bank at a junction', () => {
  const grey = new GB(),
    iron = new GB(),
    f = townFrame({ id: 'basin', plan: { yaw: 0 }, x: 0, z: 0, water: 0 }),
    canal = {
      pts: [
        [0, 0],
        [60, 0],
        [60, 60],
      ],
      width: 8,
      wallWidth: 1,
      towpath: 3,
      waterY: 2,
      ringStep: 10,
      step: 15,
      closedStart: true,
      closedEnd: true,
      openings: [{ s0: 10, s1: 30, side: 1 }],
    },
    { water, decks } = createCanalNetwork().buildCanalNetwork(
      { grey, iron, f, Y: () => 0, sp: { decks: [] } },
      { streetY: 6, canals: [canal] },
    );
  assert.equal(canalFootprints([canal])[0].halfWidth, 9.5);
  assert.ok(decks.every(d => d.y === 6));
  assert.ok(decks.some(d => d.x < 0) && decks.some(d => d.z < -60));
  assert.ok(!decks.some(d => d.x > 10 && d.x < 30 && d.z < 0));
  assert.ok(decks.some(d => d.x > 10 && d.x < 30 && d.z > 0));
  for (const b of [grey, iron]) {
    const p = b.parts(false).position;
    for (let i = 0; i < p.length; i += 3)
      assert.ok(!(p[i] > 10.01 && p[i] < 29.99 && p[i + 1] > 2 && p[i + 2] < -3.9), 'open bank is clear');
  }
  const { position: p, normal: n } = water.parts(false);
  for (const side of [-4, 4]) {
    let hits = 0;
    for (let i = 0; i < p.length; i += 3) if (n[i + 1] === 1 && near(p[i], 60 - side) && near(p[i + 2], -side)) hits++;
    assert.ok(hits >= 2, 'both water surfaces meet at the mitre');
  }
});

test('an elevated crossing continues through both tower arches at deck height', () => {
  const grey = new GB(),
    solids = [],
    f = townFrame({ id: 'quay', plan: { yaw: 0 }, x: 0, z: 0, water: 0 });
  const {
    highBridges: [{ deckY }],
    decks,
  } = createCanalNetwork().buildCanalNetwork(
    { grey, f, sp: { decks: [] }, solid: (...args) => solids.push(args) },
    { streetY: 4, canals: [], highBridges: [{ a: [-16, 0], b: [16, 0], width: 5, height: 13, towers: { width: 6 } }] },
  );
  assert.equal(deckY, 17);
  assert.equal(solids.length, 4);
  for (const [, v, , half] of solids) assert.ok(Math.abs(v) - half > 1.5);
  for (let x = -19; x <= 19; x++) assert.ok(decks.some(d => Math.abs(x - d.x) <= d.hx && d.y === deckY));
  const p = grey.parts(false).position;
  for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i + 2]) < 1.5) assert.ok(p[i + 1] <= deckY || p[i + 1] > deckY + 2.3);
});

test('a canal with a natural bed has no masonry sill at the mouth', () => {
  const grey = new GB(),
    orders = [];
  createCanalNetwork().buildCanalNetwork(
    { grey, orders, Y: () => 6 },
    {
      linedBed: false,
      waterMaterial: 'river',
      canals: [
        {
          pts: [
            [0, 0],
            [42, 0],
          ],
          width: 10,
          ringStep: 0,
        },
      ],
    },
  );
  assert.equal(orders[0].mat, 'river');
  const { position, normal } = grey.parts(false);
  let walls = 0;
  for (let i = 0; i < position.length; i += 3) {
    if (normal[i + 1] === 1) {
      assert.ok(Math.abs(position[i + 2]) > 4.8);
      walls++;
    }
  }
  assert.ok(walls > 0);
});

test('lock water steps at the gate leaves all the way to their meeting point', () => {
  const { water } = createCanalNetwork().buildCanalNetwork(
    { grey: new GB(), Y: () => 8 },
    {
      canals: [
        {
          pts: [
            [0, 0],
            [80, 0],
          ],
          width: 12,
          waterY: 5,
          locks: [{ s: 40, length: 20, drop: 2 }],
        },
      ],
    },
  );
  const { position: p, normal: n } = water.parts(false),
    centre = [];
  for (let i = 0; i < p.length; i += 3) if (n[i + 1] === 1 && Math.abs(p[i + 2]) < 0.01) centre.push([p[i], p[i + 1]]);
  for (const [s, y] of [
    [30, 5],
    [50, 4],
  ]) {
    const tip = s - 6 * Math.tan(0.34);
    for (const level of [y, y - 1]) assert.ok(centre.some(([x, h]) => near(x, tip, 1e-5) && h === level));
    assert.ok(!centre.some(([x, h]) => near(x, s) && h === y));
  }
});
