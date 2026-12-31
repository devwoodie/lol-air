# 개요

## 무엇

**LOL.AIR** — 리그 오브 레전드 전용 보조 프로그램(LoL companion app). Mac·Windows 데스크톱 앱.

- 한 줄 소개: **가볍게 켜 두는 롤 보조 프로그램**

- 표기: 대문자 `LOL.AIR`, 읽기 "롤에어"
- 이름 뜻: 맥북 에어처럼 '가벼움'
- 주소: `lol-air.devwoodie.com` — 소개·다운로드 페이지와 소환사 검색 API(`/api/...`)

## 지금 상태

- **최신 공개 1.3.0**(2026-12-31): Windows·Mac(유니버설) 설치 파일, 자동 업데이트. 내려받기는 [GitHub Releases](https://github.com/devwoodie/lol-air/releases/latest)와 소개 페이지 [lol-air.devwoodie.com](https://lol-air.devwoodie.com)
- 소개 페이지는 한국어(`/`)·영어(`/en`), 이용약관(`/terms`)·개인정보처리방침(`/privacy`)이 있다
- 로컬 기능(롤 클라이언트 연결·자동 수락·룬·선택 챔피언·내 전적·트레이·자동 실행·자동 업데이트, 1.3.0 의 LP 변화 알림·매칭 대기 시간·내 챔피언 기록·칼바람 추천)은 가짜 롤 클라이언트로 확인했고, 진짜 롤 클라이언트 확인은 남아 있다(확인 필요)
- **소환사 검색**은 개발 빌드에서만 켜져 있고, Riot 정식(Production) 키를 신청해 심사 중이다([riot-policy](riot-policy.md#정식-키-신청))
- 기능별 상태는 [features-v1](features-v1.md), 2차 후보는 [features-v2](features-v2.md), 남은 일은 [roadmap](roadmap.md)

## 왜

OP.GG 데스크톱 앱은 무겁고 여러 게임을 함께 다룬다. LOL.AIR 는 **롤만, 가볍게, 예쁘게** 만든다.

## 차별점

| 항목   | LOL.AIR                             |
| ------ | ----------------------------------- |
| 크기   | Tauri 사용, 설치 파일·메모리가 작다 |
| 디자인 | 깔끔한 화면, 광고 없음              |
| 범위   | 롤에서 꼭 필요한 기능만             |

## 경쟁

OP.GG(데스크톱 앱, 룬 자동 적용), LOL.PS, DEEPLOL, 포로지지, U.GG, Blitz, Mobalytics, Porofessor 등.
한국 서비스 중 데스크톱 앱을 제대로 운영하는 곳은 OP.GG 정도다.

## 정해 둔 것

- 한 줄 문구: "가볍게 켜 두는 롤 보조 프로그램". 대표 색 글래시어 `#b4ecf7`, 글꼴 Pretendard, 로고 Exo 2 ([brand](brand.md))
- 문구 말투: 해요체, 조사는 붙여 쓴다
- 룬 페이지 이름: `LOL.AIR 챔피언이름` (예: `LOL.AIR 아리`)
- 비용 0원: Riot API 키 무료, Vercel 무료 플랜, 공개 레포의 GitHub Actions 무료, 도메인은 이미 보유
- 앱 안과 소개 페이지에 비보증 문구를 영어·한국어로 표시 ([README](../README.md#고지) 참고)
