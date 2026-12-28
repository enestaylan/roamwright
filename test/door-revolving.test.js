/** A door of wings about a shaft: who gets through it, who is never struck by it, and how it comes to rest. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { doorDrum, drumWalls, revolvingWings } from '../geometry/props/revolving-parts.js';
import { createDoorRevolving } from '../motion/rooms/door-revolving.js';

const DT = 1 / 60,
  shapes = [
    ['four wings', { radius: 1.1 }, {}],
    ['three wide wings, driven', { radius: 1.9, wings: 3, mouth: Math.PI / 3.4 }, { driven: 0.6 }],
    ['the other way round', { radius: 1.15, way: -1 }, {}],
    ['a door that looks east', { radius: 1.1, nx: 1, nz: 0, x: 12, z: -7 }, {}],
  ],
  doorOf = (more, tuning) => createDoorRevolving({ x: 0, z: 0, y: 0, nx: 0, nz: 1, ...more }, tuning);

// One who walks at the door from `side`, `aside` metres off its middle, and is carried round in it; where they are stopped by a wing they stand.
function walk(door, side, { aside = 0.3, pace = 1.2, seconds = 14, each } = {}) {
  const { x, z, nx, nz } = door.door,
    way = door.door.way ?? 1,
    body = { radius: 0.24, y: 0 },
    out = { vx: 0, vz: 0 };
  // to the right as they face the door, or to the left where it goes the other way
  body.x = x + nx * side * 2.4 + nz * side * aside * way;
  body.z = z + nz * side * 2.4 - nx * side * aside * way;
  for (let t = 0; t < seconds; t += DT) {
    [body.vx, body.vz] = [-nx * side * pace, -nz * side * pace];
    if (door.carry(body, out)) [body.vx, body.vz] = [out.vx, out.vz];
    door.step(DT, [body]);
    const to = [body.x + body.vx * DT, body.z + body.vz * DT];
    if (!door.crosses(body.x, body.z, ...to) && !door.bars(...to, body.radius * 0.8)) [body.x, body.z] = to;
    each?.(body, t);
    if (((body.x - x) * nx + (body.z - z) * nz) * side < -2) return t;
  }
  return null;
}

for (const [name, more, tuning] of shapes)
  test(`${name}: one walks through from either side, and no wing goes through them`, () => {
    for (const side of [1, -1])
      for (const aside of [-0.25, 0, 0.3, 0.55])
        for (const pace of [0.7, 1.2, 2.4]) {
          const door = doorOf(more, tuning),
            each = body => assert.ok(!door.bars(body.x, body.z, body.radius * 0.5), `a wing is in them at ${body.x}, ${body.z}`),
            took = walk(door, side, { aside, pace, each });
          assert.ok(took !== null && took < 12, `from side ${side}, ${aside} m aside at ${pace} m/s, it took ${took} s`);
        }
  });

test('it stands closed, runs down when nobody is in it, and closes its mouths again', () => {
  const door = doorOf({ radius: 1.1 }),
    rest = door.angle,
    through = () => door.crosses(0.02, 2, 0.02, -2) || door.crosses(-0.3, 2, -0.3, -2);
  assert.ok(through(), 'no straight way goes through it');
  assert.equal(door.step(DT, []), false);
  walk(door, 1);
  for (let i = 0; i < 1200; i++) door.step(DT, []);
  assert.equal(door.rate, 0);
  const off = Math.abs(((((door.angle - rest) % (Math.PI / 2)) + Math.PI * 1.75) % (Math.PI / 2)) - Math.PI / 4);
  assert.ok(off < 0.01, `it stands ${off} from where its mouths are closed`);
});

test('it is pushed by one who walks and not by one who stands; a driven one goes for whoever is near, and waits for one in its way', () => {
  const stands = { x: 0.6, y: 0, z: 0.1, vx: 0, vz: 0, radius: 0.24 },
    pushed = doorOf({ radius: 1.1 }),
    driven = doorOf({ radius: 1.1 }, { driven: 0.6 });
  for (let i = 0; i < 300; i++) pushed.step(DT, [stands]);
  const angle = pushed.angle;
  pushed.step(DT, [stands]);
  assert.equal(pushed.angle, angle);
  for (let i = 0; i < 600; i++) {
    driven.step(DT, [stands]);
    assert.ok(!driven.bars(stands.x, stands.z, stands.radius * 0.9), 'it stops before it strikes');
  }
  assert.ok(Math.abs(driven.rate) < 0.001);
  const far = { ...stands, x: 40 };
  driven.settle();
  assert.equal(driven.step(DT, [far]), false);
  assert.equal(driven.step(DT, [{ ...stands, x: 3 }]), true);
});

test('a script holds it at an angle, and somebody over it or under it does not move it', () => {
  const door = doorOf({ radius: 1.1 }, { driven: 0.6 });
  door.hold(1);
  for (let i = 0; i < 300; i++) door.step(DT, []);
  assert.equal(door.angle, 1);
  door.settle();
  assert.equal(door.step(DT, [{ x: 0.5, y: 6, z: 0, vx: 1, vz: 0, radius: 0.24 }]), false);
});

test('the line of a walk through it goes in by one mouth and out by the other, clear of its shaft and its drum', () => {
  for (const way of [1, -1])
    for (const side of [1, -1]) {
      const door = doorOf({ radius: 1.1, way }),
        line = door.passage(side);
      assert.ok(line[0][1] * side > 1.1 && line.at(-1)[1] * side < -1.1);
      for (const [x, z] of line.slice(1, -1)) assert.ok(Math.hypot(x, z) > 0.35 && Math.hypot(x, z) < 0.8);
      // it goes round the way the door does
      const turn = line.slice(1, -2).reduce((sum, [x, z], i) => sum + (z * line[i + 2][0] - x * line[i + 2][1]), 0);
      assert.ok(turn * way > 0, `way ${way}, side ${side}: ${turn}`);
    }
});

test("the drum's walls leave its two mouths open and nothing else, and its wings turn clear of them", () => {
  for (const [radius, wings] of [
    [1.1, 4],
    [1.8, 3],
    [0.75, 4],
  ]) {
    const mouth = Math.PI / wings,
      walls = drumWalls({ radius, mouth }),
      stopped = angle => {
        const [x, z] = [Math.sin(angle), Math.cos(angle)];
        return walls.some(([x0, z0, x1, z1]) => (x * z0 - z * x0) * (x * z1 - z * x1) <= 0 && x * (x0 + x1) + z * (z0 + z1) > 0);
      };
    for (let i = 0; i < 90; i++) {
      const angle = ((i + 0.5) / 90) * Math.PI * 2,
        off = Math.min(Math.abs(Math.sin(angle)), 1),
        open = off < Math.sin(mouth) - 1e-9 && Math.abs(Math.atan2(Math.sin(angle), Math.abs(Math.cos(angle)))) < mouth;
      assert.equal(stopped(angle), !open, `at ${angle} of a drum with ${wings} wings`);
    }
    const drum = new GB(),
      turning = new GB(),
      { front, axle } = doorDrum(drum, { radius, wings, high: 2.2 });
    revolvingWings(turning, { radius, wings, high: 2.2 });
    assert.ok(front.wide > radius && axle.wide === radius * 2);
    const { position } = turning.parts(false);
    for (let i = 0; i < position.length; i += 3)
      assert.ok(Math.hypot(position[i], position[i + 2]) < radius + 0.001 && position[i + 1] < 2.2 + 0.001, 'a wing is within its drum');
  }
});
