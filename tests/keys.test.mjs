// Every translation key referenced from the code or the HTML must exist in the
// English reference locale, so nothing renders as a raw key.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import en from '../public/js/locales/en.js';

const ROOT = new URL('../public/', import.meta.url).pathname;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const files = walk(ROOT).filter((f) => ['.js', '.html'].includes(extname(f)) && !f.includes('/locales/'));
const KEY_IN_STRING = /['"`]((?:meta|brand|side|lang|footer|hero|pipe|lesson|cg|qz|l\d+|cv|fd|ch|ad|sm|dl|dh|ds|nr)\.[A-Za-z0-9_.]+)['"`]/g;
const KEY_IN_ATTR = /data-i18n(?:-aria)?="([^"]+)"/g;

const used = new Map(); // key -> file
for (const file of files) {
  const src = readFileSync(file, 'utf8');
  for (const m of src.matchAll(KEY_IN_STRING)) used.set(m[1], file);
  for (const m of src.matchAll(KEY_IN_ATTR)) used.set(m[1], file);
}

const defined = (key) => key in en || `${key}.one` in en; // plural keys are stored as .one / .other

test('the scanner finds a meaningful number of keys', () => {
  assert.ok(used.size > 150, `only ${used.size} keys found`);
});

for (const [key, file] of used) {
  test(`key "${key}" exists in en (${file.replace(ROOT, '')})`, () => {
    assert.ok(defined(key), `missing key "${key}"`);
  });
}
