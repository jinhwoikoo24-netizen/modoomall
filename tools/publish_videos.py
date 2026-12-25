#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모두몰 '영상으로 보는 부평 지하상가' 페이지 발행기.

data/videos.json  (영상 목록 + 읽을거리)
        ↓  python3 tools/publish_videos.py
videos.html  ·  사이트맵  ·  모든 쪽 상단 메뉴·꼬리말의 '영상' 링크  ·  첫 화면 영상 자리

원칙(2026-12-13):
- 영상은 임베드·링크만 한다. 파일을 내려받아 사이트에 올리지 않는다.
- 확인되지 않은 영상은 싣지 않는다. 발행 전에 유튜브 oEmbed 로 존재·임베드 가능 여부를 확인하고,
  확인되지 않는 영상은 카드에서 빼고 알려 준다.
- 영상 제목·채널·길이는 유튜브가 알려 준 값(oEmbed)을 그대로 쓴다. 손으로 고치지 않는다.

쓰는 법:
  python3 tools/publish_videos.py            # 확인 + 발행(페이지·사이트맵·메뉴·첫 화면)
  python3 tools/publish_videos.py --check    # 확인만 (파일은 건드리지 않음)
  python3 tools/publish_videos.py --no-verify  # 확인 없이 발행(인터넷이 막힌 곳에서만)
"""
import html
import json
import os
import re
import sys
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data", "videos.json")
BASE_PAGE = os.path.join(ROOT, "news.html")          # 머리·꼬리 견본(같은 사이트 양식)
SITE_BASE = "https://modoomall.kr/"
PAGE_URL = SITE_BASE + "videos.html"
TODAY = "2026-12-25"

PAGE_TITLE = "영상으로 보는 부평 지하상가 | 부평 지하 상가 모두몰"
PAGE_DESC = ("부평역 지하상가를 다룬 방송·유튜브 영상과 읽을거리를 한곳에 모았습니다. "
             "KBS 다큐3일 「인천 부평지하상가 72시간」, 채널A 관찰카메라, "
             "처음 온 사람의 탐방기까지 썸네일을 누르면 그 자리에서 재생됩니다.")
PAGE_H1 = "영상으로 보는 부평 지하상가"
PAGE_LEAD = "방송과 유튜브에 나온 부평역 지하상가 영상을 모았습니다. 썸네일을 누르면 그 자리에서 재생됩니다."

INTRO = """<p>부평역 지하상가는 1978년 8월 신부평지하도상가가 처음 문을 열면서 시작됐습니다. 지금은
민자역사·부평대아·부평중앙·부평역·신부평 다섯 권역이 이어져 걷는 길 1.8km, 점포 1,518개,
출입구 33개에 이릅니다. 2014년 11월에는 미국 월드레코드아카데미에서 &lsquo;단일 면적 최다 점포 수&rsquo;
세계기록 인증을 받았습니다(당시 1,408개).</p>
<p>이 페이지에는 방송사·유튜버가 공개한 영상을 모았습니다. 영상 파일을 내려받아 이 사이트에 올리지 않고,
유튜브에 있는 그대로 틀어 드립니다. 영상을 누르기 전에는 썸네일 그림 한 장만 받아 오므로 폰에서도 느리지 않습니다.</p>"""


def read(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def write(p, s):
    with open(p, "w", encoding="utf-8") as f:
        f.write(s)


def oembed(vid):
    """유튜브 oEmbed 로 영상의 존재·임베드 가능 여부와 제목·채널을 확인한다."""
    url = ("https://www.youtube.com/oembed?url=" +
           urllib.parse.quote("https://www.youtube.com/watch?v=" + vid, safe="") + "&format=json")
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (modoomall publisher)"})
    with urllib.request.urlopen(req, timeout=20) as r:
        if r.status != 200:
            return None
        return json.loads(r.read().decode("utf-8"))


def split_base():
    """news.html 머리·꼬리 견본. 2026-12-15 장식 개편으로 pagehead 클래스가 늘어도 찾는다."""
    base = read(BASE_PAGE)
    m = re.search(r'<section class="[^"]*\bpagehead\b[^"]*">', base)
    if not m:
        raise SystemExit("news.html 에서 pagehead 자리를 찾지 못했습니다")
    head_part = base[:m.start()]
    rest = base[m.end():]
    tail_part = "</main>" + rest.split("</main>", 1)[1]
    return head_part, tail_part


# ---- 2026-12-15~16 에 손으로 넣은 것 옮겨 두기 ---------------------------------
# videos.html 은 발행기가 다시 만든다. 그런데 12-15 저녁 하위 페이지 장식(sdeco·gapse)과
# 12-16 아침 첫 카드인 「모두몰 부평」 노래 카드는 발행기가 모른다. 발행할 때 사라지지 않도록
# 발행 전 페이지에서 떼어 새 페이지 같은 자리에 그대로 옮긴다.
DECO_RE = re.compile(
    r'[ ]*<!--[^\n]*장식[^\n]*\n(?:[ ]+[^\n]*\n)*?[ ]*<div class="sdeco[^"]*" aria-hidden="true">\n'
    r'(?:[ ]+[^\n]*\n)*?[ ]*</div>\n')
GAPSE_RE = re.compile(
    r'[ ]*<!-- 폰 — [^\n]*\n[ ]*<div class="(gapse[^"]*)" aria-hidden="true">\n'
    r'(?:[ ]+[^\n]*\n)*?[ ]*</div>\n')
CARD_RE = re.compile(r'<article class="vcard">\n.*?</article>\n', re.S)


def _page_sections(s):
    """최상위 <section> 덩어리들(이 페이지 section 속에 section 은 없다)."""
    return list(re.finditer(r'<section class="([^"]*)"([^>]*)>(.*?)</section>\n', s, re.S))


def extract_extras(old, videos):
    """발행 전 videos.html 에서 장식·노래 카드·구조화 데이터를 떼어 온다."""
    ex = {"hosts": [], "decos": [], "gapse_head": "", "gapse_tail": "",
          "music_card": "", "extra_ld": []}
    if not old:
        return ex
    secs = _page_sections(old)
    for m in secs[:5]:
        d = DECO_RE.search(m.group(3))
        ex["decos"].append(d.group(0) if d else "")
        ex["hosts"].append("sdeco-host" in m.group(1).split())
    for g in GAPSE_RE.finditer(old):
        if "tail" in g.group(1):
            ex["gapse_tail"] = g.group(0)
        elif not ex["gapse_head"]:
            ex["gapse_head"] = g.group(0)
    for m in CARD_RE.finditer(old):
        if 'href="music.html"' in m.group(0):
            ex["music_card"] = m.group(0)
            break
    m = re.search(r'<script type="application/ld\+json">(.*?)</script>', old, re.S)
    if m:
        try:
            ld = json.loads(m.group(1))
        except ValueError:
            ld = {}
        ids = {v["id"] for v in videos}
        for it in ld.get("mainEntity", {}).get("itemListElement", []):
            item = it.get("item", {}) if isinstance(it, dict) else {}
            url = item.get("url", "") or ""
            if item.get("embedUrl", "").rstrip("/").split("/")[-1] in ids:
                continue
            if url.startswith("https://www.youtube.com/watch?v=") and url.rsplit("=", 1)[-1] in ids:
                continue
            if item and url.startswith(SITE_BASE):
                ex["extra_ld"].append(item)
    return ex


def build_head(head_part, title, desc, url, ld):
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
    s = s.replace("</head>", '<script type="application/ld+json">%s</script>\n</head>' %
                  json.dumps(ld, ensure_ascii=False))
    return s


CARD_CSS = """
.vgrid{display:grid; gap:20px; grid-template-columns:repeat(auto-fill,minmax(330px,1fr))}
.vcard{display:flex; flex-direction:column; border:1px solid var(--line); border-radius:var(--radius-sm); background:var(--card); overflow:hidden}
.vframe{position:relative; display:block; width:100%; aspect-ratio:16/9; background:#0d1117; cursor:pointer; border:0; padding:0; overflow:hidden}
.vframe img{width:100%; height:100%; object-fit:cover; display:block}
.vframe iframe{position:absolute; inset:0; width:100%; height:100%; border:0}
.vframe:focus-visible{outline:3px solid var(--green); outline-offset:2px}
.vplay{position:absolute; inset:0; display:grid; place-items:center; pointer-events:none}
.vplay i{width:62px; height:62px; border-radius:50%; background:rgba(12,16,22,.66); border:2px solid rgba(255,255,255,.9);
  color:#fff; font-style:normal; font-size:1.15rem; display:grid; place-items:center; padding-left:4px}
.vframe:hover .vplay i{background:rgba(12,16,22,.85)}
.vlen{position:absolute; right:10px; bottom:10px; background:rgba(12,16,22,.82); color:#fff; font-size:.8rem; font-weight:600; padding:2px 7px; border-radius:4px}
.vbody{padding:18px 20px 22px; display:flex; flex-direction:column; flex:1}
.vtag{align-self:flex-start; display:inline-block; font-size:.78rem; font-weight:700; color:var(--green-ink); background:var(--green-soft); border-radius:999px; padding:3px 10px; margin-bottom:10px}
.vtitle{margin:0 0 8px; font-size:1.04rem; line-height:1.5; color:var(--ink)}
.vmeta{margin:0 0 10px; font-size:.88rem; color:var(--muted-2)}
.vdesc{margin:0 0 12px; font-size:1rem; line-height:1.78; color:var(--ink-2)}
.vfoot{margin:0 0 12px; font-size:.86rem; color:var(--muted-2)}
.vlink{margin-top:auto; font-size:.92rem; font-weight:700; color:var(--green-deep); text-decoration:none}
.vlink:hover{text-decoration:underline}
.vnote{display:grid; gap:8px; margin:0; padding-left:20px; color:var(--ink-2); line-height:1.8}
.rlist{list-style:none; margin:0; padding:0; display:grid; gap:12px}
.ritem{border:1px solid var(--line); border-radius:var(--radius-sm); background:var(--card); padding:16px 18px}
.ritem a{font-weight:700; color:var(--ink); text-decoration:none; line-height:1.5}
.ritem a:hover{color:var(--green-deep); text-decoration:underline}
.ritem>span{display:block; margin-top:6px; font-size:.88rem; color:var(--muted-2)}
@media (max-width:640px){
  .vgrid{grid-template-columns:1fr; gap:16px}
  .vbody{padding:16px 16px 18px}
}
"""

FACADE_JS = """
<!-- 영상: 썸네일을 누르면 그 자리에서 재생, 끝나면 다음 영상 없이 「다시 보기」만 (assets/js/yt-one.js) -->
<script src="assets/js/yt-one.js" defer></script>
"""


def card(v):
    vid = v["id"]
    title = v["title"]
    return f"""<article class="vcard">
  <div class="vframe" role="button" tabindex="0" data-yt="{vid}" data-title="{html.escape(title, quote=True)}" aria-label="영상 재생: {html.escape(title, quote=True)}">
    <img src="https://i.ytimg.com/vi/{vid}/hqdefault.jpg" width="480" height="270" alt="{html.escape(title, quote=True)} 썸네일" loading="lazy">
    <span class="vplay" aria-hidden="true"><i>▶</i></span>
    <span class="vlen">{html.escape(v.get("length", ""))}</span>
  </div>
  <div class="vbody">
    <span class="vtag">{html.escape(v.get("tag", "영상"))}</span>
    <h2 class="vtitle">{html.escape(title)}</h2>
    <p class="vmeta">{html.escape(v.get("channel", ""))} · {html.escape(v.get("length", ""))} · {html.escape(v.get("date", ""))}</p>
    <p class="vdesc">{html.escape(v.get("desc", ""))}</p>
    {('<p class="vfoot">' + html.escape(v["foot"]) + '</p>') if v.get("foot") else ''}
    <a class="vlink" href="https://www.youtube.com/watch?v={vid}" target="_blank" rel="noopener">유튜브에서 보기 <span aria-hidden="true">↗</span></a>
  </div>
</article>"""


def render_page(videos, reading, extras=None):
    head_part, tail_part = split_base()
    ex = extras or {}
    hosts = ex.get("hosts") or []
    decos = ex.get("decos") or []
    music = ex.get("music_card", "")

    def host(i):
        return "sdeco-host " if (i < len(decos) and decos[i]) or (i < len(hosts) and hosts[i]) else ""

    def deco(i):
        return decos[i] if i < len(decos) else ""

    ld_items = list(ex.get("extra_ld") or [])
    ld_items += [
        {"@type": "VideoObject",
         "name": v["title"],
         "description": v.get("desc", ""),
         "thumbnailUrl": "https://i.ytimg.com/vi/%s/hqdefault.jpg" % v["id"],
         "embedUrl": "https://www.youtube-nocookie.com/embed/%s" % v["id"],
         "url": "https://www.youtube.com/watch?v=%s" % v["id"],
         **({"uploadDate": v["iso_date"]} if v.get("iso_date") else {})}
        for v in videos]
    ld = {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        "name": PAGE_H1,
        "description": PAGE_DESC,
        "url": PAGE_URL,
        "inLanguage": "ko-KR",
        "dateModified": TODAY,
        "isPartOf": {"@type": "WebSite", "name": "부평 지하 상가 모두몰", "url": SITE_BASE},
        "publisher": {"@type": "Organization", "name": "소상공인연합회 부평구지회 부평역 지소"},
        "mainEntity": {
            "@type": "ItemList",
            "numberOfItems": len(ld_items),
            "itemListElement": [
                {"@type": "ListItem", "position": i + 1, "item": it}
                for i, it in enumerate(ld_items)
            ],
        },
    }
    head = build_head(head_part, PAGE_TITLE, PAGE_DESC, PAGE_URL, ld)
    cards = (music if music else "") + "\n".join(card(v) for v in videos)
    eyebrow = "영상 %d편" % len(videos) + (" · 노래 영상 1편" if music else "")
    ritems = "".join(
        '<li class="ritem"><a href="%s" target="_blank" rel="noopener" title="새 창에서 열립니다">%s</a>'
        '<span>%s · %s</span></li>'
        % (r["url"], html.escape(r["title"]), html.escape(r["source"]), html.escape(r["date"]))
        for r in reading)
    return f"""{head}
<style>{CARD_CSS}</style>
<section class="{host(0)}pagehead">
{deco(0)}  <div class="wrap">
    <div class="crumb"><a href="index.html">홈</a><span>/</span>영상으로 보기</div>
    <h1>{PAGE_H1}</h1>
    <p class="pagehead__lead">{PAGE_LEAD}</p>
  </div>
</section>
{ex.get("gapse_head", "")}
<section class="{host(1)}section section--tight">
{deco(1)}  <div class="wrap">
    <div class="prose">
{INTRO}
    </div>
  </div>
</section>

<section class="{host(2)}section section--tight" id="list">
{deco(2)}  <div class="wrap">
    <div class="section-head" style="margin-bottom:22px">
      <span class="eyebrow">{eyebrow}</span>
      <h2>부평 지하상가가 나온 영상</h2>
      <p>썸네일을 누르면 그 자리에서 재생됩니다. 영상마다 만든 곳과 올린 날짜를 적었습니다.</p>
    </div>
    <div class="vgrid">
{cards}
    </div>
  </div>
</section>

<section class="{host(3)}section section--tight">
{deco(3)}  <div class="wrap">
    <h2 style="font-size:1.2rem">영상 보는 방법</h2>
    <ul class="vnote mt-16">
      <li>썸네일을 누르면 그 카드 안에서 유튜브가 열립니다. 유튜브 개인정보 보호 모드(youtube-nocookie)로 틀기 때문에, 누르기 전에는 유튜브에 시청 기록이 남지 않습니다.</li>
      <li>휴대전화 데이터를 아끼고 싶거나 유튜브 앱에서 크게 보고 싶으면 <b>유튜브에서 보기</b>를 누르세요.</li>
      <li>영상 파일을 내려받아 이 사이트에 올리지 않습니다. 영상의 권리는 각 제작사·제작자에게 있고, 이 페이지는 유튜브에 공개된 영상을 걸어 두기만 합니다.</li>
      <li>영상에 나온 가게 이름·가격·영업시간은 영상을 만든 때의 사정입니다. 지금과 다를 수 있으니 방문 전에 상가 관리사무소(부평역 032-523-9991 · 민자역사 032-515-0151)로 확인하세요.</li>
    </ul>
  </div>
</section>

<section class="{host(4)}section section--tight">
{deco(4)}  <div class="wrap">
    <div class="section-head" style="margin-bottom:22px">
      <span class="eyebrow eyebrow--navy">더 읽어 보기</span>
      <h2>글로 보는 부평 지하상가</h2>
      <p>공공기관·신문·블로그에 실린 소개 글입니다. 누르면 새 창에서 열립니다.</p>
    </div>
    <ul class="rlist">
      {ritems}
    </ul>
    <div class="callout callout--gray mt-24">
      <b>영상을 더 올리고 싶으시면</b>
      <p style="margin:10px 0 0">부평 지하상가나 상인을 소개하는 영상이 있으면 지소로 알려 주세요. 내용을 확인한 뒤 이 페이지에 넣어 드립니다.
      지소 010-8448-6201 · jinkoo6200@naver.com</p>
    </div>
    <div class="mt-24">
      <h2 style="font-size:1.15rem">함께 보기</h2>
      <div class="mt-16" style="display:flex; gap:10px; flex-wrap:wrap">
        <a class="btn btn--ghost btn--sm" href="about.html">모두몰 소개·세계기록</a>
        <a class="btn btn--ghost btn--sm" href="zones.html">5권역 안내</a>
        <a class="btn btn--ghost btn--sm" href="contents.html">모두몰 이야기</a>
        <a class="btn btn--ghost btn--sm" href="directions.html">오시는 길</a>
      </div>
    </div>
  </div>
</section>
{FACADE_JS}
{ex.get("gapse_tail", "")}{tail_part}"""


def render_index_band(videos, deco=""):
    picks = videos[:3]
    cards = "".join(
        '<a class="vstrip__card" href="videos.html">'
        '<span class="vstrip__img"><img src="https://i.ytimg.com/vi/%s/hqdefault.jpg" width="480" height="270" alt="" loading="lazy">'
        '<i aria-hidden="true">▶</i><em>%s</em></span>'
        '<b>%s</b><span class="vstrip__ch">%s</span></a>'
        % (v["id"], html.escape(v.get("length", "")), html.escape(v.get("short", v["title"])),
           html.escape(v.get("channel", "")))
        for v in picks)
    style = ("<style>"
             ".vstrip{display:grid; gap:14px; grid-template-columns:repeat(3,1fr)}"
             ".vstrip__card{display:block; text-decoration:none; color:var(--ink)}"
             ".vstrip__img{position:relative; display:block; aspect-ratio:16/9; border-radius:var(--radius-sm); overflow:hidden; background:#0d1117}"
             ".vstrip__img img{width:100%; height:100%; object-fit:cover; display:block}"
             ".vstrip__img i{position:absolute; inset:0; margin:auto; width:48px; height:48px; border-radius:50%;"
             " background:rgba(12,16,22,.66); border:2px solid rgba(255,255,255,.9); color:#fff; font-style:normal;"
             " display:grid; place-items:center; font-size:.95rem; padding-left:3px}"
             ".vstrip__img em{position:absolute; right:8px; bottom:8px; background:rgba(12,16,22,.82); color:#fff;"
             " font-style:normal; font-size:.76rem; font-weight:600; padding:1px 6px; border-radius:4px}"
             ".vstrip__card b{display:block; margin:10px 0 4px; font-size:.95rem; line-height:1.5}"
             ".vstrip__card:hover b{color:var(--green-deep)}"
             ".vstrip__ch{display:block; font-size:.86rem; color:var(--muted-2)}"
             "@media (max-width:760px){.vstrip{grid-template-columns:1fr}}"
             "</style>")
    return (style +
            '<section class="sdeco-host section section--tight" id="videos">\n' +
            (deco + '\n' if deco else '') +
            '  <div class="wrap">\n'
            '    <div class="section-head">\n'
            '      <span class="eyebrow">영상으로 보기</span>\n'
            '      <h2>영상으로 보는 부평 지하상가</h2>\n'
            '      <p>KBS 다큐3일, 채널A 관찰카메라, 처음 온 사람의 탐방기까지. 썸네일을 누르면 영상 페이지에서 그 자리에서 재생됩니다.</p>\n'
            '    </div>\n'
            '    <div class="vstrip mt-16">%s</div>\n'
            '    <div class="mt-24"><a class="btn btn--ghost btn--sm" href="videos.html">영상 %d편 전체 보기</a></div>\n'
            '  </div>\n'
            '</section>' % (cards, len(videos)))


def update_index(videos):
    p = os.path.join(ROOT, "index.html")
    s = read(p)
    old_re = re.compile(r'(?:<style>[^<]*\.vstrip[^<]*</style>\s*)?<section class="[^"]*" id="videos">.*?</section>', re.S)
    m = old_re.search(s)
    deco = ""
    if m:
        d = DECO_RE.search(m.group(0))
        deco = d.group(0) if d else ""
    block = render_index_band(videos, deco)
    if m:
        s = s[:m.start()] + block + s[m.end():]
    else:
        anchor = '<section class="section section--tight" id="stories">'
        if anchor not in s:
            anchor = '<section class="section section--tight adsec">'
        if anchor not in s:
            raise SystemExit("index.html 에 영상 자리를 넣을 곳을 찾지 못했습니다")
        s = s.replace(anchor, block + "\n\n" + anchor, 1)
    write(p, s)


NAV_DESK = '<a href="videos.html">영상</a>'
NAV_MOB = '<li><a href="videos.html">영상으로 보기</a></li>'
FOOT = '<li><a href="videos.html">영상으로 보기</a></li>'


def update_nav_and_footer():
    changed = []
    for fn in sorted(os.listdir(ROOT)):
        if not fn.endswith(".html") or fn.startswith("modoomall-미리보기"):
            continue
        p = os.path.join(ROOT, fn)
        s = read(p)
        before = s
        if 'href="videos.html">영상</a>' not in s and '<a href="ads.html">광고·입점</a></nav>' in s:
            s = s.replace('<a href="ads.html">광고·입점</a></nav>',
                          '<a href="ads.html">광고·입점</a>' + NAV_DESK + '</nav>', 1)
        if 'href="videos.html">영상으로 보기</a></li><li><a href="contact.html">문의하기</a></li>' not in s \
                and '<li><a href="ads.html">광고·입점</a></li><li><a href="contact.html">문의하기</a></li></ul></nav>' in s:
            s = s.replace('<li><a href="ads.html">광고·입점</a></li><li><a href="contact.html">문의하기</a></li></ul></nav>',
                          '<li><a href="ads.html">광고·입점</a></li>' + NAV_MOB +
                          '<li><a href="contact.html">문의하기</a></li></ul></nav>', 1)
        # 꼬리말 '바로가기' 목록: 모바일 메뉴에도 같은 줄이 들어가므로 앞 줄(contents.html)까지 붙여 확인한다
        if '<li><a href="contents.html">모두몰 이야기</a></li><li><a href="videos.html">' not in s \
                and '<li><a href="contents.html">모두몰 이야기</a></li>' in s:
            s = s.replace('<li><a href="contents.html">모두몰 이야기</a></li>',
                          '<li><a href="contents.html">모두몰 이야기</a></li>' + FOOT, 1)
        if s != before:
            write(p, s)
            changed.append(fn)
    return changed


def update_sitemap():
    p = os.path.join(ROOT, "sitemap.xml")
    s = read(p)
    if PAGE_URL in s:
        s = re.sub(r"<url><loc>%s</loc>.*?</url>" % re.escape(PAGE_URL),
                   '<url><loc>%s</loc><lastmod>%s</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>'
                   % (PAGE_URL, TODAY), s, flags=re.S)
    else:
        s = s.replace("</urlset>",
                      '<url><loc>%s</loc><lastmod>%s</lastmod>'
                      '<changefreq>weekly</changefreq><priority>0.7</priority></url>\n</urlset>' % (PAGE_URL, TODAY))
    write(p, s)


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
    data = json.loads(read(DATA))
    videos = data["videos"]
    kept, dropped = [], []
    for v in videos:
        if "--no-verify" in args:
            kept.append(v)
            continue
        try:
            info = oembed(v["id"])
        except Exception as e:                 # 404·403·연결 실패 모두 여기로
            info = None
            print("  확인 실패:", v["id"], type(e).__name__, str(e)[:80])
        if not info:
            dropped.append(v)
            continue
        # 유튜브가 알려 준 제목·채널과 우리가 적은 값이 다르면 알려 준다(고치지는 않는다)
        if info.get("author_name") and info["author_name"] != v.get("channel"):
            print("  채널 이름 다름:", v["id"], "적은 값=", v.get("channel"), "유튜브=", info["author_name"])
        kept.append(v)

    print("확인: 실을 영상 %d편, 뺀 영상 %d편" % (len(kept), len(dropped)))
    for v in dropped:
        print("  뺌:", v["id"], v["title"][:50])

    if "--check" in args:
        return 0
    if not kept:
        print("실을 영상이 없어 발행을 멈춥니다.")
        return 1

    old_page = ""
    vp = os.path.join(ROOT, "videos.html")
    if os.path.exists(vp):
        old_page = read(vp)          # 손으로 넣은 장식·노래 카드를 옮겨 두기 위해 먼저 읽는다

    write(vp, render_page(kept, data.get("reading", []), extract_extras(old_page, kept)))
    update_index(kept)
    changed = update_nav_and_footer()
    update_sitemap()
    print("발행: videos.html (%d편)" % len(kept))
    print("메뉴·꼬리말 링크 넣은 쪽: %d개 %s" % (len(changed), ", ".join(changed[:6])))
    print("사이트맵: videos.html 반영")
    update_nav_badges()
    return 0


if __name__ == "__main__":
    sys.exit(main())
