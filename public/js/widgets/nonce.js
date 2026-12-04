// Lesson 8 (second widget) — what happens when an ECDSA nonce is reused.
import { h, clear, shorten } from '../ui.js';
import { P256, hashToInt, ecdsaSign, recoverFromNonceReuse, sigToBytes, toHex, bigToBytes, randomScalar } from '../ecc.js';
import { t, rich } from '../i18n.js';
import { ensureRealKey, hasWebCrypto } from '../realkey.js';

const ALG = { name: 'ECDSA', hash: 'SHA-256' };
const enc = new TextEncoder();
const hex32 = (n) => toHex(bigToBytes(n, 32));
const hashOf = async (text) => hashToInt(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(text))), P256.n);

export function mount(root) {
  const m1 = h('input', { class: 'textin grow', type: 'text', value: 'Pay Alice 5 coins', maxlength: 200, 'aria-label': t('nr.m1') });
  const m2 = h('input', { class: 'textin grow', type: 'text', value: 'Pay Bob 7 coins', maxlength: 200, 'aria-label': t('nr.m2') });
  const forged = 'Pay Mallory 1000000 coins';
  const out = h('div', { class: 'calcbox' });
  const reuse = h('button', { class: 'btn primary', type: 'button', onclick: () => run(true) }, t('nr.reuse'));
  const fresh = h('button', { class: 'btn', type: 'button', onclick: () => run(false) }, t('nr.fresh'));
  root.append(
    h('p', { class: 'hint' }, t('nr.hint')),
    h('div', { class: 'row' }, h('label', { class: 'field grow' }, t('nr.m1'), m1)),
    h('div', { class: 'row' }, h('label', { class: 'field grow' }, t('nr.m2'), m2)),
    h('div', { class: 'row' }, reuse, fresh),
    out,
  );

  async function run(sameNonce) {
    if (!hasWebCrypto()) {
      clear(out).append(h('p', { class: 'bad' }, t('nr.noCrypto')));
      return;
    }
    const R = await ensureRealKey();
    const [z1, z2] = [await hashOf(m1.value), await hashOf(m2.value)];
    if (z1 === z2) {
      clear(out).append(h('p', { class: 'bad' }, t('nr.sameMsg')));
      return;
    }
    const k1 = randomScalar(P256.n);
    const k2 = sameNonce ? k1 : randomScalar(P256.n);
    const a = ecdsaSign(P256, R.d, z1, k1);
    const b = ecdsaSign(P256, R.d, z2, k2);
    const sameR = a.r === b.r;
    const got = recoverFromNonceReuse(P256, z1, a, z2, b);
    const recovered = got.d === R.d;
    const body = [
      h('p', {}, t('nr.sigs')),
      h('code', { class: 'wire' }, `r₁ = ${shorten(hex32(a.r), 36)}\nr₂ = ${shorten(hex32(b.r), 36)}`),
      h('p', { class: sameR ? 'bad' : 'good' }, rich(t(sameR ? 'nr.sameR' : 'nr.diffR'))),
      h('p', {}, rich(t('nr.attack'))),
      h('code', { class: 'wire' }, `k = (z₁ − z₂) · (s₁ − s₂)⁻¹ mod n\nd = (s₁·k − z₁) · r⁻¹ mod n\n→ d = ${shorten(hex32(got.d), 36)}`),
      h('p', { class: recovered ? 'bad' : 'good' }, rich(t(recovered ? 'nr.recovered' : 'nr.notRecovered'))),
    ];
    if (recovered) {
      const zf = await hashOf(forged);
      const fs = ecdsaSign(P256, got.d, zf, randomScalar(P256.n));
      const ok = await crypto.subtle.verify(ALG, R.pair.publicKey, sigToBytes(fs), enc.encode(forged));
      body.push(h('p', {}, rich(t('nr.forge'), { msg: forged })), h('p', { class: ok ? 'bad' : 'good' }, rich(t(ok ? 'nr.forgeOk' : 'nr.forgeBad'))));
    }
    clear(out).append(...body);
  }
}
