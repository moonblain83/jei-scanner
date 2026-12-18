# jei-mote · 제이의 그림일기 🖍️

『mote - 사진으로 그리는 그림일기』 감성의, **API 키 없이 바로 동작하는** 제이님 전용 그림일기 PWA.
사진 한 장을 고르면 100% 브라우저 Canvas 필터로 손그림 스티커가 되고, 달력에 차곡차곡 모아
포스터 · 아이폰 배경화면으로 만들 수 있어요.

## 배포 주소

| 용도 | 주소 |
| --- | --- |
| 실제 배포 (GitHub Pages) | https://moonblain83.github.io/jei-scanner/mote/ |
| 소스 저장소 | `moonblain83/jei-scanner` 의 `mote/` 폴더 (이 `repos/jei-mote` 가 원본) |

> 참고: GitHub 연결 앱 권한상 새 저장소 생성(`gh repo create`)이 막혀(403 Resource not accessible by integration)
> `moonblain83/jei-scanner` 의 서브경로 `/mote/` 로 배포했어요. 나중에 `moonblain83/jei-mote` 저장소를
> 만들 수 있게 되면 이 폴더 그대로 push 하면 `https://moonblain83.github.io/jei-mote/` 에서도 동작합니다(모든 경로가 상대경로).

## 주요 기능

### 1. 달력 (오늘의 그림일기)
- 월간 달력: 날짜 칸마다 그날 저장한 손그림 스티커 썸네일이 살짝 기울어져 꽂힘 (하루 여러 장이면 `+N`)
- `‹ 2026년 12월 ›` 월 이동, `이달의 스티커 N개`, 오늘 날짜 강조
- 날짜 탭: 일기가 있으면 상세 시트(큰 스티커 · 한 줄 메모 · 날짜 · 이미지 저장 · 수정 · 삭제), 비어 있으면 바로 작성 시트
- 작성 시트:
  - 사진 업로드 (`input type=file accept="image/*"`, 카메라/앨범) 또는 내장 샘플 사진 3종(노을 바다 · 고양이 · 꽃다발)
  - **API 키 없는 Canvas 손그림 필터 3종**
    1. **색연필 일러스트** — 뭉갠 색면 + 빗금/그레인 연필 질감 + 은은한 흑연 윤곽선
    2. **따뜻한 수채화** — 두 단계 번짐(블러) 색면 + 물고임 테두리 + 종이 질감
    3. **귀여운 굵은 펜선** — 팝 컬러 플랫 + 저해상도 Kuwahara 윤곽 검출로 만든 굵은 펜선
  - 스티커 오려내기: 원형 · 둥근 사각 · 폴라로이드 · 하트 · 구름 프레임, 흰 테두리 두께(0~36px), 배경(투명/크림 종이), 드롭 섀도우
  - 한 줄 메모(최대 60자) → **IndexedDB** 에 스티커(WebP) · 썸네일 · 원본 사진 저장

### 2. 모아보기 (1년 갤러리)
- 해 이동(`‹ 2026년 ›`), 보기 전환: **미니 그리드**(12개월 카드에 스티커 미리보기) / **타임라인**(월별 목록 + 메모)
- 월 카드 탭 → 해당 달 달력으로 이동, 타임라인 항목 탭 → 상세 보기

### 3. 만들기 (포스터 · 배경화면)
- 모은 스티커를 자동 배치해 Canvas 고해상도 PNG 로 저장
  - 📅 이번 달 달력 포스터 (1200×1600) — 달 선택 가능
  - 🧷 스티커 모음 포스터 (1200×1600) — 최대 15장
  - 📱 아이폰 배경화면 (1179×2556, 9:19.5) — 잠금화면 시계 영역 비움
- 타이틀 문구 커스터마이즈, 배경 테마 3종: 크림 페이퍼 / 밤하늘(별·초승달) / 민트 파스텔

### 4. 설정
- **선택: AI 손그림 변환** — 기본은 꺼짐(자체 손그림 필터). 켜면 Google Gemini(`gemini-2.5-flash-image`) 또는 OpenAI(`gpt-image-1`) API 키를 입력해 작성 시트에서 `✨ AI 손그림 변환` 사용.
  키는 이 브라우저 `localStorage` 에만 저장되고, 각 회사 공식 API 로만 브라우저에서 직접 호출됩니다(별도 서버 없음).
- **데이터 백업/복원**: JSON 내보내기 · 가져오기(병합), 샘플 일기 채우기(이번 달 7편), 전체 초기화
- 저장 편수·용량 표시

### PWA
- `manifest.webmanifest` (standalone, 테마 `#FAF7F2`), 아이콘 SVG/PNG(192·512·apple-touch 180)
- `apple-mobile-web-app-capable`, `viewport-fit=cover`, iOS 상태바 대응, safe-area 패딩
- 서비스 워커(`sw.js`): 앱 셸 캐시 → 오프라인에서도 열림
- 아이폰 사파리: 공유 → **홈 화면에 추가**

## 파일 구조

```
index.html               앱 화면 (4탭 + 시트 + 토스트)
css/style.css            크림 페이퍼 톤 모바일 퍼스트 UI
js/app.js                상태·탭·달력·상세·에디터·갤러리·만들기·설정
js/filters.js            Canvas 손그림 필터 3종 (640×640)
js/sticker.js            스티커 프레임(원형/둥근사각/폴라로이드/하트/구름) · 흰 테두리 · 그림자
js/samples.js            내장 샘플 장면 3종 (노을 바다 · 고양이 · 꽃다발)
js/maker.js              달력 포스터 · 스티커 모음 포스터 · 아이폰 배경화면 렌더
js/ai.js                 (선택) Gemini / OpenAI 이미지 변환 호출
js/db.js                 IndexedDB 래퍼
js/util.js               유틸리티
manifest.webmanifest     PWA 매니페스트
sw.js                    서비스 워커 (앱 셸 캐시)
icons/                   앱 아이콘 (icon.svg · 192 · 512 · apple-touch-icon)
scripts/make_icons.py    아이콘 생성 스크립트 (PIL)
```

## 로컬에서 실행

```bash
cd repos/jei-mote
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000/ 열기
```

## 데이터

모든 그림일기(스티커 · 썸네일 · 원본 사진 · 메모)는 이 기기 브라우저의 **IndexedDB**(`jei-mote-db`)에만 저장됩니다.
외부 서버로 보내는 기능은 없으며, AI 변환을 직접 켜고 API 키를 넣은 경우에만 해당 회사 API 로 사진이 전송됩니다.
