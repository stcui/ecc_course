// Lesson 4 — exact point addition and doubling on y² = x³ + 2x + 2 over F17.
import { h, clear } from '../ui.js';
import { TOY, enumerate, add, explainAdd, onCurve, fmtPoint, same, mod } from '../ecc.js';
import { finitePlot } from '../plot.js';
import { t, rich } from '../i18n.js';

const POINTS = [null, ...enumerate(TOY)];
const P_MOD = Number(TOY.p);

export function mount(root) {
  const st = { i: POINTS.findIndex((P) => P && P.x === 5n && P.y === 1n), j: POINTS.findIndex((P) => P && P.x === 10n && P.y === 6n) };
  const chart = h('div', { class: 'chart fieldchart' });
  const steps = h('div', { class: 'calcbox' });
  const assoc = h('div', { class: 'calcbox' });

  const select = (key, label) => {
    const sel = h('select', { 'aria-label': label }, POINTS.map((P, idx) => h('option', { value: idx, selected: idx === st[key] }, fmtPoint(P))));
    sel.addEventListener('change', () => ((st[key] = Number(sel.value)), draw()));
    return h('label', { class: 'field' }, label, sel);
  };

  const sameBtn = h('button', { class: 'btn ghost', type: 'button', onclick: () => ((st.j = st.i), rebuild()) }, t('ad.same'));
  const invBtn = h('button', { class: 'btn ghost', type: 'button', onclick: () => ((st.j = POINTS.findIndex((P) => same(P, negP(POINTS[st.i])))), rebuild()) }, t('ad.inverse'));
  const controls = h('div', { class: 'row' });

  function negP(P) {
    return P === null ? null : { x: P.x, y: mod(-P.y, TOY.p) };
  }

  function rebuild() {
    clear(controls).append(select('i', 'P'), select('j', 'Q'), sameBtn, invBtn);
    draw();
  }

  const assocBtn = h('button', { class: 'btn', type: 'button', onclick: runAssoc }, t('ad.assoc.btn'));
  assoc.append(h('div', { class: 'row' }, assocBtn), h('div', { class: 'assocout' }));

  root.append(h('p', { class: 'hint' }, t('ad.hint')), controls, chart, steps, h('h4', {}, t('ad.assoc.title')), assoc);

  function runAssoc() {
    const pick = () => POINTS[Math.floor(Math.random() * POINTS.length)];
    const [a, b, c] = [pick(), pick(), pick()];
    const left = add(TOY, add(TOY, a, b), c);
    const right = add(TOY, a, add(TOY, b, c));
    const out = assoc.querySelector('.assocout');
    clear(out).append(
      h('p', {}, rich(t('ad.assoc.left'), { a: fmtPoint(a), b: fmtPoint(b), c: fmtPoint(c), r: fmtPoint(left) })),
      h('p', {}, rich(t('ad.assoc.right'), { a: fmtPoint(a), b: fmtPoint(b), c: fmtPoint(c), r: fmtPoint(right) })),
      h('p', { class: same(left, right) ? 'good' : 'bad' }, t(same(left, right) ? 'ad.assoc.same' : 'ad.assoc.diff')),
    );
  }

  function draw() {
    const P = POINTS[st.i];
    const Q = POINTS[st.j];
    const e = explainAdd(TOY, P, Q);
    const R = e.R;
    clear(chart).append(
      finitePlot({
        p: P_MOD,
        points: POINTS.filter(Boolean),
        marks: [
          { P: R, cls: 'r', label: 'R' },
          { P, cls: 'a', label: 'P' },
          { P: Q, cls: 'b', label: 'Q' },
        ],
        label: t('ad.aria'),
      }),
    );
    const prm = { p: TOY.p, x1: P?.x, y1: P?.y, x2: Q?.x, y2: Q?.y, num: e.num, den: e.den, inv: e.inv, lam: e.lam, x3: e.x3, y3: e.y3 };
    const lines = [h('p', { class: 'formula small' }, `P = ${fmtPoint(P)},  Q = ${fmtPoint(Q)}`)];
    if (e.kind === 'idLeft') lines.push(h('p', {}, rich(t('ad.step.idL'))));
    else if (e.kind === 'idRight') lines.push(h('p', {}, rich(t('ad.step.idR'))));
    else if (e.kind === 'inverse') lines.push(h('p', {}, rich(t('ad.step.inv'), prm)));
    else {
      lines.push(
        h('p', {}, rich(t(e.kind === 'double' ? 'ad.step.dbl' : 'ad.step.add'))),
        h('code', { class: 'wire' }, t('ad.step.lam', prm)),
        h('code', { class: 'wire' }, t('ad.step.x3', prm)),
        h('code', { class: 'wire' }, t('ad.step.y3', prm)),
      );
    }
    const ok = onCurve(TOY, R);
    lines.push(h('p', { class: ok ? 'good' : 'bad' }, rich(t('ad.result'), { r: fmtPoint(R) })));
    clear(steps).append(...lines);
  }

  rebuild();
}
