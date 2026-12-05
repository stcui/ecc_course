# How Elliptic Curve Cryptography Works — an interactive course

Eight short lessons that let you *do* elliptic-curve cryptography instead of reading about it. Everything runs in the browser with real arithmetic (BigInt), no build step and no runtime dependencies. Same stack and structure as the RSA and SHA-256 courses.

Live: https://ecc-course.stcui.workers.dev/

| # | Lesson | Widget |
|---|--------|--------|
| 1 | A curve with a secret symmetry | real-number curve, `a`/`b` sliders, singular curves |
| 2 | Curves over a finite field | the dots of a curve mod p, Hasse bound, point tester |
| 3 | Adding points: chord and tangent | geometric addition, doubling, the vertical line |
| 4 | Addition and doubling with numbers | every intermediate value of λ, x₃, y₃ on the F₁₇ toy curve, associativity tester |
| 5 | Scalar multiplication | k·G orbit on the toy curve, double-and-add trace, real P-256 |
| 6 | Why the discrete log is hard | brute force vs baby-step giant-step on curves you generate |
| 7 | ECDH: agreeing on a secret in public | toy exchange, then a real P-256 exchange checked against WebCrypto |
| 8 | ECDSA: signing with a curve | sign/verify in our code vs WebCrypto in both directions, nonce-reuse key recovery |

Each lesson ends with a two-question quiz; progress is stored in `localStorage`.

## Run it

```bash
npm run dev      # static server on http://localhost:8080 (npx serve)
npm test         # node --test tests/*.test.mjs  (Node 22+)
npm run deploy   # Cloudflare Workers Static Assets (wrangler.jsonc)
```

WebCrypto needs a secure context, so use `localhost` or HTTPS. The page language follows the browser; override with `?lang=zh|hi|es|fr|en`.

## Layout

```
public/
  index.html            lesson skeleton; text comes from the locale files
  _headers              strict CSP (no inline scripts or styles)
  css/style.css
  js/
    ecc.js              BigInt curve arithmetic, ECDSA, small-field discrete-log tools
    plot.js             SVG helpers (real plane and finite grid)
    realkey.js          lazily generated WebCrypto P-256 key shared by the signature widgets
    i18n.js, quiz.js, quizzes.js, ui.js, main.js
    widgets/            curve, field, chord, addition, scalar, dlog, ecdh, ecdsa, nonce
    locales/            en (reference), zh, hi, es, fr
tests/
  ecc.test.mjs          math: group law, P-256 vs Node crypto, ECDH, ECDSA both ways, nonce reuse, BSGS
  i18n.test.mjs         locale parity: keys, placeholders, markup, quiz answer ranges
  keys.test.mjs         every key used in code or HTML exists in English
```

## Translating

Add `public/js/locales/<code>.js` with the same keys as `en.js`, register it in `LANGUAGES`/`DICTS` in `js/i18n.js`, and `npm test` will tell you what is missing. Markup in strings: `**bold**`, `*em*`, `` `code` ``, `[text](https://url)`, `{param}`, `\n`. Do not use `*` for multiplication inside strings.

## Notes

The curve code is written for clarity. It is not constant-time and must not be used to protect real secrets; use a vetted library in production.
