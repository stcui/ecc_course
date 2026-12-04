// Lesson 3 — adding points geometrically: chord, tangent and the mirror trick (real numbers).
import { h, clear, slider, MINUS } from '../ui.js';
import { realPlot, curvePaths, realDot, realLine, s } from '../plot.js';
import { realAdd } from '../ecc.js';
import { t, rich } from '../i18n.js';

const A = -3;
const B = 5;
const f = (x) => x ** 3 + A * x + B;
const fmt2 = (n) => n.toFixed(2).replace('-', MINUS);

export function mount(root) {
  const st = { xp: -1.5, sp: 1, xq: 1, sq: -1, dbl: false };
  const chart = h('div', { class: 'chart' });
  const info = h('div', { class: 'calcbox' });
  const pVal = h('code', {});
  const qVal = h('code', {});

  const mk = (key, label) => slider({ min: -22, max: 20, value: st[key] * 10, onInput: (v) => ((st[key] = v / 10), draw()), label });
  const xpIn = mk('xp', t('ch.xp'));
  const xqIn = mk('xq', t('ch.xq'));
  const sign = (key) =>
    h('button', { class: 'btn ghost', type: 'button', onclick: () => ((st[key] = -st[key]), draw()) }, t('ch.flip'));
  const dblIn = h('input', { type: 'checkbox' });
  dblIn.addEventListener('change', () => ((st.dbl = dblIn.checked), draw()));

  root.append(
    h('p', { class: 'hint' }, t('ch.hint')),
    h('div', { class: 'row' }, h('label', { class: 'field grow' }, t('ch.xp'), xpIn, pVal), sign('sp')),
    h('div', { class: 'row' }, h('label', { class: 'field grow' }, t('ch.xq'), xqIn, qVal), sign('sq')),
    h('label', { class: 'field' }, dblIn, t('ch.double')),
    chart,
    info,
  );

  function draw() {
    const P = { x: st.xp, y: st.sp * Math.sqrt(f(st.xp)) };
    const Q = st.dbl ? P : { x: st.xq, y: st.sq * Math.sqrt(f(st.xq)) };
    xqIn.disabled = st.dbl;
    pVal.textContent = `(${fmt2(P.x)}, ${fmt2(P.y)})`;
    qVal.textContent = `(${fmt2(Q.x)}, ${fmt2(Q.y)})`;

    const plot = realPlot({ label: t('ch.aria') });
    for (const d of curvePaths(A, B, plot)) plot.root.append(s('path', { class: 'crv', d }));
    const res = realAdd(A, P, Q);
    const lines = [];

    if (res.kind === 'inverse') {
      plot.root.append(realLine(plot, P, null, 'chordline'));
      plot.root.append(realDot(plot, P, 'a', 'P'), realDot(plot, Q, 'b', 'Q'));
      lines.push(h('p', {}, rich(t('ch.inverse'))));
    } else {
      const third = { x: res.x3, y: res.lam * (res.x3 - P.x) + P.y };
      const R = { x: res.x3, y: res.y3 };
      plot.root.append(realLine(plot, P, res.lam, 'chordline'));
      plot.root.append(realLine(plot, R, null, 'mirror'));
      plot.root.append(realDot(plot, third, 'c', MINUS + 'R'), realDot(plot, R, 'r', 'R'));
      plot.root.append(realDot(plot, P, 'a', st.dbl ? 'P = Q' : 'P'));
      if (!st.dbl) plot.root.append(realDot(plot, Q, 'b', 'Q'));
      lines.push(
        h('p', {}, rich(t(st.dbl ? 'ch.double.text' : 'ch.add.text'), { lam: fmt2(res.lam), tx: fmt2(third.x), ty: fmt2(third.y) })),
        h('p', {}, rich(t('ch.result'), { rx: fmt2(R.x), ry: fmt2(R.y) })),
      );
    }
    clear(chart).append(plot.root);
    clear(info).append(
      h('div', { class: 'legend' },
        h('span', {}, h('i', { class: 'sw pa' }), 'P'),
        h('span', {}, h('i', { class: 'sw pb' }), 'Q'),
        h('span', {}, h('i', { class: 'sw pc' }), t('ch.third')),
        h('span', {}, h('i', { class: 'sw pr' }), t('ch.sum'))),
      ...lines,
    );
  }

  draw();
}
