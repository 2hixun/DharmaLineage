// 화면 문구. 문구를 고칠 때는 두 언어를 함께 고친다.

/** 받침에 맞는 조사를 붙인다. */
const josa = (word, withFinal, without) => {
  const i = word.charCodeAt(word.length - 1) - 0xac00;
  return word + (i >= 0 && i < 11172 && i % 28 === 0 ? without : withFinal);
};
const eun = (w) => josa(w, '은', '는');

const ko = {
  siteTitle: '해동원류 법맥 네트워크',
  intro: (n) => `1764년 사암 채영이 엮은 『서역중화해동불조원류』 해동원류에 실린 승려 ${n}명의 사승 관계입니다.`,
  nav: { map: '계보도', page: '판면', relation: '관계', list: '명단', stats: '통계', about: '안내' },
  navLabel: '보기 전환',
  search: '승려 찾기', searchHint: '이름, 한자, 초성(ㅊㅎㅎㅈ)',
  noHit: (q) => `‘${q}’에 맞는 승려가 없습니다. 이름의 일부나 한자로 찾아보세요.`,
  hits: (n) => `${n}명 찾음`, moreHits: (n) => `명단에서 ${n}명 모두 보기`,
  discipleOf: (t) => `${t}의 제자`,
  loading: '법맥 자료를 불러오는 중입니다.', loadFail: '자료를 불러오지 못했습니다. 연결을 확인하고 새로고침하세요.',
  arrange: '배치', arrGen: '세대순', arrGephi: '논문 배치', color: '색', colBranch: '계통', colCount: '제자 수', colGen: '세대',
  zoomIn: '확대', zoomOut: '축소', fit: '전체 보기', savePng: '그림 저장',
  legendHint: '누르면 해당 승려만 봅니다', countLegend: '제자 수', genLegend: '청허·부휴 아래 세대',
  genBins: ['이전·기타', '1–3세', '4–5세', '6–7세', '8세 이후'],
  branch: { songun: '송운 문하', pyeonyang: '편양 문하', jeonggwan: '정관 문하', soyo: '소요 문하', buhyu: '부휴 문하', naong: '나옹 문하', other: '그 밖' },
  rest: '그 밖', focusing: (n) => `${n} 아래만 보는 중`, leaveFocus: '전체 계보로',
  markCount: (n) => `명단에서 고른 ${n}명을 표시하는 중`, clearMark: '표시 지우기',
  markPath: (n) => `두 승려 사이의 법맥 ${n}명을 표시하는 중`,
  mapAria: '승려 법맥 계보도. 승려를 고른 뒤 위 화살표는 스승, 아래는 제자, 좌우는 같은 스승의 제자로 이동합니다. 같은 내용을 명단에서 글로 볼 수 있습니다.',
  close: '닫기', expand: '패널 크게 보기', collapse: '패널 작게 보기',
  line: '계통', school: '문파', formerName: '이전 표기', generation: '세대', life: '생몰년', disciples: '제자', descend: '법손', folio: '원문 면',
  people: (n) => `${n}명`, noDisc: '기록된 제자 없음', withDesc: (a, b) => (a === b ? `${a}명` : `${a}명, 그 아래 법손까지 ${b}명`),
  genText: (b, g) => `${b} 아래 ${g}세`, genComputed: '법맥을 따라 센 값', genPrinted: '원문 표기', genDiffers: (g) => `원문 표기. 법맥을 따라 세면 ${g}세`,
  unknown: '미상', born: '생', died: '몰',
  lineage: '법맥', teacher: '스승', twoTeachers: '스승 (두 곳에 실림)', siblings: '같은 스승의 제자', none: '없음', rootMonk: '이 책의 해동원류에서 법맥이 시작되는 승려입니다.',
  annotation: '협주', original: '원문', translation: '번역', note: '비고',
  actFocus: '이 아래만 펼치기', actPage: '판면으로 읽기', actRelation: '다른 승려와의 관계', actCopy: '링크 복사', copied: '링크를 복사했습니다', copyFail: '복사하지 못했습니다. 주소창의 주소를 쓰세요.', actReport: '오류 알리기',
  authority: '외부 인물 정보', dila: 'DILA 인명규범', candidate: '동명이인일 수 있음(미확인)', viewImage: '원문 이미지 보기',
  pageTitle: '판면으로 읽기', pageLead: '목판본처럼 스승 아래 제자를 네 명씩, 오른쪽에서 왼쪽으로 배열했습니다. 데이터로 다시 짠 것이며 실제 판면의 줄바꿈과는 다릅니다.',
  pagePick: '어느 스승부터 읽을까요', pageMore: (n) => `이어서 펼치기 (스승 ${n}명 남음)`, pageEmpty: (n) => `${n}의 제자는 이 책에 기록되어 있지 않습니다.`, readings: '한글 독음 보이기',
  si: '嗣', worldGen: (g) => `${g}世`,
  relTitle: '두 승려의 관계', relLead: '두 승려를 고르면 가장 가까운 공통 스승과 거기서 갈라진 법맥을 보여 줍니다.', relA: '첫째 승려', relB: '둘째 승려', relTry: '예시',
  relNone: (a, b) => `이 책의 기록 안에서 ${josa(a, '과', '와')} ${b}의 법맥은 이어지지 않습니다.`,
  relSame: '서로 다른 두 승려를 고르세요.',
  relDirect: (a, b, n) => (n === 1 ? `${eun(b)} ${a}의 제자입니다.` : `${eun(b)} ${a}의 ${n}대 법손입니다.`),
  relSibling: (c) => `두 사람은 ${c}의 제자로, 스승이 같습니다.`,
  relCommon: (c, a, n, b, k) => `가장 가까운 공통 스승은 ${c}입니다. ${eun(a)} 그의 ${n}대, ${eun(b)} ${k}대 법손입니다.`,
  relOnMap: '계보도에서 보기', relSwap: '순서 바꾸기',
  listTitle: '승려 명단', name: '이름', hanja: '한자', all: '전체', filterText: '이름·한자로 거르기', under: (n) => `${n}의 법손만`,
  fDates: '생몰년 있음', fAnno: '협주 있음', fEdition: '이본에서 빠진 이름', fNote: '비고 있음', fDisc: '제자 있음',
  listCount: (n, t) => `${t}명 가운데 ${n}명`, download: 'CSV로 받기', onMap: '계보도에 표시', reset: '조건 지우기', listEmpty: '조건에 맞는 승려가 없습니다. 조건을 하나씩 풀어 보세요.',
  genN: (g) => `${g}세`,
  statsTitle: '숫자로 보는 해동원류',
  statsLead: (o) => `승려 ${o.n}명 가운데 ${o.leaf}명(${o.leafPct}%)은 제자가 적혀 있지 않습니다. 반대로 제자가 가장 많은 ${o.top}에게는 ${o.topN}명이 이어집니다.`,
  st1: '세대마다 몇 명이 실렸나', st1n: '청허 휴정과 부휴 선수를 기준으로 센 세대입니다. 그 이전 승려와 나옹 문하는 뺐습니다.',
  st2: '제자가 많은 승려', st2a: '직접 이은 제자', st2b: '아래 법손 전체',
  st3: '생몰년이 적힌 승려', st3n: (n) => `생년이나 몰년이 확인된 ${n}명입니다. 한쪽만 알려진 승려는 점으로 표시했습니다.`, st3ref: '1764 간행',
  asTable: '표로 보기', total: '합계',
  years: (n) => `${n}세`,
  aboutTitle: '안내', langSwitch: 'English', skip: '본문으로 건너뛰기',
  pngCaption: (u) => `『서역중화해동불조원류』 해동원류 법맥 네트워크, 장지훈  ${u}`,
};

const en = {
  siteTitle: 'Haedong-wonlyu Dharma Lineage Network',
  intro: (n) => `Teacher and disciple ties among the ${n} monks recorded in the Haedong-wonlyu, compiled by Saam Chaeyeong in 1764.`,
  nav: { map: 'Lineage', page: 'Page', relation: 'Relation', list: 'Monks', stats: 'Figures', about: 'About' },
  navLabel: 'Views',
  search: 'Find a monk', searchHint: 'Romanized name, 한글 or 漢字',
  noHit: (q) => `No monk matches “${q}”. Try part of the name, or the Chinese characters.`,
  hits: (n) => `${n} found`, moreHits: (n) => `See all ${n} in the list`,
  discipleOf: (t) => `Disciple of ${t}`,
  loading: 'Loading the lineage data.', loadFail: 'The data could not be loaded. Check your connection and reload the page.',
  arrange: 'Layout', arrGen: 'By generation', arrGephi: 'As published', color: 'Color', colBranch: 'Line', colCount: 'Disciples', colGen: 'Generation',
  zoomIn: 'Zoom in', zoomOut: 'Zoom out', fit: 'Show all', savePng: 'Save image',
  legendHint: 'Select to show only these monks', countLegend: 'Number of disciples', genLegend: 'Generations below Cheongheo or Buhyu',
  genBins: ['Earlier or other', '1st–3rd', '4th–5th', '6th–7th', '8th and later'],
  branch: { songun: 'Songun line', pyeonyang: 'Pyeonyang line', jeonggwan: 'Jeonggwan line', soyo: 'Soyo line', buhyu: 'Buhyu line', naong: 'Naong line', other: 'Others' },
  rest: 'Others', focusing: (n) => `Showing only the line of ${n}`, leaveFocus: 'Show the full lineage',
  markCount: (n) => `Showing ${n} monks chosen in the list`, clearMark: 'Clear',
  markPath: (n) => `Showing the ${n} monks who connect the two`,
  mapAria: 'Lineage map of monks. With a monk selected, the up arrow moves to the teacher, down to a disciple, left and right to fellow disciples. The Monks view gives the same content as text.',
  close: 'Close', expand: 'Enlarge panel', collapse: 'Shrink panel',
  line: 'Line', school: 'Branch', formerName: 'Former reading', generation: 'Generation', life: 'Dates', disciples: 'Disciples', descend: 'Descendants', folio: 'Folio',
  people: (n) => `${n}`, noDisc: 'None recorded', withDesc: (a, b) => (a === b ? `${a}` : `${a}, or ${b} with all later generations`),
  genText: (b, g) => `${g} below ${b}`, genComputed: 'counted along the lineage', genPrinted: 'as printed', genDiffers: (g) => `as printed; ${g} when counted along the lineage`,
  unknown: 'unknown', born: 'b.', died: 'd.',
  lineage: 'Lineage', teacher: 'Teacher', twoTeachers: 'Teachers (recorded in two places)', siblings: 'Fellow disciples', none: 'None', rootMonk: 'A lineage in the Haedong-wonlyu begins with this monk.',
  annotation: 'Annotation', original: 'Original', translation: 'Korean translation', note: 'Notes (Korean)',
  actFocus: 'Show only this line', actPage: 'Read as a page', actRelation: 'Relation to another monk', actCopy: 'Copy link', copied: 'Link copied', copyFail: 'Copying failed. Use the address in the address bar.', actReport: 'Report an error',
  authority: 'Authority record', dila: 'DILA Person Authority', candidate: 'may be a different monk of the same name (unverified)', viewImage: 'View the source page',
  pageTitle: 'Read as a page', pageLead: 'Disciples are set four to a column under their teacher, right to left, as in the woodblock print. The columns are generated from the data and do not follow the actual page breaks.',
  pagePick: 'Start from which teacher', pageMore: (n) => `Continue (${n} more teachers)`, pageEmpty: (n) => `No disciples of ${n} are recorded in this work.`, readings: 'Show Korean readings',
  si: '嗣', worldGen: (g) => `${g}世`,
  relTitle: 'Relation between two monks', relLead: 'Choose two monks to see their nearest shared teacher and the lines that lead from him to each of them.', relA: 'First monk', relB: 'Second monk', relTry: 'Example',
  relNone: (a, b) => `This work records no lineage connecting ${a} and ${b}.`,
  relSame: 'Choose two different monks.',
  relDirect: (a, b, n) => (n === 1 ? `${b} is a disciple of ${a}.` : `${b} is ${n} generations below ${a}.`),
  relSibling: (c) => `Both are disciples of ${c}.`,
  relCommon: (c, a, n, b, k) => `Their nearest shared teacher is ${c}. ${a} is ${n} and ${b} is ${k} generations below him.`,
  relOnMap: 'Show on the lineage map', relSwap: 'Swap',
  listTitle: 'Monks', name: 'Name', hanja: 'Characters', all: 'All', filterText: 'Filter by name', under: (n) => `Only the line of ${n}`,
  fDates: 'Has dates', fAnno: 'Has annotation', fEdition: 'Missing in some editions', fNote: 'Has notes', fDisc: 'Has disciples',
  listCount: (n, t) => `${n} of ${t} monks`, download: 'Download CSV', onMap: 'Show on the map', reset: 'Clear filters', listEmpty: 'No monk meets these conditions. Remove one of the filters.',
  genN: (g) => `${g}`,
  statsTitle: 'The Haedong-wonlyu in figures',
  statsLead: (o) => `Of ${o.n} monks, ${o.leaf} (${o.leafPct}%) have no recorded disciple. ${o.top} has the most, with ${o.topN}.`,
  st1: 'Monks recorded in each generation', st1n: 'Generations are counted from Cheongheo Hyujeong and Buhyu Seonsu. Earlier monks and the Naong line are left out.',
  st2: 'Monks with the most disciples', st2a: 'Direct disciples', st2b: 'All descendants',
  st3: 'Monks with known dates', st3n: (n) => `${n} monks with a known year of birth or death. A dot marks a monk for whom only one is known.`, st3ref: 'Printed 1764',
  asTable: 'View as a table', total: 'Total',
  years: (n) => `aged ${n} by Korean count`,
  aboutTitle: 'About', langSwitch: '한국어', skip: 'Skip to content',
  pngCaption: (u) => `Haedong-wonlyu Dharma Lineage Network, Jihoon Jang  ${u}`,
};

const query = new URLSearchParams(location.search).get('lang');
const stored = (() => { try { return localStorage.getItem('lang'); } catch { return null; } })();
export const lang = [query, stored].find((l) => l === 'ko' || l === 'en') ?? 'ko';
export const t = lang === 'en' ? en : ko;
export function switchLang() {
  const next = lang === 'en' ? 'ko' : 'en';
  try { localStorage.setItem('lang', next); } catch { /* 저장이 막힌 브라우저에서는 주소로만 전한다 */ }
  const u = new URL(location.href);
  u.searchParams.set('lang', next);
  location.href = u.href;
}
export const num = (n) => n.toLocaleString(lang === 'en' ? 'en' : 'ko');
