let t = performance.now();
const lap = n => {
  const now = performance.now();
  console.log(n, Math.round(now - t));
  t = now;
};
const g = await import('../examples/istanbul-1580/ground.js');
lap('import ground');
const p = await import('../examples/istanbul-1580/plots.js');
lap('import plots');
for (let i = 0; i < 100000; i++) g.heightAt((i % 320) * 2.8 - 450, ((i / 320) | 0) * 2.8 - 450);
lap('100k heights');
let n = 0;
for (let i = 0; i < 20000; i++) n += p.openForTrees((i % 141) * 6 - 440, ((i / 141) | 0) * 6 - 440);
lap('20k trees ' + n);
