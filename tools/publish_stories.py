#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모두몰 '이야기' 페이지 발행기.

content/{slug}.json  (메타)  +  content/{slug}.html (본문 조각)
        ↓  python3 tools/publish_stories.py
story-{slug}.html  ·  contents.html(목록)  ·  sitemap.xml  ·  data/stories.json(발행 대장)
첫 화면(index.html)의 '모두몰 이야기' 자리와 모든 페이지 꼬리말의 목록 링크도 함께 맞춘다.

원칙(2026-12-13 형제님 지시):
- 확인되지 않은 사실은 쓰지 않는다. 모든 글은 sources 가 비어 있으면 발행하지 않는다.
- 본문 글자수 600자 미만이면 발행하지 않는다(얇은 페이지 금지).
- 같은 slug·같은 제목은 두 번 발행하지 않는다.

쓰는 법:
  python3 tools/publish_stories.py            # 새 글 발행 + 목록·사이트맵 갱신
  python3 tools/publish_stories.py --check    # 발행 없이 검사만
  python3 tools/publish_stories.py --sync     # 목록·꼬리말·첫화면만 다시 맞춤
"""
import json
import os
import re
import sys
import html
import datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENT = os.path.join(ROOT, "content")
DATA = os.path.join(ROOT, "data")
LEDGER = os.path.join(DATA, "stories.json")
SITE_BASE = "https://modoomall.kr/"
BASE_PAGE = os.path.join(ROOT, "news.html")   # 머리·꼬리 견본(같은 사이트 양식)
MIN_CHARS = 600

CLUSTER_LINKS = {
    "이용·시간": [("오시는 길", "directions.html"), ("5권역 안내", "zones.html"), ("지소 소개·문의", "office.html")],
    "품목·업종": [("품목 안내", "items.html"), ("점포 찾기", "shops.html"), ("5권역 안내", "zones.html")],
    "편의시설": [("오시는 길", "directions.html"), ("부평역 주변", "around.html"), ("지소 소개·문의", "office.html")],
    "오시는 길·교통": [("오시는 길", "directions.html"), ("지도로 찾기", "map.html"), ("5권역 안내", "zones.html")],
    "상인 지원": [("상인 지원", "support.html"), ("광고·입점", "ads.html"), ("지소 소개·문의", "office.html")],
    "이야기·기록": [("5권역 안내", "zones.html"), ("지소 소개", "about.html"), ("부평역 주변", "around.html")],
}
DEFAULT_LINKS = [("모두몰 첫 화면", "index.html"), ("5권역 안내", "zones.html"), ("오시는 길", "directions.html")]


def read(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def write(p, s):
    with open(p, "w", encoding="utf-8") as f:
        f.write(s)


def text_len(fragment):
    t = re.sub(r"<[^>]+>", " ", fragment)
    t = html.unescape(t)
    t = re.sub(r"\s+", "", t)
    return len(t)


def load_ledger():
    if os.path.exists(LEDGER):
        return json.loads(read(LEDGER))
    return []


PAGEHEAD_RE = re.compile(r'<section class="[^"]*pagehead[^"]*">')


def split_base():
    """news.html 을 머리(장식 포함)와 꼬리로 나눈다.

    2026-12-15 사이트에 장식 레이어가 붙으면서 pagehead section 에 sdeco-host
    클래스가 함께 달렸다. 클래스가 늘어나도 찾도록 정규식으로 잡는다.
    """
    base = read(BASE_PAGE)
    m = PAGEHEAD_RE.search(base)
    if not m:
        raise SystemExit("news.html 에서 pagehead 자리를 찾지 못했습니다 — 견본 페이지 구조를 확인하세요")
    head_part = base[:m.start()]
    rest = base[m.end():]
    tail_part = "</main>" + rest.split("</main>", 1)[1]
    return head_part, tail_part


def deco_div(images, cls="sdeco sdeco--sub"):
    """여백 그림 장식(2026-12-15 템플릿). 순수 장식이라 화면 낭독기·인쇄에서 빠진다."""
    if not images:
        return ""
    rows = []
    for i, im in enumerate(images):
        name, side, top, width = im if isinstance(im, (list, tuple)) else (im, "r" if i % 2 == 0 else "l", 129 + i * 90, 155 if i % 2 == 0 else 150)
        rows.append(
            '        <img class="sdeco__i sdeco__i--%s" src="assets/deco/%s" alt="" width="200" height="200" '
            'loading="lazy" decoding="async" style="top:%dpx;width:%dpx">' % (side, name, top, width))
    return ('  <!-- 하위 페이지 장식 — 이 자리 글 주제에 맞춘 그림. 순수 장식이라 화면 낭독기·인쇄에서는 빠지고, '
            '누르는 일에도 관여하지 않는다. -->\n  <div class="%s" aria-hidden="true">\n%s\n  </div>\n' % (cls, "\n".join(rows)))


def gapse_block(images):
    """폰에서 페이지 사이 띄어 있는 자리에만 보이는 작은 그림."""
    if not images:
        return ""
    rows = "\n".join(
        '  <img src="assets/deco/%s" alt="" width="200" height="200" loading="lazy" decoding="async">' % im
        for im in images)
    return ('<!-- 폰 — 페이지 사이 띄어 있는 자리에만 작게. 넓은 화면에서는 숨긴다. -->\n'
            '<div class="gapse" aria-hidden="true">\n%s\n</div>\n' % rows)


def build_head(head_part, m):
    title = f'{m["title"]} | 부평 지하 상가 모두몰'
    desc = m["description"]
    url = SITE_BASE + "story-%s.html" % m["slug"]
    s = head_part
    s = re.sub(r"<title>.*?</title>", "<title>%s</title>" % html.escape(title), s, flags=re.S)
    s = re.sub(r'<meta name="description" content=".*?">',
               '<meta name="description" content="%s">' % html.escape(desc, quote=True), s, flags=re.S)
    s = re.sub(r'<link rel="canonical" href=".*?">',
               '<link rel="canonical" href="%s">' % url, s, flags=re.S)
    s = re.sub(r'(<meta property="og:title" content=").*?(">)',
               lambda x: x.group(1) + html.escape(title, quote=True) + x.group(2), s)
    s = re.sub(r'(<meta property="og:description" content=").*?(">)',
               lambda x: x.group(1) + html.escape(desc, quote=True) + x.group(2), s)
    s = re.sub(r'(<meta property="og:url" content=").*?(">)', lambda x: x.group(1) + url + x.group(2), s)
    s = re.sub(r'(<meta name="twitter:title" content=").*?(">)',
               lambda x: x.group(1) + html.escape(title, quote=True) + x.group(2), s)
    s = re.sub(r'(<meta name="twitter:description" content=").*?(">)',
               lambda x: x.group(1) + html.escape(desc, quote=True) + x.group(2), s)
    ld = {
        "@context": "https://schema.org",
        "@type": "Article",
        "headline": m["h1"],
        "description": desc,
        "datePublished": m["date"],
        "dateModified": m.get("updated", m["date"]),
        "inLanguage": "ko-KR",
        "url": url,
        "mainEntityOfPage": {"@type": "WebPage", "@id": url},
        "author": {"@type": "Organization", "name": "소상공인연합회 부평구지회 부평역 지소"},
        "publisher": {"@type": "Organization", "name": "부평 지하 상가 모두몰",
                      "logo": {"@type": "ImageObject", "url": SITE_BASE + "assets/logo-modo-mall.png"}},
        "about": "부평역 지하도상가",
        "isAccessibleForFree": True,
    }
    s = s.replace("</head>", '<script type="application/ld+json">%s</script>\n</head>' %
                  json.dumps(ld, ensure_ascii=False))
    return s


def render_story(m, body):
    head_part, tail_part = split_base()
    head = build_head(head_part, m)
    deco = m.get("deco") or {}
    head_img = deco.get("head") or "신문.svg"
    body_imgs = deco.get("body") or ["쇼핑백.svg", "계단.svg"]
    gap_imgs = deco.get("gap") or [head_img, body_imgs[0]]
    head_deco = deco_div([(head_img, "l", 77, 150)])
    body_deco = deco_div([(body_imgs[0], "r", 129, 155)] +
                         ([(body_imgs[1], "l", 2050, 150)] if len(body_imgs) > 1 else []))
    cluster = m.get("cluster", "")
    srcs = "".join("<li>%s</li>" % html.escape(s) for s in m["sources"])
    links = CLUSTER_LINKS.get(cluster, DEFAULT_LINKS)
    if m.get("related"):
        links = [(r[0], r[1]) for r in m["related"]]
    rel = "".join(
        '<a class="btn btn--ghost btn--sm" href="%s">%s</a>' % (href, html.escape(label))
        for label, href in links)
    return f"""{head}
<section class="sdeco-host pagehead">
{head_deco}  <div class="wrap">
    <div class="crumb"><a href="index.html">홈</a><span>/</span><a href="contents.html">모두몰 이야기</a><span>/</span>{html.escape(cluster)}</div>
    <h1>{html.escape(m["h1"])}</h1>
    <p class="pagehead__lead">{html.escape(m["lead"])}</p>
    <p class="small" style="color:var(--muted-2); margin-top:14px">{m["date"]} · {html.escape(cluster)} · 부평역 지소</p>
  </div>
</section>
{gapse_block(gap_imgs)}
<section class="sdeco-host section section--tight">
{body_deco}  <div class="wrap">
    <div class="prose">
{body}
    </div>

    <div class="callout callout--gray mt-24">
      <b>이 글의 근거</b>
      <ul style="margin:10px 0 0; padding-left:20px">
        {srcs}
      </ul>
      <p style="margin:10px 0 0">자료마다 값이 다르거나 확인되지 않은 항목은 본문에 그대로 적었습니다. 현장 사정은 바뀔 수 있으니, 방문 전에 해당 상가 관리사무소(032-523-9991 부평역 · 032-515-0151 민자역사)로 확인하시면 확실합니다.</p>
    </div>

    <div class="mt-24">
      <h2 style="font-size:1.2rem">함께 보기</h2>
      <div class="mt-16" style="display:flex; gap:10px; flex-wrap:wrap">{rel}</div>
    </div>
  </div>
</section>
{tail_part}"""


def render_contents(ledger):
    head_part, tail_part = split_base()
    fake = {
        "slug": "contents-preview",
        "title": "모두몰 이야기 — 부평 지하상가 안내 모음",
        "description": "부평역 지하상가 이용에 도움이 되는 글을 모았습니다. 이용 시간, 권역별 업종, 편의시설처럼 매일 하나씩 늘려 갑니다.",
        "h1": "모두몰 이야기",
        "lead": "부평 지하상가를 처음 오셔도 헤매지 않도록, 쓸모 있는 안내를 하나씩 쌓고 있습니다.",
        "date": "2026-12-13",
        "cluster": "이야기·기록",
        "sources": [],
    }
    head = build_head(head_part, fake)
    head = head.replace('<link rel="canonical" href="%sstory-contents-preview.html">' % SITE_BASE,
                        '<link rel="canonical" href="%scontents.html">' % SITE_BASE)
    head = head.replace('"url": "%sstory-contents-preview.html"' % SITE_BASE,
                        '"url": "%scontents.html"' % SITE_BASE)
    head = head.replace('"@id": "%sstory-contents-preview.html"' % SITE_BASE,
                        '"@id": "%scontents.html"' % SITE_BASE)
    head = head.replace('content="%sstory-contents-preview.html"' % SITE_BASE,
                        'content="%scontents.html"' % SITE_BASE)

    by_date = {}
    for it in ledger:
        by_date.setdefault(it["date"], []).append(it)
    blocks = []
    for d in sorted(by_date, reverse=True):
        cards = []
        for it in sorted(by_date[d], key=lambda x: x.get("order", 0)):
            cards.append(
                '<a class="storycard" href="story-%s.html">'
                '<span class="badge badge--green">%s</span>'
                '<b>%s</b>'
                '<span class="small" style="color:var(--muted-2)">%s</span>'
                '</a>' % (it["slug"], html.escape(it.get("cluster", "")),
                          html.escape(it["h1"]), html.escape(it["description"])))
        blocks.append(
            '<h2 class="mt-32" style="font-size:1.15rem">%s</h2>\n<div class="storygrid mt-16">%s</div>'
            % (d, "".join(cards)))
    listing = "\n".join(blocks) or '<p class="mt-24">아직 올린 글이 없습니다.</p>'
    return f"""{head}
<style>
.storygrid{{display:grid; gap:12px; grid-template-columns:repeat(auto-fill,minmax(280px,1fr))}}
.storycard{{display:block; border:1px solid var(--line); border-radius:var(--radius-sm); background:var(--card); padding:18px 20px; text-decoration:none}}
.storycard b{{display:block; margin:10px 0 8px; color:var(--ink); font-size:1.02rem; line-height:1.55}}
.storycard .small{{display:block; line-height:1.7}}
.storycard:hover{{border-color:var(--green); box-shadow:0 10px 26px rgba(0,0,0,.55)}}
</style>
<section class="sdeco-host pagehead">
{deco_div([("신문.svg", "l", 65, 150)])}  <div class="wrap">
    <div class="crumb"><a href="index.html">홈</a><span>/</span>모두몰 이야기</div>
    <h1>모두몰 이야기</h1>
    <p class="pagehead__lead">부평 지하상가를 처음 오셔도 헤매지 않도록, 쓸모 있는 안내를 하나씩 쌓고 있습니다. 하루 다섯 편씩 올립니다.</p>
  </div>
</section>
{gapse_block(["신문.svg", "계단.svg"])}
<section class="sdeco-host section section--tight">
{deco_div([("계단.svg", "r", 93, 155), ("깃발.svg", "l", 890, 150)])}  <div class="wrap">
    {listing}
    <div class="callout callout--coral mt-32">
      이 글들은 인천시설공단·인천교통공사·인천투어·행정안전부 공개 자료와 상인 현장 확인값만 근거로 씁니다. 확인되지 않은 가게 이름·가격·후기는 쓰지 않습니다. 틀린 곳을 발견하시면 지소(010-8448-6201)로 알려 주세요.
    </div>
  </div>
</section>
{tail_part}"""


def update_index_block(ledger):
    p = os.path.join(ROOT, "index.html")
    s = read(p)
    # 첫 화면에는 가장 최근 날짜의 글을 그날 올린 순서대로 다섯 편까지 보여 준다.
    latest = sorted(ledger, key=lambda x: (x["date"], x.get("order", 0)), reverse=True)[:5]
    cards = "".join(
        '<li><a href="story-%s.html"><span class="tag tag--coral">%s</span>'
        '<span class="t">%s</span><span class="d">%s</span></a></li>'
        % (it["slug"], html.escape(it.get("cluster", "")), html.escape(it["h1"]), it["date"][5:])
        for it in latest)
    block = (
        '<section class="sdeco-host section section--tight" id="stories">\n'
        '  <!-- 사계절·동물·소품 장식 — 이 자리의 글 주제에 맞춘 그림. 순수 장식이라\n'
        '       화면 낭독기·인쇄에서는 빠지고, 누르는 일에도 관여하지 않는다. -->\n'
        '  <div class="sdeco" aria-hidden="true">\n'
        '        <img class="sdeco__i sdeco__i--r" src="assets/deco/신문.svg" alt="" width="200" height="200" '
        'loading="lazy" decoding="async" style="top:70px;width:140px">\n'
        '  </div>\n\n'
        '  <div class="wrap">\n'
        '    <div class="section-head">\n'
        '      <span class="eyebrow">모두몰 이야기</span>\n'
        '      <h2>매일 새로 올리는 생활 안내</h2>\n'
        '      <p>이용 시간, 권역별 업종, 편의시설처럼 부평 지하상가를 쓰는 데 필요한 것을 하나씩 정리해 올립니다.</p>\n'
        '    </div>\n'
        '    <ul class="notice-list">%s</ul>\n'
        '    <div class="mt-24"><a class="btn btn--ghost btn--sm" href="contents.html">이야기 전체 보기</a></div>\n'
        '  </div>\n'
        '</section>' % cards)
    if 'id="stories"' in s:
        s = re.sub(r'<section class="[^"]*" id="stories">.*?</section>', block, s, flags=re.S)
    else:
        anchor = '<section class="section section--tight adsec">'
        if anchor not in s:
            raise SystemExit("index.html 에 넣을 자리(adsec)를 찾지 못했습니다")
        s = s.replace(anchor, block + "\n\n" + anchor, 1)
    write(p, s)


def update_footer_links():
    foot = '<li><a href="contents.html">모두몰 이야기</a></li>'
    changed = []
    for fn in sorted(os.listdir(ROOT)):
        if not fn.endswith(".html") or fn.startswith("modoomall-미리보기"):
            continue
        p = os.path.join(ROOT, fn)
        s = read(p)
        if '<li><a href="contents.html">모두몰 이야기</a></li>' in s:
            continue
        if '<li><a href="qr.html">QR·알리기</a></li>' in s:
            s = s.replace('<li><a href="qr.html">QR·알리기</a></li>',
                          foot + '<li><a href="qr.html">QR·알리기</a></li>', 1)
            write(p, s)
            changed.append(fn)
    return changed


def update_sitemap(ledger):
    p = os.path.join(ROOT, "sitemap.xml")
    s = read(p)
    added = []
    for it in ledger:
        url = SITE_BASE + "story-%s.html" % it["slug"]
        if url in s:
            continue
        entry = ('  <url><loc>%s</loc><lastmod>%s</lastmod><changefreq>monthly</changefreq>'
                 '<priority>0.6</priority></url>\n' % (url, it.get("updated", it["date"])))
        s = s.replace("</urlset>", entry + "</urlset>")
        added.append(url)
    if SITE_BASE + "contents.html" not in s:
        s = s.replace("</urlset>",
                      '  <url><loc>%scontents.html</loc><lastmod>2026-12-13</lastmod>'
                      '<changefreq>daily</changefreq><priority>0.7</priority></url>\n</urlset>' % SITE_BASE)
    write(p, s)
    return added


def update_nav_badges():
    """상단 메뉴 'NEW' 배지 날짜를 데이터에서 다시 계산해 모든 쪽에 반영한다 (tools/update_nav_new.py)."""
    try:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import update_nav_new
        dates, changed = update_nav_new.run(quiet=True)
        print("메뉴 NEW 배지: 모두몰 이야기 %s · 영상 %s — %d쪽 갱신" % (
            dates.get("contents") or "없음", dates.get("videos") or "없음", len(changed)))
    except Exception as e:
        print("메뉴 NEW 배지 갱신 실패:", type(e).__name__, str(e)[:120])


def main():
    args = set(sys.argv[1:])
    check_only = "--check" in args
    os.makedirs(CONTENT, exist_ok=True)
    ledger = load_ledger()
    have = {x["slug"] for x in ledger}
    titles = {x["h1"] for x in ledger}
    new = []
    problems = []
    files = sorted(f for f in os.listdir(CONTENT) if f.endswith(".json"))
    for fn in files:
        m = json.loads(read(os.path.join(CONTENT, fn)))
        slug = m["slug"]
        bodyp = os.path.join(CONTENT, slug + ".html")
        if not os.path.exists(bodyp):
            problems.append("%s: 본문 파일 %s.html 이 없습니다" % (slug, slug))
            continue
        body = read(bodyp)
        n = text_len(body)
        if n < MIN_CHARS:
            problems.append("%s: 본문 %d자 (최소 %d자)" % (slug, n, MIN_CHARS))
        if not m.get("sources"):
            problems.append("%s: sources 가 비어 있습니다" % slug)
        if slug in have:
            continue
        if m["h1"] in titles:
            problems.append("%s: 같은 제목의 글이 이미 있습니다" % slug)
            continue
        new.append((m, body, n))
    if problems:
        print("발행 중단 — 아래를 고치세요:")
        for x in problems:
            print("  -", x)
        return 1
    if check_only:
        print("검사 통과: 새 글 %d편, 기존 %d편" % (len(new), len(ledger)))
        return 0

    for i, (m, body, n) in enumerate(new):
        write(os.path.join(ROOT, "story-%s.html" % m["slug"]), render_story(m, body))
        ledger.append({
            "slug": m["slug"], "h1": m["h1"], "title": m["title"],
            "description": m["description"], "date": m["date"],
            "cluster": m.get("cluster", ""), "chars": n,
            "order": m.get("order", 1),
            "url": SITE_BASE + "story-%s.html" % m["slug"],
            "sources": m["sources"],
        })
        print("발행:", m["slug"], "(%d자)" % n)
    write(LEDGER, json.dumps(ledger, ensure_ascii=False, indent=2) + "\n")
    write(os.path.join(ROOT, "contents.html"), render_contents(ledger))
    update_index_block(ledger)
    changed = update_footer_links()
    added = update_sitemap(ledger)
    print("목록: contents.html (%d편)" % len(ledger))
    print("꼬리말 링크 추가: %d쪽 %s" % (len(changed), ", ".join(changed[:5])))
    print("사이트맵 추가: %d개" % len(added))
    update_nav_badges()
    return 0


if __name__ == "__main__":
    sys.exit(main())
