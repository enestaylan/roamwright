import { createGalataGround } from '../examples/galata-ground/ground.js';
import * as M from '../examples/galata-ground/map.js';
const t = performance.now();
const g = createGalataGround({ keeps: () => false });
console.log('ms', performance.now() - t, Object.keys(g));
for (const [x, z] of [
  [-18, -52],
  [-30, 22],
  [3.6, -10],
  [3.6, 10],
  [-75, 62],
  [-130, 110],
  [34, -4],
  [62, -14],
  [110, -2],
  [170, 30],
  [-16, 12],
  [0, 60],
  [0, 120],
  [0, 200],
  [0, 300],
  [0, 400],
  [0, 460],
  [0, 500],
  [60, 60],
  [60, 200],
  [-100, 200],
  [-200, 300],
])
  console.log(x, z, g.heightAt(x, z).toFixed(1), g.shoreAt(x, z).toFixed(0));
for (let x = -1600; x <= 1600; x += 400)
  console.log(
    x,
    [500, 700, 900, 1000, 1100, 1300, 1600, 2000].map(z => g.heightAt(x, z).toFixed(0) + '/' + g.shoreAt(x, z).toFixed(0)).join('  '),
  );
console.log(M.STREETS.map(s => s.name + ' ' + s.width + ' ' + s.line.slice(0, 70)).join('\n'));
console.log(JSON.stringify(M.SPOTS));
console.log(Object.keys(M));
