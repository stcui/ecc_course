// Lesson 2 — the same equation over a small finite field: a scatter of dots.
import { h, clear, slider } from '../ui.js';
import { enumerate, mod, rhs } from '../ecc.js';
import { finitePlot } from '../plot.js';
import { t, rich, fmt } from '../i18n.js';

const PRIMES = [7, 11, 13, 17, 19, 23, 29, 31];

export function mount(root) {
  const st = { p: 17, a: 2, b: 2, tx: 5, ty: 1 };
  const chart = h('div', { class: 'chart fieldchart' });
  const info = h('div', { class: 'calcbox' });
  const test = h('p', {});
  const aVal = h('code', {});
  const bVal = h('code', {});

  const pSel = h('select', { 'aria-label': t('fd.p') }, PRIMES.map((p) => h('option', { value: p, selected: p === st.p }, p)));
  const aIn = slider({ min: 0, max: st.p - 1, value: st.a, onInput: (v) => ((st.a = v), draw()), label: t('fd.a') });
  const bIn = slider({ min: 0, max: st.p - 1, value: st.b, onInput: (v) => ((st.b = v), draw()), label: t('fd.b') });
  const txIn = h('input', { class: 'numin', type: 'number', min: 0, value: st.tx, 'aria-label': 'x' });
  const tyIn = h('input', { class: 'numin', type: 'number', min: 0, value: st.ty, 'aria-label': 'y' });

  pSel.addEventListener('change', () => {
    st.p = Number(pSel.value);
    for (const input of [aIn, bIn]) input.max = st.p - 1;
    st.a = Math.min(st.a, st.p - 1);
    st.b = Math.min(st.b, st.p - 1);
    aIn.value = st.a;
    bIn.value = st.b;
    draw();
  });
  const readTest = () => {
    st.tx = Number(txIn.value) || 0;
    st.ty = Number(tyIn.value) || 0;
    drawTest();
  };
  txIn.addEventListener('input', readTest);
  tyIn.addEventListener('input', readTest);

  root.append(
    h('p', { class: 'hint' }, t('fd.hint')),
    h('div', { class: 'row' }, h('label', { class: 'field' }, t('fd.p'), pSel)),
    h('div', { class: 'row' }, h('label', { class: 'field grow' }, t('fd.a'), aIn, aVal)),
    h('div', { class: 'row' }, h('label', { class: 'field grow' }, t('fd.b'), bIn, bVal)),
    chart,
    info,
    h('div', { class: 'calcbox' }, h('div', { class: 'row' }, h('strong', {}, t('fd.test')), 'x =', txIn, 'y =', tyIn), test),
  );

  function curve() {
    return { p: BigInt(st.p), a: BigInt(st.a), b: BigInt(st.b) };
  }

  function drawTest() {
    const c = curve();
    const x = BigInt(Math.max(0, st.tx));
    const y = BigInt(Math.max(0, st.ty));
    const l = mod(y * y, c.p);
    const r = rhs(c, mod(x, c.p));
    clear(test).append(...rich(t(l === r ? 'fd.test.on' : 'fd.test.off'), { l, r, p: st.p }));
    test.className = l === r ? 'good' : 'bad';
  }

  function draw() {
    const { p, a, b } = st;
    aVal.textContent = a;
    bVal.textContent = b;
    const c = curve();
    const singular = mod(4n * c.a ** 3n + 27n * c.b ** 2n, c.p) === 0n;
    const points = enumerate(c);
    const n = points.length + 1;
    const slack = Math.floor(2 * Math.sqrt(p));
    clear(chart).append(finitePlot({ p, points, label: t('fd.aria') }));
    clear(info).append(
      h('p', { class: 'formula small' }, `y² ≡ x³ + ${a}x + ${b}  (mod ${p})`),
      singular
        ? h('p', { class: 'bad' }, rich(t('fd.singular')))
        : h('p', {}, rich(t('fd.count'), { n: fmt(n), m: fmt(points.length) })),
      h('p', { class: 'muted small' }, rich(t('fd.hasse'), { lo: p + 1 - slack, hi: p + 1 + slack })),
      h('p', { class: 'muted small' }, rich(t('fd.symm'), { p })),
    );
    drawTest();
  }

  draw();
}
