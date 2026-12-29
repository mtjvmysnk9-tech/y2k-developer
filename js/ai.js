/* 千禧显影机 · AI 插画通道
   中文句子 → 画面描述（DeepSeek 润色 → Pollinations 文本兜底 → 关键词兜底）
   → 在线出图（服务器配了哪家的密钥就按顺序试哪家）：
     豆包 Seedream（ARK_API_KEY）→ ModelScope 免费模型（MODELSCOPE_API_KEY）→ 智谱 CogView（ZHIPU_API_KEY）
   → 一家都没配才走公共通道：FLUX.1-schnell 公共空间 → Pollinations 图片（会读 402/503 的 Retry after 自动排队）
   配了在线模型却失败（欠费 / 额度用完 / Key 不对）时不再悄悄换成公共糊图：换下一家，并把原因交回页面说清楚。 */
(function (global) {
  'use strict';

  var FLUX = 'https://black-forest-labs-flux-1-schnell.hf.space';
  var TEXT = 'https://text.pollinations.ai/';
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

  var STYLE = 'Y2K aesthetic, year 2000 retro-futurism, glossy 3D illustration, soft pastel gradient, iridescent chrome, sparkles, dreamy light, clean composition, high detail';
  var NEG = 'no text, no letters, no words, no watermark, no signature, no people, no faces';

  var SCENES = [
    { k: ['上班', '工作', '打工', '加班', '累', '躺平', '摆烂', '辞职', '内卷', '不想干', '烦'], p: 'a dreamy year 2000 bedroom at night, glowing CRT monitor and flip phone, floating CD discs, a sleeping cat, soft blue and pink light' },
    { k: ['爱', '喜欢', '心动', '暗恋', '恋爱', '想你', '宝贝', '男朋友', '女朋友'], p: 'glossy pink y2k hearts floating over a chrome sea, love letter and flip phone charms, sparkles, dreamy' },
    { k: ['未来', '梦想', '想成为', '野心', '成功', '上岸', '加油', '冲'], p: 'a chrome rocket flying over a glowing year 2000 city under a starry sky, silver bubbles and starbursts' },
    { k: ['难过', '哭', 'emo', '孤独', '失眠', '焦虑', '压力', '伤心', '失落'], p: 'a rainy night window with a glowing fish tank, a CD player and tangled earphones on the windowsill, a cup of hot tea, blue and violet tones, lo-fi mood' },
    { k: ['开心', '快乐', '夏天', '暑假', '海', '旅行', '毕业', '假期', '周末', '玩'], p: 'sunset beach in year 2000, palm trees, ocean waves, chrome sunglasses and an inflatable ring, pink and orange sky, dreamy film look' },
    { k: ['朋友', '闺蜜', '我们', '一起', '友谊', '同桌', '室友'], p: 'two cute flip phones with heart charms and friendship bracelets, y2k scrapbook collage, pastel pink and blue, sparkles' },
    { k: ['钱', '暴富', '发财', '富', '中奖', '工资'], p: 'shiny golden CDs and chrome coins floating in a dreamy pastel sky, y2k, sparkles everywhere' },
    { k: ['自己', '真实', '不完美', '做自己', '勇敢', '独一', '自信'], p: 'an ornate holographic mirror in a dreamy sky reflecting stars and butterflies, chrome frame, y2k collage, pastel' },
    { k: ['自由', '世界', '地球', '宇宙', '星星', '月亮', '夜空'], p: 'a glowing ringed planet and crescent moon over a vast starry ocean, y2k dreamscape, chrome reflections' },
    { k: ['猫', '狗', '宠物', '小猫', '小狗'], p: 'a cute fluffy white cat wearing tiny chrome sunglasses sitting on a stack of CD discs, y2k pastel studio, sparkles' }
  ];
  var DEFAULT_SCENE = 'floating chrome bubbles, a shiny iridescent CD disc and sparkles in a pastel dream sky, year 2000 retro-futurism';

  function heuristicScene(text) {
    var t = String(text).toLowerCase();
    for (var i = 0; i < SCENES.length; i++) {
      for (var j = 0; j < SCENES[i].k.length; j++) {
        if (t.indexOf(SCENES[i].k[j]) >= 0) return SCENES[i].p;
      }
    }
    return DEFAULT_SCENE;
  }

  function sleep(ms, signal) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(resolve, ms);
      if (signal) {
        signal.addEventListener('abort', function () { clearTimeout(t); reject(new Error('aborted')); }, { once: true });
      }
    });
  }

  /* ---------- 服务器上配了哪些在线模型（豆包 / ModelScope / 智谱 / DeepSeek） ---------- */

  var NO_PROVIDERS = { doubao: false, modelscope: false, zhipu: false, deepseek: false };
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

  async function deepseekPrompt(text, timeoutMs) {
    try {
      var Api = global.Y2KApi;
      var res = await Api.request('POST', '/api/ai/prompt', { body: { text: text }, timeout: timeoutMs || 30000 });
      if (res.ok && res.data && typeof res.data.prompt === 'string' && res.data.prompt.length >= 8) return res.data.prompt;
    } catch (e) { /* ignore */ }
    return null;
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

  async function translate(text, timeoutMs) {
    var ac = new AbortController();
    var timer = setTimeout(function () { ac.abort(); }, timeoutMs || 12000);
    try {
      var q = 'You are an art director for Y2K (year 2000) aesthetic posters. Read the Chinese sentence and write ONE short English image prompt (max 22 words) for a dreamy Y2K still-life or scenery scene that captures its mood. Prefer objects and places (CDs, flip phones, chrome hearts, CRT screens, beaches, skies) over people. No faces, no text, no watermark. Output the prompt only.\n\n句子：' + text;
      var r = await fetch(TEXT + encodeURIComponent(q), { signal: ac.signal, headers: { 'Accept': 'text/plain' } });
      if (!r.ok) return null;
      var s = (await r.text()).trim();
      s = s.replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').replace(/\s+/g, ' ');
      if (s.length < 8 || s.length > 240) return null;
      if (/[^\x20-\x7E]/.test(s)) return null;
      return s;
    } catch (e) {
      return null;
    } finally {
      clearTimeout(timer);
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

    // 1. 画面描述：DeepSeek 润色（配了 key 时）→ 文本模型兜底 → 关键词兜底（风格永远由 STYLE 锁死）
    var scene = null, via = 'heuristic';
    if (st.deepseek) {
      if (hooks.onStatus) hooks.onStatus('deepseek');
      scene = await deepseekPrompt(text, 28000);
      if (scene) via = 'deepseek';
      if (outerSignal && outerSignal.aborted) return null;
    }
    if (!scene) {
      scene = await translate(text, 12000);
      if (outerSignal && outerSignal.aborted) return null;
      if (scene) via = 'llm';
    }
    if (!scene) scene = heuristicScene(text);
    if (hooks.onScene) hooks.onScene(scene, via);
    var prompt = scene + ', ' + STYLE + ', ' + NEG;

    // 2. 服务器在线模型：配了哪家就按顺序试哪家；欠费/没额度/Key 不对的立刻换下一家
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
          if (hooks.onImage) hooks.onImage(r.blob, p.id, via);
          return { blob: r.blob, engine: p.id, scene: scene, via: via };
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

    // 3. 一家在线模型都没配：公共通道兜底
    if (hooks.onStatus) hooks.onStatus('flux');
    var blob = await flux(prompt, seed, 60000, outerSignal);
    if (blob) {
      if (hooks.onImage) hooks.onImage(blob, 'flux', via);
      return { blob: blob, engine: 'flux', scene: scene, via: via };
    }
    if (outerSignal && outerSignal.aborted) return null;
    if (hooks.onStatus) hooks.onStatus('pollinations');
    blob = await polliImage(prompt, seed, 115000, outerSignal, hooks.onWait);
    if (blob) {
      if (hooks.onImage) hooks.onImage(blob, 'pollinations', via);
      return { blob: blob, engine: 'pollinations', scene: scene, via: via };
    }
    if (hooks.onFail) hooks.onFail('ai_upstream');
    return null;
  }

  function warmup() {
    status();
    try { fetch(FLUX + '/gradio_api/info', { method: 'GET' }).catch(function () {}); } catch (e) { /* ignore */ }
  }

  global.Y2KAi = { generate: generate, warmup: warmup, heuristicScene: heuristicScene };
})(window);
