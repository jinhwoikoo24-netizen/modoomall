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
      html += '<button class="stcell" type="button" data-name="' + esc(s.name) + '" data-no="' + esc(s.no) +
        '" data-cat="' + esc(s.cat) + '" data-exit="' + esc(s.exit || '') + '">' +
        '<b>' + esc(s.no) + '</b><i>' + esc(s.name) + '</i></button>';
    });
    html += '</div>';
    el.innerHTML = html;
    return true;
  }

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
        noteEl.textContent = '자료 기준일 ' + data.updated + ' · 점포 ' + all.length + '곳';
      }
      function run() {
        if (!all.length) {
          shopsBox.innerHTML = '<div class="empty"><h3>점포 목록 자료를 준비하고 있습니다</h3>' +
            '<p>호수·상호·업종 목록은 부평역 지소에서 확인해 채운 뒤 이 자리에 표시됩니다. ' +
            '급하시면 지소로 전화 주시면 찾아 드립니다.</p></div>';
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
                 (s.cat || '').toLowerCase().indexOf(q) > -1;
        });
        if (countEl) countEl.textContent = hit.length + '곳';
        if (!hit.length) {
          shopsBox.innerHTML = '<div class="empty"><h3>찾으시는 점포가 없습니다</h3><p>다른 이름이나 업종으로 찾아보시거나, 권역을 바꿔 보세요.</p></div>';
          return;
        }
        var html = '<div class="stlist">';
        hit.forEach(function (s) {
          html += '<article class="strow"><div class="strow__no">' + esc(s.no) + '</div>' +
            '<div class="strow__body"><h3>' + esc(s.name) + '</h3>' +
            '<p>' + esc(s.cat) + ' · ' + esc(ZONE_NAMES[s.zone] || s.zone) +
            (s.exit ? ' · ' + esc(s.exit) + '번 출구' : '') + '</p></div></article>';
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
        guideMap.innerHTML = '<div class="empty"><h3>안내도 준비 중</h3><p>지하상가 안내도 사진을 받는 대로 이 자리에 크게 올립니다. 급하시면 지소로 전화 주세요.</p></div>';
        if (guideWhere) guideWhere.textContent = '';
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
        .catch(function () { guideMap.__data = null; showGuide(''); });
    }
  }


  /* ---------- 협찬 업체 정보 ----------
     전화·주소·대표·사업자번호·사진 경로는 data/sponsors.json 한 곳에 있습니다.
     그 값을 고치면 이 페이지에 있는 같은 이름표를 단 자리가 모두 바뀝니다.
     (첫 화면 카드 · 광고·입점의 협찬 목록 · 소개 페이지의 협찬 안내)
     파일을 못 읽으면 HTML에 적어 둔 「(준비 중)」이 그대로 남습니다. */
  var SP_FIELDS = document.querySelectorAll('[data-sponsor-field]');
  if (SP_FIELDS.length) {
    fetch('data/sponsors.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (all) {
        if (!all) return;
        SP_FIELDS.forEach(function (el) {
          var key = el.getAttribute('data-sponsor') || 'ok-interior';
          var d = all[key];
          if (!d) return;
          var f = el.getAttribute('data-sponsor-field');
          if (f === 'tel') {
            el.textContent = d.tel ? d.tel : '(준비 중)';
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
            el.textContent = d.address ? d.address : '(준비 중)';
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
            }
          }
        });
      })
      .catch(function () {});
  }

})();
