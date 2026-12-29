// A court outdoors lies in the middle of its floor along the longer way, with the lines of its game in the ground.
import assert from 'node:assert/strict';
import test from 'node:test';
import { courtAreas } from '../geometry/ground/court-areas.js';
import { layGround } from '../geometry/ground/laid-ground.js';

const boxOf = points => [0, 1].map(axis => points.map(point => point[axis])).flatMap(all => [Math.min(...all), Math.max(...all)]);

test('a tennis court has its own measures, its playing colour and all lines within', () => {
  const areas = courtAreas([[0, 0], [18, 0], [18, 36], [0, 36]], { court: 'tennis', play: { colour: 0x64639a } }), // prettier-ignore
    [floor, play, ...lines] = areas;
  assert.equal(floor.points.length, 4);
  assert.deepEqual(boxOf(play.points).map(value => +value.toFixed(1)), [3.5, 14.5, 6.1, 29.9]); // prettier-ignore
  assert.equal(lines.length, 6); // the edge, both side lines, both service lines, the middle one
  for (const { line } of lines) {
    const [x0, x1, z0, z1] = boxOf(line);
    assert.ok(x0 >= 3.5 && x1 <= 14.5 && z0 >= 6.1 && z1 <= 29.9);
  }
  const ground = layGround({ heightAt: () => 0, rect: { x0: 0, z0: 0, x1: 18, z1: 36 }, areas });
  assert.equal(ground.areaAt(9.5, 9).colour, 0x64639a);
  assert.equal(ground.areaAt(9, 18.5).colour, lines[0].colour); // the middle line of the service boxes
  assert.equal(ground.areaAt(1, 1).colour, floor.colour);
});

test('a floor too small has a smaller court, and one turned has it turned', () => {
  const small = courtAreas([[0, 0], [30, 0], [30, 12], [0, 12]], { court: 'basketball' }), // prettier-ignore
    [x0, x1, z0, z1] = boxOf(small[1].line);
  assert.ok(x1 - x0 < 28 && Math.abs(z1 - z0 - 10) < 0.1);
  const turned = courtAreas([[0, 0], [30, 30], [15, 45], [-15, 15]], { court: 'tennis' })[1].line, // prettier-ignore
    long = Math.hypot(turned[1][0] - turned[0][0], turned[1][1] - turned[0][1]);
  assert.ok(Math.abs(long - 23.72) < 0.01);
  assert.ok(Math.abs(Math.abs(turned[1][0] - turned[0][0]) - Math.abs(turned[1][1] - turned[0][1])) < 1e-6);
});
