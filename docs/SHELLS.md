# 브라우저와 Windows 앱 실행

Windows x64에서 그림만 바꿔 실행하려면 [경량판 ZIP과 pet.png 방식](LITE.md)을 먼저 사용한다. 아래 절차는 소스를 실행하거나 개인 프로젝트를 만드는 경우까지 포함한다.

## 경량판 ZIP

1. [Windows 릴리스](https://github.com/cptkdgh-art/desktop-pet-lab/releases)에서 `MokaPet-Windows-x64.zip`을 받아 새 폴더에 전부 푼다. 실행 파일에 코드 서명이 없으므로 출처와 공개된 SHA-256 값을 확인한다.
2. `MokaPet.exe`를 실행한다. 개인 그림은 같은 폴더의 `pet.png`, 친구 그림은 `buddy.png`로 둔다. `pet.json`이 있으면 두 PNG보다 먼저 읽는다.
3. 펫 또는 알림 영역의 트레이 아이콘을 우클릭해 모드를 바꾸거나 **종료**를 선택한다. 한 마리 프로필에는 모드 메뉴가 나타나지 않을 수 있다.

경량판은 Node.js와 Rust가 필요 없지만 Microsoft Edge WebView2 Runtime이 필요하다. 자세한 그림 제한과 pet.json 생성법은 [LITE.md](LITE.md)에 있다.

## 브라우저 미리보기

압축을 푼 다음 `web/index.html`을 열면 서버 없이 실행된다. 이 창은 배경과 시험 버튼이 보인다. 그림 선택은 현재 창에서만 유지된다. 저장 가능한 개인 캐릭터는 생성 명령을 사용한다.

## 개인 Electron 프로젝트 만들기

Windows x64에 Node.js 22.12 이상과 npm을 준비한다. 저장소 폴더에서 한 장짜리 개인 프로젝트를 만든다.

```powershell
node tools/create.cjs --out ../my-pet --image "C:\Users\me\Pictures\cat.png" --name "밤이" --time 15:00 --message "물 마실까?"
cd ../my-pet
npm ci
npm test
npm run smoke
npm start
```

두 캐릭터 예제는 원본 저장소에서 `node tools/create.cjs --config examples/pair.json --out ../friends`로 만든다. 생성기는 기존 폴더를 덮어쓰지 않는다. PowerShell에서 `npm.ps1` 실행이 막히면 `npm.cmd`를 사용한다.

`npm ci`는 잠금 파일의 패키지와 Electron 실행 파일을 받으므로 인터넷 연결이 필요하다. 다운로드가 중단되어 Electron 실행 파일만 없다면 `node node_modules/electron/install.js`를 실행하고 smoke부터 다시 확인한다. smoke는 성공 0, 검사 실패 1, 시간 초과 2로 종료한다.

- [desktop.cjs](../desktop.cjs)는 주 모니터 작업 영역에 투명 창을 만들고, 디스플레이 배율이나 작업 영역이 바뀌면 크기를 다시 맞춘다. 같은 앱을 두 번 실행하면 두 번째 창을 만들지 않는다.
- [preload.cjs](../preload.cjs)는 창 제어, 커서, 모드와 셸 오류 이벤트만 웹에 전달한다. [bridge.js](../web/bridge.js)는 브라우저와 Tauri의 차이를 처리한다.
- 펫을 클릭하거나 끌 수 있다. 둘일 때는 펫 우클릭 또는 트레이에서 함께·주인공·친구를 선택한다. 종료는 두 메뉴의 **종료**를 사용한다. 트레이 아이콘이 안 보이면 작업 표시줄의 `^` 숨겨진 아이콘을 확인한다.
- Windows 앱 폴더는 `npm run pack:win`으로 만든다. 결과는 `release/MokaPet-win32-x64/MokaPet.exe`다. 주변 DLL과 `resources`를 포함한 폴더 전체를 유지한다. 설치 프로그램, 코드 서명과 자동 시작 등록은 별도 작업이다.
- 공개 배포 전에 실행 파일 이름, package.json의 제품 정보, 앱 식별자와 아이콘을 새 이름에 맞추고 새 Windows 사용자 환경에서 수동 확인한다.

## 알림 예약 확인

이 예제의 알림은 Windows 배너가 아니라 펫 위 말풍선이다. 앱이 켜진 동안 현지 시각을 사용한다. `web/index.html`의 **알림 시험**은 첫 문구만 확인하며 실제 예약 타이머는 데스크톱 셸에서 작동한다.

처음 설정할 때는 개인 설정 사본의 `time`을 현재 시각에서 2분 뒤로, `days`를 그 시각의 요일로 바꾼다. 해당 시각이 `quiet` 구간 밖인지 확인하고 `npm start` 또는 경량판을 켜 둔다. 같은 분에는 한 번만 표시하며, 앱 종료나 절전 중 지나간 시각은 소급하지 않는다. 규칙은 [REMINDERS.md](REMINDERS.md)에 있다.

## Windows 문제 해결

| 증상 | 확인할 내용 |
|---|---|
| 경량판이 시작되지 않음 | Microsoft Edge WebView2 Runtime을 설치 또는 복구한다. Electron 소스 실행은 자체 Chromium을 사용한다. |
| 기본 그림만 보임 | 탐색기에서 파일 확장명을 표시하고 `pet.png.png`가 아닌지 확인한다. JPG의 이름만 바꾸지 말고 실제 PNG를 사용한다. |
| pet.json 오류가 화면에 표시됨 | JSON 문법, `icy.idle`, size 0.5~2, HH:MM 시각과 요일 0~6을 확인한다. pet.json을 옮겨 PNG 방식과 구분한다. |
| 트레이 아이콘이 보이지 않음 | 작업 표시줄의 숨겨진 아이콘을 확인한다. 펫 우클릭 메뉴로도 종료할 수 있다. |
| 펫 크기·위치·클릭 지점이 어긋남 | Windows 디스플레이 배율과 주 모니터를 확인하고 앱을 재시작한다. 서로 다른 배율의 모니터를 연결·분리한 뒤 다시 확인한다. |
| npm 명령이 차단됨 | PowerShell에서는 `npm.cmd`를 사용하거나 조직의 실행 정책 담당자에게 문의한다. |

트레이 표시, 우클릭 종료, 예약 말풍선, WebView2 미설치 안내, 서로 다른 배율의 다중 모니터와 주 모니터 변경은 **Windows 전용 수동 확인 항목**이다. 이 저장소의 Linux 자동 검사 결과로 확인됐다고 간주하지 않는다.

## 선택 경로인 Tauri 2

Rust MSVC 도구 체인, Visual Studio C++ 빌드 도구, Windows SDK와 WebView2가 준비된 환경에서만 진행한다. 이 폴더의 [Rust 코드](../src-tauri/src/main.rs)는 선택용 구현이다. Electron 검증 결과를 Tauri에 그대로 적용하지 않는다.

```powershell
rustc -vV
cargo check --locked --manifest-path src-tauri/Cargo.toml
cargo run --locked --manifest-path src-tauri/Cargo.toml
cargo build --release --locked --manifest-path src-tauri/Cargo.toml
```

[tauri.conf.json](../src-tauri/tauri.conf.json)은 web을 읽는다. 주 모니터의 작업 영역에 창을 맞추고 33ms 간격으로 포인터 좌표를 전달한다. 투명한 곳에서는 클릭을 통과시키며 트레이 또는 펫 우클릭 메뉴에서 종료한다. loose `pet.png`만 있는 단독 모드에서는 불필요한 모드 항목을 만들지 않는다. pet.json은 웹 검증 뒤 역할을 확정하므로 네이티브 메뉴가 먼저 만들어지는 현재 예제에서는 모드 항목이 남을 수 있다. 번들 설치 제작은 비활성화했다.

rustc 자체가 실행되지 않으면 프로젝트를 수정하기 전에 Rust 설치와 필요한 DLL을 확인한다. Windows 이외의 운영체제, 보조 모니터 확장, 배율별 창 동작은 추가 시험이 필요하다.
