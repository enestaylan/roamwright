// the plan of the town and the heights, as numbers and their time, to compare before and after
import { createHash } from 'node:crypto';
const t0 = performance.now();
const { PLOTS } = await import('../examples/istanbul-1580/plots.js');
const t1 = performance.now();
const { heightAt, outsideWall } = await import('../examples/istanbul-1580/ground.js');
const round = v => Math.round(v * 1e6) / 1e6,
  h = createHash('md5');
for (const p of PLOTS) h.update([p.x, p.z, p.wide, p.deep, p.turn].map(round).join());
const t2 = performance.now(),
  hh = createHash('md5');
let s = 0;
const vs = [];
for (let x = -450; x <= 450; x += 3) for (let z = -450; z <= 450; z += 3) vs.push(heightAt(x, z));
const t3 = performance.now();
for (const v of vs) hh.update(String(round(v)) + ',');
for (let x = -450; x <= 450; x += 7) for (let z = -450; z <= 450; z += 7) hh.update(String(round(outsideWall(x, z))));
console.log(PLOTS.length, h.digest('hex'), hh.digest('hex'), 'modules', Math.round(t1 - t0), 'heights', Math.round(t3 - t2));
