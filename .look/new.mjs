import { createHouseKit, createUnitShapes } from '../index.js';
import { slenderTower } from '../geometry/towns/slender-tower.js';
import { gabledHall } from '../geometry/towns/gabled-hall.js';
import { finial } from '../geometry/towns/finial.js';
const houses = createHouseKit({ shapes: createUnitShapes() });
const go = (f, o) => {
  const kit = houses.kitNew(),
    into = houses.site(kit, { seed: 4 });
  const j = f(into, o);
  let n = 0;
  for (const b of Object.values(kit)) if (b?.p?.length ?? b?.position?.length) n += (b.p ?? b.position).length / 9;
  console.log(f.name, Object.keys(j), n);
};
go(slenderTower, { high: 18 });
go(slenderTower, {
  aside: 20,
  high: 34,
  wide: 2.6,
  sides: 16,
  balconies: [],
  head: 0,
  cap: 0,
  crown: 0.7,
  foot: 5,
  stuff: 'brick',
  wall: 0x8c4c38,
});
go(slenderTower, {
  aside: 40,
  high: 15,
  wide: 3.4,
  sides: 8,
  narrows: 0.7,
  footWide: 4.4,
  head: 2.2,
  headStuff: 'glass',
  cap: 1.4,
  ends: 'ball',
});
go(gabledHall, { wide: 9, deep: 20, high: 7.5, bells: 1, apse: true });
go(gabledHall, {
  aside: 24,
  wide: 11,
  deep: 26,
  high: 4,
  pitch: 0.75,
  stuff: 'wood',
  wall: 0x6b5844,
  doorWide: 3.6,
  doorHigh: 3.4,
  courses: null,
});
go(gabledHall, { aside: 48, wide: 12, deep: 16, high: 7, storeys: 2, bells: 2, ends: 'vane', roof: 0x565a60 });
go(finial, { ends: 'vane' });
