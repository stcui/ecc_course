// A real P-256 key from WebCrypto, generated lazily and shared by the signature widgets.
// ECDSA keys are generated extractable so we can read the private scalar d and run our own math on it.
import { pointFromJwk, scalarFromJwk } from './ecc.js';

let promise = null;
export let realKeyReady = false;

export const hasWebCrypto = () => Boolean(globalThis.crypto?.subtle);

export function ensureRealKey() {
  promise ??= (async () => {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
    realKeyReady = true;
    return { pair, jwk, d: scalarFromJwk(jwk), Q: pointFromJwk(jwk) };
  })();
  return promise;
}
