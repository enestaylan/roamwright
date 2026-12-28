/** Who and what is on the advertisements of the square: people of no name, a horse and a car of no maker. @module */
import { orderVehicles } from 'roamwright/geometry/vehicles/vehicle-jobs.js';
import { orderScreenActors } from 'roamwright/rendering/people/screen-actors.js';
import { createScreenCast } from 'roamwright/rendering/light/screen-cast.js';
import { screenHorse } from 'roamwright/rendering/animals/screen-horse.js';
import { screenVehicle } from 'roamwright/rendering/vehicles/screen-vehicle.js';

const HORSE = 0x4a2412,
  SMALL = 700; // a page narrower than this is a phone's
const wear = (cut, colour, own) => ({ cut, colour, worn: 0, ...own });

const PEOPLE = [
  {
    ...{ seed: 11, fem: true, h: 0.95, waist: 0.013, skin: 0x7a4a30, hair: 0x16100d, hairStyle: 'curls', does: ['walk'], mood: 'proud', turned: 0.35 },
    wears: [wear('shoes', 0x1a1718, { kind: 'flat' }), wear('dress', 0xd8b04a)],
  },
  {
    ...{ seed: 23, waist: 0.016, skin: 0xd9a583, hair: 0x3a2618, hairStyle: 'combed', does: ['cheer', 'bow'], turned: -0.3, smiles: 0.9 },
    wears: [wear('shoes', 0x141416, { kind: 'oxford' }), wear('trousers', 0x17181d), wear('buttoned shirt', 0xf2efe8, { hem: 0.97, open: false }), wear('blazer', 0x8a1420)],
  },
  {
    ...{ seed: 5, fem: true, h: 0.94, waist: 0.013, skin: 0xe6bd9c, hair: 0x8a3a1c, hairStyle: 'wavy', does: ['beckon', 'shrug'], turned: 0.5, smiles: 1 },
    wears: [wear('shoes', 0xeeeeea, { kind: 'sneaker' }), wear('jeans', 0x2a3c58), wear('jersey', 0x1f7a68)],
  },
  {
    ...{ seed: 31, waist: 0.016, skin: 0x4a2c1c, hair: 0x0e0b0a, hairStyle: 'fade', beard: 'short', does: ['walk'], mood: 'glad', turned: -0.45, smiles: 0.35 },
    wears: [wear('shoes', 0x5a3220, { kind: 'oxford' }), wear('trousers', 0x6b6356), wear('crew tee', 0x20242b), wear('long coat', 0xb08a55)],
  },
  {
    ...{ seed: 44, fem: true, h: 0.92, waist: 0.015, age: 66, skin: 0xcf9c78, hair: 0xb9b4ac, hairStyle: 'combed', does: ['nod', 'beckon'], turned: 0.2, smiles: 1 },
    wears: [wear('shoes', 0x2a2024, { kind: 'flat' }), wear('trousers', 0x2c2f3a), wear('jersey', 0xe9e3d6), wear('long coat', 0x6a1f3a)],
  },
]; // prettier-ignore

/**
 * @param {object} world What `createWorld` made.
 * @param {object} world.workers Its workers.
 * @param {THREE.WebGLRenderer} world.renderer What draws it.
 * @param {object} uniforms What the town's panes share.
 * @returns {Promise<ReturnType<typeof createScreenCast>>} The sheet for the screens, once all are there.
 */
export async function castScreens({ workers, renderer }, uniforms) {
  const [actors, parts, { forms }] = await Promise.all([
      orderScreenActors(workers, PEOPLE),
      workers.run('screen horse', { hex: HORSE }).catch(() => undefined),
      orderVehicles(workers, { names: ['saloon'] }),
    ]),
    cast = createScreenCast(
      {
        faces: actors.map(({ face }) => face),
        figures: actors.map(({ figure }) => figure),
        things: [screenHorse({ hex: HORSE, parts }), screenVehicle('saloon', { uniforms, forms })],
      },
      { pixels: innerWidth < SMALL ? 256 : 512 },
    );
  await cast.ready(renderer);
  return cast;
}
