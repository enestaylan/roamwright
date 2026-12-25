// Shared import-graph walker, recursive file walkers, AST traversal, and validated plain-data
// literal serialization for the Roamwright build and verification chain.
import { readdirSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

/**
 * Walks an import adjacency graph starting from `roots` and returns all reachable module ids
 * in deterministic discovery order. Supports both `Map<id, imports[]>` (esbuild inputs) and
 * plain objects `{ [id]: { imports: [...] } }` (esbuild outputs).
 *
 * @param {Map<string, Array<{ path: string, kind?: string, external?: boolean }>> | Record<string, { imports?: Array<{ path: string, kind?: string, external?: boolean }> }>} graph
 * @param {Iterable<string>} roots Starting node ids.
 * @param {object} [options]
 * @param {string[] | Set<string> | null} [options.kinds=null] Restrict traversal to these import kinds (e.g. `['import-statement']`).
 * @param {boolean} [options.includeExternal=false] Follow edges marked `external: true`.
 * @param {(path: string) => string} [options.resolvePath] Normalizes each dependency path before lookup.
 * @returns {Set<string>} Reachable node ids (insertion-ordered).
 */
export function walkReach(graph, roots, { kinds = null, includeExternal = false, resolvePath = p => p } = {}) {
  const kindSet = kinds ? (kinds instanceof Set ? kinds : new Set(kinds)) : null;
  const isMap = graph instanceof Map;
  const seen = new Set();
  const stack = [...roots];
  while (stack.length) {
    const id = stack.pop();
    if (seen.has(id)) continue;
    const entry = isMap ? graph.get(id) : graph[id];
    if (!entry) continue;
    seen.add(id);
    const edges = Array.isArray(entry) ? entry : (entry.imports ?? []);
    for (const edge of edges) {
      if (!includeExternal && edge.external) continue;
      if (kindSet && !kindSet.has(edge.kind)) continue;
      stack.push(resolvePath(edge.path));
    }
  }
  return seen;
}

/**
 * Recursively lists every file path under `root` in lexicographical order.
 *
 * @param {string} root Directory to walk.
 * @returns {string[]}
 */
export function walkFiles(root) {
  const out = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const full = join(root, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out.sort();
}

/**
 * Async variant of `walkFiles`, returning every file path under `root`.
 *
 * @param {string} root Directory to walk.
 * @returns {Promise<string[]>}
 */
export async function walkFilesAsync(root) {
  const out = [];
  for (const entry of await readdir(root, { withFileTypes: true })) {
    const full = join(root, entry.name);
    if (entry.isDirectory()) out.push(...(await walkFilesAsync(full)));
    else out.push(full);
  }
  return out;
}

/**
 * Yields every ESTree AST node beneath `node` in pre-order.
 *
 * @param {object} node Root AST node.
 * @returns {Generator<object>}
 */
export function* walkAstNodes(node) {
  yield node;
  for (const child of Object.values(node)) {
    if (Array.isArray(child)) {
      for (const item of child) if (item?.type) yield* walkAstNodes(item);
    } else if (child?.type) yield* walkAstNodes(child);
  }
}

function serializeLiteral(value, where) {
  if (value === undefined) return 'undefined';
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error(`${where} is ${value}`);
    return Object.is(value, -0) ? '-0' : String(value);
  }
  if (Array.isArray(value)) return '[' + Array.from(value, (v, i) => serializeLiteral(v, `${where}[${i}]`)).join(',') + ']';
  if (typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    return (
      '{' +
      Object.entries(value)
        .map(([k, v]) => `${JSON.stringify(k)}:${serializeLiteral(v, `${where}.${k}`)}`)
        .join(',') +
      '}'
    );
  }
  throw new Error(`${where} is a ${typeof value === 'object' ? value.constructor?.name : typeof value}, not plain data`);
}

/**
 * Serializes plain data (objects, arrays, strings, finite numbers including `-0`, booleans, `null`,
 * and `undefined`) as JavaScript source and verifies round-trip equality.
 *
 * @param {unknown} value Plain data value to serialize.
 * @param {string} where Context label included in error messages.
 * @returns {string} JavaScript literal source.
 */
export function checkedLiteral(value, where) {
  const text = serializeLiteral(value, where);
  if (!isDeepStrictEqual(new Function(`return ${text}`)(), value)) {
    throw new Error(`${where} does not come out as it went in`);
  }
  return text;
}
