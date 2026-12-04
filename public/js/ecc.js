// Elliptic-curve arithmetic for the course.
//
// Curves are short Weierstrass curves y² = x³ + ax + b over F_p. A point is
// {x, y} (BigInt) and the point at infinity O is `null`.
// Everything here is for learning: it is not constant-time and not for production.

export const mod = (a, m) => ((a % m) + m) % m;

export function modInv(a, m) {
  let [r0, r1] = [mod(a, m), m];
  let [s0, s1] = [1n, 0n];
  while (r1 !== 0n) {
    const q = r0 / r1;
    [r0, r1] = [r1, r0 - q * r1];
    [s0, s1] = [s1, s0 - q * s1];
  }
  if (r0 !== 1n) throw new Error('no modular inverse');
  return mod(s0, m);
}

export function modPow(base, exp, m) {
  let result = 1n;
  let b = mod(base, m);
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % m;
    b = (b * b) % m;
    e >>= 1n;
  }
  return result;
}

export const bitLength = (n) => (n === 0n ? 0 : n.toString(2).length);

// ---- curves -----------------------------------------------------------------

/** y² = x³ + 2x + 2 over F17, G = (5, 1) of prime order 19 (the classic textbook toy curve). */
export const TOY = { name: 'toy', p: 17n, a: 2n, b: 2n, G: { x: 5n, y: 1n }, n: 19n, h: 1n };

/** NIST P-256 (secp256r1). */
export const P256 = {
  name: 'P-256',
  p: 0xffffffff00000001000000000000000000000000ffffffffffffffffffffffffn,
  a: mod(-3n, 0xffffffff00000001000000000000000000000000ffffffffffffffffffffffffn),
  b: 0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604bn,
  G: {
    x: 0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296n,
    y: 0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5n,
  },
  n: 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n,
  h: 1n,
};

// ---- group law ---------------------------------------------------------------

export const rhs = (c, x) => mod(x * x * x + c.a * x + c.b, c.p);

export function onCurve(c, P) {
  if (P === null) return true;
  return mod(P.y * P.y, c.p) === rhs(c, P.x);
}

export const neg = (c, P) => (P === null ? null : { x: P.x, y: mod(-P.y, c.p) });

export const same = (P, Q) => (P === null || Q === null ? P === Q : P.x === Q.x && P.y === Q.y);

export function add(c, P, Q) {
  if (P === null) return Q;
  if (Q === null) return P;
  const { p } = c;
  let lam;
  if (P.x === Q.x) {
    if (mod(P.y + Q.y, p) === 0n) return null; // Q = −P (also P = Q with y = 0)
    lam = mod((3n * P.x * P.x + c.a) * modInv(2n * P.y, p), p);
  } else {
    lam = mod((Q.y - P.y) * modInv(Q.x - P.x, p), p);
  }
  const x3 = mod(lam * lam - P.x - Q.x, p);
  return { x: x3, y: mod(lam * (P.x - x3) - P.y, p) };
}

/** Every intermediate value of P + Q, for step-by-step display. */
export function explainAdd(c, P, Q) {
  if (P === null) return { kind: 'idLeft', R: Q };
  if (Q === null) return { kind: 'idRight', R: P };
  const { p } = c;
  if (P.x === Q.x && mod(P.y + Q.y, p) === 0n) return { kind: 'inverse', R: null };
  const dbl = P.x === Q.x;
  const num = dbl ? mod(3n * P.x * P.x + c.a, p) : mod(Q.y - P.y, p);
  const den = dbl ? mod(2n * P.y, p) : mod(Q.x - P.x, p);
  const inv = modInv(den, p);
  const lam = mod(num * inv, p);
  const x3 = mod(lam * lam - P.x - Q.x, p);
  const y3 = mod(lam * (P.x - x3) - P.y, p);
  return { kind: dbl ? 'double' : 'add', num, den, inv, lam, x3, y3, R: { x: x3, y: y3 } };
}

/** k·P by left-to-right double-and-add. */
export function mul(c, k, P) {
  if (k < 0n) return mul(c, -k, neg(c, P));
  let R = null;
  for (const bit of k.toString(2)) {
    R = add(c, R, R);
    if (bit === '1') R = add(c, R, P);
  }
  return R;
}

/** Double-and-add with a record of every step: [{bit, doubled, added, point}]. */
export function mulSteps(c, k, P) {
  const bits = k.toString(2);
  let R = null;
  const steps = [];
  for (const bit of bits) {
    const doubled = R === null ? null : add(c, R, R);
    R = R === null ? null : doubled;
    let added = null;
    if (bit === '1') {
      R = add(c, R, P);
      added = R;
    }
    steps.push({ bit, first: steps.length === 0, doubled, added, point: R });
  }
  return { bits, steps, result: R };
}

/** All affine points of a small curve, sorted by x then y. */
export function enumerate(c) {
  const out = [];
  const p = Number(c.p);
  const a = Number(c.a);
  const b = Number(c.b);
  for (let x = 0; x < p; x++) {
    const f = (((x * x * x + a * x + b) % p) + p) % p;
    for (let y = 0; y < p; y++) if ((y * y) % p === f) out.push({ x: BigInt(x), y: BigInt(y) });
  }
  return out;
}

/** Order of a point by repeated addition (small curves only). */
export function pointOrder(c, P) {
  if (P === null) return 1;
  let R = P;
  let n = 1;
  while (R !== null) {
    R = add(c, R, P);
    n++;
    if (n > 1_000_000) throw new Error('order too large');
  }
  return n;
}

export const fmtPoint = (P) => (P === null ? 'O' : `(${P.x}, ${P.y})`);

// ---- real numbers (for the pictures) --------------------------------------------

/** Slope and third point for P + Q on y² = x³ + ax + b over the reals. */
export function realAdd(a, P, Q) {
  let lam;
  let kind = 'add';
  if (P.x === Q.x && P.y === Q.y) {
    if (P.y === 0) return { kind: 'inverse' };
    lam = (3 * P.x * P.x + a) / (2 * P.y);
    kind = 'double';
  } else if (P.x === Q.x) {
    return { kind: 'inverse' };
  } else {
    lam = (Q.y - P.y) / (Q.x - P.x);
  }
  const x3 = lam * lam - P.x - Q.x;
  const y3 = lam * (P.x - x3) - P.y;
  return { kind, lam, x3, y3 };
}

// ---- ECDSA ---------------------------------------------------------------------

export const bytesToBig = (bytes) => bytes.reduce((acc, byte) => (acc << 8n) | BigInt(byte), 0n);

export function bigToBytes(n, len) {
  const out = new Uint8Array(len);
  let v = n;
  for (let i = len - 1; i >= 0; i--) {
    out[i] = Number(v & 0xffn);
    v >>= 8n;
  }
  return out;
}

export const toHex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

export function b64urlToBytes(s) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '='));
  return Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
}

/** Leftmost bitlen(n) bits of the digest, as an integer (FIPS 186-4 / SEC 1). */
export function hashToInt(digest, n) {
  let z = bytesToBig(digest);
  const extra = digest.length * 8 - bitLength(n);
  if (extra > 0) z >>= BigInt(extra);
  return z;
}

/** Returns {r, s, R} or null when this nonce is unusable (r = 0 or s = 0). */
export function ecdsaSign(c, d, z, k) {
  const R = mul(c, k, c.G);
  if (R === null) return null;
  const r = mod(R.x, c.n);
  if (r === 0n) return null;
  const s = mod(modInv(k, c.n) * (z + r * d), c.n);
  if (s === 0n) return null;
  return { r, s, R };
}

/** Every intermediate value of verification, for display. */
export function ecdsaVerifySteps(c, Q, z, { r, s }) {
  const { n } = c;
  const w = modInv(s, n);
  const u1 = mod(z * w, n);
  const u2 = mod(r * w, n);
  const X = add(c, mul(c, u1, c.G), mul(c, u2, Q));
  const xr = X === null ? null : mod(X.x, n);
  return { w, u1, u2, X, xr, valid: X !== null && xr === r };
}

export function ecdsaVerify(c, Q, z, sig) {
  const { r, s } = sig;
  if (!(r > 0n && r < c.n && s > 0n && s < c.n)) return false;
  return ecdsaVerifySteps(c, Q, z, sig).valid;
}

/** Two signatures with the same r (same nonce) leak the nonce and the private key. */
export function recoverFromNonceReuse(c, z1, sig1, z2, sig2) {
  const { n } = c;
  const k = mod((z1 - z2) * modInv(sig1.s - sig2.s, n), n);
  const d = mod((sig1.s * k - z1) * modInv(sig1.r, n), n);
  return { k, d };
}

export const sigToBytes = ({ r, s }, len = 32) => Uint8Array.from([...bigToBytes(r, len), ...bigToBytes(s, len)]);

export function sigFromBytes(bytes) {
  const half = bytes.length / 2;
  return { r: bytesToBig(bytes.slice(0, half)), s: bytesToBig(bytes.slice(half)) };
}

export function pointFromJwk(jwk) {
  return { x: bytesToBig(b64urlToBytes(jwk.x)), y: bytesToBig(b64urlToBytes(jwk.y)) };
}

export const scalarFromJwk = (jwk) => bytesToBig(b64urlToBytes(jwk.d));

/** Uniform-ish random scalar in [1, n − 1] (rejection-free, slight bias is irrelevant for a demo). */
export function randomScalar(n, getRandomValues = (a) => crypto.getRandomValues(a)) {
  const bytes = getRandomValues(new Uint8Array(Math.ceil(bitLength(n) / 8) + 8));
  return (bytesToBig(bytes) % (n - 1n)) + 1n;
}

// ---- small fields with Number arithmetic (discrete-log demo) ----------------------
// Valid while p < 2^24, so every product stays below 2^48 < 2^53.

export const SMALL_MIN_BITS = 8;
export const SMALL_MAX_BITS = 22;

const nmod = (a, m) => ((a % m) + m) % m;

function ninv(a, m) {
  let [r0, r1] = [nmod(a, m), m];
  let [s0, s1] = [1, 0];
  while (r1 !== 0) {
    const q = Math.floor(r0 / r1);
    [r0, r1] = [r1, r0 - q * r1];
    [s0, s1] = [s1, s0 - q * s1];
  }
  return nmod(s0, m);
}

function npow(b, e, m) {
  let r = 1;
  let base = nmod(b, m);
  let exp = e;
  while (exp > 0) {
    if (exp % 2 === 1) r = nmod(r * base, m);
    base = nmod(base * base, m);
    exp = Math.floor(exp / 2);
  }
  return r;
}

export function isSmallPrime(n) {
  if (n < 2) return false;
  if (n % 2 === 0) return n === 2;
  for (let d = 3; d * d <= n; d += 2) if (n % d === 0) return false;
  return true;
}

export function smallAdd(c, P, Q) {
  if (P === null) return Q;
  if (Q === null) return P;
  const { p } = c;
  let lam;
  if (P.x === Q.x) {
    if (nmod(P.y + Q.y, p) === 0) return null;
    lam = nmod(nmod(3 * P.x * P.x + c.a, p) * ninv(2 * P.y, p), p);
  } else {
    lam = nmod(nmod(Q.y - P.y, p) * ninv(Q.x - P.x, p), p);
  }
  const x3 = nmod(lam * lam - P.x - Q.x, p);
  return { x: x3, y: nmod(lam * (P.x - x3) - P.y, p) };
}

export const smallNeg = (c, P) => (P === null ? null : { x: P.x, y: nmod(-P.y, c.p) });
export const smallSame = (P, Q) => (P === null || Q === null ? P === Q : P.x === Q.x && P.y === Q.y);

export function smallMul(c, k, P) {
  let R = null;
  let top = 1;
  while (top * 2 <= k) top *= 2;
  for (let bit = top; bit >= 1; bit /= 2) {
    R = smallAdd(c, R, R);
    if (Math.floor(k / bit) % 2 === 1) R = smallAdd(c, R, P);
  }
  return R;
}

/**
 * A random small curve with a generator of large order and a secret multiplier.
 * `rnd` returns floats in [0, 1) so tests can supply a seeded generator.
 */
export function randomSmallCurve(bits, rnd = Math.random) {
  const lo = 2 ** (bits - 1);
  for (;;) {
    let p = lo + Math.floor(rnd() * lo);
    p = p - (p % 4) + 3; // p ≡ 3 (mod 4) lets us take square roots with one exponentiation
    if (p >= 2 * lo || !isSmallPrime(p)) continue;
    const a = Math.floor(rnd() * p);
    const b = Math.floor(rnd() * p);
    if (nmod(4 * a * a * a + 27 * b * b, p) === 0) continue;
    const c = { p, a, b };
    let G = null;
    for (let x = 1; x < p && G === null; x++) {
      const f = nmod(x * x * x + a * x + b, p);
      if (f === 0) continue;
      const y = npow(f, (p + 1) / 4, p);
      if (nmod(y * y, p) === f) G = { x, y };
    }
    if (G === null) continue;
    let R = G;
    let small = false;
    for (let j = 2; j <= 64 && !small; j++) {
      R = smallAdd(c, R, G);
      if (R === null) small = true;
    }
    if (small) continue;
    const k = 2 + Math.floor(rnd() * Math.floor(p / 2));
    const Q = smallMul(c, k, G);
    if (Q === null) continue;
    const bound = p + 1 + 2 * Math.floor(Math.sqrt(p)) + 1;
    return { ...c, G, k, Q, bound };
  }
}

/** Advance a brute-force search by up to `budget` steps. State starts as {R: G, i: 1}. */
export function bruteForceChunk(c, state, budget) {
  for (let n = 0; n < budget; n++) {
    if (smallSame(state.R, c.Q)) {
      state.found = state.i;
      return true;
    }
    state.R = smallAdd(c, state.R, c.G);
    state.i++;
    if (state.R === null) return false;
  }
  return false;
}

/** Baby-step giant-step; returns {k, steps, m} or null. */
export function bsgs(c) {
  const m = Math.ceil(Math.sqrt(c.bound));
  const key = (P) => (P === null ? -1 : P.x * c.p + P.y);
  const table = new Map();
  let R = null;
  for (let j = 0; j < m; j++) {
    if (!table.has(key(R))) table.set(key(R), j);
    R = smallAdd(c, R, c.G);
  }
  let steps = m;
  const step = smallNeg(c, smallMul(c, m, c.G));
  let cur = c.Q;
  for (let i = 0; i <= m; i++) {
    steps++;
    const j = table.get(key(cur));
    if (j !== undefined) return { k: i * m + j, steps, m };
    cur = smallAdd(c, cur, step);
  }
  return null;
}
