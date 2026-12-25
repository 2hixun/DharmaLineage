// 계보도 옆과 위에 놓이는 글 중심 화면들: 승려 정보, 판면, 관계, 명단, 통계.
import { h, toast, saveFile } from './dom.js';
import { t, num, lang } from './i18n.js';
import { BRANCHES, BRANCH, lineage, relation, descendants, search } from './model.js';
import { nameOf, monkLink, hrefOf, branchName, schoolName, branchDot, lifeText } from './names.js';
import { displayName, romanize } from './text.js';
import { monkPicker } from './picker.js';

const KABC = 'https://kabc.dongguk.edu/viewer/view?dataId=';
const EDITIONS = {
  '동국대Ⓐ': `${KABC}ABC_NC_08185_0001&imgId=ABC_NC_08185_0001_0001`,
  '동국대Ⓑ': `${KABC}ABC_NC_01184_0001`,
  '동국대Ⓒ': `${KABC}ABC_NC_03102_0001`,
  '동국대Ⓓ': `${KABC}ABC_NC_06975_0001&imgId=ABC_NC_06975_0001_0001`,
  '규장각Ⓐ': 'https://kyudb.snu.ac.kr/book/view.do?book_cd=GR30520_00',
};
const out = (href, text) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text);

function noteText(note) {
  return note.split(/\/(?!\d)/).map((s) => s.trim()).filter(Boolean).map((para) => h('p', {},
    para.split(/((?:동국대|규장각)[Ⓐ-Ⓓ])/).map((s) => (EDITIONS[s] ? out(EDITIONS[s], s) : s))));
}

export function generationText(m) {
  if (m.generation == null) return '';
  return t.genText(baseName(m), m.generation);
}
function baseName(m) {
  if (m.generationBase && m.printedGeneration != null) return lang === 'en' ? ({ 청허: 'Cheongheo', 부휴: 'Buhyu' }[m.generationBase] ?? m.generationBase) : m.generationBase;
  return m.base ? nameOf(m.base).split(' ')[0] : '';
}

// ── 승려 정보 ───────────────────────────────────────────────
export function monkPanel(m, { root }) {
  const fact = (k, ...v) => h('div', {}, h('dt', {}, k), h('dd', {}, ...v));
  const life = lifeText(m);
  const line = lineage(m);
  const mates = [...new Set(m.teachers.flatMap((x) => x.disciples))].filter((x) => x !== m);
  const names = (list) => h('ul', { cls: 'names' }, list.map((x) => h('li', {}, monkLink(x), x.disciples.length ? h('small', {}, num(x.disciples.length)) : null)));
  const report = () => {
    const u = new URL('https://github.com/2hixun/DharmaLineage_forReaders/issues/new');
    u.searchParams.set('title', `[${m.name} ${m.hanja}] `);
    u.searchParams.set('body', `승려: ${m.name}(${m.hanja}), id ${m.id}\n주소: ${location.href}\n\n고칠 내용:\n\n근거(원문 면수, 이본, 문헌):\n`);
    return u.href;
  };
  const former = [...new Set(m.oldLabels.map(displayName))].filter((x) => x !== m.name).map((x) => (lang === 'en' ? `${romanize(x)} ${x}` : x));
  let genNote = null;
  if (m.printedGeneration != null) {
    genNote = m.computedGeneration != null && m.computedGeneration !== m.printedGeneration ? t.genDiffers(m.computedGeneration) : t.genPrinted;
  } else if (m.generation != null) genNote = t.genComputed;

  return [
    h('header', { cls: 'monk-head' },
      h('p', { cls: 'monk-hanja', lang: 'zh-Hant' }, m.hanja),
      h('h2', { tabindex: '-1' }, nameOf(m)),
      lang === 'en' ? h('p', { cls: 'monk-alt' }, m.name) : null),
    h('dl', { cls: 'facts' },
      m.branch !== 'other' ? fact(t.line, branchDot(m), branchName(m)) : null,
      m.school ? fact(t.school, schoolName(m.school)) : null,
      m.generation != null ? fact(t.generation, generationText(m), h('small', {}, genNote)) : null,
      life ? fact(t.life, life) : null,
      fact(t.disciples, m.disciples.length ? t.withDesc(num(m.disciples.length), num(m.descendantCount)) : t.noDisc),
      m.folio ? fact(t.folio, m.imageNo
        ? out(`${KABC}ABC_NC_08185_0001&imgId=ABC_NC_08185_0001_${m.imageNo}`, `${m.folio} ${t.viewImage}`) : m.folio) : null,
      former.length ? fact(t.formerName, former.join(', ')) : null,
      m.authorityId ? fact(t.authority, out(`https://authority.dila.edu.tw/person/?fromInner=${encodeURIComponent(m.authorityId)}`, `${t.dila} ${m.authorityId}`),
        m.authorityMatch === 'confirmed' ? null : h('small', {}, t.candidate)) : null),
    h('div', { cls: 'actions' },
      m.disciples.length > 1 && root !== m ? h('a', { cls: 'btn', href: `#/tree/${m.id}` }, t.actFocus) : null,
      m.disciples.length ? h('a', { cls: 'btn', href: `#/page/${m.id}` }, t.actPage) : null,
      h('a', { cls: 'btn', href: `#/relation/${m.id}` }, t.actRelation),
      h('button', { cls: 'btn', type: 'button', onclick: async () => {
        const u = new URL(location.href); u.hash = `/monk/${m.id}`;
        try { await navigator.clipboard.writeText(u.href); toast(t.copied); } catch { toast(t.copyFail); }
      } }, t.actCopy)),
    m.original || m.translation ? h('section', {}, h('h3', {}, t.annotation),
      m.translation ? h('p', { cls: 'prose', lang: 'ko' }, m.translation) : null,
      m.original ? h('p', { cls: 'prose classical', lang: 'zh-Hant' }, m.original) : null) : null,
    m.note ? h('section', {}, h('h3', {}, t.note), h('div', { cls: 'prose', lang: 'ko' }, noteText(m.note))) : null,
    h('section', {}, h('h3', {}, t.lineage),
      line.length > 1 ? h('ol', { cls: 'chain' }, line.map((x) => h('li', { 'aria-current': x === m ? 'true' : null }, x === m ? h('span', {}, nameOf(x), ' ', h('span', { cls: 'hj' }, x.hanja)) : monkLink(x))))
        : h('p', {}, t.rootMonk)),
    m.teachers.length > 1 ? h('section', {}, h('h3', {}, t.twoTeachers), names(m.teachers)) : null,
    m.disciples.length ? h('section', {}, h('h3', {}, `${t.disciples} ${num(m.disciples.length)}`), names(m.disciples)) : null,
    mates.length ? h('details', {}, h('summary', {}, `${t.siblings} ${num(mates.length)}`), names(mates)) : null,
    h('p', { cls: 'report' }, out(report(), t.actReport)),
  ];
}

// ── 판면으로 읽기 ─────────────────────────────────────────────
const CJK = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const cjkNum = (n) => (n < 10 ? CJK[n] : n < 20 ? `十${CJK[n - 10]}` : `${CJK[Math.floor(n / 10)]}十${CJK[n % 10]}`);

// 활자가 없어 ▼(…)로 풀어 적은 글자는 판면에서 조판 관례대로 〓로 둔다. 풀이는 승려 정보에 있다.
const typeset = (hanja) => hanja.replace(/▼\((?:[^()]|\([^()]*\))*\)/g, '〓');

export function pageView(model, m) {
  // 책처럼 한 세대를 다 적은 뒤 다음 세대로 내려간다.
  const masters = [];
  const queue = [m];
  const seen = new Set(queue);
  for (let i = 0; i < queue.length; i++) {
    if (queue[i].disciples.length) masters.push(queue[i]);
    for (const d of queue[i].disciples) if (!seen.has(d)) { seen.add(d); queue.push(d); }
  }
  const sheet = h('div', { cls: 'sheet', lang: 'zh-Hant' });
  const scroller = h('div', { cls: 'sheet-scroll', tabindex: '0', role: 'region', 'aria-label': t.pageTitle }, sheet);
  const cell = (x) => h('a', { cls: 'cell', href: hrefOf(x), title: nameOf(x) }, h('span', { cls: 'cell-hj' }, typeset(x.hanja)), h('span', { cls: 'cell-ko', lang: lang === 'en' ? 'ko-Latn' : 'ko' }, nameOf(x)));
  let shown = 0;
  let lastGen = null;
  const more = h('button', { cls: 'btn', type: 'button', onclick: () => add() });
  const add = () => {
    for (const master of masters.slice(shown, shown + 60)) {
      const gen = master.disciples[0].generation;
      sheet.append(h('section', { cls: 'gate' },
        h('h2', { cls: 'gate-head' }, h('a', { href: hrefOf(master), title: nameOf(master) },
          h('span', { cls: 'cell-hj' }, typeset(master.hanja), h('span', { cls: 'si' }, t.si)), h('span', { cls: 'cell-ko', lang: 'ko' }, nameOf(master))),
        gen && gen !== lastGen ? h('span', { cls: 'gen' }, t.worldGen(cjkNum(gen))) : null),
        master.disciples.map(cell)));
      lastGen = gen;
    }
    shown = Math.min(masters.length, shown + 60);
    more.hidden = shown >= masters.length;
    more.textContent = t.pageMore(num(masters.length - shown));
  };
  add();
  const picker = monkPicker(model, { label: t.pagePick, value: m, onPick: (x) => { location.hash = `/page/${x.id}`; } });
  const readings = h('input', { type: 'checkbox', checked: true, onchange: (e) => sheet.classList.toggle('no-ko', !e.target.checked) });
  return h('article', { cls: 'view page-view' },
    h('h1', {}, t.pageTitle), h('p', { cls: 'lead' }, t.pageLead),
    h('div', { cls: 'tools' }, picker.el, h('label', { cls: 'check' }, readings, t.readings)),
    masters.length ? [scroller, h('div', { cls: 'tools' }, more)] : h('p', { cls: 'empty' }, t.pageEmpty(nameOf(m))));
}

// ── 두 승려의 관계 ─────────────────────────────────────────────
export function relationView(model, a, b, { showOnMap }) {
  const go = (x, y) => { location.hash = `/relation/${x?.id ?? '-'}/${y?.id ?? '-'}`; };
  const result = [];
  if (a && b) {
    const r = a === b ? undefined : relation(a, b);
    if (a === b) result.push(h('p', { cls: 'verdict' }, t.relSame));
    else if (!r) result.push(h('p', { cls: 'verdict' }, t.relNone(nameOf(a), nameOf(b))));
    else {
      const na = r.toA.length - 1, nb = r.toB.length - 1;
      const text = !na ? t.relDirect(nameOf(a), nameOf(b), nb) : !nb ? t.relDirect(nameOf(b), nameOf(a), na)
        : na === 1 && nb === 1 ? t.relSibling(nameOf(r.common)) : t.relCommon(nameOf(r.common), nameOf(a), na, nameOf(b), nb);
      const col = (path) => h('ol', { cls: 'leg' }, path.slice(1).map((x) => h('li', {}, monkLink(x), h('small', {}, generationText(x)))));
      const set = new Set([...r.toA, ...r.toB]);
      const pairs = [r.toA, r.toB].flatMap((p) => p.slice(1).map((x, i) => [p[i], x]));
      result.push(h('p', { cls: 'verdict' }, text),
        h('div', { cls: 'fork' }, h('p', { cls: 'fork-top' }, monkLink(r.common)), h('div', { cls: `legs${na && nb ? '' : ' one'}` }, na ? col(r.toA) : null, nb ? col(r.toB) : null)),
        h('div', { cls: 'tools' }, h('button', { cls: 'btn solid', type: 'button', onclick: () => showOnMap(set, pairs) }, t.relOnMap),
          h('button', { cls: 'btn', type: 'button', onclick: () => go(b, a) }, t.relSwap)));
    }
  } else {
    const ex = [['1202', '2864'], ['94', '1007'], ['2806', '1043']].map((p) => p.map((id) => model.byId.get(id))).filter((p) => p.every(Boolean));
    result.push(h('h2', {}, t.relTry), h('ul', { cls: 'examples' }, ex.map(([x, y]) => h('li', {}, h('a', { href: `#/relation/${x.id}/${y.id}` }, `${nameOf(x)}, ${nameOf(y)}`)))));
  }
  return h('article', { cls: 'view relation-view' }, h('h1', {}, t.relTitle), h('p', { cls: 'lead' }, t.relLead),
    h('div', { cls: 'pair' },
      monkPicker(model, { label: t.relA, value: a, onPick: (x) => go(x, b) }).el,
      monkPicker(model, { label: t.relB, value: b, onPick: (x) => go(a, x) }).el),
    result);
}

// ── 명단 ───────────────────────────────────────────────────
const csvCell = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export function listView(model, params, { showOnMap }) {
  const state = {
    q: params.get('q') ?? '', branch: params.get('branch') ?? '', school: params.get('school') ?? '', gen: params.get('gen') ?? '', under: params.get('under') ?? '',
    has: new Set((params.get('has') ?? '').split(',').filter(Boolean)), sort: params.get('sort') ?? '',
  };
  const under = model.byId.get(state.under);
  const tests = { dates: (m) => m.birth || m.death, anno: (m) => m.original, edition: (m) => m.editionNote, note: (m) => m.note, disc: (m) => m.disciples.length };
  const sorts = {
    name: (a, b) => nameOf(a).localeCompare(nameOf(b), lang), gen: (a, b) => (a.generation ?? 99) - (b.generation ?? 99),
    life: (a, b) => (a.birthYear ?? a.deathYear ?? 9999) - (b.birthYear ?? b.deathYear ?? 9999), disc: (a, b) => b.disciples.length - a.disciples.length,
    desc: (a, b) => b.descendantCount - a.descendantCount,
  };
  const schools = [...new Set(model.monks.map((m) => m.school).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
  let rows = [];
  const body = h('tbody');
  const count = h('p', { cls: 'count', role: 'status' });
  const empty = h('p', { cls: 'empty', hidden: true }, t.listEmpty);
  const sentinel = h('div', { cls: 'sentinel' });
  const row = (m) => h('tr', {},
    h('th', { scope: 'row' }, h('a', { href: hrefOf(m) }, nameOf(m))), h('td', { cls: 'hj' }, m.hanja),
    h('td', {}, branchDot(m), branchName(m)), schools.length ? h('td', {}, schoolName(m.school)) : null, h('td', { cls: 'n' }, m.generation != null ? t.genN(m.generation) : ''),
    h('td', {}, m.teachers.map((x, i) => [i ? ', ' : '', h('a', { href: hrefOf(x) }, nameOf(x))])),
    h('td', { cls: 'n' }, m.disciples.length ? num(m.disciples.length) : ''), h('td', { cls: 'n' }, m.descendantCount ? num(m.descendantCount) : ''), h('td', {}, lifeText(m)));
  const grow = () => { const n = body.children.length; body.append(...rows.slice(n, n + 120).map(row)); };
  const update = () => {
    const pool = state.q.trim() ? search(model, state.q) : model.monks;
    const below = under && descendants(under);
    rows = pool.filter((m) => (!state.branch || m.branch === state.branch) && (!state.school || m.school === state.school) && (!state.gen || String(m.generation) === state.gen)
      && (!below || below.has(m)) && [...state.has].every((k) => !tests[k] || tests[k](m)));
    if (sorts[state.sort]) rows = [...rows].sort(sorts[state.sort]);
    body.replaceChildren();
    grow();
    count.textContent = t.listCount(num(rows.length), num(model.monks.length));
    empty.hidden = rows.length > 0;
    table.hidden = !rows.length;
    for (const b of buttons) b.disabled = !rows.length;
    heads.forEach((b) => b.parentElement.setAttribute('aria-sort', b.dataset.sort === state.sort ? (['disc', 'desc'].includes(state.sort) ? 'descending' : 'ascending') : 'none'));
    const p = new URLSearchParams();
    for (const k of ['q', 'branch', 'school', 'gen', 'under', 'sort']) if (state[k]) p.set(k, state[k]);
    if (state.has.size) p.set('has', [...state.has].join(','));
    history.replaceState(null, '', `#/list${p.size ? `?${p}` : ''}`);
  };
  const heads = [];
  const th = (label, sort, cls) => {
    if (!sort) return h('th', { scope: 'col', cls }, label);
    const b = h('button', { type: 'button', 'data-sort': sort, onclick: () => { state.sort = state.sort === sort ? '' : sort; update(); } }, label);
    heads.push(b);
    return h('th', { scope: 'col', cls }, b);
  };
  const table = h('table', { cls: 'monks' }, h('thead', {}, h('tr', {}, th(t.name, 'name'), th(t.hanja), th(t.line), schools.length ? th(t.school) : null, th(t.generation, 'gen', 'n'), th(t.teacher), th(t.disciples, 'disc', 'n'), th(t.descend, 'desc', 'n'), th(t.life, 'life'))), body);
  const select = (label, key, options) => h('label', { cls: 'field' }, h('span', {}, label), h('select', { onchange: (e) => { state[key] = e.target.value; update(); } },
    h('option', { value: '' }, t.all), options.map(([v, text]) => h('option', { value: v, selected: v === state[key] }, text))));
  const gens = [...new Set(model.monks.map((m) => m.generation).filter((g) => g != null))].sort((a, b) => a - b);
  const text = h('input', { type: 'search', value: state.q, oninput: (e) => { state.q = e.target.value; update(); } });
  const save = () => {
    const cols = ['id', 'label', 'hanzi', 'branch', 'school', 'generation', 'generationSource', 'folio', 'authorityId', 'authorityMatch', 'teachers', 'teacherIds', 'disciples', 'descendants', 'birthDate', 'deathDate', 'originAnnotation', 'transAnnotation', 'note'];
    const lines = rows.map((m) => [m.id, m.label, m.hanja, branchName(m), m.school, m.generation, m.generation == null ? '' : m.printedGeneration != null ? 'printed' : 'computed', m.folio, m.authorityId, m.authorityMatch,
      m.teachers.map((x) => x.label).join('; '), m.teachers.map((x) => x.id).join('; '), m.disciples.length, m.descendantCount, m.birth, m.death, m.original, m.translation, m.note]);
    saveFile('haedong-wonlyu-monks.csv', new Blob(['\uFEFF', [cols, ...lines].map((l) => l.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv' }));
  };
  const buttons = [h('button', { cls: 'btn solid', type: 'button', onclick: save }, t.download), h('button', { cls: 'btn', type: 'button', onclick: () => showOnMap(new Set(rows)) }, t.onMap)];
  const el = h('article', { cls: 'view list-view' }, h('h1', {}, t.listTitle),
    h('div', { cls: 'filters' },
      h('label', { cls: 'field grow' }, h('span', {}, t.filterText), text),
      select(t.line, 'branch', BRANCHES.map((b) => [b.key, t.branch[b.key]])),
      schools.length ? select(t.school, 'school', schools.map((s) => [s, schoolName(s)])) : null, select(t.generation, 'gen', gens.map((g) => [String(g), t.genN(g)])),
      h('fieldset', {}, [['dates', t.fDates], ['anno', t.fAnno], ['note', t.fNote], ['edition', t.fEdition], ['disc', t.fDisc]].map(([k, l]) => h('label', { cls: 'check' },
        h('input', { type: 'checkbox', checked: state.has.has(k), onchange: (e) => { state.has[e.target.checked ? 'add' : 'delete'](k); update(); } }), l))),
      under ? h('p', { cls: 'under' }, t.under(nameOf(under))) : null),
    h('div', { cls: 'tools' }, count, buttons, h('a', { cls: 'btn', href: '#/list', onclick: (e) => { if (location.hash === '#/list') e.preventDefault(); } }, t.reset)),
    h('div', { cls: 'table-wrap' }, table), empty, sentinel);
  update();
  new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) grow(); }, { rootMargin: '600px' }).observe(sentinel);
  return el;
}

// ── 통계 ───────────────────────────────────────────────────
function tipFor(fig) {
  const tip = h('div', { cls: 'tip', hidden: true });
  fig.append(tip);
  return (el, lines) => {
    const show = () => {
      tip.replaceChildren(...lines.map((l, i) => h(i ? 'span' : 'strong', {}, l)));
      tip.hidden = false;
      const f = fig.getBoundingClientRect(), r = el.getBoundingClientRect();
      tip.style.left = `${Math.max(0, Math.min(f.width - tip.offsetWidth, r.left - f.left + r.width / 2 - tip.offsetWidth / 2))}px`;
      tip.style.top = `${r.top - f.top - tip.offsetHeight - 6}px`;
    };
    const hide = () => { tip.hidden = true; };
    el.addEventListener('pointerenter', show); el.addEventListener('pointerleave', hide);
    el.addEventListener('focus', show); el.addEventListener('blur', hide);
  };
}
const dataTable = (head, rows) => h('details', { cls: 'as-table' }, h('summary', {}, t.asTable), h('div', { cls: 'table-wrap' }, h('table', {},
  h('thead', {}, h('tr', {}, head.map((x) => h('th', { scope: 'col' }, x)))), h('tbody', {}, rows.map((r) => h('tr', {}, r.map((x, i) => h(i ? 'td' : 'th', i ? { cls: 'n' } : { scope: 'row' }, x))))))));

function generationChart(model) {
  const used = BRANCHES.filter((b) => ['songun', 'pyeonyang', 'jeonggwan', 'soyo', 'buhyu', 'other'].includes(b.key));
  const byGen = new Map();
  for (const m of model.monks) {
    if (m.generation == null || m.generation < 1) continue;
    if (!byGen.has(m.generation)) byGen.set(m.generation, {});
    const o = byGen.get(m.generation);
    o[m.branch] = (o[m.branch] ?? 0) + 1;
  }
  const gens = [...byGen.keys()].sort((a, b) => a - b);
  const total = (g) => used.reduce((s, b) => s + (byGen.get(g)[b.key] ?? 0), 0);
  const max = Math.max(...gens.map(total));
  const fig = h('figure', { cls: 'chart' });
  const tip = tipFor(fig);
  fig.append(h('ul', { cls: 'key' }, used.map((b) => h('li', {}, h('i', { cls: 'dot', style: { background: b.color } }), t.branch[b.key]))),
    h('div', { cls: 'cols' }, gens.map((g) => h('div', { cls: 'col' }, h('span', { cls: 'col-n' }, num(total(g))),
      h('div', { cls: 'stack', style: { height: `${(total(g) / max) * 220}px` } }, [...used].reverse().filter((b) => byGen.get(g)[b.key]).map((b) => {
        const n = byGen.get(g)[b.key];
        const seg = h('a', { href: `#/list?branch=${b.key}&gen=${g}`, style: { 'flex-grow': n, background: b.color }, 'aria-label': `${t.genN(g)} ${t.branch[b.key]} ${t.people(num(n))}` });
        tip(seg, [t.people(num(n)), `${t.branch[b.key]}, ${t.genN(g)}`]);
        return seg;
      })), h('span', { cls: 'col-x' }, t.genN(g))))));
  return [fig, dataTable([t.generation, ...used.map((b) => t.branch[b.key]), t.total], gens.map((g) => [t.genN(g), ...used.map((b) => num(byGen.get(g)[b.key] ?? 0)), num(total(g))]))];
}

function rankChart(model) {
  const holder = h('div');
  const draw = (key) => {
    const value = (m) => (key === 'all' ? m.descendantCount : m.disciples.length);
    // 법손 전체로 세면 외줄기 윗대가 줄줄이 앞서므로 청허·부휴부터 센다.
    const top = model.monks.filter((m) => key !== 'all' || m.base).sort((a, b) => value(b) - value(a)).slice(0, 15);
    holder.replaceChildren(h('ol', { cls: 'bars' }, top.map((m) => h('li', {}, monkLink(m), h('span', { cls: 'bar-track' },
      h('span', { cls: 'bar', style: { width: `${(value(m) / value(top[0])) * 100}%`, background: BRANCH[m.branch].color } }), h('b', {}, num(value(m))))))));
  };
  draw('direct');
  const radio = (k, l) => h('label', {}, h('input', { type: 'radio', name: 'rank', checked: k === 'direct', onchange: () => draw(k) }), h('span', {}, l));
  return [h('div', { cls: 'seg', role: 'radiogroup', 'aria-label': t.st2 }, radio('direct', t.st2a), radio('all', t.st2b)), holder];
}

function lifeChart(model) {
  const list = model.monks.filter((m) => m.birthYear || m.deathYear).sort((a, b) => (a.birthYear ?? a.deathYear - 60) - (b.birthYear ?? b.deathYear - 60));
  const y0 = 1300, y1 = 1800;
  const at = (y) => `${((y - y0) / (y1 - y0)) * 100}%`;
  const fig = h('figure', { cls: 'chart lives' });
  const tip = tipFor(fig);
  const ticks = [1300, 1400, 1500, 1600, 1700, 1800];
  fig.append(h('div', { cls: 'axis' }, h('span'), h('div', {}, ticks.map((y) => h('i', { style: { left: at(y) } }, y)))),
    h('ul', {}, list.map((m) => {
      const b = m.birthYear, d = m.deathYear;
      const mark = b && d ? h('a', { href: hrefOf(m), cls: 'span', style: { left: at(b), width: `${((d - b) / (y1 - y0)) * 100}%`, background: BRANCH[m.branch].color }, 'aria-label': `${nameOf(m)} ${b}–${d}` })
        : h('a', { href: hrefOf(m), cls: 'point', style: { left: at(b ?? d), background: BRANCH[m.branch].color }, 'aria-label': `${nameOf(m)} ${b ?? ''}–${d ?? ''}` });
      // 세는나이
      tip(mark, [`${b ?? t.unknown} – ${d ?? t.unknown}`, nameOf(m), branchName(m), ...(b && d ? [t.years(d - b + 1)] : [])]);
      return h('li', {}, h('a', { href: hrefOf(m) }, nameOf(m)), h('div', { cls: 'lane' }, ticks.map((y) => h('i', { cls: 'tick', style: { left: at(y) } })), h('i', { cls: 'ref', style: { left: at(1764) } }), mark));
    })), h('p', { cls: 'ref-key' }, h('i', { cls: 'ref' }), t.st3ref));
  return [h('p', {}, t.st3n(num(list.length))), fig, dataTable([t.name, t.born, t.died], list.map((m) => [nameOf(m), m.birth || '', m.death || '']))];
}

export function statsView(model) {
  const leaf = model.monks.filter((m) => !m.disciples.length).length;
  const top = [...model.monks].sort((a, b) => b.disciples.length - a.disciples.length)[0];
  return h('article', { cls: 'view stats-view' }, h('h1', {}, t.statsTitle),
    h('p', { cls: 'lead' }, t.statsLead({ n: num(model.monks.length), leaf: num(leaf), leafPct: Math.round((leaf / model.monks.length) * 100), top: nameOf(top), topN: num(top.disciples.length) })),
    h('section', {}, h('h2', {}, t.st1), h('p', {}, t.st1n), generationChart(model)),
    h('section', {}, h('h2', {}, t.st2), rankChart(model)),
    h('section', {}, h('h2', {}, t.st3), lifeChart(model)));
}
