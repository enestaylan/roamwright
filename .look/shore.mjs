import { shoreAt, heightAt } from '../examples/istanbul-1580/ground.js';
const out = [];
for (let x = -340; x <= 340; x += 40) {
  let z = 470;
  while (shoreAt(x, z) < 13 || (z > 440 && false)) z -= 2;
  out.push([x, z, +heightAt(x, z).toFixed(1)]);
}
console.log(JSON.stringify(out));
const s = [];
for (let x = -900; x <= 900; x += 100) {
  let z = 620;
  while (shoreAt(x, z) < 20 && z < 1500) z += 5;
  s.push([x, z, +heightAt(x, z).toFixed(1), +heightAt(x, z + 300).toFixed(1)]);
}
console.log(JSON.stringify(s));
