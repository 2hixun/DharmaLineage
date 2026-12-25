// 승려 찾기 입력칸(콤보박스). 첫 화면, 판면, 관계 보기에서 함께 쓴다.
import { h } from './dom.js';
import { search } from './model.js';
import { t, num } from './i18n.js';
import { nameOf, branchDot } from './names.js';

let serial = 0;

export function monkPicker(model, { label, hideLabel = false, value = null, onPick, moreHref = null }) {
  const id = `pick${++serial}`;
  const input = h('input', {
    id, type: 'search', role: 'combobox', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'search',
    'aria-expanded': 'false', 'aria-controls': `${id}-list`, 'aria-autocomplete': 'list', placeholder: t.searchHint,
  });
  if (value) input.value = nameOf(value);
  const list = h('ul', { id: `${id}-list`, role: 'listbox', 'aria-label': label });
  const foot = h('p', { cls: 'pick-foot', role: 'status' });
  const pop = h('div', { cls: 'pick-pop', hidden: true }, list, foot);
  const root = h('div', { cls: 'pick' }, h('label', { for: id, cls: hideLabel ? 'sr' : 'pick-label' }, label), input, pop);
  let hits = [];
  let active = -1;

  const close = () => { pop.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
  const pick = (m) => { input.value = nameOf(m); close(); onPick(m); };
  const mark = (i) => {
    active = i;
    [...list.children].forEach((li, k) => li.setAttribute('aria-selected', String(k === i)));
    const li = list.children[i];
    if (li) { input.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); }
  };
  const show = () => {
    const q = input.value.trim();
    if (!q) { close(); return; }
    hits = search(model, q);
    const top = hits.slice(0, 30);
    list.replaceChildren(...top.map((m, i) => h('li', {
      id: `${id}-${i}`, role: 'option', onpointerdown: (e) => e.preventDefault(), onclick: () => pick(m),
    }, branchDot(m), h('span', { cls: 'pick-name' }, nameOf(m)), h('span', { cls: 'hj' }, m.hanja),
    h('span', { cls: 'pick-sub' }, m.teachers[0] ? t.discipleOf(nameOf(m.teachers[0])) : ''))));
    foot.replaceChildren(!hits.length ? t.noHit(q)
      : hits.length > top.length && moreHref ? h('a', { href: moreHref(q), onclick: close }, t.moreHits(num(hits.length))) : t.hits(num(hits.length)));
    pop.hidden = false;
    list.hidden = !top.length;
    input.setAttribute('aria-expanded', 'true');
    mark(top.length ? 0 : -1);
  };
  input.addEventListener('input', show);
  input.addEventListener('focus', () => { input.select(); });
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    const n = list.children.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (pop.hidden) show(); else if (n) mark((active + (e.key === 'ArrowDown' ? 1 : n - 1)) % n);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (pop.hidden) show();
      if (hits[active]) pick(hits[active]);
    } else if (e.key === 'Escape') { if (!pop.hidden) { e.stopPropagation(); close(); } else input.blur(); }
  });
  root.addEventListener('focusout', (e) => { if (!root.contains(e.relatedTarget)) close(); });
  return { el: root, input, clear() { input.value = ''; close(); } };
}
