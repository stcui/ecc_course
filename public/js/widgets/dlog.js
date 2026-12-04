// Lesson 6 — the elliptic-curve discrete logarithm problem on small curves you can attack yourself.
import { h, clear, slider } from '../ui.js';
import { randomSmallCurve, bruteForceChunk, bsgs, smallAdd, fmtPoint } from '../ecc.js';
import { t, rich, fmt } from '../i18n.js';

const SECONDS_PER_YEAR = 31_557_600;

function measureRate(c) {
  let R = c.G;
  const start = performance.now();
  let n = 0;
  while (performance.now() - start < 12) {
    for (let i = 0; i < 2000; i++) R = smallAdd(c, R, c.G) ?? c.G;
    n += 2000;
  }
  return n / ((performance.now() - start) / 1000);
}

function sci(n) {
  const [m, e] = n.toExponential(1).split('e');
  return `${m}×10^${Number(e)}`;
}

export function mount(root) {
  let bits = 14;
  let puzzle = null;
  let rate = null;
  let runToken = 0;
  const bitsVal = h('code', {});
  const info = h('div', { class: 'calcbox' });
  const brute = h('div', { class: 'calcbox dlout' });
  const giant = h('div', { class: 'calcbox dlout' });
  const scale = h('div', { class: 'calcbox' });

  const bitsIn = slider({ min: 8, max: 22, value: bits, onInput: (v) => ((bits = v), fresh()), label: t('dl.bits') });
  const bruteBtn = h('button', { class: 'btn', type: 'button', onclick: runBrute }, t('dl.brute.btn'));
  const bsgsBtn = h('button', { class: 'btn primary', type: 'button', onclick: runBsgs }, t('dl.bsgs.btn'));
  const newBtn = h('button', { class: 'btn ghost', type: 'button', onclick: fresh }, t('dl.new'));

  root.append(
    h('p', { class: 'hint' }, t('dl.hint')),
    h('div', { class: 'row' }, h('label', { class: 'field grow' }, t('dl.bits'), bitsIn, bitsVal), newBtn),
    info,
    h('div', { class: 'row' }, bruteBtn, bsgsBtn),
    h('div', { class: 'dlgrid' }, brute, giant),
    scale,
  );

  function fresh() {
    runToken++;
    bitsVal.textContent = bits;
    puzzle = randomSmallCurve(bits);
    clear(info).append(
      h('p', { class: 'formula small' }, `y² ≡ x³ + ${puzzle.a}x + ${puzzle.b}  (mod ${fmt(puzzle.p)})`),
      h('p', {}, rich(t('dl.puzzle'), { G: fmtPoint(puzzle.G), Q: fmtPoint(puzzle.Q), p: fmt(puzzle.p) })),
    );
    clear(brute).append(h('p', { class: 'muted' }, t('dl.idle')));
    clear(giant).append(h('p', { class: 'muted' }, t('dl.idle')));
    drawScale();
  }

  function runBrute() {
    const mine = ++runToken;
    const c = puzzle;
    const state = { R: c.G, i: 1 };
    const start = performance.now();
    const tick = () => {
      if (mine !== runToken || !brute.isConnected) return;
      const done = bruteForceChunk(c, state, 4000);
      const ms = performance.now() - start;
      if (done) {
        if (state.found > 50000) rate = state.found / (ms / 1000);
        clear(brute).append(
          h('h4', {}, t('dl.brute.title')),
          h('p', { class: 'good' }, rich(t('dl.brute.done'), { k: fmt(state.found), n: fmt(state.found), ms: fmt(Math.max(1, Math.round(ms))) })),
        );
        drawScale();
      } else {
        clear(brute).append(h('h4', {}, t('dl.brute.title')), h('p', {}, rich(t('dl.brute.run'), { n: fmt(state.i) })), h('progress', { max: c.k, value: Math.min(state.i, c.k) }));
        setTimeout(tick, 0);
      }
    };
    tick();
  }

  function runBsgs() {
    const start = performance.now();
    const r = bsgs(puzzle);
    const ms = performance.now() - start;
    clear(giant).append(
      h('h4', {}, t('dl.bsgs.title')),
      r
        ? h('p', { class: 'good' }, rich(t('dl.bsgs.done'), { k: fmt(r.k), steps: fmt(r.steps), m: fmt(r.m), ms: fmt(Math.max(1, Math.round(ms))) }))
        : h('p', { class: 'bad' }, t('dl.bsgs.fail')),
      h('p', { class: 'muted small' }, rich(t('dl.bsgs.explain'), { m: r ? fmt(r.m) : '–' })),
    );
  }

  function drawScale() {
    rate ??= measureRate(puzzle);
    const years = 2 ** 128 / rate / SECONDS_PER_YEAR;
    clear(scale).append(
      h('table', { class: 'calc' },
        h('thead', {}, h('tr', {}, ['dl.col.bits', 'dl.col.brute', 'dl.col.bsgs'].map((c) => h('th', {}, t(c))))),
        h('tbody', {}, [16, 32, 64, 128, 256].map((b) => h('tr', {}, h('td', {}, b), h('td', {}, `≈ 2^${b}`), h('td', {}, `≈ 2^${b / 2}`))))),
      h('p', {}, rich(t('dl.scale'), { rate: fmt(Math.round(rate)), years: sci(years) })),
    );
  }

  fresh();
}
