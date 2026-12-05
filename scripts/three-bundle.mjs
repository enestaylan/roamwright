// Discover Three.js bindings across page, worker and lazy chunks before assigning the shared vendor URL.
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Keep namespaces inside Rollup's original ESM graph. Once lowered to a plain object,
// an absent member is just an undefined property and the linker can no longer diagnose it.
async function usedThreeExports(rollup, { entryPoints, plugins = [] }, resolveModule, available) {
  const bindings = 'three-public-bindings';
  const bundle = await rollup({
    input: entryPoints.map(entry => resolve(entry)),
    external: [bindings],
    onwarn(warning, warn) {
      if (warning.code === 'MISSING_EXPORT' || warning.code === 'UNRESOLVED_IMPORT') throw new Error(warning.message);
      // The final link reports cycles. They do not affect this pass's list of imported bindings.
      if (warning.code !== 'UNUSED_EXTERNAL_IMPORT' && warning.code !== 'CIRCULAR_DEPENDENCY') warn(warning);
    },
    plugins: [
      ...plugins,
      {
        name: 'trace-three',
        resolveId(id) {
          if (id === 'three') return id;
          // Three's package marks its add-ons side-effect free. Unused add-ons reached through
          // an engine barrel must not keep their module-level scratch objects in the vendor.
          if (id.startsWith('three/addons/')) return { id: resolveModule(id), moduleSideEffects: false };
          if (!id.startsWith('.') && !isAbsolute(id)) return resolveModule(id);
          return null;
        },
        load(id) {
          return id === 'three' ? `export { ${available.join(',')} } from "${bindings}";` : null;
        },
      },
    ],
  });
  try {
    const { output } = await bundle.generate({ format: 'esm' });
    const used = new Set(output.flatMap(chunk => chunk.importedBindings[bindings] ?? []));
    if (used.size === available.length || used.has('*')) {
      throw new Error(`All ${available.length} Three.js exports are reachable. Name the members used by computed or escaped namespaces.`);
    }
    return [...used].sort();
  } finally {
    await bundle.close();
  }
}

/** Builds the world's shared, content-addressed ESM vendor from the bindings its entries reach. */
export async function buildThreeSubset(esbuild, rollup, options, resolveModule, directory = 'vendor/three') {
  const entry = join(dirname(resolveModule('three')), 'three.module.js');
  const available = Object.keys(await import(pathToFileURL(entry)));
  const names = await usedThreeExports(rollup, options, resolveModule, available);
  const { outputFiles } = await esbuild.build({
    stdin: { contents: `export { ${names.join(', ')} } from './three.module.js';`, resolveDir: dirname(entry) },
    bundle: true,
    format: 'esm',
    target: options.target,
    treeShaking: true,
    minify: true,
    legalComments: 'none',
    write: false,
  });
  const bytes = outputFiles[0].contents;
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
  const file = `three-${hash}.min.js`;
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, file), bytes);
  for (const old of readdirSync(directory)) {
    if (old !== file && /^three-[0-9a-f]{16}\.min\.js$/.test(old)) rmSync(join(directory, old));
  }
  return { file, names };
}
