# 두 펫에서 무엇을 가져왔나

에스키는 한 명의 생활 리듬과 작은 창을 다루고, 아이씨와 떼루는 한 화면 안에서 두 캐릭터가 함께 움직인다. 이 예제에서 실행되는 행동 엔진은 후자에서 출발했다. 에스키 모듈은 원래 계산을 따로 실행해 비교할 수 있도록 넣었다.

## 에스키 v27의 경계

확인한 자료는 Windows v27 ZIP의 `resources/app.asar` 안에 든 빌드 결과와 방송 감시가 추가된 설치본이다. 230개 파일 가운데 229개가 같았고 설치본의 `dist-electron/main.js`가 바뀌었다. 설치본에 별도 `soop-live.cjs`가 추가됐다. 원본 묶음에는 개발용 TypeScript, 소스 맵과 빌드 구성이 없었다. 아래 줄 번호는 방송 확장 전의 JS 기준이다.

| 어느 부분인가 | 어디서 읽고 어떻게 작동하나 |
|---|---|
| 시작 | 배포용 package.json이 dist-electron/main.js를 실행한다. Electron 메인에서 창, 설정, 트레이, 알림을 관리한다. preload.js가 허용한 동작을 window.esky에 노출한다. |
| 옷과 행동 | [main.js 85~215행 발췌](../reference/esky/motion.excerpt.cjs)의 resolveOutfit → getMotionState → broadcastState를 본다. 자동 옷은 밤 10시~아침 8시 잠옷, 그다음 우선순위가 저녁 후드, 주말 고딕, 평일 카디건이다. |
| 행동 선택 | [behavior-policy.js](../reference/esky/behavior-policy.js)에서 낮과 밤의 후보 배열을 고른다. 23시~7시에는 잠을 세 칸 넣어 확률을 높인다. normal에서 이동은 7~14초, 제자리 동작은 18~36초다. |
| 이동 | [walk-physics.js](../reference/esky/walk-physics.js)의 기준 한 주기는 8 × 112ms 동안 48px, 초당 약 53.57px이다. 32ms마다 나머지 소수 거리를 다음 계산으로 넘긴다. 끝에 닿으면 turnAround에서 420ms 후 방향을 바꾼다. |
| 입력 | [pointer-hit-test.js](../reference/esky/pointer-hit-test.js)는 캐릭터와 말풍선 영역을 사각형으로 구한다. 메인에서 setShape와 마우스 입력 통과를 관리한다. 캐릭터 창 340×380, 조작 창 292×56, 설정 창은 별도로 동작한다. |
| 그림 | dist/assets의 렌더러가 PixiJS로 의상과 동작별 파일을 표시한다. 의상 기본 그림 7개와 동작 PNG 196개를 확인했다. 후드의 경우 idle·alert·pet·pout 각 4장, read·sit·sleep 각 3장, drag와 좌우 보드 각 1장이다. 이동 계산의 8단계와 이미지 수는 별개다. |
| 말과 알림 | dialogue.js가 대사, store.js가 설정과 일정을 맡는다. [reminders.js](../reference/esky/reminders.js)가 입력 검증, 조용한 시간, 기한과 다음 회차를 계산한다. main.js의 checkReminders와 presentReminder가 화면으로 보낸다. [두 제품의 메뉴와 차이](ALERTS.md)를 참고한다. |

네 개의 독립 JS 모듈은 v27 원문이다. main.js 발췌는 주변 상태를 필요로 한다. 독립 모듈은 [테스트](../tools/logic.test.cjs)에서 직접 호출한다. 원제품의 대사, 원화, 설정 데이터와 설치 프로그램은 배포 예제에 포함하지 않았다.

## 아이씨와 떼루의 폴더를 따라가기

1. 01_컨셉과 02_캐릭터시트에서 외형과 표정을 정한다. 03_모션에서 역할별로 어떤 그림이 몇 장 필요한지 쓴다. [주인공](../reference/pair/icy-states.json), [친구](../reference/pair/tteru-states.json), [합본](../reference/pair/duo-states.json)은 초기 요청 원문이다. 이후 추가된 angry 같은 동작은 [최종 규격](MOTION.md)에 있다.
2. 원래 assemble.sh는 실제로 만들어진 행만 임시 폴더로 복사한다. sprite-gen의 extract를 동작별로 실행하고 실패한 행은 projection 분할로 한 번 더 시도한다. 성공한 행만 compose-atlas로 합친 뒤 투명 WebP로 내보낸다. 품질 90, 알파 품질 100을 사용했다.
3. [sync-sprites.cjs](../reference/pair/sync-sprites.cjs)가 sheet.webp와 manifest.json에서 이미지 경로, 프레임 좌표, 재생 규칙을 모은다. 이 파일은 옛 폴더 구조를 전제로 한 읽기용 사본이다. 지금 예제에서는 [sprites.js](../web/sprites.js)가 같은 형태의 데이터를 로컬에서 만든다.
4. 04_앱의 Electron main.js와 preload.js가 투명 창을 담당했다. [창 생성부](../reference/pair/window.excerpt.cjs)를 참고한다. 06_앱_tauri는 ui/bridge.js와 Rust main.rs로 창과 이벤트 전달을 교체했다. [커서 처리부](../reference/pair/cursor.excerpt.rs)를 보면 클릭이 통과할 때 포인터를 다시 찾는 방법이 나온다. 05_배포는 빌드 결과를 모은 곳이다.
5. [sprite.js](../web/sprite.js)는 두 버전과 바이트 단위로 같다. [pet.js](../web/pet.js)는 Tauri판의 Actor, 따라오기, 합본, 말풍선, 마우스 처리를 가져와 한 마리만 있을 때의 분기와 입력 처리를 보완했다. 기존 앱의 모든 설정 메뉴나 옷장을 이식하지는 않았다.

## 이번 예제에서 새로 만든 부분

`tools/create.cjs`가 사용자 그림을 검사하고 새 프로젝트의 `web/profile.js`에 넣는다. `web/art.js`는 외부 파일 없이 모카와 콩의 각 프레임을 그린다. `web/demo.js`가 역할을 만들고 합류 과정을 진행하며 `web/alarm.js`가 로컬 일정을 판정한다. `web/bridge.js`가 미리보기, Electron, Tauri 중 현재 환경에 맞는 창 제어 함수를 연결한다. [실행 환경](SHELLS.md)과 [검수 방법](CHECK.md)을 이어서 읽으면 된다.

에스키처럼 만들려면 행동 선택 시각과 행동 지속 시간을 분리하고 의상별로 같은 상태 이름을 사용한다. 새 의상에 맞는 합본 그림이 없다면 해당 동작을 비활성화한다. 외형이 잠깐 다른 캐릭터로 바뀌는 것을 막을 수 있다.
