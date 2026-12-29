import assert from 'node:assert/strict';
import test from 'node:test';
import { plans } from '../examples/bilkent/buildings.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { campusLife } from '../examples/bilkent/life/people.js';
import { spots, views } from '../examples/bilkent/place.js';
import { STATUE } from '../examples/bilkent/square.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { freeBefore } from '../rendering/world/open-ground.js';

const told = campusGround(plans),
  campus = layCountry(told),
  [opening] = views;

test('nobody walks, stands or sits before the statue as the campus opens, for half a minute, and then they come', () => {
  const free = freeBefore({ views }, { start: {} }),
    { people } = campusLife(opening.hour, told.flights),
    movers = people.movers({ groundAt: campus.heightAt, free }),
    from = opening.eye,
    // what is seen between the eye and the plinth, and the man beside it
    sides = [spots['statue-man'], STATUE].map(({ x, z }) => Math.atan2(x - from[0], z - from[2])),
    hides = ({ out = 1, ax, az }) => {
      const [dx, dz] = [ax - from[0], az - from[2]],
        [off, way] = [Math.hypot(dx, dz), Math.atan2(dx, dz)];
      return out === 1 && (off < 5.9 || (off < 8 && way > Math.min(...sides) && way < Math.max(...sides)));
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
