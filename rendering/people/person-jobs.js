/**
 * The bodies of people a page knows by name, built on a worker: somebody in clothes of their own takes some seconds, which no page has while it is looked at.
 *
 * ```js
 * import { createPerson } from 'roamwright/rendering/people/person.js';
 * import { personJobs } from 'roamwright/rendering/people/person-jobs.js';
 *
 * // what they are made of, in a module that the page and its worker both read
 * const people = { smith: { person: { seed: 3, age: 55, build: 1.2 } } };
 * // the worker does it with the rest of its work: `attachWorker({ port: self, jobs: { ...worldJobs(), ...jobs } })`
 * const jobs = personJobs(people);
 * // and the page asks for it by `world.workers.run('person bodies', { name: 'smith' })`
 * const smith = createPerson(people.smith.person, { bodies: jobs['person bodies']({ name: 'smith' }) });
 * ```
 *
 * @level whole
 * @need somebody of my own making who comes into my world without the page standing still
 * @module
 */
import { createFigureBuilder } from '../../geometry/people/figure-body.js';
import { putParts } from '../../geometry/people/person-parts.js';
import { skinPixels } from '../../math/people/skin-textures.js';
import { FAR_LEVEL, personLook } from './person.js';

/**
 * What a worker does for people of one's own: the job `'person bodies'`, asked for by `{ name }`, and `'person skin'`, the pixels everybody's skin is drawn with
 * (`skinPixels`), for `paintPersonTexturesBy`.
 *
 * @param {Object<string, { person: object, people?: { kit?: object, kinds?: import('../../runtime/kinds/kinds.js').KindList } }>} known Them by names of your own: the words `createPerson` takes, and of its options `kit` and `kinds`.
 * @returns {Record<string, Function>} The jobs, for `attachWorker`. The first gives `{ near, far }`, the `bodies` `createPerson` takes.
 */
export const personJobs = known => ({
  'person bodies'({ name }) {
    const { person: { seed = 1, ...said } = {}, people: { kit, kinds } = {} } = known[name],
      look = personLook(said, kinds),
      { buildBody } = createFigureBuilder({ ...kit, kinds, putParts });
    return { near: buildBody(look, seed, 0), far: buildBody({ ...look, alike: true }, seed, FAR_LEVEL) };
  },
  'person skin': skinPixels,
});
