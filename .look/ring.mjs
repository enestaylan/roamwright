import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url),
  src = readFileSync(new URL('runtime/workers/worker-imports.js', root), 'utf8');
const NAMED = eval(src.match(/NAMED = (\/.*\/gm)/)[1]),
  g = new Map();
const deps = u => {
  if (!g.has(u)) {
    const t = readFileSync(fileURLToPath(u), 'utf8');
    g.set(
      u,
      [...t.matchAll(NAMED)]
        .map(m => [m[3], m[0].slice(-90)])
        .filter(([n]) => /^\.|^roamwright\//.test(n))
        .map(([n, l]) => [n[0] === '.' ? new URL(n, u).href : new URL(n.slice(11), root).href, l]),
    );
  }
  return g.get(u);
};
const state = new Map();
let rings = 0;
const walk = (u, path) => {
  if (state.get(u) === 2) return;
  if (state.get(u) === 1) {
    if (rings++ < 6)
      console.log(
        'RING',
        path
          .slice(path.findIndex(p => p[0] === u))
          .map(p => p[0].replace(root.href, '') + '   <' + p[1].trim() + '>')
          .join('\n   '),
      );
    return;
  }
  state.set(u, 1);
  for (const [d, l] of deps(u))
    if (existsSync(fileURLToPath(d))) walk(d, [...path, [d, l]]);
    else console.log('missing', d, l);
  state.set(u, 2);
};
walk(new URL(process.argv[2], root).href, [[new URL(process.argv[2], root).href, '']]);
console.log(process.argv[2], g.size, 'rings', rings);
