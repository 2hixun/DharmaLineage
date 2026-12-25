// 이름 표기와 검색에 쓰는 문자열 처리. 화면과 무관한 순수 함수만 둔다.

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';

// 같은 글자의 이체자·신구자형. 각 묶음의 첫 글자로 통일해 비교한다.
// 뜻이 다른 통용자(慧/惠, 太/泰 등)는 다른 승려를 섞을 수 있어 넣지 않는다.
const VARIANTS = [
  '淸清', '靑青', '眞真', '敎教', '巖嵓岩巗嵒碞', '峰峯', '靈霊灵', '圓円', '覺覚', '寶宝寳', '禪禅', '禮礼',
  '體体軆', '學学', '國国', '廣広', '應応', '隱隠隐', '會会', '曉暁', '庵菴', '玄𤣥', '德徳悳', '淨浄净',
  '澄澂', '雲云', '鶴鹤', '龍竜龙', '龜亀龟', '蓮莲', '燈灯', '澤沢', '戱戲', '獻献', '顯顕', '聰聡聪',
  '總総緫', '處処', '虛虚', '嚴厳', '悟悮', '璽壐', '冲沖', '凉涼', '栢柏', '贊賛', '讚讃', '鑑鑒', '觀観',
  '歡歓', '勸勧', '懶嬾', '㝠冥', '㝡最', '䂓規', '勳勲',
];

const VARIANT_MAP = new Map();
for (const group of VARIANTS) {
  const [head, ...rest] = [...group];
  for (const c of rest) if (c !== head) VARIANT_MAP.set(c, head);
}

export const isHanja = (s) => /\p{Script=Han}/u.test(s);

/** 한자 검색용 정규화: 호환 한자와 이체자를 한 글자로 모은다. */
export function normHanja(s) {
  return [...String(s).normalize('NFKC')]
    .filter((c) => /\p{Script=Han}/u.test(c))
    .map((c) => VARIANT_MAP.get(c) ?? c)
    .join('');
}

/** 한글 검색용 정규화: 띄어쓰기와 구별 번호(_1, _2)를 없앤다. */
export const normHangul = (s) => String(s).normalize('NFC').replace(/_\d+$/, '').replace(/[\s·_\-]/g, '');

/** 화면에 보일 이름. 동명이인을 가르는 _1, _2는 식별자일 뿐이므로 뺀다. */
export const displayName = (label) => String(label).replace(/_\d+$/, '');

export function choseong(s) {
  return [...normHangul(s)].map((c) => {
    const i = c.charCodeAt(0) - 0xac00;
    return i >= 0 && i < 11172 ? CHO[Math.floor(i / 588)] : c;
  }).join('');
}

// ── 국어의 로마자 표기법에 따른 자동 변환 ─────────────────────────
const INITIAL = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
const VOWEL = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
// 받침 번호 → 대표음. 이름에 나타나는 홑받침만 구별하면 충분하다.
const FINAL = { 0: '', 1: 'k', 2: 'k', 4: 'n', 7: 't', 8: 'l', 16: 'm', 17: 'p', 19: 't', 20: 't', 21: 'ng', 22: 't', 23: 't', 24: 'k', 25: 't', 26: 'p', 27: 't' };
const LINK = { 1: 'g', 2: 'kk', 4: 'n', 7: 'd', 8: 'r', 16: 'm', 17: 'b', 19: 's', 20: 'ss', 21: 'ng', 22: 'j', 23: 'ch', 24: 'k', 25: 't', 26: 'p', 27: '' };

function romanizeWord(word) {
  const syl = [...word].map((c) => {
    const i = c.charCodeAt(0) - 0xac00;
    return i >= 0 && i < 11172 ? [Math.floor(i / 588), Math.floor((i % 588) / 28), i % 28] : c;
  });
  let out = '';
  let onset = null;
  syl.forEach((s, k) => {
    if (typeof s === 'string') { out += s; onset = null; return; }
    const [ini, vow, fin] = s;
    out += (onset ?? INITIAL[ini]) + VOWEL[vow];
    onset = null;
    const next = syl[k + 1];
    const f = FINAL[fin] ?? '';
    if (!Array.isArray(next)) { out += f; return; }
    const n = next[0];
    const NIEUN = 2, RIEUL = 5, MIEUM = 6, IEUNG = 11;
    if (n === IEUNG && fin) { out += LINK[fin] ?? f; onset = ''; return; }
    if (f === 'l' && (n === RIEUL || n === NIEUN)) { out += 'l'; onset = 'l'; return; }
    if (f === 'n' && n === RIEUL) { out += 'l'; onset = 'l'; return; }
    if ('kpt'.includes(f) && f && (n === NIEUN || n === MIEUM || n === RIEUL)) {
      out += { k: 'ng', p: 'm', t: 'n' }[f];
      if (n === RIEUL) onset = 'n';
      return;
    }
    if ((f === 'm' || f === 'ng') && n === RIEUL) { out += f; onset = 'n'; return; }
    out += f;
  });
  return out ? out[0].toUpperCase() + out.slice(1) : out;
}

export const romanize = (label) => displayName(label).split(/\s+/).map(romanizeWord).join(' ');
export const normLatin = (s) => String(s).toLowerCase().replace(/[^a-z]/g, '');
