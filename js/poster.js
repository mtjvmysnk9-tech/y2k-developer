/* 千禧显影机 · 本机海报引擎：canvas 2D 程序化生成 Y2K 海报（1080x1440） */
(function (global) {
  'use strict';

  var W = 1080, H = 1440;
  var INK = '#241a5e';
  var CN = '"PingFang SC","HarmonyOS Sans SC","Microsoft YaHei","Noto Sans SC","SimHei",sans-serif';
  var MONO = '"Courier New",ui-monospace,Consolas,monospace';
  var NO_LINE_START = '，。！？、；：,.!?;:）)】」』”’…—～%';

  /* ---------- 基础工具 ---------- */
  function hashStr(s) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function between(rng, a, b) { return a + rng() * (b - a); }
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function glowBlob(ctx, x, y, r, rgba0, rgba1) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba0); g.addColorStop(1, rgba1);
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function sparkle(ctx, x, y, r, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x + r * 0.16, y - r * 0.16, x + r, y);
    ctx.quadraticCurveTo(x + r * 0.16, y + r * 0.16, x, y + r);
    ctx.quadraticCurveTo(x - r * 0.16, y + r * 0.16, x - r, y);
    ctx.quadraticCurveTo(x - r * 0.16, y - r * 0.16, x, y - r);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  function scatterSparkles(ctx, rng, n, colors, yMin, yMax) {
    yMin = yMin == null ? 0.06 : yMin; yMax = yMax == null ? 0.94 : yMax;
    for (var i = 0; i < n; i++) {
      var x = between(rng, W * 0.06, W * 0.94);
      var y = between(rng, H * yMin, H * yMax);
      var big = rng() < 0.3;
      var r = big ? between(rng, 26, 44) : between(rng, 9, 22);
      ctx.save(); ctx.shadowColor = 'rgba(255,255,255,0.9)'; ctx.shadowBlur = big ? 18 : 8;
      sparkle(ctx, x, y, r, colors[Math.floor(rng() * colors.length)], between(rng, 0.75, 1));
      ctx.restore();
    }
  }
  function bubble(ctx, x, y, r) {
    ctx.save();
    var g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.3, 'rgba(255,255,255,0.3)');
    g.addColorStop(0.75, 'rgba(190,230,255,0.22)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(2, r * 0.06);
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(x - r * 0.32, y - r * 0.36, r * 0.28, Math.PI * 0.95, Math.PI * 1.55);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = Math.max(3, r * 0.1); ctx.lineCap = 'round'; ctx.stroke();
    ctx.restore();
  }
  function drawCD(ctx, x, y, R) {
    ctx.save();
    var cg = ctx.createConicGradient(0, x, y);
    ['#ffc6ef', '#c7b6ff', '#9fe3ff', '#b8ffd9', '#fff3b0', '#ffc6ef'].forEach(function (c, i, a) { cg.addColorStop(i / (a.length - 1), c); });
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fillStyle = cg; ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, R, -0.62, 0.1); ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, R, Math.PI - 0.72, Math.PI - 0.12); ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,0.42)'; ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    [0.94, 0.62, 0.3].forEach(function (f) {
      ctx.beginPath(); ctx.arc(x, y, R * f, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = R * 0.016; ctx.stroke();
    });
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(36,26,94,0.45)'; ctx.lineWidth = R * 0.024; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, R * 0.15, 0, Math.PI * 2); ctx.fillStyle = '#f4ecff'; ctx.fill();
    ctx.strokeStyle = 'rgba(36,26,94,0.5)'; ctx.lineWidth = R * 0.024; ctx.stroke();
    ctx.restore();
  }
  function smallTag(ctx, x, y, s, alignRight) {
    ctx.save();
    ctx.font = '700 24px ' + MONO;
    var tw = ctx.measureText(s).width, pad = 16, h = 44;
    var tx = alignRight ? x - tw - pad * 2 : x;
    rr(ctx, tx, y, tw + pad * 2, h, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = INK; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillText(s, tx + pad, y + h / 2 + 1);
    ctx.restore();
  }

  /* ---------- 文案排版 ---------- */
  function wrapText(ctx, text, maxWidth, maxLines) {
    var lines = [], cur = '';
    var chars = Array.from(text);
    for (var i = 0; i < chars.length; i++) {
      var ch = chars[i];
      if (ch === '\n') { lines.push(cur); cur = ''; if (lines.length > maxLines) return null; continue; }
      var test = cur + ch;
      if (cur.length > 0 && ctx.measureText(test).width > maxWidth) {
        if (NO_LINE_START.indexOf(ch) >= 0) { lines.push(test); cur = ''; }
        else { lines.push(cur); cur = ch; }
        if (lines.length > maxLines) return null;
      } else cur = test;
    }
    if (cur) lines.push(cur);
    return lines.length <= maxLines ? lines : null;
  }
  function fitText(ctx, text, maxWidth, maxLines, sizes, weight, family) {
    for (var i = 0; i < sizes.length; i++) {
      var size = sizes[i];
      ctx.font = weight + ' ' + size + 'px ' + family;
      var lines = wrapText(ctx, text, maxWidth, maxLines);
      if (lines) return { lines: lines, size: size, lineH: Math.round(size * 1.18) };
    }
    var s = sizes[sizes.length - 1];
    ctx.font = weight + ' ' + s + 'px ' + family;
    var fallback = wrapText(ctx, text, maxWidth, 99) || [text];
    return { lines: fallback.slice(0, maxLines), size: s, lineH: Math.round(s * 1.18) };
  }

  function drawChars(ctx, chars, x, y, track, mode) {
    var cx = x;
    for (var i = 0; i < chars.length; i++) {
      if (mode === 'fill') ctx.fillText(chars[i], cx, y); else ctx.strokeText(chars[i], cx, y);
      cx += ctx.measureText(chars[i]).width + track;
    }
  }
  function lineWidthOf(ctx, chars, track) {
    var w = 0;
    for (var i = 0; i < chars.length; i++) w += ctx.measureText(chars[i]).width + track;
    return w - track;
  }
  /* 千禧铬字：墨影 + 白贴纸描边 + 墨描边 + 银粉蓝渐变 + 高光 */
  function drawChromeBlock(ctx, lines, size, lineH, cx, topY, tilt) {
    ctx.save();
    ctx.translate(cx, topY);
    ctx.rotate(tilt || 0);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    var track = Math.round(size * 0.035);
    for (var li = 0; li < lines.length; li++) {
      var chars = Array.from(lines[li]);
      var total = lineWidthOf(ctx, chars, track);
      var x0 = -total / 2;
      var baseY = li * lineH + size;
      var ox = size * 0.055, oy = size * 0.075;
      // 墨色硬投影
      ctx.fillStyle = INK;
      drawChars(ctx, chars, x0 + ox, baseY + oy, track, 'fill');
      // 白色贴纸描边
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = size * 0.21;
      drawChars(ctx, chars, x0, baseY, track, 'stroke');
      // 墨色细描边
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(3, size * 0.045);
      drawChars(ctx, chars, x0, baseY, track, 'stroke');
      // 铬面渐变
      var g = ctx.createLinearGradient(0, baseY - size * 0.86, 0, baseY + size * 0.12);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.3, '#ffc0ee');
      g.addColorStop(0.55, '#86d6ff');
      g.addColorStop(0.78, '#c9b4ff');
      g.addColorStop(0.95, '#ffffff');
      ctx.fillStyle = g;
      drawChars(ctx, chars, x0, baseY, track, 'fill');
      // 顶部高光
      ctx.save();
      ctx.beginPath();
      ctx.rect(-W * 2, baseY - size * 1.02, W * 4, size * 0.52);
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.32)';
      drawChars(ctx, chars, x0, baseY, track, 'fill');
      ctx.restore();
    }
    ctx.restore();
  }
  function drawCenteredChrome(ctx, text, cx, topY, maxW, maxLines, tilt) {
    var fit = fitText(ctx, text, maxW, maxLines, [128, 114, 102, 90, 80, 70, 62, 54, 48], '900', CN);
    drawChromeBlock(ctx, fit.lines, fit.size, fit.lineH, cx, topY, tilt);
    return fit;
  }

  /* ---------- 通用后期：颗粒 / 扫描线 / 暗角 / 日期戳 / 条码 ---------- */
  function addGrain(ctx, rng, alpha) {
    var n = 180, c = document.createElement('canvas');
    c.width = n; c.height = n;
    var x = c.getContext('2d'), id = x.createImageData(n, n), d = id.data;
    for (var i = 0; i < d.length; i += 4) {
      var v = 128 + (rng() * 2 - 1) * 96;
      d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
    x.putImageData(id, 0, 0);
    ctx.save();
    ctx.globalAlpha = alpha; ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = ctx.createPattern(c, 'repeat');
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  function addScanlines(ctx, alpha) {
    ctx.save();
    ctx.fillStyle = 'rgba(18,10,56,' + alpha + ')';
    for (var y = 0; y < H; y += 6) ctx.fillRect(0, y, W, 2);
    ctx.restore();
  }
  function addVignette(ctx, alpha) {
    var g = ctx.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, H * 0.78);
    g.addColorStop(0, 'rgba(30,16,80,0)');
    g.addColorStop(1, 'rgba(30,16,80,' + alpha + ')');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function drawDateStamp(ctx, rng, rightX, baseY) {
    var mm = String(1 + Math.floor(rng() * 12)); if (mm.length < 2) mm = '0' + mm;
    var dd = String(1 + Math.floor(rng() * 28)); if (dd.length < 2) dd = '0' + dd;
    var hh = String(Math.floor(rng() * 24)); if (hh.length < 2) hh = '0' + hh;
    var mi = String(Math.floor(rng() * 60)); if (mi.length < 2) mi = '0' + mi;
    var s = '2000.' + mm + '.' + dd + ' ' + hh + ':' + mi;
    ctx.save();
    ctx.font = '700 42px ' + MONO;
    ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.shadowColor = 'rgba(255,70,0,0.6)'; ctx.shadowBlur = 16;
    ctx.fillStyle = '#ff5a1f';
    ctx.fillText(s, rightX, baseY);
    ctx.restore();
  }
  function drawBarcode(ctx, rng, x, y, color) {
    ctx.save();
    ctx.fillStyle = color || INK;
    var cx = x, end = x + 200, minH = 40;
    while (cx < end) {
      var w = 2 + Math.floor(rng() * 4);
      var h = minH + Math.floor(rng() * 20);
      ctx.globalAlpha = 0.82;
      ctx.fillRect(cx, y - h, w, h);
      cx += w + 2 + Math.floor(rng() * 5);
    }
    ctx.globalAlpha = 0.72;
    ctx.font = '700 20px ' + MONO;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('Y2K·2000·No.' + (1000 + Math.floor(rng() * 8999)), x, y + 26);
    ctx.restore();
  }

  /* ---------- 变体 0：全息 HOLO ---------- */
  function vHolo(ctx, rng, text) {
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#ffe4fb'); g.addColorStop(0.35, '#e8d7ff'); g.addColorStop(0.68, '#c9eaff'); g.addColorStop(1, '#e6f9ff');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    glowBlob(ctx, W * 0.08, H * 0.08, W * 0.58, 'rgba(255,140,230,0.55)', 'rgba(255,140,230,0)');
    glowBlob(ctx, W * 0.97, H * 0.46, W * 0.55, 'rgba(110,200,255,0.55)', 'rgba(110,200,255,0)');
    glowBlob(ctx, W * 0.12, H * 0.93, W * 0.6, 'rgba(178,150,255,0.5)', 'rgba(178,150,255,0)');
    glowBlob(ctx, W * 0.92, H * 0.96, W * 0.42, 'rgba(255,224,150,0.5)', 'rgba(255,224,150,0)');
    drawCD(ctx, W * 0.78, H * 0.14, W * 0.185);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(W * 0.13, H * 0.75, 118, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(W * 0.13, H * 0.75, 76, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    bubble(ctx, W * 0.13, H * 0.855, 62);
    bubble(ctx, W * 0.25, H * 0.92, 32);
    bubble(ctx, W * 0.065, H * 0.66, 24);
    bubble(ctx, W * 0.89, H * 0.63, 42);
    bubble(ctx, W * 0.94, H * 0.76, 20);
    scatterSparkles(ctx, rng, 13, ['#ffffff', '#fff2a8', '#ffd0f4', '#c9f0ff']);
    smallTag(ctx, 44, 48, '★ HOLO 2000');
    drawCenteredChrome(ctx, text, W / 2, H * 0.40, W * 0.86, 3, between(rng, -0.035, 0.035));
  }

  /* ---------- 变体 1：落日网格 SYNTH ---------- */
  function vSynth(ctx, rng, text) {
    var horizon = Math.round(H * 0.605);
    var sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#150a3d'); sky.addColorStop(0.42, '#47208f'); sky.addColorStop(0.72, '#c8439f'); sky.addColorStop(1, '#ff9d6b');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, horizon);
    for (var i = 0; i < 70; i++) {
      var x = rng() * W, y = rng() * horizon * 0.56;
      ctx.globalAlpha = 0.25 + rng() * 0.65;
      ctx.fillStyle = rng() < 0.2 ? '#ffe9a8' : '#ffffff';
      ctx.beginPath(); ctx.arc(x, y, rng() < 0.12 ? 3.2 : 1.7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    var sx = W * 0.5, sy = horizon - H * 0.2, sr = W * 0.185;
    var sun = ctx.createLinearGradient(0, sy - sr, 0, sy + sr);
    sun.addColorStop(0, '#fff3a8'); sun.addColorStop(0.5, '#ff8fd0'); sun.addColorStop(1, '#ff4fa8');
    ctx.save();
    ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fillStyle = sun; ctx.fill();
    for (var st = 0; st < 5; st++) {
      var t = st / 5, yy = sy + sr * 0.06 + t * sr * 0.92, hh = 5 + t * t * 26;
      ctx.fillStyle = sky; ctx.fillRect(sx - sr - 2, yy, sr * 2 + 4, hh);
    }
    ctx.restore();
    ctx.save(); ctx.shadowColor = '#ff6cd0'; ctx.shadowBlur = 26;
    ctx.fillStyle = 'rgba(255,190,235,0.95)'; ctx.fillRect(0, horizon - 3, W, 4);
    ctx.restore();
    var gr = ctx.createLinearGradient(0, horizon, 0, H);
    gr.addColorStop(0, '#2a0f5c'); gr.addColorStop(1, '#12063a');
    ctx.fillStyle = gr; ctx.fillRect(0, horizon, W, H - horizon);
    ctx.save();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,110,220,0.85)'; ctx.shadowColor = '#ff5fd2'; ctx.shadowBlur = 12;
    var vpx = W / 2, vpy = horizon, k, y2;
    for (k = -9; k <= 9; k++) { ctx.beginPath(); ctx.moveTo(vpx + k * W * 0.013, horizon); ctx.lineTo(vpx + k * W * 0.17, H); ctx.stroke(); }
    for (k = 1; k <= 11; k++) { y2 = horizon + (H - horizon) * Math.pow(k / 11, 2.05); ctx.beginPath(); ctx.moveTo(0, y2); ctx.lineTo(W, y2); ctx.stroke(); }
    ctx.restore();
    scatterSparkles(ctx, rng, 6, ['#ffffff', '#ffe9a8'], 0.05, 0.5);
    drawCenteredChrome(ctx, text, W / 2, H * 0.295, W * 0.86, 3, between(rng, -0.03, 0.03));
  }

  /* ---------- 变体 2：老窗口 WIN98 ---------- */
  function win98Box(ctx, x, y, w, h, title, small) {
    ctx.save();
    ctx.fillStyle = 'rgba(15,8,50,0.4)';
    ctx.fillRect(x + 10, y + 12, w, h);
    ctx.fillStyle = '#d7d3ec';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2; ctx.strokeRect(x + 7, y + 7, w - 14, h - 14);
    var tb = small ? 48 : 60;
    var tg = ctx.createLinearGradient(x, y, x + w, y);
    tg.addColorStop(0, '#3948d8'); tg.addColorStop(1, '#9db9ff');
    ctx.fillStyle = tg; ctx.fillRect(x + 9, y + 9, w - 18, tb);
    ctx.fillStyle = '#ffffff';
    ctx.font = (small ? '700 26px ' : '700 30px ') + CN;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(title, x + 24, y + 9 + tb / 2 + 1);
    // 三个小按钮
    var bs = small ? 30 : 34, bx = x + w - 14 - 3 * (bs + 5);
    ['_', '□', '×'].forEach(function (gl, i) {
      var bxx = bx + i * (bs + 5), byy = y + 9 + (tb - bs) / 2;
      ctx.fillStyle = '#e2def5'; ctx.fillRect(bxx, byy, bs, bs);
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.strokeRect(bxx, byy, bs, bs);
      ctx.fillStyle = INK; ctx.font = '800 ' + Math.round(bs * 0.62) + 'px ' + MONO;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(gl, bxx + bs / 2, byy + bs / 2 + 1);
    });
    ctx.restore();
    return { bodyX: x + 10, bodyY: y + 9 + tb, bodyW: w - 20, bodyH: h - 19 - tb };
  }
  function vWin98(ctx, rng, text) {
    // 桌面
    ctx.fillStyle = '#0e8484'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.055)';
    var xx, yy;
    for (yy = 0; yy < H; yy += 8) for (xx = (yy / 8) % 2 ? 4 : 0; xx < W; xx += 8) ctx.fillRect(xx, yy, 3, 3);
    // 桌面图标
    desktopIcon(ctx, W - 252, 36, 'folder', '我的表达');
    desktopIcon(ctx, W - 124, 36, 'txt', '千禧.txt');
    // 主窗口
    var wx = Math.round(W * 0.06), wy = Math.round(H * 0.125), ww = Math.round(W * 0.88), wh = Math.round(H * 0.63);
    var b = win98Box(ctx, wx, wy, ww, wh, '表达.txt - 记事本');
    // 菜单栏
    var mh = 46;
    ctx.fillStyle = '#efedf9'; ctx.fillRect(b.bodyX, b.bodyY, b.bodyW, mh);
    ctx.strokeStyle = 'rgba(36,26,94,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(b.bodyX, b.bodyY + mh); ctx.lineTo(b.bodyX + b.bodyW, b.bodyY + mh); ctx.stroke();
    ctx.fillStyle = INK; ctx.font = '700 24px ' + CN; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    var menus = ['文件', '编辑', '格式', '查看', '帮助'];
    menus.forEach(function (m, i) { ctx.fillText(m, b.bodyX + 30 + i * 106, b.bodyY + mh / 2 + 1); });
    // 文本区（白）
    var cy0 = b.bodyY + mh, ch = b.bodyH - mh;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(b.bodyX, cy0, b.bodyW, ch);
    // 滚动条
    var sbw = 28, sbx = b.bodyX + b.bodyW - sbw;
    ctx.fillStyle = '#e4e1f3'; ctx.fillRect(sbx, cy0, sbw, ch);
    ctx.strokeStyle = 'rgba(36,26,94,0.4)'; ctx.lineWidth = 2; ctx.strokeRect(sbx, cy0, sbw, ch);
    ctx.fillStyle = '#cfcbe8';
    ctx.fillRect(sbx + 4, cy0 + 44, sbw - 8, Math.round(ch * 0.36));
    ctx.beginPath(); ctx.moveTo(sbx + sbw / 2, cy0 + 14); ctx.lineTo(sbx + sbw / 2 - 8, cy0 + 28); ctx.lineTo(sbx + sbw / 2 + 8, cy0 + 28); ctx.closePath(); ctx.fillStyle = INK; ctx.fill();
    ctx.beginPath(); ctx.moveTo(sbx + sbw / 2, cy0 + ch - 14); ctx.lineTo(sbx + sbw / 2 - 8, cy0 + ch - 28); ctx.lineTo(sbx + sbw / 2 + 8, cy0 + ch - 28); ctx.closePath(); ctx.fill();
    // 被选中的句子（蓝底白字）
    var textX = b.bodyX + 40, maxW = sbx - textX - 44;
    var fit = fitText(ctx, text, maxW, 3, [88, 78, 68, 60, 52, 46], '800', CN);
    var lh = Math.round(fit.size * 1.42);
    var blockH = fit.lines.length * lh;
    var ty = cy0 + Math.max(40, (ch - blockH) / 2);
    ctx.font = '800 ' + fit.size + 'px ' + CN;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    fit.lines.forEach(function (line, i) {
      var lw = ctx.measureText(line).width;
      var by = ty + i * lh;
      rr(ctx, textX - 12, by - fit.size * 0.1, lw + 24, fit.size * 1.3, 6);
      ctx.fillStyle = '#2a63e8'; ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(line, textX, by + fit.size * 0.92);
    });
    // 光标箭头
    var lastW = ctx.measureText(fit.lines[fit.lines.length - 1]).width;
    pixelCursor(ctx, textX + lastW + 26, ty + (fit.lines.length - 1) * lh + fit.size * 0.72);
    // 提示弹窗
    var dw = Math.round(W * 0.72), dh = 252, dx = Math.round((W - dw) / 2), dy = wy + wh - 96;
    var d = win98Box(ctx, dx, dy, dw, dh, '提示', true);
    ctx.fillStyle = '#f8f6ff'; ctx.fillRect(d.bodyX, d.bodyY, d.bodyW, d.bodyH);
    // 弹窗图标
    ctx.beginPath(); ctx.arc(d.bodyX + 52, d.bodyY + 54, 26, 0, Math.PI * 2);
    ctx.fillStyle = '#ffb7ec'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = INK; ctx.font = '900 34px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('!', d.bodyX + 52, d.bodyY + 56);
    ctx.font = '800 33px ' + CN; ctx.textAlign = 'left';
    ctx.fillText('这句话，要冲印成千禧年吗？', d.bodyX + 94, d.bodyY + 55);
    // 弹窗按钮
    var bw = 158, bh = 62, by2 = d.bodyY + d.bodyH - bh - 18;
    [{ t: '是(Y)', x: d.bodyX + d.bodyW - 2 * bw - 46 }, { t: '当然是', x: d.bodyX + d.bodyW - bw - 22 }].forEach(function (btn) {
      ctx.fillStyle = '#e2def5'; ctx.fillRect(btn.x, by2, bw, bh);
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(btn.x, by2, bw, bh);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2; ctx.strokeRect(btn.x + 4, by2 + 4, bw - 8, bh - 8);
      ctx.fillStyle = INK; ctx.font = '800 28px ' + CN; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(btn.t, btn.x + bw / 2, by2 + bh / 2 + 1);
    });
    // 任务栏
    var th = 86, ty0 = H - th;
    ctx.fillStyle = '#dedbf0'; ctx.fillRect(0, ty0, W, th);
    ctx.fillStyle = INK; ctx.fillRect(0, ty0, W, 4);
    // 开始按钮
    ctx.fillStyle = '#f8f6ff'; ctx.fillRect(18, ty0 + 15, 172, 58);
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(18, ty0 + 15, 172, 58);
    var logo = ['#ff69c8', '#59c2ff', '#ffd75e', '#a78bff'];
    for (var q = 0; q < 4; q++) {
      ctx.fillStyle = logo[q];
      ctx.fillRect(32 + (q % 2) * 19, ty0 + 31 + Math.floor(q / 2) * 19, 15, 15);
    }
    ctx.fillStyle = INK; ctx.font = '900 30px ' + CN; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('开始', 80, ty0 + 46);
    // 通知区时钟
    ctx.fillStyle = '#cfcbe8'; ctx.fillRect(W - 238, ty0 + 15, 222, 58);
    ctx.strokeStyle = 'rgba(36,26,94,0.4)'; ctx.lineWidth = 2; ctx.strokeRect(W - 238, ty0 + 15, 222, 58);
    ctx.fillStyle = INK; ctx.font = '700 25px ' + MONO; ctx.textAlign = 'center';
    ctx.fillText('00:00 2000/1/1', W - 127, ty0 + 46);
  }
  function desktopIcon(ctx, x, y, kind, label) {
    ctx.save();
    if (kind === 'folder') {
      rr(ctx, x, y + 10, 64, 46, 6); ctx.fillStyle = '#ffd75e'; ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      rr(ctx, x - 4, y, 34, 18, 5); ctx.fillStyle = '#ffd75e'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(x + 4, y + 18, 56, 6);
    } else {
      ctx.beginPath();
      ctx.moveTo(x + 8, y); ctx.lineTo(x + 44, y); ctx.lineTo(x + 60, y + 16); ctx.lineTo(x + 60, y + 62); ctx.lineTo(x + 8, y + 62); ctx.closePath();
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = 'rgba(36,26,94,0.5)';
      ctx.fillRect(x + 16, y + 22, 36, 4); ctx.fillRect(x + 16, y + 33, 36, 4); ctx.fillRect(x + 16, y + 44, 24, 4);
    }
    ctx.font = '700 21px ' + CN; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 5;
    ctx.strokeText(label, x + 32, y + (kind === 'folder' ? 86 : 94));
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, x + 32, y + (kind === 'folder' ? 86 : 94));
    ctx.restore();
  }
  function pixelCursor(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(2.1, 2.1);
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(0, 34); ctx.lineTo(9, 26); ctx.lineTo(15, 40);
    ctx.lineTo(21, 37); ctx.lineTo(15, 24); ctx.lineTo(26, 24); ctx.closePath();
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
  }

  /* ---------- 变体 3：液态铬 CHROME ---------- */
  function chromeSphere(ctx, x, y, r) {
    ctx.save();
    var g = ctx.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.06, x, y, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.22, '#ffffff');
    g.addColorStop(0.45, '#ffd6f3'); g.addColorStop(0.68, '#b8c6ff');
    g.addColorStop(0.88, '#5b4cc0'); g.addColorStop(1, '#3a2f8f');
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(36,26,94,0.55)'; ctx.lineWidth = Math.max(3, r * 0.04); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x - r * 0.34, y - r * 0.42, r * 0.2, r * 0.11, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill();
    ctx.restore();
  }
  function chromeStar(ctx, x, y, r, rot) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot || 0);
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var rad = i % 2 === 0 ? r : r * 0.44;
      var a = -Math.PI / 2 + i * Math.PI / 5;
      var px = Math.cos(a) * rad, py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    var g = ctx.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, '#ffd6f3'); g.addColorStop(0.7, '#b8c6ff'); g.addColorStop(1, '#6a5ad0');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(5, r * 0.07); ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
  }
  function vChrome(ctx, rng, text) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#f2edff'); g.addColorStop(0.5, '#dfe3ff'); g.addColorStop(1, '#d2e6ff');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    glowBlob(ctx, W * 0.5, H * 0.42, W * 0.75, 'rgba(255,255,255,0.85)', 'rgba(255,255,255,0)');
    chromeSphere(ctx, W * 0.12 + between(rng, -14, 14), H * 0.12, 150 + between(rng, -12, 12));
    chromeSphere(ctx, W * 0.87, H * 0.25, 108 + between(rng, -10, 10));
    chromeSphere(ctx, W * 0.10, H * 0.86, 118);
    chromeSphere(ctx, W * 0.9, H * 0.84, 152);
    chromeSphere(ctx, W * 0.83, H * 0.64, 40);
    chromeSphere(ctx, W * 0.15, H * 0.65, 34);
    ctx.save(); ctx.translate(W * 0.52, H * 0.115); ctx.scale(1.9, 0.72); chromeSphere(ctx, 0, 0, 66); ctx.restore();
    chromeStar(ctx, W * 0.13, H * 0.33, 86, -0.2);
    chromeStar(ctx, W * 0.88, H * 0.45, 52, 0.25);
    scatterSparkles(ctx, rng, 12, ['#ffffff', '#fff2a8', '#ffd0f4']);
    drawCenteredChrome(ctx, text, W / 2, H * 0.41, W * 0.86, 3, between(rng, -0.03, 0.03));
  }

  /* ---------- 变体 4：星尘 DREAM ---------- */
  function vDream(ctx, rng, text) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0c0930'); g.addColorStop(0.55, '#2a186e'); g.addColorStop(1, '#61329f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    glowBlob(ctx, W * 0.5, H * 0.44, W * 0.8, 'rgba(255,140,215,0.4)', 'rgba(255,140,215,0)');
    glowBlob(ctx, W * 0.14, H * 0.9, W * 0.6, 'rgba(120,150,255,0.32)', 'rgba(120,150,255,0)');
    for (var i = 0; i < 110; i++) {
      var x = rng() * W, y = rng() * H;
      ctx.globalAlpha = 0.2 + rng() * 0.7;
      ctx.fillStyle = rng() < 0.18 ? '#ffe9a8' : (rng() < 0.25 ? '#ffc9f2' : '#ffffff');
      ctx.beginPath(); ctx.arc(x, y, rng() < 0.1 ? 3.4 : 1.7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // 带环行星
    var px = W * 0.77, py = H * 0.15, pr = W * 0.12;
    ctx.save(); ctx.translate(px, py); ctx.rotate(-0.35);
    ctx.strokeStyle = 'rgba(255,170,235,0.9)'; ctx.lineWidth = 16;
    ctx.beginPath(); ctx.ellipse(0, 0, pr * 1.9, pr * 0.56, 0, Math.PI, Math.PI * 2); ctx.stroke();
    var pg = ctx.createRadialGradient(-pr * 0.35, -pr * 0.35, pr * 0.1, 0, 0, pr);
    pg.addColorStop(0, '#fff0fb'); pg.addColorStop(0.45, '#d59aff'); pg.addColorStop(1, '#7a4bd8');
    ctx.beginPath(); ctx.arc(0, 0, pr, 0, Math.PI * 2); ctx.fillStyle = pg; ctx.fill();
    ctx.strokeStyle = 'rgba(36,26,94,0.6)'; ctx.lineWidth = 4; ctx.stroke();
    ctx.strokeStyle = 'rgba(120,230,255,0.95)'; ctx.lineWidth = 12; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.ellipse(0, 0, pr * 1.9, pr * 0.56, 0, 0.12, Math.PI - 0.12); ctx.stroke();
    ctx.restore();
    // 轨道虚线
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 3; ctx.setLineDash([14, 12]);
    ctx.beginPath(); ctx.ellipse(px, py, W * 0.32, H * 0.1, -0.35, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    scatterSparkles(ctx, rng, 13, ['#ffffff', '#ffe9a8', '#ffc9f2', '#bde7ff']);
    drawCenteredChrome(ctx, text, W / 2, H * 0.40, W * 0.86, 3, between(rng, -0.03, 0.03));
  }

  /* ---------- 组装 ---------- */
  var VARIANTS = [vHolo, vSynth, vWin98, vChrome, vDream];

  function composePoster(canvas, text, seed, variantIdx) {
    var ctx = canvas.getContext('2d');
    var rng = mulberry32((seed >>> 0) || 1);
    var variant = (variantIdx == null) ? Math.floor(rng() * VARIANTS.length) : (((variantIdx % VARIANTS.length) + VARIANTS.length) % VARIANTS.length);
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
    VARIANTS[variant](ctx, rng, text);
    // 后期
    addGrain(ctx, rng, 0.09);
    addScanlines(ctx, 0.045);
    addVignette(ctx, 0.2);
    if (variant !== 2) {
      drawDateStamp(ctx, rng, W - 46, H - 44);
      drawBarcode(ctx, rng, 46, H - 42, (variant === 1 || variant === 4) ? '#ffffff' : INK);
    }
    ctx.restore();
    return variant;
  }

  global.Y2KPoster = {
    W: W, H: H, INK: INK, CN: CN, MONO: MONO,
    hashStr: hashStr, mulberry32: mulberry32, between: between, rr: rr,
    sparkle: sparkle, bubble: bubble, drawCD: drawCD, smallTag: smallTag,
    glowBlob: glowBlob, scatterSparkles: scatterSparkles,
    wrapText: wrapText, fitText: fitText,
    drawChromeBlock: drawChromeBlock, drawCenteredChrome: drawCenteredChrome,
    drawDateStamp: drawDateStamp, drawBarcode: drawBarcode,
    addGrain: addGrain, addScanlines: addScanlines, addVignette: addVignette,
    chromeSphere: chromeSphere, chromeStar: chromeStar, pixelCursor: pixelCursor,
    VARIANT_NAMES: ['全息 HOLO', '落日网格 SYNTH', '老窗口 WIN98', '液态铬 CHROME', '星尘 DREAM'],
    composePoster: composePoster
  };
})(window);
