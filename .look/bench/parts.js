import { createWorld, createHouseKit, createUnitShapes } from 'roamwright';
import { createHouseKitMeshes } from 'roamwright/rendering/towns/house-kit-meshes.js';
// what stands there is told by the name in `s` (./sets.js)
export default async q => {
  const { SETS } = await import('./sets.js'),
    set = SETS[q.get('s')];
  const w = await createWorld({
    name: 'bench',
    title: false,
    houses: 0,
    people: set.people ?? 0,
    ...(set.workers && { workers: set.workers }),
    trees: set.trees ?? false,
    sky: { hour: +(q.get('h') ?? 9), dayMinutes: 0, weather: false },
    land: set.land ?? { country: 'meadow', relief: 0 },
    build(world) {
      const shapes = createUnitShapes(),
        houses = createHouseKit({ shapes }),
        kit = houses.kitNew(),
        ground = (x, z) => world.ground(x, z) ?? 0;
      set.build(houses.site({ ...kit, groundAt: ground }, { seed: 4 }), world, ground);
      createHouseKitMeshes({ materials: world.stuffs.materials }).kitStatic(kit, world.scene);
    },
  });
  window.world = w;
  const e = document.createElement('style');
  e.textContent = 'body>*:not(canvas){display:none!important}';
  document.head.append(e);
  window.at = set.at;
  w.visitor.update = () => {
    const c = w.camera,
      [x, y, z, a, b, d, f] = at;
    c.position.set(x, y, z);
    if (f && c.fov !== f) {
      c.fov = f;
      c.updateProjectionMatrix();
    }
    c.lookAt(a, b, d);
  };
};
