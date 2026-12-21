/* ---------------------------------------------------------------
   상단 메뉴 'NEW' 배지 (모두몰 · 유진바이오텍스 공용)

   - 배지는 각 쪽 상단 메뉴 링크 안에 hidden 으로 들어 있고,
     data-new 에 그 메뉴의 가장 최근 글 날짜(YYYY-MM-DD, 한국 날짜)가 적혀 있습니다.
     (tools/update_nav_new.py 가 발행 때마다 다시 계산해 넣습니다.)
   - 이 스크립트는 오늘 날짜(한국 시간)와 data-new 가 같은 배지만 보여 줍니다.
     그래서 날짜가 지나면 다시 배포하지 않아도 배지가 저절로 사라집니다.
   - 스크립트가 없거나 실행되지 않으면 hidden 그대로라 배지가 보이지 않습니다.
   --------------------------------------------------------------- */
(function () {
  'use strict';
  if (window.__navNewLoaded) return;
  window.__navNewLoaded = true;

  function kstToday() {
    /* UTC 에 9시간을 더한 뒤 날짜 부분(YYYY-MM-DD)만 꺼낸다 */
    try {
      return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
    } catch (e) {
      var d = new Date();
      return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' +
        ('0' + d.getDate()).slice(-2);
    }
  }

  function addCss() {
    if (document.getElementById('nav-new-css')) return;
    var css = ''
      + '.nav-new{display:inline-block; margin-left:4px; padding:2px 5px 1px; border-radius:999px;'
      + '  background:#d9362b; color:#fff; font-size:10px; font-weight:800; line-height:1.25;'
      + '  letter-spacing:.04em; vertical-align:middle; white-space:nowrap; text-decoration:none;'
      + '  font-family:inherit; text-shadow:none; -webkit-text-size-adjust:100%}'
      + '.nav-new[hidden]{display:none !important}'
      + '.nav-new .sr-only{position:absolute !important; width:1px; height:1px; padding:0; margin:-1px;'
      + '  overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border:0}'
      /* 데스크톱 상단 메뉴(.nav): 배지는 너비를 차지하지 않게 메뉴 글자 위 모서리에 띄운다 — 좁은 화면에서 옆 메뉴를 밀지 않는다 */
      + '.nav a{position:relative}'
      + '.nav .nav-new{position:absolute; top:-5px; right:0; margin:0; padding:2px 5px 1px;'
      + '  font-size:9px; pointer-events:none}'
      /* 모바일 메뉴(.mobile-nav): 글과 오른쪽 화살표 사이에 들어간다 */
      + '.mobile-nav .nav-new{margin-left:auto; margin-right:6px; padding:2px 7px 1px; font-size:11px}';
    var s = document.createElement('style');
    s.id = 'nav-new-css';
    s.appendChild(document.createTextNode(css));
    document.head.appendChild(s);
  }

  function apply() {
    var today = kstToday();
    var list = document.querySelectorAll('.nav-new[data-new]');
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.getAttribute('data-new') === today) el.removeAttribute('hidden');
      else el.setAttribute('hidden', '');
    }
  }

  addCss();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
  else apply();
})();
