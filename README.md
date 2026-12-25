# 해동원류 법맥 네트워크 / Haedong-wonlyu Dharma Lineage Network

『서역중화해동불조원류』 해동원류에 실린 승려와 그 법맥을 살펴보는 웹사이트입니다.
공개 주소는 https://2hixun.github.io/DharmaLineage/ 이고, 표 형식의 데이터는 [DharmaLineage_forReaders](https://github.com/2hixun/DharmaLineage_forReaders)에 있습니다.

## 화면

| 화면 | 주소 | 하는 일 |
|---|---|---|
| 계보도 | `#/`, `#/monk/83`, `#/tree/1007` | 전체 법맥, 승려 한 명, 한 스승의 아래만 보기. 세대순 배치와 논문의 Gephi 배치를 오갑니다. |
| 판면 | `#/page/1044` | 목판본처럼 스승 아래 제자를 세로로 배열해 읽습니다. |
| 관계 | `#/relation/1202/2864` | 두 승려의 가장 가까운 공통 스승을 찾습니다. |
| 명단 | `#/list?has=anno` | 조건으로 거르고 CSV로 내려받습니다. |
| 통계 | `#/stats` | 세대별 인원, 제자 수, 생몰년을 봅니다. |

주소의 숫자는 `data.json`의 노드 id입니다. 예전 주소인 `#청허 휴정`도 해당 승려로 연결됩니다. 영어 화면은 `?lang=en`으로 엽니다.

## 파일

- `data.json`: 노드와 엣지. 사이트의 모든 숫자와 목록은 이 파일에서 계산합니다.
- `js/model.js`, `js/text.js`: 법맥 계산과 검색, 로마자 변환 (화면과 무관)
- `js/map.js`: 계보도 / `js/views.js`: 나머지 화면 / `js/i18n.js`: 한국어·영어 문구

`data.json`의 노드 `attributes`에서 아래 값은 있으면 쓰고 없으면 건너뜁니다. 모두 문자열입니다.

| 이름 | 뜻 |
|---|---|
| `school` | 원문의 문파 표제. 자기 표제가 없는 승려는 표제가 있는 가장 가까운 윗대 스승의 것을 따릅니다. |
| `generation`, `generationBase` | 원문에 표기된 세대와 그 기준(청허 또는 부휴). 없으면 법맥을 따라 셉니다. |
| `folio`, `imageNo` | 원문 면, 동국대Ⓐ 뷰어의 이미지 번호 |
| `authorityId`, `authorityMatch` | DILA 인명규범 id, `confirmed` 또는 `candidate` |
| `oldLabel` | 고치기 전 이름. 여럿이면 `\|`로 나눕니다. |
| `order` | 같은 스승의 제자 사이 순서. 없으면 id 순입니다. |

## 고치고 확인하기

빌드 과정이 없습니다. 저장소 폴더에서 `python3 -m http.server`를 실행하고 `http://localhost:8000`을 열면 됩니다. 검사는 `npm test`로 합니다(Node 20 이상).
