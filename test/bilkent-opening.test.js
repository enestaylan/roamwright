import assert from 'node:assert/strict';
import test from 'node:test';
import { laidPlans } from '../examples/bilkent/buildings.js';
import { COMPANY } from '../examples/bilkent/graduate-company.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { campusOutdoors } from '../examples/bilkent/life/outdoors.js';
import { campusLife } from '../examples/bilkent/life/people.js';
import { campusTour } from '../examples/bilkent/life/tour.js';
import { standingOn } from '../examples/bilkent/standing.js';
import { startRoads } from '../examples/bilkent/life/roads.js';
import { spots, views } from '../examples/bilkent/place.js';
import { STATUE } from '../examples/bilkent/square.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { freeBefore } from '../rendering/world/open-ground.js';

const told = campusGround(laidPlans),
  campus = layCountry(told),
  standing = standingOn({ surfaceAt: campus.surfaceAt, groundAt: campus.heightAt }, told.roads),
  [opening] = views;

test('nobody walks, stands or sits before the statue as the campus opens, for half a minute, and then they come', () => {
  const free = freeBefore({ views }, { start: {} }),
    { people } = campusLife(opening.hour, told.flights, () => ({ ...standing, surfaceAt: campus.surfaceAt })),
    movers = people.movers({ groundAt: campus.heightAt, free }),
    from = opening.eye,
    // what is seen between the eye and the plinth, and the man beside it
    sides = [spots['statue-man'], STATUE].map(({ x, z }) => Math.atan2(x - from[0], z - from[2])),
    // and each of the two is seen whole, all the way to where it stands
    lines = [spots['statue-man'], STATUE].map(({ x, z }) => {
      const long = Math.hypot(x - from[0], z - from[2]);
      return { ux: (x - from[0]) / long, uz: (z - from[2]) / long, long };
    }),
    isOn =
      (dx, dz) =>
      ({ ux, uz, long }) => {
        const along = dx * ux + dz * uz;
        return along > 0 && along < long && Math.abs(dx * uz - dz * ux) < 0.6;
      },
    hides = ({ out = 1, ax, az }) => {
      const [dx, dz] = [ax - from[0], az - from[2]],
        [off, way] = [Math.hypot(dx, dz), Math.atan2(dx, dz)];
      return out === 1 && (off < 5.9 || (off < 8 && way > Math.min(...sides) && way < Math.max(...sides)) || lines.some(isOn(dx, dz)));
    },
    about = () => movers.flatMap(({ figures }) => figures.filter(hides));
  free.begin();
  for (let i = 0; i <= 300; i++) {
    assert.deepEqual(about().map(({ ax, az }) => [ax.toFixed(1), az.toFixed(1)]), [], `after ${i / 10} s`); // prettier-ignore
    for (const mover of movers)
      if (Math.hypot(mover.middle.x - from[0], mover.middle.z - from[2]) < mover.reach + 40) mover.update(0.1, opening.hour);
    if (i < 299) free.pass(0.1);
  }
  free.pass(1);
  let come = 0;
  for (let i = 0; i < 900 && !come; i++) {
    for (const mover of movers)
      if (Math.hypot(mover.middle.x - from[0], mover.middle.z - from[2]) < mover.reach + 40) mover.update(0.1, opening.hour);
    come = about().length;
  }
  assert.ok(come > 0, 'the square stays empty there');
});

const parts = campusOutdoors(
    campus.heightAt,
    startRoads(campus.heightAt, () => []),
    told.flights,
    { ...standing, surfaceAt: campus.surfaceAt },
  ),
  taken = parts.flatMap(({ stays }) => stays.flatMap(stay => stay.spots));

test('nobody has a seat or a group to stand in before any view one is led to, at any hour', () => {
  assert.equal(opening.hour, 10);
  assert.ok(taken.length > 1000, `${taken.length} places to stay`);
  for (const { name, eye } of views.filter(({ eye }) => eye[1] < 5)) {
    const close = taken.filter(({ x, z }) => Math.hypot(x - eye[0], z - eye[2]) < 6);
    assert.deepEqual(close.map(({ x, z }) => [x.toFixed(1), z.toFixed(1)]), [], name); // prettier-ignore
  }
});

test('the tour leaves room to walk past the conversation at the statue', () => {
  const tour = campusTour({ hour: opening.hour, landAt: campus.heightAt, flights: told.flights, standing: standing.blocks, free: null }),
    { x, z, free } = spots['statue-man'],
    // Even with a student on the near side, leave a walking lane and room for both people's shoulders.
    reach = Math.max(...COMPANY['statue-man'].with.map(({ at }) => Math.hypot(...at))),
    room = Math.max(free + 0.3, reach + 1.6);
  assert.equal(tour.told().stop, 0);
  for (const { ax, az } of tour.figures) {
    const gap = Math.hypot(ax - x, az - z);
    assert.ok(gap > room, `only ${gap.toFixed(2)} m from the graduate`);
    assert.ok(gap < 20, 'still at the statue');
    assert.equal(campus.surfaceAt(ax, az), 'setts');
    const nearest = Math.min(...taken.map(spot => Math.hypot(spot.x - ax, spot.z - az)));
    assert.ok(nearest > 1.2, `another group can stop only ${nearest.toFixed(2)} m from the tour`);
  }
});
