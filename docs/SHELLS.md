# 브라우저와 Windows 앱 실행

Windows x64에서 그림만 바꿔 바로 실행하려면 [경량판 ZIP과 pet.png 방식](LITE.md)을 먼저 사용한다. 아래는 소스를 수정하거나 직접 빌드하는 경우의 절차다.

## 미리보기

압축을 푼 다음 web/index.html을 열면 서버 없이 실행된다. 이 창은 배경과 시험 버튼이 보인다. 그림 선택은 현재 창의 임시 시험이다. 사용자가 다시 열어도 자기 캐릭터를 보려면 [생성 명령](MOTION.md)을 사용한다.

## Electron 프로젝트

Windows x64에서 Node.js 22.12 이상과 npm을 준비한다. 저장소에서 실행하면 모카와 콩이, 생성한 개인 프로젝트 폴더에서 실행하면 개인 펫이 나온다. PowerShell에서 npm.ps1 실행이 막히면 npm 대신 npm.cmd를 쓴다.

```sh
node --version
npm ci
npm test
npm run smoke
npm start
```

- 처음에 npm 패키지와 Electron 실행 파일을 받는다. 다운로드가 실패하면 설치 로그와 네트워크를 확인한다. 패키지가 설치됐지만 Electron 실행 파일이 없으면 `node node_modules/electron/install.js`를 실행하고 smoke부터 다시 시험한다.
- [desktop.cjs](../desktop.cjs)가 주 모니터 작업 영역 크기의 투명 창을 만든다. [preload.cjs](../preload.cjs)가 창 제어와 커서 이벤트에 필요한 기능만 넘긴다. [bridge.js](../web/bridge.js)에서 브라우저와 앱의 차이를 처리한다.
- 펫을 클릭하거나 끌어 보자. 둘일 때는 펫 우클릭이나 트레이에서 함께·주인공·친구를 고른다. 종료하려면 우클릭 또는 트레이에서 **종료**를 고른다. 트레이 아이콘이 안 보이면 숨겨진 아이콘도 확인한다.
- Windows 배포 폴더는 `npm run pack:win`으로 만든다. `release/MokaPet-win32-x64/MokaPet.exe`가 실행 파일이다. 주변 DLL과 resources를 포함한 폴더 전체를 유지한다. 같은 이름의 기존 결과는 먼저 보존한다. 개인 프로필도 이 앱에 들어간다. 설치 프로그램, 서명, 자동 시작 등록은 별도 작업이다.
- 캐릭터 표시 이름은 설정으로 바뀐다. 실행 파일 이름 MokaPet은 package.json의 pack:win 명령에서, 앱 식별자는 프로젝트 설정에서 따로 바꾼다. 공개 배포 전에는 새 이름과 아이콘을 적용하고 새 사용자 환경에서도 시험한다.

## 선택 경로인 Tauri 2

Rust MSVC 도구 체인, Windows C++ 빌드 도구, WebView2가 준비된 환경에서만 진행한다. 이 폴더의 [Rust 코드](../src-tauri/src/main.rs)는 선택용 구현이다. Electron 검증 결과를 Tauri에 그대로 적용하지 않는다.

```sh
rustc -vV
cargo check --locked --manifest-path src-tauri/Cargo.toml
cargo run --locked --manifest-path src-tauri/Cargo.toml
cargo build --release --locked --manifest-path src-tauri/Cargo.toml
```

[tauri.conf.json](../src-tauri/tauri.conf.json)이 web을 읽는다. 주 모니터의 작업 영역에 창을 맞추고 33ms 간격으로 포인터 위치에서 창 원점을 뺀 뒤 화면 배율로 나눈다. 투명한 곳에서는 클릭을 통과시키고 캐릭터 위에 커서를 놓으면 다시 입력을 받는다. 트레이에서 종료한다. 단독 캐릭터에도 모드 메뉴가 보일 수 있으나 웹 쪽에서 단독으로 유지한다. 번들 설치 제작은 비활성화했다.

rustc 자체가 실행되지 않으면 프로젝트 빌드에 앞서 Rust 설치와 필요한 DLL을 확인한다. 사용자의 개발 환경을 임의로 교체하지 않는다. Windows 이외의 운영체제, 보조 모니터 확장, 운영체제별 창 동작은 추가 시험이 필요하다.
