import { heightAt } from '/Users/enestaylan/Projects/malazan/.agents_run/worktrees/anthropic-claude-opus-5-6-world-galata-1580/roamwright/examples/istanbul-1580/ground.js';
let p = null;
for (const [x, z] of [
  [63, 18.2],
  [62.2, 30],
  [61.5, 46.1],
  [62.3, 60],
  [63.3, 83],
  [63, 100],
  [62.6, 119.8],
  [70, 150],
  [87.4, 208.3],
]) {
  const h = heightAt(x, z);
  if (p)
    console.log(
      x,
      z,
      h.toFixed(2),
      'slope',
      ((p[2] - h) / Math.hypot(x - p[0], z - p[1])).toFixed(3),
      'cross',
      ((heightAt(x + 2, z) - heightAt(x - 2, z)) / 4).toFixed(3),
    );
  p = [x, z, h];
}
