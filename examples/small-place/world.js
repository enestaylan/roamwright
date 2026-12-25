/** Makes the place of `place.js` a world to walk and fly through. */
import { createWorld } from 'roamwright';
import * as place from './place.js';

const world = await createWorld({ ...place, sky: { hour: 9.5, dayMinutes: 33 } });

window.world = world; // to try things from the browser's console: world.sky.setHour(21)
