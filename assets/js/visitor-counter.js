/* 모두몰 — 방문자 수 배지 (첫 화면 앞쪽 + 오른쪽 아래, 2026-12-21 개편)
   - 정적 GitHub Pages 사이트라 서버 카운터가 없어서 무료 카운터 abacus(jasoncameron.dev)를 씁니다.
   - 누적(total) · 오늘(d-YYYY-MM-DD, 한국 날짜 기준) 두 값을 읽어, 이 스크립트를 단 모든
     방문자 수 자리(.visitcounter, #visitcounter 포함)에 한꺼번에 채워 넣습니다.
   - 한 세션(sessionStorage) 안에서는 처음 한 번만 /hit 로 세고, 새로고침은 /get 으로 값만 읽습니다.
   - 값이 늦거나 한 번 실패해도 자리가 사라지지 않게:
       · 처음에는 '방문자 수' 라벨이 보이고, 숫자가 오면 그때 바꿔 넣습니다.
       · 지난번에 성공한 값은 localStorage 에 남겨 두었다가 바로 보여 줍니다.
       · 실패하면 1.5초 뒤 한 번 더, 세지 않고(/get) 다시 읽어 봅니다.
   - 각 자리 모양:
       <span class="visitcounter" data-visitcounter> ... <b class="visitcounter__today"></b> ... <b class="visitcounter__all"></b> ... </span>
     (오늘/전체 두 칸이 있으면 따로, 없으면 .visitcounter__text 한 곳에 '오늘 N명 · 전체 M명'으로 들어갑니다.)
*/
(function () {
  'use strict';

  var els = [];
  var all = document.querySelectorAll('#visitcounter, .visitcounter');
  for (var i = 0; i < all.length; i++) {
    if (all[i].querySelector('.visitcounter__text')) els.push(all[i]);
  }
  if (!els.length) return;

  var BASE = 'https://abacus.jasoncameron.dev';
  var NS = 'modoomall';
  var FLAG = 'modoomall_visit_counted';
  var CACHE = 'modoomall_vc_cache_v1';
  var TIMEOUT = 8000;

  /* 한국 날짜(Asia/Seoul) YYYY-MM-DD */
  function kstDate() {
    try {
      var parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit'
      }).formatToParts(new Date());
      var y = '', m = '', d = '';
      for (var i = 0; i < parts.length; i++) {
        if (parts[i].type === 'year') y = parts[i].value;
        else if (parts[i].type === 'month') m = parts[i].value;
        else if (parts[i].type === 'day') d = parts[i].value;
      }
      if (y && m && d) return y + '-' + m + '-' + d;
    } catch (e) {}
    var t = new Date(Date.now() + 9 * 3600 * 1000);
    var mm = String(t.getUTCMonth() + 1).replace(/^(\d)$/, '0$1');
    var dd = String(t.getUTCDate()).replace(/^(\d)$/, '0$1');
    return t.getUTCFullYear() + '-' + mm + '-' + dd;
  }

  var memCounted = false;
  function alreadyCounted() {
    try { return sessionStorage.getItem(FLAG) === '1'; } catch (e) { return memCounted; }
  }
  function markCounted() {
    memCounted = true;
    try { sessionStorage.setItem(FLAG, '1'); } catch (e) {}
  }

  var todayKey = 'd-' + kstDate();

  function readCache() {
    try {
      var c = JSON.parse(localStorage.getItem(CACHE) || 'null');
      if (c && c.date === kstDate()) return c;
    } catch (e) {}
    return null;
  }
  function writeCache(today, total) {
    try {
      localStorage.setItem(CACHE, JSON.stringify({ date: kstDate(), today: today, total: total }));
    } catch (e) {}
  }

  function fmt(n) {
    try { return Math.floor(n).toLocaleString('ko-KR'); } catch (e) { return String(Math.floor(n)); }
  }

  function renderOne(el, today, total) {
    var textEl = el.querySelector('.visitcounter__text');
    var todayEl = el.querySelector('.visitcounter__today');
    var allEl = el.querySelector('.visitcounter__all');
    var dotEl = el.querySelector('.visitcounter__dot');
    var fallbackEl = el.querySelector('.visitcounter__fallback');

    if (todayEl && allEl) {
      todayEl.textContent = today !== null ? '오늘 ' + fmt(today) + '명' : '';
      allEl.textContent = total !== null ? '전체 ' + fmt(total) + '명' : '';
      if (dotEl) dotEl.hidden = !(today !== null && total !== null);
    } else {
      var bits = [];
      if (today !== null) bits.push('오늘 ' + fmt(today) + '명');
      if (total !== null) bits.push('전체 ' + fmt(total) + '명');
      textEl.textContent = bits.join(' · ');
    }
    if (today !== null || total !== null) {
      if (fallbackEl) fallbackEl.hidden = true;
      el.setAttribute('data-loaded', '1');
    }
    el.hidden = false;
    el.setAttribute('data-today', today !== null ? '1' : '0');
    el.setAttribute('data-total', total !== null ? '1' : '0');
  }

  function render(today, total) {
    for (var i = 0; i < els.length; i++) renderOne(els[i], today, total);
  }

  /* 값 하나를 읽거나(세지 않음) 올립니다(셈). 실패하면 reject. */
  function request(key, hit) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, TIMEOUT) : null;
    var url = BASE + (hit ? '/hit/' : '/get/') + NS + '/' + encodeURIComponent(key);
    var opts = { method: 'GET', cache: 'no-store', credentials: 'omit' };
    if (ctrl) opts.signal = ctrl.signal;
    return fetch(url, opts).then(function (res) {
      if (!res || !res.ok) throw new Error('status');
      return res.json();
    }).then(function (data) {
      var v = data && typeof data.value === 'number' ? data.value : NaN;
      if (!isFinite(v) || v < 0) throw new Error('body');
      if (timer) clearTimeout(timer);
      return v;
    }, function (err) {
      if (timer) clearTimeout(timer);
      throw err;
    });
  }

  function settle(p) {
    return p.then(function (v) { return { ok: true, v: v }; }, function () { return { ok: false, v: null }; });
  }

  for (var k = 0; k < els.length; k++) els[k].hidden = false;
  var cached = readCache();
  if (cached) render(cached.today === undefined ? null : cached.today, cached.total === undefined ? null : cached.total);

  function attempt(hit, retry) {
    Promise.all([
      settle(request('total', hit)),
      settle(request(todayKey, hit))
    ]).then(function (r) {
      var total = r[0].ok ? r[0].v : null;
      var today = r[1].ok ? r[1].v : null;
      if (hit && (total !== null || today !== null)) markCounted();
      if (total === null && today === null) {
        if (retry) setTimeout(function () { attempt(false, false); }, 1500);
        return;
      }
      var prev = readCache() || cached;
      if (today === null && prev) today = prev.today === undefined ? null : prev.today;
      if (total === null && prev) total = prev.total === undefined ? null : prev.total;
      writeCache(today, total);
      render(today, total);
    }).catch(function () {});
  }

  attempt(!alreadyCounted(), true);
})();
