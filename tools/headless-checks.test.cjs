/** The checks that raise a world's rooms in Node: who walks through a door, how much of a floor is come to, its stones, its builders' stretches. */
'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const THREE = require('three');
const { timeBreaths } = require('./build-breaths.mjs');
const { doorsPassed, runDoorWalks } = require('./door-walks.cjs');
const { runRoomWalks, walkRoom } = require('./room-walks.mjs');
const { surveyStones } = require('./stone-survey.mjs');

/** What a run prints. */
async function printed(t, run) {
  const lines = [];
  t.mock.method(console, 'log', line => lines.push(line));
  const gave = await run();
  console.log.mock.restore();
  return { gave, lines };
}

test('the films of a room are walked past its doors, room by room', async t => {
  const room = { anchorOf: () => ({ x: 0, y: 0, z: 0 }), ground: () => 0 };
  assert.deepEqual(doorsPassed([{ id: 'visit', cast: {}, steps: [] }], room).doors, 0);
  const through = { films: 1, doors: 1, through: [{ film: 'visit', who: 'mara', t: 2 }], opened: 0, fastest: 0, nearest: 0 },
    clear = { ...through, through: [], opened: 1, nearest: 0.4 },
    films = new Map([['mill', []], ['inn', []], ['barn', []]]), // prettier-ignore
    passedIn = async id => (id === 'inn' ? through : id === 'mill' ? clear : { ...clear, doors: 0 }),
    all = await printed(t, () => runDoorWalks({ argv: [], films, passedIn }));
  assert.equal(all.gave, false);
  assert.match(all.lines[1], /^inn: .*through 1 \(visit mara at 2 s\)/);
  assert.match(all.lines.at(-1), /^3 spaces, 2 with doors: 1 times/);
  assert.equal((await printed(t, () => runDoorWalks({ argv: ['--part', '0/2'], films, passedIn }))).gave, true); // mill and barn
  assert.equal((await printed(t, () => runDoorWalks({ argv: ['inn', '--still'], films, passedIn }))).gave, true);
});

/** A bare room, `half` metres to each side of its middle, across which a wall may stand at `wall`. */
const roomOf = (half, wall = Infinity) => ({
  origin: { x: 0, z: 0 },
  cx: 0,
  cz: 0,
  bx: half,
  bz: half,
  bound: half,
  ground: () => 0,
  tread: (at, x, z) => (Math.abs(x) > half || Math.abs(z) > half || Math.abs(x - wall) < 0.2 ? null : 1.7),
});

test('a floor is come to but for what a wall shuts off', async t => {
  const open = roomOf(3),
    shut = roomOf(3, 1),
    whole = walkRoom(open, { tread: open.tread }),
    part = walkRoom(shut, { tread: shut.tread });
  assert.ok(whole.area > 30 && whole.share > 0.98, `${whole.area} m²`);
  assert.ok(part.area < whole.area * 0.75, `${part.area} m² of ${whole.area}`);
  const { lines } = await printed(t, () =>
    runRoomWalks({
      argv: [],
      rooms: ['hall', 'gone'],
      open: async id => (id === 'hall' ? { sp: open } : Promise.reject(new Error('no such room'))),
      tread: open.tread,
    }),
  );
  assert.match(lines[0], /^1\.00 1\.00 hall area/);
  assert.equal(lines[1], 'gone NOT BUILT no such room');
});

test('stones that hang are told from stones that lie', async () => {
  const lay = y => {
    const stones = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.3), new THREE.MeshBasicMaterial(), 12),
      at = new THREE.Matrix4();
    for (let i = 0; i < 12; i++) stones.setMatrixAt(i, at.makeTranslation(i * 2, y, (i * 7) % 5));
    const group = new THREE.Group().add(stones);
    return async () => ({ group, groundAt: () => 0, release() {} });
  };
  const [lying] = await surveyStones('yard', lay(0)),
    [hanging] = await surveyStones('yard', lay(0.5));
  assert.deepEqual([lying.count, lying.hangs, lying.kin], [12, 0, 1]);
  assert.equal(hanging.hangs, 1);
  assert.ok(hanging.worst > lying.worst);
});

test('a builder is timed between its breaths, and what it made is hashed alike each time', async t => {
  const space = { group: new THREE.Group() },
    build = async ({ group }, breathe) => {
      group.add(new THREE.Mesh(new THREE.BoxGeometry()));
      await breathe();
    };
  const { gave, lines } = await printed(t, () => timeBreaths('buildShed', build, space, { over: -1, hash: true }));
  assert.equal(gave.length, 2);
  assert.match(lines[0], /^buildShed, the first time: 2 stretches/);
  assert.match(lines[1], /until headless-checks\.test\.cjs:\d+/);
  assert.match(lines.at(-1), /^ {2}[0-9a-f]{16} /);
});
