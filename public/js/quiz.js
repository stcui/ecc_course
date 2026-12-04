import { h } from './ui.js';
import { t } from './i18n.js';
import { ANSWERS } from './quizzes.js';

const KEY = 'ecc-course:v1';

export const progress = {
  data: (() => {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || {};
    } catch {
      return {};
    }
  })(),
  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      /* storage unavailable (private mode) — progress simply won't persist */
    }
  },
  reset() {
    this.data = {};
    this.save();
  },
};

/** Render the quiz for a lesson in the current language. */
export function mountQuiz(root, lessonId, onChange) {
  const answers = ANSWERS[lessonId] || [];
  const cards = answers.map((answer, qi) => {
    const id = `${lessonId}:${qi}`;
    const base = `quiz.${lessonId}.${qi}`;
    const options = t(`${base}.o`);
    const feedback = h('p', { class: 'feedback', 'aria-live': 'polite' });
    const buttons = options.map((text, oi) => h('button', { class: 'opt', type: 'button', onclick: () => choose(oi) }, text));

    function lock() {
      buttons.forEach((b, i) => {
        b.disabled = true;
        if (i === answer) b.classList.add('right');
      });
      feedback.className = 'feedback good';
      feedback.textContent = '✓ ' + t(`${base}.why`);
    }

    function choose(oi) {
      if (oi === answer) {
        progress.data[id] = true;
        progress.save();
        lock();
        onChange();
      } else {
        buttons[oi].classList.add('wrong');
        buttons[oi].disabled = true;
        feedback.className = 'feedback bad';
        feedback.textContent = t('qz.wrong');
      }
    }

    if (progress.data[id]) lock();
    return h('div', { class: 'qcard' }, h('p', { class: 'qtext' }, t(`${base}.q`)), h('div', { class: 'opts' }, buttons), feedback);
  });
  root.replaceChildren(h('div', { class: 'quizhead' }, t('qz.head')), ...cards);
}

export const lessonDone = (id) => (ANSWERS[id] || []).every((_, i) => progress.data[`${id}:${i}`]);
