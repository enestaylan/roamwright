// Minimal dependency-free YAML parser and serializer for a world's tools (guards' results, kept baselines, configs).
// Supports comments, nested mappings, string/number/boolean/null scalars, string lists, and legacy JSON input fallback.
'use strict';

function parseScalar(raw) {
  const s = raw.trim();
  if (!s || s === 'null' || s === '~') return null;
  if (s === 'true') return true;
  if (s === 'false') return false;
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.startsWith('"') ? JSON.parse(s) : s.slice(1, -1).replace(/''/g, "'");
  }
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(s)) return Number(s);
  return s;
}

function stripComment(line) {
  let inSingle = false,
    inDouble = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '\\' && inDouble) {
      i++;
      continue;
    }
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (ch === '#' && !inSingle && !inDouble && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i).trimEnd();
    }
  }
  return line.trimEnd();
}

function splitKeyValue(s) {
  if (s.startsWith('"')) {
    let i = 1;
    while (i < s.length) {
      if (s[i] === '\\') {
        i += 2;
        continue;
      }
      if (s[i] === '"') break;
      i++;
    }
    const rest = s.slice(i + 1).trimStart();
    if (rest.startsWith(':')) return [JSON.parse(s.slice(0, i + 1)), rest.slice(1).trim()];
  } else if (s.startsWith("'")) {
    const end = s.indexOf("'", 1);
    if (
      end > 0 &&
      s
        .slice(end + 1)
        .trimStart()
        .startsWith(':')
    ) {
      return [
        s.slice(1, end),
        s
          .slice(end + 1)
          .trimStart()
          .slice(1)
          .trim(),
      ];
    }
  }
  const idx = s.indexOf(':');
  if (idx < 0) throw new Error('Invalid YAML line: ' + s);
  return [s.slice(0, idx).trim(), s.slice(idx + 1).trim()];
}

function parseYaml(text) {
  const trimmed = text.trim();
  if (!trimmed) return {};
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return JSON.parse(trimmed);
  const rows = [];
  for (const raw of text.split(/\r?\n/)) {
    const clean = stripComment(raw);
    if (!clean.trim()) continue;
    rows.push({ indent: clean.length - clean.trimStart().length, text: clean.trim() });
  }
  let pos = 0;
  function readBlock(baseIndent) {
    if (pos >= rows.length) return {};
    if (rows[pos].text.startsWith('- ')) {
      const arr = [];
      while (pos < rows.length && rows[pos].indent === baseIndent && rows[pos].text.startsWith('- ')) {
        arr.push(parseScalar(rows[pos].text.slice(2)));
        pos++;
      }
      return arr;
    }
    const obj = {};
    while (pos < rows.length && rows[pos].indent === baseIndent && !rows[pos].text.startsWith('- ')) {
      const [key, val] = splitKeyValue(rows[pos].text);
      pos++;
      if (val === '') {
        obj[key] = pos < rows.length && rows[pos].indent > baseIndent ? readBlock(rows[pos].indent) : {};
      } else if (val === '{}') {
        obj[key] = {};
      } else if (val === '[]') {
        obj[key] = [];
      } else {
        obj[key] = parseScalar(val);
      }
    }
    return obj;
  }
  return rows.length ? readBlock(rows[0].indent) : {};
}

function formatKey(key) {
  return /^[A-Za-z0-9_-]+$/.test(key) ? key : JSON.stringify(String(key));
}

function formatScalar(val) {
  if (val === null || val === undefined) return 'null';
  if (typeof val === 'boolean' || typeof val === 'number') return String(val);
  const s = String(val);
  if (
    !s ||
    /^(?:true|false|null|~|yes|no|on|off)$/i.test(s) ||
    /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(s) ||
    /[:#{}[\],&*?|<>=!%@`"'\\\n\r]/.test(s) ||
    /^\s|\s$/.test(s)
  ) {
    return JSON.stringify(s);
  }
  return s;
}

function stringifyYaml(value, indent = 0) {
  const pad = ' '.repeat(indent);
  if (Array.isArray(value)) {
    if (!value.length) return '[]\n';
    return value.map(item => `${pad}- ${formatScalar(item)}\n`).join('');
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value).filter(([, v]) => v !== undefined);
    if (!entries.length) return '{}\n';
    let out = '';
    for (const [k, v] of entries) {
      const fk = formatKey(k);
      if (Array.isArray(v)) {
        out += v.length ? `${pad}${fk}:\n${stringifyYaml(v, indent + 2)}` : `${pad}${fk}: []\n`;
      } else if (v && typeof v === 'object') {
        const sub = Object.entries(v).filter(([, sv]) => sv !== undefined);
        out += sub.length ? `${pad}${fk}:\n${stringifyYaml(v, indent + 2)}` : `${pad}${fk}: {}\n`;
      } else {
        out += `${pad}${fk}: ${formatScalar(v)}\n`;
      }
    }
    return out;
  }
  return `${pad}${formatScalar(value)}\n`;
}

module.exports = { parseYaml, stringifyYaml };
