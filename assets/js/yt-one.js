/* ---------------------------------------------------------------
   한 편만 보고 멈추는 유튜브 영상 (모두몰 · 유진바이오텍스 공용)

   - 썸네일(data-yt 가 붙은 칸)을 누르면 그 자리에서 유튜브가 열립니다.
     누르기 전에는 썸네일 그림만 받아 오고, 유튜브는 건드리지 않습니다.
   - 영상이 끝나면 유튜브 끝화면(추천 영상 격자)이 보이기 전에 어두운
     덮개가 영상 전체를 가리고, 덮개에는 「다시 보기」 버튼 하나만 남습니다.
     덮개가 떠 있는 동안 iframe은 마우스·터치를 받지 않습니다.
   - 유튜브 IFrame Player API(상태 0 = ENDED)와, 상태 0이 오지 않는 경우를
     대비한 1초 간격 현재시간/전체시간 감시를 함께 씁니다.
   - API가 6초 안에 오지 않으면(사내망·차단 등) 덮개 없이 원래대로 둡니다.
   --------------------------------------------------------------- */
(function () {
  'use strict';
  if (window.__ytOneLoaded) return;
  window.__ytOneLoaded = true;

  var API_SRC = 'https://www.youtube.com/iframe_api';
  var API_TIMEOUT_MS = 6000;  /* API 콜백이 이 안에 안 오면 덮개 없이 둡니다 */
  var POLL_MS = 1000;         /* 평소 감시 간격 */
  var POLL_FAST_MS = 200;     /* 끝이 가까워지면 촘촘히 */
  var ARM_SEC = 3;            /* 끝나기 3초 전에 덮개를 미리 깔아 둡니다 */
  var SHOW_SEC = 0.15;        /* 끝나기 0.15초 전이면 끝난 것으로 봅니다 */

  var api = { requested: false, ready: false, failed: false };
  var waiting = [];
  var seq = 0;

  /* ---------- 스타일 (파일 하나로 끝내려고 여기서 넣습니다) ---------- */
  function addCss() {
    if (document.getElementById('yt-one-css')) return;
    var css = ''
      + '[data-yt]{position:relative}'
      + '[data-yt].yt-one-live{cursor:default}'
      + '[data-yt].yt-one-live iframe{position:absolute; inset:0; width:100%; height:100%; border:0}'
      + '[data-yt].is-covered iframe{pointer-events:none}'          /* 덮개 동안 iframe은 손이 닿지 않게 */
      + '.yt-one-cover{position:absolute; inset:0; z-index:9; display:flex; align-items:center; justify-content:center;'
      + '  background:#0b0f15; color:#fff; text-align:center; padding:10px; box-sizing:border-box;'
      + '  opacity:0; visibility:hidden; pointer-events:none; transition:opacity .15s linear}'
      + '.yt-one-cover.is-on{opacity:1; visibility:visible; pointer-events:auto}'
      + '.yt-one-cover__btn{display:inline-flex; align-items:center; justify-content:center;'
      + '  min-height:52px; min-width:150px; padding:12px 30px; border:0; border-radius:999px;'
      + '  background:#fff; color:#0b0f15; font-family:inherit; font-size:1.18rem; font-weight:800;'
      + '  letter-spacing:-.01em; line-height:1.2; cursor:pointer; box-shadow:0 6px 18px rgba(0,0,0,.4)}'
      + '.yt-one-cover__btn:hover{background:#e9f2ec}'
      + '.yt-one-cover__btn:focus-visible{outline:3px solid #4caf7d; outline-offset:3px}'
      + '@media (max-width:480px){.yt-one-cover__btn{min-height:56px; font-size:1.24rem; padding:14px 34px}}';
    var s = document.createElement('style');
    s.id = 'yt-one-css';
    s.appendChild(document.createTextNode(css));
    document.head.appendChild(s);
  }

  /* ---------- 작은 도우미 ---------- */
  function num(fn) {
    try { var v = fn(); return (typeof v === 'number' && isFinite(v)) ? v : -1; } catch (e) { return -1; }
  }

  /* ---------- 유튜브 API 불러오기 (누를 때 처음 한 번) ---------- */
  function ensureApi() {
    if (api.ready) return;
    if (!api.requested) {
      api.requested = true;
      window.onYouTubeIframeAPIReady = function () {
        api.ready = true;
        var list = waiting.splice(0);
        for (var i = 0; i < list.length; i++) attach(list[i]);
      };
      var s = document.createElement('script');
      s.src = API_SRC;
      s.async = true;
      s.onerror = apiFail;
      (document.head || document.documentElement).appendChild(s);
      /* 6초 안에 콜백이 오지 않으면 포기하고 원래대로 둡니다 */
      setTimeout(function () { if (!api.ready) apiFail(); }, API_TIMEOUT_MS);
    }
  }
  function apiFail() {
    if (api.ready) return;
    api.failed = true;
    waiting.length = 0;   /* 덮개 없이 그대로 재생 */
  }

  /* ---------- iframe 만들기 ---------- */
  function buildIframe(id, title) {
    var src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id)
      + '?autoplay=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1';
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      src += '&origin=' + encodeURIComponent(location.origin);
    }
    var f = document.createElement('iframe');
    f.id = 'yt-one-' + (++seq);
    f.src = src;
    f.title = title || '유튜브 영상';
    f.setAttribute('allowfullscreen', '');
    f.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
    f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    return f;
  }

  /* ---------- 덮개 (누를 때 미리 깔아 두고, 끝나는 순간 보이게) ---------- */
  function buildCover() {
    var box = document.createElement('div');
    box.className = 'yt-one-cover';
    box.setAttribute('aria-hidden', 'true');
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'yt-one-cover__btn';
    btn.textContent = '다시 보기';
    btn.setAttribute('aria-label', '영상이 끝났습니다. 다시 보기');
    box.appendChild(btn);
    return { box: box, btn: btn };
  }

  /* ---------- 재생 시작 ---------- */
  function activate(frame) {
    if (!frame || frame.getAttribute('data-yt-live') === '1') return;
    var id = (frame.getAttribute('data-yt') || '').replace(/[^A-Za-z0-9_-]/g, '');
    if (!id) return;
    var title = frame.getAttribute('data-yt-title') || frame.getAttribute('data-title') || '';
    var ifr = buildIframe(id, title);
    var cover = buildCover();

    frame.innerHTML = '';
    frame.appendChild(ifr);
    frame.appendChild(cover.box);
    frame.setAttribute('data-yt-live', '1');
    frame.classList.add('yt-one-live');
    if (frame.getAttribute('role') === 'button') {
      frame.removeAttribute('role');
      frame.removeAttribute('tabindex');
    }

    var rec = { frame: frame, iframe: ifr, cover: cover.box, btn: cover.btn,
                player: null, timer: null, slow: true, armed: false, ended: false, guard: 0 };
    cover.btn.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      replay(rec);
    });
    frame.__ytOne = rec;   /* 점검용 손잡이 */

    ensureApi();
    if (api.ready) attach(rec);
    else if (!api.failed) waiting.push(rec);
  }

  /* ---------- API 선수(Player) 연결 ---------- */
  function attach(rec) {
    if (!rec || rec.player || api.failed) return;
    if (!rec.iframe.parentNode) return;
    try {
      rec.player = new YT.Player(rec.iframe, {
        events: {
          onReady: function () { startPoll(rec); },
          onStateChange: function (e) { onState(rec, e.data); }
        }
      });
    } catch (e) {
      rec.player = null;   /* 연결 실패하면 덮개 없이 그대로 */
      return;
    }
    startPoll(rec);        /* onReady가 늦게 와도 시간으로 잡습니다 */
  }

  /* ---------- 상태 0(ENDED) ---------- */
  function onState(rec, s) {
    if (s === 0) show(rec);            /* 영상 끝 → 바로 덮개 */
    else if (s === 1) rec.guard = 0;   /* 재생 중 */
  }

  /* ---------- 1초(끝이 가까우면 0.2초)마다 현재시간/전체시간 감시 ---------- */
  function startPoll(rec) {
    if (rec.timer) return;
    rec.timer = setInterval(function () { tick(rec); }, POLL_MS);
  }
  function tick(rec) {
    if (!rec.player || rec.ended) return;
    if (rec.guard && Date.now() < rec.guard) return;   /* 「다시 보기」 직후 흔들림 방지 */
    var st = num(function () { return rec.player.getPlayerState(); });
    if (st === 2) return;                              /* 일시정지 중에는 올리지 않음 */
    var t = num(function () { return rec.player.getCurrentTime(); });
    var d = num(function () { return rec.player.getDuration(); });
    if (!(d > 0) || !(t > 0)) return;                  /* 라이브·아직 시작 전 */
    var left = d - t;
    if (left <= SHOW_SEC) { show(rec); return; }       /* 상태 0이 안 와도 끝으로 봄 */
    if (left <= ARM_SEC) arm(rec, true);
  }
  function arm(rec, fast) {
    if (!rec.armed) rec.armed = true;      /* 미리 깔아 둔 검은 판을 쓸 준비 */
    if (fast && rec.slow) {                  /* 끝이 가까우면 촘촘히 봅니다 */
      rec.slow = false;
      clearInterval(rec.timer);
      rec.timer = setInterval(function () { tick(rec); }, POLL_FAST_MS);
    }
  }

  /* ---------- 덮개 내리기 ---------- */
  function show(rec) {
    if (rec.ended) return;
    rec.ended = true;
    rec.cover.classList.add('is-on');
    rec.cover.removeAttribute('aria-hidden');
    rec.frame.classList.add('is-covered');
    /* 영상을 전체화면으로 보고 있었다면 덮개가 보이도록 전체화면을 풀어 줍니다 */
    try {
      var fs = document.fullscreenElement || document.webkitFullscreenElement || null;
      if (fs && (fs === rec.iframe || (rec.frame.contains && rec.frame.contains(fs)))) {
        var exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) exit.call(document);
      }
    } catch (e) {}
  }

  /* ---------- 다시 보기 ---------- */
  function replay(rec) {
    rec.ended = false;
    rec.armed = false;
    rec.guard = Date.now() + 2500;
    rec.cover.classList.remove('is-on');
    rec.cover.setAttribute('aria-hidden', 'true');
    rec.frame.classList.remove('is-covered');
    try {
      if (rec.player && rec.player.seekTo) {
        rec.player.seekTo(0, true);
        rec.player.playVideo();
      }
    } catch (e) {}
  }

  /* ---------- 페이지 안의 영상 칸 모두 준비 ---------- */
  function init() {
    addCss();
    var frames = document.querySelectorAll('[data-yt]');
    for (var i = 0; i < frames.length; i++) {
      (function (f) {
        f.addEventListener('click', function () { activate(f); });
        f.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
            e.preventDefault();
            activate(f);
          }
        });
      })(frames[i]);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
