// Lesson 8 — ECDSA on P-256: our own sign/verify against WebCrypto's, in both directions.
import { h, clear, shorten } from '../ui.js';
import {
  P256, mul, hashToInt, ecdsaSign, ecdsaVerify, ecdsaVerifySteps, sigToBytes, sigFromBytes, toHex, bigToBytes, randomScalar,
} from '../ecc.js';
import { t, rich } from '../i18n.js';
import { ensureRealKey, hasWebCrypto, realKeyReady } from '../realkey.js';

const ALG = { name: 'ECDSA', hash: 'SHA-256' };
const enc = new TextEncoder();
const hex32 = (n) => toHex(bigToBytes(n, 32));

export function mount(root) {
  let token = 0;
  let k = randomScalar(P256.n);
  const input = h('input', { class: 'textin grow', type: 'text', value: 'Pay Alice 5 coins', maxlength: 200, autocomplete: 'off', spellcheck: 'false', 'aria-label': t('ds.msg') });
  const newK = h('button', { class: 'btn', type: 'button', onclick: () => ((k = randomScalar(P256.n)), update()) }, t('ds.newk'));
  const box = h('div', { class: 'calcbox sig' });
  input.addEventListener('input', update);
  root.append(
    h('p', { class: 'hint' }, t('ds.hint')),
    h('div', { class: 'row' }, h('label', { class: 'field grow' }, t('ds.msg'), input), newK),
    box,
    h('p', { class: 'muted small' }, t('ds.warn')),
  );

  async function update() {
    const mine = ++token;
    if (!hasWebCrypto()) {
      clear(box).append(h('p', { class: 'bad' }, t('ds.noCrypto')));
      return;
    }
    if (!realKeyReady) clear(box).append(h('p', { class: 'muted' }, t('ds.wait')));
    const R = await ensureRealKey();
    if (mine !== token) return;

    const bytes = enc.encode(input.value);
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    const z = hashToInt(digest, P256.n);
    const sig = ecdsaSign(P256, R.d, z, k);
    const raw = sigToBytes(sig);
    const webAcceptsOurs = await crypto.subtle.verify(ALG, R.pair.publicKey, raw, bytes);
    const theirs = new Uint8Array(await crypto.subtle.sign(ALG, R.pair.privateKey, bytes));
    const weAcceptTheirs = ecdsaVerify(P256, R.Q, z, sigFromBytes(theirs));
    const v = ecdsaVerifySteps(P256, R.Q, z, sig);

    const changed = bytes.length ? bytes.slice() : Uint8Array.of(0x21);
    if (bytes.length) changed[0] ^= 1;
    const z2 = hashToInt(new Uint8Array(await crypto.subtle.digest('SHA-256', changed)), P256.n);
    const webAcceptsTampered = await crypto.subtle.verify(ALG, R.pair.publicKey, raw, changed);
    const weAcceptTampered = ecdsaVerify(P256, R.Q, z2, sig);
    if (mine !== token) return;

    const line = (ok, key) => h('p', { class: ok ? 'good' : 'bad' }, rich(t(key)));
    const rr = mul(P256, k, P256.G);
    clear(box).append(
      h('p', {}, rich(t('ds.pub'))), h('code', { class: 'wire' }, `${hex32(R.Q.x)}\n${hex32(R.Q.y)}`),
      h('h4', {}, t('ds.sign.title')),
      h('p', {}, rich(t('ds.sign.z'))), h('code', { class: 'wire' }, hex32(z)),
      h('p', {}, rich(t('ds.sign.k'))), h('code', { class: 'wire' }, shorten(hex32(k), 40)),
      h('p', {}, rich(t('ds.sign.r'))), h('code', { class: 'wire' }, `r = ${hex32(sig.r)}\n(R.x = ${shorten(hex32(rr.x), 24)})`),
      h('p', {}, rich(t('ds.sign.s'))), h('code', { class: 'wire' }, `s = ${hex32(sig.s)}`),
      h('p', { class: 'muted small' }, rich(t('ds.sign.note'))),
      h('h4', {}, t('ds.verify.title')),
      h('p', {}, rich(t('ds.verify.u'))),
      h('code', { class: 'wire' }, `u1 = ${shorten(hex32(v.u1), 28)}\nu2 = ${shorten(hex32(v.u2), 28)}\nX.x mod n = ${shorten(hex32(v.xr), 28)}`),
      line(v.valid, v.valid ? 'ds.verify.ok' : 'ds.verify.bad'),
      h('h4', {}, t('ds.cross.title')),
      line(webAcceptsOurs, webAcceptsOurs ? 'ds.cross.webOk' : 'ds.cross.webBad'),
      line(weAcceptTheirs, weAcceptTheirs ? 'ds.cross.oursOk' : 'ds.cross.oursBad'),
      line(!webAcceptsTampered && !weAcceptTampered, !webAcceptsTampered && !weAcceptTampered ? 'ds.tamper.ok' : 'ds.tamper.bad'),
    );
  }

  update();
}
