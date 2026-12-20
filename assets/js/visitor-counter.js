/* 모두몰 — 첫 화면 오른쪽 아래 방문자 수 배지  2026-12-20
   - 정적 GitHub Pages 사이트라 서버 카운터가 없어서 무료 카운터 abacus(jasoncameron.dev)를 씁니다.
   - 누적(total) · 오늘(d-YYYY-MM-DD, 한국 날짜 기준) 두 값을 읽어 #visitcounter 에 표시합니다.
   - 한 세션(sessionStorage) 안에서는 처음 한 번만 /hit 로 세고, 새로고침은 /get 으로 값만 읽습니다.
   - 응답이 없거나 막히거나 형식이 이상하면 아무것도 표시하지 않고 조용히 끝냅니다. (콘솔 오류 없음)
   - 다른 페이지에도 쓰고 싶으면 그 페이지 html 에 같은 <aside id="visitcounter"> 와 이 스크립트를 넣으면 됩니다.
*/
(function () {
  'use strict';

  var el = document.getElementById('visitcounter');
  if (!el) return;
  var textEl = el.querySelector('.visitcounter__text');
  if (!textEl) return;
  var todayEl = el.querySelector('.visitcounter__today');
  var allEl = el.querySelector('.visitcounter__all');
  var dotEl = el.querySelector('.visitcounter__dot');

  var BASE = 'https://abacus.jasoncameron.dev';
  var NS = 'modoomall';
  var FLAG = 'modoomall_visit_counted';
  var TIMEOUT = 4000;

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
    /* 예비: 한국은 UTC+9 */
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

  function fmt(n) {
    try { return Math.floor(n).toLocaleString('ko-KR'); } catch (e) { return String(Math.floor(n)); }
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

  var todayKey = 'd-' + kstDate();
  var hit = !alreadyCounted();

  Promise.all([
    settle(request('total', hit)),
    settle(request(todayKey, hit))
  ]).then(function (r) {
    var total = r[0].ok ? r[0].v : null;
    var today = r[1].ok ? r[1].v : null;
    if (hit && (total !== null || today !== null)) markCounted();
    if (total === null && today === null) return;

    var bits = [];
    if (today !== null) bits.push('오늘 ' + fmt(today) + '명');
    if (total !== null) bits.push('전체 ' + fmt(total) + '명');
    if (todayEl && allEl) {
      /* 폰에서는 두 줄(오늘 / 전체)로 접혀 보이도록 나눠 넣습니다 */
      if (today !== null) todayEl.textContent = '오늘 ' + fmt(today) + '명';
      if (total !== null) allEl.textContent = '전체 ' + fmt(total) + '명';
      if (dotEl) dotEl.hidden = !(today !== null && total !== null);
    } else {
      textEl.textContent = bits.join(' · ');
    }
    el.hidden = false;
    el.setAttribute('data-today', today !== null ? '1' : '0');
    el.setAttribute('data-total', total !== null ? '1' : '0');
  }).catch(function () {});
})();
