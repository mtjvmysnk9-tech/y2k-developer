/* 千禧显影机 · 管理后台（登录名单 + 生成次数，看不到内容） */
(function () {
  'use strict';
  var Api = window.Y2KApi;
  function $(id) { return document.getElementById(id); }
  var toastEl = $('toast');
  var toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }

  function pad2(n) { return String(n).padStart(2, '0'); }
  function fmtTime(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function showLogin(msg) {
    $('adminLogin').hidden = false;
    $('adminPanel').hidden = true;
    $('btnAdminLogout').hidden = true;
    if (msg) { $('admErr').textContent = msg; $('admErr').hidden = false; }
  }
  function showPanel() {
    $('adminLogin').hidden = true;
    $('adminPanel').hidden = false;
    $('btnAdminLogout').hidden = false;
  }
  function adminToken() {
    var a = Api.loadAdmin();
    return (a && a.token) || '';
  }

  async function loadOverview() {
    var res = await Api.request('GET', '/api/admin/overview', { token: adminToken() });
    if (res.status === 401) {
      Api.clearAdmin();
      showLogin('登录已过期，请重新登录');
      return;
    }
    if (!res.ok || !res.data || !res.data.totals) {
      toast(Api.errorText(res, '数据加载失败，稍后再试'));
      return;
    }
    renderOverview(res.data);
  }

  function renderOverview(data) {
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

  async function doLogin() {
    var username = $('admUser').value.trim();
    var password = $('admPass').value;
    if (!username || !password) {
      $('admErr').textContent = '先填管理员账号和密码';
      $('admErr').hidden = false;
      return;
    }
    var btn = $('btnAdmLogin');
    btn.disabled = true;
    btn.textContent = '请稍候…';
    $('admErr').hidden = true;
    var res = await Api.request('POST', '/api/admin/login', { body: { username: username, password: password }, token: '' });
    btn.disabled = false;
    btn.textContent = '进入后台';
    if (!res.ok || !res.data || !res.data.token) {
      $('admErr').textContent = Api.errorText(res, '登录失败，稍后再试');
      $('admErr').hidden = false;
      return;
    }
    Api.saveAdmin({ token: res.data.token, admin: res.data.admin, expires_at: res.data.expires_at });
    $('admPass').value = '';
    showPanel();
    loadOverview();
  }

  $('btnAdmLogin').addEventListener('click', doLogin);
  $('admPass').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) doLogin(); });
  $('admUser').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) $('admPass').focus(); });

  $('btnAdmRefresh').addEventListener('click', function () {
    loadOverview();
    toast('已刷新');
  });

  $('btnAdminLogout').addEventListener('click', async function () {
    try { await Api.request('POST', '/api/admin/logout', { body: {}, token: adminToken() }); } catch (e) { /* ignore */ }
    Api.clearAdmin();
    showLogin();
    toast('已退出管理后台');
  });

  if (adminToken()) {
    showPanel();
    loadOverview();
  } else {
    showLogin();
  }
})();
