/** What is on the advertisements of the square: wares, a horse and a car of no maker. @module */
import { orderVehicles } from 'roamwright/geometry/vehicles/vehicle-jobs.js';
import { createScreenCast } from 'roamwright/rendering/light/screen-cast.js';
import { screenGood } from 'roamwright/rendering/props/screen-goods.js';
import { screenHorse } from 'roamwright/rendering/animals/screen-horse.js';
import { screenVehicle } from 'roamwright/rendering/vehicles/screen-vehicle.js';

const HORSE = 0x4a2412,
  SMALL = 700; // a page narrower than this is a phone's

const WARES = [
  ['scent', { colour: 0xe8a23c }],
  ['trainer', { colour: 0xe23b2e, second: 0x14161c, turned: -0.25 }],
  ['watch', { colour: 0x3a2116, turned: 0.35 }],
  ['burger', { swings: 0 }],
  ['headphones', { colour: 0x1b1d22, turned: 0.6 }],
  ['handbag', { colour: 0xb3282d }],
  ['cone', { swings: 0 }],
  ['ring', { turned: 0.5 }],
  ['glasses', { turned: 0.5 }],
  ['cup', { colour: 0x1f6a4a, second: 0xf4f2ec }],
  ['trainer', { colour: 0xe9e6da, second: 0x2a7fd4, turned: 0.4 }],
  ['handbag', { colour: 0x20604a, turned: 0.2 }],
  ['watch', { colour: 0x8d9297, swings: 0 }],
  ['scent', { colour: 0x6fb7d8, swings: 0 }],
];

/**
 * Films them.
 *
 * @param {object} world What `createWorld` made.
 * @param {object} world.workers Its workers.
 * @param {THREE.WebGLRenderer} world.renderer What draws it.
 * @param {object} uniforms What the town's panes share.
 * @returns {Promise<ReturnType<typeof createScreenCast>>} The sheet for the screens, once all are there.
 */
export async function castScreens({ workers, renderer }, uniforms) {
  const [parts, { forms }] = await Promise.all([
      workers.run('screen horse', { hex: HORSE }).catch(() => undefined),
      orderVehicles(workers, { names: ['saloon'] }),
    ]),
    things = [
      ...WARES.map(([kind, own]) => screenGood(kind, own)),
      screenHorse({ hex: HORSE, parts }),
      screenVehicle('saloon', { uniforms, forms }),
    ],
    cast = createScreenCast({ things }, { pixels: innerWidth < SMALL ? 256 : 512 });
  await cast.ready(renderer);
  return cast;
}
