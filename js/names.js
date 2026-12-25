// 승려 이름과 주소, 갈래를 화면에 적는 방식을 한곳에 모은다.
import { h } from './dom.js';
import { BRANCH } from './model.js';
import { t, lang } from './i18n.js';
import { romanize } from './text.js';

export const nameOf = (m) => (lang === 'en' ? m.roman : m.name);
export const hrefOf = (m) => `#/monk/${m.id}`;
export const branchName = (m) => t.branch[m.branch];
/** 원문의 문파 표제. 영어 화면에서는 '월저 문파'를 'Woljeo branch'로 적는다. */
export const schoolName = (school) => (lang === 'en' && school
  ? `${school.replace(/\s*문파$/, '').replace(/[가-힣]+/g, romanize).replace('(', ' (')} branch` : school);
export const branchDot = (m) => h('i', { cls: 'dot', style: { background: BRANCH[m.branch].color }, title: branchName(m) });

export const monkLink = (m, href = hrefOf(m)) => h('a', { href, cls: 'monk' },
  h('span', {}, nameOf(m)), ' ', h('span', { cls: 'hj', lang: 'zh-Hant' }, m.hanja));

export function lifeText(m) {
  if (!m.birth && !m.death) return '';
  const short = (s) => (lang === 'en' ? s.replace(/(\d+)년/, '$1').replace(/\s*(\d+)월/, '.$1').replace(/\s*(\d+)일/, '.$1') : s);
  return `${short(m.birth) || t.unknown} – ${short(m.death) || t.unknown}`;
}
