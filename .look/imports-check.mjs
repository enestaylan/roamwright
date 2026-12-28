// every module of the example's worker prepared as the page does it: no ring, nothing left bare
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { workerImports } from '../runtime/workers/worker-imports.js';
const texts = [];
let n = 0;
globalThis.fetch = async u => {
  n++;
  const f = fileURLToPath(u);
  return { ok: existsSync(f), status: 404, text: async () => readFileSync(f, 'utf8') };
};
URL.createObjectURL = b => (texts.push(b), 'blob:' + texts.length);
const root = new URL('../', import.meta.url),
  w = process.argv[2] ?? 'examples/istanbul-1580/worker.js';
const t = setTimeout(() => {
  console.log('RING, prepared', texts.length, 'of', n);
}, 8000);
await workerImports(new URL(w, root), { three: 'http://three/', 'roamwright/': root });
clearTimeout(t);
console.log(w, 'modules', texts.length);
for (const b of texts)
  for (const l of (await b.text()).split('\n'))
    if (/^\s*(import|\} from|export .* from)\b.*['"][^'"]+['"]/.test(l) && !/blob:|http:\/\/three\//.test(l))
      console.log(' left:', l.slice(0, 120));
