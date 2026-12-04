// Lesson 5 — scalar multiplication: k·G, the cycle it walks, and double-and-add.
import { h, clear, slider, shorten } from '../ui.js';
import { TOY, P256, mul, mulSteps, fmtPoint, toHex, bigToBytes, randomScalar, bitLength } from '../ecc.js';
import { finitePlot } from '../plot.js';
import { t, rich, fmt } from '../i18n.js';

const ORBIT = Array.from({ length: 18 }, (_, i) => ({ i: i + 1, P: mul(TOY, BigInt(i + 1), TOY.G) }));

export function mount(root) {
  const toy = h('div', {});
  const real = h('div', { hidden: true });
  const mode = h(
    'select',
    { 'aria-label': t('sm.mode') },
    h('option', { value: 'toy' }, t('sm.mode.toy')),
    h('option', { value: 'p256' }, t('sm.mode.p256')),
  );
  mode.addEventListener('change', () => {
    toy.hidden = mode.value !== 'toy';
    real.hidden = mode.value !== 'p256';
  });
  root.append(h('p', { class: 'hint' }, t('sm.hint')), h('div', { class: 'row' }, h('label', { class: 'field' }, t('sm.mode'), mode)), toy, real);
  mountToy(toy);
  mountReal(real);
}

function mountToy(box) {
  let k = 13;
  const kVal = h('code', {});
  const chart = h('div', { class: 'chart fieldchart' });
  const out = h('div', { class: 'calcbox' });
  const kIn = slider({ min: 1, max: 40, value: k, onInput: (v) => ((k = v), draw()), label: 'k' });
  box.append(h('div', { class: 'row' }, h('label', { class: 'field grow' }, 'k', kIn, kVal)), chart, out);

  function draw() {
    kVal.textContent = k;
    const { bits, steps, result } = mulSteps(TOY, BigInt(k), TOY.G);
    const marks = ORBIT.map(({ i, P }) => ({ P, cls: 'orb', label: String(i) }));
    marks.push({ P: result, cls: 'r' });
    clear(chart).append(finitePlot({ p: TOY.p, points: ORBIT.map((o) => o.P), marks, label: t('sm.aria') }));

    const dbl = steps.filter((s) => !s.first).length;
    const adds = steps.filter((s) => s.bit === '1' && !s.first).length;
    const rows = steps.map((s, idx) =>
      h('tr', {},
        h('td', {}, idx + 1),
        h('td', {}, h('code', {}, s.bit)),
        h('td', {}, s.first ? '–' : fmtPoint(s.doubled)),
        h('td', {}, s.bit === '1' && !s.first ? fmtPoint(s.added) : '–'),
        h('td', { class: idx === steps.length - 1 ? 'hit' : '' }, fmtPoint(s.point))),
    );
    clear(out).append(
      ...[
        h('p', {}, rich(t('sm.result'), { k, r: fmtPoint(result) })),
        k > 19 ? h('p', { class: 'muted small' }, rich(t('sm.wrap'), { k, m: k % 19 })) : null,
      ].filter(Boolean),
      h('p', {}, rich(t('sm.bits'), { k, b: bits })),
      h('table', { class: 'calc' },
        h('thead', {}, h('tr', {}, ['sm.col.n', 'sm.col.bit', 'sm.col.dbl', 'sm.col.add', 'sm.col.pt'].map((c) => h('th', {}, t(c))))),
        h('tbody', {}, rows)),
      h('p', {}, rich(t('sm.cost'), { k, dbl, add: adds })),
    );
  }
  draw();
}

function mountReal(box) {
  const input = h('input', { class: 'textin kinput', type: 'text', value: '', spellcheck: 'false', autocomplete: 'off', 'aria-label': 'k' });
  const out = h('div', { class: 'calcbox' });
  const rand = h('button', { class: 'btn', type: 'button' }, t('sm.p256.random'));
  const big = h('button', { class: 'btn ghost', type: 'button' }, t('sm.p256.nminus1'));
  const run = h('button', { class: 'btn primary', type: 'button' }, t('sm.p256.run'));

  input.value = randomScalar(P256.n).toString();
  rand.addEventListener('click', () => ((input.value = randomScalar(P256.n).toString()), compute()));
  big.addEventListener('click', () => ((input.value = (P256.n - 1n).toString()), compute()));
  run.addEventListener('click', compute);
  input.addEventListener('keydown', (e) => e.key === 'Enter' && compute());

  box.append(
    h('p', { class: 'muted small' }, t('sm.p256.note')),
    h('label', { class: 'field grow block' }, 'k =', input),
    h('div', { class: 'row' }, run, rand, big),
    out,
  );

  function compute() {
    const text = input.value.trim();
    if (!/^\d+$/.test(text) || BigInt(text) === 0n) {
      clear(out).append(h('p', { class: 'bad' }, t('sm.p256.bad')));
      return;
    }
    const k = BigInt(text);
    const start = performance.now();
    const R = mul(P256, k, P256.G);
    const ms = performance.now() - start;
    const bits = bitLength(k);
    const ones = k.toString(2).split('').filter((b) => b === '1').length;
    clear(out).append(
      h('p', {}, rich(t('sm.p256.bits'), { b: bits, dbl: bits - 1, add: ones - 1 })),
      ...(R === null
        ? [h('p', {}, rich(t('sm.p256.infinity')))]
        : [
            h('p', {}, t('sm.p256.x')), h('code', { class: 'wire' }, toHex(bigToBytes(R.x, 32))),
            h('p', {}, t('sm.p256.y')), h('code', { class: 'wire' }, toHex(bigToBytes(R.y, 32))),
          ]),
      h('p', { class: 'muted small' }, rich(t('sm.p256.time'), { ms: fmt(Math.max(1, Math.round(ms))), short: shorten(text, 12, 4) })),
      h('p', {}, rich(t('sm.p256.naive'))),
    );
  }
  compute();
}
