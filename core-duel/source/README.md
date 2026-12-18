# 코어 듀얼

오리지널 카드 3개 테마(BS, DH, 확격보) 40장으로 OCG 마스터 룰 기준 대전을 하는 웹 카드 게임입니다.
개인과 친구들끼리 즐기는 비공식 팬 프로젝트이며, 코나미 및 관련 권리자와 무관합니다. 공식 카드 이미지, 로고, 게임 UI 에셋은 쓰지 않습니다.

## 실행

Node.js 20 이상과 pnpm이 필요합니다.

```bash
pnpm install
pnpm dev        # http://localhost:5173
```

| 명령 | 하는 일 |
| --- | --- |
| `pnpm dev` | 카드 DB를 만들고 클라이언트 개발 서버 실행 |
| `pnpm test` | 카드 데이터, 덱 검증, 덱 코드 테스트 |
| `pnpm build` | 배포용 빌드 (`apps/client/dist`) |
| `pnpm cards:build` | 원문에서 `packages/cards/data/cards.json` 다시 생성 |

## 폴더

```text
apps/client/          로비, 덱 편집 화면 (React + TypeScript + Vite)
packages/cards/       source/orika.txt(카드 정리본 원문), scripts/manifest.mjs(메타데이터), data/cards.json(생성물)
packages/shared/      덱 검증, 덱 코드, 필터/정렬 (클라이언트와 이후 서버가 함께 사용)
config/banlist.json   금지/제한 리스트 (카드 id → 허용 장수)
```

## 카드 데이터

- 카드명과 효과 텍스트는 `source/orika.txt`에서 줄 번호로 그대로 잘라 옵니다. 직접 타이핑하지 않으므로 원문과 한 글자도 다르지 않으며, `pnpm test`가 이를 검사합니다.
- 카드를 추가하려면 정리본에 텍스트를 붙이고 `manifest.mjs`에 id, 종류, 수치, 줄 번호를 한 줄 추가한 뒤 `pnpm cards:build`를 실행합니다.
- 일러스트는 카드 데이터의 `imagePath`에 경로를 넣으면 표시됩니다. 비어 있으면 테마 색 플레이스홀더가 나옵니다.

## 진행 상황

| 단계 | 상태 |
| --- | --- |
| 1. 카드 DB + 덱 편집 | 완료 (덱은 브라우저 localStorage에 저장) |
| 2. 듀얼 엔진 연결 + 로컬 2인 대전 | 예정 |
| 3. 카드 효과 구현 (BS → DH → 확격보) | 예정 |
| 4. 온라인화 (로그인, 매칭, 재접속, 타이머) | 예정 |
| 5. 폴리싱 | 예정 |

## 라이선스

듀얼 엔진으로 EDOPro ocgcore(AGPL-3.0 이상)를 쓸 예정이라 이 프로젝트도 AGPL-3.0-or-later로 공개합니다. 저장소에 공개할 때 GNU AGPL 전문을 `LICENSE` 파일로 함께 넣어 주세요.

| 구성 요소 | 라이선스 |
| --- | --- |
| React, React DOM | MIT |
| Vite, @vitejs/plugin-react | MIT |
| Vitest | MIT |
| TypeScript | Apache-2.0 |
| Pretendard (웹폰트, CDN) | SIL OFL 1.1 |
| Nanum Myeongjo (웹폰트, Google Fonts) | SIL OFL 1.1 |
