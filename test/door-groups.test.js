import assert from 'node:assert/strict';
import test from 'node:test';
import { doorGroups } from '../motion/towns/door-groups.js';
import { layPlaces } from '../motion/towns/place-layout.js';
import { createPlacePeople, PLACE_PEOPLE } from '../motion/towns/place-people.js';

const heightAt = () => 0,
  front = { x: 0, z: 0, nx: 0, nz: 1, groups: 4 },
  doors = [front, { ...front, x: 3.4 }];

test('neighbouring groups leave both doors clear and keep off the road and away from other seats', () => {
  const groups = doorGroups({ doors, heightAt, canStay: (x, z) => z < 6, reserved: [{ x: -4, z: 3, r: 2 }] }),
    seen = [];
  assert.equal(groups.length, 2);
  for (const group of groups) {
    const [door] = group.doors,
      layout = layPlaces(group);
    assert.equal(layout.doorways.length, 1);
    assert.equal(layout.stayPlaces.length, 4);
    for (const { spots } of group.stays) {
      for (const { x, z } of spots) {
        const d = Math.hypot(x - door.x, z - door.z);
        assert.ok(d >= 3 && d <= 9 && z < 6);
        assert.ok(doors.every(other => Math.abs(x - other.x) >= 1.2));
        assert.ok(Math.hypot(x + 4, z - 3) >= 2);
        assert.ok(seen.every(other => Math.hypot(x - other.x, z - other.z) >= 1.35));
      }
      seen.push(...spots);
    }
  }
});

test('they stop on the paving where a group has room there, and on the lawn before a door without any', () => {
  const rather = (x, z) => x < 20 && z < 7, // paving before the first door alone
    far = { ...front, x: 60 },
    spotsOf = ({ stays }) => stays.flatMap(({ spots }) => spots),
    [paved, green] = doorGroups({ doors: [front, far], heightAt, rather });
  assert.ok(spotsOf(paved).length > 3 && spotsOf(paved).every(({ x, z }) => rather(x, z)));
  assert.ok(spotsOf(green).length > 3);
});

test('nobody steps out over a drop or crosses a wall to reach a meeting place', () => {
  assert.deepEqual(doorGroups({ doors: [{ ...front, y: 4 }], heightAt }), []);
  assert.deepEqual(doorGroups({ doors: [front], heightAt: (x, z) => (Math.hypot(x, z) > 1.4 ? -1 : 0) }), []);
  assert.deepEqual(doorGroups({ doors: [front], heightAt, isFree: (x, z) => Math.hypot(x, z) < 1.4 || Math.hypot(x, z) > 2.6 }), []);
});

test('each party returns through its own door and comes back together, and the place empties overnight', () => {
  const [group] = doorGroups({
      doors: [{ ...front, groups: 1 }],
      heightAt,
      hours: [
        [7, 0],
        [8, 1],
        [17, 1],
        [19, 0],
      ],
    }),
    people = createPlacePeople({ ...group, hour: 12, manners: { ...PLACE_PEOPLE, minutes: [0.05, 0.05], within: [2, 2] } }),
    size = group.stays[0].spots.length;
  assert.equal(people.told().staying, size);
  assert.ok(size > 1);
  let inside = false,
    back = false,
    crossed = false;
  for (let i = 0; i < 500; i++) {
    people.update(0.1);
    const { out, staying } = people.told();
    if (people.figures.some(f => f.out && f.az < 0.4 && Math.abs(f.ax) < 1.2)) crossed = true;
    if (!out) inside = true;
    if (inside && staying === size) back = true;
  }
  assert.ok(crossed && inside && back);
  people.update(0.1, 22);
  assert.equal(people.told().out, 0);
  people.update(0.1, 10);
  assert.equal(people.told().staying, size);
});

test('some of them are always out, from the first moment on, while the others take turns to go in', () => {
  const [group] = doorGroups({ doors: [front], heightAt, keeps: 2 }),
    people = createPlacePeople({
      ...group,
      hour: 10,
      isRaining: () => true,
      manners: { ...PLACE_PEOPLE, minutes: [0.05, 0.3], within: [5, 20] },
    }),
    kin = new Set(people.figures.map(({ kin: each }) => each)),
    wentIn = new Set();
  let least = Infinity;
  for (let i = 0; i < 6000; i++) {
    people.update(0.1);
    least = Math.min(least, new Set(people.figures.filter(f => f.out && f.az >= 2.5).map(f => f.kin)).size);
    for (const { out, kin: each } of people.figures) if (!out) wentIn.add(each);
  }
  assert.ok(least >= 2, `${least} groups at the least`);
  assert.equal(wentIn.size, kin.size, 'nobody waits there for ever');
});

test('where only a small landing has room, one or two stand on it, beside the way in', () => {
  const onLanding = (x, z) => Math.abs(x) < 3.2 && z < 2.8,
    [group] = doorGroups({
      doors: [{ x: 0, z: 0, nx: 0, nz: 1, width: 1.6 }],
      heightAt: (x, z) => (onLanding(x, z) ? 0 : -1.2),
      seed: 5,
    }),
    spots = group.stays.flatMap(stay => stay.spots);
  assert.ok(spots.length && group.stays.length <= 2);
  for (const { x, z } of spots) assert.ok(onLanding(x, z) && Math.hypot(x, z) >= 1.5 && Math.abs(x) > 0.9);
});

test('a door with room for one of its two groups has that one out by night too, as another has one of its two', () => {
  const tight = { ...front, groups: 2 },
    [group] = doorGroups({ doors: [tight], heightAt, hours: [[0, 0.3], [12, 1]], canStay: (x, z) => x > 1 && x < 2.2 && z < 4.6 }), // prettier-ignore
    [whole] = doorGroups({ doors: [tight], heightAt, hours: 0.3 });
  assert.equal(group.stays.length, 1);
  assert.ok(createPlacePeople({ ...group, hour: 0 }).told().staying > 0);
  assert.ok(createPlacePeople({ ...whole, hour: 0 }).told().staying > 0);
});

test('a strip of paving to one side of a wide approach comes before the grass', () => {
  const rather = (x, z) => Math.abs(x - 5.5) < 0.16 && Math.abs(z - 3.5) < 0.16,
    [group] = doorGroups({ doors: [front], heightAt, rather });
  assert.ok(group.stays.length);
  assert.ok(group.stays.every(stay => stay.spots.every(({ x, z }) => rather(x, z))));
});
