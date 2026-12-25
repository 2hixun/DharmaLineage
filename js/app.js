// 시작점: 자료를 읽고, 주소(#/…)에 맞는 화면을 연다.
import { h, toast, saveFile } from './dom.js';
import { t, lang, num, switchLang } from './i18n.js';
import { buildModel, BRANCHES, fromLegacyHash } from './model.js';
import { LineageMap, RAMP, COUNT_LABELS, countBin, genBin } from './map.js';
import { nameOf } from './names.js';
import { monkPicker } from './picker.js';
import { monkPanel, pageView, relationView, listView, statsView } from './views.js';

const $ = (s) => document.querySelector(s);
const small = matchMedia('(max-width: 760px)');
const SITE = 'https://2hixun.github.io/DharmaLineage/';

document.documentElement.lang = lang;
document.title = t.siteTitle;
for (const el of document.querySelectorAll('[data-t]')) {
  const v = el.dataset.t.split('.').reduce((o, k) => o[k], t);
  if (el.dataset.attr) el.setAttribute(el.dataset.attr, v); else el.textContent = v;
}
for (const el of document.querySelectorAll('[data-lang]')) el.hidden = el.dataset.lang !== lang;
$('#lang').addEventListener('click', switchLang);
$('#lang').lang = lang === 'en' ? 'ko' : 'en';

let model, map, picker;
let route = { view: 'map' };
let pendingMark = null; // 명단·관계 화면에서 계보도로 넘길 표시

function parse() {
  let hash = location.hash.slice(1);
  if (!hash.startsWith('/')) {
    try { hash = decodeURIComponent(hash); } catch { /* 깨진 주소는 있는 그대로 찾는다 */ }
    const m = fromLegacyHash(model, hash);
    if (m) history.replaceState(null, '', `#/monk/${m.id}`);
    return m ? { view: 'map', monk: m } : { view: 'map' };
  }
  const [path, query = ''] = hash.split('?');
  const [, view, a, b] = path.split('/');
  const at = (id) => model.byId.get(id) ?? null;
  switch (view) {
    case 'monk': return { view: 'map', monk: at(a) };
    case 'tree': return { view: 'map', root: at(a), monk: at(b) };
    case 'page': return { view: 'page', monk: at(a) ?? at('1007') ?? model.roots[0] };
    case 'relation': return { view: 'relation', a: at(a), b: at(b) };
    case 'list': return { view: 'list', params: new URLSearchParams(query) };
    case 'stats': return { view: 'stats' };
    case 'about': return { view: 'about' };
    default: return { view: 'map' };
  }
}

function insets(open) {
  const w = $('#stage').clientWidth, hgt = $('#stage').clientHeight;
  if (small.matches) return { top: 74, bottom: open ? hgt * 0.5 : 70, left: 0, right: 0 };
  const side = Math.min(400, w * 0.4);
  return { top: 16, bottom: 16, left: open ? 0 : Math.min(330, w * 0.28), right: open ? side : 0 };
}

function render() {
  const before = route;
  route = parse();
  const mapView = route.view === 'map';
  document.body.dataset.view = route.view;
  for (const a of document.querySelectorAll('nav a')) { if (a.dataset.view === route.view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); };
  $('#stage').inert = !mapView;
  $('#content').hidden = mapView;
  $('#about').hidden = route.view !== 'about';
  const slot = $('#slot');
  slot.hidden = mapView || route.view === 'about';

  if (mapView) {
    const m = route.monk ?? null;
    const root = route.root ?? null;
    if (map.root !== root) { map.setInsets(insets(!!m)); map.setRoot(root); }
    showPanel(m);
    map.setInsets(insets(!!m));
    if (pendingMark) { map.select(null); map.setMarked(...pendingMark); } else {
      map.select(m, { move: m !== before.monk || before.view !== 'map' });
    }
    updateBanner();
    legend();
  } else {
    pendingMark = null;
    showPanel(null);
    const showOnMap = (set, pairs) => { pendingMark = [set, pairs]; location.hash = '/'; };
    if (route.view === 'page') slot.replaceChildren(pageView(model, route.monk));
    else if (route.view === 'relation') slot.replaceChildren(relationView(model, route.a, route.b, { showOnMap }));
    else if (route.view === 'list') slot.replaceChildren(listView(model, route.params, { showOnMap }));
    else if (route.view === 'stats') slot.replaceChildren(statsView(model));
    $('#content').scrollTop = 0;
  }
  const title = route.monk ? `${nameOf(route.monk)} ${route.monk.hanja}` : mapView ? '' : $('#content [id="about"]:not([hidden]) h1, #slot:not([hidden]) h1')?.textContent;
  document.title = title ? `${title} | ${t.siteTitle}` : t.siteTitle;
  pendingMark = mapView ? null : pendingMark;
}

function showPanel(m) {
  const p = $('#panel');
  const had = !p.hidden;
  p.hidden = !m;
  document.body.classList.toggle('has-panel', !!m);
  if (!m) { p.classList.remove('tall'); return; }
  const body = $('#panel-body');
  body.replaceChildren(...monkPanel(m, { root: map.root }).filter(Boolean));
  body.scrollTop = 0;
  p.setAttribute('aria-label', nameOf(m));
  if (!had && document.activeElement?.closest('.pick')) body.querySelector('h2').focus({ preventScroll: true });
}

function go(m) {
  const base = map.root ? `/tree/${map.root.id}` : '';
  location.hash = m ? (base ? `${base}/${m.id}` : `/monk/${m.id}`) : base || '/';
}

function updateBanner() {
  const b = $('#banner');
  if (map.root) b.replaceChildren(t.focusing(nameOf(map.root)), h('a', { href: route.monk ? `#/monk/${route.monk.id}` : '#/' }, t.leaveFocus));
  else if (map.marked) b.replaceChildren((map.markedEdges ? t.markPath : t.markCount)(num(map.marked.size)), h('button', { type: 'button', onclick: () => { map.setMarked(null); map.fit(); updateBanner(); } }, t.clearMark));
  else b.replaceChildren();
  b.hidden = !b.childNodes.length;
}

function legend() {
  const box = $('#legend');
  let items, title = null;
  const tally = (f) => map.nodes.reduce((a, m) => { const i = f(m); a[i] = (a[i] ?? 0) + 1; return a; }, {});
  if (map.colorMode === 'count') {
    const n = tally((m) => countBin(m.disciples.length));
    title = t.countLegend;
    items = RAMP.map((c, i) => [c, COUNT_LABELS[i], n[i] ?? 0]);
  } else if (map.colorMode === 'generation') {
    const n = tally(genBin);
    title = t.genLegend;
    items = RAMP.map((c, i) => [c, t.genBins[i], n[i] ?? 0]);
  } else if (map.focusBranches) {
    items = map.focusBranches.map((b) => [b.color, nameOf(b.monk), map.nodes.filter((m) => map.color.get(m) === b.color).length]);
    const rest = map.nodes.length - 1 - items.reduce((s, i) => s + i[2], 0);
    if (rest) items.push(['#8E9B95', t.rest, rest]);
  } else {
    const n = tally((m) => m.branch);
    items = BRANCHES.map((b) => [b.color, t.branch[b.key], n[b.key] ?? 0]);
  }
  box.replaceChildren(title ? h('p', {}, title) : '', h('div', { cls: 'keys', title: t.legendHint }, items.filter((i) => i[2]).map(([c, l, n]) => h('button', {
    type: 'button', 'aria-pressed': String(map.isolated === c),
    onclick: () => {
      const next = map.isolated === c ? null : c;
      if (route.monk || map.marked) { map.setMarked(null); go(null); }
      map.setIsolated(next);
      updateBanner();
      legend();
    },
  }, h('i', { cls: 'dot', style: { background: c } }), l, h('small', {}, num(n))))));
}

function controls() {
  const seg = (name, options, onChange) => h('div', { cls: 'seg', role: 'radiogroup', 'aria-label': name }, options.map(([v, l], i) => h('label', {}, h('input', { type: 'radio', name, checked: !i, onchange: () => onChange(v) }), h('span', {}, l))));
  $('#options').append(
    h('div', { cls: 'opt' }, h('span', {}, t.arrange), seg(t.arrange, [['generation', t.arrGen], ['gephi', t.arrGephi]], (v) => map.setLayout(v))),
    h('div', { cls: 'opt' }, h('span', {}, t.color), seg(t.color, [['branch', t.colBranch], ['count', t.colCount], ['generation', t.colGen]], (v) => { map.setColorMode(v); legend(); })));
  const icon = (d) => h('svg', { viewBox: '0 0 20 20', 'aria-hidden': 'true' }, h('path', { d }));
  const b = (label, d, fn) => h('button', { type: 'button', 'aria-label': label, title: label, onclick: fn }, icon(d));
  $('#zoom').append(
    b(t.zoomIn, 'M10 4v12M4 10h12', () => map.zoomBy(1.7, undefined, undefined, true)),
    b(t.zoomOut, 'M4 10h12', () => map.zoomBy(1 / 1.7, undefined, undefined, true)),
    b(t.fit, 'M4 8V4h4M12 4h4v4M16 12v4h-4M8 16H4v-4', () => map.fit()),
    b(t.savePng, 'M10 3v9M6 8.5l4 4 4-4M4 16.5h12', async () => saveFile('haedong-wonlyu.png', await map.toBlob(t.pngCaption(SITE)))));
}

function keys(e) {
  if (e.target.closest('input, select, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === '/') { e.preventDefault(); location.hash.startsWith('#/monk') || route.view === 'map' || (location.hash = '/'); picker.input.focus(); return; }
  if (route.view !== 'map') return;
  if (e.key === 'Escape') { if (route.monk) go(null); else if (map.marked || map.isolated) { map.setMarked(null); map.setIsolated(null); updateBanner(); legend(); } return; }
  if (document.activeElement !== $('#map')) return;
  if (e.key === '+' || e.key === '=') return map.zoomBy(1.5, undefined, undefined, true);
  if (e.key === '-') return map.zoomBy(1 / 1.5, undefined, undefined, true);
  if (!e.key.startsWith('Arrow')) return;
  e.preventDefault();
  const m = route.monk;
  if (!m) return go(map.root ?? model.byId.get('83') ?? model.roots[0]);
  const mates = m.primary?.disciples ?? [m];
  const i = mates.indexOf(m);
  const next = { ArrowUp: m.primary, ArrowDown: m.disciples[0], ArrowLeft: mates[(i - 1 + mates.length) % mates.length], ArrowRight: mates[(i + 1) % mates.length] }[e.key];
  if (next && next !== m) go(next);
}

async function start() {
  try {
    const res = await fetch('data.json');
    if (!res.ok) throw new Error(`data.json ${res.status}`);
    model = buildModel(JSON.parse((await res.text()).replace(/^\uFEFF/, '')));
  } catch (err) {
    console.error(err);
    $('#status').textContent = t.loadFail;
    return;
  }
  const n = num(model.monks.length);
  $('#intro').textContent = t.intro(n);
  for (const el of document.querySelectorAll('[data-count]')) el.textContent = n;
  picker = monkPicker(model, { label: t.search, hideLabel: true, onPick: (m) => { if (map.root && !map.nodes.includes(m)) location.hash = `/monk/${m.id}`; else go(m); picker.clear(); picker.input.blur(); }, moreHref: (q) => `#/list?q=${encodeURIComponent(q)}` });
  $('#search').append(picker.el);

  const tip = $('#hover');
  map = new LineageMap($('#map'), model, {
    label: nameOf,
    onSelect: (m) => { if (m) go(m); else if (route.monk) go(null); },
    onHover: (m, p) => {
      tip.hidden = !m;
      if (!m || !p) return;
      tip.replaceChildren(h('strong', {}, nameOf(m)), ' ', h('span', { cls: 'hj' }, m.hanja), m.disciples.length ? h('small', {}, `${t.disciples} ${t.people(num(m.disciples.length))}`) : '');
      tip.style.transform = `translate(${Math.min(p[0] + 14, $('#stage').clientWidth - tip.offsetWidth - 8)}px, ${p[1] + 16}px)`;
    },
  });
  map.ringLabel = (d) => (d > 6 ? t.genN(d - 6) : null);
  map.setInsets(insets(false));
  map.fit(null, false);
  controls();
  $('#panel-close').addEventListener('click', () => go(null));
  $('#panel-size').addEventListener('click', () => {
    const tall = $('#panel').classList.toggle('tall');
    $('#panel-size').setAttribute('aria-label', tall ? t.collapse : t.expand);
  });
  addEventListener('hashchange', render);
  addEventListener('keydown', keys);
  small.addEventListener('change', () => { map.setInsets(insets(!!route.monk)); map.fit(); });
  render();
  $('#status').remove();
  document.body.classList.add('ready');
}
start();
