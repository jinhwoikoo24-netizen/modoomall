/* 모두몰 첫 화면 리듬·색 시안 (vivid) — 2026-12-19
   index.html 에만 붙는 보조 스크립트입니다. 없어도 화면·기능은 그대로 동작합니다.
   1) 스크롤하면 카드가 가볍게 나타나기 (prefers-reduced-motion 이면 끔)
   2) 가게 이름 띠 「잠깐 멈추기 / 다시 흐르기」
   3) 가게 소개 영상을 하나 재생하면 다른 영상은 멈춤 (소리가 겹치지 않게)
*/
(function () {
  'use strict';

  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- 1) 스크롤 등장 ---------- */
  if (!reduce && 'IntersectionObserver' in window) {
    var els = [].slice.call(document.querySelectorAll(
      '.hpgrid .hp, .lggrid .lg__a, .vnum .stat, .dirgrid .dircard, .vpanel .qcard, .vpanel .chip, .banner--vivid, .notice-list li'
    ));
    els.forEach(function (el, i) {
      el.classList.add('v-reveal');
      el.style.transitionDelay = ((i % 4) * 70) + 'ms';
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('v-in');
          en.target.style.transitionDelay = '';
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.06, rootMargin: '0px 0px -6% 0px' });
    els.forEach(function (el) { io.observe(el); });
    /* 안전장치: 어떤 이유로든 관찰이 늦어지면 4초 뒤 모두 보이게 */
    setTimeout(function () {
      els.forEach(function (el) { el.classList.add('v-in'); el.style.transitionDelay = ''; });
    }, 4000);
  }

  /* ---------- 2) 가게 이름 띠 멈춤 단추 ---------- */
  var mq = document.querySelector('[data-vmarquee]');
  var btn = document.querySelector('[data-vmarquee-pause]');
  if (mq && btn) {
    btn.addEventListener('click', function () {
      var paused = mq.classList.toggle('is-paused');
      btn.setAttribute('aria-pressed', paused ? 'true' : 'false');
      btn.textContent = paused ? '▶ 다시 흐르기' : '⏸ 잠깐 멈추기';
    });
  }

  /* ---------- 3) 소개 영상은 한 번에 하나만 재생 ---------- */
  var vids = [].slice.call(document.querySelectorAll('.hpgrid video'));
  vids.forEach(function (v) {
    v.addEventListener('play', function () {
      vids.forEach(function (o) { if (o !== v && !o.paused) { try { o.pause(); } catch (e) {} } });
    });
  });
})();
