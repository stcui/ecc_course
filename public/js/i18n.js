// Minimal i18n: flat key → string dictionaries, plural helper and a tiny
// markup language so translators never touch HTML.
//
//   **bold**   *emphasis*   `code`   [text](https://url)   {param}   \n
//
import { h } from './ui.js';
import en from './locales/en.js';
import zh from './locales/zh.js';
import hi from './locales/hi.js';
import es from './locales/es.js';
import fr from './locales/fr.js';

export const LANGUAGES = [
  { code: 'en', name: 'English', locale: 'en-US' },
  { code: 'zh', name: '中文（简体）', locale: 'zh-CN' },
  { code: 'hi', name: 'हिन्दी', locale: 'hi-IN' },
  { code: 'es', name: 'Español', locale: 'es-ES' },
  { code: 'fr', name: 'Français', locale: 'fr-FR' },
];

const DICTS = { en, zh, hi, es, fr };
const STORAGE_KEY = 'ecc-course:lang';

let lang = 'en';

export const getLang = () => lang;
const info = () => LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];

export function detectLanguage() {
  const supported = new Set(LANGUAGES.map((l) => l.code));
  const fromUrl = new URLSearchParams(location.search).get('lang');
  if (supported.has(fromUrl)) return fromUrl;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (supported.has(saved)) return saved;
  } catch {
    /* storage unavailable */
  }
  for (const tag of navigator.languages || [navigator.language]) {
    const code = String(tag || '').slice(0, 2).toLowerCase();
    if (supported.has(code)) return code;
  }
  return 'en';
}

export function setLang(code, { persist = true } = {}) {
  lang = DICTS[code] ? code : 'en';
  document.documentElement.lang = info().locale;
  if (persist) {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* ignore */
    }
  }
}

function interpolate(str, params) {
  return str.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m));
}

/** Plain-text lookup (falls back to English, then to the key itself). */
export function t(key, params = {}) {
  const v = DICTS[lang][key] ?? DICTS.en[key] ?? key;
  return typeof v === 'string' ? interpolate(v, params) : v;
}

/** Plural lookup: tn('unit.byte', 3) uses 'unit.byte.one' / 'unit.byte.other'. */
export function tn(key, n, params = {}) {
  const cat = new Intl.PluralRules(info().locale).select(n);
  const k = DICTS[lang][`${key}.${cat}`] !== undefined || DICTS.en[`${key}.${cat}`] !== undefined ? `${key}.${cat}` : `${key}.other`;
  return t(k, { n: fmt(n), ...params });
}

export const fmt = (n) => Number(n).toLocaleString(info().locale);

const TOKEN = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\(https?:[^)]+\)|\{\w+\}|\n)/g;

/** Turn a translated string with light markup into DOM nodes. */
export function rich(str, params = {}) {
  return String(str)
    .split(TOKEN)
    .filter((s) => s !== '')
    .map((part) => {
      if (part === '\n') return document.createElement('br');
      if (part.startsWith('**')) return h('strong', {}, ...rich(part.slice(2, -2), params));
      if (part.startsWith('*')) return h('em', {}, ...rich(part.slice(1, -1), params));
      if (part.startsWith('`')) return h('code', {}, interpolate(part.slice(1, -1), params));
      if (part.startsWith('[')) {
        const m = part.match(/^\[([^\]]+)\]\((.+)\)$/);
        return h('a', { href: m[2], target: '_blank', rel: 'noopener' }, m[1]);
      }
      const p = part.match(/^\{(\w+)\}$/);
      if (p && p[1] in params) {
        const v = params[p[1]];
        return v instanceof Node ? v.cloneNode(true) : String(v);
      }
      return part;
    });
}

/** rich(t(key)) in one call. Use `nodes('key', {param})` inside h(...). */
export const nodes = (key, params = {}) => rich(t(key), params);

/** Fill every [data-i18n] element in the static HTML. */
export function applyStatic(root = document) {
  for (const el of root.querySelectorAll('[data-i18n]')) {
    el.replaceChildren(...rich(t(el.dataset.i18n), { ...el.dataset }));
  }
  for (const el of root.querySelectorAll('[data-i18n-aria]')) {
    el.setAttribute('aria-label', t(el.dataset.i18nAria));
  }
  document.title = t('meta.title');
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('meta.description'));
  document.querySelector('meta[property="og:title"]')?.setAttribute('content', t('meta.title'));
  document.querySelector('meta[property="og:description"]')?.setAttribute('content', t('meta.ogdescription'));
}
