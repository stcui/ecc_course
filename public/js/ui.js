// Tiny DOM helpers shared by all widgets.

export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  append(el, kids);
  return el;
}

function append(el, kids) {
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
}

export const clear = (el) => {
  el.replaceChildren();
  return el;
};

export function slider({ min, max, value, step = 1, onInput, label }) {
  const input = h('input', { type: 'range', min, max, value, step, 'aria-label': label });
  input.addEventListener('input', () => onInput(Number(input.value)));
  return input;
}

/** Long hex strings: keep the start and the end. */
export const shorten = (str, head = 24, tail = 8) => (str.length > head + tail + 1 ? `${str.slice(0, head)}…${str.slice(-tail)}` : str);

export const MINUS = '\u2212';
