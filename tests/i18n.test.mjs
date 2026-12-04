import test from 'node:test';
import assert from 'node:assert/strict';
import en from '../public/js/locales/en.js';
import zh from '../public/js/locales/zh.js';
import hi from '../public/js/locales/hi.js';
import es from '../public/js/locales/es.js';
import fr from '../public/js/locales/fr.js';

const LOCALES = { zh, hi, es, fr };
const params = (v) => (typeof v === 'string' ? [...v.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',') : '');
const marks = (v) => (typeof v === 'string' ? (v.match(/\*\*/g) || []).length % 2 : 0);

for (const [code, dict] of Object.entries(LOCALES)) {
  test(`${code}: same keys as English`, () => {
    const missing = Object.keys(en).filter((k) => !(k in dict));
    const extra = Object.keys(dict).filter((k) => !(k in en));
    assert.deepEqual(missing, [], `missing keys in ${code}`);
    assert.deepEqual(extra, [], `unknown keys in ${code}`);
  });

  test(`${code}: placeholders and structure match English`, () => {
    for (const [k, v] of Object.entries(en)) {
      const w = dict[k];
      assert.equal(typeof w, typeof v, `${code}:${k} type`);
      if (Array.isArray(v)) {
        assert.equal(w.length, v.length, `${code}:${k} option count`);
      } else {
        assert.equal(params(w), params(v), `${code}:${k} placeholders`);
        assert.equal(marks(w), 0, `${code}:${k} unbalanced **`);
        assert.ok(w.trim().length > 0, `${code}:${k} empty`);
      }
    }
  });
}

test('every quiz has an answer index inside its options', async () => {
  const { ANSWERS } = await import('../public/js/quizzes.js');
  for (const [lesson, answers] of Object.entries(ANSWERS)) {
    answers.forEach((a, i) => {
      assert.ok(en[`quiz.${lesson}.${i}.q`], `question text for ${lesson}.${i}`);
      assert.ok(a >= 0 && a < en[`quiz.${lesson}.${i}.o`].length, `answer in range for ${lesson}.${i}`);
    });
  }
});
