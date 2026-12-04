import { ANSWERS } from './quizzes.js';
import { mountQuiz, lessonDone, progress } from './quiz.js';
import { h } from './ui.js';
import { LANGUAGES, detectLanguage, setLang, getLang, t, applyStatic } from './i18n.js';

import * as curve from './widgets/curve.js';
import * as field from './widgets/field.js';
import * as chord from './widgets/chord.js';
import * as addition from './widgets/addition.js';
import * as scalar from './widgets/scalar.js';
import * as dlog from './widgets/dlog.js';
import * as ecdh from './widgets/ecdh.js';
import * as ecdsa from './widgets/ecdsa.js';
import * as nonce from './widgets/nonce.js';

const WIDGETS = { curve, field, chord, addition, scalar, dlog, ecdh, ecdsa, nonce };

const lessons = [...document.querySelectorAll('section.lesson')];
const nav = document.querySelector('#toc');
const bar = document.querySelector('#progressbar > i');
const progressText = document.querySelector('#progresstext');
const congrats = document.querySelector('#congrats');
const langSelect = document.querySelector('#lang');
let navLinks = [];

// ---- (Re)build everything that contains translated text ---------------------
function buildNav() {
  nav.replaceChildren();
  navLinks = lessons.map((sec) => {
    const a = h('a', { href: `#${sec.id}` }, h('span', { class: 'tick' }), h('span', {}, t(`${sec.id}.title`)));
    nav.append(h('li', {}, a));
    return a;
  });
}

function refreshProgress() {
  let done = 0;
  lessons.forEach((sec, i) => {
    const ok = lessonDone(sec.id);
    navLinks[i].classList.toggle('done', ok);
    if (ok) done++;
  });
  const total = lessons.filter((s) => ANSWERS[s.id]).length;
  bar.style.width = `${(done / total) * 100}%`;
  progressText.textContent = t('side.progress', { done, total });
  congrats.hidden = done !== total;
}

function mountWidgets() {
  for (const el of document.querySelectorAll('[data-widget]')) {
    const w = WIDGETS[el.dataset.widget];
    el.replaceChildren();
    if (!w) {
      console.warn('Unknown widget', el.dataset.widget);
      continue;
    }
    try {
      w.mount(el);
    } catch (err) {
      console.error(err);
      el.append(h('p', { class: 'muted' }, `⚠ ${err.message}`));
    }
  }
}

function render() {
  applyStatic();
  buildNav();
  for (const sec of lessons) {
    const mount = sec.querySelector('[data-quiz]');
    if (mount && ANSWERS[sec.id]) mountQuiz(mount, sec.id, refreshProgress);
  }
  refreshProgress();
}

// ---- boot ---------------------------------------------------------------------
setLang(detectLanguage(), { persist: false });

langSelect.append(...LANGUAGES.map((l) => h('option', { value: l.code }, l.name)));
langSelect.value = getLang();

render();
mountWidgets();

langSelect.addEventListener('change', () => {
  setLang(langSelect.value);
  render();
  mountWidgets();
});

document.querySelector('#resetprogress').addEventListener('click', () => {
  if (confirm(t('side.confirm'))) {
    progress.reset();
    location.reload();
  }
});

// Highlight the lesson currently in view.
const io = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        navLinks.forEach((a) => a.classList.remove('active'));
        navLinks[lessons.indexOf(e.target)]?.classList.add('active');
      }
    }
  },
  { rootMargin: '-35% 0px -60% 0px' },
);
lessons.forEach((s) => io.observe(s));
