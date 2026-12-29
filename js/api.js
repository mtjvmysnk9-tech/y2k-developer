/* 千禧显影机 · 接口小工具（登录令牌存取 + JSON 请求 + 错误文案） */
(function (global) {
  'use strict';
  var cfg = global.Y2K_CONFIG || {};
  var params = new URLSearchParams(global.location.search);
  var BASE = String(params.get('api') || cfg.apiBase || '').replace(/\/+$/, '');
  var AUTH_KEY = 'y2k_auth_v2';
  var ADMIN_KEY = 'y2k_admin_v2';

  function read(key) {
    try { var raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ }
  }
  function remove(key) {
    try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
  }

  function loadAuth() { return read(AUTH_KEY); }
  function saveAuth(a) { write(AUTH_KEY, a); }
  function clearAuth() { remove(AUTH_KEY); }

  async function request(method, path, opts) {
    opts = opts || {};
    var token = opts.token !== undefined ? opts.token : (loadAuth() || {}).token;
    var headers = {};
    var init = { method: method, headers: headers };
    if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(opts.body);
    }
    if (token) headers['Authorization'] = 'Bearer ' + token;
    var timer = null;
    if (typeof AbortController !== 'undefined') {
      var ac = new AbortController();
      init.signal = ac.signal;
      timer = setTimeout(function () { ac.abort(); }, opts.timeout || 20000);
    }
    try {
      var res = await fetch(BASE + path, init);
      var data = null;
      try { data = await res.json(); } catch (e) { data = null; }
      return { ok: res.ok, status: res.status, data: data };
    } catch (e) {
      return { ok: false, status: 0, data: null, network: true };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  var ERROR_TEXT = {
    invalid_credentials: '用户名或密码不对',
    username_taken: '这个用户名已经被注册了，换一个试试',
    invalid_username: '用户名要 2–20 位，只能用中英文、数字、下划线',
    weak_password: '密码至少 6 位',
    invalid_input: '格式不太对，再检查一下',
    invalid_name: '昵称要 1–20 个字',
    invalid_avatar: '这个头像不行，换一张或选一个预设头像',
    body_too_large: '内容太长了',
    unauthorized: '登录已失效，请重新登录',
    db_not_ready: '服务器还没准备好（数据库未初始化）',
    ai_not_configured: '这个模型还没配置好',
    ai_limit: '今天的 AI 次数用完了，明天再来',
    ai_upstream: 'AI 模型暂时没响应',
    ark_billing: '豆包（火山方舟）账号欠费了',
    ark_quota: '豆包的免费额度用完了',
    ark_forbidden: '豆包这个模型没开通，或 Key 无效',
    zhipu_auth: '智谱的 API Key 不对',
    zhipu_quota: '智谱的免费额度或余额用完了',
    zhipu_timeout: '智谱免费模型这次排队超时了',
    zhipu_busy: '智谱免费模型这会儿访问量太大',
    zhipu_safe: '这句话被智谱的内容安全拦了，换个说法试试',
    zhipu_dl: '智谱画好了但图片没传回来',
    ms_auth: 'ModelScope 令牌不对，或还没绑定实名阿里云账号',
    ms_quota: 'ModelScope 今天的免费额度用完了',
    not_found: '接口不存在',
    server_error: '服务器打了个盹，稍后再试'
  };

  global.Y2KApi = {
    base: BASE,
    request: request,
    loadAuth: loadAuth,
    saveAuth: saveAuth,
    clearAuth: clearAuth,
    loadAdmin: function () { return read(ADMIN_KEY); },
    saveAdmin: function (v) { write(ADMIN_KEY, v); },
    clearAdmin: function () { remove(ADMIN_KEY); },
    errorText: function (res, fallback) {
      if (res && res.network) return '连不上服务器，检查一下网络再试';
      var code = res && res.data && res.data.error;
      return (code && ERROR_TEXT[code]) || fallback || '出了点小问题，稍后再试';
    }
  };
})(window);
