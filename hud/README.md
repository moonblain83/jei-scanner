# OP-01 NOVA · J-LINK HUD

제이님 전용 NERV 스타일 인터랙티브 오퍼레이터 대시보드(PWA) + 아이폰 Scriptable 홈화면 위젯.

- 라이브: https://moonblain83.github.io/jei-scanner/hud/
- 홈 화면에 추가: Safari로 열기 → 공유 → "홈 화면에 추가" (전체 화면 앱처럼 열림)

## 구성

| 파일 | 설명 |
| --- | --- |
| `index.html` | 대시보드 PWA (단일 파일, 인라인 CSS/JS) |
| `manifest.webmanifest`, `icons/` | 홈 화면 추가용 매니페스트·아이콘 |
| `assets/avatar-*.webp` | 대시보드용 표정 5종 (720×960 WebP) |
| `assets/avatar-*.jpg` | Scriptable 위젯용 표정 5종 |
| `assets/avatar-*.png` | 원본 해상도 PNG (참조용) |
| `dialogues.json` | 대사 218종 (8개 카테고리) — 대시보드·위젯이 함께 사용 |
| `scriptable-widget.js` | 아이폰 Scriptable 홈화면 위젯 코드 (통째로 복사·붙여넣기) |

## 표정 5종

`idle`(기본·차분) · `glance`(슬쩍 시선) · `annoyed`(연타 짜증) · `alert`(경고·놀람) · `smile`(옅은 미소)

## 인터랙션

- 캐릭터 영역을 톡톡 터치 → 표정 + 애니메이션 + 대사가 즉시 바뀜
- 1.5초 안에 3연타 이상 → `annoyed` 짜증 모드(약 4초 유지)
- 10초 이상 터치 없음 → `idle`/`glance` 대기 상태로 복귀
- 대기 중 랜덤 애니메이션: 숨쉬기·스캔라인·HUD 깜빡임·가끔 시선 돌리기·글리치 전환

## 실시간 데이터

- 날씨: Open-Meteo 서울 (현재 기온·체감·최고/최저·강수확률)
- 다음 일정: `../data/latest.json` → `keySchedule.items` (5.2초마다 순환)
- 스캐너: `../data/latest.json` → 지수(KOSPI/KOSDAQ/S&P500/NASDAQ)·VIX·F&G·원장 승률·매매일지 (티커 스크롤)
