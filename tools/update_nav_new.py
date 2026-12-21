#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모두몰 상단 메뉴 'NEW' 배지의 날짜(data-new)를 데이터에서 다시 계산해 모든 쪽에 반영한다.

메뉴별 날짜를 정하는 곳
  모두몰 이야기(contents.html) ← data/stories.json 글들의 가장 최근 date
  영상(videos.html)            ← data/videos.json videos[*].added 의 가장 최근 날짜
                                 (added 가 없는 새 영상은 오늘(KST) 날짜를 붙여 둔다)

- 각 쪽의 모든 <nav> 안에서 contents.html · videos.html 링크(한 nav 에 한 메뉴는 첫 링크만)에
  <span class="nav-new" data-new="YYYY-MM-DD" hidden>NEW ...</span> 를 붙이고 날짜를 맞춘다.
- assets/js/nav-new.js 가 브라우저에서 오늘 날짜(KST)와 data-new 가 같은 배지만 보여 준다.
  그래서 다음 날이 되면 다시 배포하지 않아도 배지가 저절로 사라진다.
- tools/publish_stories.py · tools/publish_videos.py 가 발행 마지막에 이 파일을 부른다.

쓰는 법
  python3 tools/update_nav_new.py          # 배지 날짜 갱신 + 모든 쪽에 배지·스크립트 넣기
  python3 tools/update_nav_new.py --check  # 고치지 않고 검사만 (바꿀 것이 있으면 exit 1)
"""
import datetime
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KST = datetime.timezone(datetime.timedelta(hours=9))
DATA = os.path.join(ROOT, "data")
STORY_DATA = os.path.join(DATA, "stories.json")
VIDEO_DATA = os.path.join(DATA, "videos.json")
SKIP_HTML = ("modoomall-미리보기.html",)
SCRIPT_SRC = "assets/js/nav-new.js?v=20261221b"
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
NAV_NEW_SCRIPT_RE = re.compile(
    r'[ \t]*<script\b[^>]*src="[^"]*assets/js/nav-new\.js[^"]*"[^>]*></script>\n?')

# (링크 href 끝말, 날짜 열쇠, 메뉴 이름)
MENUS = (
    ("contents.html", "contents", "모두몰 이야기"),
    ("videos.html", "videos", "영상"),
)

NAV_RE = re.compile(r"(<nav\b[^>]*>)(.*?)(</nav>)", re.S)
ANCHOR_RE = re.compile(r'(<a\b[^>]*\bhref="([^"]+)"[^>]*>)(.*?)(</a>)', re.S)
BADGE_RE = re.compile(
    r'\s*(?:<span class="nav-new"[^>]*>.*?</span></span>|<span class="nav-new"[^>]*>[^<]*</span>)',
    re.S,
)


def read(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def write(p, s):
    with open(p, "w", encoding="utf-8") as f:
        f.write(s)


def today_kst():
    return datetime.datetime.now(KST).date().isoformat()


def badge_html(date):
    return ('<span class="nav-new" data-new="%s" hidden>NEW'
            '<span class="sr-only"> (오늘 새 글)</span></span>' % (date or ""))


def latest_stories():
    items = json.loads(read(STORY_DATA))
    dates = [x.get("date") for x in items
             if isinstance(x, dict) and isinstance(x.get("date"), str) and DATE_RE.match(x["date"])]
    return max(dates) if dates else None


def latest_videos(today, stamp):
    """(가장 최근 added, added 가 없어 오늘 날짜로 붙인 영상 수).

    stamp=True 이면 added 가 없는 영상에 오늘(KST) 날짜를 붙여 data/videos.json 에 저장한다.
    """
    data = json.loads(read(VIDEO_DATA))
    changed = False
    stamped = 0
    dates = []
    for v in data.get("videos", []):
        added = v.get("added")
        if not (isinstance(added, str) and DATE_RE.match(added)):
            if stamp:
                v["added"] = today
                changed = True
                stamped += 1
                added = today
            else:
                continue
        dates.append(added)
    if changed:
        write(VIDEO_DATA, json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    return (max(dates) if dates else None), stamped


def process_nav(body, dates):
    for suffix, key, _label in MENUS:
        date = dates.get(key)
        state = {"seen": False}

        def repl_anchor(m, state=state, suffix=suffix, date=date):
            href = m.group(2)
            if not (href == suffix or href.endswith("/" + suffix)):
                return m.group(0)
            if state["seen"]:
                return m.group(0)      # 한 nav 안에 같은 메뉴 링크가 두 번 있으면 첫 링크에만 붙인다
            state["seen"] = True
            inner = BADGE_RE.sub("", m.group(3)).rstrip()
            return m.group(1) + inner + badge_html(date) + m.group(4)

        body = ANCHOR_RE.sub(repl_anchor, body)
    return body


def process_page(s, dates):
    s = NAV_RE.sub(lambda m: m.group(1) + process_nav(m.group(2), dates) + m.group(3), s)
    s = NAV_NEW_SCRIPT_RE.sub("", s)
    tag = '<script src="%s" defer></script>\n' % SCRIPT_SRC
    if "</body>" in s:
        s = s.replace("</body>", tag + "</body>", 1)
    else:
        s = s + "\n" + tag
    return s


def run(check_only=False, quiet=False):
    today = today_kst()
    dates = {"contents": latest_stories()}
    vdate, stamped = latest_videos(today, stamp=not check_only)
    dates["videos"] = vdate

    changed = []
    for fn in sorted(os.listdir(ROOT)):
        if not fn.endswith(".html") or fn in SKIP_HTML:
            continue
        p = os.path.join(ROOT, fn)
        s = read(p)
        new = process_page(s, dates)
        if new != s:
            changed.append(fn)
            if not check_only:
                write(p, new)

    if not quiet:
        print("오늘(KST): %s" % today)
        for suffix, key, label in MENUS:
            print("  %s(%s): data-new=%s" % (label, suffix, dates.get(key) or "없음"))
        if stamped:
            print("  영상 added 새로 붙임: %d편 (오늘 날짜)" % stamped)
        print("  배지·스크립트 고친 쪽: %d개" % len(changed))
        if check_only:
            if changed:
                print("  고쳐야 할 쪽: %s%s" % (", ".join(changed[:8]),
                                             " 외 %d쪽" % (len(changed) - 8) if len(changed) > 8 else ""))
            else:
                print("  검사 통과: 모든 쪽이 최신입니다")
    return dates, changed


def main(argv=None):
    args = set(sys.argv[1:] if argv is None else argv)
    check_only = "--check" in args
    _dates, changed = run(check_only=check_only)
    if check_only and changed:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
