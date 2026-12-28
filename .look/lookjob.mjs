import { todayJobs } from '../geometry/people/crowd-today-jobs.js';
import { worldJobs } from '../rendering/world/world-jobs.js';
import { LOOKS } from '../examples/istanbul-1580/people.js';
import { todaysCrowd } from '../geometry/people/crowd-today.js';
const jobs = { ...worldJobs(), ...todayJobs() };
const c = todaysCrowd({ looks: LOOKS });
const list = c.looks;
for (let r = 0; r < 2; r++)
  for (let i = 0; i < Math.min(8, list.length); i++) {
    const t = performance.now();
    let out;
    try {
      out = await jobs['todays look']({ look: list[i][1], seed: 5 + i });
    } catch (e) {
      console.log(e.stack.slice(0, 400));
      process.exit();
    }
    console.log(r, list[i][0], Math.round(performance.now() - t), out && Object.keys(out).slice(0, 12).join());
  }
