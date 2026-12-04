// Lesson 7 — ECDH: a toy exchange you can follow by hand, then a real P-256 exchange checked against WebCrypto.
import { h, clear, shorten } from '../ui.js';
import { TOY, P256, mul, fmtPoint, same, pointFromJwk, scalarFromJwk, toHex, bigToBytes } from '../ecc.js';
import { finitePlot } from '../plot.js';
import { t, rich } from '../i18n.js';
import { hasWebCrypto } from '../realkey.js';

export function mount(root) {
  const toy = h('div', { class: 'calcbox' });
  const real = h('div', { class: 'calcbox' });
  root.append(h('p', { class: 'hint' }, t('dh.hint')), toy, h('h4', {}, t('dh.real.title')), real);
  mountToy(toy);
  mountReal(real);
}

function mountToy(box) {
  const st = { a: 3, b: 11 };
  const out = h('div', {});
  const chart = h('div', { class: 'chart fieldchart' });
  const num = (key, label) => {
    const input = h('input', { class: 'numin', type: 'number', min: 1, max: 18, value: st[key], 'aria-label': label });
    input.addEventListener('input', () => {
      st[key] = Math.min(18, Math.max(1, Math.round(Number(input.value) || 1)));
      draw();
    });
    return h('label', { class: 'field' }, label, input);
  };
  box.append(h('div', { class: 'row' }, num('a', t('dh.alice')), num('b', t('dh.bob'))), out, chart);

  function draw() {
    const { G } = TOY;
    const A = mul(TOY, BigInt(st.a), G);
    const B = mul(TOY, BigInt(st.b), G);
    const SA = mul(TOY, BigInt(st.a), B);
    const SB = mul(TOY, BigInt(st.b), A);
    const prm = { a: st.a, b: st.b, A: fmtPoint(A), B: fmtPoint(B), S: fmtPoint(SA), G: fmtPoint(G) };
    clear(out).append(
      h('p', {}, rich(t('dh.toy.pub'), prm)),
      h('p', {}, rich(t('dh.toy.secret'), prm)),
      h('p', { class: same(SA, SB) ? 'good' : 'bad' }, t(same(SA, SB) ? 'dh.toy.same' : 'dh.toy.diff')),
      h('p', { class: 'muted small' }, rich(t('dh.toy.eve'), prm)),
    );
    clear(chart).append(
      finitePlot({
        p: TOY.p,
        points: [],
        marks: [
          { P: G, cls: 'g', label: 'G' },
          { P: A, cls: 'a', label: 'A' },
          { P: B, cls: 'b', label: 'B' },
          { P: SA, cls: 'r', label: 'S' },
        ],
        label: t('dh.aria'),
      }),
    );
  }
  draw();
}

function mountReal(box) {
  const out = h('div', {});
  const again = h('button', { class: 'btn primary', type: 'button', onclick: run }, t('dh.real.again'));
  box.append(h('div', { class: 'row' }, again), out);
  let token = 0;

  async function run() {
    const mine = ++token;
    if (!hasWebCrypto()) {
      clear(out).append(h('p', { class: 'bad' }, t('dh.real.noCrypto')));
      return;
    }
    clear(out).append(h('p', { class: 'muted' }, t('dh.real.wait')));
    try {
      const gen = () => crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
      const [alice, bob] = await Promise.all([gen(), gen()]);
      const jA = await crypto.subtle.exportKey('jwk', alice.privateKey);
      const jB = await crypto.subtle.exportKey('jwk', bob.privateKey);
      const derive = async (priv, pub) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: pub }, priv, 256));
      const secretA = await derive(alice.privateKey, bob.publicKey);
      const secretB = await derive(bob.privateKey, alice.publicKey);
      const ours = mul(P256, scalarFromJwk(jA), pointFromJwk(jB));
      const oursHex = toHex(bigToBytes(ours.x, 32));
      if (mine !== token) return;
      const bothSame = toHex(secretA) === toHex(secretB);
      const matches = oursHex === toHex(secretA);
      const line = (ok, key) => h('p', { class: ok ? 'good' : 'bad' }, rich(t(key)));
      clear(out).append(
        h('p', {}, t('dh.real.pubA')), h('code', { class: 'wire' }, shorten(toHex(bigToBytes(pointFromJwk(jA).x, 32)), 64)),
        h('p', {}, t('dh.real.pubB')), h('code', { class: 'wire' }, shorten(toHex(bigToBytes(pointFromJwk(jB).x, 32)), 64)),
        h('p', {}, t('dh.real.secret')), h('code', { class: 'wire' }, toHex(secretA)),
        line(bothSame, bothSame ? 'dh.real.bothOk' : 'dh.real.bothBad'),
        line(matches, matches ? 'dh.real.oursOk' : 'dh.real.oursBad'),
        h('p', { class: 'muted small' }, t('dh.real.kdf')),
      );
    } catch (err) {
      if (mine === token) clear(out).append(h('p', { class: 'bad' }, `⚠ ${err.message}`));
    }
  }
  run();
}
