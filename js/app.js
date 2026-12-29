/* 千禧显影机 · 页面交互（登录 / 显影 / 记录 / 我的） */
(function () {
  'use strict';
  var P = window.Y2KPoster, PH = window.Y2KPhoto, AI = window.Y2KAi, Api = window.Y2KApi;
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
  var AVATARS = [
    { e: '💿', g: 'linear-gradient(135deg,#8f7bff,#5aa8ff)' },
    { e: '🌙', g: 'linear-gradient(135deg,#6a7bff,#9b6bff)' },
    { e: '⭐', g: 'linear-gradient(135deg,#ffb35c,#ff7ba8)' },
    { e: '🌸', g: 'linear-gradient(135deg,#ff8bd8,#ffb3c7)' },
    { e: '🫧', g: 'linear-gradient(135deg,#5ad1f5,#7a9bff)' },
    { e: '🍒', g: 'linear-gradient(135deg,#ff6b81,#ff9f6b)' },
    { e: '🎀', g: 'linear-gradient(135deg,#ff8bd8,#8a7dff)' },
    { e: '🦋', g: 'linear-gradient(135deg,#7a8cff,#38c8f5)' },
    { e: '🪩', g: 'linear-gradient(135deg,#b78bff,#ff8bd8)' },
    { e: '🍧', g: 'linear-gradient(135deg,#ffa1c9,#8fd3ff)' },
    { e: '🐱', g: 'linear-gradient(135deg,#ffc46b,#ff8bd8)' },
    { e: '🛸', g: 'linear-gradient(135deg,#4f8bff,#38c8f5)' },
    { e: '📞', g: 'linear-gradient(135deg,#8a7dff,#ff8bd8)' },
    { e: '💖', g: 'linear-gradient(135deg,#ff7ba8,#ffb35c)' },
    { e: '🧿', g: 'linear-gradient(135deg,#3fa9ff,#7a5cff)' },
    { e: '🌈', g: 'linear-gradient(135deg,#ff8bd8,#ffe08a)' }
  ];
  var AI_STATUS_LABEL = { deepseek: 'DeepSeek 想画面…', doubao: '豆包绘制中…', modelscope: 'ModelScope…', zhipu: '智谱绘制中…', flux: '绘制中…', pollinations: '排队中…' };
  var ENGINE_LABEL = { doubao: '豆包 Seedream 在线生成', modelscope: 'ModelScope 在线生成', zhipu: '智谱 CogView 在线生成', flux: 'FLUX.1-schnell 公共算力', pollinations: 'Pollinations 公共算力' };
  var ENGINE_TAB = { doubao: '✦ 豆包就绪', modelscope: '✦ 就绪', zhipu: '✦ 智谱就绪', flux: '✦ FLUX.1 就绪', pollinations: '✦ 就绪' };
  var AI_FAIL = {
    ark_billing: { tab: '豆包欠费', note: '豆包的火山方舟账号欠费了，AI 插画暂停 —— 去火山引擎费用中心充值就能恢复；本机海报照常 Y2K ✦' },
    ark_quota: { tab: '豆包没额度', note: '豆包的免费额度用完了 —— 到火山方舟控制台开通按量付费后恢复；本机海报照常 Y2K ✦' },
    ark_forbidden: { tab: '豆包未开通', note: '豆包的 Key 无效或模型没开通 —— 去火山方舟控制台检查；本机海报照常 Y2K ✦' },
    zhipu_auth: { tab: '智谱 Key 错', note: '智谱的 API Key 不对 —— 检查 Supabase 里的 ZHIPU_API_KEY；本机海报照常 Y2K ✦' },
    zhipu_quota: { tab: '智谱没额度', note: '智谱的免费额度或余额用完了；本机海报照常 Y2K ✦' },
    zhipu_timeout: { tab: '智谱超时', note: '智谱免费模型这次 75 秒没回话 —— 过一会儿再冲一张；本机海报照常 Y2K ✦' },
    zhipu_busy: { tab: '智谱太忙', note: '智谱免费模型这会儿访问量太大 —— 等半分钟再冲一张；本机海报照常 Y2K ✦' },
    zhipu_safe: { tab: '被拦截', note: '这句话被智谱的内容安全拦了，换个说法再冲；本机海报照常 Y2K ✦' },
    zhipu_dl: { tab: '取图失败', note: '智谱画好了但图片没传回来 —— 再冲一张试试；本机海报照常 Y2K ✦' },
    ms_auth: { tab: 'MS 未授权', note: 'ModelScope 令牌不对或还没绑定实名阿里云账号；本机海报照常 Y2K ✦' },
    ms_quota: { tab: 'MS 没额度', note: 'ModelScope 今天的免费额度用完了；本机海报照常 Y2K ✦' },
    ai_limit: { tab: '次数用完', note: '今天的 AI 次数用完了，明天再来；本机海报照常 Y2K ✦' },
    unauthorized: { tab: '请重新登录', note: '登录过期了，重新登录后再冲印；本机海报照常 Y2K ✦' },
    ai_not_configured: { tab: '没配置', note: 'AI 模型还没配置好；本机海报照常 Y2K ✦' },
    ai_upstream: { tab: '通道繁忙', note: 'AI 画家暂时没空，本机海报照常 Y2K ✦' }
  };
  var AI_SKIP_SHORT = {
    ark_billing: '豆包欠费', ark_quota: '豆包没额度', ark_forbidden: '豆包没开通',
    zhipu_auth: '智谱 Key 不对', zhipu_quota: '智谱没额度',
    zhipu_timeout: '智谱超时', zhipu_busy: '智谱太忙', zhipu_safe: '智谱拦截', zhipu_dl: '智谱取图失败',
    ms_auth: 'ModelScope 未授权', ms_quota: 'ModelScope 没额度', ai_not_configured: '模型没配置'
  };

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
    aiSkips: [],
    failTab: '',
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

  /* ================= 登录 / 账号 ================= */

  var authMode = 'login';
  var authBusy = false;

  function setAuthMode(m) {
    authMode = m;
    Array.prototype.forEach.call($('authSeg').querySelectorAll('.seg-btn'), function (b) {
      b.classList.toggle('active', b.getAttribute('data-auth') === m);
    });
    $('btnAuthSubmit').textContent = m === 'login' ? '登录' : '注册并进入';
    $('authPass').setAttribute('autocomplete', m === 'login' ? 'current-password' : 'new-password');
    hideAuthErr();
  }
  function showAuthErr(msg) { var el = $('authErr'); el.textContent = msg; el.hidden = false; }
  function hideAuthErr() { $('authErr').hidden = true; }

  $('authSeg').addEventListener('click', function (e) {
    var b = e.target.closest('.seg-btn');
    if (b) setAuthMode(b.getAttribute('data-auth'));
  });
  $('btnAuthSubmit').addEventListener('click', submitAuth);
  $('authPass').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) submitAuth(); });
  $('authUser').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) $('authPass').focus(); });

  async function submitAuth() {
    if (authBusy) return;
    var username = $('authUser').value.trim();
    var password = $('authPass').value;
    if (username.length < 2) { showAuthErr('先填用户名（2–20 位）'); return; }
    if (password.length < 6) { showAuthErr('密码至少 6 位'); return; }
    authBusy = true;
    var btn = $('btnAuthSubmit');
    var oldText = btn.textContent;
    btn.disabled = true; btn.textContent = '请稍候…';
    hideAuthErr();
    var res = await Api.request('POST', authMode === 'login' ? '/api/auth/login' : '/api/auth/register',
      { body: { username: username, password: password }, token: '' });
    if (!res.ok && res.status === 401 && authMode === 'login') {
      // 不是普通账号 → 再试管理员账号（管理员在同一个登录框进入后台）
      var adm = await Api.request('POST', '/api/admin/login', { body: { username: username, password: password }, token: '' });
      if (adm.ok && adm.data && adm.data.token) {
        Api.saveAdmin({ token: adm.data.token, admin: adm.data.admin, expires_at: adm.data.expires_at });
        authBusy = false; btn.disabled = false; btn.textContent = oldText;
        $('authPass').value = '';
        enterAdmin();
        toast('管理员已登录，进入后台');
        return;
      }
    }
    authBusy = false; btn.disabled = false; btn.textContent = oldText;
    if (!res.ok || !res.data || !res.data.token) {
      showAuthErr(Api.errorText(res, '登录失败，稍后再试'));
      return;
    }
    Api.saveAuth({ token: res.data.token, user: res.data.user });
    $('authPass').value = '';
    enterMain();
    toast(authMode === 'login' ? '欢迎回来，' + res.data.user.name : '注册成功，欢迎你 ' + res.data.user.name);
  }

  $('btnGuest').addEventListener('click', async function () {
    if (authBusy) return;
    authBusy = true;
    var btn = $('btnGuest');
    btn.disabled = true; btn.textContent = '正在进入…';
    hideAuthErr();
    var res = await Api.request('POST', '/api/auth/guest', { body: {}, token: '' });
    authBusy = false; btn.disabled = false; btn.textContent = '游客登录，先逛逛';
    if (!res.ok || !res.data || !res.data.token) {
      showAuthErr(Api.errorText(res, '游客通道暂时进不去，稍后再试'));
      return;
    }
    Api.saveAuth({ token: res.data.token, user: res.data.user });
    enterMain();
    toast('已用游客身份进入，随便逛逛吧');
  });

  function showView(id) {
    $('viewAuth').hidden = id !== 'auth';
    $('viewMain').hidden = id !== 'main';
    $('viewAdmin').hidden = id !== 'admin';
  }
  function enterMain() {
    renderUser();
    renderMe();
    showView('main');
    switchTab('make');
    setTimeout(function () { AI.warmup(); }, 600);
  }
  function leaveToAuth() {
    showView('auth');
    setAuthMode('login');
  }

  function currentUser() {
    var a = Api.loadAuth();
    return (a && a.user) || null;
  }
  function firstChar(name) {
    return String(name || '游').trim().charAt(0) || '游';
  }
  function avatarPresetIndex(a) {
    var m = typeof a === 'string' && a.match(/^p(\d\d)$/);
    return m ? parseInt(m[1], 10) - 1 : -1;
  }
  function isAvatarData(a) {
    return typeof a === 'string' && a.indexOf('data:image/') === 0;
  }
  /* avatar: null / 'p01'–'p16' / 'data:image/...' */
  function applyAvatar(el, avatar, name) {
    if (!el) return;
    el.removeAttribute('style');
    el.classList.remove('av-emoji', 'av-img');
    el.textContent = '';
    if (isAvatarData(avatar)) {
      el.classList.add('av-img');
      var img = document.createElement('img');
      img.alt = '';
      img.src = avatar;
      el.appendChild(img);
      return;
    }
    var idx = avatarPresetIndex(avatar);
    if (idx >= 0 && AVATARS[idx]) {
      el.classList.add('av-emoji');
      el.style.background = AVATARS[idx].g;
      el.textContent = AVATARS[idx].e;
      return;
    }
    el.textContent = firstChar(name);
  }
  function renderUser() {
    var u = currentUser();
    if (!u) return;
    $('userName').textContent = u.name;
    applyAvatar($('userAvatar'), u.avatar, u.name);
  }
  function renderMe() {
    var u = currentUser();
    if (!u) return;
    $('meName').textContent = u.name;
    applyAvatar($('meAvatar'), u.avatar, u.name);
    var isGuest = u.kind === 'guest';
    $('meKind').textContent = isGuest ? '游客' : '账号用户';
    $('meKind').classList.toggle('guest', isGuest);
    $('meGens').textContent = u.gens || 0;
    var days = 1;
    if (u.created_at) {
      var t = Date.parse(u.created_at);
      if (!isNaN(t)) days = Math.max(1, Math.ceil((Date.now() - t) / 86400000));
    }
    $('meDays').textContent = days;
  }

  async function refreshMe() {
    var auth = Api.loadAuth();
    if (!auth || !auth.token) return;
    var res = await Api.request('GET', '/api/auth/me');
    if (res.ok && res.data && res.data.user) {
      auth.user = res.data.user;
      Api.saveAuth(auth);
      renderUser();
      renderMe();
    } else if (res.status === 401) {
      Api.clearAuth();
      leaveToAuth();
      toast('登录已过期，请重新登录');
    }
  }

  /* ================= 编辑资料：昵称 + 头像（游客和账号都能改） ================= */

  var pmAvatar = null;   // 正在编辑的头像：null=默认 / 'p01'–'p16' / 'data:image/...'
  var pmSaving = false;

  function pmErr(msg) { var el = $('pmErr'); el.textContent = msg; el.hidden = false; }
  function hidePmErr() { $('pmErr').hidden = true; }

  function renderAvatarTiles() {
    var grid = $('pmAvatars');
    grid.innerHTML = '';
    var u = currentUser() || {};
    var isData = isAvatarData(pmAvatar);
    var activeIdx = avatarPresetIndex(pmAvatar);

    var def = document.createElement('button');
    def.type = 'button';
    def.title = '默认头像';
    def.className = 'av-tile' + (pmAvatar === null || pmAvatar === '' ? ' active' : '');
    def.style.background = 'var(--grad-2)';
    def.textContent = firstChar($('pmName').value || u.name);
    def.addEventListener('click', function () { pmAvatar = null; hidePmErr(); renderAvatarTiles(); });
    grid.appendChild(def);

    AVATARS.forEach(function (a, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.title = '头像 ' + (i + 1);
      b.className = 'av-tile' + (activeIdx === i ? ' active' : '');
      b.style.background = a.g;
      b.textContent = a.e;
      b.addEventListener('click', function () {
        pmAvatar = 'p' + String(i + 1).padStart(2, '0');
        hidePmErr();
        renderAvatarTiles();
      });
      grid.appendChild(b);
    });

    var up = document.createElement('button');
    up.type = 'button';
    up.title = '上传自己的照片当头像';
    up.className = 'av-tile upload' + (isData ? ' active' : '');
    if (isData) {
      var im = document.createElement('img');
      im.alt = '';
      im.src = pmAvatar;
      up.appendChild(im);
    } else {
      var plus = document.createElement('span');
      plus.textContent = '＋';
      var cap = document.createElement('span');
      cap.className = 'av-cap';
      cap.textContent = '上传';
      up.appendChild(plus);
      up.appendChild(cap);
    }
    up.addEventListener('click', function () { $('pmFile').click(); });
    grid.appendChild(up);
  }

  function pmPickFile(f) {
    if (!f) return;
    if (f.type && f.type.indexOf('image/') !== 0) { pmErr('这好像不是图片文件'); return; }
    var url = URL.createObjectURL(f);
    var img = new Image();
    img.onload = function () {
      URL.revokeObjectURL(url);
      try {
        var S = 192;
        var c = document.createElement('canvas');
        c.width = S; c.height = S;
        var ctx = c.getContext('2d');
        var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
        var side = Math.min(iw, ih);
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, (iw - side) / 2, (ih - side) / 2, side, side, 0, 0, S, S);
        var q = 0.82, data = c.toDataURL('image/jpeg', q);
        while (data.length > 56000 && q > 0.4) {
          q -= 0.12;
          data = c.toDataURL('image/jpeg', q);
        }
        if (data.length > 60000) { pmErr('这张图压不小，换一张试试'); return; }
        pmAvatar = data;
        hidePmErr();
        renderAvatarTiles();
      } catch (e) {
        pmErr('这张图片处理不了，换一张试试');
      }
    };
    img.onerror = function () { URL.revokeObjectURL(url); pmErr('这张图片打不开，换一张试试'); };
    img.src = url;
  }

  function openProfile() {
    var u = currentUser();
    if (!u) { leaveToAuth(); return; }
    pmAvatar = typeof u.avatar === 'string' && u.avatar ? u.avatar : null;
    $('pmName').value = u.name || '';
    hidePmErr();
    renderAvatarTiles();
    $('profileModal').hidden = false;
  }
  function closeProfile() { $('profileModal').hidden = true; }

  $('btnEditProfile').addEventListener('click', openProfile);
  $('pmClose').addEventListener('click', closeProfile);
  $('pmCancel').addEventListener('click', closeProfile);
  $('profileModal').addEventListener('click', function (e) {
    if (e.target === $('profileModal')) closeProfile();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !$('profileModal').hidden) closeProfile();
  });
  $('pmName').addEventListener('input', function () {
    if (pmAvatar === null || pmAvatar === '') renderAvatarTiles();
  });
  $('pmFile').addEventListener('change', function () {
    var f = $('pmFile').files && $('pmFile').files[0];
    $('pmFile').value = '';
    pmPickFile(f);
  });
  $('pmSave').addEventListener('click', saveProfile);

  async function saveProfile() {
    if (pmSaving) return;
    var name = $('pmName').value.replace(/\s+/g, ' ').trim();
    if (!name) { pmErr('昵称不能是空的'); return; }
    if (name.length > 20) { pmErr('昵称最多 20 个字'); return; }
    pmSaving = true;
    var btn = $('pmSave');
    var old = btn.textContent;
    btn.disabled = true; btn.textContent = '保存中…';
    hidePmErr();
    var res = await Api.request('POST', '/api/auth/profile', {
      body: { name: name, avatar: pmAvatar },
      timeout: 20000
    });
    pmSaving = false; btn.disabled = false; btn.textContent = old;
    if (!res.ok || !res.data || !res.data.user) {
      if (res.status === 401) {
        Api.clearAuth(); closeProfile(); leaveToAuth();
        toast('登录已过期，请重新登录');
        return;
      }
      pmErr(Api.errorText(res, '保存失败，稍后再试'));
      return;
    }
    var auth = Api.loadAuth();
    if (auth) {
      auth.user = res.data.user;
      Api.saveAuth(auth);
    }
    renderUser();
    renderMe();
    closeProfile();
    toast('资料已更新');
  }

  var activeTab = 'make';
  function switchTab(tab) {
    activeTab = tab;
    $('pageMake').hidden = tab !== 'make';
    $('pageHistory').hidden = tab !== 'history';
    $('pageMe').hidden = tab !== 'me';
    Array.prototype.forEach.call(document.querySelectorAll('.tab-btn'), function (b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === tab);
    });
    if (tab === 'history') renderHistory();
    if (tab === 'me') refreshMe();
    window.scrollTo({ top: 0 });
  }
  document.querySelector('.tabbar').addEventListener('click', function (e) {
    var b = e.target.closest('.tab-btn');
    if (b) switchTab(b.getAttribute('data-tab'));
  });
  $('userChip').addEventListener('click', function () { switchTab('me'); });

  $('btnLogout').addEventListener('click', async function () {
    var auth = Api.loadAuth();
    if (auth && auth.token) {
      try { await Api.request('POST', '/api/auth/logout', { body: {} }); } catch (e) { /* ignore */ }
    }
    Api.clearAuth();
    leaveToAuth();
    toast('已退出登录');
  });

  function bumpGenCount() {
    var auth = Api.loadAuth();
    if (!auth || !auth.token) return;
    Api.request('POST', '/api/gen', { body: {} }).then(function (res) {
      if (res.ok && res.data && typeof res.data.gens === 'number') {
        var a = Api.loadAuth();
        if (a && a.user) {
          a.user.gens = res.data.gens;
          Api.saveAuth(a);
          renderMe();
        }
      }
    });
  }

  /* ================= 模式切换 ================= */

  function setMode(m) {
    state.mode = m;
    var isText = m === 'text';
    $('modeText').classList.toggle('active', isText);
    $('modePhoto').classList.toggle('active', !isText);
    $('panelText').hidden = !isText;
    $('panelPhoto').hidden = isText;
  }
  $('modeText').addEventListener('click', function () { setMode('text'); });
  $('modePhoto').addEventListener('click', function () { setMode('photo'); });

  /* ================= 文案模式 ================= */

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

  /* ================= 结果区 ================= */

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
    engineTabs.hidden = mode !== 'text';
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
  function setNote(text) {
    noteEl.textContent = text;
  }

  engineTabs.addEventListener('click', function (e) {
    var btn = e.target.closest('.seg-btn');
    if (!btn || state.resultMode !== 'text') return;
    state.aiTouched = true;
    if (btn.getAttribute('data-engine') === 'local') {
      state.activeView = 'local';
      drawActive(); setTabActive('local'); setNote(state.noteLocal);
    } else if (state.aiReady) {
      state.activeView = 'ai';
      drawActive(); setTabActive('ai'); setNote(state.noteAi);
    } else if (btn.classList.contains('fail')) {
      toast('AI 插画没成：' + (state.failTab || '通道繁忙') + '，先看本机海报 ✦');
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
    state.aiSkips = [];
    state.failTab = '';
    setEngineTabs('text');
    setTabActive('local');
    setAiTab('busy', '绘制中…');
    setNote(state.noteLocal);
    drawActive();
    showResult();
    saveHistory(text);
    bumpGenCount();

    // —— AI 插画：后台通道 ——
    var ac = new AbortController();
    state.aiAbort = ac;
    AI.generate(text, seed, {
      onStatus: function (s) {
        if (gen !== state.genId) return;
        setAiTab('busy', AI_STATUS_LABEL[s] || '排队中…');
      },
      onProgress: function (sec) {
        if (gen !== state.genId || sec < 1) return;
        setAiTab('busy', 'ModelScope ' + sec + 's');
      },
      onWait: function (w) {
        if (gen !== state.genId) return;
        setAiTab('busy', '排队 ' + w + 's');
        if (state.activeView !== 'ai') setNote('AI 通道在排队（约 ' + w + ' 秒）… 本机海报已经出炉，先看这个 ✦');
      },
      onSkip: function (id, code) {
        if (gen !== state.genId) return;
        var s = AI_SKIP_SHORT[code] || (id + ' 不可用');
        if (state.aiSkips.indexOf(s) < 0) state.aiSkips.push(s);
      },
      onImage: function (blob, engine, via) {
        if (gen !== state.genId) return;
        var url = URL.createObjectURL(blob);
        var img = new Image();
        img.onload = function () {
          URL.revokeObjectURL(url);
          if (gen !== state.genId) return;
          try {
            PH.composeAi(state.aiCanvas, img, text, seed, engine === 'pollinations' ? 0.07 : 0);
          } catch (e) { aiFail(); return; }
          state.aiReady = true;
          state.noteAi = 'AI 生成 · ' + (ENGINE_LABEL[engine] || ENGINE_LABEL.pollinations) +
            (via === 'deepseek' ? ' · DeepSeek 润色画面' : '') + ' + 你的原话排版' +
            (state.aiSkips.length ? '（' + state.aiSkips.join('、') + '，已跳过）' : '');
          setAiTab('ready', ENGINE_TAB[engine] || '✦ 就绪');
          if (!state.aiTouched) {
            state.activeView = 'ai';
            drawActive(); setTabActive('ai'); setNote(state.noteAi);
          }
        };
        img.onerror = function () { URL.revokeObjectURL(url); if (gen === state.genId) aiFail(); };
        img.src = url;
      },
      onFail: function (code) { if (gen === state.genId) aiFail(code); }
    }, ac.signal);

    function aiFail(code) {
      state.aiReady = false;
      var info = AI_FAIL[code] || AI_FAIL.ai_upstream;
      state.failTab = info.tab;
      setAiTab('fail', info.tab);
      if (state.activeView !== 'ai') setNote(info.note);
    }
  }

  $('btnText').addEventListener('click', function () { runText(input.value); });

  /* ================= 照片模式 ================= */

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
    setNote(state.noteLocal);
    drawActive();
    showResult();
    bumpGenCount();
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

  /* ================= 底部操作 ================= */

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

  /* ================= 本机显影记录（只存文字模式的缩略图，不存照片） ================= */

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
    if (activeTab === 'history') renderHistory();
  }
  function renderHistory() {
    var grid = $('historyGrid');
    grid.innerHTML = '';
    var has = state.history.length > 0;
    $('historyEmpty').hidden = has;
    $('btnClearHistory').hidden = !has;
    state.history.forEach(function (item) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'history-card';
      var im = document.createElement('img');
      im.alt = item.t;
      im.src = item.thumb;
      var s = document.createElement('span');
      s.textContent = item.t;
      b.appendChild(im);
      b.appendChild(s);
      b.addEventListener('click', function () {
        switchTab('make');
        input.value = item.t;
        updateCounter();
        runText(item.t);
      });
      grid.appendChild(b);
    });
  }
  $('btnClearHistory').addEventListener('click', function () {
    state.history = [];
    persistHistory();
    renderHistory();
    toast('已清空这台设备上的显影记录');
  });

  /* ================= 管理后台（管理员账号登录后在同一页面显示） ================= */

  function pad2(n) { return String(n).padStart(2, '0'); }
  function fmtTime(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function adminToken() {
    var a = Api.loadAdmin();
    return (a && a.token) || '';
  }
  function enterAdmin() {
    showView('admin');
    window.scrollTo({ top: 0 });
    loadAdminOverview();
  }
  async function loadAdminOverview() {
    var res = await Api.request('GET', '/api/admin/overview', { token: adminToken() });
    if (res.status === 401) {
      Api.clearAdmin();
      leaveToAuth();
      toast('管理员登录已过期，请重新登录');
      return;
    }
    if (!res.ok || !res.data || !res.data.totals) {
      toast(Api.errorText(res, '数据加载失败，稍后再试'));
      return;
    }
    renderAdminOverview(res.data);
  }
  function renderAdminOverview(data) {
    var t = data.totals;
    $('stUsers').textContent = t.users;
    $('stGens').textContent = t.gens;
    $('stTodayActive').textContent = t.today_active;
    $('stTodayGens').textContent = t.today_gens;
    $('stAccounts').textContent = t.accounts;
    $('stGuests').textContent = t.guests;
    $('admUpdated').textContent = '更新于 ' + fmtTime(data.generated_at);

    var list = $('userList');
    list.innerHTML = '';
    if (!data.users || !data.users.length) {
      var empty = document.createElement('div');
      empty.className = 'empty';
      empty.innerHTML = '<b>✦</b>还没有人登录过';
      list.appendChild(empty);
      return;
    }
    data.users.forEach(function (u) {
      var row = document.createElement('div');
      row.className = 'user-row';

      var av = document.createElement('span');
      av.className = 'u-av';
      applyAvatar(av, u.avatar, u.name);
      row.appendChild(av);

      var main = document.createElement('div');
      main.className = 'u-main';
      var nameEl = document.createElement('div');
      nameEl.className = 'u-name';
      var nm = document.createElement('span');
      nm.textContent = u.name;
      var badge = document.createElement('span');
      badge.className = 'badge' + (u.kind === 'guest' ? ' guest' : '');
      badge.textContent = u.kind === 'guest' ? '游客' : '账号';
      nameEl.appendChild(nm);
      nameEl.appendChild(badge);

      var sub = document.createElement('div');
      sub.className = 'u-sub';
      var parts = ['注册 ' + fmtTime(u.created_at), '最近活跃 ' + fmtTime(u.last_seen_at)];
      if (u.last_gen_at) parts.push('最近生成 ' + fmtTime(u.last_gen_at));
      sub.textContent = parts.join(' · ');

      main.appendChild(nameEl);
      main.appendChild(sub);

      var gens = document.createElement('div');
      gens.className = 'u-gens';
      gens.textContent = String(u.gens);
      var unit = document.createElement('small');
      unit.textContent = '次';
      gens.appendChild(unit);

      row.appendChild(main);
      row.appendChild(gens);
      list.appendChild(row);
    });
  }
  $('btnAdmRefresh').addEventListener('click', function () {
    loadAdminOverview();
    toast('已刷新');
  });
  $('btnAdminLogout').addEventListener('click', async function () {
    try { await Api.request('POST', '/api/admin/logout', { body: {}, token: adminToken() }); } catch (e) { /* ignore */ }
    Api.clearAdmin();
    leaveToAuth();
    toast('已退出管理后台');
  });

  /* ================= 启动 ================= */

  renderChips();
  loadHistory();
  updateCounter();
  var savedAuth = Api.loadAuth();
  if (adminToken()) {
    enterAdmin();
  } else if (savedAuth && savedAuth.token) {
    enterMain();
    refreshMe();
  } else {
    leaveToAuth();
  }
})();
