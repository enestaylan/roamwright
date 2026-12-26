import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCleftHarbour, cleftNet, CLEFT_HARBOUR_DEFAULTS } from '../geometry/towns/cleft-harbour.js';
import { netSheets } from '../geometry/towns/cleft-rigging.js';
import { createCleft } from '../geometry/towns/cleft-plan.js';
import { createTownGround, TOWN_GROUND_SHAPE } from '../geometry/towns/land-town-ground.js';
import { townFrame, townMask } from '../geometry/towns/town-frame.js';
import { KEPT, layTown } from '../geometry/towns/town-plan.js';
import { createNoise } from '../math/numbers/noise.js';
import { createHash, mulberry32 } from '../math/numbers/random.js';

// A crooked cut from out past the mouth to its apex, bending twice.
const spec = {
  pts: [
    [0, -40],
    [0, 20],
    [-30, 90],
    [-20, 170],
  ],
  width: 40,
};

test('a cleft says how far across and along it a place lies, and where its rims run', () => {
  const cleft = createCleft(spec);
  assert.ok(cleft.length > 210 && cleft.length < 240, 'its length follows the smoothed line');
  assert.equal(cleft.apexWidth, 24, 'it narrows towards the apex');
  assert.ok(cleft.halfAt(0) > cleft.halfAt(cleft.length));
  const mid = cleft.measure(0, 0);
  assert.ok(Math.abs(mid.across) < 3 && mid.outside < -18, 'a place by its line lies well inside the cut');
  const left = cleft.measure(-40, 0),
    right = cleft.measure(40, 0);
  assert.ok(left.across > 0 && right.across < 0, 'left going from the mouth to the apex is positive');
  assert.ok(Math.abs(left.outside + left.rim - Math.abs(left.across)) < 1e-9, 'outside is metres beyond the rim');
  assert.ok(cleft.measure(500, 900).outside > 400, 'a far place is plainly outside');
  // the rim lies `ledge` beyond the water's edge, every point of it, and its normals point out of the cut
  const water = cleft.edge(0, 3),
    rim = cleft.edge(cleft.ledge, 3);
  assert.equal(water.length, rim.length);
  for (const p of rim) {
    const r = cleft.measure(p.u, p.v);
    assert.ok(Math.abs(r.outside) < 0.6, `the rim lies on the rim (${r.outside})`);
    assert.ok(cleft.measure(p.u + p.nu * 3, p.v + p.nv * 3).outside > r.outside + 2, 'its normal points out of the cut');
  }
  assert.deepEqual([rim[0].side, rim.at(-1).side], [1, -1], 'up the left side and back down the right');
  assert.ok(
    rim.some(p => p.side === 0),
    'round the apex',
  );
});

const { fbm, vnoise } = createNoise(5);
const port = {
  yaw: 0.3,
  half: 160,
  depth: 220,
  quayHalf: 30,
  quay: 18,
  rise: 0,
  gates: [{ side: 'back', u: 0 }],
  keep: { u: 100, v: 180, w: 30, d: 30 },
  cleft: spec,
};
const blankSite = () => ({ paved: 0, track: 0, yard: 0, chalk: 0, water: 0 });

test("a port's cleft is dug to its bed between sheer sides and its ground stands level beyond", () => {
  const site = blankSite(),
    ground = createTownGround({ fbm, vnoise, site }),
    f = townFrame({ id: 'cleft', plan: port, x: 0, z: 0, water: 0 }),
    at = (u, v, h = 5) => ground.groundAt(f, ...f.world(u, v), h),
    bed = -9;
  assert.equal(at(0, 40), bed, 'the cut is dug to its bed');
  const cleft = createCleft(spec),
    apex = cleft.line.slice(-2);
  assert.equal(at(apex[0], apex[1] - 4), bed, 'all the way to the apex');
  // out from the rim at the middle of the cut's right side
  const rim = cleft.edge(cleft.ledge, 3).filter(p => p.side < 0),
    p = rim[rim.length >> 1],
    out = d => at(p.u + p.nu * d, p.v + p.nv * d);
  assert.equal(out(TOWN_GROUND_SHAPE.cleftDig - 0.5), bed, 'and a little past its rim, under the works');
  const uncut = d => ground.uncutAt(f, ...f.world(p.u + p.nu * d, p.v + p.nv * d));
  assert.ok(uncut(0) > 15 && uncut(-12) > 15, 'uncut, the town stands level over it');
  assert.equal(
    uncut(TOWN_GROUND_SHAPE.cleftDig + TOWN_GROUND_SHAPE.cleftRise + 2),
    out(TOWN_GROUND_SHAPE.cleftDig + TOWN_GROUND_SHAPE.cleftRise + 2),
    'as it does beyond',
  );
  assert.ok(at(60, 60) > 15, 'beyond it the town stands high');
  assert.ok(out(TOWN_GROUND_SHAPE.cleftDig + TOWN_GROUND_SHAPE.cleftRise + 2) > 15, 'climbing back within a few metres');
});

test('an outline port lays its ground only about its outline', () => {
  const outline = [
      { a: [-100, 0], b: [100, 0], open: true },
      { a: [100, 0], b: [100, 200] },
      { a: [100, 200], b: [-100, 200] },
      { a: [-100, 200], b: [-100, 0] },
    ],
    plan = { ...port, cleft: undefined, outline, outlineGround: { near: 20, far: 80 } },
    rect = { ...plan, outlineGround: undefined },
    ground = createTownGround({ fbm, vnoise, site: blankSite() }),
    f = townFrame({ id: 'o', plan, x: 0, z: 0, water: 0 }),
    g = townFrame({ id: 'r', plan: rect, x: 0, z: 0, water: 0 }),
    at = (frame, u, v, h) => ground.groundAt(frame, ...frame.world(u, v), h);
  assert.equal(at(f, 185, 100, 3), 3, 'past `far` of the outline the land is its own');
  assert.notEqual(at(g, 185, 100, 3), 3, 'where a plain port levels its whole rectangle');
  assert.equal(at(f, 0, 100, 3), at(g, 0, 100, 3), 'inside, the ground is the same');
  assert.equal(at(f, 0, -30, -2), at(g, 0, -30, -2), 'off its open leg the harbour is dug');
  const m = (frame, u, v) => townMask([frame], ...frame.world(u, v));
  assert.ok(m(f, 180, 100) < m(g, 180, 100), 'its mask follows the outline');
  // its gates' aprons are laid where they stand
  const site = blankSite(),
    gated = { ...plan, gates: [{ side: 'right', v: 100, at: [100, 100], out: [1, 0] }] },
    paved = createTownGround({ fbm, vnoise, site }),
    h = townFrame({ id: 'g', plan: gated, x: 0, z: 0, water: 0 });
  paved.groundAt(h, ...h.world(103, 100), 3);
  assert.ok(site.paved > 0.5, 'the apron lies before the gate in its wall');
  Object.assign(site, blankSite());
  paved.groundAt(h, ...h.world(gated.half + 3, 100), 3);
  assert.equal(site.paved, 0, 'not at the rectangle side');
});

test("a town's plan keeps its cleft and the room along its rims free", () => {
  const town = {
      margin: 6,
      kept: [],
      squares: [],
      streets: [],
      districts: [{ id: 'all', u0: -160, u1: 160, v0: 0, v1: 220, lanes: 3, alleys: 3, lane: 4 }],
    },
    plan = layTown({ ...port, town }, mulberry32(3)),
    cleft = createCleft(spec);
  for (let v = 1; v < 200; v += 3)
    for (let u = -150; u < 150; u += 3) {
      const r = cleft.measure(u, v);
      if (r.outside < cleft.keep - 1) assert.equal(plan.at(u, v), KEPT, `(${u}, ${v}) is kept`);
    }
});

// A builder that keeps every vertex and every placed piece.
function recorder() {
  return {
    vertices: [],
    pieces: [],
    raw(...v) {
      this.vertices.push(v);
    },
    add(geometry, colour, matrix) {
      this.pieces.push({ geometry, colour, at: [matrix.elements[12], matrix.elements[13], matrix.elements[14]] });
    },
  };
}

test("a cleft harbour's works: faces into the cut, causeways as decks, rings at the tide line, nets with huts", () => {
  const cleft = createCleft(spec),
    water = 0,
    top = 24,
    ground = (u, v) => (cleft.measure(u, v).outside > 0 ? top : -9),
    make = seed => {
      const builders = { face: recorder(), stone: recorder(), wood: recorder() };
      return {
        builders,
        out: buildCleftHarbour(builders, cleft, { level: () => top, ground, water, look: { huts: { count: 6, seed }, lines: 4 } }),
      };
    },
    { builders, out } = make(2);
  assert.equal(builders.face.vertices.length % 3, 0);
  assert.ok(builders.face.vertices.length > 1000, 'the faces are built');
  // every face turns into the cut: its normal points from the rim towards the middle line
  let into = 0,
    all = 0;
  for (const [x, y, z, nx, , nz] of builders.face.vertices) {
    if (y < 4) continue; // the upper face, above the ledge
    const u = x,
      v = -z,
      r = cleft.measure(u, v),
      a = cleft.measure(u + nx, v - nz);
    if (Math.abs(nx) + Math.abs(nz) < 0.5) continue;
    all++;
    if (a.outside < r.outside) into++;
  }
  assert.ok(into > all * 0.95, `the faces look into the cut (${into} of ${all})`);
  // the faces' triangles wind the way their normals point, so none is culled from the cut
  let wound = 0;
  const f = builders.face.vertices;
  for (let i = 0; i < f.length; i += 3) {
    const [a, b, c] = [f[i], f[i + 1], f[i + 2]],
      ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2],
      n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    if (n[0] * a[3] + n[1] * a[4] + n[2] * a[5] > 0) wound++;
  }
  assert.ok(wound > (f.length / 3) * 0.95, 'triangles wind with their normals');
  // the causeways are level decks at the ground's height along both rims, the apron behind them decks a little over it
  const { causeway, clear, proud } = CLEFT_HARBOUR_DEFAULTS,
    ways = out.decks.filter(d => d.across === causeway / 2),
    aprons = out.decks.filter(d => d.across !== causeway / 2);
  assert.ok(ways.length > 40 && aprons.length > ways.length);
  for (const d of ways) {
    assert.equal(d.y, top);
    const r = cleft.measure(d.u, d.v);
    assert.ok(r.outside > 0 && r.outside < causeway, 'a deck lies along the rim, outside the cut');
  }
  for (const d of aprons) {
    assert.ok(d.y < top + 4 * proud && d.y > top - 2 * proud, 'the apron lies on the ground it closes');
    const r = cleft.measure(d.u, d.v);
    assert.ok(r.outside > causeway - 1 && r.outside < clear + 1, 'behind the causeway, as far as the ground is whole');
  }
  // the paving and the apron are seen from above: nothing they lay faces down
  const paved = builders.stone.vertices.filter(([, y]) => y > top - 1);
  assert.ok(paved.length > 1000 && paved.every(([, , , , ny]) => ny > -0.01), 'the paving faces up');
  // rings at the high-tide line, in the water's edge
  const rings = builders.stone.pieces.filter(p => p.geometry.type === 'TorusGeometry');
  assert.ok(rings.length > 30);
  for (const ring of rings) {
    assert.ok(Math.abs(ring.at[1] - CLEFT_HARBOUR_DEFAULTS.ringHeight) < 1e-6);
    assert.ok(Math.abs(cleft.measure(ring.at[0], -ring.at[2]).outside + cleft.ledge) < 0.5);
  }
  // stairs come down to the ledge
  const low = builders.stone.pieces.filter(p => p.geometry.type === 'BoxGeometry' && p.at[1] < CLEFT_HARBOUR_DEFAULTS.ledgeHeight + 0.5);
  assert.ok(low.length >= 2, 'the stairs reach the ledge');
  // nets span the cut between the parapets, carrying the huts
  assert.equal(out.huts, 6);
  assert.ok(builders.wood.vertices.length > 1000, 'the hawsers, huts and lines are built');
  const ys = builders.wood.vertices.map(v => v[1]);
  assert.ok(Math.max(...ys) < top + 6 && Math.min(...ys) > water, 'the nets hang between the rims and the water');
  // the nets' knots, planned without building: rope by rope across the cut, the hawsers on the ropes built, sagging in the middle
  const net = cleftNet(cleft, { level: () => top, water, look: { huts: { count: 6, seed: 2 } } }),
    web = net.rows.map(row => row.knots);
  assert.ok(web.length > 2 && web.every(row => row.length === web[0].length && row.length > 2));
  const near = ([x, y, z]) => builders.wood.vertices.some(v => Math.hypot(v[0] - x, v[1] - y, v[2] - z) < 0.2),
    hawsers = net.rows.filter(row => row.hawser);
  assert.ok(hawsers.length > 1 && near(hawsers[0].knots[1]) && near(hawsers.at(-1).knots.at(-2)), 'the hawsers lie on the built ropes');
  const mid = web[1][web[1].length >> 1];
  assert.ok(mid[1] < web[1][0][1] && mid[1] < web[1].at(-1)[1], 'a rope sags in its middle');
  // each sweep begins and ends on a hawser, and its net is one sheet through its knots, measured in metres
  const sweeps = [...new Set(net.rows.map(row => row.sweep))];
  for (const s of sweeps) {
    const own = net.rows.filter(row => row.sweep === s);
    assert.ok(own[0].hawser && own.at(-1).hawser, `sweep ${s} is bounded by hawsers`);
  }
  const sheets = netSheets(net);
  assert.equal(sheets.length, sweeps.length);
  const first = sheets[0];
  assert.equal(first.position.length / 3, first.uv.length / 2);
  assert.ok(first.uv[2] > 1 && first.uv.at(-1) > 1, 'its distances run across and along the cut');
  assert.deepEqual(cleftNet(cleft, { level: () => top, water, look: { net: null } }).rows, []);
  // the same seed builds the same works, another another
  assert.deepEqual(make(2).builders.wood.vertices.slice(0, 200), builders.wood.vertices.slice(0, 200));
  const other = make(3).builders.wood.pieces.map(p => p.at);
  assert.notDeepEqual(
    other,
    builders.wood.pieces.map(p => p.at),
  );
  // where the ground stands low over the water nothing is built
  const flat = { face: recorder(), stone: recorder(), wood: recorder() },
    none = buildCleftHarbour(flat, cleft, { level: () => 1, water });
  assert.deepEqual([none.decks.length, flat.face.vertices.length, none.huts], [0, 0, 0]);
});

test("a port's ditch is dug before its wall, level-floored and steep-sided", () => {
  const ditch = {
      pts: [
        [110, 20],
        [110, 180],
      ],
      half: 8,
      depth: 6,
    },
    outline = [
      { a: [-100, 0], b: [100, 0], open: true },
      { a: [100, 0], b: [100, 200] },
      { a: [100, 200], b: [-100, 200] },
      { a: [-100, 200], b: [-100, 0] },
    ],
    plan = { ...port, cleft: undefined, outline, outlineGround: { near: 20, far: 80 } },
    ground = createTownGround({ fbm, vnoise, site: blankSite() }),
    f = townFrame({ id: 'd', plan, x: 0, z: 0, water: 0 }),
    g = townFrame({ id: 'e', plan: { ...plan, ditches: [ditch] }, x: 0, z: 0, water: 0 }),
    at = (frame, u, v) => ground.groundAt(frame, ...frame.world(u, v), 3);
  assert.ok(Math.abs(at(f, 110, 100) - at(g, 110, 100) - 6) < 1e-9, 'its floor lies its depth down');
  assert.ok(Math.abs(at(f, 113, 100) - at(g, 113, 100) - 6) < 1e-9, 'across its floor');
  assert.equal(at(g, 119, 100), at(f, 119, 100), 'and the ground beyond its rim is untouched');
  assert.equal(at(g, 110, 190), at(f, 110, 190), 'as past its end');
});

test('no corner of the uneven ground stands through the paving behind a cleft harbour', () => {
  const cleft = createCleft(spec),
    { causeway, clear } = CLEFT_HARBOUR_DEFAULTS,
    top = 24,
    cell = 6, // metres between two points of the ground's own mesh, larger than the paving's cells
    hash = createHash(),
    height = (i, j) => top + 0.5 * hash(i, j, 77),
    ground = (u, v) => {
      if (cleft.measure(u, v).outside < causeway) return -9;
      const [i, j] = [Math.floor(u / cell), Math.floor(v / cell)],
        [a, b] = [u / cell - i, v / cell - j];
      return a + b <= 1
        ? height(i, j) + a * (height(i + 1, j) - height(i, j)) + b * (height(i, j + 1) - height(i, j))
        : height(i + 1, j + 1) + (1 - a) * (height(i, j + 1) - height(i + 1, j + 1)) + (1 - b) * (height(i + 1, j) - height(i + 1, j + 1));
    },
    builders = { face: recorder(), stone: recorder(), wood: recorder() };
  buildCleftHarbour(builders, cleft, { level: () => top, ground, water: 0 });
  const { vertices } = builders.stone,
    paving = [];
  for (let i = 0; i < vertices.length; i += 3) {
    const corners = vertices.slice(i, i + 3);
    if (corners.every(([, y]) => y > top - 1)) paving.push(corners);
  }
  // the paving's height at a place: the highest of its triangles there, for on the inside of a bend its cells lie over one another
  const pavedAt = (x, z) => {
    let highest = -Infinity;
    for (const [a, b, c] of paving) {
      const area = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]),
        p = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / area,
        q = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / area;
      if (p >= -1e-9 && q >= -1e-9 && p + q <= 1 + 1e-9) highest = Math.max(highest, a[1] * (1 - p - q) + b[1] * p + c[1] * q);
    }
    return highest;
  };
  let seen = 0;
  for (let u = -90; u < 60; u += 0.9)
    for (let v = 0; v < 190; v += 0.9) {
      const { outside } = cleft.measure(u, v);
      if (outside < causeway + 0.1 || outside > clear - 4) continue; // its outer edge is let into the ground
      const over = pavedAt(u, -v) - ground(u, v);
      if (over === -Infinity) continue;
      seen++;
      assert.ok(over > -1e-6, `the ground stands ${-over} m through the paving at ${u}, ${v}`);
    }
  assert.ok(seen > 2000, `the paving was looked at (${seen})`);
});
