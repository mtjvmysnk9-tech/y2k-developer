/* 千禧显影机 · 页面交互 */
(function () {
  'use strict';
  var P = window.Y2KPoster, PH = window.Y2KPhoto, AI = window.Y2KAi;
  function $(id) { return document.getElementById(id); }

  var EXAMPLES = [
    '今天不想上班，想去看海',
    '我命由我不由天',
    '2000 年的你在听什么歌',
    '不想长大',
    '暑假永远不要结束',
    '我是我自己的主角',
    '世界破破烂烂，小猫缝缝补补',
    '明天会更好吗'
  ];
  var MAXLEN = 48;
  var HIST_KEY = 'y2k_history_v1';
  var PRESET_NAMES = { silver: '银蓝 CCD', pink: '粉紫梦核', peach: '蜜桃汽水' };

  var state = {
    mode: 'text',
    resultMode: null,
    text: '',
    variantCounter: Math.floor(Math.random() * 5),
    localCanvas: document.createElement('canvas'),
    aiCanvas: document.createElement('canvas'),
    activeView: 'local',
    aiReady: false,
    aiTouched: false,
    genId: 0,
    aiAbort: null,
    noteLocal: '',
    noteAi: '',
    photoImg: null,
    photoUrl: null,
    photoSeed: (Math.random() * 0xFFFFFFFF) >>> 0,
    preset: 'silver',
    history: []
  };
  state.localCanvas.width = P.W; state.localCanvas.height = P.H;
  state.aiCanvas.width = P.W; state.aiCanvas.height = P.H;

  var outCanvas = $('outCanvas');
  var outCtx = outCanvas.getContext('2d');
  var resultEl = $('result');
  var engineTabs = $('engineTabs');
  var tabLocal = engineTabs.querySelector('[data-engine="local"]');
  var tabAi = $('tabAi');
  var aiTabState = $('aiTabState');
  var noteEl = $('engineNote');
  var toastEl = $('toast');
  var toastTimer = null;

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2400);
  }

  /* ---------- 模式切换 ---------- */
  function setMode(m) {
    state.mode = m;
    var isText = m === 'text';
    $('modeText').classList.toggle('active', isText);
    $('modePhoto').classList.toggle('active', !isText);
    $('modeText').setAttribute('aria-selected', isText ? 'true' : 'false');
    $('modePhoto').setAttribute('aria-selected', !isText ? 'true' : 'false');
    $('panelText').hidden = !isText;
    $('panelPhoto').hidden = isText;
  }
  $('modeText').addEventListener('click', function () { setMode('text'); });
  $('modePhoto').addEventListener('click', function () { setMode('photo'); });

  /* ---------- 文案模式 ---------- */
  var input = $('sentence');
  function updateCounter() {
    $('counter').textContent = input.value.length + '/' + MAXLEN;
  }
  input.addEventListener('input', updateCounter);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && window.matchMedia('(pointer:fine)').matches) {
      e.preventDefault();
      runText(input.value);
    }
  });

  function renderChips() {
    var box = $('exampleChips');
    EXAMPLES.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.textContent = t;
      b.addEventListener('click', function () {
        input.value = t;
        updateCounter();
        try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
      });
      box.appendChild(b);
    });
  }

  /* ---------- 结果区 ---------- */
  function showResult() {
    resultEl.hidden = false;
    resultEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function drawActive() {
    outCtx.save();
    outCtx.clearRect(0, 0, P.W, P.H);
    outCtx.drawImage(state.activeView === 'ai' && state.aiReady ? state.aiCanvas : state.localCanvas, 0, 0);
    outCtx.restore();
  }
  function setEngineTabs(mode) {
    if (mode === 'text') {
      engineTabs.hidden = false;
      tabLocal.hidden = false; tabAi.hidden = false;
    } else {
      engineTabs.hidden = true;
    }
  }
  function setTabActive(view) {
    tabLocal.classList.toggle('active', view === 'local');
    tabAi.classList.toggle('active', view === 'ai');
  }
  function setAiTab(cls, label) {
    tabAi.classList.remove('busy', 'ready', 'fail');
    if (cls) tabAi.classList.add(cls);
    aiTabState.textContent = label;
  }
  function setNote(text, good) {
    noteEl.textContent = text;
    noteEl.classList.toggle('good', !!good);
  }

  engineTabs.addEventListener('click', function (e) {
    var btn = e.target.closest('.engine-tab');
    if (!btn || state.resultMode !== 'text') return;
    state.aiTouched = true;
    if (btn.getAttribute('data-engine') === 'local') {
      state.activeView = 'local';
      drawActive(); setTabActive('local'); setNote(state.noteLocal, false);
    } else if (state.aiReady) {
      state.activeView = 'ai';
      drawActive(); setTabActive('ai'); setNote(state.noteAi, true);
    } else if (btn.classList.contains('fail')) {
      toast('AI 通道今天排满了，先看本机海报 ✦');
    } else {
      toast('AI 还在画，马上就好…');
    }
  });

  function runText(raw) {
    var text = String(raw || '').replace(/\s*\n\s*/g, ' ').trim();
    if (!text) { toast('先写一句想说的话～'); input.focus(); return; }
    if (text.length > MAXLEN) text = text.slice(0, MAXLEN);
    state.text = text;
    var gen = ++state.genId;
    if (state.aiAbort) { try { state.aiAbort.abort(); } catch (e) { /* ignore */ } }
    state.aiAbort = null;

    // —— 本机海报：秒出 ——
    var seed = (Math.random() * 0xFFFFFFFF) >>> 0;
    var variant = state.variantCounter++ % P.VARIANT_NAMES.length;
    var used = P.composePoster(state.localCanvas, text, seed, variant);
    state.resultMode = 'text';
    state.aiReady = false;
    state.aiTouched = false;
    state.activeView = 'local';
    state.noteLocal = '本机生成 · ' + P.VARIANT_NAMES[used] + ' · 低清颗粒 + 千禧排版 · 不联网也能出图';
    state.noteAi = '';
    setEngineTabs('text');
    setTabActive('local');
    setAiTab('busy', '绘制中…');
    setNote(state.noteLocal, false);
    drawActive();
    showResult();
    saveHistory(text);

    // —— AI 插画：后台通道 ——
    var ac = new AbortController();
    state.aiAbort = ac;
    AI.generate(text, seed, {
      onStatus: function (s) {
        if (gen !== state.genId) return;
        setAiTab('busy', s === 'flux' ? '绘制中…' : '排队中…');
      },
      onWait: function (w) {
        if (gen !== state.genId) return;
        setAiTab('busy', '排队 ' + w + 's');
        if (state.activeView !== 'ai') setNote('AI 通道在排队（约 ' + w + ' 秒）… 本机海报已经出炉，先看这个 ✦');
      },
      onImage: function (blob, engine) {
        if (gen !== state.genId) return;
        var url = URL.createObjectURL(blob);
        var img = new Image();
        img.onload = function () {
          URL.revokeObjectURL(url);
          if (gen !== state.genId) return;
          try { PH.composeAi(state.aiCanvas, img, text, seed); } catch (e) { aiFail(); return; }
          state.aiReady = true;
          state.noteAi = 'AI 生成 · ' + (engine === 'flux' ? 'FLUX.1-schnell 公共算力' : 'Pollinations 公共算力') + ' + 你的原话排版';
          setAiTab('ready', engine === 'flux' ? '✦ FLUX.1 就绪' : '✦ 就绪');
          if (!state.aiTouched) {
            state.activeView = 'ai';
            drawActive(); setTabActive('ai'); setNote(state.noteAi, true);
          }
        };
        img.onerror = function () { URL.revokeObjectURL(url); if (gen === state.genId) aiFail(); };
        img.src = url;
      },
      onFail: function () { if (gen === state.genId) aiFail(); }
    }, ac.signal);

    function aiFail() {
      state.aiReady = false;
      setAiTab('fail', '通道繁忙');
      if (state.activeView !== 'ai') setNote('AI 通道今天排满了，本机海报照常 Y2K ✦');
    }
  }

  $('btnText').addEventListener('click', function () { runText(input.value); });

  /* ---------- 照片模式 ---------- */
  var photoInput = $('photoInput');
  var dropzone = $('dropzone');

  function processFile(f) {
    if (!f) return;
    if (f.type && f.type.indexOf('image/') !== 0) { toast('这好像不是图片文件'); return; }
    var url = URL.createObjectURL(f);
    var img = new Image();
    img.onload = function () {
      if (state.photoUrl) URL.revokeObjectURL(state.photoUrl);
      state.photoUrl = url;
      state.photoImg = img;
      $('photoThumb').src = url;
      $('photoName').textContent = f.name || 'photo';
      $('photoPicked').hidden = false;
      dropzone.hidden = true;
      runPhoto(true);
    };
    img.onerror = function () { URL.revokeObjectURL(url); toast('这张图片打不开，换一张试试'); };
    img.src = url;
  }

  function runPhoto(reroll) {
    if (!state.photoImg) { photoInput.click(); return; }
    if (reroll) state.photoSeed = (Math.random() * 0xFFFFFFFF) >>> 0;
    PH.composePhoto(state.localCanvas, state.photoImg, state.preset, state.photoSeed);
    state.resultMode = 'photo';
    state.aiReady = false;
    state.activeView = 'local';
    state.noteLocal = '本机 CCD 滤镜 · ' + PRESET_NAMES[state.preset] + ' · 照片不上传 · 无需联网';
    setEngineTabs('photo');
    setNote(state.noteLocal, false);
    drawActive();
    showResult();
  }

  dropzone.addEventListener('click', function () { photoInput.click(); });
  $('btnChangePhoto').addEventListener('click', function () { photoInput.click(); });
  photoInput.addEventListener('change', function () {
    var f = photoInput.files && photoInput.files[0];
    processFile(f);
    photoInput.value = '';
  });
  ['dragenter', 'dragover'].forEach(function (ev) {
    dropzone.addEventListener(ev, function (e) { e.preventDefault(); dropzone.classList.add('drag'); });
  });
  ['dragleave', 'drop'].forEach(function (ev) {
    dropzone.addEventListener(ev, function (e) { e.preventDefault(); dropzone.classList.remove('drag'); });
  });
  dropzone.addEventListener('drop', function (e) {
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    processFile(f);
  });

  $('presetChips').addEventListener('click', function (e) {
    var chip = e.target.closest('.chip.preset');
    if (!chip) return;
    state.preset = chip.getAttribute('data-preset');
    Array.prototype.forEach.call($('presetChips').querySelectorAll('.chip'), function (c) {
      c.classList.toggle('active', c === chip);
    });
    if (state.photoImg) runPhoto(false);
  });

  $('btnPhoto').addEventListener('click', function () {
    if (!state.photoImg) { photoInput.click(); return; }
    runPhoto(true);
  });

  /* ---------- 底部操作 ---------- */
  $('btnAgain').addEventListener('click', function () {
    if (state.resultMode === 'text') {
      var t = input.value.trim() || state.text;
      runText(t);
    } else if (state.resultMode === 'photo') {
      runPhoto(true);
    }
  });

  $('btnDownload').addEventListener('click', function () {
    outCanvas.toBlob(function (blob) {
      if (!blob) { toast('保存失败，可以长按图片保存'); return; }
      var d = new Date();
      var stamp = String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
      var a = document.createElement('a');
      a.download = 'y2k-express-' + stamp + '-' + Math.floor(100 + Math.random() * 900) + '.png';
      a.href = URL.createObjectURL(blob);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      toast('开始保存 ✦ 没反应就长按图片保存');
    }, 'image/png');
  });

  /* ---------- 本机显影记录（只存文字模式的缩略图，不存照片） ---------- */
  function loadHistory() {
    try {
      var raw = localStorage.getItem(HIST_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      state.history = Array.isArray(arr) ? arr.filter(function (x) { return x && x.t && x.thumb; }) : [];
    } catch (e) { state.history = []; }
  }
  function persistHistory() {
    try { localStorage.setItem(HIST_KEY, JSON.stringify(state.history)); } catch (e) { /* 满了就算了 */ }
  }
  function makeThumb() {
    var c = document.createElement('canvas');
    c.width = 258; c.height = 344;
    c.getContext('2d').drawImage(state.localCanvas, 0, 0, 258, 344);
    try { return c.toDataURL('image/jpeg', 0.72); } catch (e) { return ''; }
  }
  function saveHistory(text) {
    var thumb = makeThumb();
    if (!thumb) return;
    state.history = state.history.filter(function (x) { return x.t !== text; });
    state.history.unshift({ t: text, thumb: thumb });
    if (state.history.length > 10) state.history.length = 10;
    persistHistory();
    renderHistory();
  }
  function renderHistory() {
    var strip = $('historyStrip');
    strip.innerHTML = '';
    $('history').hidden = state.history.length === 0;
    state.history.forEach(function (item) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'history-item';
      b.title = item.t;
      var im = document.createElement('img');
      im.alt = item.t;
      im.src = item.thumb;
      b.appendChild(im);
      b.addEventListener('click', function () {
        input.value = item.t;
        updateCounter();
        runText(item.t);
      });
      strip.appendChild(b);
    });
  }
  $('btnClearHistory').addEventListener('click', function () {
    state.history = [];
    persistHistory();
    renderHistory();
    toast('已清空这台设备上的显影记录');
  });

  /* ---------- 启动 ---------- */
  renderChips();
  loadHistory();
  renderHistory();
  updateCounter();
  // 提前唤醒 AI 公共空间，省得第一次等冷启动
  setTimeout(function () { AI.warmup(); }, 800);
})();
