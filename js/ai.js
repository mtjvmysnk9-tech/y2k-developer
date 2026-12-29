/* 千禧显影机 · AI 插画通道
   中文句子 → 画面描述（DeepSeek 润色 → Pollinations 文本兜底 → 关键词兜底）
   → 在线出图：豆包 Seedream（服务器配了 ARK_API_KEY 时首选）
     → FLUX.1-schnell 公共空间 → Pollinations 图片（会读 402/503 的 Retry after 自动排队） */
(function (global) {
  'use strict';

  var FLUX = 'https://black-forest-labs-flux-1-schnell.hf.space';
  var TEXT = 'https://text.pollinations.ai/';
  var IMG = 'https://image.pollinations.ai/prompt/';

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

  /* ---------- 服务器上配了哪些在线模型（豆包 / DeepSeek） ---------- */

  var statusPromise = null;
  function status() {
    if (!statusPromise) {
      statusPromise = (async function () {
        try {
          var Api = global.Y2KApi;
          if (!Api || !Api.base) return { doubao: false, deepseek: false };
          var res = await Api.request('GET', '/api/ai/status', { token: '', timeout: 8000 });
          if (res.ok && res.data && res.data.providers) return res.data.providers;
        } catch (e) { /* ignore */ }
        return { doubao: false, deepseek: false };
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

  async function doubaoImage(prompt, timeoutMs) {
    try {
      var Api = global.Y2KApi;
      var res = await Api.request('POST', '/api/ai/image', { body: { prompt: prompt }, timeout: timeoutMs || 125000 });
      if (!res.ok || !res.data || typeof res.data.b64 !== 'string' || res.data.b64.length < 800) return null;
      var bin = atob(res.data.b64);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      var blob = new Blob([bytes], { type: res.data.mime || 'image/jpeg' });
      return blob.size > 4000 ? blob : null;
    } catch (e) {
      return null;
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

    // 2. 豆包 Seedream（服务器配了 ARK_API_KEY 时首选）
    if (st.doubao) {
      if (hooks.onStatus) hooks.onStatus('doubao');
      var doubaoBlob = await doubaoImage(prompt, 125000);
      if (doubaoBlob) {
        if (hooks.onImage) hooks.onImage(doubaoBlob, 'doubao', via);
        return { blob: doubaoBlob, engine: 'doubao', scene: scene, via: via };
      }
      if (outerSignal && outerSignal.aborted) return null;
    }
    // 3. FLUX.1-schnell 公共空间
    if (hooks.onStatus) hooks.onStatus('flux');
    var blob = await flux(prompt, seed, 60000, outerSignal);
    if (blob) {
      if (hooks.onImage) hooks.onImage(blob, 'flux', via);
      return { blob: blob, engine: 'flux', scene: scene, via: via };
    }
    if (outerSignal && outerSignal.aborted) return null;
    // 4. Pollinations 图片兜底（402/503 时按提示排队重试一次）
    if (hooks.onStatus) hooks.onStatus('pollinations');
    blob = await polliImage(prompt, seed, 115000, outerSignal, hooks.onWait);
    if (blob) {
      if (hooks.onImage) hooks.onImage(blob, 'pollinations', via);
      return { blob: blob, engine: 'pollinations', scene: scene, via: via };
    }
    if (hooks.onFail) hooks.onFail();
    return null;
  }

  function warmup() {
    status();
    try { fetch(FLUX + '/gradio_api/info', { method: 'GET' }).catch(function () {}); } catch (e) { /* ignore */ }
  }

  global.Y2KAi = { generate: generate, warmup: warmup, heuristicScene: heuristicScene };
})(window);
