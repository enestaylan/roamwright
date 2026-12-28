// Lays out the public site of the examples (`make-pages.mjs` says how each page is made), with their pictures and licences. Then every
// page there, the API reference's too, is given what a search engine and a shared link read (`public-pages.mjs`).
//   node scripts/stage-pages.mjs <site>
import { cpSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { copyLicences, makePages } from './named-make-pages.mjs';
import { walkFiles } from '../scripts/module-graph.mjs';
import { describeSite } from '../scripts/public-pages.mjs';
import { fetchPageDates } from '../scripts/sitemap.mjs';

// A page that is only for looking at one part while it is built says so itself (`noindex`), and stays at home.
const isBuildersOwn = html => /<meta\s+name="robots"\s+content="noindex/.test(html);

/**
 * Lays the site out.
 *
 * @param {string} root The engine's folder, its packages installed.
 * @param {string} site The folder to fill.
 * @returns {Promise<{ folder: string, files: string[] }>} The folder of what the pages load, named by its contents, and what is in it.
 */
export async function stagePages(root, site) {
  const examples = walkFiles(path.join(root, 'examples'))
      .filter(file => file.endsWith('.html') && !isBuildersOwn(readFileSync(file, 'utf8')))
      .map(file => path.relative(root, file).split(path.sep).join('/')),
    { folder, files, used } = await makePages({
      root,
      pages: ['index.html', ...examples],
      site,
      isOwn: file => file.startsWith('examples/'),
      banner: 'Roamwright, MIT licence: ../LICENSE. The packages in it: ../licenses/',
      compress: false, // the host of the pages compresses them itself
    });
  for (const name of ['docs', 'examples']) mkdirSync(path.join(site, name), { recursive: true });
  for (const name of ['LICENSE', 'licenses']) cpSync(path.join(root, name), path.join(site, name), { recursive: true });
  copyLicences(root, site, used);
  for (const name of readdirSync(path.join(root, 'docs')))
    if (name.endsWith('.jpg')) cpSync(path.join(root, 'docs', name), path.join(site, 'docs', name)); // the landing page's cards
  return { folder, files };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const site = process.argv[2];
  if (!site) throw new Error('usage: node scripts/stage-pages.mjs <site>');
  const { folder, files } = await stagePages(process.cwd(), site);
  console.log(`stage-pages: ${files.length} files that the pages load, in ${folder}`);
  const { homepage } = JSON.parse(readFileSync('package.json', 'utf8'));
  const found = describeSite(site, { address: homepage, previous: await fetchPageDates(homepage) });
  console.log(`stage-pages: ${found} pages in ${homepage}sitemap.xml`);
}
