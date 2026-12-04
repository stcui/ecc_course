// SVG helpers for the curve pictures. All styling is done through classes in style.css
// (the CSP forbids inline style attributes).

const NS = 'http://www.w3.org/2000/svg';

export function s(tag, attrs, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null && v !== false) el.setAttribute(k, String(v));
  for (const kid of kids.flat()) if (kid != null) el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  return el;
}

const num = (n) => Math.round(n * 100) / 100;

// ---- real plane ----------------------------------------------------------------

export function realPlot({ xmin = -4, xmax = 6, ymin = -3.75, ymax = 3.75, scale = 56, label = '' } = {}) {
  const W = (xmax - xmin) * scale;
  const H = (ymax - ymin) * scale;
  const X = (x) => num((x - xmin) * scale);
  const Y = (y) => num((ymax - y) * scale);
  const root = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': label });
  for (let x = Math.ceil(xmin); x <= xmax; x++) {
    root.append(s('line', { class: x === 0 ? 'gl half' : 'gl', x1: X(x), x2: X(x), y1: 0, y2: H }));
    if (x !== 0 && x % 2 === 0) root.append(s('text', { class: 'ax', x: X(x) + 3, y: Y(0) + 13 }, x));
  }
  for (let y = Math.ceil(ymin); y <= ymax; y++) {
    root.append(s('line', { class: y === 0 ? 'gl half' : 'gl', x1: 0, x2: W, y1: Y(y), y2: Y(y) }));
    if (y !== 0 && y % 2 === 0) root.append(s('text', { class: 'ax', x: X(0) + 4, y: Y(y) - 3 }, y));
  }
  return { root, X, Y, xmin, xmax, ymin, ymax, W, H };
}

/** Path strings for y² = x³ + ax + b within the plot's x-range (one per connected piece). */
export function curvePaths(a, b, plot) {
  const { xmin, xmax, X, Y } = plot;
  const f = (x) => x * x * x + a * x + b;
  const root = (neg, pos) => {
    let lo = neg;
    let hi = pos;
    for (let i = 0; i < 40; i++) {
      const m = (lo + hi) / 2;
      if (f(m) >= 0) hi = m;
      else lo = m;
    }
    return hi;
  };
  const step = 0.02;
  const runs = [];
  let cur = null;
  let prev = xmin;
  for (let i = 0; ; i++) {
    const x = xmin + i * step;
    if (x > xmax + 1e-9) break;
    if (f(x) >= 0) {
      if (!cur) {
        cur = { xs: [], closedLeft: i > 0 };
        if (i > 0) cur.xs.push(root(prev, x));
      }
      cur.xs.push(x);
    } else if (cur) {
      cur.xs.push(root(x, prev));
      cur.closedRight = true;
      runs.push(cur);
      cur = null;
    }
    prev = x;
  }
  if (cur) runs.push(cur);
  return runs.map((r) => {
    const up = r.xs.map((x) => [X(x), Y(Math.sqrt(Math.max(0, f(x))))]);
    const down = r.xs.map((x) => [X(x), Y(-Math.sqrt(Math.max(0, f(x))))]).reverse();
    const pts = [...up, ...down];
    return `M${pts.map((p) => p.join(' ')).join('L')}${r.closedLeft && r.closedRight ? 'Z' : ''}`;
  });
}

export function realDot(plot, P, cls, label) {
  const g = s('g', { class: `dot ${cls}` });
  g.append(s('circle', { cx: plot.X(P.x), cy: plot.Y(P.y), r: 6 }));
  if (label) g.append(s('text', { x: plot.X(P.x) + 9, y: plot.Y(P.y) - 8 }, label));
  return g;
}

/** A straight line through the plot given slope (or a vertical line when lam is null). */
export function realLine(plot, through, lam, cls) {
  if (lam === null) return s('line', { class: cls, x1: plot.X(through.x), x2: plot.X(through.x), y1: 0, y2: plot.H });
  const y = (x) => through.y + lam * (x - through.x);
  return s('line', { class: cls, x1: 0, y1: plot.Y(y(plot.xmin)), x2: plot.W, y2: plot.Y(y(plot.xmax)) });
}

// ---- finite grid ------------------------------------------------------------------

/**
 * Draw the points of a curve over F_p as dots on a p × p grid.
 * `marks`: [{P, cls, label}] get a ring and a label; `points`: [{x, y}] (BigInt or Number).
 */
export function finitePlot({ p, points, marks = [], label = '' }) {
  const P = Number(p);
  const cell = Math.max(11, Math.min(24, Math.floor(480 / P)));
  const left = 30;
  const bottom = 24;
  const size = cell * P;
  const root = s('svg', { viewBox: `0 0 ${left + size + 6} ${size + bottom + 6}`, role: 'img', 'aria-label': label });
  const cx = (x) => left + x * cell + cell / 2;
  const cy = (y) => 3 + (P - 1 - y) * cell + cell / 2;
  const every = P <= 19 ? 1 : P <= 31 ? 2 : 5;
  root.append(s('rect', { class: 'gframe', x: left, y: 3, width: size, height: size }));
  for (let i = 0; i < P; i++) {
    root.append(s('line', { class: 'gl', x1: cx(i), x2: cx(i), y1: 3, y2: 3 + size }));
    root.append(s('line', { class: 'gl', x1: left, x2: left + size, y1: cy(i), y2: cy(i) }));
    if (i % every === 0) {
      root.append(s('text', { class: 'ax mid', x: cx(i), y: size + 18 }, i));
      root.append(s('text', { class: 'ax end', x: left - 6, y: cy(i) + 4 }, i));
    }
  }
  const half = 3 + (P / 2) * cell;
  root.append(s('line', { class: 'gl half', x1: left, x2: left + size, y1: half, y2: half }));
  for (const pt of points) {
    root.append(s('circle', { class: 'fp', cx: cx(Number(pt.x)), cy: cy(Number(pt.y)), r: Math.max(3, cell * 0.28) }, s('title', {}, `(${pt.x}, ${pt.y})`)));
  }
  for (const m of marks) {
    if (!m.P) continue;
    const x = cx(Number(m.P.x));
    const y = cy(Number(m.P.y));
    root.append(s('circle', { class: `fm ${m.cls}`, cx: x, cy: y, r: Math.max(5, cell * 0.42) }));
    if (m.label) root.append(s('text', { class: `fl ${m.cls}`, x: x + cell * 0.45, y: y - cell * 0.35 }, m.label));
  }
  return root;
}
