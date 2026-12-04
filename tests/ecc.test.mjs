import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  TOY, P256, mod, modInv, modPow, add, mul, mulSteps, neg, onCurve, same, enumerate, pointOrder, explainAdd,
  realAdd, hashToInt, ecdsaSign, ecdsaVerify, ecdsaVerifySteps, recoverFromNonceReuse, sigToBytes, sigFromBytes,
  pointFromJwk, scalarFromJwk, bytesToBig, bigToBytes, toHex, b64urlToBytes, randomScalar, randomSmallCurve,
  bruteForceChunk, bsgs, smallMul, smallSame, smallAdd, isSmallPrime, rhs,
} from '../public/js/ecc.js';

// Deterministic PRNG so failures are reproducible.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}
const nodeRandom = (a) => crypto.getRandomValues(a);

test('modInv and modPow', () => {
  for (const [a, m] of [[3n, 11n], [10n, 17n], [123456789n, 1000000007n]]) {
    assert.equal(mod(a * modInv(a, m), m), 1n);
  }
  assert.throws(() => modInv(4n, 8n));
  assert.equal(modPow(5n, 117n, 19n), 1n); // 5^117 mod 19 = 1 (textbook example)
  assert.equal(modPow(2n, 10n, 1000n), 24n);
});

test('curve constants: generators lie on the curves and have the stated order', () => {
  assert.ok(onCurve(TOY, TOY.G));
  assert.ok(onCurve(P256, P256.G));
  assert.equal(mul(TOY, TOY.n, TOY.G), null);
  assert.equal(mul(P256, P256.n, P256.G), null);
  assert.notEqual(mul(P256, P256.n - 1n, P256.G), null);
  assert.ok(same(mul(P256, P256.n - 1n, P256.G), neg(P256, P256.G)));
});

test('toy curve has 19 points including O, and G has order 19', () => {
  const pts = enumerate(TOY);
  assert.equal(pts.length, 18);
  assert.ok(pts.every((P) => onCurve(TOY, P)));
  assert.equal(pointOrder(TOY, TOY.G), 19);
  // Group of prime order: every non-identity point generates it.
  for (const P of pts) assert.equal(pointOrder(TOY, P), 19);
});

test('group law on the toy curve: closure, identity, inverse, commutativity, associativity', () => {
  const all = [null, ...enumerate(TOY)];
  for (const P of all) {
    assert.ok(same(add(TOY, P, null), P));
    assert.ok(same(add(TOY, P, neg(TOY, P)), null));
    for (const Q of all) {
      const R = add(TOY, P, Q);
      assert.ok(onCurve(TOY, R));
      assert.ok(same(R, add(TOY, Q, P)));
      for (const S of all) {
        assert.ok(same(add(TOY, add(TOY, P, Q), S), add(TOY, P, add(TOY, Q, S))), 'associativity');
      }
    }
  }
});

test('textbook values on y² = x³ + 2x + 2 over F17', () => {
  const G = TOY.G;
  const expected = [
    [5, 1], [6, 3], [10, 6], [3, 1], [9, 16], [16, 13], [0, 6], [13, 7], [7, 6], [7, 11],
    [13, 10], [0, 11], [16, 4], [9, 1], [3, 16], [10, 11], [6, 14], [5, 16],
  ];
  expected.forEach(([x, y], i) => {
    const P = mul(TOY, BigInt(i + 1), G);
    assert.deepEqual([Number(P.x), Number(P.y)], [x, y], `${i + 1}G`);
  });
  assert.equal(mul(TOY, 19n, G), null);
});

test('mul matches repeated addition and mulSteps agrees with mul', () => {
  let acc = null;
  for (let k = 0n; k <= 40n; k++) {
    assert.ok(same(mul(TOY, k, TOY.G), acc), `k=${k}`);
    if (k >= 1n) assert.ok(same(mulSteps(TOY, k, TOY.G).result, acc));
    acc = add(TOY, acc, TOY.G);
  }
  const steps = mulSteps(TOY, 13n, TOY.G);
  assert.equal(steps.bits, '1101');
  assert.equal(steps.steps.length, 4);
  assert.ok(steps.steps[0].first && steps.steps[0].doubled === null);
});

test('explainAdd matches add, including special cases', () => {
  const pts = [null, ...enumerate(TOY)];
  for (const P of pts) for (const Q of pts) assert.ok(same(explainAdd(TOY, P, Q).R, add(TOY, P, Q)));
  const e = explainAdd(TOY, { x: 5n, y: 1n }, { x: 6n, y: 3n });
  assert.equal(e.kind, 'add');
  assert.equal(mod(e.den * e.inv, 17n), 1n);
  assert.equal(explainAdd(TOY, { x: 5n, y: 1n }, { x: 5n, y: 1n }).kind, 'double');
  assert.equal(explainAdd(TOY, { x: 5n, y: 1n }, { x: 5n, y: 16n }).kind, 'inverse');
});

test('Hasse bound holds for assorted small curves', () => {
  for (const p of [11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n, 41n, 43n]) {
    for (const [a, b] of [[1n, 1n], [2n, 2n], [3n, 5n], [7n, 3n]]) {
      if (mod(4n * a ** 3n + 27n * b * b, p) === 0n) continue;
      const N = enumerate({ p, a, b }).length + 1;
      const pn = Number(p);
      assert.ok(Math.abs(N - (pn + 1)) <= 2 * Math.sqrt(pn), `p=${p} a=${a} b=${b} N=${N}`);
    }
  }
});

test('P-256 point multiplication matches Node (ECDH public keys)', () => {
  for (let i = 0; i < 6; i++) {
    const d = i === 0 ? 1n : i === 1 ? 2n : randomScalar(P256.n, nodeRandom);
    const ecdh = crypto.createECDH('prime256v1');
    ecdh.setPrivateKey(bigToBytes(d, 32));
    const pub = ecdh.getPublicKey(); // 04 || x || y
    const Q = mul(P256, d, P256.G);
    assert.equal(toHex(pub.subarray(1, 33)), toHex(bigToBytes(Q.x, 32)));
    assert.equal(toHex(pub.subarray(33)), toHex(bigToBytes(Q.y, 32)));
  }
});

test('P-256 ECDH shared secret matches Node', () => {
  const alice = crypto.createECDH('prime256v1');
  const bob = crypto.createECDH('prime256v1');
  alice.generateKeys();
  bob.generateKeys();
  const secret = alice.computeSecret(bob.getPublicKey());
  const dA = bytesToBig(alice.getPrivateKey());
  const B = { x: bytesToBig(bob.getPublicKey().subarray(1, 33)), y: bytesToBig(bob.getPublicKey().subarray(33)) };
  assert.ok(onCurve(P256, B));
  assert.equal(toHex(secret), toHex(bigToBytes(mul(P256, dA, B).x, 32)));
});

test('toy ECDSA round trip: every usable (d, k) verifies', () => {
  const z = 11n;
  let signed = 0;
  for (let d = 1n; d < TOY.n; d++) {
    const Q = mul(TOY, d, TOY.G);
    for (let k = 1n; k < TOY.n; k++) {
      const sig = ecdsaSign(TOY, d, z, k);
      if (!sig) continue;
      signed++;
      assert.ok(ecdsaVerify(TOY, Q, z, sig), `d=${d} k=${k}`);
      assert.equal(ecdsaVerifySteps(TOY, Q, z, sig).xr, sig.r);
    }
  }
  assert.ok(signed > 200);
});

test('hashToInt keeps the leftmost bits', () => {
  const digest = Uint8Array.from([0b10110000, 0xff, 0xff, 0xff]);
  assert.equal(hashToInt(digest, 19n), 0b10110n); // n has 5 bits
  assert.equal(hashToInt(digest, P256.n), bytesToBig(digest)); // digest shorter than n: unchanged
});

function nodeKey() {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  return { privateKey, publicKey, jwk: privateKey.export({ format: 'jwk' }) };
}

test('our ECDSA verify accepts a Node-produced signature', () => {
  const { privateKey, jwk } = nodeKey();
  const Q = pointFromJwk(jwk);
  assert.ok(onCurve(P256, Q));
  const msg = Buffer.from('Meet me at noon');
  const sig = crypto.sign('sha256', msg, { key: privateKey, dsaEncoding: 'ieee-p1363' });
  const z = hashToInt(crypto.createHash('sha256').update(msg).digest(), P256.n);
  assert.ok(ecdsaVerify(P256, Q, z, sigFromBytes(sig)));
  const z2 = hashToInt(crypto.createHash('sha256').update(Buffer.from('Meet me at nooN')).digest(), P256.n);
  assert.ok(!ecdsaVerify(P256, Q, z2, sigFromBytes(sig)));
});

test('Node verify accepts our ECDSA signature', () => {
  const { publicKey, jwk } = nodeKey();
  const d = scalarFromJwk(jwk);
  const msg = Buffer.from('hello elliptic curves');
  const z = hashToInt(crypto.createHash('sha256').update(msg).digest(), P256.n);
  for (let i = 0; i < 3; i++) {
    const sig = ecdsaSign(P256, d, z, randomScalar(P256.n, nodeRandom));
    const raw = sigToBytes(sig);
    assert.ok(crypto.verify('sha256', msg, { key: publicKey, dsaEncoding: 'ieee-p1363' }, raw));
    assert.ok(!crypto.verify('sha256', Buffer.from('other'), { key: publicKey, dsaEncoding: 'ieee-p1363' }, raw));
  }
});

test('nonce reuse reveals the private key (P-256 and toy curve)', () => {
  const { jwk } = nodeKey();
  const d = scalarFromJwk(jwk);
  const k = randomScalar(P256.n, nodeRandom);
  const hash = (s) => hashToInt(crypto.createHash('sha256').update(s).digest(), P256.n);
  const [z1, z2] = [hash('message A'), hash('message B')];
  const s1 = ecdsaSign(P256, d, z1, k);
  const s2 = ecdsaSign(P256, d, z2, k);
  assert.equal(s1.r, s2.r);
  const got = recoverFromNonceReuse(P256, z1, s1, z2, s2);
  assert.equal(got.k, k);
  assert.equal(got.d, d);

  const dt = 7n;
  const kt = 10n;
  const a = ecdsaSign(TOY, dt, 3n, kt);
  const b = ecdsaSign(TOY, dt, 5n, kt);
  assert.deepEqual(recoverFromNonceReuse(TOY, 3n, a, 5n, b), { k: kt, d: dt });
});

test('JWK helpers read the same numbers Node exports', () => {
  const { jwk } = nodeKey();
  assert.equal(toHex(bigToBytes(pointFromJwk(jwk).x, 32)), toHex(b64urlToBytes(jwk.x)));
  assert.ok(onCurve(P256, pointFromJwk(jwk)));
  assert.ok(same(mul(P256, scalarFromJwk(jwk), P256.G), pointFromJwk(jwk)));
});

test('real-number chord and tangent land on the curve', () => {
  const a = -3;
  const b = 3;
  const y = (x, s = 1) => s * Math.sqrt(x ** 3 + a * x + b);
  const P = { x: -1, y: y(-1) };
  const Q = { x: 2, y: y(2, -1) };
  for (const [A, B, kind] of [[P, Q, 'add'], [P, P, 'double'], [Q, Q, 'double']]) {
    const r = realAdd(a, A, B);
    assert.equal(r.kind, kind);
    assert.ok(Math.abs(r.y3 ** 2 - (r.x3 ** 3 + a * r.x3 + b)) < 1e-9);
  }
  assert.equal(realAdd(a, P, { x: P.x, y: -P.y }).kind, 'inverse');
});

test('small-field helpers agree with the BigInt implementation', () => {
  const rnd = seeded(7);
  for (let i = 0; i < 6; i++) {
    const c = randomSmallCurve(12 + i, rnd);
    const big = { p: BigInt(c.p), a: BigInt(c.a), b: BigInt(c.b) };
    const G = { x: BigInt(c.G.x), y: BigInt(c.G.y) };
    assert.ok(onCurve(big, G));
    const k = 1 + Math.floor(rnd() * c.p);
    const viaBig = mul(big, BigInt(k), G);
    const viaSmall = smallMul(c, k, c.G);
    if (viaBig === null) assert.equal(viaSmall, null);
    else assert.deepEqual([BigInt(viaSmall.x), BigInt(viaSmall.y)], [viaBig.x, viaBig.y]);
  }
  assert.ok(isSmallPrime(7919) && !isSmallPrime(7917));
});

test('brute force and baby-step giant-step both solve the discrete log', () => {
  const rnd = seeded(2024);
  for (const bits of [8, 10, 12, 14, 16, 18]) {
    const c = randomSmallCurve(bits, rnd);
    assert.equal(c.p >= 2 ** (bits - 1) && c.p < 2 ** bits, true);
    assert.ok(c.p % 4 === 3);
    assert.ok(c.Q !== null);

    const state = { R: c.G, i: 1 };
    let done = false;
    while (!done && state.R !== null) done = bruteForceChunk(c, state, 1000);
    assert.ok(done, `brute force bits=${bits}`);
    assert.ok(smallSame(smallMul(c, state.found, c.G), c.Q));
    assert.ok(state.found <= c.k, 'brute force finds the smallest multiplier');

    const r = bsgs(c);
    assert.ok(r, `bsgs bits=${bits}`);
    assert.ok(smallSame(smallMul(c, r.k, c.G), c.Q));
    assert.ok(r.steps <= 2 * r.m + 2);
    assert.ok(r.m <= Math.ceil(Math.sqrt(c.bound)));
  }
});

test('baby-step giant-step needs far fewer steps than brute force on larger curves', () => {
  const rnd = seeded(99);
  const c = randomSmallCurve(20, rnd);
  const state = { R: c.G, i: 1 };
  while (!bruteForceChunk(c, state, 50000) && state.R !== null);
  const r = bsgs(c);
  assert.ok(r.steps * 10 < state.found, `bsgs ${r.steps} vs brute ${state.found}`);
});

test('rhs and enumerate agree', () => {
  for (const P of enumerate(TOY)) assert.equal(mod(P.y * P.y, TOY.p), rhs(TOY, P.x));
  assert.ok(smallAdd({ p: 17, a: 2, b: 2 }, null, null) === null);
});
