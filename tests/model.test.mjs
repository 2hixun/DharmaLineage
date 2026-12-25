import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildModel, search, relation, lineage, descendants, fromLegacyHash } from '../js/model.js';
import { romanize, normHanja, choseong } from '../js/text.js';

const raw = JSON.parse(readFileSync(new URL('../data.json', import.meta.url), 'utf8').replace(/^\uFEFF/, ''));
const model = buildModel(raw);
const at = (id) => model.byId.get(String(id));

test('자료의 모든 승려와 관계를 읽는다', () => {
  assert.equal(model.monks.length, raw.nodes.length);
  assert.equal(model.edges.length, raw.edges.length);
  assert.ok(model.monks.every((m) => m.branch && Number.isInteger(m.depth)));
});

test('갈래의 첫 스승이 제 id에 있다', () => {
  const heads = { 83: '淸虛休靜', 84: '浮休善修', 94: '松雲惟政', 95: '鞭羊彦機', 96: '逍遙太能', 103: '靜觀一禪', 0: '懶翁惠勤' };
  for (const [id, hanja] of Object.entries(heads)) assert.equal(normHanja(at(id).hanja), normHanja(hanja));
});

test('세대는 원문 가람 43b의 표기(금계 第五世, 그 제자 六世)와 같다', () => {
  assert.equal(at(1044).computedGeneration, 5);
  assert.ok(at(1044).disciples.every((d) => d.computedGeneration === 6));
});

test('한자, 이체자, 붙여쓰기, 초성, 로마자로 찾는다', () => {
  for (const q of ['淸虛', '清虚休靜', '청허휴정', '청허 휴정', 'ㅊㅎㅎㅈ', 'cheongheo hyujeong', 'Hyujeong']) {
    assert.equal(search(model, q)[0]?.id, '83', q);
  }
  assert.deepEqual(search(model, '없는이름임'), []);
  assert.deepEqual(search(model, '  '), []);
});

test('예전 이름 주소를 승려로 연결한다', () => {
  assert.equal(fromLegacyHash(model, '청허 휴정').id, '83');
  assert.equal(fromLegacyHash(model, 'information'), null);
});

test('바뀐 이름과 원문 정보 필드를 읽는다', () => {
  const m = buildModel({
    nodes: [
      { id: '1', label: '새 이름', attributes: { hanzi: '新', oldLabel: '옛 이름|더 옛 이름' } },
      { id: '2', label: '둘', attributes: { order: '9' } },
      { id: '3', label: '셋', attributes: { order: '2.5', generation: '7' } },
    ],
    edges: [{ source: '1', target: '2' }, { source: '1', target: '3' }],
  });
  assert.equal(fromLegacyHash(m, '더 옛 이름').id, '1');
  assert.equal(search(m, '옛이름')[0].id, '1');
  assert.deepEqual(m.byId.get('1').disciples.map((d) => d.id), ['3', '2']);
  assert.equal(m.byId.get('3').generation, 7);
});

test('합쳐진 승려의 예전 주소는 남은 승려로 이어진다', () => {
  const m = buildModel({ nodes: [{ id: '954', label: '상암 서헌', attributes: {} }], edges: [] });
  assert.equal(m.byId.get('955').id, '954');
  assert.equal(m.monks.length, 1);
});

test('순환이 있는 자료에서도 끝난다', () => {
  const m = buildModel({ nodes: ['1', '2'].map((id) => ({ id, label: id, attributes: {} })), edges: [{ source: '1', target: '2' }, { source: '2', target: '1' }] });
  assert.equal(m.monks.length, 2);
  assert.equal(descendants(m.byId.get('1')).size, 1);
});

test('두 승려의 가장 가까운 공통 스승을 찾는다', () => {
  const r = relation(at(1044), at(94));
  assert.equal(r.common.id, '83');
  assert.equal(r.toA.length, 6);
  assert.equal(r.toB.length, 2);
  assert.equal(relation(at(83), at(1044)).toA.length, 1);
  assert.equal(relation(at(0), at(83)), null);
});

test('법맥은 태고 보우에서 시작한다', () => {
  const l = lineage(at(83));
  assert.equal(l[0].id, '57');
  assert.equal(l.at(-1).id, '83');
});

test('로마자 표기', () => {
  const cases = { '청허 휴정': 'Cheongheo Hyujeong', '백암 성총': 'Baegam Seongchong', '벽암 각성': 'Byeogam Gakseong', '함월 해원': 'Hamwol Haewon', '연담 유일': 'Yeondam Yuil', '설유_1': 'Seoryu', '천륜': 'Cheollyun', '묵능': 'Mungneung', '금련': 'Geumnyeon' };
  for (const [k, v] of Object.entries(cases)) assert.equal(romanize(k), v);
  assert.equal(choseong('청허 휴정'), 'ㅊㅎㅎㅈ');
});
