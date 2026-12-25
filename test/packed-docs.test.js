/** The package's own pages: every link in them leads to a file that is packed too, and to a heading that is there. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url)),
  read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'),
  listed = JSON.parse(
    execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: root, encoding: 'utf8', stdio: 'pipe' }),
  ),
  [{ files }] = Array.isArray(listed) ? listed : Object.values(listed), // by the package's name, in the newer npm
  packed = new Set(files.map(({ path }) => path)),
  folders = new Set([...packed].map(path => posix.dirname(path)));

const textOf = page =>
  read(page)
    .replace(/^```[\s\S]*?^```$/gm, '')
    .replace(/`[^`\n]*`/g, '');
const linksOf = text => [...text.matchAll(/\]\(([^)\s]+)\)|(?:src|href)="([^"]+)"/g)].map(([, a, b]) => a ?? b);
const anchorsOf = page =>
  [...read(page).matchAll(/^#+ (.+)$/gm)].map(([, heading]) =>
    heading
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, '')
      .replaceAll(' ', '-'),
  );

test('no link of a packed page is dead', () => {
  const dead = [];
  for (const page of [...packed].filter(path => path.endsWith('.md')))
    for (const link of linksOf(textOf(page))) {
      if (/^[a-z]+:/.test(link)) continue; // out into the net
      const [path, anchor] = link.split('#'),
        to = path ? posix.join(posix.dirname(page), decodeURI(path)).replace(/\/$/, '') : page;
      if (!packed.has(to) && !folders.has(to)) dead.push(`${page}: ${link}`);
      else if (anchor && to.endsWith('.md') && !anchorsOf(to).includes(anchor)) dead.push(`${page}: ${link} (no such heading)`);
    }
  assert.deepEqual(dead, []);
});
