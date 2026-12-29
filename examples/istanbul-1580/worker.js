/** The workers of this world: the engine's own work, the bodies of people dressed piece by piece, the harbour's ships and the old city over the water. */
import { todayJobs } from 'roamwright/geometry/people/crowd-today-jobs.js';
import { createShipKit } from 'roamwright/geometry/ships/ship-kit.js';
import { createHash } from 'roamwright/math/numbers/random.js';
import { worldJobs } from 'roamwright/rendering/world/world-jobs.js';
import { attachWorker } from 'roamwright/runtime/workers/worker.js';
import { seed } from './place.js';

const ships = createShipKit({ hash: createHash(seed) });

attachWorker({
  port: self,
  jobs: { ...worldJobs(), ...todayJobs(), 'fleet ship': ({ spec, far }) => ships.fleetShipParts(spec, far) },
  loaders: {
    'far city': () => import('./far-city.js'),
    'boat crew': () => import('roamwright/rendering/people/boat-crew.js'),
    'herd poses': () => import('roamwright/rendering/animals/creature-herd-cast.js'),
  },
});
