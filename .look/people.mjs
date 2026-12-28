import { todaysCrowd, todaysHead, todaysBodies } from '../geometry/people/crowd-today.js';
import { LOOKS } from '../examples/istanbul-1580/people.js';
const c = todaysCrowd({ looks: LOOKS });
c.looks.forEach(([name, look], i) => {
  const t = performance.now();
  try {
    const { figures } = c.buildCrowdLook({ ...look, skin: 0xc09070, hair: 0x2a1c14 }, 481 + i * 29);
    console.log(
      name,
      figures.map(f => (f.index?.length ?? f.position.length / 3) / 3),
      Math.round(performance.now() - t),
    );
  } catch (e) {
    console.log(name, 'FAILS', e.message);
  }
});
