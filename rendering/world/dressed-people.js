/**
 * The people of a small world in clothes a world tells itself, piece by piece: rows of looks (`TodayLook`, geometry/people/looks-today.js) with what they wear,
 * what is on their heads and in their hands, of any time and any people. Their clothes are drawn by how they are sewn, and the few nearest the eye get a face of
 * their own. It is given to a world as the maker of its crowds; the worker of that world does `todayJobs()` beside `worldJobs()`.
 *
 * ```js
 * const looks = [
 *   { name: 'porter', does: ['walk', 'wait'], wears: [{ cut: 'hose', colour: 0x5a5148 }, { cut: 'tunic', colour: CROWD_DYE }], has: [['skullcap', 0x7d1f1b]] },
 *   { name: 'merchant', does: ['walk', 'talk'], wears: [{ cut: 'robe', colour: CROWD_DYE }], has: [['turban', 0xe4ddcc]] },
 * ];
 * const people = { list: [{ x: 4, z: 7, look: 'merchant' }], createCrowds: dressedPeople({ looks }) }; // `people` of createWorld
 * ```
 *
 * @level place
 * @need people about a place in clothes of another time, told piece by piece
 * @module
 */
import * as THREE from 'three';
import { TODAY_JOBS, kitOfPeople, looksBesideHeads, readyForPeople, runWithKit } from '../../geometry/people/crowd-today-jobs.js';
import { todaysCrowd } from '../../geometry/people/crowd-today.js';
import { createBodyOrders } from '../../runtime/workers/figure-orders.js';
import { createBeastMaterial } from '../materials/beast-coat.js';
import { drawClothes } from '../materials/clothes-surface.js';
import { paintPersonTexturesBy, personTexturesPainted } from '../materials/person-textures.js';
import { createSurfaceMaterialFactory } from '../materials/surface-material.js';
import { walkerAsked } from '../people/crowd-batches.js';
import { createCrowdSystem } from '../people/crowd-system.js';
import { createThingMaterial } from '../people/things-at-hand.js';
import { creaseTile } from '../materials/sewn-clothes.js';
import { createStreetPeopleMaterial, streetHeadMaterials } from '../towns/street-people-material.js';

const HAIR_GLOSS = 1, // clean and dry (person-strands.js)
  FRECKLED = 0.2, // how many have freckles, where their skin is pale enough to show them (person-skin.js)
  STAND_IN = { skin: 0xc09070, hair: 0x2a1c14 };

// Whether rows are those of a wardrobe of today, which say where and when each is met.
const ofToday = looks => looks.some(({ met }) => met);

// Cloth by its sewn lines, under the world's own light.
function clothMaterial({ far = false } = {}) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: far ? 0.86 : 0.62, side: THREE.DoubleSide });
  if (far) return material;
  material.onBeforeCompile = shader => drawClothes(shader, { value: creaseTile() });
  material.customProgramCacheKey = () => 'dressed-people';
  return material;
}

function headMaterials() {
  const { surfaceMaterial } = createSurfaceMaterialFactory(),
    make = own => surfaceMaterial({ kind: 'tri', vc: true, relief: false, skin: true, tex: null, folds: [null, null], ...own });
  return {
    flesh: make({ person: 'flesh', freckled: FRECKLED, side: THREE.FrontSide }),
    hair: make({ person: 'strands', side: THREE.DoubleSide, gloss: HAIR_GLOSS }),
  };
}

/**
 * @param {object} options
 * @param {readonly import('../../geometry/people/looks-today.js').TodayLook[]} options.looks Who there is, each with how often it is met (`weight`).
 * @param {readonly import('../../geometry/people/looks-today.js').TodayLook[]} [options.characters=[]] Looks besides, worn only by whoever's row names one: a uniform, a costume.
 * @param {string | Record<string, number>} [options.city] Whose skins and hair they have: a city's, or how many there are of each people (`peoplesOf`, geometry/people/peoples-today.js).
 * @param {number[]} [options.skins] Their skins instead, 0xrrggbb.
 * @param {number[]} [options.hair] Their hair instead.
 * @param {number} [options.persons=4] How many people, each with a face and an age of their own, wear one look, 1 to 4 (geometry/people/persons-today.js).
 * @param {?object} [options.cuts] The cuts of hair they have besides the look's own (`TODAY_CUTS`, the same module), as people of today do; null for the look's own
 *   hair and beard alone, as with rows that are none of a wardrobe of today (`met`, looks-today.js): a judge of another age is not shorn as one of ours.
 * @param {number[]} [options.seconds] What they wear in a look's second colour (`CROWD_SECOND`): trousers, say, in a few blues and browns.
 * @param {{ count?: number, within?: number } | null} [options.nearHeads] How many of the nearest get a head of their own, and within how many metres; null for
 *   none. Without workers nobody does.
 * @param {ReturnType<typeof import('../towns/city-material.js').cityUniforms>} [options.lamps] What the ground they walk on shares of its light (`createLaidLand`'s `uniforms`): by
 *   night its lamps, windows and doors shine on them too.
 * @param {(material: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial} [options.light] Light bodies at both distances, near heads and the default material of held things, for example with `floodWash`.
 * @returns {(options: object) => ReturnType<typeof createCrowdSystem>} What `standWorldPeople` takes as `createCrowds`; its `looks` are those its rows may name,
 *   and `sendAhead(workers, kinds)` sends for the first of their bodies before there is a crowd.
 */
export function dressedPeople({
  looks,
  characters = [],
  city,
  skins,
  hair,
  seconds,
  persons,
  cuts = ofToday(looks) ? undefined : null,
  nearHeads = {},
  lamps,
  light = material => material,
}) {
  const told = [...looks, ...characters].map(({ name, ...look }) => [name, look]);
  return Object.assign(createCrowds, { looks: told, sendAhead });
  function sendAhead(workers, kinds) {
    const table = todaysCrowd({ looks, characters, city, persons, cuts, kinds }).looks;
    const needs = readyForPeople(workers);
    createBodyOrders(workers, { lookJob: TODAY_JOBS.look, needs, after: kitOfPeople(workers) }).orderAhead(...walkerAsked(table, kinds));
  }
  function createCrowds({ workers = null, kinds, isOpening = () => false, ...options }) {
    const { fars, pickSkinHair, ...dressed } = todaysCrowd({ looks, characters, city, persons, cuts, kinds }),
      pooled = !!workers?.pooled(),
      needs = pooled ? readyForPeople(workers) : null,
      after = pooled ? kitOfPeople(workers) : null;
    if (pooled) {
      paintPersonTexturesBy(what => workers.run(TODAY_JOBS.skin, what));
      workers.run(TODAY_JOBS.creases).then(creaseTile, () => {}); // the page paints what no worker could
    }
    const heads = lamps ? streetHeadMaterials(lamps) : headMaterials;
    const crowd = createCrowdSystem({
        createColourMaterial: () => light(lamps ? createStreetPeopleMaterial(lamps) : clothMaterial()),
        createFarMaterial: () => light(lamps ? createStreetPeopleMaterial(lamps, { far: true }) : clothMaterial({ far: true })),
        createThingMaterial: () => light(createThingMaterial()),
        herdMaterial: createBeastMaterial,
        ...(seconds && { seconds }),
        ...options,
        ...dressed,
        pickSkinHair:
          skins || hair
            ? (group, member, i, pick, look) => {
                const [skin, own] = pickSkinHair(group, member, i, pick, look);
                return [skins ? pick(i, 39, skins) : skin, hair && !dressed.looks[look]?.[1].grey ? pick(i, 40, hair) : own];
              }
            : pickSkinHair,
        kinds,
        ...(pooled && {
          // the first picture waits for whoever stands in it: they go before all else, a second one to each worker, for a page that is opening hears late that one is done
          orderCrowdLook: createBodyOrders(workers, { lookJob: TODAY_JOBS.look, needs, after, isInHurry: isOpening }).orderCrowdLook,
          looksAtOnce: () => looksBesideHeads(workers) * (isOpening() ? 2 : 1),
        }),
        // (a head of one's own comes from a worker: without workers the option is not given at all, and the crowd has none)
        ...(pooled &&
          nearHeads && {
            nearHeads: {
              createMaterials() {
                const { flesh, hair } = heads();
                return { flesh: light(flesh), hair: light(hair) };
              },
              order: (look, seed) => runWithKit(workers, TODAY_JOBS.head, { look, seed }),
              prepare: () => personTexturesPainted(),
              ...nearHeads,
            },
          }),
      }),
      { build } = crowd;
    crowd.heads?.warm?.({ ...dressed.looks[0][1], ...STAND_IN }, 1);
    return Object.assign(crowd, { build: () => build(fars()) });
  }
}
