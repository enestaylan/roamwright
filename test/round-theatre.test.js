import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clothBuilder } from '../geometry/cloth/hung-cloth.js';
import { ribbedRoof } from '../geometry/cloth/ribbed-roof.js';
import { CityFaces, SURFACE } from '../geometry/builder/city-surface.js';
import { blockFlight } from '../geometry/premises/block-flight.js';
import { buildBlock } from '../geometry/premises/level-faces.js';
import { thickWall } from '../geometry/premises/thick-wall.js';
import { netChair } from '../geometry/props/net-chair.js';
import { acousticCanopy } from '../geometry/towns/acoustic-canopy.js';
import { bowlFountain } from '../geometry/towns/bowl-fountain.js';
import { crescentPrint } from '../geometry/towns/flag-prints.js';
import { layLampRig } from '../geometry/towns/lamp-rig.js';
import { archLine, layTruss } from '../geometry/towns/lattice-truss.js';
import { bowedEdge, paneCurtain } from '../geometry/towns/pane-curtain.js';
import { STAGE_THINGS } from '../geometry/towns/stage-things.js';
import { buildFitting } from '../geometry/towns/street-fittings.js';
import { TICKET_WINDOWS, ticketWindowPlan } from '../geometry/towns/ticket-windows.js';
import { roofed } from '../geometry/builder/roofed-faces.js';
import { roundTheatre } from '../geometry/premises/round-theatre.js';
import { polygonArea } from '../math/plane/polygon.js';
import { roundFlights } from '../geometry/premises/round-flights.js';
import { createPrismField } from '../motion/solids/prism-field.js';

const isWhole = parts => parts.position.every(Number.isFinite) && parts.faces > 0,
  areUpright = solids => solids.every(({ points, y0, y1 }) => polygonArea(points) > 0 && y1 > y0);

const BANKS = [
  { rows: 3, deep: 0.9, high: 0.4, walk: 2, parapet: 0.5 },
  { rows: 6, deep: 0.9, high: 0.45 },
];

test('the rows of a round theatre climb, bear whoever sits there and are climbed by their stairs in steps a leg takes', () => {
  const theatre = roundTheatre({ radius: 10, past: 2, banks: BANKS, stairs: [-0.8, 0, 0.8], gallery: {} }),
    faces = new CityFaces();
  theatre.build(faces);
  assert.ok(isWhole(faces.parts()));
  assert.ok(areUpright(theatre.solids));
  assert.equal(theatre.rows.length, 9);
  assert.ok(theatre.rows.every(({ y }, i) => !i || y > theatre.rows[i - 1].y));
  const field = createPrismField(theatre.solids);
  for (const { x, y, z } of theatre.seats) assert.ok(Math.abs(field.ground(x, z, y + 0.3) - y) < 1e-6, 'a seat stands on its row');
  // up the middle stair, from the floor to the gallery
  let feet = 0;
  for (let r = 9; r < theatre.top.radius - 1; r += 0.05) {
    const floor = field.ground(-r, 0, feet + 0.4);
    if (floor === -Infinity) continue;
    assert.ok(floor - feet < 0.25 && floor >= feet - 1e-6, `a step of ${floor - feet} m at ${r}`);
    feet = floor;
  }
  assert.equal(feet, theatre.top.y);
});

test('a round theatre leaves its stairs and what is cut out of it free of seats', () => {
  const open = [{ from: 0.3, to: 0.5, rows: [4, 6] }],
    { seats } = roundTheatre({ radius: 10, banks: BANKS, stairs: [0], open }),
    angleOf = ({ x, z }) => Math.atan2(z, -x);
  assert.ok(seats.every(seat => Math.abs(angleOf(seat)) * Math.hypot(seat.x, seat.z) > 0.6));
  assert.ok(seats.every(seat => seat.row < 4 || seat.row > 6 || angleOf(seat) < 0.3 || angleOf(seat) > 0.5));
});

test('an arch stands on its feet and rises as told, and its truss tells where its chords run', () => {
  const line = archLine({ from: [-20, 0, 0], to: [20, 0, 0], rise: 9, lean: [0, 0, 2] }),
    faces = new CityFaces(),
    { chords } = layTruss(faces, { line, wide: 1.6, deep: 1.8, bay: 2 });
  assert.ok(isWhole(faces.parts()));
  assert.ok(Math.hypot(...line[0].map((v, i) => v - [-20, 0, 0][i])) < 1e-9);
  assert.ok(Math.abs(line[24][1] - 9) < 1e-9 && Math.abs(line[24][2] - 2) < 1e-9);
  assert.equal(chords.length, 3);
  const crown = chords[2][Math.floor(chords[2].length / 2)];
  assert.ok(Math.abs(crown[1] - 7.2) < 0.15, 'the third chord hangs under the two');
});

test('a thick wall lets one through its doors and not through its windows', () => {
  const holes = [
      { u0: 2, u1: 4, v0: 0, v1: 2.4 },
      { u0: 6, u1: 7, v0: 1.5, v1: 3 },
    ],
    solids = thickWall(new CityFaces(), { from: [0, 0], to: [10, 0], up: [0, 5], thick: 0.6, holes }),
    field = createPrismField(solids),
    hit = { x: 0, z: 0 };
  assert.ok(areUpright(solids));
  assert.equal(field.push(3, 0.1, 0, 0.3, hit), false);
  assert.equal(field.push(6.5, 0.1, 0, 0.3, hit), true);
  // one that is told so lets who flies through its windows too, and is as whole beside and over them
  const open = createPrismField(thickWall(new CityFaces(), { from: [0, 0], to: [10, 0], up: [0, 5], thick: 0.6, through: 1, holes }));
  assert.ok(open.distance(6.5, 2.25, 0) > 0.4);
  for (const [x, y] of [[6.5, 0.7], [6.5, 4], [5, 2.25], [3, 4]]) assert.ok(open.distance(x, y, 0) <= 0, `${x}, ${y}`); // prettier-ignore
});

test('a canopy hangs its lamps under its boards, and leans as far as told', () => {
  const faces = new CityFaces(),
    { lamps, rings } = acousticCanopy(faces, { at: [0, 9, 0], radius: 6, tilt: 0.1 });
  assert.ok(isWhole(faces.parts()));
  assert.ok(lamps.length > 20 && lamps.every(([, y]) => y < 9));
  assert.ok(rings.every(({ y }, i) => !i || y < rings[i - 1].y));
});

test('a fountain runs over from its bowl: the upper water lies over the lower, and its stone bars the way', () => {
  const faces = new CityFaces(),
    { basins, solids } = bowlFountain(faces, { radius: 5 });
  assert.ok(isWhole(faces.parts()) && areUpright(solids));
  assert.ok(basins[1].water.y > basins[0].water.y + 0.5);
  assert.equal(basins[1].jets.length, 1);
});

test('a net chair stands on the ground and is a handful of faces far off', () => {
  const { shell, frame } = netChair(),
    far = netChair({ detail: 0 });
  let low = Infinity;
  for (let i = 1; i < frame.position.length; i += 3) low = Math.min(low, frame.position[i]);
  assert.ok(Math.abs(low) < 0.03);
  assert.ok(far.frame === null && far.shell.index.length * 5 < shell.index.length);
});

test('a ribbed roof hangs from its ribs, dips between them and carries the cloths told', () => {
  const rib = z => Array.from({ length: 9 }, (_, i) => [i * 2, 4 + Math.sin((i / 8) * Math.PI) * 3, z]),
    cloth = clothBuilder(),
    { skinAt, sheets } = ribbedRoof(cloth, {
      ribs: [rib(-8), rib(0), rib(8)],
      sheets: [{ rows: 4 }, { kind: 'swags', rows: 2, wide: 2 }, { kind: 'festoons', rows: 2, wide: 2, tails: 0.8, askew: 0.1 }],
    });
  assert.ok(Math.abs(skinAt(0, 0, 0.5)[1] - 7.12) < 1e-6);
  assert.ok(skinAt(0, 0.5, 0.5)[1] < skinAt(0, 0, 0.5)[1] - 0.5);
  assert.ok(sheets > 30);
  assert.ok(cloth.parts().position.every(Number.isFinite));
});

test('what lies under a roof sees less of the sky, and what is laid before it does not', () => {
  const faces = new CityFaces(),
    lay = x =>
      faces.ground(
        [
          [x, 0, 0],
          [x + 1, 0, 0],
          [x, 0, 1],
          [x + 1, 0, 1],
        ],
        [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ],
      );
  lay(0);
  assert.equal(
    roofed(faces, 0.4, () => (lay(1), 'laid')),
    'laid',
  );
  const { kind } = faces.parts();
  assert.deepEqual([kind[3], kind[15], kind[19], kind[31]], [255, 255, 102, 102]);
});

test('the underside of a block takes a stuff of its own, and all else keeps its first', () => {
  const square = [[0, 0], [0, 4], [4, 4], [4, 0]], // prettier-ignore
    paintsOf = under => {
      const faces = new CityFaces();
      faces.use(SURFACE.travertine, [0.7, 0.6, 0.5], 0, 0);
      buildBlock(faces, square, [3, 5], { under: under && (() => faces.use(SURFACE.render, [1, 1, 1], 0, 0)) });
      const { faces: count, normal, paint } = faces.parts();
      return Array.from({ length: count }, (_, i) => ({
        isDown: normal[i * 16 + 1] < -100,
        paint: [...paint.slice(i * 16, i * 16 + 3)].join(),
      }));
    },
    [plain, plastered] = [paintsOf(false), paintsOf(true)],
    [down, others] = [true, false].map(isDown => new Set(plastered.filter(face => face.isDown === isDown).map(({ paint }) => paint)));
  assert.equal(new Set(plain.map(({ paint }) => paint)).size, 1);
  assert.equal(plain.length, plastered.length);
  assert.equal(down.size, 1);
  assert.deepEqual([...others], [plain[0].paint]);
  assert.ok(!others.has([...down][0]));
});

test('a truss lays its laces into the builder it is told, and its chords into its own', () => {
  const line = archLine({ from: [-10, 0, 0], to: [10, 0, 0], rise: 5 }),
    [whole, chords, laces] = Array.from({ length: 3 }, () => new CityFaces());
  layTruss(whole, { line });
  layTruss(chords, { line, laceInto: laces });
  assert.ok(chords.faces > 0 && laces.faces > 0);
  assert.equal(chords.faces + laces.faces, whole.faces);
});

test('a flight of blocks climbs in even steps to the floor over it, whichever way it runs, its rail beside it', () => {
  for (const turn of [0, 0.7, 2.4]) {
    const way = [Math.cos(turn), Math.sin(turn)],
      { blocks, head, rail, heightAt } = blockFlight({ foot: [3, -2], way, steps: 5, tread: 0.3, wide: 1.2, from: 1, to: 2, under: 0 });
    assert.equal(blocks.length, 4);
    blocks.forEach(({ points, up }, i) => {
      assert.ok(Math.abs(polygonArea(points) - 0.36) < 1e-9);
      assert.ok(up[0] === 0 && Math.abs(up[1] - 1.2 - i * 0.2) < 1e-9);
      assert.ok(Math.abs(up[1] - heightAt(i * 0.3)) < 1e-9);
    });
    assert.ok(Math.abs(Math.hypot(head[0] - 3, head[1] + 2) - 1.2) < 1e-9);
    const hand = rail({ across: 0.5, high: 0.9 });
    assert.ok(Math.abs(hand.at(-1)[1] - 2.9) < 1e-9 && Math.abs(hand[0][1] - 1.9) < 1e-9);
    // on the right of who climbs
    for (const [x, , z] of hand) assert.ok(Math.abs((x - 3) * -way[1] + (z + 2) * way[0] - 0.5) < 1e-9);
  }
});

test('a curtain of panes hangs from its top to a foot that bows up between its nodes', () => {
  const foot = bowedEdge([[-6, 2, 0], [0, 2, 0], [6, 2, 0]], { bow: 1, step: 1 }), // prettier-ignore
    { position, uv, index, edge } = paneCurtain({ foot, top: ([x]) => [x, 9, 0], down: 4 });
  assert.equal(edge.length, 13);
  assert.ok(Math.abs(Math.max(...foot.map(([, y]) => y)) - 3) < 1e-9 && foot[6][1] === 2);
  assert.equal(position.length / 3, 13 * 5);
  assert.equal(index.length, 12 * 4 * 6);
  assert.ok(Math.max(...index) < position.length / 3);
  assert.deepEqual([uv[1], uv[9]], [7, 0]); // metres up from the foot
  assert.ok(Math.abs(uv.at(-2) - 12) < 1e-5);
});

test('a print of a crescent has its star before its opening, in pieces that bulge everywhere', () => {
  const sheet = { wide: 3, high: 5 },
    { shapes } = crescentPrint({ ...sheet, ground: 1, ink: 2 }),
    [moon, bite, ...star] = shapes;
  assert.ok(bite.disc[0] > moon.disc[0] && bite.disc[2] < moon.disc[2]);
  assert.equal(star.length, 5);
  for (const { points } of star) {
    const metres = points.map(([x, y]) => [x * sheet.wide, y * sheet.high]),
      turns = metres.map(([x, y], i) => {
        const [[ax, ay], [bx, by]] = [metres[(i + 1) % 4], metres[(i + 2) % 4]];
        return (ax - x) * (by - ay) - (ay - y) * (bx - ax);
      });
    assert.ok(
      turns.every(turn => turn > 0),
      turns.join(),
    );
    assert.ok(points.every(([x]) => x > moon.disc[0] && x < 1));
  }
});

test('what stands about a stage and a window for tickets keep to their place and stand on the ground', () => {
  const plan = ticketWindowPlan({ open: [1, 0.5, 0] });
  assert.deepEqual(plan.at.map(u => Math.round(u * 100)), [-120, 0, 120]); // prettier-ignore
  for (const kind of [...Object.keys(STAGE_THINGS), ...Object.keys(TICKET_WINDOWS), 'boxBin']) {
    const faces = new CityFaces();
    buildFitting(faces, { kind, x: 4, y: 1, z: 2, ax: 1, az: 0, pick: 0.4, name: 'TICKETS' });
    const { position } = faces.parts(),
      reach = [0, 1, 2].map(axis => {
        const values = position.filter((_, i) => i % 3 === axis);
        return [Math.min(...values), Math.max(...values)];
      });
    assert.ok(faces.faces > 8 && position.every(Number.isFinite), kind);
    assert.ok(reach[0][0] > 2.6 && reach[0][1] < 5.4 && reach[2][0] > 1.4 && reach[2][1] < 2.6 && reach[1][1] < 3.6, `${kind}: ${reach}`);
    if (kind !== 'ticketWindow') assert.ok(Math.abs(reach[1][0] - 1) < 0.03, `${kind}: ${reach[1][0]}`);
  }
});

test('the lamps of a rig hang in pairs under its girders and look where they are told', () => {
  const faces = new CityFaces(),
    corners = [[-5, -6], [-5, 6], [5, 6], [5, -6]], // prettier-ignore
    { lamps } = layLampRig(faces, { corners, y: 9, looksTo: [0, 1, 0] });
  assert.ok(isWhole(faces.parts()));
  assert.equal(lamps.length, 2 * (3 + 3 + 3 + 3));
  for (const { from, way } of lamps) {
    const far = Math.hypot(from[0], from[1] - 1, from[2]);
    assert.ok(Math.abs(Math.abs(from[0]) - 5) < 0.4 || Math.abs(Math.abs(from[2]) - 6) < 0.4);
    assert.ok(Math.hypot(...from.map((value, axis) => value + way[axis] * far - [0, 1, 0][axis])) < 1e-6);
  }
});

test("the gallery's last wall is of its own stone behind, and what looks out from under a roof keeps its sky", () => {
  const theatre = roundTheatre({ radius: 10, past: 2, banks: BANKS, stairs: [0], rails: null, gallery: { outside: 0x808080 } }),
    faces = new CityFaces(),
    rim = 10 + 9 * 0.9 + 2 + 4, // the round, its rows, the walk, the gallery
    isOut = ([x, , z], [nx, , nz]) => Math.hypot(x, z) > rim - 0.1 && x * nx + z * nz > 0.7 * Math.hypot(x, z);
  roofed(faces, 0.4, () => theatre.build(faces), isOut);
  const grey = 55, // the byte of that grey, linear
    three = (list, i, each, one = 1) => [0, 1, 2].map(k => list[i * each + k] / one);
  let [behind, dim] = [0, 0];
  for (let i = 0; i < faces.faces * 4; i += 4) {
    const corners = [i, i + 1, i + 2, i + 3],
      out = corners.filter(k => isOut(three(faces.position, k, 3), three(faces.normal, k, 4, 127)));
    for (const k of corners) if (!out.includes(k)) dim = Math.max(dim, faces.kind[k * 4 + 3]);
    if (out.length < 4) continue;
    behind++;
    for (const k of corners) {
      assert.equal(faces.kind[k * 4 + 3], 255);
      assert.deepEqual(three(faces.paint, k, 4), [grey, grey, grey]);
    }
  }
  assert.ok(behind > 30);
  assert.ok(dim <= 103, 'and all else stands under it');
});

test('a gallery has its doors between two piers, and a bank right over another is climbed in steps a leg takes', () => {
  const theatre = roundTheatre({ radius: 10, past: 2, banks: [{ rows: 3, deep: 0.9, high: 0.4 }, { rows: 5, deep: 0.9, high: 0.42, step: 0.48 }], stairs: [0], gallery: { doors: [-0.9, 0.9] } }), // prettier-ignore
    field = createPrismField(theatre.solids);
  assert.equal(theatre.entries.length, 2);
  for (const { from, to, radius, y } of theatre.entries) {
    const angle = (from + to) / 2;
    for (let r = radius - 1.5; r <= radius + 0.5; r += 0.1)
      assert.ok(field.clear(-Math.cos(angle) * r, Math.sin(angle) * r, y, 0.3), `${r}`);
    assert.ok(
      !field.clear(-Math.cos(angle + 0.2) * (radius - 0.2), Math.sin(angle + 0.2) * (radius - 0.2), y, 0.1),
      'the wall beside it stands',
    );
  }
  let feet = 0;
  for (let r = 9; r < 17; r += 0.02) {
    const level = Math.max(0, field.ground(-r, 0, feet + 0.6));
    assert.ok(Math.abs(level - feet) < 0.25, `a step of ${level - feet} at ${r}`);
    feet = level;
  }
});

test('a stair climbs round a wall in flights with a landing at each bend, a wall and a rail along it', () => {
  for (const way of [1, -1]) {
    const stair = roundFlights({ radius: 20, wide: 1.6, start: 0.2, way, from: 1, to: 8, flights: 3, landing: 1.2 }),
      field = createPrismField(
        [...stair.steps, ...stair.landings].map(({ points, up }) => ({ points, y0: up[0], y1: up[1], floor: true })),
      );
    let feet = 1;
    for (const side of [0, 0.6]) {
      feet = 1;
      stair.line(side).reduce((from, to) => {
        for (let k = 0; k <= 200; k++) {
          const [x, , z] = from.map((value, i) => value + ((to[i] - value) * k) / 200),
            level = field.ground(x + Math.sign(z) * 1e-4, z, feet + 0.4);
          if (level === -Infinity) continue; // (the first edge, right before the first step)
          assert.ok(level - feet > -1e-6 && level - feet < 0.18, `a step of ${level - feet}`);
          feet = level;
        }
        return to;
      });
      assert.ok(Math.abs(feet - 8) < 1e-9, `up on ${feet}`);
    }
    for (const { points, up } of stair.wall({ high: 1 }))
      for (const [x, z] of points) {
        assert.ok(up[1](x, z) >= 2 - 1e-9 && up[1](x, z) <= 9 + 1e-9);
        assert.ok(Math.hypot(x, z) > 21.5);
      }
    assert.equal(Math.sign(stair.ends.at(-1).angle - 0.2), way);
  }
});

test('rows are soiled where they meet the riser behind them, and nowhere else', () => {
  const told = { radius: 8, banks: [{ rows: 4, deep: 0.9, high: 0.4 }], stairs: [], rails: null, gallery: null },
    paints = foot => {
      const faces = new CityFaces();
      roundTheatre({ ...told, foot }).build(faces);
      return Array.from({ length: faces.faces * 4 }, (_, i) => faces.paint[i * 4]);
    },
    [clean, soiled] = [paints(null), paints({ tint: [0.4, 0.36, 0.3], deep: 0.5 })];
  assert.ok(Math.min(...soiled) < Math.min(...clean) * 0.5);
  assert.equal(Math.max(...soiled), Math.max(...clean));
  assert.ok(soiled.filter(paint => paint < Math.min(...clean)).length < soiled.length / 2);
});
