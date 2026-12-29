/** What drives here, for the page and its workers alike, which name their modules by path. @module */
import { carrierBox } from '../../geometry/vehicles/bicycle.js';

/** For `defineCityVehicles`: a third of the cars are yellow cabs, the hired ones black, and buses keep to their street. */
export const vehicles = {
  taxi: { often: 9, paint: [[0xf2a900, 1, 0]] },
  tallTaxi: { often: 7, paint: [[0xf2a900, 1, 0]] },
  hatch: { often: 1 },
  estate: { often: 1 },
  saloon: { often: 4, paint: [[0x0d0e10, 6, 0.4], [0x3a3d42, 2, 0.7], [0xc8cacc, 1, 0.7]] }, // prettier-ignore
  tall: { often: 6, paint: [[0x0b0c0e, 8, 0.4], [0x2c2f34, 2, 0.6], [0xd6d7d8, 1, 0.3]] }, // prettier-ignore
  van: { often: 3.4, paint: [[0xe9eae8, 6, 0], [0x6a4a2c, 1, 0]] }, // prettier-ignore
  lorry: { often: 1.6, paint: [[0x7a2f1c, 3, 0], [0x1f4f8a, 3, 0], [0x2c7a4b, 2, 0], [0xd88a1c, 2, 0], [0xe4e4e0, 1, 0]] }, // prettier-ignore
  bicycle: { often: 6, paint: [[0x16181a, 4, 0], [0xd8551e, 2, 0], [0x1f8a78, 2, 0], [0xc4262b, 1, 0]], adds: { box: { part: carrierBox, on: 'chassis.inside' } } }, // prettier-ignore
  pedalCab: { often: 1.6 },
  bus: { often: 1.5, street: { length: 12, width: 2.55, gains: 0.9, brakes: 1.6, pace: 10, keepsOn: true } },
  tourBus: { often: 2, street: { length: 11.2, width: 2.5, gains: 0.8, brakes: 1.5, pace: 9, keepsOn: true } },
};
