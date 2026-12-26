import assert from 'node:assert/strict';
import test from 'node:test';
import { MARK, MEASURES, measuresOf, toMeasure } from '../geometry/people/face-measures.js';
import { lidsAtRest } from '../geometry/people/person-eyes.js';
import { headForm } from '../geometry/people/head-form.js';
import { headWarp } from '../geometry/people/head-traits.js';
import { SHUT, lidShare } from '../geometry/people/person-eyes.js';
import { lidEdge } from '../geometry/people/head-mesh-folds.js';
import { personOf } from '../geometry/people/person-of.js';

const PEOPLE = 300,
  LOOK = { skin: 0xb98f6e, hair: 0x3a2a1e, person: {}, age: 0.3 },
  faces = Object.fromEntries(
    [0, 1].map(fem => [fem, Array.from({ length: PEOPLE }, (_, i) => personOf({ ...LOOK, fem }, i * 7919 + 1).traits)]),
  ),
  mean = list => list.reduce((a, b) => a + b) / list.length,
  deviation = list => Math.sqrt(mean(list.map(v => (v - mean(list)) ** 2)));

test('the measures are taken between places on the skin of the sculpted head', () => {
  for (const name of [
    'zygion',
    'gonion',
    'flank',
    'temple',
    'euryon',
    'root',
    'wing',
    'brow',
    'nape',
    'sellion',
    'tip',
    'under',
    'chin',
    'top',
  ])
    assert.ok(Math.abs(headForm.distance(...MARK[name])) < 0.3, `${name} lies ${headForm.distance(...MARK[name])} mm off it`);
});

test('a head is given the measures asked of it', () => {
  const wanted = measuresOf({ wide: 1.04, jaw: 0.8, noseW: 1.1, midface: 3, tilt: 0.5 }),
    has = measuresOf(toMeasure({ brow: 1, fat: 0.2 }, wanted));
  for (const name of Object.keys(MEASURES))
    assert.ok(Math.abs(has[name] - wanted[name]) < 0.6, `${name}: ${has[name]} for ${wanted[name]}`);
});

test('men and women have the middles and the spreads published for them', () => {
  for (const [fem, kind] of [
    [0, 'men'],
    [1, 'women'],
  ]) {
    const all = faces[fem].map(measuresOf);
    for (const [name, measure] of Object.entries(MEASURES)) {
      const [middle, far] = measure[kind],
        has = all.map(face => face[name]);
      assert.ok(Math.abs(mean(has) - middle) < 0.35 * far + 0.2, `${kind}, ${name}: ${mean(has)} for ${middle}`);
      // (what no face goes past takes a little off the breadths' spread: `WITHIN`)
      assert.ok(deviation(has) > 0.62 * far && deviation(has) < 1.2 * far, `${kind}, ${name}: spread by ${deviation(has)} for ${far}`);
    }
  }
});

test('no two of a crowd have one face', () => {
  for (const all of Object.values(faces)) {
    const taken = all.map(traits => Object.entries(measuresOf(traits)).map(([name, value]) => value / MEASURES[name].men[1]));
    for (let a = 0; a < taken.length; a++)
      for (let b = 0; b < a; b++) {
        const apart = Math.hypot(...taken[a].map((v, k) => v - taken[b][k]));
        assert.ok(apart > 0.9, `${a} and ${b} are ${apart} deviations apart`);
      }
  }
});

test('at rest the upper lid covers the top of the iris and never the pupil, and the lower one touches its edge', () => {
  const iris = 6;
  for (const traits of [...faces[0], ...faces[1]]) {
    const warp = headWarp(traits),
      at = p => warp(p, [0, 0, 0]),
      eye = at(MARK.pupil),
      raw = lidsAtRest(traits, warp),
      turn = raw * raw * (3 - 2 * raw) * SHUT * lidShare(0.47),
      [, y, z] = at(lidEdge(0.47, 1)),
      upper = (y - eye[1]) * Math.cos(turn) - (z - eye[2]) * Math.sin(turn),
      lower = eye[1] - at(MARK.low)[1];
    assert.ok(upper > 1.9 && upper < iris - 1, `the upper lid lies ${upper} mm over the pupil`);
    assert.ok(lower > 4 && lower < iris + 1.2, `the lower lid lies ${lower} mm under it`);
  }
});
