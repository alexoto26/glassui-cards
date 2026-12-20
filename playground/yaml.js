// Small YAML helpers for the playground.
// toYaml writes the Home Assistant style YAML that you paste into a dashboard.
// fromYaml reads it back. It handles the block subset we emit (maps, lists, scalars).
// If a full YAML parser is loaded as window.jsyaml, that is used instead.

const RESERVED = /^(true|false|yes|no|on|off|null|~)$/i;
const NUMLIKE = /^[-+]?(\d|\.\d)/;
const KEY = /^("[^"]*"|'[^']*'|[^\s"'][^:]*?):(?:\s+(.*))?$/;

function scalar(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean' || typeof v === 'number') return String(v);
  const s = String(v);
  if (s === '' || RESERVED.test(s) || NUMLIKE.test(s) || /[:#\[\]{},&*!|>'"%@`]/.test(s) || /^\s|\s$/.test(s)) return JSON.stringify(s);
  return s;
}

export function toYaml(value, ind = 0) {
  const pad = ' '.repeat(ind);
  if (Array.isArray(value)) {
    if (!value.length) return pad + '[]';
    return value.map((item) => {
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const body = toYaml(item, ind + 2).split('\n');
        return pad + '- ' + body[0].trimStart() + (body.length > 1 ? '\n' + body.slice(1).join('\n') : '');
      }
      return pad + '- ' + scalar(item);
    }).join('\n');
  }
  if (value && typeof value === 'object') {
    const keys = Object.keys(value).filter((k) => value[k] !== undefined);
    if (!keys.length) return pad + '{}';
    return keys.map((k) => {
      const v = value[k];
      if (v && typeof v === 'object') {
        if (Array.isArray(v) && !v.length) return `${pad}${k}: []`;
        if (!Array.isArray(v) && !Object.keys(v).length) return `${pad}${k}: {}`;
        return `${pad}${k}:\n${toYaml(v, ind + 2)}`;
      }
      return `${pad}${k}: ${scalar(v)}`;
    }).join('\n');
  }
  return pad + scalar(value);
}

export function fromYaml(text) {
  const t = text.trim();
  if (!t) return {};
  if (t.startsWith('{') || t.startsWith('[')) return JSON.parse(t);
  if (window.jsyaml) return window.jsyaml.load(text);

  const lines = text.replace(/\t/g, '  ').split('\n').filter((l) => l.trim() && !l.trim().startsWith('#'));
  let i = 0;
  const ind = (l) => l.length - l.trimStart().length;
  const isItem = (l) => { const x = l.trim(); return x === '-' || x.startsWith('- '); };

  const sc = (s) => {
    s = s.trim();
    if (s === '' || s === '~' || s === 'null') return null;
    if (s === '[]') return [];
    if (s === '{}') return {};
    if (s[0] === '"') return JSON.parse(s);
    if (s[0] === "'") return s.slice(1, -1).replace(/''/g, "'");
    if (s === 'true') return true;
    if (s === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
    return s;
  };

  function block(n) {
    if (i >= lines.length) return null;
    if (isItem(lines[i])) {
      const arr = [];
      while (i < lines.length && ind(lines[i]) === n && isItem(lines[i])) {
        const rest = lines[i].trim().slice(1).trim();
        if (rest === '') {
          i++;
          arr.push(i < lines.length && ind(lines[i]) > n ? block(ind(lines[i])) : null);
        } else if (KEY.test(rest)) {
          lines[i] = ' '.repeat(n + 2) + rest; // re-read the first key as the start of a map
          arr.push(block(n + 2));
        } else {
          arr.push(sc(rest));
          i++;
        }
      }
      return arr;
    }
    const obj = {};
    while (i < lines.length && ind(lines[i]) === n && !isItem(lines[i])) {
      const m = lines[i].trim().match(KEY);
      if (!m) throw new Error(`Cannot read this line: ${lines[i].trim()}`);
      const key = m[1].replace(/^["']|["']$/g, '');
      const val = m[2];
      i++;
      if (val === undefined || val.trim() === '') {
        if (i < lines.length && ind(lines[i]) > n) obj[key] = block(ind(lines[i]));
        else if (i < lines.length && ind(lines[i]) === n && isItem(lines[i])) obj[key] = block(n);
        else obj[key] = null;
      } else {
        obj[key] = sc(val);
      }
    }
    return obj;
  }

  if (!lines.length) return {};
  i = 0;
  return block(ind(lines[0]));
}
