/**
 * Which plants a module's code names where it plants: what `plant(name, tone, matrix)` of a plant list, and the stands and beds that take
 * lists of names, are given. A name no grower knows fails only when the place that has it is raised, which no unit test may do; read from
 * the source, every one is seen. What a call takes from outside its module is not told here.
 * @module
 */

const LISTS = { standShrubs: 1, shrubStand: 0, growShrubs: 0, modelsOf: 0 }, // which argument of these holds a list of names
  DEEP = 8;

const isNode = value => value !== null && typeof value === 'object' && typeof value.type === 'string';

function walk(node, visit) {
  visit(node);
  for (const value of Object.values(node))
    if (Array.isArray(value)) value.forEach(one => isNode(one) && walk(one, visit));
    else if (isNode(value)) walk(value, visit);
}

/**
 * Reads the plants' names out of a module.
 * @param {string} source - The module's text.
 * @param {(source: string, options: object) => object} parse - Acorn's.
 * @returns {{ name: string, line: number }[]} Each name and the line it is planted at.
 */
export function plantedNames(source, parse) {
  const tree = parse(source, { ecmaVersion: 'latest', sourceType: 'module', locations: true }),
    held = new Map(), // what each name of the module's own holds
    found = [];
  walk(tree, node => {
    if (node.type !== 'VariableDeclarator' || node.id.type !== 'Identifier' || !node.init) return;
    if (!held.has(node.id.name)) held.set(node.id.name, []);
    held.get(node.id.name).push(node.init);
  });

  // The object a node is, as far as the module says.
  function objectsOf(node, deep) {
    if (deep > DEEP) return [];
    if (node.type === 'ObjectExpression') return [node];
    if (node.type === 'Identifier') return (held.get(node.name) ?? []).flatMap(init => objectsOf(init, deep + 1));
    if (node.type === 'CallExpression') return node.arguments.flatMap(one => objectsOf(one, deep + 1)); // Object.freeze
    if (node.type === 'MemberExpression' && !node.computed)
      return propertiesOf(node, deep + 1).flatMap(value => objectsOf(value, deep + 1));
    return [];
  }
  const propertiesOf = (node, deep) =>
    objectsOf(node.object, deep).flatMap(({ properties }) =>
      properties.filter(one => one.type === 'Property' && (one.key.name ?? one.key.value) === node.property.name).map(one => one.value),
    );
  function namesOf(node, deep = 0) {
    if (!node || deep > DEEP) return [];
    const next = one => namesOf(one, deep + 1);
    switch (node.type) {
      case 'Literal':
        return typeof node.value === 'string' ? [node.value] : [];
      case 'ConditionalExpression':
        return [node.consequent, node.alternate].flatMap(next);
      case 'LogicalExpression':
        return [node.left, node.right].flatMap(next);
      case 'ArrayExpression':
        return node.elements.flatMap(next);
      case 'SpreadElement':
        return next(node.argument);
      case 'CallExpression': // one picked from a list
        return node.arguments.flatMap(next);
      case 'Identifier':
        return (held.get(node.name) ?? []).flatMap(next);
      case 'MemberExpression':
        return node.computed ? next(node.object) : propertiesOf(node, deep).flatMap(next);
      default:
        return [];
    }
  }

  const told = (node, line) => found.push(...[...new Set(namesOf(node))].map(name => ({ name, line })));
  walk(tree, node => {
    if (node.type !== 'CallExpression') return;
    const called = node.callee.type === 'MemberExpression' ? node.callee.property.name : node.callee.name,
      { line } = node.loc.start;
    if (called === 'plant' && node.arguments.length > 2) told(node.arguments[0], line);
    if (called in LISTS) told(node.arguments[LISTS[called]], line);
    if (called === 'standRows')
      walk(node, one => one.type === 'Property' && one.key.name === 'names' && told(one.value, one.loc.start.line));
  });
  return found;
}
