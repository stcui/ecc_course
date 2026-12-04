// Lesson 1 — what an elliptic curve looks like over the real numbers.
import { h, clear, slider, MINUS } from '../ui.js';
import { realPlot, curvePaths, realDot, realLine, s } from '../plot.js';
import { t, rich } from '../i18n.js';

const PRESETS = [
  { key: 'cv.preset.btc', a: 0, b: 70 },
  { key: 'cv.preset.nist', a: -30, b: 30 },
  { key: 'cv.preset.two', a: -30, b: 10 },
  { key: 'cv.preset.sing', a: -30, b: 20 },
];

const tenths = (n) => (n / 10).toFixed(1).replace('-', MINUS);
const term = (n, v) => (n === 0 ? '' : ` ${n < 0 ? MINUS : '+'} ${Math.abs(n / 10).toFixed(1)}${v}`);

export function mount(root) {
  const st = { a: -30, b: 30, x: 1.5 };
  const chart = h('div', { class: 'chart' });
  const info = h('div', { class: 'calcbox' });
  const aVal = h('code', {});
  const bVal = h('code', {});
  const xVal = h('code', {});

  const aIn = slider({ min: -50, max: 30, value: st.a, onInput: (v) => ((st.a = v), draw()), label: t('cv.a') });
  const bIn = slider({ min: -50, max: 80, value: st.b, onInput: (v) => ((st.b = v), draw()), label: t('cv.b') });
  const xIn = slider({ min: -35, max: 55, value: st.x * 10, onInput: (v) => ((st.x = v / 10), draw()), label: t('cv.x') });

  const chips = h(
    'div',
    { class: 'chips row' },
    PRESETS.map((p) =>
      h('button', {
        class: 'chip',
        type: 'button',
        onclick: () => {
          st.a = p.a;
          st.b = p.b;
          aIn.value = p.a;
          bIn.value = p.b;
          draw();
        },
      }, t(p.key)),
    ),
  );

  root.append(
    h('p', { class: 'hint' }, t('cv.hint')),
    chips,
    h('div', { class: 'row' }, h('label', { class: 'field grow' }, t('cv.a'), aIn, aVal)),
    h('div', { class: 'row' }, h('label', { class: 'field grow' }, t('cv.b'), bIn, bVal)),
    h('div', { class: 'row' }, h('label', { class: 'field grow' }, t('cv.x'), xIn, xVal)),
    chart,
    info,
  );

  function draw() {
    const { a, b, x } = st;
    const A = a / 10;
    const B = b / 10;
    aVal.textContent = tenths(a);
    bVal.textContent = tenths(b);
    xVal.textContent = x.toFixed(1).replace('-', MINUS);

    const disc10 = 4 * a ** 3 + 270 * b ** 2; // 1000 · (4a³ + 27b²), exact in integers
    const singular = disc10 === 0;
    const plot = realPlot({ label: t('cv.aria') });
    for (const d of curvePaths(A, B, plot)) plot.root.append(s('path', { class: singular ? 'crv sing' : 'crv', d }));

    const f = x ** 3 + A * x + B;
    const lines = [
      h('p', { class: 'formula small' }, `y² = x³${term(a, 'x')}${term(b, '')}`),
      h('p', {}, rich(t('cv.disc'), { d: (disc10 / 1000).toFixed(2).replace('-', MINUS) })),
    ];
    if (singular) {
      lines.push(h('p', { class: 'bad' }, rich(t('cv.singular'))));
    } else {
      lines.push(h('p', {}, rich(t(disc10 < 0 ? 'cv.shapeTwo' : 'cv.shapeOne'))));
      if (f >= 0) {
        const y = Math.sqrt(f);
        plot.root.append(realLine(plot, { x, y: 0 }, null, 'mirror'));
        plot.root.append(realDot(plot, { x, y }, 'a', 'P'), realDot(plot, { x, y: -y }, 'b', MINUS + 'P'));
        const fx = x.toFixed(1).replace('-', MINUS);
        const fy = y.toFixed(2);
        lines.push(h('p', {}, rich(t('cv.mirror'), { x: fx, y: fy })));
      } else {
        lines.push(h('p', { class: 'muted' }, rich(t('cv.noPoint'), { x: x.toFixed(1).replace('-', MINUS) })));
      }
    }
    clear(chart).append(plot.root);
    clear(info).append(...lines);
  }

  draw();
}
