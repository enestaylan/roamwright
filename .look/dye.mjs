import { todaysCrowd } from '../geometry/people/crowd-today.js';
import { LOOKS } from '../examples/istanbul-1580/people.js';
const c = todaysCrowd({ looks: LOOKS });
c.looks.forEach(([name, look], i) => {
  const { figures } = c.buildCrowdLook({ ...look, skin: 0xededed, hair: 0x0000e7 }, 481 + i * 29);
  const f = figures[0];
  if (!i) console.log(Object.keys(f), f.color.constructor.name);
  const k = f.color.constructor === Float32Array ? 1 : 255,
    n = f.color.length / (f.position.length / 3);
  let bad = 0,
    lo = 9,
    hi = -9,
    ex;
  for (let v = 0; v < f.position.length / 3; v++) {
    const [r, g, b] = [0, 1, 2].map(q => f.color[v * n + q] / k);
    if (r > 0.12 && b > 0.12 && g < 0.45 * Math.min(r, b)) {
      bad++;
      ex ??= [r, g, b, f.tint?.[v]];
      const y = f.position[v * 3 + 1];
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
  }
  if (bad) console.log(name, bad, lo, hi, ex);
});
