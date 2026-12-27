/* 모두몰 — 공통 스크립트 */
(function () {
  'use strict';

  /* ---------- 글씨 크기 (어르신 이용자 배려) ---------- */
  var root = document.documentElement;
  var saved = null;
  try { saved = localStorage.getItem('mm_fontsize'); } catch (e) {}
  if (saved && saved !== 'normal') root.classList.add('fs-' + saved);

  function markButtons() {
    var cur = 'normal';
    if (root.classList.contains('fs-large')) cur = 'large';
    if (root.classList.contains('fs-xlarge')) cur = 'xlarge';
    document.querySelectorAll('[data-fs]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-fs') === cur ? 'true' : 'false');
    });
  }

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-fs]');
    if (b) {
      var v = b.getAttribute('data-fs');
      root.classList.remove('fs-large', 'fs-xlarge');
      if (v !== 'normal') root.classList.add('fs-' + v);
      try { localStorage.setItem('mm_fontsize', v); } catch (e) {}
      markButtons();
      ev.preventDefault();
      return;
    }
    /* 모바일 메뉴 */
    var m = ev.target.closest('[data-menu]');
    if (m) {
      var nav = document.getElementById('mobileNav');
      if (nav) {
        var open = nav.classList.toggle('is-open');
        m.setAttribute('aria-expanded', open ? 'true' : 'false');
      }
    }
  });
  markButtons();

  /* ---------- 연도 ---------- */
  document.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });

  /* ---------- 점포 데이터 (data/stores.json) ----------
     자료가 채워지면 권역별 호수 지도·검색이 자동으로 켜집니다.
     stores.json 형식:
     { "updated":"2026-12-00", "stores":[ {"zone":"bupyeongyeok","no":"16-18","name":"상호","cat":"편의점","exit":"2","dong":"A"} ] }
  ------------------------------------------------------------ */
  var ZONE_NAMES = {
    bupyeongyeok: '부평역',
    sinbupyeong: '신부평',
    jungang: '부평중앙',
    daeah: '부평대아',
    minja: '민자역사'
  };

  function loadStores(cb) {
    if (window.MM_STORES) { cb(window.MM_STORES); return; }
    fetch('data/stores.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { cb(d || null); })
      .catch(function () { cb(null); });
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* 호수 지도: 호수를 칸으로 그립니다. 자료가 없으면 안내만. */
  function renderGrid(el, zoneKey, stores) {
    var list = (stores || []).filter(function (s) { return !zoneKey || s.zone === zoneKey; });
    if (!list.length) { el.innerHTML = ''; return false; }
    var html = '<div class="stgrid">';
    list.forEach(function (s) {
      var cellHref = s.anchor ? ('index.html#' + s.anchor) : '';
      html += '<button class="stcell" type="button" data-name="' + esc(s.name) + '" data-no="' + esc(s.no || '') +
        '" data-cat="' + esc(s.cat || '') + '" data-exit="' + esc(s.exit || '') + '"' +
        (cellHref ? ' data-href="' + esc(cellHref) + '"' : '') + '>' +
        '<b>' + esc(s.no || s.name) + '</b><i>' + esc(s.name) + '</i></button>';
    });
    html += '</div>';
    el.innerHTML = html;
    return true;
  }

  /* 호수 지도 칸을 누르면 첫 화면의 그 가게 카드(#hp-...)로 간다 */
  document.addEventListener('click', function (ev) {
    var c = ev.target.closest ? ev.target.closest('.stcell[data-href]') : null;
    if (c) location.href = c.getAttribute('data-href');
  });

  /* 검색·필터 (점포 찾기 페이지) */
  var shopsBox = document.getElementById('shopResults');
  if (shopsBox) {
    var state = { q: '', zone: '', cat: '' };
    var zoneChips = document.querySelectorAll('[data-zone-filter]');
    var catChips = document.querySelectorAll('[data-cat-filter]');
    var input = document.getElementById('shopQuery');

    loadStores(function (data) {
      var all = (data && data.stores) || [];
      var countEl = document.getElementById('shopCount');
      var noteEl = document.getElementById('shopDataNote');
      if (noteEl && data && data.updated) {
        noteEl.textContent = '· 자료 기준일 ' + data.updated + ' · 점포 ' + all.length + '곳';
      }
      function run() {
        if (!all.length) {
          /* 2026-12-24: '자료를 준비하고 있습니다' 같은 빈 안내 문구 대신 지금 바로 쓸 수 있는 길을 적는다. */
          shopsBox.innerHTML = '<div class="empty"><h3>가게 호수·상호 목록은 홈페이지에 아직 다 싣지 못했습니다</h3>' +
            '<p>지금은 <a href="#guide" style="text-decoration:underline">지하상가 안내도</a>에서 권역과 층을 살펴보시거나, ' +
            '<a href="zones.html" style="text-decoration:underline">5권역 안내</a>에서 상가별 소개를 보세요. ' +
            '찾으시는 가게 이름이나 호수를 알려 주시면 지소(<a href="tel:+821084486201" style="text-decoration:underline">010-8448-6201</a>)에서 찾아 드립니다.</p></div>';
          if (countEl) countEl.textContent = '';
          return;
        }
        var q = state.q.trim().toLowerCase();
        var hit = all.filter(function (s) {
          if (state.zone && s.zone !== state.zone) return false;
          if (state.cat && s.cat !== state.cat) return false;
          if (!q) return true;
          return (s.name || '').toLowerCase().indexOf(q) > -1 ||
                 (s.no || '').toLowerCase().indexOf(q) > -1 ||
                 (s.cat || '').toLowerCase().indexOf(q) > -1 ||
                 (s.where || '').toLowerCase().indexOf(q) > -1 ||
                 (s.desc || '').toLowerCase().indexOf(q) > -1;
        });
        if (countEl) countEl.textContent = (q ? '「' + state.q.trim() + '」 ' : '') + hit.length + '곳';
        if (!hit.length) {
          shopsBox.innerHTML = '<div class="empty"><h3>찾으시는 점포가 없습니다</h3>' +
            '<p>다른 이름이나 업종으로 찾아보시거나, 권역을 바꿔 보세요. 찾으시는 가게 이름이나 호수를 알려 주시면 지소(<a href="tel:+821084486201" style="text-decoration:underline">010-8448-6201</a>)에서 찾아 드립니다.</p></div>';
          return;
        }
        var html = '<div class="stlist">';
        hit.forEach(function (s) {
          var href = s.anchor ? ('index.html#' + s.anchor) : 'index.html#hpsec';
          var zoneName = ZONE_NAMES[s.zone] || s.zone || '';
          var meta = [s.cat, zoneName, s.where].filter(Boolean).join(' · ');
          var tags = (s.sponsor ? '<span class="strow__tag strow__tag--sponsor">협찬</span>' : '') +
            (s.video ? '<span class="strow__tag strow__tag--video">▶ 소개 영상</span>' : '');
          var sub = [];
          if (s.hours) sub.push('영업·휴무 ' + s.hours);
          if (s.tel) sub.push('전화 ' + s.tel + (s.tel2 ? ' · ' + s.tel2 : ''));
          html += '<a class="strow" href="' + esc(href) + '">' +
            '<div class="strow__no">' + esc(s.no || '안내') + (s.floor ? '<small>' + esc(s.floor) + '</small>' : '') + '</div>' +
            '<div class="strow__body"><h3>' + esc(s.name) + tags + '</h3>' +
            '<p class="strow__meta">' + esc(meta) + (s.exit ? ' · ' + esc(s.exit) + '번 출구 가까움' : '') + '</p>' +
            (s.desc ? '<p class="strow__desc">' + esc(s.desc) + '</p>' : '') +
            (sub.length ? '<p class="strow__sub">' + esc(sub.join(' · ')) + '</p>' : '') +
            '</div><span class="strow__go">가게 소개 보기</span></a>';
        });
        html += '</div>';
        shopsBox.innerHTML = html;
      }
      if (input) input.addEventListener('input', function () { state.q = input.value; run(); });
      var qp = '';
      try { qp = new URLSearchParams(location.search).get('q') || ''; } catch (e) {}
      if (input && qp) { input.value = qp; state.q = qp; }
      zoneChips.forEach(function (c) {
        c.addEventListener('click', function () {
          state.zone = c.getAttribute('data-zone-filter');
          zoneChips.forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
          c.setAttribute('aria-pressed', 'true');
          run();
          document.dispatchEvent(new CustomEvent('mm:zone', { detail: state.zone }));
        });
      });
      catChips.forEach(function (c) {
        c.addEventListener('click', function () {
          var v = c.getAttribute('data-cat-filter');
          state.cat = (state.cat === v) ? '' : v;
          catChips.forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
          if (state.cat) c.setAttribute('aria-pressed', 'true');
          run();
        });
      });
      run();
    });
  }

  /* 지도 위 점포 칸 (권역 페이지) */
  document.querySelectorAll('[data-store-grid]').forEach(function (box) {
    loadStores(function (data) {
      var ok = renderGrid(box, box.getAttribute('data-store-grid'), (data && data.stores) || []);
      if (ok) {
        var wrap = box.closest('.maptile');
        if (wrap) wrap.classList.add('has-data');
      }
    });
  });

  /* ---------- 지하상가 안내도 (data/guide-images.json) ----------
     zones: { 권역키: 설명 }  map: { src, large, title }
     사진을 바꾸려면 assets/guide/ 에 넣고 JSON의 경로만 고치면 됩니다.
  ------------------------------------------------------------ */
  var guideMap = document.getElementById('guideMap');
  if (guideMap) {
    var guideChips = document.querySelectorAll('[data-guide-zone]');
    var guideWhere = document.getElementById('guideWhere');
    var guideKey = '';

    function enc(path) {
      try { return encodeURI(path); } catch (e) { return path; }
    }

    function guideData() {
      return window.MM_GUIDE || guideMap.__data || null;
    }

    function buildLightbox(src, title) {
      var box = document.getElementById('lightbox');
      if (!box) {
        box = document.createElement('div');
        box.id = 'lightbox';
        box.className = 'lightbox';
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-modal', 'true');
        box.setAttribute('aria-label', '안내도 크게 보기');
        box.innerHTML =
          '<div class="lightbox__bar">' +
          '<button type="button" class="lightbox__btn" data-lb-zoom>확대</button>' +
          '<a class="lightbox__btn" data-lb-open target="_blank" rel="noopener">새 창에서 보기</a>' +
          '<button type="button" class="lightbox__btn lightbox__btn--close" data-lb-close>닫기 ✕</button>' +
          '</div><div class="lightbox__scroll"><img alt=""></div>';
        document.body.appendChild(box);
      }
      var img = box.querySelector('img');
      img.src = enc(src);
      img.alt = title || '부평지하상가도';
      box.querySelector('[data-lb-open]').href = enc(src);
      return box;
    }

    function openLightbox(src, title) {
      var box = buildLightbox(src, title);
      box.hidden = false;
      document.documentElement.style.overflow = 'hidden';
      var closeBtn = box.querySelector('[data-lb-close]');
      if (closeBtn) closeBtn.focus();
    }

    function closeLightbox() {
      var box = document.getElementById('lightbox');
      if (!box || box.hidden) return;
      box.hidden = true;
      var img = box.querySelector('img');
      if (img) img.classList.remove('is-zoomed');
      var zb = box.querySelector('[data-lb-zoom]');
      if (zb) zb.textContent = '확대';
      document.documentElement.style.overflow = '';
    }

    document.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-lb-close]')) { closeLightbox(); return; }
      var zb = ev.target.closest('[data-lb-zoom]');
      if (zb) {
        var im = document.querySelector('#lightbox img');
        if (im) {
          var on = im.classList.toggle('is-zoomed');
          zb.textContent = on ? '원래 크기' : '확대';
        }
        return;
      }
      if (ev.target.id === 'lightbox' || ev.target.classList.contains('lightbox__scroll')) closeLightbox();
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') closeLightbox();
    });

    function paintGuide(name) {
      var d = guideData();
      var map = d && d.map;
      var src = map && map.src;
      if (!src) {
        /* 2026-12-24: 화면에 '안내도 준비 중' 같은 빈 안내 문구를 남기지 않는다.
           shops.html에 적어 둔 전체 안내도 그림을 그대로 둔다. */
        return;
      }
      var where = (d.zones && (d.zones[name] || d.zones[''])) || '';
      if (guideWhere) guideWhere.textContent = where;
      guideMap.innerHTML =
        '<button type="button" class="guidemap__open" aria-label="안내도 크게 보기">' +
        '<img class="guidemap__img" src="' + enc(src) + '" alt="부평지하상가도' +
        (name ? ' — ' + esc(ZONE_NAMES[name] || '') : '') + '" loading="lazy">' +
        '<span class="guidemap__zoom"><span aria-hidden="true">⤢</span> 확대해서 보기</span>' +
        '</button>';
    }

    function showGuide(key) {
      guideKey = key || '';
      guideChips.forEach(function (c) {
        c.setAttribute('aria-pressed', c.getAttribute('data-guide-zone') === guideKey ? 'true' : 'false');
      });
      paintGuide(guideKey);
    }

    guideChips.forEach(function (c) {
      c.addEventListener('click', function () { showGuide(c.getAttribute('data-guide-zone')); });
    });

    guideMap.addEventListener('click', function (ev) {
      if (!ev.target.closest('.guidemap__open')) return;
      var d = guideData();
      var map = (d && d.map) || {};
      openLightbox(map.large || map.src, map.title);
    });

    document.addEventListener('mm:zone', function (ev) {
      if (document.getElementById('guideMap')) showGuide(ev.detail || '');
    });

    if (window.MM_GUIDE) {
      guideMap.__data = window.MM_GUIDE;
      var q0 = '';
      try { q0 = new URLSearchParams(location.search).get('zone') || ''; } catch (e) {}
      showGuide(q0);
    } else {
      fetch('data/guide-images.json', { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          guideMap.__data = d || null;
          var q = '';
          try { q = new URLSearchParams(location.search).get('zone') || ''; } catch (e) {}
          showGuide(q);
          if (q) {
            var g = document.getElementById('guide');
            if (g && g.scrollIntoView) g.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        })
        .catch(function () {
          /* 파일을 못 읽으면 shops.html에 적어 둔 전체 안내도 그림을 그대로 두고,
             누를 곳 없는 권역 단추는 숨긴다. */
          guideMap.__data = null;
          var gc = document.getElementById('guideChips');
          if (gc) gc.hidden = true;
        });
    }
  }


  /* ---------- 협찬 업체 정보 ----------
     전화·주소·대표·사업자번호·사진 경로는 data/sponsors.json 한 곳에 있습니다.
     그 값을 고치면 이 페이지에 있는 같은 이름표를 단 자리가 모두 바뀝니다.
     (첫 화면 카드 · 광고·입점의 협찬 목록 · 소개 페이지의 협찬 안내)
     2026-12-24: HTML에도 실제 값을 적어 두었고, 파일을 못 읽으면 「(준비 중)」 같은
     자리표시 글자가 남지 않게 지운다(noSponsorData). 잘못된 표기가 보이는 것보다
     전화·주소가 HTML 값 그대로 보이는 편이 낫다. */
  var SP_FIELDS = document.querySelectorAll('[data-sponsor-field]');
  if (SP_FIELDS.length) {
    var noSponsorData = function () {
      SP_FIELDS.forEach(function (el) {
        var f = el.getAttribute('data-sponsor-field');
        var t = (el.textContent || '').trim();
        if (/^\(?\s*준비\s*중\s*\)?$/.test(t) || /준비\s*중$/.test(t)) el.textContent = '—';
        if (f === 'photoNote') el.style.display = 'none';
        if (f === 'action' && !el.getAttribute('href')) el.style.display = 'none';
      });
      var act = document.querySelectorAll('.hp__more--off[data-sponsor-field="action"]');
      act.forEach(function (el) { el.style.display = 'none'; });
    };
    fetch('data/sponsors.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (all) {
        if (!all) { noSponsorData(); return; }
        SP_FIELDS.forEach(function (el) {
          var key = el.getAttribute('data-sponsor') || 'ok-interior';
          var d = all[key];
          if (!d) return;
          var f = el.getAttribute('data-sponsor-field');
          if (f === 'tel') {
            el.textContent = d.tel ? d.tel : '—';
            if (d.tel) {
              var t = document.createElement('a');
              t.href = 'tel:' + d.tel.replace(/[^0-9+]/g, '');
              t.className = el.className;
              t.setAttribute('data-sponsor', key);
              t.setAttribute('data-sponsor-field', 'tel');
              t.textContent = d.tel;
              el.parentNode.replaceChild(t, el);
            }
          } else if (f === 'address') {
            el.textContent = d.address ? d.address : '—';
          } else if (f === 'ceo') {
            el.textContent = d.ceo ? d.ceo : '—';
          } else if (f === 'bizNo') {
            el.textContent = d.bizNo ? d.bizNo : '—';
          } else if (f === 'photo') {
            if (d.photo) {
              el.src = d.photo;
              if (d.photoAlt) el.alt = d.photoAlt;
            }
          } else if (f === 'photoNote') {
            if (d.photoIsExample === false) el.style.display = 'none';
          } else if (f === 'action') {
            if (d.tel) {
              var a = document.createElement('a');
              a.className = 'hp__more';
              a.href = 'tel:' + d.tel.replace(/[^0-9+]/g, '');
              a.innerHTML = '전화 걸기 <i aria-hidden="true">→</i>';
              el.parentNode.replaceChild(a, el);
            } else {
              el.style.display = 'none';
            }
          }
        });
      })
      .catch(function () { noSponsorData(); });
  }

  /* ---------- 지금 영업 중 (권역 공통 영업시간·격주 화요일 휴무 기준) ----------
     2026-12-24 개편 1차. 점포마다 영업시간이 달라 권역 단위로만 표시한다.
     · 다섯 권역 모두 10:00~22:00 — 인천시설공단 「이용시간 및 휴무일 안내」
     · 부평역·신부평: 매월 1·3번째 화요일 / 부평중앙·부평대아·민자역사: 2·4번째 화요일
     · 5번째 화요일은 공개 자료에 규칙이 없어 '확인 필요'로 적는다(2026-12-29 등).
     근거: 모두몰 「5주째 화요일이 있는 달」(story-fifth-tuesday-2027.html)·「이용 시간과 쉬는 날」
  ---------------------------------------------------------------------------- */
  var ZONE_SCHED = {
    '민자역사 상점가': { key: 'minja', name: '민자역사', odd: false, phone: '032-515-0151' },
    '부평대아지하도상가': { key: 'daeah', name: '부평대아', odd: false, phone: '032-456-5575' },
    '부평중앙지하도상가': { key: 'jungang', name: '부평중앙', odd: false, phone: '032-456-5568' },
    '부평역지하도상가': { key: 'bupyeongyeok', name: '부평역', odd: true, phone: '032-523-9991' },
    '신부평지하도상가': { key: 'sinbupyeong', name: '신부평', odd: true, phone: '032-527-0460' }
  };
  var ZONE_BY_KEY = {};
  Object.keys(ZONE_SCHED).forEach(function (k) { ZONE_BY_KEY[ZONE_SCHED[k].key] = ZONE_SCHED[k]; });
  var OPEN_H = 10, CLOSE_H = 22;

  function kstNow() {
    var now = new Date();
    return new Date(now.getTime() + now.getTimezoneOffset() * 60000 + 9 * 3600000);
  }
  function zoneStatus(info, d) {
    var mins = d.getHours() * 60 + d.getMinutes();
    var isOpen = mins >= OPEN_H * 60 && mins < CLOSE_H * 60;
    var day = d.getDay();
    var nth = day === 2 ? Math.ceil(d.getDate() / 7) : 0;
    var closedToday = false, unknown = false;
    if (day === 2) {
      if (nth >= 5) unknown = true;
      else closedToday = info.odd ? (nth % 2 === 1) : (nth % 2 === 0);
    }
    if (unknown) {
      return { cls: 'unknown', text: '5번째 화요일 · 확인 필요',
        line: '쉬는 날 규칙이 1·3주·2·4주 화요일뿐이라 오늘(5번째 화요일) 영업 여부는 공개 자료에 없습니다. 관리사무실 ' + info.phone + '에 확인해 주세요.' };
    }
    if (closedToday) {
      return { cls: 'closed', text: '오늘 휴무',
        line: info.name + '은(는) 매월 ' + (info.odd ? '1·3' : '2·4') + '주 화요일이 쉬는 날입니다. 화요일 10:00~22:00 기준.' };
    }
    if (isOpen) {
      return { cls: 'open', text: '지금 영업 중',
        line: '권역 공통 영업시간 10:00~22:00 기준입니다. 점포마다 다를 수 있습니다.' };
    }
    return { cls: 'wait', text: mins < OPEN_H * 60 ? '10:00에 엽니다' : '지금은 영업 시간이 아닙니다',
      line: '권역 공통 영업시간 10:00~22:00 기준입니다. 점포마다 다를 수 있습니다.' };
  }
  function nowBadgeHtml(st) {
    return '<span class="nowbadge nowbadge--' + st.cls + '" data-mm-now="1" title="' + esc(st.line) + '">' + esc(st.text) + '</span>';
  }
  function paintZoneStatus() {
    var d = kstNow();
    document.querySelectorAll('[data-mm-now]').forEach(function (el) { if (el.parentNode) el.parentNode.removeChild(el); });
    document.querySelectorAll('[data-zone-now]').forEach(function (box) {
      var info = ZONE_BY_KEY[box.getAttribute('data-zone-now')];
      if (!info) return;
      var st = zoneStatus(info, d);
      box.innerHTML = nowBadgeHtml(st) + '<span class="nowline" data-mm-now="1">' + esc(st.line) + '</span>';
    });
    document.querySelectorAll('.dircard').forEach(function (card) {
      var z = card.querySelector('.dircard__zone');
      if (!z) return;
      var info = ZONE_SCHED[z.textContent.replace(/\s+/g, ' ').trim()];
      if (!info) return;
      var st = zoneStatus(info, d);
      z.insertAdjacentHTML('afterend', nowBadgeHtml(st));
    });
    document.querySelectorAll('.dirsec__lead').forEach(function (lead) {
      if (lead.querySelector('.dirsec__nownote')) return;
      var n = document.createElement('span');
      n.className = 'dirsec__nownote';
      n.textContent = '「지금 영업 중」 표시는 다섯 권역 공통 영업시간(10:00~22:00)과 격주 화요일 휴무만 따진 것입니다. 점포마다 영업시간이 다를 수 있습니다.';
      lead.appendChild(n);
    });
  }
  if (document.querySelector('.dircard') || document.querySelector('[data-zone-now]')) {
    paintZoneStatus();
    setInterval(paintZoneStatus, 60000);
  }

  /* ---------- 첫 화면 상단 '오늘 영업/휴무' 배지 (2026-12-24 개편 2차) ----------
     위 권역 공통 영업시간(10:00~22:00)·격주 화요일 휴무 계산을 그대로 씁니다.
       · 화요일이 아니면: 지금 시각에 따라 '오늘 전 권역 영업 중' / '10:00에 엽니다' / '오늘 영업 종료'
       · 1·3주 화요일: 부평역·신부평 휴무 / 2·4주 화요일: 부평중앙·부평대아·민자역사 휴무
       · 5번째 화요일: 공개 자료에 규칙이 없어 '확인 필요'
  ---------------------------------------------------------------------------- */
  function todaySummary(d) {
    var keys = ['minja', 'daeah', 'jungang', 'bupyeongyeok', 'sinbupyeong'];
    var infos = keys.map(function (k) { return ZONE_BY_KEY[k]; });
    var day = d.getDay();
    var nth = day === 2 ? Math.ceil(d.getDate() / 7) : 0;
    var mins = d.getHours() * 60 + d.getMinutes();
    var openNow = mins >= OPEN_H * 60 && mins < CLOSE_H * 60;
    if (day === 2 && nth >= 5) {
      return { cls: 'unknown', text: '오늘은 5번째 화요일 · 영업 여부 확인 필요', txt: '방문 전 관리사무실에 확인하세요',
        line: '쉬는 날 규칙이 1·3주·2·4주 화요일뿐이라 5번째 화요일 영업 여부는 공개 자료에 없습니다. 권역 관리사무실에 확인해 주세요.' };
    }
    var closedZones = [], openZones = [];
    infos.forEach(function (info) {
      var closed = false;
      if (day === 2) closed = info.odd ? (nth % 2 === 1) : (nth % 2 === 0);
      (closed ? closedZones : openZones).push(info);
    });
    if (closedZones.length) {
      var cn = closedZones.map(function (i) { return i.name; }).join('·');
      var on = openZones.map(function (i) { return i.name; }).join('·');
      var tail = openNow ? (on + ' 지금 영업 중(10:00~22:00)') : (on + ' 10:00~22:00 영업');
      return { cls: 'closed', text: '오늘 휴무 권역: ' + cn, txt: tail,
        line: closedZones.map(function (i) { return i.name + ' 매월 ' + (i.odd ? '1·3' : '2·4') + '주 화요일 휴무'; }).join(' · ') + ' · 권역 공통 기준이며 점포마다 다를 수 있습니다.' };
    }
    if (openNow) {
      return { cls: 'open', text: '오늘 전 권역 영업 중', txt: '10:00~22:00',
        line: '다섯 권역 공통 영업시간 10:00~22:00 · 오늘은 휴무 권역이 없습니다. 점포마다 영업시간이 다를 수 있습니다.' };
    }
    if (mins < OPEN_H * 60) {
      return { cls: 'wait', text: '오늘 전 권역 영업 · 10:00에 엽니다', txt: '10:00~22:00',
        line: '다섯 권역 공통 영업시간 10:00~22:00 기준입니다. 점포마다 다를 수 있습니다.' };
    }
    return { cls: 'wait', text: '오늘 영업 종료 · 내일 10:00에 엽니다', txt: '10:00~22:00',
      line: '다섯 권역 공통 영업시간 10:00~22:00 기준입니다. 점포마다 다를 수 있습니다.' };
  }
  function paintTodaySummary() {
    var box = document.querySelector('[data-today-status]');
    if (!box) return;
    var st = todaySummary(kstNow());
    box.innerHTML = '<span class="nowbadge nowbadge--' + st.cls + '" title="' + esc(st.line) + '">' + esc(st.text) + '</span>' +
      '<span class="todayline__txt">' + esc(st.txt) + '</span>';
  }
  if (document.querySelector('[data-today-status]')) {
    paintTodaySummary();
    setInterval(paintTodaySummary, 60000);
  }

  /* ---------- 상단 메뉴 '더보기' 접기: 바깥을 누르거나 Esc ---------- */
  document.addEventListener('click', function (ev) {
    document.querySelectorAll('details.navmore[open]').forEach(function (d) {
      if (!d.contains(ev.target)) d.open = false;
    });
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') {
      document.querySelectorAll('details.navmore[open]').forEach(function (d) { d.open = false; });
    }
  });

  /* ---------- 「여기 가 보세요」 업종 거르기 · 접기/펼치기 (첫 화면) ----------
     2026-12-24 형제님 지시 — 처음에는 가게 카드 목록(#hpPanel)을 접어 둔다.
       · 업종 한 줄 띠 배너(a.hpstrip)를 누르면 그 업종 카드만 펼쳐 보인다.
       · 「전체 보기」 탭은 모두 펼치고, 「접기(홈으로)」는 다시 접고 홈 맨 위로.
       · #vteaser 타일이나 #hp-... 해시로 들어오면 그 가게 업종을 펼쳐 그 카드로 스크롤.
     묶음 제목(h4.hpgroup)과 그 뒤에 오는 가게 카드(article.hp)를 짝지어 숨기고 보인다.
     카드 HTML은 그대로 두고 hidden 속성만 바꾼다(검색·해시 링크 유지). */
  var hpGrid = document.querySelector('.hpgrid');
  var hpFilter = document.getElementById('hpFilter');
  var hpSec = document.getElementById('hpsec');
  var hpPanel = document.getElementById('hpPanel');
  var hpClosed = document.getElementById('hpsecClosed');
  if (hpGrid && hpFilter && hpPanel) {
    var hpGroups = {};
    var hpOrder = [];
    (function () {
      var cur = null;
      Array.prototype.forEach.call(hpGrid.children, function (el) {
        if (el.tagName === 'H4' && el.classList.contains('hpgroup')) {
          cur = el.getAttribute('data-hpcat') || ('g' + hpOrder.length);
          if (!el.id) el.id = 'cat-' + cur;
          el.setAttribute('data-hpcat', cur);
          hpGroups[cur] = { head: el, cards: [], label: el.textContent.trim() };
          hpOrder.push(cur);
        } else if (cur && el.classList.contains('hp')) {
          el.setAttribute('data-hpcat', cur);
          hpGroups[cur].cards.push(el);
        }
      });
    })();
    var hpButtons = hpFilter.querySelectorAll('[data-hpfilter]');
    var hpNote = document.getElementById('hpFilterNote');
    var hpAllBtn = hpSec ? hpSec.querySelector('[data-hpaction="open-all"]') : null;
    var hpIsOpen = false;
    var hpKey = '';

    function hpGroupOf(el) {
      var k = el && el.getAttribute ? el.getAttribute('data-hpcat') : '';
      return (k && hpGroups[k]) ? k : '';
    }

    function hpPaint(key) {
      Object.keys(hpGroups).forEach(function (k) {
        var show = !key || key === k;
        hpGroups[k].head.hidden = !show;
        hpGroups[k].cards.forEach(function (c) { c.hidden = !show; });
      });
      hpButtons.forEach(function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-hpfilter') === (key || 'all') ? 'true' : 'false');
      });
      document.querySelectorAll('a.hpstrip[data-hpfilter]').forEach(function (a) {
        a.setAttribute('aria-pressed', a.getAttribute('data-hpfilter') === key ? 'true' : 'false');
      });
      if (hpNote) {
        if (key && hpGroups[key]) {
          hpNote.textContent = '「' + hpGroups[key].label + '」 가게 ' + hpGroups[key].cards.length + '곳만 보고 있습니다. 「전체 보기」로 모두 보거나 「접기(홈으로)」로 접을 수 있습니다.';
        } else {
          hpNote.textContent = '전체 가게를 보고 있습니다. 업종 탭을 누르면 그 업종만 모아 봅니다. 「접기(홈으로)」를 누르면 처음 화면으로 돌아갑니다.';
        }
      }
    }

    function hpOpen(key, opts) {
      opts = opts || {};
      hpIsOpen = true;
      hpKey = key || '';
      hpPanel.hidden = false;
      if (hpClosed) hpClosed.hidden = true;
      if (hpSec) hpSec.classList.add('hpsec--open');
      hpPaint(hpKey);
      if (opts.card && opts.card.scrollIntoView) {
        opts.card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (opts.toSection && hpSec && hpSec.scrollIntoView) {
        hpSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    function hpClose() {
      hpIsOpen = false;
      hpKey = '';
      hpPanel.hidden = true;
      if (hpClosed) hpClosed.hidden = false;
      if (hpSec) hpSec.classList.remove('hpsec--open');
      hpPaint('');
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
    }

    function hpSetHash(h) {
      try { history.replaceState(null, '', h); } catch (e) {}
    }

    /* 해시(#cat-업종 · #hp-가게 · #hpsec)에 맞춰 펼친다. 펼칠 것이 없으면 false */
    function hpFromHash(doScroll) {
      var h = '';
      try { h = (location.hash || '').replace(/^#/, ''); } catch (e) {}
      if (!h) return false;
      if (h === 'hpsec') {
        hpOpen('', { toSection: !!doScroll });
        return true;
      }
      if (h.indexOf('cat-') === 0 && hpGroups[h.slice(4)]) {
        hpOpen(h.slice(4), { toSection: !!doScroll });
        return true;
      }
      var el = document.getElementById(h);
      if (el && el.classList && el.classList.contains('hp') && hpGrid.contains(el)) {
        var k = hpGroupOf(el);
        if (k) {
          hpOpen(k, { card: el });
          return true;
        }
      }
      return false;
    }

    hpButtons.forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-hpfilter');
        var key = k === 'all' ? '' : k;
        hpOpen(key, {});
        hpSetHash(key ? '#cat-' + key : '#hpsec');
      });
    });
    document.querySelectorAll('a.hpstrip[data-hpfilter]').forEach(function (a) {
      a.addEventListener('click', function (ev) {
        var key = a.getAttribute('data-hpfilter');
        ev.preventDefault();
        hpOpen(key, { toSection: true });
        hpSetHash('#cat-' + key);
      });
    });
    var hpCloseBtn = hpFilter.querySelector('[data-hpaction="close"]');
    if (hpCloseBtn) hpCloseBtn.addEventListener('click', hpClose);
    if (hpAllBtn) hpAllBtn.addEventListener('click', function () {
      hpOpen('', { toSection: true });
      hpSetHash('#hpsec');
    });
    /* #vteaser 타일 등 #hp-... 해시 링크 — 기본 점프 대신 업종을 펼치고 그 카드로 */
    document.addEventListener('click', function (ev) {
      var a = ev.target.closest ? ev.target.closest('a[href^="#hp-"]') : null;
      if (!a) return;
      var id = a.getAttribute('href').slice(1);
      var el = document.getElementById(id);
      if (!el || !hpGrid.contains(el)) return;
      var k = hpGroupOf(el);
      if (!k) return;
      ev.preventDefault();
      hpOpen(k, { card: el });
      hpSetHash('#' + id);
    });
    window.addEventListener('hashchange', function () { hpFromHash(true); });

    /* 처음 화면: 해시가 있으면 그 업종/가게를 펼치고, 없으면 접힌 채 둔다 */
    if (!hpFromHash(true)) {
      hpPanel.hidden = true;
      if (hpClosed) hpClosed.hidden = false;
      hpPaint('');
    }
  }

})();

/* 2026-12-27 — 연말·겨울 시즌 효과(눈 내리는 효과 · 연말 BGM 버튼 · 연말 인사)를 모든 페이지에 붙인다.
   효과 본체는 assets/js/season-winter.js 에 있고, 그 파일 맨 위의 SEASON_ENABLED(false) /
   SEASON_END(자동 종료일) 만 바꾸면 켜고 끌 수 있다. 아래 로더를 지우면 모든 페이지에서 빠진다. */
(function () {
  if (document.getElementById('season-winter-js')) return;
  var s = document.createElement('script');
  s.id = 'season-winter-js';
  s.src = 'assets/js/season-winter.js?v=20261227b';
  s.async = true;
  (document.head || document.documentElement).appendChild(s);
})();
