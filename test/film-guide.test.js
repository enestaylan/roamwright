/** Holds docs/make-a-film.md to the engine: it names all that a film can have somebody do, and every row of steps it prints is played to its end. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { FIGURE_ACTS } from '../motion/people/figure-acts.js';
import { FIGURE_MOODS } from '../motion/people/figure-head.js';
import { FIGURE_POSES } from '../motion/bodies/figure-pose-table.js';
import { GAIT_STYLES } from '../motion/walking/gait-styles.js';
import { FALL_STARTS } from '../motion/people/fall-acting.js';
import { createFilmStage } from '../rendering/films/film-stage.js';
import { createTiedRope } from '../rendering/people/tied-rope.js';
import { PROP_STEP_NAMES, STEP_NAMES } from '../runtime/films/scene-step-names.js';
import { withCanvasStub } from './canvas-stub.js';

const guide = readFileSync(new URL('../docs/make-a-film.md', import.meta.url), 'utf8'),
  codes = [...guide.matchAll(/^```js\n([\s\S]*?)^```$/gm)].map(([, code]) => code);

test('the page names every verb, act, pose, mood, gait and fall, and all that is done with a thing', () => {
  const shown = codes.join('\n'),
    missing = [
      ...Object.keys(STEP_NAMES).filter(verb => !shown.includes(`'${verb}'`) && !guide.includes(`\`${verb}\``)),
      ...Object.keys(PROP_STEP_NAMES).filter(verb => !new RegExp(`'prop', '\\w+', '${verb}'`).test(shown)),
      ...[FIGURE_ACTS, FIGURE_POSES, GAIT_STYLES, FALL_STARTS].flatMap(Object.keys).concat(FIGURE_MOODS).filter(name => !guide.includes(`\`${name}\``)), // prettier-ignore
    ];
  assert.deepEqual(missing, []);
});

test('all the steps the page prints are played, one film after another', async () => {
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 500),
    told = codes
      .filter(code => /^const steps = \[/m.test(code))
      .map((code, i) => ({ name: `the ${i + 1}. example`, ...new Function('createTiedRope', `${code}; return { steps, ...(typeof things === 'object' && { things }), ...(typeof lines === 'object' && { lines }) };`)(createTiedRope) })), // prettier-ignore
    knife = { livia: { look: { garb: 'gown' }, p: [-1, 0], face: [1, 0] }, marcus: { look: { garb: 'tunic', item: 'sword' }, p: [1.2, 0], face: [-1, 0] } }, // prettier-ignore
    rides = { ...knife, galla: { look: { garb: 'leather', horse: 0x6a4a30 }, p: [-4, 3] } },
    films = told.map(film => ({ ...film, cast: film.steps.some(step => step.includes('galla')) ? rides : knife })),
    parent = new THREE.Group(),
    stage = withCanvasStub(() => createFilmStage({ films, parent, camera, groundAt: () => 0 }));
  assert.ok(films.length >= 9, 'the page has fewer examples than it had');
  for (const film of films) {
    await stage.open(film);
    while (stage.update(1 / 12)) for (const v of camera.position) assert.ok(Number.isFinite(v), `the camera is lost in ${film.name}`);
    for (const id of Object.keys(film.cast))
      assert.ok(Number.isFinite(stage.actors[id].x + stage.actors[id].y), `${id} is lost in ${film.name}`);
    stage.close();
  }
  assert.ok(Object.values(stage.actors).every(one => !one.inScene));
  stage.dispose();
});
