/* 모두몰 — 카드 사진 크게 보기(라이트박스)  2026-12-18
   첫 화면 「여기 가 보세요」 카드(hpgrid) 안에 있는 사진을 누르면
   화면을 덮는 어두운 판 위에 크게 띄웁니다.
   - 적용 대상: .hpgrid 안의 모든 <img> (나중에 새로 넣는 카드 사진도 자동)
   - 닫기: 오른쪽 위 ✕ 버튼 · 어두운 배경 누르기 · Esc 키
   - 키보드: 사진에 Tab 으로 초점을 옮긴 뒤 Enter 또는 Space
   - 열면 배경 스크롤을 잠시 막고, 닫으면 원래 스크롤 위치와 초점으로 돌아옵니다.
*/
(function () {
  'use strict';
  var grid = document.querySelector('.hpgrid');
  if (!grid) return;

  var overlay = null, ovImg = null, ovCap = null, closeBtn = null;
  var lastFocus = null, savedY = 0, locked = false;

  function shopName(img) {
    var card = img.closest ? img.closest('.hp') : null;
    var n = card && card.querySelector('.hp__name');
    return n ? n.textContent.replace(/\s+/g, ' ').trim() : '';
  }

  function build() {
    overlay = document.createElement('div');
    overlay.id = 'hpzoom';
    overlay.className = 'hpzoom';
    overlay.hidden = true;
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'hpzoomCap');
    overlay.innerHTML =
      '<div class="hpzoom__bar">' +
        '<p class="hpzoom__cap" id="hpzoomCap"></p>' +
        '<button type="button" class="hpzoom__close" aria-label="크게 보기 닫기">✕</button>' +
      '</div>' +
      '<div class="hpzoom__stage">' +
        '<img class="hpzoom__img" alt="">' +
      '</div>' +
      '<p class="hpzoom__hint">✕ 단추 · 어두운 곳 · Esc 키로 닫습니다</p>';
    document.body.appendChild(overlay);
    ovImg = overlay.querySelector('.hpzoom__img');
    ovCap = overlay.querySelector('.hpzoom__cap');
    closeBtn = overlay.querySelector('.hpzoom__close');

    closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', function (ev) {
      /* 사진과 닫기 버튼을 뺀 나머지(어두운 판·빈 여백)를 누르면 닫는다 */
      if (ev.target === overlay || ev.target.classList.contains('hpzoom__stage')) close();
    });
    document.addEventListener('keydown', function (ev) {
      if (!overlay || overlay.hidden) return;
      if (ev.key === 'Escape' || ev.key === 'Esc') {
        ev.preventDefault();
        close();
      } else if (ev.key === 'Tab') {
        /* 모달 안에 초점을 붙잡아 둔다 */
        ev.preventDefault();
        closeBtn.focus();
      }
    });
  }

  function lockScroll() {
    savedY = window.pageYOffset || document.documentElement.scrollTop || 0;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.position = 'fixed';
    document.body.style.top = (-savedY) + 'px';
    document.body.style.left = '0';
    document.body.style.right = '0';
    document.body.style.width = '100%';
    locked = true;
  }

  function unlockScroll() {
    if (!locked) return;
    locked = false;
    document.documentElement.style.overflow = '';
    document.body.style.position = '';
    document.body.style.top = '';
    document.body.style.left = '';
    document.body.style.right = '';
    document.body.style.width = '';
    /* scroll-behavior:smooth 를 잠시 꺼서 열기 전 자리로 곧바로 되돌린다 */
    var de = document.documentElement;
    var prev = de.style.scrollBehavior;
    de.style.scrollBehavior = 'auto';
    try { window.scrollTo(0, savedY); } catch (e) {}
    de.style.scrollBehavior = prev;
  }

  function open(img) {
    if (!overlay) build();
    lastFocus = document.activeElement || img;
    var name = shopName(img);
    var alt = img.getAttribute('alt') || '';
    ovCap.textContent = name || '사진 크게 보기';
    ovImg.classList.remove('hpzoom__img--small', 'is-ready');
    ovImg.alt = alt;
    ovImg.src = img.currentSrc || img.src;

    var mark = function () {
      ovImg.classList.add('is-ready');
      /* 아주 작은 원본(폭 520px 미만)은 좀 더 키워서 답답하지 않게 */
      if (ovImg.naturalWidth && ovImg.naturalWidth < 520) ovImg.classList.add('hpzoom__img--small');
    };
    if (ovImg.complete && ovImg.naturalWidth) mark();
    else ovImg.addEventListener('load', mark);

    lockScroll();
    overlay.hidden = false;
    try { closeBtn.focus({ preventScroll: true }); } catch (e) { closeBtn.focus(); }
  }

  function close() {
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    unlockScroll();
    var back = lastFocus;
    lastFocus = null;
    if (back && back.focus) {
      try { back.focus({ preventScroll: true }); } catch (e) { try { back.focus(); } catch (e2) {} }
    }
  }

  var TAG_HTML = '<span aria-hidden="true">🔍</span> 크게 보기';

  function addTag(host) {
    if (!host || host.querySelector(':scope > .hp__zoomtag')) return;
    var tag = document.createElement('span');
    tag.className = 'hp__zoomtag';
    tag.setAttribute('aria-hidden', 'true');
    tag.innerHTML = TAG_HTML;
    host.appendChild(tag);
  }

  function enhanceImg(img) {
    if (!img || img.__hpz) return;
    img.__hpz = true;
    img.classList.add('hpzoomable');
    if (!img.hasAttribute('tabindex')) img.setAttribute('tabindex', '0');
    if (!img.hasAttribute('role')) img.setAttribute('role', 'button');
    img.setAttribute('aria-haspopup', 'dialog');

    var parent = img.parentElement;
    if (parent && parent.classList.contains('hp__body')) {
      /* 카드 본문에 바로 들어 있는 사진 — 테두리 안에 「크게 보기」 안내를 얹는다 */
      var wrap = document.createElement('span');
      wrap.className = 'hp__zoomwrap';
      parent.insertBefore(wrap, img);
      wrap.appendChild(img);
      addTag(wrap);
    } else {
      /* 사진 칸(.hp__ph--photo) 등 다른 자리에 들어 있는 사진 */
      var host = (img.closest && img.closest('.hp__ph')) || parent;
      if (host) {
        host.classList.add('hp__zoomhost');
        addTag(host);
      }
    }
  }

  function enhanceAll(root) {
    var list = (root || grid).querySelectorAll('img');
    for (var i = 0; i < list.length; i++) enhanceImg(list[i]);
  }

  /* 누르기 — 사진을 누르면 크게 보기. (혹시 <a> 로 감싸져 있어도 이동하지 않는다) */
  grid.addEventListener('click', function (ev) {
    var img = ev.target && ev.target.closest ? ev.target.closest('img') : null;
    if (!img || !grid.contains(img)) return;
    if (ev.target.closest('a')) ev.preventDefault();
    ev.preventDefault();
    open(img);
  });

  /* 키보드 — Enter · Space */
  grid.addEventListener('keydown', function (ev) {
    var el = ev.target;
    if (!el || el.tagName !== 'IMG' || !el.classList.contains('hpzoomable')) return;
    if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Spacebar') {
      ev.preventDefault();
      open(el);
    }
  });

  enhanceAll(grid);

  /* 앞으로 새로 넣는 카드 사진에도 자동 적용 */
  if (window.MutationObserver) {
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var added = muts[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          var n = added[j];
          if (n.nodeType !== 1) continue;
          if (n.tagName === 'IMG') enhanceImg(n);
          else enhanceAll(n);
        }
      }
    }).observe(grid, { childList: true, subtree: true });
  }
})();
