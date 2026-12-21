# 모두몰 홈페이지 (v0.2)

> 주소: https://modoomall.kr/ (GitHub Pages · 저장소 jinhwoikoo24-netizen/modoomall)
> 짧은 주소(QR): tinyurl.com/264jtgqn → 같은 곳

부평역 지하상가 「모두몰」 소개 홈페이지입니다. 서버 없이 파일만으로 열리는 정적 사이트입니다.

## 파일

| 파일 | 내용 |
|---|---|
| `index.html` | 홈 |
| `zones.html` | 5권역 안내 |
| `zone-minja.html` · `zone-daeah.html` · `zone-jungang.html` · `zone-bupyeongyeok.html` · `zone-sinbupyeong.html` | 권역별 페이지(약도·층별 안내·호수 안내) |
| `map.html` | 지도로 찾기 |
| `shops.html` | 점포 찾기(검색·지하상가 안내도·업종 안내) |
| `around.html` | 부평역 주변(먹거리·숙박·문화·관광) |
| `directions.html` | 오시는 길 |
| `about.html` | 모두몰 소개(연혁·세계기록) |
| `news.html` | 소식·공지(예시 글) |
| `support.html` | 상인 지원(정책자금·보증·교육) |
| `office.html` | 지소 소개 |
| `contact.html` | 문의·건의 |
| `ads.html` | 광고·입점(분류별 배너 자리 100칸) |
| `qr.html` | QR·알리기 — A4 인쇄용 QR 안내판(인쇄하기 단추) |
| `qr/modoomall-QR.png` | 홈페이지 QR 코드(800×800, `tinyurl.com/264jtgqn`) |
| `.nojekyll` | GitHub Pages가 밑줄 파일을 빼지 않게 하는 빈 파일 |
| `sitemap.xml` | 검색엔진에 알리는 사이트 지도(19쪽). `build.py`가 날짜를 넣어 자동 생성 |
| `robots.txt` | 검색 로봇 허용 + 사이트 지도 위치. `build.py`가 자동 생성 |
| `assets/og-cover.png` | 카카오톡·문자로 주소를 보냈을 때 뜨는 미리보기 그림(1200×630) |
| `assets/css/style.css` | 화면 꾸미기(색·크기·모바일 하단 탭) |
| `assets/js/main.js` | 메뉴, 글씨 크기, 점포 검색, 안내도 크게 보기 |
| `assets/logo-modo-mall.png` | 로고(투명 배경) — 헤더·워터마크 |
| `assets/logo-modo-mall-white.png` | 로고 흰색판 — 푸터 |
| `assets/favicon.png` · `assets/favicon-32.png` | 파비콘(홈 화면 아이콘 180px · 탭 32px) |
| `assets/char-momo.png` · `assets/char-dudu.png` | 캐릭터 모모·두두(투명 배경) |
| `assets/guide/부평지하상가도.jpg` | 지하상가 안내도(폭 1,200px, 310KB) |
| `assets/guide/부평지하상가도-원본.jpg` | 안내도 원본(확대 보기용) |
| `data/guide-images.json` | 권역별 안내도 경로와 설명 |
| `data/stores.json` | 점포 목록 자리(지금은 비어 있음) |
| `screenshot/` | PC·모바일 화면 캡처 |
| `기획안.md` | 사이트맵·역할·필요 자료 |
| `홍보문구-모음.md` | 문자·현수막용 짧은 문구 |
| `build.py` | 페이지를 다시 만드는 스크립트 |
| `build_preview.py` | 한 파일 미리보기(`modoomall-미리보기.html`)를 만드는 스크립트 |
| `shoot-pages.py` | 화면 캡처 스크립트 |

## 여는 방법

`index.html`을 두 번 누르면 브라우저에서 열립니다.
(점포 검색·안내도는 파일을 직접 열면 자료를 못 읽습니다. 폴더를 통째로 서버에 올리거나, 아래 한 파일 미리보기를 쓰세요.)

폰에서 바로 보려면 **`modoomall-미리보기.html`** 하나만 열면 됩니다. 그림·꾸밈·16쪽이 모두 그 안에 들어 있습니다.

## 고치는 방법

글은 `build.py` 안에 있습니다. 고친 뒤 아래를 실행하면 16쪽이 한 번에 다시 만들어집니다.

```
python3 build.py
python3 build_preview.py     # 한 파일 미리보기도 다시
```

화면 캡처는 `shoot-pages.py`(크로미움 필요)로 다시 찍습니다.

## 안내도 사진 넣는 법

1. 사진을 `assets/guide/` 에 넣습니다. 파일 이름 규칙: **`assets/guide/부평지하상가도.jpg`** (권역별로 따로 넣을 때는 `assets/guide/민자역사.jpg` 처럼 권역 이름으로).
2. `data/guide-images.json` 의 `map.src`(화면용) · `map.large`(확대용)에 그 경로를 적습니다.
3. 권역을 눌렀을 때 나오는 설명은 같은 파일의 `zones` 에 권역 키(`minja` `daeah` `jungang` `bupyeongyeok` `sinbupyeong`)로 적습니다.
4. 경로를 비워 두면 화면에는 "안내도 준비 중"만 조용히 나옵니다.

사진은 폭 1,200px·500KB 이하로 줄여 `...jpg`, 원본은 `...-원본.jpg`로 함께 둡니다.

## 로고·캐릭터

- 로고는 `assets/logo-modo-mall.png`(투명) 하나로 헤더·히어로 워터마크·페이지 머리 배경에 쓰고, 푸터는 흰색판(`-white.png`)을 씁니다.
- 캐릭터는 `assets/char-momo.png`, `assets/char-dudu.png` 입니다. 바꾸려면 같은 이름으로 덮어쓰면 됩니다.

## 점포 호수 지도 켜기

`data/stores.json`의 `stores` 배열을 채우면 권역별 호수 지도와 검색이 저절로 켜집니다.

```json
{"zone":"bupyeongyeok","no":"16-18","name":"상가 이름","cat":"편의점","exit":"2","dong":"A"}
```

`zone` 값: `bupyeongyeok` `sinbupyeong` `jungang` `daeah` `minja`
개인 성명과 휴대전화는 넣지 마세요. 상호·업종·호수·출입구만 씁니다.

## 숫자 기준 (2026-12-11)

- 권역 순서: 1 민자역사 → 2 부평대아 → 3 부평중앙 → 4 부평역 → 5 신부평
- 점포 수: 민자역사 455(지하 2층 334 + 지하 1층 음식 백화점 121) · 부평대아 209 · 부평중앙 247 · 부평역 421 · 신부평 186 — **합계 1,518개**
- 민자역사는 지하 2층 334개 + 지하 1층 식당가(현장 이름 「음식 백화점」) 121개 = 455개. 2026-12-16 형제님 지시로 이 121개를 합계에 넣어 **1,518개**로 통일했다. 지하 1층 식당가는 홈페이지에서 「음식 백화점」으로 부른다.
- 1,408개는 2014년 월드레코드아카데미 인증 당시 수치로만 씁니다.

## 핫플레이스·광고 자리 채우기

`build.py` 위쪽의 두 목록만 고치면 화면이 바로 바뀝니다.

```python
HOTPLACES = [
    dict(zone="minja", name="가게 이름", where="민자역사 · 지하 1층",
         desc="한 줄 소개", href="zone-minja.html", icon="🍽", color="#e8944a"),
]
AD_SLOTS = {"women": [{"name": "상호", "href": "https://…", "img": "assets/ads/xx.jpg", "note": "한 줄"}], …}
```

- `HOTPLACES`에 넣은 만큼 카드가 늘고, 모자란 자리는 "추천 매장 자리"로 채워집니다.
- `AD_SLOTS`는 분류 키 `women` `kids` `men` `acc` `etc` 에 dict를 넣으면 그 칸이 실제 배너로 바뀝니다(분류마다 20칸).
- 배너 규격 720×240px(3:1), JPG/PNG, 1MB 이하.

## 검색에 잡히게 하기 (2026-12-11)

- 모든 쪽에 제목·설명·키워드·`canonical`·공유 카드(og/twitter)가 들어갑니다. 홈에는 구조화 데이터(이름·주소·전화·이용시간)도 있습니다.
- `build.py`를 실행하면 `sitemap.xml`과 `robots.txt`가 함께 다시 만들어집니다.
- 네이버 서치어드바이저·구글 서치콘솔에서 'HTML 태그' 방식으로 소유확인을 하면, 그 확인값을 `build.py` 맨 위 `VERIFY_NAVER` / `VERIFY_GOOGLE` 따옴표 안에 넣고 다시 빌드하면 모든 쪽에 자동으로 들어갑니다.
- 등록 주소: 네이버 https://searchadvisor.naver.com · 구글 https://search.google.com/search-console
- 사이트 지도 주소: https://modoomall.kr/sitemap.xml

## 공개 주소 (GitHub Pages)

**https://jinhwoikoo24-netizen.github.io/modoomall/**

- 저장소: https://github.com/jinhwoikoo24-netizen/modoomall (public)
- `main` 브랜치 루트를 그대로 올립니다. `index.html`이 저장소 최상위에 있습니다.
- `.nojekyll` 파일이 있어 밑줄로 시작하는 파일·폴더도 빠지지 않습니다.

### 다시 올리는 방법

```
python3 build.py && python3 build_preview.py
git add -A && git commit -m "내용 수정" && git push
```

푸시하고 1~2분 뒤 공개 주소에 반영됩니다.

## 지소 연락처 (2026-12-11 확정)

- 소상공인연합회 부평구지회 부평역 지소 · 지소장 구진회
- 주소: 인천광역시 부평구 광장로 16, 부평 민자역사 지하 1층 특3호
- 전화: 010-8448-6201 · 이메일: jinkoo6200@naver.com

## 상가 관리사무실 전화 (2026-12-11 유선 확인)

| 권역 | 대표 번호 | 다른 번호 |
|---|---|---|
| 01 부평 민자역사 | 032-515-0151 (부평역사 쇼핑몰) | 032-514-5533 |
| 02 부평대아지하도상가 | 032-456-5575 (관리실) | 032-513-4911 |
| 03 부평중앙지하도상가 | 032-523-9992 (대표번호로 쓰는 번호) | 032-456-5568 (관리 담당자) |
| 04 부평역지하도상가 | 032-523-9991 | 팩스 032-522-9990 |
| 05 신부평지하도상가 | 032-527-0460 | 팩스 032-526-4508 |

인천시설공단 지하도상가 대표 032-456-2772 · 상가관리팀 032-456-2767
주소·이용시간·휴무일: 인천시설공단 지하도상가 시설현황·이용안내(2026년 4월 기준)

## 공개 페이지에 넣지 않은 것

민자역사 상점가의 쉬는 날(공단 자료에 표기 없음), 부평대아·부평중앙·민자역사의 준공 연도, 주차 요금, 층별 매장 이름·호수, 점포별 호수 지도 — 자료를 받으면 채웁니다.

## 협찬 영업 메모 (내부용)

사이트는 주변 업체의 협찬(광고)으로 운영할 계획입니다. 형제님이 상가를 돌며 확인하실 때 쓰는 메모입니다.

**협찬 대상 후보군**
- 병원·약국·의원
- 숙박업(호텔·모텔)
- 웨딩홀·연회장
- 학원·교육
- 부동산·공인중개사
- 식당·카페
- 기타 지역 업체(세탁·수선·안경 등)

**노출 지면**
1. 홈 상단 띠 배너(3칸) — `index.html` 의 `ad_strip(3)`
2. 권역 안내 페이지 아래(2칸) — `zone-*.html` 의 `ad_strip(2)`
3. 품목 안내 페이지 아래(3칸) — `items.html`
4. 전화번호부 아래 — 모든 페이지 푸터 위 `directory()`
5. 광고·입점 페이지 품목별 자리 99칸 — `ads.html`

**규격·조건**
- 배너 720×240px(3:1), JPG/PNG, 1MB 이하
- 광고료·기간·조건: 상담 후 안내(금액 미정, 지어내지 않음)
- 광고 칸에는 반드시 「광고」 배지 표시

**문의처**
- 소상공인연합회 부평구지회 부평역 지소 · 지소장 구진회
- 010-8448-6201 · jinkoo6200@naver.com
- 인천광역시 부평구 광장로 16, 부평 민자역사 지하 1층 특3호

**현황(2026-12-11)**
- 협찬 확정 업체: 없음
- 주변 병원·숙박·극장 안내는 협찬과 무관한 참고 정보로만 실었습니다.
- 예식장은 상호가 자주 바뀌어 일반 명사로만 적었습니다(`NEARBY["wedding"]` 는 빈 배열).

---

## 매일 올리는 글 「모두몰 이야기」 (2026-12-13 시작)

하루 세 편씩 안내 글을 올리는 구조입니다. 이 저장소의 `modoomall/` 폴더가 **공개 사이트의 원본**입니다(깃허브 Pages는 `gh-pages` 브랜치를 봅니다).

| 파일 | 내용 |
|---|---|
| `videos.html` | 「영상으로 보는 부평 지하상가」 — 영상 카드·읽을거리(자동 생성) |
| `data/videos.json` | 영상 목록·읽을거리 원본. 영상 추가 방법은 `영상-추가-방법.md` |
| `tools/publish_videos.py` | 영상 페이지 발행기. `python3 tools/publish_videos.py` |
| `contents.html` | 이야기 목록(자동 생성). 날짜별 카드 |
| `story-{슬러그}.html` | 이야기 한 편(자동 생성) |
| `content/{슬러그}.json` | 그 글의 제목·요약·주제 묶음·날짜·출처 |
| `content/{슬러그}.html` | 그 글의 본문 조각(표·문답·목록) |
| `data/stories.json` | 발행 대장(슬러그·제목·주소·글자수). 같은 슬러그·제목은 두 번 발행되지 않음 |
| `tools/publish_stories.py` | 발행기. 아래 명령으로 실행 |
| `tools/update_nav_new.py` | 상단 메뉴 'NEW' 배지 날짜(`data-new`)를 데이터에서 다시 계산해 모든 쪽에 반영. 발행기들이 마지막에 자동으로 부름 |
| `assets/js/nav-new.js` | 배지는 오늘(KST) 날짜와 `data-new` 가 같은 메뉴에만 보이게 하는 스크립트(다음 날 저절로 사라짐) |

```bash
cd modoomall
python3 tools/publish_stories.py --check    # 검사만 (600자 미만·출처 없음·중복이면 중단)
python3 tools/publish_stories.py            # 발행 + 목록·첫화면 자리·꼬리말·사이트맵 갱신
```

- 공개 반영은 **두 브랜치 모두** 푸시해야 합니다: `git push origin main` 그리고 `git push origin main:gh-pages`.
- 주제는 `/workspace/documents/2026-12-13-모두몰-콘텐츠-캘린더/캘린더.json`에서 고릅니다(하루 세 편, 서로 다른 주제 묶음).
- **주의**: `documents/2026-12-11-모두몰-홈페이지/build.py`(이 저장소에는 없음)를 다시 돌리면 이야기 페이지·`contents.html`·사이트맵에 더한 줄이 지워집니다. 새 글은 위 `publish_stories.py`로만 올립니다.
- 영상 페이지는 `tools/publish_videos.py`로만 고칩니다(발행 전에 유튜브 oEmbed로 영상 존재·임베드 여부를 확인하고, 없는 영상은 카드에서 뺍니다). 영상 파일은 내려받아 올리지 않고 임베드·링크만 씁니다.
- 상단 메뉴 'NEW' 배지: `모두몰 이야기` 는 `data/stories.json` 의 가장 최근 날짜, `영상` 은 `data/videos.json` 의 `added` 중 가장 최근 날짜가 오늘(KST)일 때만 보입니다. 발행기(`publish_stories.py`·`publish_videos.py`)가 마지막에 `tools/update_nav_new.py` 를 불러 모든 쪽의 `data-new` 를 맞추므로, 커밋할 때 메뉴 날짜가 바뀐 모든 HTML 쪽을 함께 올립니다(직접 확인만 할 때는 `python3 tools/update_nav_new.py --check`).
- 글 원칙: 확인된 사실만(출처는 인천시설공단·인천교통공사·인천투어·행정안전부 공개 자료 등), 600자 이상, 가짜 리뷰·조작 금지, 의료기관은 사실 정보만.
