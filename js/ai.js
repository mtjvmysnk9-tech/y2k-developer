/* 千禧显影机 · AI 插画通道
   绘图指令 = 用户原话 + 详细的 Y2K 画面要求（主体 / 风格 / 禁忌），不改写、不换主体，写小猫画出来就得有小猫
   在线出图：服务器配了哪家的密钥就按顺序试哪家——
     豆包 Seedream（ARK_API_KEY）→ ModelScope 免费模型（MODELSCOPE_API_KEY）→ 智谱 CogView（ZHIPU_API_KEY）
   一家都没配才走公共通道：FLUX.1-schnell 公共空间 → Pollinations 图片（会读 402/503 的 Retry after 自动排队）
   配了在线模型却失败（欠费 / 额度用完 / Key 不对）时不再悄悄换成公共糊图：换下一家，并把原因交回页面说清楚。 */
(function (global) {
  'use strict';

  var FLUX = 'https://black-forest-labs-flux-1-schnell.hf.space';
  var IMG = 'https://image.pollinations.ai/prompt/';

  var SERVER_IMAGE = [
    { id: 'doubao', path: '/api/ai/image', timeout: 125000 },
    { id: 'modelscope', path: '/api/ai/image/modelscope', timeout: 480000 },
    { id: 'zhipu', path: '/api/ai/image/zhipu', timeout: 125000 }
  ];
  // 某家因为欠费 / 没额度 / Key 不对没画成：换下一家，并记进图下小字（豆包欠费，已跳过）
  var UNAVAILABLE_CODES = {
    ark_billing: 1, ark_quota: 1, ark_forbidden: 1,
    ms_auth: 1, ms_quota: 1,
    zhipu_auth: 1, zhipu_quota: 1, ai_not_configured: 1
  };

  // 在线中文模型（豆包 / ModelScope / 智谱）直接读中文提示词：主体要求 + 详细风格 + 禁忌
  // 明确不画任何人物（只画动物 / 物品 / 场景），抽象句用天空、海面、花田、蝴蝶、CD 等场景物件来比喻；线上实测最贴合、最好看的一版
  function buildPrompt(text) {
    return '帮我画一张千禧年 Y2K 风格的精美插画，画面主题严格围绕这句话：「' + text + '」。' +
      '画面主体：把这句话里提到的动物、物品或场景清楚地画出来，作为画面主角放在中间、完整且一眼能认出；' +
      '如果这句话是抽象的、没有具体的东西，就用唯美的场景和 Y2K 物件来比喻这种心情' +
      '（星空、破晓的光、海面、花田、蝴蝶、纸飞机、CD 光盘、翻盖手机、老式电脑、水晶球等）；不要只画背景，也不要画无关的东西。' +
      '注意：画面里不要出现任何人、人形、人脸或人物剪影。' +
      '画面风格：2000 年代复古未来主义、梦核氛围，清透的粉紫、粉蓝、薄荷绿柔和渐变配色，光泽感 3D 卡通质感，' +
      '液态银色铬金属与全息镭射反光，透明果冻、气泡、CD 光盘的彩虹光斑，细小闪亮的星星，柔和霓虹光晕，' +
      '光影细腻、色彩明快、构图饱满干净、细节丰富、高清精致、壁纸级完成度。' +
      '整张图里不要出现任何文字、字母、数字、水印或签名。';
  }
  // 公共通道（FLUX / Pollinations）是英文模型：英文风格词 + 嵌入原话
  var STYLE_EN = 'Y2K aesthetic, year 2000 retro-futurism, glossy 3D illustration, soft pastel gradient, iridescent chrome, sparkles, dreamy light, clean composition, high detail';
  var NEG_EN = 'no text, no letters, no words, no watermark, no signature';
  function buildPublicPrompt(text) {
    return 'Y2K aesthetic illustration: ' + text + '. ' + STYLE_EN + ', ' + NEG_EN;
  }

  function sleep(ms, signal) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(resolve, ms);
      if (signal) {
        signal.addEventListener('abort', function () { clearTimeout(t); reject(new Error('aborted')); }, { once: true });
      }
    });
  }

  /* ---------- 服务器上配了哪些在线模型（豆包 / ModelScope / 智谱） ---------- */

  var NO_PROVIDERS = { doubao: false, modelscope: false, zhipu: false };
  var statusPromise = null;
  function status() {
    if (!statusPromise) {
      statusPromise = (async function () {
        try {
          var Api = global.Y2KApi;
          if (!Api || !Api.base) return NO_PROVIDERS;
          var res = await Api.request('GET', '/api/ai/status', { token: '', timeout: 8000 });
          if (res.ok && res.data && res.data.providers) return res.data.providers;
        } catch (e) { /* ignore */ }
        return NO_PROVIDERS;
      })();
    }
    return statusPromise;
  }

  function b64ToBlob(b64, mime) {
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime || 'image/jpeg' });
  }

  // 成功返回 { blob }，失败返回 { code }（ark_billing / zhipu_auth / ai_limit … 由后端给出）
  async function serverImage(path, prompt, timeoutMs) {
    try {
      var Api = global.Y2KApi;
      var res = await Api.request('POST', path, { body: { prompt: prompt }, timeout: timeoutMs || 125000 });
      if (res.ok && res.data && typeof res.data.b64 === 'string' && res.data.b64.length >= 800) {
        var blob = b64ToBlob(res.data.b64, res.data.mime);
        if (blob.size > 4000) return { blob: blob };
      }
      // 智谱画好了但服务器没把图取回来：图床给了原图地址，改由浏览器直接下（国内网络直连更快）
      if (res.data && res.data.error === 'zhipu_dl' && typeof res.data.url === 'string' && /^https?:\/\//.test(res.data.url)) {
        var ac = new AbortController();
        var timer = setTimeout(function () { ac.abort(); }, 25000);
        try {
          var ir = await fetch(res.data.url, { signal: ac.signal });
          if (ir.ok) {
            var bb = await ir.blob();
            if (bb.size > 4000) return { blob: bb };
          }
        } catch (e2) { /* 图床不许跨域或下不动：仍按取图失败处理 */ } finally {
          clearTimeout(timer);
        }
      }
      return { code: (res.data && res.data.error) || (res.network ? 'network' : 'ai_upstream') };
    } catch (e) {
      return { code: 'ai_upstream' };
    }
  }

  // ModelScope 免费池要排队：先提交拿 task_id，再反复来查（后端每次最多等约 24 秒）
  async function modelscopeImage(prompt, limitMs, hooks, outerSignal) {
    try {
      var Api = global.Y2KApi;
      var sub = await Api.request('POST', '/api/ai/image/modelscope', { body: { prompt: prompt }, timeout: 40000 });
      if (outerSignal && outerSignal.aborted) return { code: 'aborted' };
      if (!sub.ok || !sub.data || typeof sub.data.task_id !== 'string' || !sub.data.task_id) {
        return { code: (sub.data && sub.data.error) || (sub.network ? 'network' : 'ai_upstream') };
      }
      var taskId = sub.data.task_id;
      var started = Date.now();
      var limit = limitMs || 480000;
      var netFails = 0;
      while (!(outerSignal && outerSignal.aborted)) {
        if (Date.now() - started > limit) return { code: 'ai_upstream' };
        if (hooks && hooks.onProgress) hooks.onProgress(Math.round((Date.now() - started) / 1000));
        var pr = await Api.request('GET', '/api/ai/image/modelscope/task?id=' + encodeURIComponent(taskId), { timeout: 60000 });
        if (outerSignal && outerSignal.aborted) return { code: 'aborted' };
        if (pr.ok && pr.data) {
          netFails = 0;
          if (pr.data.status === 'succeed' && typeof pr.data.b64 === 'string' && pr.data.b64.length >= 800) {
            var blob = b64ToBlob(pr.data.b64, pr.data.mime);
            if (blob.size > 4000) return { blob: blob };
          }
          if (pr.data.status === 'pending') continue;
          return { code: pr.data.error || 'ai_upstream' };
        }
        if (pr.network || pr.status >= 500) {
          if (++netFails > 3) return { code: pr.network ? 'network' : 'ai_upstream' };
          await sleep(3000, outerSignal);
          continue;
        }
        return { code: (pr.data && pr.data.error) || 'ai_upstream' };
      }
      return { code: 'aborted' };
    } catch (e) {
      return { code: 'ai_upstream' };
    }
  }

  async function flux(prompt, seed, timeoutMs, outerSignal) {
    var ac = new AbortController();
    var timer = setTimeout(function () { ac.abort(); }, timeoutMs || 60000);
    var onAbort = function () { ac.abort(); };
    if (outerSignal) outerSignal.addEventListener('abort', onAbort, { once: true });
    try {
      var res = await fetch(FLUX + '/gradio_api/call/infer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: [prompt, (seed >>> 0) % 2147483647, false, 768, 1024, 4] }),
        signal: ac.signal
      });
      if (!res.ok) return null;
      var j = null;
      try { j = await res.json(); } catch (e) { j = null; }
      if (!j || !j.event_id) return null;
      var r2 = await fetch(FLUX + '/gradio_api/call/infer/' + j.event_id, { signal: ac.signal });
      if (!r2.ok) return null;
      var txt = await r2.text();
      var m = txt.match(/"url":\s*"([^"]+)"/);
      if (!m) return null;
      var url = m[1].replace(/\\\//g, '/');
      var ir = await fetch(url, { signal: ac.signal });
      if (!ir.ok) return null;
      var blob = await ir.blob();
      return blob.size > 4000 ? blob : null;
    } catch (e) {
      return null;
    } finally {
      clearTimeout(timer);
      if (outerSignal) outerSignal.removeEventListener('abort', onAbort);
    }
  }

  async function polliImage(prompt, seed, timeoutMs, outerSignal, onWait) {
    var ac = new AbortController();
    var timer = setTimeout(function () { ac.abort(); }, timeoutMs || 115000);
    var onAbort = function () { ac.abort(); };
    if (outerSignal) outerSignal.addEventListener('abort', onAbort, { once: true });
    try {
      var url = IMG + encodeURIComponent(prompt) + '?width=768&height=1024&seed=' + ((seed >>> 0) % 2147483647) + '&nologo=true&model=sana';
      var waited = false, softRetries = 0;
      for (;;) {
        var r = await fetch(url, { signal: ac.signal });
        if (r.status === 402 || r.status === 429 || r.status === 503) {
          var body = '';
          try { body = await r.text(); } catch (e) { body = ''; }
          var hdr = parseInt(r.headers.get('retry-after') || '', 10);
          var m = body.match(/Retry after (\d+)s/i);
          var wait = (!isNaN(hdr) && hdr > 0) ? hdr : (m ? parseInt(m[1], 10) : 25);
          if (waited || wait > 70) return null;
          waited = true;
          if (onWait) onWait(wait);
          await sleep(Math.min(wait + 1, 72) * 1000, ac.signal);
          continue;
        }
        if (r.status >= 500) {
          if (softRetries >= 2) return null;
          softRetries++;
          await sleep(3000 * softRetries, ac.signal);
          continue;
        }
        if (!r.ok) return null;
        var ct = r.headers.get('content-type') || '';
        if (ct.indexOf('image/') !== 0) return null;
        var blob = await r.blob();
        return blob.size > 4000 ? blob : null;
      }
    } catch (e) {
      return null;
    } finally {
      clearTimeout(timer);
      if (outerSignal) outerSignal.removeEventListener('abort', onAbort);
    }
  }

  async function generate(text, seed, hooks, outerSignal) {
    hooks = hooks || {};
    var st = await status();
    if (outerSignal && outerSignal.aborted) return null;

    var prompt = buildPrompt(text);

    // 服务器在线模型：配了哪家就按顺序试哪家；欠费/没额度/Key 不对的立刻换下一家
    var configured = SERVER_IMAGE.filter(function (p) { return !!st[p.id]; });
    if (configured.length) {
      var lastCode = 'ai_upstream';
      for (var i = 0; i < configured.length; i++) {
        var p = configured[i];
        if (hooks.onStatus) hooks.onStatus(p.id);
        var r = p.id === 'modelscope'
          ? await modelscopeImage(prompt, p.timeout, hooks, outerSignal)
          : await serverImage(p.path, prompt, p.timeout);
        if (outerSignal && outerSignal.aborted) return null;
        if (r.blob) {
          if (hooks.onImage) hooks.onImage(r.blob, p.id);
          return { blob: r.blob, engine: p.id };
        }
        lastCode = r.code || 'ai_upstream';
        if (UNAVAILABLE_CODES[lastCode] && hooks.onSkip) hooks.onSkip(p.id, lastCode);
        if (lastCode === 'ai_limit' || lastCode === 'unauthorized') break;
      }
      if (outerSignal && outerSignal.aborted) return null;
      // 配了在线模型却都没成：不再悄悄换成公共糊图顶替，把原因交回页面说清楚
      if (hooks.onFail) hooks.onFail(lastCode);
      return null;
    }

    // 一家在线模型都没配：公共通道兜底
    var pubPrompt = buildPublicPrompt(text);
    if (hooks.onStatus) hooks.onStatus('flux');
    var blob = await flux(pubPrompt, seed, 60000, outerSignal);
    if (blob) {
      if (hooks.onImage) hooks.onImage(blob, 'flux');
      return { blob: blob, engine: 'flux' };
    }
    if (outerSignal && outerSignal.aborted) return null;
    if (hooks.onStatus) hooks.onStatus('pollinations');
    blob = await polliImage(pubPrompt, seed, 115000, outerSignal, hooks.onWait);
    if (blob) {
      if (hooks.onImage) hooks.onImage(blob, 'pollinations');
      return { blob: blob, engine: 'pollinations' };
    }
    if (hooks.onFail) hooks.onFail('ai_upstream');
    return null;
  }

  function warmup() {
    status();
    try { fetch(FLUX + '/gradio_api/info', { method: 'GET' }).catch(function () {}); } catch (e) { /* ignore */ }
  }

  global.Y2KAi = { generate: generate, warmup: warmup };
})(window);
