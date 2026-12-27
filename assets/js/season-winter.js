/* ---------------------------------------------------------------
   모두몰 — 연말·겨울 시즌 효과 (2026-12-27)
   모든 페이지에 붙는 작은 계절 장식입니다. (main.js 가 불러옵니다.)

   1) 부드럽게 내리는 눈 — 화면 위 canvas 한 장, pointer-events:none 이라
      글자·버튼·검색창을 절대 가리지 않습니다. z-index 52 (헤더 60·하단 탭 70·
      방문자 배지 55·후기 팝업 200 보다 뒤). prefers-reduced-motion 이면 켜지 않습니다.
   2) 왼쪽 아래 작은 연말 인사 + 버튼 두 개
      · 🎵 연말 음악 — 저작권 걱정 없는 연주곡(assets/audio/winter-carol-2026.mp3)을
        누를 때만 재생/정지 (브라우저 자동 재생 정책상 자동으로 켜지 않습니다)
      · ❄ 눈 — 눈 효과 켜기/끄기 (고른 상태는 이 브라우저에 저장)
      메인 소개 영상 배경음악(#topfilmA, 2026-12-27 새 곡) 소리와 겹쳐 울리지 않게 서로 끊어 줍니다.
   3) 자동 종료 — 한국 날짜로 SEASON_END 까지만 보이고, 다음 날 0시부터 저절로 꺼집니다.

   끄는 법 (언제든, 한 줄)
      · 바로 끄기: 아래 SEASON_ENABLED = false 로 바꿔 배포
      · 기간 연장: SEASON_END 날짜만 바꿔 배포
      · 모든 페이지에서 빼기: assets/js/main.js 끝의 로더 네 줄을 지운다
   --------------------------------------------------------------- */
(function () {
  'use strict';
  if (window.__modoomallWinter) return;
  window.__modoomallWinter = true;

  /* ★ 켜고 끄기 스위치 — false 면 모든 페이지에서 아무것도 하지 않는다 */
  var SEASON_ENABLED = true;
  /* ★ 자동 종료일 — 한국 날짜(YYYY-MM-DD)로 이 날까지 보이고 그 다음 날 0시부터 꺼진다 */
  var SEASON_END = '2027-01-04';

  var AUDIO_SRC = 'assets/audio/winter-carol-2026.mp3';
  var KEY_SNOW = 'mm_winter_snow';     /* '0' = 손님이 눈을 꺼 둠 */
  var KEY_MUSIC = 'mm_winter_music';   /* '1' = 손님이 연말 음악을 켜 둠 */

  function kstToday() {
    try {
      return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
    } catch (e) {
      var d = new Date();
      return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' +
        ('0' + d.getDate()).slice(-2);
    }
  }

  if (!SEASON_ENABLED) return;
  if (kstToday() > SEASON_END) return;
  if (window.matchMedia && window.matchMedia('print').matches) return;

  function store(key, val) {
    try { if (val === null) localStorage.removeItem(key); else localStorage.setItem(key, val); } catch (e) {}
  }
  function stored(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }

  var reduceMq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduceMotion = !!(reduceMq && reduceMq.matches);

  var audio = null, btnMusic = null, btnSnow = null, root = null;
  var snowOn = false, snowCanvas = null, snowCtx = null, flakes = [], snowRaf = 0;
  var snowW = 0, snowH = 0, snowDpr = 1, lastT = 0, snowStarted = false;

  /* ---------- 스타일 ---------- */
  function addCss() {
    if (document.getElementById('sw-style')) return;
    var css = ''
      + '#sw-snowcanvas{position:fixed; left:0; top:0; width:100%; height:100%; pointer-events:none; z-index:52; display:block}'
      + '#sw-root{position:fixed; left:10px; bottom:10px; z-index:56; display:flex; flex-direction:column; align-items:flex-start; gap:6px; max-width:calc(100vw - 20px);}'
      + '#sw-greet{display:inline-flex; align-items:center; gap:5px; margin:0; padding:4px 11px; border-radius:999px;'
      + '  background:rgba(7,10,15,.82); border:1px solid rgba(160,196,235,.38); color:#e6f0ff;'
      + '  font-size:.8rem; font-weight:800; letter-spacing:-.01em; line-height:1.45; white-space:nowrap;'
      + '  backdrop-filter:blur(8px); -webkit-backdrop-filter:blur(8px); box-shadow:0 4px 14px rgba(0,0,0,.35);'
      + '  pointer-events:none; user-select:none}'
      + '#sw-btns{display:flex; gap:6px; flex-wrap:wrap}'
      + '.sw__btn{display:inline-flex; align-items:center; justify-content:center; gap:4px; min-height:36px; padding:5px 12px;'
      + '  border-radius:999px; border:1px solid rgba(160,196,235,.45); background:rgba(7,10,15,.86); color:#eaf4ff;'
      + '  font-family:inherit; font-size:.82rem; font-weight:800; line-height:1.2; white-space:nowrap; cursor:pointer;'
      + '  backdrop-filter:blur(8px); -webkit-backdrop-filter:blur(8px); box-shadow:0 4px 14px rgba(0,0,0,.35);'
      + '  transition:border-color .15s ease, background .15s ease, color .15s ease}'
      + '.sw__btn:hover{border-color:#9fd0ff; background:rgba(10,16,24,.95)}'
      + '.sw__btn:focus-visible{outline:2px solid #9fd0ff; outline-offset:2px}'
      + '.sw__btn[aria-pressed="true"]{border-color:var(--green,#2fe07f); color:#d8ffe9; background:rgba(9,26,20,.9)}'
      + '.sw__btn--music[aria-pressed="true"]{border-color:var(--green,#2fe07f)}'
      /* 폰에서는 오른쪽 아래로 옮기고, 인사 띠는 접는다 —
         왼쪽 아래의 메인 소개 영상 「소리 켜기」 버튼을 가리지 않게.
         첫 화면에 고정 방문자 배지(#visitcounter)가 있으면 그 위로 50px 더 올린다. */
      + '@media (max-width:820px){'
      + '  #sw-root{left:auto; right:8px; bottom:calc(72px + 10px + env(safe-area-inset-bottom)); gap:5px}'
      + '  #sw-root.sw-has-badge{bottom:calc(72px + 50px + env(safe-area-inset-bottom))}'
      + '  #sw-greet{display:none}'
      + '  .sw__btn{min-height:34px; padding:4px 10px; font-size:.78rem}'
      + '}'
      + '@media print{#sw-root,#sw-snowcanvas{display:none !important}}';
    var s = document.createElement('style');
    s.id = 'sw-style';
    s.appendChild(document.createTextNode(css));
    document.head.appendChild(s);
  }

  /* ---------- 눈 ---------- */
  function snowCount() {
    return window.innerWidth <= 820 ? 16 : 28;
  }

  function makeFlakes() {
    flakes = [];
    var n = snowCount();
    var small = window.innerWidth <= 820;
    for (var i = 0; i < n; i++) {
      var r = (Math.random() * 1.5 + 0.8) * (small ? 0.9 : 1.1);
      flakes.push({
        x: Math.random() * snowW,
        y: Math.random() * snowH,
        r: r,
        vy: Math.random() * 24 + 16,       /* 아래로 내려가는 속도 px/초 */
        vx: Math.random() * 10 - 5,        /* 바람에 실려 가는 속도 px/초 */
        sway: Math.random() * 12 + 5,      /* 좌우로 흔들리는 너비 px/초 */
        phase: Math.random() * Math.PI * 2,
        freq: Math.random() * 0.9 + 0.45,  /* 흔들림 빠르기 rad/초 */
        a: Math.random() * 0.45 + 0.3      /* 밝기 */
      });
    }
  }

  function sizeSnow() {
    if (!snowCanvas) return;
    snowW = window.innerWidth;
    snowH = window.innerHeight;
    snowDpr = Math.min(window.devicePixelRatio || 1, 2);
    snowCanvas.width = Math.max(1, Math.round(snowW * snowDpr));
    snowCanvas.height = Math.max(1, Math.round(snowH * snowDpr));
    snowCanvas.style.width = snowW + 'px';
    snowCanvas.style.height = snowH + 'px';
    snowCtx.setTransform(snowDpr, 0, 0, snowDpr, 0, 0);
  }

  function drawSnow(dt) {
    var ctx = snowCtx, w = snowW, h = snowH;
    ctx.clearRect(0, 0, w, h);
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.phase += f.freq * dt;
      f.x += (f.vx + Math.sin(f.phase) * f.sway) * dt;
      f.y += f.vy * dt;
      if (f.y > h + 6) { f.y = -6; f.x = Math.random() * w; }
      if (f.x < -10) f.x = w + 8;
      else if (f.x > w + 10) f.x = -8;
      /* 옅은 테두리 + 밝은 속 — 작고 부드러운 눈송이 */
      ctx.beginPath();
      ctx.fillStyle = 'rgba(214,232,255,' + (f.a * 0.28).toFixed(3) + ')';
      ctx.arc(f.x, f.y, f.r * 2.1, 0, 6.2832);
      ctx.fill();
      ctx.beginPath();
      ctx.fillStyle = 'rgba(255,255,255,' + f.a.toFixed(3) + ')';
      ctx.arc(f.x, f.y, f.r, 0, 6.2832);
      ctx.fill();
    }
  }

  function snowTick(ts) {
    snowRaf = 0;
    if (!snowOn || !snowCtx || document.hidden) return;
    var dt = lastT ? Math.min((ts - lastT) / 1000, 0.05) : 0.016;
    lastT = ts;
    drawSnow(dt);
    snowRaf = window.requestAnimationFrame(snowTick);
  }

  function startSnow() {
    if (snowCanvas || reduceMotion) return;
    snowCanvas = document.createElement('canvas');
    snowCanvas.id = 'sw-snowcanvas';
    snowCanvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(snowCanvas);
    snowCtx = snowCanvas.getContext && snowCanvas.getContext('2d');
    if (!snowCtx) { snowCanvas.parentNode.removeChild(snowCanvas); snowCanvas = null; return; }
    sizeSnow();
    makeFlakes();
    if (!snowStarted) {
      snowStarted = true;
      window.addEventListener('resize', function () {
        if (!snowCanvas) return;
        sizeSnow();
        makeFlakes();
        if (!snowRaf && !document.hidden) { lastT = 0; snowRaf = window.requestAnimationFrame(snowTick); }
      });
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden && snowOn && snowCtx && !snowRaf) {
          lastT = 0;
          snowRaf = window.requestAnimationFrame(snowTick);
        }
      });
    }
    lastT = 0;
    if (!snowRaf) snowRaf = window.requestAnimationFrame(snowTick);
  }

  function stopSnow() {
    if (snowRaf) { window.cancelAnimationFrame(snowRaf); snowRaf = 0; }
    if (snowCanvas && snowCanvas.parentNode) snowCanvas.parentNode.removeChild(snowCanvas);
    snowCanvas = null;
    snowCtx = null;
    flakes = [];
  }

  /* ---------- 소리 ---------- */
  /* 소리가 켜져 있는 미디어인지 — 영상은 muted 가 아닐 때, 메인 소개 영상 배경음악(#topfilmA, 2026-12-27 추가)은
     재생 중일 때 소리가 나는 것으로 본다. */
  function isLoud(m) {
    if (!m || m === audio || m.paused) return false;
    if (m.id === 'topfilmA') return true;
    if (m.tagName === 'VIDEO') return !m.muted;
    return false;
  }

  function hushOthers() {
    /* 연말 음악을 켜면 다른 소리(메인 소개 영상 배경음악·노래 페이지 등)는 조용히 시킨다 */
    var media = document.querySelectorAll('video, audio');
    for (var i = 0; i < media.length; i++) {
      var m = media[i];
      if (m === audio || m.paused || m.muted) continue;
      if (m.tagName === 'VIDEO') {
        m.muted = true;
        try { m.dispatchEvent(new Event('volumechange')); } catch (e) {}
      } else {
        try { m.pause(); } catch (e) {}
      }
    }
  }

  function otherSoundStarted(ev) {
    /* 메인 소개 영상 배경음악(#topfilmA)이나 다른 영상에 소리가 켜지면 연말 음악은 멈춘다 */
    var m = ev.target;
    if (!isLoud(m)) return;
    if (audio && !audio.paused) {
      try { audio.pause(); } catch (e) {}
    }
  }

  /* ---------- 버튼 그리기 · 상태 ---------- */
  function paintMusic() {
    if (!btnMusic || !audio) return;
    var on = !audio.paused;
    btnMusic.textContent = on ? '⏸ 음악 끄기' : '🎵 연말 음악';
    btnMusic.setAttribute('aria-pressed', on ? 'true' : 'false');
    btnMusic.title = on ? '연말 배경음악 멈추기' : '연말 배경음악 듣기 (저작권 걱정 없는 연주곡)';
  }

  function paintSnow() {
    if (!btnSnow) return;
    btnSnow.setAttribute('aria-pressed', snowOn ? 'true' : 'false');
    btnSnow.title = snowOn ? '눈 내리는 효과 끄기' : '눈 내리는 효과 켜기';
  }

  function playMusic() {
    if (!audio) return;
    hushOthers();
    var p = audio.play();
    if (p && p.catch) p.catch(function () { paintMusic(); });
    paintMusic();
  }

  function pauseMusic() {
    if (audio && !audio.paused) { try { audio.pause(); } catch (e) {} }
    paintMusic();
  }

  function build() {
    addCss();
    root = document.createElement('aside');
    root.id = 'sw-root';
    if (document.getElementById('visitcounter')) root.className = 'sw-has-badge';
    root.setAttribute('aria-label', '연말·겨울 시즌 안내와 음악');
    var html = '<p id="sw-greet">❄ 따뜻한 연말 보내세요</p><div id="sw-btns">'
      + '<button type="button" class="sw__btn sw__btn--music" id="sw-music" aria-pressed="false">🎵 연말 음악</button>'
      + (reduceMotion ? '' : '<button type="button" class="sw__btn sw__btn--snow" id="sw-snow" aria-pressed="true">❄ 눈</button>')
      + '</div>';
    root.innerHTML = html;
    document.body.appendChild(root);

    btnMusic = document.getElementById('sw-music');
    btnSnow = document.getElementById('sw-snow');

    /* 음악 */
    audio = new Audio();
    audio.preload = 'none';
    audio.loop = true;
    audio.volume = 0.6;
    audio.src = AUDIO_SRC;
    audio.addEventListener('play', function () { paintMusic(); });
    audio.addEventListener('pause', function () { paintMusic(); });
    audio.addEventListener('error', function () { paintMusic(); });
    paintMusic();

    btnMusic.addEventListener('click', function () {
      if (audio.paused) { store(KEY_MUSIC, '1'); playMusic(); }
      else { store(KEY_MUSIC, '0'); pauseMusic(); }
    });

    /* 다른 소리에 소리가 켜지면(메인 소개 영상 「소리 켜기」 등) 연말 음악은 멈춘다 */
    document.addEventListener('volumechange', otherSoundStarted, true);
    document.addEventListener('play', otherSoundStarted, true);

    /* 눈 */
    if (btnSnow) {
      snowOn = stored(KEY_SNOW) !== '0';
      paintSnow();
      if (snowOn) startSnow();
      btnSnow.addEventListener('click', function () {
        snowOn = !snowOn;
        store(KEY_SNOW, snowOn ? '1' : '0');
        paintSnow();
        if (snowOn) startSnow(); else stopSnow();
      });
    }

    /* 손님이 지난번에 음악을 켜 두었으면 이어서 틀어 보고, 막히면 조용히 버튼만 둔다 */
    if (stored(KEY_MUSIC) === '1') {
      hushOthers();
      var p = audio.play();
      if (p && p.catch) p.catch(function () { paintMusic(); });
      paintMusic();
    }
  }

  function init() {
    if (document.getElementById('sw-root')) return;
    if (!document.body) return;
    build();
    if (reduceMq) {
      var onChange = function () {
        reduceMotion = reduceMq.matches;
        if (reduceMotion) {
          if (btnSnow) { if (btnSnow.parentNode) btnSnow.parentNode.removeChild(btnSnow); btnSnow = null; }
          stopSnow();
        }
      };
      if (reduceMq.addEventListener) reduceMq.addEventListener('change', onChange);
      else if (reduceMq.addListener) reduceMq.addListener(onChange);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
