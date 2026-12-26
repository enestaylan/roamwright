// The browsers of a look side by side (look-run.cjs is what each does): where each keeps, one share run as a process of its own, and what was seen
// put together. A look that ends, by a signal or by a fault, takes its runs with it.
//
//   import { mergeSeen, runPart } from 'roamwright/tools/look-parts.mjs';
//   const { seen, error } = await runPart(looks, 1, { slot: 'lane', port: 8999, out: 'review/look', run: 1, start });
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Where a browser of a look keeps: beside the checkout's own slot and port, and off those its other checks take (100 to 900 above its own).
 *
 * @param {string} slot The checkout's own.
 * @param {string|number} port
 * @param {number} part Which browser it is, from 1.
 * @returns {{ slot: string, port: number }}
 */
export const partSlot = (slot, port, part) => ({ slot: `${slot}look${part}`, port: +port + 1000 + 100 * part });

/**
 * What was seen `before` with what was seen `now`: a thing looked at again takes the place of its last look.
 *
 * @param {Array<{ name: string }>} before
 * @param {Array<{ name: string }>} now
 * @returns {Array<{ name: string }>}
 */
export function mergeSeen(before, now) {
  const again = new Set(now.map(entry => entry.name));
  return [...before.filter(entry => !again.has(entry.name)), ...now];
}

// The runs at work: they end with the look, however it ends, and give back their turns.
const runs = new Set();
const endRuns = () => runs.forEach(run => run.kill());
function endWithUs() {
  if (process.listeners('exit').includes(endRuns)) return;
  process.on('exit', endRuns);
  for (const [signal, code] of [['SIGHUP', 129], ['SIGINT', 130], ['SIGTERM', 143]]) process.once(signal, () => process.exit(code)); // prettier-ignore
}

/**
 * Runs one share in a browser of its own.
 *
 * @param {object[]} looks What is looked at, as {@link module:look-run} takes it.
 * @param {number} part Which share it is, from 1.
 * @param {object} how
 * @param {string} how.slot The checkout's own slot, and `port` its port: {@link partSlot} gives this run's.
 * @param {string|number} how.port
 * @param {string} how.out The folder the runs are kept in.
 * @param {number} how.run Which run it is, from 1.
 * @param {(words: string[], place: { slot: string, port: number, out: string }) => { command: string, words: string[], env: Record<string, string> }} how.start
 *   How the world runs its look tool with `words`: the command, its words, and what it is told by the environment.
 * @param {boolean} [how.phone=false] Whether to look at the phone's page.
 * @param {boolean} [how.wood=false] Whether to look only for bodies inside furniture.
 * @returns {Promise<{ seen: object[], error?: string }>} What it saw.
 */
export function runPart(looks, part, { slot, port, out, run, start, phone, wood }) {
  const within = `run-${run}-${part}`,
    folder = path.join(out, within);
  fs.mkdirSync(folder, { recursive: true });
  const share = JSON.stringify(looks.map(({ name, route, numbers, views, night }) => ({ name, route, numbers, views, night })));
  const { command, words, env } = start(
    [`--part=${part}`, `--looks=${share}`, ...(phone ? ['--as-phone'] : []), ...(wood ? ['--wood'] : [])],
    { ...partSlot(slot, port, part), out: folder },
  );
  endWithUs();
  return new Promise(resolve => {
    const at = execFile(command, words, { env: { ...process.env, ...env }, maxBuffer: 1 << 28 }, (error, stdout, stderr) => {
      runs.delete(at);
      const said = stdout + stderr,
        file = path.join(folder, `look-${part}.json`);
      fs.writeFileSync(path.join(folder, 'look.log'), said);
      if (!fs.existsSync(file)) return resolve({ error: `browser ${part} came to nothing: ${said.trim().slice(-600)}`, seen: [] });
      const seen = JSON.parse(fs.readFileSync(file, 'utf8'));
      for (const entry of seen) for (const still of entry.stills) still.file = path.join(within, still.file);
      resolve({ seen });
    });
    runs.add(at);
  });
}
