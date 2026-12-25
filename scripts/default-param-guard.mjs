/**
 * Refuses a build in which a function's default value would read the wrong variable in an older browser.
 * @module
 */

// Pre-Terser Rollup output guard against Terser's default-parameter scoping bug.
//
// Terser merges a function's default-parameter scope with its function-body scope, so when a default parameter
// references an outer binding (for example an imported `materials` object) whose name matches a function-body
// declaration (`let`/`const`/`class`/`function` directly in the body, or a hoisted `var`), Terser binds the default
// parameter to the inner declaration instead of the outer one and mangles them together—silently redirecting the
// default parameter to an unrelated outer binding or throwing a ReferenceError at runtime.
//
// Passing `minify: false` to esbuild before Rollup prevents esbuild's 1-letter minifier from creating accidental
// collisions, and this guard catches any remaining collision (from Rollup chunk naming or source code) before Terser
// runs.

function bindPattern(pattern, target) {
  if (!pattern) return;
  if (pattern.type === 'Identifier') target.add(pattern.name);
  else if (pattern.type === 'ArrayPattern') pattern.elements.forEach(el => bindPattern(el, target));
  else if (pattern.type === 'ObjectPattern') pattern.properties.forEach(prop => bindPattern(prop.value || prop.argument, target));
  else if (pattern.type === 'RestElement') bindPattern(pattern.argument, target);
  else if (pattern.type === 'AssignmentPattern') bindPattern(pattern.left, target);
}

function isFunction(node) {
  return node && (node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression' || node.type === 'ArrowFunctionExpression');
}

// Collects declarations that Terser merges with the function's parameter scope:
// direct body statements (`let`, `const`, `var`, `function`, `class`) plus hoisted `var` in nested blocks.
function collectBodyDeclarations(body, target) {
  for (const stmt of body.body) {
    if (stmt.type === 'VariableDeclaration') {
      for (const decl of stmt.declarations) bindPattern(decl.id, target);
    } else if ((stmt.type === 'FunctionDeclaration' || stmt.type === 'ClassDeclaration') && stmt.id) {
      target.add(stmt.id.name);
    }
  }
  const walkHoisted = node => {
    if (!node || typeof node !== 'object' || isFunction(node)) return;
    if (node.type === 'VariableDeclaration' && node.kind === 'var') {
      for (const decl of node.declarations) bindPattern(decl.id, target);
    }
    for (const key of Object.keys(node)) {
      const value = node[key];
      if (Array.isArray(value)) value.forEach(walkHoisted);
      else if (value && typeof value.type === 'string') walkHoisted(value);
    }
  };
  body.body.forEach(walkHoisted);
}

// Collects free identifier references inside a default-parameter initializer expression.
function collectFreeRefs(node, bound, target) {
  if (!node || typeof node !== 'object') return;
  if (node.type === 'Identifier') {
    if (!bound.has(node.name)) target.add(node.name);
    return;
  }
  if (node.type === 'MemberExpression') {
    collectFreeRefs(node.object, bound, target);
    if (node.computed) collectFreeRefs(node.property, bound, target);
    return;
  }
  if (node.type === 'Property') {
    if (node.computed) collectFreeRefs(node.key, bound, target);
    collectFreeRefs(node.value, bound, target);
    return;
  }
  if (node.type === 'LabeledStatement') {
    collectFreeRefs(node.body, bound, target);
    return;
  }
  if (node.type === 'BreakStatement' || node.type === 'ContinueStatement') return;
  if (isFunction(node)) {
    const inner = new Set(bound);
    if (node.id) inner.add(node.id.name);
    for (const param of node.params) {
      if (param.type === 'AssignmentPattern') collectFreeRefs(param.right, inner, target);
      bindPattern(param, inner);
    }
    if (node.body.type === 'BlockStatement') collectBodyDeclarations(node.body, inner);
    collectFreeRefs(node.body, inner, target);
    return;
  }
  for (const key of Object.keys(node)) {
    const value = node[key];
    if (Array.isArray(value)) value.forEach(child => collectFreeRefs(child, bound, target));
    else if (value && typeof value.type === 'string') collectFreeRefs(value, bound, target);
  }
}

/**
 * Finds functions whose default-parameter initializers reference an outer identifier that is also declared in the
 * function's own body scope—a pattern that Terser mis-scopes during minification.
 *
 * @param {object} ast ESTree program AST (as returned by Rollup's `this.parse` or Acorn's `parse`).
 * @returns {Array<{ fn: string, name: string }>} Every colliding function name and identifier found in `ast`.
 */
export function findDefaultParamShadows(ast) {
  const hits = [];
  const walk = node => {
    if (!node || typeof node !== 'object') return;
    if (isFunction(node) && node.body?.type === 'BlockStatement' && node.params.some(p => p.type === 'AssignmentPattern')) {
      const paramNames = new Set();
      const paramRefs = new Set();
      for (const param of node.params) {
        if (param.type === 'AssignmentPattern') collectFreeRefs(param.right, paramNames, paramRefs);
        bindPattern(param, paramNames);
      }
      if (paramRefs.size) {
        const bodyDecls = new Set();
        collectBodyDeclarations(node.body, bodyDecls);
        const fn = node.id?.name || '(anonymous)';
        for (const name of paramRefs) {
          if (bodyDecls.has(name)) hits.push({ fn, name });
        }
      }
    }
    for (const key of Object.keys(node)) {
      const value = node[key];
      if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value.type === 'string') walk(value);
    }
  };
  walk(ast);
  return hits;
}

/**
 * Rollup output plugin placed before Terser that refuses any chunk where a default parameter references an outer
 * identifier shadowed by a function-body declaration.
 *
 * @returns {{ name: string, renderChunk: (code: string, chunk: { fileName: string }) => null }} Rollup output plugin.
 */
export function guardDefaultParamScope() {
  return {
    name: 'guard-default-param-scope',
    renderChunk(code, chunk) {
      const hits = findDefaultParamShadows(this.parse(code));
      if (!hits.length) return null;
      const details = hits.map(({ fn, name }) => `${fn} (identifier "${name}")`).join(', ');
      throw new Error(
        `Default-parameter scope collision in ${chunk.fileName}: ${details}. ` +
          'Terser mis-scopes default parameters that share a name with a function-body declaration.',
      );
    },
  };
}
