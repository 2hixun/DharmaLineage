// data.json을 법맥 모형으로 바꾼다. 이름은 바뀔 수 있으므로 모든 연결은 숫자 id로만 한다.
import { displayName, normHangul, normHanja, choseong, romanize, normLatin, isHanja } from './text.js';

const CHEONGHEO = '83';
const BUHYU = '84';

// 계보도의 색 갈래. 각 갈래의 첫 스승에서 아래로 이어지는 모든 법손이 속한다.
export const BRANCHES = [
  { key: 'songun', head: '94', color: '#3FA07C' },
  { key: 'pyeonyang', head: '95', color: '#2B62A8' },
  { key: 'jeonggwan', head: '103', color: '#C9A227' },
  { key: 'soyo', head: '96', color: '#CC5512' },
  { key: 'buhyu', head: BUHYU, color: '#8C2F3B' },
  { key: 'naong', head: '0', color: '#4E5A55' },
  { key: 'other', head: null, color: '#8E9B95' },
];
// 한 승려가 둘로 나뉘어 있던 것을 합치면서 없어진 id. 이미 공유된 주소를 살린다.
const MERGED = { 955: '954', 1175: '1174' };

export const BRANCH = Object.fromEntries(BRANCHES.map((b) => [b.key, b]));

const EDITION_NOTE = /(규장각|동국대|고려대|국중도|용화사)[Ⓐ-Ⓩ].*(삭제|인쇄)/;

const year = (s) => {
  const m = /(\d{3,4})\s*년/.exec(s ?? '');
  return m ? Number(m[1]) : null;
};
const clean = (s) => (s == null ? '' : String(s).trim());

export function buildModel(raw) {
  const monks = raw.nodes.map((n) => {
    const a = n.attributes ?? {};
    const label = clean(n.label);
    const oldLabels = clean(a.oldLabel).split('|').map((s) => s.trim()).filter(Boolean);
    return {
      id: String(n.id),
      label,
      name: displayName(label),
      hanja: clean(a.hanzi),
      roman: romanize(label),
      birth: clean(a.birthdate),
      death: clean(a.deathdate),
      birthYear: year(a.birthdate),
      deathYear: year(a.deathdate),
      original: clean(a.originannotation),
      translation: clean(a.transannotation),
      note: clean(a.note),
      editionNote: EDITION_NOTE.test(clean(a.note)),
      school: clean(a.school),
      printedGeneration: /^\d+$/.test(clean(a.generation)) ? Number(a.generation) : null,
      generationBase: clean(a.generationBase),
      folio: clean(a.folio),
      imageNo: clean(a.imageNo),
      authorityId: clean(a.authorityId),
      authorityMatch: clean(a.authorityMatch),
      oldLabels,
      order: Number.isFinite(parseFloat(a.order)) ? parseFloat(a.order) : Number(n.id),
      gx: n.x,
      gy: n.y,
      teachers: [],
      disciples: [],
    };
  });
  const byId = new Map(monks.map((m) => [m.id, m]));
  for (const [gone, kept] of Object.entries(MERGED)) if (!byId.has(gone) && byId.has(kept)) byId.set(gone, byId.get(kept));
  const edges = [];
  for (const e of raw.edges) {
    const s = byId.get(String(e.source));
    const t = byId.get(String(e.target));
    if (!s || !t || s === t || s.disciples.includes(t)) continue;
    s.disciples.push(t);
    t.teachers.push(s);
    edges.push({ source: s, target: t });
  }
  const bySource = (a, b) => a.order - b.order || Number(a.id) - Number(b.id);
  for (const m of monks) { m.disciples.sort(bySource); m.teachers.sort(bySource); }
  monks.sort(bySource);

  const roots = monks.filter((m) => !m.teachers.length);

  // 스승이 둘인 승려가 있으므로 첫 스승을 배치의 기준(primary)으로 삼는다.
  const seen = new Set();
  const queue = roots.map((r) => { r.depth = 0; r.branch = null; seen.add(r); return r; });
  const heads = new Map(BRANCHES.filter((b) => b.head).map((b) => [b.head, b.key]));
  for (let i = 0; i < queue.length; i++) {
    const m = queue[i];
    const up = m.primary ?? null;
    m.branch = heads.get(m.id) ?? up?.branch ?? 'other';
    m.base = m.id === CHEONGHEO || m.id === BUHYU ? m : up?.base ?? null;
    m.computedGeneration = m.base ? m.depth - m.base.depth : null;
    for (const d of m.disciples) {
      if (seen.has(d)) continue;
      seen.add(d);
      d.primary = m;
      d.depth = m.depth + 1;
      queue.push(d);
    }
  }
  // 순환이나 끊긴 자료가 들어와도 화면이 멈추지 않게 한다.
  for (const m of monks) {
    if (!seen.has(m)) { m.depth = 0; m.branch = 'other'; m.base = null; m.computedGeneration = null; m.primary = null; }
    m.primary ??= null;
  }
  for (const m of monks) {
    m.generation = m.printedGeneration ?? (m.computedGeneration > 0 ? m.computedGeneration : null);
    m.children = m.disciples.filter((d) => d.primary === m);
    m.descendantCount = descendants(m).size;
    m.search = {
      hangul: [m.label, ...m.oldLabels].map(normHangul),
      parts: m.name.split(/\s+/).map(normHangul),
      hanja: normHanja(m.hanja),
      cho: choseong(m.label),
      latin: normLatin(m.roman),
      latinParts: m.roman.split(' ').map(normLatin),
    };
  }
  return { monks, byId, edges, roots };
}

export function descendants(m) {
  const out = new Set();
  const stack = [m];
  while (stack.length) {
    for (const d of stack.pop().disciples) if (!out.has(d) && d !== m) { out.add(d); stack.push(d); }
  }
  return out;
}

/** 위로 거슬러 올라간 모든 스승과 그 거리. */
export function ancestors(m) {
  const dist = new Map([[m, 0]]);
  const queue = [m];
  for (let i = 0; i < queue.length; i++) {
    for (const t of queue[i].teachers) if (!dist.has(t)) { dist.set(t, dist.get(queue[i]) + 1); queue.push(t); }
  }
  return dist;
}

/** 첫 조사에서 이 승려까지의 법맥(첫 스승 기준). */
export function lineage(m) {
  const out = [];
  for (let x = m; x && !out.includes(x); x = x.primary) out.unshift(x);
  return out;
}

function descend(from, to) {
  // from(스승)에서 to(법손)까지 가장 짧은 길
  const prev = new Map([[to, null]]);
  const queue = [to];
  for (let i = 0; i < queue.length && !prev.has(from); i++) {
    for (const t of queue[i].teachers) if (!prev.has(t)) { prev.set(t, queue[i]); queue.push(t); }
  }
  const path = [];
  for (let x = from; x; x = prev.get(x)) path.push(x);
  return path;
}

/** 두 승려가 갈라지는 가장 가까운 공통 스승과 양쪽 길. 이어지지 않으면 null. */
export function relation(a, b) {
  const da = ancestors(a);
  const db = ancestors(b);
  let common = null;
  let best = Infinity;
  for (const [m, d] of da) {
    if (!db.has(m)) continue;
    const total = d + db.get(m);
    if (total < best) { best = total; common = m; }
  }
  return common && { common, toA: descend(common, a), toB: descend(common, b) };
}

/** 이름, 한자, 붙여 쓴 이름, 초성, 로마자를 모두 받는 검색. */
export function search(model, query, limit = Infinity) {
  const q = String(query).trim();
  if (!q) return [];
  const han = isHanja(q) ? normHanja(q) : '';
  const hang = normHangul(q);
  const onlyCho = /^[ㄱ-ㅎ]+$/.test(hang);
  const latin = /^[a-z\s'\-]+$/i.test(q) ? normLatin(q) : '';
  const hits = [];
  for (const m of model.monks) {
    const s = m.search;
    let score = 0;
    if (han) {
      if (s.hanja === han) score = 100;
      else if (s.hanja.startsWith(han)) score = 80;
      else if (s.hanja.endsWith(han)) score = 70;
      else if (s.hanja.includes(han)) score = 40;
    } else if (latin) {
      if (s.latin === latin) score = 100;
      else if (s.latinParts.includes(latin)) score = 85;
      else if (latin.length > 1 && s.latin.startsWith(latin)) score = 75;
      else if (latin.length > 2 && s.latin.includes(latin)) score = 40;
    } else if (onlyCho) {
      if (s.cho === hang) score = 90;
      else if (hang.length > 1 && s.cho.startsWith(hang)) score = 60;
    } else {
      for (const h of s.hangul) {
        if (h === hang) score = Math.max(score, 100);
        else if (h.startsWith(hang)) score = Math.max(score, 80);
        else if (h.includes(hang)) score = Math.max(score, 40);
      }
      if (score < 90 && s.parts.includes(hang)) score = 90;
    }
    if (score) hits.push([score + Math.min(9, Math.log2(1 + m.descendantCount)), m]);
  }
  hits.sort((a, b) => b[0] - a[0] || a[1].order - b[1].order);
  return hits.slice(0, limit).map((h) => h[1]);
}

/** 예전 사이트의 #이름 주소를 승려로 되돌린다. */
export function fromLegacyHash(model, text) {
  const want = text.replace(/\+/g, ' ').trim();
  if (!want) return null;
  return model.monks.find((m) => m.label === want)
    ?? model.monks.find((m) => m.oldLabels.includes(want))
    ?? model.monks.find((m) => m.name === want)
    ?? null;
}
