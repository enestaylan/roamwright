import { heightAt } from '../examples/istanbul-1580/ground.js';
import { PLOTS, STANDING_ABOUT } from '../examples/istanbul-1580/plots.js';
import * as P from '../examples/istanbul-1580/place.js';
const T = [3.6, -0.5],
  out = [];
const inside = (p, x, z, grow = 0) => {
  const dx = x - p.x,
    dz = z - p.z,
    c = Math.cos(p.turn),
    s = Math.sin(p.turn);
  const u = dx * c - dz * s,
    v = dx * s + dz * c;
  return Math.abs(u) < p.wide / 2 + grow && Math.abs(v) < p.deep / 2 + grow;
};
for (const { line, width } of P.LANES)
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let t = 0; t < L; t += 2) {
      const x = a[0] + ((b[0] - a[0]) * t) / L,
        z = a[1] + ((b[1] - a[1]) * t) / L,
        d = Math.hypot(x - T[0], z - T[1]);
      if (d < 28 || d > 130) continue;
      if (PLOTS.some(p => inside(p, x, z, 1.3))) continue;
      const y = heightAt(x, z) + 1.7;
      let block = -1,
        near = 99,
        sides = 0;
      for (let s = 1; s < d - 10; s += 0.7) {
        const X = x + ((T[0] - x) * s) / d,
          Z = z + ((T[1] - z) * s) / d;
        const g = heightAt(X, Z);
        block = Math.max(block, (g - y) / s);
        for (const p of PLOTS)
          if (inside(p, X, Z, 0.5)) {
            block = Math.max(block, (g + 8.5 - y) / s);
            near = Math.min(near, s);
          }
      }
      const top = (heightAt(...T) + 45 - y) / d,
        seen = Math.atan(top) - Math.atan(Math.max(block, 0));
      out.push({
        x: +x.toFixed(1),
        z: +z.toFixed(1),
        d: +d.toFixed(0),
        up: +(Math.atan(top) * 57.3).toFixed(0),
        seen: +(seen * 57.3).toFixed(1),
        near: +near.toFixed(1),
        rise: +(heightAt(...T) - y).toFixed(0),
        width,
      });
    }
  }
out.sort((p, q) => q.seen - p.seen);
console.log(
  out
    .filter(o => o.z > 0 && o.near > 5 && o.near < 60)
    .slice(0, 26)
    .map(o => JSON.stringify(o))
    .join('\n'),
);
