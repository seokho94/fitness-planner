# 앱 아이덴티티 정의 (앱 이름·아이콘·스플래시·manifest 메타)

- 작업: FP-35 (상위: FP-23 시각 디자인 시스템 정의 및 화면 시안 준비)
- 작성일: 2026-10-01
- 상태: 초안 — **앱 이름·패키지 ID 미확정(가칭)**
- 기준 문서
  - [디자인 시스템·디자인 토큰](./design-tokens.md)(이하 **S2**) 1장(P-3 차분한 톤), 3.2절(테마 변수), 4장(명도 대비), 9장(theme-color·다크 모드 자산)
  - [앱 시작 순서·로컬 DB 수명주기](../mvp-design/app-lifecycle.md)(이하 **LC**) 3장(스플래시)
  - [Platform 인터페이스](../mvp-design/platform-interface.md)(이하 **PI**) 4.8절(`appInfo`), 4.9절(`systemUi.hideSplash`)
  - [데이터 내보내기·가져오기와 설정](../../2.feature/mvp-spec/data-io-settings.md)(이하 **T9**) 5.1절 #11(S-16 앱 정보)
  - [사전조사 종합 요약](../pre-research-summary.md) 2단계(PWA → Android 패키징), [기술 스택 조사](../../0.refference/tech-stack-research.md) Capacitor 도입 절차

> **외부 정보 표기**: PWA manifest 규격, maskable 안전 영역, Android adaptive icon·SplashScreen API 크기, Play Console 정책, 생성 도구 동작은 작성자(Claude)가 알고 있는 지식으로 적었고 웹에서 다시 확인하지 않았다. 해당 서술에는 **(기준 시점 2026-10, 확인 필요)** 를 붙인다. 2단계 착수 시 공식 문서로 확인한다.

S-16 '앱 정보 v0.1.0', PWA manifest(2단계 1번), Android 런처 아이콘·스플래시(2단계 3~4번)가 공통으로 쓰는 **앱 이름, 아이콘, 스플래시, manifest 메타, Android 패키지 ID**를 정한다. 색은 모두 S2 토큰 값을 그대로 쓰고 새 색을 만들지 않는다.

---

## 1. 앱 이름

### 1.1 확정 상태

| 항목 | 상태 |
| --- | --- |
| 앱 이름 | **미확정(가칭)**. 아래 추천안 `세트노트`도 가칭이다 |
| 기존 문서의 "헬스 플래너" | 확정 전까지 **가칭으로 그대로 둔다**(LC 3.2절 와이어프레임, T9 공유 제목 등). 확정되면 7장 후속 작업으로 일괄 교체 |
| 확정 시점 | 2단계 1번(`vite-plugin-pwa` manifest 작성) 착수 전. 6장 표 참고 |
| 확정 전 확인 | Google Play 스토어 동명 앱 검색, 특허정보검색(KIPRIS) 상표 검색 — **아직 하지 않음** |

### 1.2 후보

짧은 이름(`short_name`, Android 런처 라벨)은 공백 포함 **12자 이내**로 둔다. 런처 아이콘 아래 라벨은 기기에 따라 한글 5~6자 정도에서 잘린다 **(기준 시점 2026-10, 확인 필요)**.

| # | 한글 이름 | 영문 이름 | 짧은 이름 (글자 수) | 장점 | 단점 |
| --- | --- | --- | --- | --- | --- |
| A | **세트노트** | **SetNote** | 세트노트 (4) | 핵심 행동(세트 기록, S2 P-1·P-2)이 이름에 드러남. 한글·영문 발음이 같음. 4자라 런처 라벨이 잘리지 않음. '노트'가 차분한 기록 앱 톤(P-3)에 맞음 | 계획·체성분 기능은 이름에 없음 |
| B | 헬스 플래너 | Fitness Planner | 헬스 플래너 (6) | 현재 문서 전체가 쓰는 가칭이라 바꿀 것이 없음. 무엇을 하는 앱인지 바로 알 수 있음 | 일반명사라 스토어 검색에서 묻히고 상표로 쓰기 어려움. '헬스'를 영문 Health로 옮기면 뜻이 달라져 한·영 이름이 따로 놂 |
| C | 오늘세트 | Today Set | 오늘세트 (4) | "오늘 할 운동"(홈 S-01)과 세트 기록을 함께 떠올림 | 기록·통계를 돌아보는 기능과 거리가 있음. 영문이 어색함 |
| D | 짐로그 | GymLog | 짐로그 (3) | 짧고 영문권에서도 바로 이해됨 | 같은 이름·비슷한 이름의 운동 기록 앱이 많을 가능성이 큼(확인 필요) |
| E | 근육일지 | Muscle Diary | 근육일지 (4) | 체성분(골격근량) 추적과 운동 기록을 함께 담음 | 근비대 위주 인상. 체중 감량 목적 사용자에게 덜 맞음 |

### 1.3 추천안: A `세트노트` (SetNote) — 가칭

- 이 앱에서 가장 자주 하는 일은 세션 화면(S-08)에서 세트를 체크하는 것이다. 이름이 그 행동을 그대로 말한다.
- 한글·영문 이름이 같은 소리여서 런처 라벨, 스토어 제목, 백업 공유 제목 어디서든 한 이름으로 통한다.
- 계획·체성분 기능이 이름에 없는 약점은 스토어 짧은 설명(부제)으로 보완한다. 예: "세트노트 — 운동 루틴·세트 기록·체성분".
- B(헬스 플래너)는 차선이다. 1.1절 확인에서 A가 겹치면 B를 쓰고, 영문은 `Fitness Planner`로 둔다.

### 1.4 이름을 두는 곳

이름은 코드에서 한 곳에만 둔다. 확정·변경 때 이 상수와 7장 문서만 고친다.

```ts
// src/app/identity.ts (초안)
export const APP_NAME = '세트노트';        // 가칭 (FP-35 1.3절)
export const APP_SHORT_NAME = '세트노트';  // 12자 이내
export const APP_NAME_EN = 'SetNote';
```

| 쓰는 곳 | 값 |
| --- | --- |
| manifest `name` / `short_name` (5장) | `APP_NAME` / `APP_SHORT_NAME` |
| `index.html` `<title>`, 정적 스플래시 | `APP_NAME` (빌드 때 주입) |
| Capacitor `appName`, Android `strings.xml` `app_name`(런처 라벨) | `APP_SHORT_NAME` |
| S-16 앱 정보 시트(T9 5.1절 #11) | `APP_NAME` + `AppInfo.version`(PI 4.8절). 목록 줄 "앱 정보 v0.1.0"의 형식은 그대로 |
| 백업 공유 제목(T9 `Share.share({ title })`) | `${APP_NAME} 백업` |

- 백업 파일 식별자 `BACKUP_FORMAT = 'my-fitness-planner-backup'`(T9)은 앱 이름과 **무관한 고정값**이다. 이름이 바뀌어도 바꾸지 않는다(이전 백업을 못 읽게 됨).

---

## 2. 아이콘

### 2.1 콘셉트

| 항목 | 정의 |
| --- | --- |
| 모양 | **가로로 놓인 덤벨 실루엣 하나.** 앱 이름과 무관한 모양이라 이름이 바뀌어도 다시 그리지 않는다 |
| 바탕 | 꽉 찬 단색 `--primary`(라이트) — `oklch(0.511 0.086 186.4)` / `#0F766E` |
| 글리프 색 | `--primary-foreground`(라이트) — `oklch(1 0 0)` / `#FFFFFF`. 대비 5.47:1(S2 4장 "Primary 버튼 라벨" 행) |
| 다크 모드 | 런처·PWA 아이콘은 테마에 따라 바꾸지 않는다(라이트 값 고정). `#0F766E` 바탕은 다크 배경 `#09090B` 위에서도 약 3.63:1(WCAG 2.1 공식, 작성자 계산)로 3:1 이상이다. S2 9장 "다크 모드 전용 자산 없음"과 같다 |
| 단색 레이어 | Android 13+ 테마 아이콘(monochrome)용으로 글리프만 단색으로 둔다. 색은 시스템이 입힌다 **(기준 시점 2026-10, 확인 필요)** |

**단순화 규칙**

1. 글리프는 면 하나(또는 lucide처럼 둥근 끝 선)로만 그린다. 그라데이션·그림자·광택·외곽선 이중선·글자를 넣지 않는다(P-3).
2. 가장 가는 획은 캔버스 폭의 1/12 이상(1024 캔버스 기준 약 86px). 16px favicon에서도 획이 1px 이상 남게 한다.
3. 두 단계로 나눈다.
   - **기본형**(48px 이상: 런처, PWA, 스토어): 덤벨 양쪽 원판 2장씩(바깥쪽이 작음) + 손잡이.
   - **축약형**(32px 이하: favicon): 원판 1장씩 + 굵은 손잡이. 원판 사이 틈을 없앤다.
4. 글리프의 무게중심은 캔버스 정중앙. 좌우 대칭.
5. 모서리는 라운드(반경은 원판 높이의 약 1/4). S2의 둥근 UI(`--radius` 10px)와 인상을 맞춘다.

### 2.2 안전 영역

| 대상 | 캔버스 | 글리프가 들어가야 하는 영역 |
| --- | --- | --- |
| PWA `purpose: "any"` | 정사각 | 둥근 사각 바탕을 이미지에 직접 그림(모서리 반경 캔버스의 약 22%). 글리프는 가운데 60% |
| PWA `purpose: "maskable"` | 정사각, 바탕을 가장자리까지 꽉 채움 | 가운데 **지름 80% 원**(반지름 40%)이 안전 영역 **(기준 시점 2026-10, 확인 필요)**. 글리프는 그 안의 가운데 60% |
| Android adaptive icon 전경 | 108 × 108dp | 가운데 **지름 66dp 원**이 안전 영역, 마스크 후 보이는 범위는 가운데 72dp **(기준 시점 2026-10, 확인 필요)**. 글리프는 가운데 약 60dp |
| Android 스플래시 아이콘(3장) | 288 × 288dp (아이콘 배경 없음) | 가운데 **지름 192dp 원** **(기준 시점 2026-10, 확인 필요)**. 글리프 보이는 폭 128dp |

### 2.3 PWA·웹 크기 목록

| 파일(생성물) | 크기 | `purpose` / 용도 | 원본(4장) | 비고 |
| --- | --- | --- | --- | --- |
| `public/icons/pwa-192x192.png` | 192 × 192 | `any` | `icon.svg` | 설치 아이콘(필수) |
| `public/icons/pwa-512x512.png` | 512 × 512 | `any` | `icon.svg` | 설치 아이콘·Chrome 설치 스플래시(필수) |
| `public/icons/maskable-icon-192x192.png` | 192 × 192 | `maskable` | `icon-maskable.svg` | 2.2절 80% 원 |
| `public/icons/maskable-icon-512x512.png` | 512 × 512 | `maskable` | `icon-maskable.svg` | 2.2절 80% 원 |
| `public/apple-touch-icon-180x180.png` | 180 × 180 | iOS 홈 화면 추가 | `icon-maskable.svg` | iOS는 MVP 대상이 아니지만 Safari "홈 화면에 추가" 대비. 투명 없이 꽉 찬 바탕 |
| `public/favicon.svg` | 벡터 | 브라우저 탭 | `icon-glyph-small.svg` + 바탕 | 축약형 |
| `public/favicon.ico` | 16·32 (한 파일에 2장) | 구형 브라우저 탭 | `icon-glyph-small.svg` + 바탕 | 축약형 |
| `index.html` 인라인 SVG | 벡터 | 정적 스플래시 로고(3장) | `splash-glyph.svg` | 파일이 아니라 HTML에 직접 넣음(JS 로드 전 표시) |

- PWA 설치 스플래시(Android Chrome이 설치된 PWA를 열 때 그리는 화면)는 manifest의 `name`, `background_color`, 512 아이콘으로 브라우저가 자동으로 만든다. 별도 이미지가 없다 **(기준 시점 2026-10, 확인 필요)**.

### 2.4 Android 크기 목록

| 리소스(생성물) | 크기 | 원본(4장) | 비고 |
| --- | --- | --- | --- |
| `mipmap-anydpi-v26/ic_launcher.xml`, `ic_launcher_round.xml` | — | — | adaptive icon 정의(전경·배경·monochrome 연결) |
| adaptive 전경 `ic_launcher_foreground` | 108dp: mdpi 108 / hdpi 162 / xhdpi 216 / xxhdpi 324 / xxxhdpi 432 px | `icon-foreground.svg` | 투명 바탕 + 흰 글리프. 2.2절 66dp 원 |
| adaptive 배경 `ic_launcher_background` | 색 리소스 | — | 이미지 대신 `@color/ic_launcher_background` = `#0F766E`(`--primary` 라이트) |
| monochrome `ic_launcher_monochrome` | 108dp, 전경과 같은 밀도 목록 | `icon-foreground.svg` | Android 13+ 테마 아이콘. 단색 글리프 |
| 레거시 아이콘 `ic_launcher.png`, `ic_launcher_round.png` | 48dp: mdpi 48 / hdpi 72 / xhdpi 96 / xxhdpi 144 / xxxhdpi 192 px | `icon.svg` | API 25 이하 런처 |
| 스플래시 아이콘 `splash_icon`(벡터 드로어블 권장) | 288dp (보이는 영역 192dp 원) | `splash-glyph.svg` | 3장. 라이트·다크 색이 달라 `drawable` / `drawable-night` 두 벌 |
| 스플래시 배경색 | 색 리소스 | — | `values/colors.xml` `#FFFFFF`, `values-night/colors.xml` `#09090B` |
| Play 스토어 아이콘 | 512 × 512 PNG(32비트, 1MB 이하) | `icon.svg` | 스토어 등록용. 모서리는 스토어가 깎으므로 바탕을 꽉 채움 **(기준 시점 2026-10, 확인 필요)** |
| Play 스토어 그래픽 이미지 | 1024 × 500 | 별도 작업 | 스토어 등록 때(2단계 6번) 만든다. 이 문서 범위 밖 |

---

## 3. 스플래시

LC 3장의 표시 규칙을 **바꾸지 않는다.** 이 장은 LC가 "같은 모양"이라고만 적은 스플래시의 **모양(색·로고·배치)** 만 정한다.

### 3.1 LC 3.1절 규칙 확인 (그대로 따름)

| 항목 | LC 3.1절 값 | 이 문서 |
| --- | --- | --- |
| 최소 표시 시간 | **두지 않는다(0ms)** | 같음. 로고를 보여 주려고 일부러 기다리지 않는다. 브랜드 노출용 최소 시간을 추가하지 않는다 |
| "불러오는 중..." 문구 | 시작 후 1초가 지나도 부트가 안 끝나면 표시 | 같음 |
| 최대 표시 시간 | `Opening` 10초 → 화면 B "응답 없음" 등 | 같음 |
| 숨김 시점 | 첫 화면 렌더 직후 또는 장애 화면을 그린 직후. Android는 이때 `SplashScreen.hide()` | 같음(PI 4.9절 `hideSplash()`) |
| Android 설정 | `launchAutoHide: false`, `launchShowDuration` 안 씀 | 5.3절 `capacitor.config` 초안도 같음 |
| 세 스플래시 일치 | 네이티브·정적·`BootGate` 스플래시의 배경색·로고 위치를 같게 | 3.2~3.3절에서 값을 정함 |

### 3.2 색

스플래시 로고는 **둥근 사각 아이콘이 아니라 글리프만** 쓴다. Android 12+ 시스템 스플래시는 아이콘을 원으로 깎아 보여 주므로, 사각 아이콘을 쓰면 네이티브(원) → `BootGate`(사각)로 바뀌는 순간 모양이 달라 보인다. 배경 없는 글리프는 어느 단계에서나 같은 모양이다.

| 요소 | 라이트 | 다크 | 토큰(S2 3.2절) | 대비(S2 4장) |
| --- | --- | --- | --- | --- |
| 배경 | `#FFFFFF` `oklch(1 0 0)` | `#09090B` `oklch(0.141 0.004 285.8)` | `--background` | — |
| 로고 글리프 | `#0F766E` `oklch(0.511 0.086 186.4)` | `#2DD4BF` `oklch(0.785 0.133 181.9)` | `--primary` | 5.47 / 10.70 ("링크·강조 텍스트" 행) |
| 앱 이름 | `#18181B` | `#FAFAFA` | `--foreground` | 17.73 / 19.05 |
| 상태 문구·진행 표시 | `#5C5C66` | `#A1A1AA` | `--muted-foreground` | 6.62 / 7.77 |

- 테마는 시스템 설정(`prefers-color-scheme`)을 따른다(S2 2장). 정적 스플래시는 CSS 미디어 쿼리로, Android는 `values-night` 리소스로 고른다.
- 정적 스플래시는 `globals.css`보다 먼저 보이므로 CSS 변수를 못 쓴다. 위 HEX를 `index.html` 인라인 `<style>`에 직접 적는다. 토큰 값을 바꾸면 이 표와 `index.html`, Android `colors.xml`을 함께 고친다(7장 후속 작업: 검증 스크립트에 일치 검사 추가).

### 3.3 로고 배치

```text
+--------------------------------------+
|                                      |
|                                      |
|                                      |
|                                      |
|            [ 덤벨 글리프 ]          #1 |  ← 글리프 중심 = 화면 중심 (가로·세로)
|                                      |
|              세트노트             #2 |  ← 글리프 아래 24px
|                                      |
|                                      |
|           불러오는 중... (o)       #3 |  ← 화면 아래에서 25% 위치
|                                      |
+--------------------------------------+
```

| # | 요소 | 규칙 |
| --- | --- | --- |
| 1 | 로고 글리프 | 중심을 화면(안전 영역 제외 전 전체 화면) **정중앙**에 둔다. 보이는 폭 **128px**(웹 CSS px = Android dp). Android 시스템 스플래시 아이콘(288dp 캔버스, 192dp 원 안)과 같은 크기·위치가 되도록 맞춘다. 실기기에서 어긋나면 2단계에서 측정해 `BootGate` 상수를 고친다 **(기준 시점 2026-10, 확인 필요)** |
| 2 | 앱 이름 | `text-lg`(18px) 600, `--foreground`. 글리프 아래 24px. **Android 네이티브 스플래시에는 없다**(시스템 스플래시는 아이콘만 표시). `BootGate`로 넘어갈 때 이름만 나타나고 로고는 움직이지 않는다 |
| 3 | 상태 문구·진행 표시 | LC 3.2절 #2 그대로(1초 뒤 표시). 로고 위치에 영향을 주지 않도록 절대 위치로 둔다 |

- 이름·문구가 생겨도 로고가 밀리지 않게, 로고만 정중앙에 고정하고 나머지는 로고 기준으로 아래에 배치한다(LC 3.1절 "로고 위치를 같게").
- 접근성은 LC 3.1절(문구 `role="status"`, 로고 `alt=""`, 진행 표시 `prefers-reduced-motion` 시 정지)을 따른다.

### 3.4 플랫폼별 스플래시 한계

| 플랫폼 | 한계 | 처리 |
| --- | --- | --- |
| 설치된 PWA(Android Chrome) | 브라우저가 그리는 설치 스플래시는 manifest `background_color` **한 가지 색**만 쓴다(다크 변형 없음) **(기준 시점 2026-10, 확인 필요)** | `#FFFFFF`로 둔다. 다크 모드 사용자는 흰 설치 스플래시 → 어두운 정적 스플래시로 한 번 바뀐다. 받아들인다 |
| Android 11 이하 | Capacitor 스플래시 플러그인이 AndroidX SplashScreen 호환 라이브러리를 쓰면 12+와 같은 구조로 보인다 **(기준 시점 2026-10, 확인 필요)** | 아니면 전체 화면 이미지(`splash.png` / `splash-dark.png`, 4.2절)를 쓰고, 이미지 가운데에 128dp 글리프를 같은 색으로 그린다 |

---

## 4. 원본 파일 경로와 생성 도구

### 4.1 경로 규칙

```text
assets/
  brand/                       # 손으로 그린 원본(SVG). 이 폴더만 직접 고친다
    icon.svg                   # 1024 캔버스, 둥근 사각 바탕(#0F766E) + 흰 기본형 글리프 (purpose any, 레거시, 스토어)
    icon-maskable.svg          # 1024 캔버스, 바탕 꽉 채움 + 80% 원 안 글리프 (maskable, apple-touch)
    icon-foreground.svg        # 108 단위 캔버스, 투명 바탕 + 66 원 안 글리프 (adaptive 전경, monochrome)
    icon-glyph-small.svg       # 축약형 글리프 (favicon)
    splash-glyph.svg           # 288 단위 캔버스, 배경 없음, 192 원 안 글리프. fill="currentColor"
    README.md                  # 색 값(S2 토큰)·안전 영역·재생성 명령 요약
  icon-only.png                # ↓ @capacitor/assets 입력(brand/에서 내보낸 PNG, 직접 고치지 않음)
  icon-foreground.png
  icon-background.png
  splash.png
  splash-dark.png
public/
  icons/ favicon.svg favicon.ico apple-touch-icon-180x180.png   # PWA 생성물(커밋)
android/app/src/main/res/                                       # Android 생성물(커밋)
```

- **원본은 `assets/brand/`의 SVG뿐이다.** PNG와 `public/`·`android/` 아래 아이콘은 모두 생성물이며 손으로 고치지 않는다. 원본을 고치면 4.2절 명령으로 다시 만든다.
- 생성물도 커밋한다. 빌드 환경에 생성 도구가 없어도 빌드되게 하고, 아이콘 변경이 리뷰에서 보이게 하기 위해서다.
- `assets/` 바로 아래 PNG 이름은 `@capacitor/assets`의 기본 입력 이름에 맞춘 것이다 **(기준 시점 2026-10, 확인 필요)**. 도구가 바뀌면 이 부분만 바꾼다.

### 4.2 생성 도구 후보 (기준 시점 2026-10, 확인 필요)

| 대상 | 도구 | 입력 → 출력 | 평가 |
| --- | --- | --- | --- |
| 원본 그리기 | Figma(또는 FP-23 시안 도구), Inkscape | → `assets/brand/*.svg` | 어느 것이든 SVG만 내보내면 된다 |
| PWA 아이콘·favicon | **`@vite-pwa/assets-generator`** (`pwa-assets-generator`) | SVG → `pwa-*`, `maskable-icon-*`, `apple-touch-icon-180x180`, `favicon.ico` | **추천.** `vite-plugin-pwa`와 같은 계열이라 파일 이름이 manifest 초안(5장)과 맞는다. 프리셋(`minimal-2023`)이 2.3절 목록과 거의 같다 |
| Android 아이콘·스플래시 | **`@capacitor/assets`** | `assets/*.png` → `android/app/src/main/res/` adaptive·레거시 아이콘, 스플래시 | **추천.** Capacitor 공식 도구. 기술 스택 조사에도 후보로 적힘. 스플래시 아이콘을 벡터 드로어블로 넣으려면 Android Studio로 보완 |
| Android 보완 | Android Studio Image Asset Studio | SVG → adaptive·monochrome 벡터 드로어블 | 위 도구 결과가 2.2절 안전 영역과 어긋날 때 수동으로 |
| 대체(웹 서비스) | RealFaviconGenerator | 이미지 → favicon 묶음 | 위 도구가 막힐 때만. 외부 서비스라 기본안으로 두지 않음 |

```bash
# 재생성 명령 초안 (2단계, 도구 설치 후 확인 필요)
npx pwa-assets-generator --preset minimal-2023 assets/brand/icon.svg
npx @capacitor/assets generate --android
```

---

## 5. manifest·플랫폼 메타 초안

### 5.1 필드와 토큰 대응

| 필드 | 값 | 근거 |
| --- | --- | --- |
| `name` | `APP_NAME` (가칭 `세트노트`) | 1.4절 |
| `short_name` | `APP_SHORT_NAME` (12자 이내) | 1.2절 |
| `lang` | `ko` | 한국어 우선 앱 |
| `display` | `standalone` | 주소창 없이 앱처럼. 운동 중 화면을 넓게 쓴다 |
| `orientation` | `any` | 레이아웃이 360px~`lg` 폭과 화면 회전을 지원한다(IA 1.3절, PI 4.9절 "화면 회전 때"). 태블릿·PC 설치에서 가로를 막지 않는다 |
| `theme_color` | `#FFFFFF` = `--background` 라이트 `oklch(1 0 0)` | S2 9장 theme-color(라이트). 다크는 `index.html` `<meta media>`로 `#09090B` |
| `background_color` | `#FFFFFF` = `--background` 라이트 `oklch(1 0 0)` | 설치 스플래시 배경. 3.4절 한계 |
| `id` / `start_url` / `scope` | `/` | `id`는 설치된 PWA를 구분하는 값이라 **한 번 정하면 바꾸지 않는다**(6장) **(기준 시점 2026-10, 확인 필요)** |

### 5.2 `vite-plugin-pwa` manifest 초안

주석을 남기기 위해 `vite.config.ts`의 TS 객체로 적는다. 빌드 결과 `manifest.webmanifest`는 같은 내용의 JSON이 된다.

```ts
// vite.config.ts — VitePWA({ manifest }) 초안 (2단계 1번, FP-35)
import { APP_NAME, APP_SHORT_NAME } from './src/app/identity';

const manifest = {
  id: '/',
  name: APP_NAME,                  // '세트노트' (가칭)
  short_name: APP_SHORT_NAME,      // 12자 이내
  description: '운동 루틴 계획, 세트 기록, 체중·체성분 추적',
  lang: 'ko',
  dir: 'ltr',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  orientation: 'any',
  theme_color: '#FFFFFF',          // --background (라이트) oklch(1 0 0)
  background_color: '#FFFFFF',     // --background (라이트) oklch(1 0 0)
  categories: ['health', 'fitness'],
  icons: [
    { src: 'icons/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'icons/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'icons/maskable-icon-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
    { src: 'icons/maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};
```

```html
<!-- index.html <head> 초안 -->
<meta name="theme-color" content="#FFFFFF" media="(prefers-color-scheme: light)" /> <!-- --background 라이트 -->
<meta name="theme-color" content="#09090B" media="(prefers-color-scheme: dark)" />  <!-- --background 다크 -->
<link rel="icon" href="/favicon.ico" sizes="32x32" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/apple-touch-icon-180x180.png" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
```

- 문서에 `theme-color` 메타가 있으면 브라우저는 manifest `theme_color`보다 메타를 우선한다 **(기준 시점 2026-10, 확인 필요)**. 실행 중 바꾸는 것은 PI 4.9절 `setStatusBarStyle()`이 메타를 고쳐서 한다.
- manifest는 OKLCH를 받지 않으므로 S2 토큰의 sRGB HEX를 쓴다. 두 값이 같은 색임은 S2 3.2절 표에 있다.

### 5.3 Capacitor·Android 초안

```ts
// capacitor.config.ts 초안 (2단계 3번, FP-35)
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.github.seokho94.fitnessplanner', // 후보 A (6.1절). 6.2절 결정 시점 전까지 잠정
  appName: '세트노트',                          // APP_SHORT_NAME (가칭)
  webDir: 'dist',
  plugins: {
    SplashScreen: {
      launchAutoHide: false, // LC 3.1절. launchShowDuration은 쓰지 않는다
    },
  },
};

export default config;
```

```xml
<!-- android/app/src/main/res/values/colors.xml (values-night는 splash_background만 #09090B) -->
<resources>
  <color name="ic_launcher_background">#0F766E</color> <!-- --primary 라이트 -->
  <color name="splash_background">#FFFFFF</color>     <!-- --background 라이트 -->
</resources>
```

---

## 6. Android 패키지 ID와 결정 시점

### 6.1 후보

`applicationId`는 Play 스토어와 기기가 앱을 구분하는 값이다. 소문자·숫자·`_`만, 점으로 나눈 2개 이상 마디, 각 마디는 글자로 시작한다 **(기준 시점 2026-10, 확인 필요)**.

| # | 후보 | 평가 |
| --- | --- | --- |
| A | **`io.github.seokho94.fitnessplanner`** | **추천.** 도메인 없이도 소유를 보일 수 있는 GitHub 계정 기반이고, 저장소 이름(`my-fitness-planner`)과 맞는다. **앱 이름과 분리**되어 1장 이름이 무엇으로 정해지든 어색하지 않다. GitHub 계정 이름이 `seokho94`(현재 git 사용자 이름)라는 가정은 확인 필요 |
| B | `io.github.seokho94.setnote` | 이름이 `세트노트`로 확정된 뒤에만 고를 수 있다. 이름을 다시 바꾸면 ID와 이름이 어긋난다 |
| C | `kr.<소유 도메인>.fitnessplanner` | 개인 도메인이 생기면 고려. 지금은 도메인이 없다 |
| ✗ | `com.example.*` | 기술 스택 조사의 예시 값이다. Play Console이 `com.example`로 시작하는 ID를 거부하므로 쓰지 않는다 **(기준 시점 2026-10, 확인 필요)** |

- Android Gradle의 `namespace`(코드 패키지)는 나중에 바꿀 수 있다. 바꿀 수 없는 것은 `applicationId`다.

### 6.2 결정 시점

| 항목 | 잠정 결정 | **최종 결정(이후 변경 불가·비쌈)** | 늦게 바꾸면 |
| --- | --- | --- | --- |
| Android `applicationId` | 2단계 3번 `npx cap add android`(Capacitor 도입) **전**에 6.1절 A로 `capacitor.config.ts`에 넣는다 | 2단계 6번 **Play Console에 첫 AAB를 올리기 전**(내부 테스트 트랙 포함). **올린 뒤에는 바꿀 수 없다** — 바꾸면 다른 앱으로 등록된다 | 기존 설치와 별개 앱이 되어 앱 내부 데이터(WebView IndexedDB)가 옮겨지지 않는다. 사용자는 백업 내보내기 → 새 앱에서 가져오기(T9)로만 옮길 수 있다 |
| PWA manifest `id` | 2단계 1번 manifest 작성 때 `/`로 | 2단계 2번 "홈 화면에 추가" 실사용 검증 **시작 전** | 이미 설치된 PWA와 다른 앱으로 인식될 수 있다 **(기준 시점 2026-10, 확인 필요)** |
| 앱 이름 | 지금은 가칭(1.1절) | 2단계 1번 manifest 작성 전 | 스토어 이름·런처 라벨은 나중에 바꿀 수 있어 비용이 낮다. 다만 사용자 혼란을 줄이려 공개 배포 전에 확정 |
| 아이콘 | 2.1절 콘셉트 | 2단계 1번 manifest 작성 전(원본 SVG 완성) | 설치된 PWA 아이콘은 갱신이 늦게 반영될 수 있다 **(기준 시점 2026-10, 확인 필요)** |

- 1단계(웹 MVP)는 이 결정 없이 진행한다. 1단계 코드는 1.4절 상수만 쓰므로 나중에 이름이 바뀌어도 상수 한 곳을 고치면 된다.

---

## 7. 후속 작업

- 앱 이름 확정: 1.1절 스토어·상표 검색 후 사용자 결정. 확정되면 이 문서 상태를 바꾸고, 기존 문서의 가칭 "헬스 플래너"(문서 제목, LC 3.2절 와이어프레임, T9 공유 제목 `'헬스 플래너 백업'`)를 일괄 교체한다. `BACKUP_FORMAT`은 바꾸지 않는다(1.4절).
- 아이콘 원본 SVG 제작(FP-23 하위 시안 작업): 2.1절 기본형·축약형, 2.2절 안전 영역을 지켜 `assets/brand/`에 둔다.
- `applicationId` 최종 확인: 6.2절 시점 전에 GitHub 계정 이름과 후보 A를 사용자 확인.
- 검증 스크립트([tools/verify-tokens.test.mjs](tools/verify-tokens.test.mjs))에 이 문서 3.2·5장 HEX가 S2 토큰과 같은지 검사를 추가하는 것을 검토한다(구현 단계에서 `index.html`·`colors.xml`까지 대상).
- 2단계 착수 시 "기준 시점 2026-10, 확인 필요" 항목(maskable·adaptive·스플래시 안전 영역, Play 정책, 생성 도구 옵션, 설치 스플래시 동작)을 공식 문서로 확인하고 다른 점을 반영한다.
