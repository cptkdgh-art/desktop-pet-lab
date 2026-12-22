# 경량판으로 내 펫 바로 띄우기

Windows x64와 Microsoft Edge WebView2 런타임이 필요하다. 실행하는 사람에게 Rust, Node.js, Electron 설치는 필요 없다. 이 프로젝트에서 말하는 경량화 기준은 **배포 파일 크기**다. 실행 중 메모리와 배터리 사용량은 별도 측정이 필요하다.

## 내 그림 한 장만 있다면

1. [Windows 경량판 ZIP](https://github.com/cptkdgh-art/desktop-pet-lab/releases/latest/download/MokaPet-Windows-x64.zip)을 내려받아 새 폴더에 전부 푼다. 실행 파일은 코드 서명이 없다. 출처와 릴리스의 SHA-256 값을 확인한다.
2. 투명한 전신 PNG 사본을 같은 폴더에 **pet.png**라는 이름으로 둔다. 친구도 원하면 **buddy.png**를 추가한다. PNG 한 장당 16 MiB, 16,777,216픽셀까지다. JPG의 확장자만 바꾸면 열리지 않는다.
3. **MokaPet.exe**를 실행한다. 그림 위를 누르면 인사하고 끌어 올렸다 놓으면 내려온다. 트레이 아이콘이나 펫을 우클릭해 종료한다. 이미지를 교체한 뒤에는 다시 실행한다.

| 실행 파일 옆에 둔 파일 | 실행 결과 |
|---|---|
| 없음 | 기본 모카와 콩의 움직임을 보여 준다. |
| pet.png | 한 마리만 나타난다. 좌우를 뒤집지 않는다. |
| pet.png와 buddy.png | 친구가 주인공을 따라온다. 합본 그림이 없어 포옹은 생략한다. |
| pet.json | 그림, 이름, 대사, 여러 컷과 예약을 읽는다. PNG보다 우선한다. |

폴더가 다르면 서로 다른 그림을 보관할 수 있다. 한 번에 하나씩 실행한다. 같은 앱의 알림 중복 기록은 공유된다. pet.json을 잠시 다른 폴더에 두고 다시 열면 PNG 방식으로 돌아온다. Windows 탐색기에서 파일 확장명을 켜서 pet.png.png처럼 저장되지 않았는지 확인한다.

## AI가 동작과 알림을 추가할 때

사용자에게 자료 정리를 넘기지 않는다. 코딩 AI가 [한 장으로 시작하는 절차](FROM_IMAGE.md)를 따라 제공된 그림과 새로 만든 컷을 정리한다. 릴리스의 EXE를 한 번 받아 두면 아래 명령에는 Node.js만 있으면 된다. 명령은 스킬 폴더에서 실행한다.

```sh
node tools/create.cjs --lite --image "../inputs/cat.png" --name 밤이 --time 15:00 --message "물 마실까?" --out ../night
node tools/create.cjs --lite --config examples/pair.json --out ../friends
```

첫 줄은 매일 15시, 두 번째는 동봉한 걷기와 포옹 시트에 평일 알림을 연결하는 별도 예시다. 사용자의 요청에 맞게 [요일과 시각](REMINDERS.md)을 정한다. 생성된 폴더에 MokaPet.exe를 복사하면 된다. 새 경로만 사용하며 기존 폴더는 덮어쓰지 않는다.

기본 프로필은 그림까지 넣은 JSON 한 개다. 설정을 바꾸려면 입력 JSON을 수정한 뒤 새 출력 경로로 다시 만든다. 입력 그림 합계는 32 MiB까지, 완성한 JSON은 46 MiB까지다. 이 파일에는 **개인 그림과 일정이 들어 있으므로 공유 전에 내용을 확인한다.** 실제 채널 조회, 개인 메시지 전송, 시스템 시작 등록은 포함하지 않았다.

## 아이씨와 떼루를 가볍게 만든 방법

당시 작업 기록과 두 빌드의 소스, 배포 파일을 대조했다. 같은 프로젝트의 Electron ZIP은 128,173,398바이트, Tauri ZIP은 4,391,506바이트였다. 후자의 실행 파일은 6,544,384바이트였고 ZIP에는 안내문도 들어 있었다. 이 수치는 당시 두 배포본의 실측치다. 현재 예제에는 다른 그림과 기능이 들어간다.

1. **화면은 유지한다.** 스프라이트의 좌표와 재생 시각을 읽는 [sprite.js](../web/sprite.js), 캐릭터의 상태와 상호작용을 다루는 [pet.js](../web/pet.js)를 공유한다. 원작은 움직임을 초당 30회 갱신하고 직전에 그린 영역만 지웠다.
2. **창 제어를 분리한다.** [bridge.js](../web/bridge.js)가 Electron의 preload와 Tauri의 invoke·event 차이를 처리한다. 운영체제 창, 커서, 트레이는 [Rust](../src-tauri/src/main.rs)에 둔다. 큰 브라우저 실행 파일을 앱에 동봉하는 비용을 Windows의 WebView2 런타임을 이용해 줄였다.
3. **클릭을 돌려준다.** 주 모니터 작업 영역에 투명 창을 놓고 33ms마다 마우스 위치에서 창 원점을 빼고 배율로 나눈다. JS에서 그림의 알파값과 영역을 확인해 빈 곳에서는 클릭을 통과시킨다. 원래는 커서가 움직일 때만 위치를 전송했다. 새 예제는 캐릭터가 멈춰 있는 커서 밑으로 걸어올 때도 재검사한다.
4. **크기를 줄여 빌드한다.** [Cargo.toml](../src-tauri/Cargo.toml)의 release 설정은 크기 최적화, 링크 단계 최적화, 코드 생성 단위 1개, panic 시 종료, 디버그 심볼 제거를 사용한다. [tauri.conf.json](../src-tauri/tauri.conf.json)의 frontendDist는 web만 가리킨다. 이전 앱은 WebP 시트와 좌표를 넣었고 이번 기본 예제는 그림을 코드로 그린다.
5. **원본 제작 방식에 선택지를 더했다.** 이 버전의 local_asset은 실행 파일 옆 세 이름만 읽는다. 고정된 캐릭터 하나로 배포하려면 일반 생성기로 만든 web/profile.js를 빌드에 포함한다. 사용자가 직접 캐릭터를 바꾸는 버전은 공용 EXE와 개인 pet.json을 나눠 둔다.

## 소스에서 직접 빌드하고 확인하기

Windows x64 MSVC용 Rust, Visual Studio C++ 빌드 도구, Windows SDK와 WebView2가 있는 환경에서 실행한다. 처음에는 Cargo가 잠금 파일에 고정된 의존성을 받는다. 스킬 원본과 일반 생성 프로젝트에서 모두 빌드할 수 있다.

```powershell
rustc -vV
cargo build --release --locked --manifest-path src-tauri/Cargo.toml
$exe = (Resolve-Path 'src-tauri/target/release/moka-pet-lab.exe').Path
$p = Start-Process -FilePath $exe -ArgumentList '--pet-smoke' -Wait -PassThru -WindowStyle Hidden
$p.ExitCode
```

별도 CARGO_TARGET_DIR이 설정돼 있으면 해당 폴더의 release를 본다. 새 폴더에서 실행 파일 이름을 MokaPet.exe로 바꿔도 된다. 자체 검사는 화면 밖에 시험 창을 열며 성공 0, 화면·입력 검사 실패 1, 시간 초과 2로 끝난다. 스킬 원본에서는 `python -B tools/lite_test.py $exe`로 기본, 한 장, 두 장, 프로필, 잘못된 PNG를 한 번에 확인한다. 실제 바탕화면과 트레이 조작은 [직접 확인표](CHECK.md)에서도 점검한다.
