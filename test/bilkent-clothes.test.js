import assert from 'node:assert/strict';
import test from 'node:test';
import { laidPlans, plans } from '../examples/bilkent/buildings.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { HEADSCARVES, campusOutdoors } from '../examples/bilkent/life/outdoors.js';
import { peopleOf } from '../examples/bilkent/life/one-house.js';
import { IN_MOSQUE } from '../examples/bilkent/life/mosque.js';
import { CAMPUS_DRESS, campusLife, studentLooks } from '../examples/bilkent/life/people.js';
import { SEASON, menAtPrayer, residents, seasonInAnkara } from '../examples/bilkent/life/season.js';
import { HOME_LOOKS, QUARTER } from '../examples/bilkent/lojmans/people.js';
import { standingOn } from '../examples/bilkent/standing.js';
import { startRoads } from '../examples/bilkent/life/roads.js';
import { looksOf } from '../geometry/people/crowd-either.js';
import { todaysCrowd } from '../geometry/people/crowd-today.js';
import { personOf } from '../geometry/people/person-of.js';
import { wardrobeOf } from '../geometry/people/peoples-today.js';
import { STAFF_LOOKS, TEACHERS } from '../geometry/people/looks-staff.js';
import { STUDENT_LOOKS } from '../geometry/people/looks-students.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { createPlacePeople } from '../motion/towns/place-people.js';

const told = campusGround(laidPlans),
  campus = layCountry(told),
  standing = standingOn({ surfaceAt: campus.surfaceAt, groundAt: campus.heightAt }, told.roads);

test('the campus changes clothes at the start of the month in Ankara', () => {
  const at = instant => seasonInAnkara(new Date(instant));
  assert.equal(at('2026-04-30T20:59:59Z'), 'cool');
  assert.equal(at('2026-04-30T21:00:00Z'), 'warm');
  assert.equal(at('2026-09-30T21:00:00Z'), 'cool');
  assert.equal(at('2026-11-30T21:00:00Z'), 'cold');
  assert.equal(at('2027-02-28T21:00:00Z'), 'cool');
  assert.deepEqual(CAMPUS_DRESS.looks, studentLooks(SEASON));
  assert.deepEqual(QUARTER.who, residents(SEASON));
  assert.deepEqual(IN_MOSQUE.find(row => row.room === 'entry').looks, menAtPrayer(SEASON));
});

test('the named outfits are available for families, teachers and prayer rows in every season', () => {
  const men = IN_MOSQUE.find(row => row.room === 'entry').looks,
    others = IN_MOSQUE.flatMap(row => (row.looks === men ? [] : (row.looks ?? [])));
  for (const season of ['warm', 'cool', 'cold']) {
    const students = studentLooks(season),
      names = new Set([...students, ...STAFF_LOOKS].map(({ name }) => name)),
      { walks, stays, children } = residents(season);
    assert.equal(names.has('plain tee'), season !== 'cold');
    assert.equal(names.has('puffer'), season !== 'warm');
    assert.ok(students.some(({ has }) => has?.some(([thing]) => thing === 'umbrella')));
    for (const look of [...HEADSCARVES, ...menAtPrayer(season), ...others, ...TEACHERS]) assert.ok(names.has(look), season + ' ' + look);
    for (const { name } of HOME_LOOKS) names.add(name);
    assert.deepEqual(
      [walks, stays, children].map(group => Object.keys(group).length),
      [8, 4, 2],
    );
    for (const look of [...Object.keys(walks), ...Object.keys(stays), ...Object.keys(children), ...QUARTER.dogs])
      assert.ok(names.has(look), season + ' ' + look);
  }
});

test('every look with a headscarf is one of those that nobody has by chance', () => {
  const worn = [...STUDENT_LOOKS, ...STAFF_LOOKS]
    .filter(({ wears }) => wears?.some(({ cut }) => cut === 'headscarf'))
    .map(({ name }) => name);
  assert.deepEqual(worn, [...HEADSCARVES]);
  const { people } = campusLife(12, told.flights, () => ({ ...standing, surfaceAt: campus.surfaceAt }));
  for (const { without } of people.movers({ groundAt: campus.heightAt }, told.roads)) assert.deepEqual(without, HEADSCARVES);
  for (const { without } of peopleOf(
    'sa',
    plans.find(({ name }) => name.includes('(SA)')),
    11,
  ).movers())
    assert.deepEqual(without, HEADSCARVES);
});

test('a few women wear one, three to six by day, and none of them comes to the middle of the campus', () => {
  const parts = campusOutdoors(
      campus.heightAt,
      startRoads(campus.heightAt, () => []),
      told.flights,
      { ...standing, surfaceAt: campus.surfaceAt },
    ),
    MIDDLE = { x0: -118, z0: -134, x1: 60, z1: 348 }; // the square, the library, the steps of the houses, the canteens and the ways between them
  for (const hour of [9.4, 10.42, 12.7, 16.4, 18.6, 22]) {
    const counts = Array.from({ length: 60 }, () => 0);
    for (const part of parts.filter(({ wears }) => wears)) {
      const people = createPlacePeople({ ...part, hour }),
        few = people.figures.filter(({ look }) => HEADSCARVES.includes(look));
      for (let second = 0; second < counts.length; second++) {
        for (let k = 0; k < 5; k++) people.update(0.2, hour);
        for (const { out, ax, az } of few) {
          if (out !== 1) continue;
          counts[second]++;
          assert.ok(!(ax > MIDDLE.x0 && ax < MIDDLE.x1 && az > MIDDLE.z0 && az < MIDDLE.z1), `at ${ax.toFixed(0)}, ${az.toFixed(0)}`);
        }
      }
    }
    assert.ok(Math.max(...counts) <= 6, `${Math.max(...counts)} at ${hour}`);
    const usual = counts.sort((a, b) => a - b)[counts.length / 2];
    assert.ok(usual >= (hour < 20 ? 3 : 1), `${usual} at ${hour}`);
  }
});

test('all wearers of a student outfit are young adults, in every season', () => {
  const faceAt = age => personOf({ age }, 7).age,
    low = faceAt(0),
    high = faceAt(6 / 62),
    checked = new Set();
  for (const season of ['warm', 'cool', 'cold', 'wet']) {
    const wardrobe = wardrobeOf({ city: 'turkish', season, looks: STUDENT_LOOKS, most: STUDENT_LOOKS.length });
    const { looks, byRole } = todaysCrowd({ ...CAMPUS_DRESS, looks: wardrobe });
    for (const [name, outfit] of looks) {
      if (!STUDENT_LOOKS.some(student => student.name === name)) continue; // staff, and the families of the houses and the shops
      if (byRole.teach.includes(name)) {
        assert.ok(outfit.age > 0.25 && !byRole.sit.includes(name));
        continue;
      }
      checked.add(name);
      assert.ok(!outfit.greyed && !outfit.grey, name);
      assert.ok(outfit.handAge >= low && outfit.handAge <= high, name);
      assert.ok(!outfit.wears.some(({ cut }) => ['dress', 'blazer'].includes(cut)), name);
      const faces = looksOf(outfit).map(({ look }) => {
        const face = personOf({ ...look, profile: true }, look.faceSeed);
        assert.ok(face.age >= low && face.age <= high, name);
        assert.equal(face.hair.recede, 0, name);
        assert.ok(!['lob', 'wavy', 'receding', 'balding'].includes(look.hairStyle), name);
        return face.age;
      });
      assert.equal(new Set(faces).size, 4, name);
    }
  }
  assert.equal(checked.size, STUDENT_LOOKS.filter(({ does }) => !does.includes('teach')).length);
  // most are fair, many of them blond, and hardly anybody is dark
  const { blond, fair, brown, black, ...others } = CAMPUS_DRESS.city,
    whole = Object.values(others).reduce((sum, share) => sum + share, blond + fair + brown + black);
  assert.ok((blond + fair) / whole > 0.7 && blond / whole > 0.25 && (brown + black) / whole < 0.03);
});
