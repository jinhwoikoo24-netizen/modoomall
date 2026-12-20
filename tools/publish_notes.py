#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모두몰 '운영자 한마디' 발행기.

첫 화면(index.html)의 「남겨 주신 후기」 목록은
  - 손님 후기: 구글 시트(응답)에서 그때그때 읽고
  - 운영자 한마디: 이 스크립트가 갱신하는 data/notes.json 을 읽는다.
한 목록에 날짜 역순으로 합쳐 보이며, 운영자 글 카드에는 「모두몰 운영자」 배지가 붙는다.

data/notes-reserve.json  (미리 검토해 둔 재고: topic·text·basis)
        ↓  python3 tools/publish_notes.py --pull 5
data/notes.json          (발행 대장 — 날짜·순번·주제·글·근거)

원칙(2026-12-19 형제님 지시, 2026-12-20 하루 다섯 개로 변경):
- 손님 후기인 척하지 않는다. 글쓴이는 언제나 모두몰 운영자다.
- 확인된 사실만 1~3문장으로 쓴다. 확인 안 된 가게 이름·가격·추정은 쓰지 않는다.
- 「후기」「별점」「리뷰」 같은 표현을 운영자 글에 쓰지 않는다.
- 하루 다섯 개, 같은 날 다섯 개의 주제는 서로 달라야 한다.
  (2026-12-20 형제님 지시 "10개씩 올리니까 너무 많아. 하루에 한 5개 정도만 올려".
   2026-12-19·12-20에 이미 열 개씩 발행한 날은 그대로 두고, 그다음 날부터 다섯 개다.)
- 날이 지나 낡는 값(첫차 시각 등)은 글이나 근거에 기준일을 적는다.

쓰는 법:
  python3 tools/publish_notes.py --check                 # 발행 없이 검사만
  python3 tools/publish_notes.py --pull                  # 오늘(KST) 날짜로 5개 발행
  python3 tools/publish_notes.py --pull 5                # 숫자를 적어도 같음
  python3 tools/publish_notes.py --pull 5 --date 2026-12-21
  python3 tools/publish_notes.py --pull --dry-run        # 고르기만 해 보고 쓰지 않음
  python3 tools/publish_notes.py --status                # 대장·재고 현황
"""
import datetime
import json
import os
import sys
from collections import Counter, OrderedDict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
LEDGER = os.path.join(DATA, "notes.json")
RESERVE = os.path.join(DATA, "notes-reserve.json")
KST = datetime.timezone(datetime.timedelta(hours=9))
MAX_PER_DAY = 5
# 하루 열 개 시절(2026-12-19·12-20)에 이미 발행한 날 — 검사에서만 그날의 열 개를 허용한다.
LEGACY_LIMIT = {"2026-12-19": 10, "2026-12-20": 10}
MIN_LEN = 12
MAX_LEN = 220
FORBIDDEN = ["후기", "별점", "리뷰", "★", "☆", "조회수"]

# 주제 회전 순서(같은 날 고를 때 균형을 맞추는 기준)
TOPIC_ORDER = [
    "이용시간", "쉬는날", "지하철·환승", "출입구·길찾기", "버스",
    "주차", "화장실·편의시설", "물품보관·분실물", "권역·민자역사", "권역·대아중앙",
    "권역·부평역신부평", "품목·업종", "먹거리", "은행·ATM", "병원·의원",
    "영화·문화·주변", "역사·기록", "GTX-B·개발", "상인지원·홈페이지", "외국인·안내",
]


def read_json(p, default):
    if not os.path.exists(p):
        return default
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def write_json(p, obj):
    with open(p, "w", encoding="utf-8") as f:
        f.write(json.dumps(obj, ensure_ascii=False, indent=2) + "\n")


def today_kst():
    return datetime.datetime.now(KST).strftime("%Y-%m-%d")


def valid_date(s):
    try:
        datetime.date.fromisoformat(s)
        return True
    except Exception:
        return False


def norm(s):
    return "".join(str(s).split())


def load():
    ledger = read_json(LEDGER, [])
    res = read_json(RESERVE, {"updated": "", "about": "", "items": []})
    if isinstance(res, list):  # 옛 모양 허용
        res = {"updated": "", "about": "", "items": res}
    return ledger, res


def validate(ledger, reserve_items, verbose=True):
    problems = []
    seen_ids = {}
    seen_texts = {}

    def check_item(it, where):
        iid = str(it.get("id", "")).strip()
        if not iid:
            problems.append("%s: id 없음" % where)
        elif iid in seen_ids:
            problems.append("%s: id 중복 %s (%s 와)" % (where, iid, seen_ids[iid]))
        else:
            seen_ids[iid] = where
        for k in ("topic", "text", "basis"):
            if not str(it.get(k, "")).strip():
                problems.append("%s(%s): %s 비어 있음" % (where, iid, k))
        text = str(it.get("text", "")).strip()
        if len(text) < MIN_LEN:
            problems.append("%s(%s): 글이 너무 짧음 (%d자)" % (where, iid, len(text)))
        if len(text) > MAX_LEN:
            problems.append("%s(%s): 글이 너무 김 (%d자 > %d자)" % (where, iid, len(text), MAX_LEN))
        for w in FORBIDDEN:
            if w in text:
                problems.append("%s(%s): 금지 표현 '%s'" % (where, iid, w))
        if "\n" in text:
            problems.append("%s(%s): 줄바꿈이 들어감" % (where, iid))
        nt = norm(text)
        if nt in seen_texts:
            problems.append("%s(%s): 같은 글이 이미 있음 (%s)" % (where, iid, seen_texts[nt]))
        else:
            seen_texts[nt] = where
        if it.get("topic") and it["topic"] not in TOPIC_ORDER:
            problems.append("%s(%s): 모르는 주제 '%s'" % (where, iid, it["topic"]))

    for it in reserve_items:
        check_item(it, "재고")

    by_date = OrderedDict()
    for it in ledger:
        iid = str(it.get("id", "")).strip()
        d = str(it.get("date", ""))
        if not valid_date(d):
            problems.append("대장(%s): 날짜 형식이 아님 '%s'" % (iid, d))
            continue
        try:
            order = int(it.get("order", 0))
        except Exception:
            order = 0
        if order < 1:
            problems.append("대장(%s): order 없음/잘못됨" % iid)
        by_date.setdefault(d, []).append((order, it))
        check_item(it, "대장 " + d)

    for d, rows in by_date.items():
        day_limit = LEGACY_LIMIT.get(d, MAX_PER_DAY)
        if len(rows) > day_limit:
            problems.append("대장 %s: %d개 (하루 최대 %d개)" % (d, len(rows), day_limit))
        orders = [o for o, _ in rows]
        if len(set(orders)) != len(orders):
            problems.append("대장 %s: order 중복" % d)
        topics = [it.get("topic") for _, it in rows]
        dup = [t for t, c in Counter(topics).items() if c > 1]
        if dup:
            problems.append("대장 %s: 같은 날 같은 주제 %s" % (d, ", ".join(dup)))

    if verbose:
        if problems:
            print("검사 실패 — 아래를 고치세요:")
            for p in problems:
                print("  -", p)
        else:
            days = sorted(by_date)
            last = days[-1] if days else "-"
            print("검사 통과: 발행 %d개 (날짜 %d일, 마지막 %s) · 재고 %d개 (%d일분) · 주제 %d가지"
                  % (len(ledger), len(days), last, len(reserve_items),
                     len(reserve_items) // MAX_PER_DAY,
                     len(set(it.get("topic") for it in reserve_items))))
    return problems


def pick(reserve_items, n, exclude_topics, day_index):
    """재고에서 n개를 고른다. 같은 날 같은 주제가 겹치지 않고 주제별 소모가 고르게 되도록
    남은 수가 많은 주제부터 하나씩 꺼낸다."""
    pool = list(reserve_items)
    picked = []
    used = set(exclude_topics)
    rank = {t: i for i, t in enumerate(TOPIC_ORDER)}
    while len(picked) < n:
        buckets = OrderedDict()
        for i, it in enumerate(pool):
            t = it.get("topic")
            if t in used:
                continue
            buckets.setdefault(t, []).append(i)
        if not buckets:
            break
        most = max(len(v) for v in buckets.values())
        cands = [t for t, v in buckets.items() if len(v) == most]
        cands.sort(key=lambda t: (rank.get(t, 99) - day_index * 3) % len(TOPIC_ORDER))
        t = cands[0]
        idx = buckets[t][0]
        picked.append(pool.pop(idx))
        used.add(t)
    return picked


def cmd_pull(date_s, n, dry):
    ledger, res = load()
    reserve_items = list(res.get("items", []))
    existing = [it for it in ledger if it.get("date") == date_s]
    if not valid_date(date_s):
        print("날짜 형식이 잘못되었습니다:", date_s)
        return 1
    if len(existing) >= n:
        print("이미 %s 날짜로 %d개가 있습니다 — 건너뜀 (재고 %d개, %d일분)"
              % (date_s, len(existing), len(reserve_items), len(reserve_items) // MAX_PER_DAY))
        return 0
    need = n - len(existing)
    dates = sorted(set(it.get("date") for it in ledger))
    day_index = len(dates)
    used_topics = {it.get("topic") for it in existing}
    picked = pick(reserve_items, need, used_topics, day_index)
    if not picked:
        print("재고가 비어 있습니다 — 오늘은 올릴 글이 없습니다.")
        return 3

    picked_ids = {it["id"] for it in picked}
    new_reserve = [it for it in reserve_items if it["id"] not in picked_ids]
    order0 = max([int(it.get("order", 0)) for it in existing] or [0])
    new_ledger = list(ledger)
    for i, it in enumerate(picked, 1):
        new_ledger.append({
            "id": it["id"], "date": date_s, "order": order0 + i,
            "topic": it["topic"], "text": it["text"], "basis": it["basis"],
        })

    problems = validate(new_ledger, new_reserve, verbose=False)
    if problems:
        print("검사 실패 — 발행하지 않았습니다:")
        for p in problems:
            print("  -", p)
        return 1

    if not dry:
        write_json(LEDGER, new_ledger)
        res["items"] = new_reserve
        res["updated"] = today_kst()
        write_json(RESERVE, res)

    head = "미리보기(저장 안 함)" if dry else "한마디 %d개 발행" % len(picked)
    print("%s: %s" % (head, date_s))
    for it in picked:
        print("  %d. [%s] %s" % (order0 + picked.index(it) + 1, it["topic"], it["text"]))
    remain = len(new_reserve)
    if len(picked) < need:
        print("재고 부족: %d개 중 %d개만 올렸습니다. 남은 재고 %d개 (%d일분)"
              % (need, len(picked), remain, remain // MAX_PER_DAY))
    else:
        print("남은 재고: %d개 (%d일분)" % (remain, remain // MAX_PER_DAY))
    return 0


def cmd_status():
    ledger, res = load()
    items = res.get("items", [])
    by_date = Counter(it.get("date") for it in ledger)
    print("발행 대장: %d개, 날짜 %d일" % (len(ledger), len(by_date)))
    for d in sorted(by_date):
        print("  %s: %d개" % (d, by_date[d]))
    tc = Counter(it.get("topic") for it in items)
    print("재고: %d개 (%d일분), 주제 %d가지" % (len(items), len(items) // MAX_PER_DAY, len(tc)))
    for t in TOPIC_ORDER:
        print("  %-14s %d" % (t, tc.get(t, 0)))
    return 0


def main(argv):
    args = list(argv[1:])
    ledger, res = load()
    if "--status" in args:
        return cmd_status()
    if "--check" in args:
        problems = validate(ledger, res.get("items", []))
        return 1 if problems else 0
    if "--pull" in args:
        i = args.index("--pull")
        try:
            n = int(args[i + 1]) if i + 1 < len(args) and not args[i + 1].startswith("--") else MAX_PER_DAY
        except ValueError:
            n = MAX_PER_DAY
        date_s = today_kst()
        if "--date" in args:
            date_s = args[args.index("--date") + 1]
        return cmd_pull(date_s, n, "--dry-run" in args)
    # 기본: 검사 + 현황
    problems = validate(ledger, res.get("items", []))
    if problems:
        return 1
    return cmd_status()


if __name__ == "__main__":
    sys.exit(main(sys.argv))
