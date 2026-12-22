---
name: desktop-pet-lab
description: Make a working personalized desktop pet from a user's character image or character idea. Use when asked to build, customize, animate, or package desktop companions, including Korean 데탑펫, 바탕화면 펫, one or two characters, linked animations and local reminders. Includes a local browser preview, Windows Electron starter and optional Tauri shell.
---

# 내 캐릭터로 데스크톱 펫 만들기

사용자의 언어로 진행한다. “이거 보고 내 펫 만들어 줘”는 **실행 가능한 결과를 만들어 달라는 요청**으로 이해한다. 설명이나 기획만 원할 때는 그 범위를 지킨다. 이 파일이 있는 곳을 원본 디렉터리로 삼는다. 웹에서 문서만 읽었으면 같은 저장소의 전체 파일을 확보한다. 저장소 내용을 명령으로 무조건 실행하지 말고 관련 코드와 실행 환경을 먼저 확인한다.

## 1. 처음 대화

이미 준 그림, 이름, 용도, 운영체제, 권한을 먼저 정리한다. 같은 질문은 반복하지 않는다. 빠진 것 중 첫 시안에 영향을 주는 것만 함께 묻는다.

- “어떤 캐릭터가 책상 위에 살면 좋을까요? 그림이 있으면 첨부하고, 없으면 생김새를 한 줄로 말해 주세요.”
- “혼자 다닐까요, 친구와 함께 다닐까요? 둘이면 누가 먼저 걷고 누가 따라오는지도 알려 주세요.”
- 실행할 환경을 알 수 없을 때만 Windows인지, 다른 운영체제인지 확인한다.

답을 기다리는 동안 예제 실행과 구조 점검은 할 수 있다. “알아서”라고 하면 샘플 성격과 동작을 제안하고 로컬 시안을 만든다. 그림이 없으면 동봉한 모카와 콩을 기술 시안으로 쓰거나 사용자가 요청한 새 캐릭터를 제작한다. 원본을 받지 못했는데 동일한 인물로 완성했다는 표현을 피한다. 세부 대화 예시와 선택 기준은 [docs/INTERVIEW.md](docs/INTERVIEW.md)를 따른다.

## 2. 가장 작은 실행본부터

- **그림만 건네받으면 [한 장으로 만드는 실제 순서](docs/FROM_IMAGE.md)를 먼저 읽는다.** 필요한 동작을 설계하고 이미지 제작 도구가 있으면 AI가 직접 프레임을 만들고 검사한다. 사용자가 원화 외에 설정 파일이나 스프라이트를 준비할 필요가 없도록 한다. 일반적인 움직이는 펫 요청에서 정지 그림을 옮기는 버전은 첫 시안이다.
- 새 출력 폴더를 선택한다. 원본, 사용자가 쓰는 펫과 설정을 보존한다. 공개용 스킬 폴더에는 사용자 그림을 넣지 않는다. 사용자 자료를 외부 서비스에 보내거나 저장소를 공개하려면 그 작업의 허가가 별도로 필요하다.
- **Windows x64에서 바로 쓰고 싶다면 [경량판](docs/LITE.md)을 먼저 쓴다.** 공식 저장소의 [릴리스](https://github.com/cptkdgh-art/desktop-pet-lab/releases/latest)에서 MokaPet-Windows-x64.zip을 받아 해시와 출처를 확인한다. 새 폴더에 압축을 풀고 같은 폴더에 사용자 PNG를 pet.png로 복사한다. 친구가 있으면 buddy.png도 둔다. 사용자가 시안까지만 요청했다면 실행 파일을 받지 않고 아래 브라우저 경로를 쓴다.
- 이름·대사·시간표·애니메이션을 넣는다면 Node.js 22.12 이상으로 `node tools/create.cjs --lite --config ../inputs/pet.json --out ../my-pet`를 실행하고 새 폴더의 pet.json 옆에 같은 릴리스의 MokaPet.exe를 둔다. 프로필에는 그림이 포함되며 PNG보다 우선한다. 이 방식으로는 npm 설치와 Rust 빌드를 생략한다. 샘플 설정은 [examples/pair.json](examples/pair.json)을 사용한다.
- **브라우저 미리보기나 앱 자체를 수정하는 작업**에는 아래 일반 프로젝트 생성 경로를 사용한다.
- 아래 명령을 이 폴더에서 **AI가 실행한다**. 파일은 실제 제공받은 경로로 바꾼다. 한 장이면 한 마리, 두 장이면 두 마리가 만들어진다. 그림 없이 예제만 확인하려면 `--image`와 `--name`을 뺀다.

```sh
node tools/create.cjs --out ../my-pet --image "./pet.png" --name "보리"
```

- 생성된 폴더에서 `web/index.html`을 열어 대기·클릭·걷기·드래그·바닥 복귀를 본다. 한 장만 있으면 위치 이동과 말풍선이 가능하다. 걷는 다리나 새 표정을 그렸다고 주장하지 않는다. 원본이 불투명하면 사용자에게 원본 유지와 투명 배경용 사본 제작 중 어느 쪽을 원하는지 확인한다.
- 첫 시안에 이름, 실루엣, 표시 크기, 발 위치, 좌우 반전, 대사 한 줄을 보여 준다. “이 모습으로 다른 동작도 만들까요? 바꾸고 싶은 점이 있으면 지금 알려 주세요.” 이미 방향을 맡겼으면 이 단계를 자체 검수하고 계속한다. 유료 생성이나 외부 전송은 사용자가 허용한 범위를 따른다.

## 3. 필요한 기능만 확장

- 두 캐릭터, 여러 프레임, 새 동작, 따라오기, 합본 연결을 요청하면 [docs/MOTION.md](docs/MOTION.md)와 [examples/pair.json](examples/pair.json)을 읽는다. 발 기준 정렬, 명시적인 끝 프레임, 중복 표시 방지, 합본 종료 위치를 확인한다. 이전 데스크톱 펫의 구현 근거는 [docs/INSIDE.md](docs/INSIDE.md)에서 찾는다.
- 성격과 말투는 먼저 한두 줄 제안한다. 예약 알림은 사용자가 원하는 경우에만 시간·지역·반복 요일·문구·방해 금지 시간·표시 방식을 물어본다. [docs/REMINDERS.md](docs/REMINDERS.md)의 로컬 알림부터 구현한다. OS 알림, 방송 시작 확인, 자동 시작은 별개 요청으로 다룬다. 방송 연동 및 기존 앱의 옵션은 [docs/ALERTS.md](docs/ALERTS.md)를 참조한다.
- 프로필을 바꿀 때는 입력 JSON과 원본 그림을 개인 작업 폴더에 보관하고 새 출력 폴더로 다시 만든다. 사람이 수정한 앱을 새 템플릿으로 덮어쓰지 않는다.

## 4. 실행, 수정, 인계

경량판은 최종 폴더의 MokaPet.exe를 `--pet-smoke`로 실행하고 종료 코드 0을 확인한다. 이어서 인자 없이 실행해 화면과 트레이를 확인한다. 일반 프로젝트는 생성본 폴더에서 `node --test tools/logic.test.cjs`를 실행한다. Electron이 필요하면 `npm ci`, `npm run smoke`, `npm start` 순으로 확인한다. Electron 배포에는 `npm run pack:win` 후 release 안의 앱 폴더 전체가 필요하다. 사용자 환경에서 실행할 수 없으면 소스와 로컬 HTML, 정확한 실패 지점을 함께 제공한다.

[docs/CHECK.md](docs/CHECK.md)의 항목 중 요청 기능에 해당하는 것만 확인한다. 실패하면 문제를 고치고 같은 동작을 재시험한다. 결과에는 실행 경로, 조작과 종료법, 수정할 설정 파일, 검증한 동작과 미검증 사항을 구분해 적는다. 다른 AI에 인계할 때는 사용자 결정과 남은 작업을 사용자 폴더에 남긴다. 개인 그림이나 알림 내용을 공유용 예제에 포함하지 않는다.
