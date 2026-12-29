/* 千禧显影机 · 海报绘制工具库：1080x1440 画布上的排版、贴纸、颗粒 / 扫描线 / 日期戳（ccd.js 与 AI 成品合成共用） */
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

  global.Y2KPoster = {
    W: W, H: H, INK: INK, CN: CN, MONO: MONO,
    hashStr: hashStr, mulberry32: mulberry32, between: between, rr: rr,
    sparkle: sparkle, bubble: bubble, drawCD: drawCD, smallTag: smallTag,
    glowBlob: glowBlob, scatterSparkles: scatterSparkles,
    wrapText: wrapText, fitText: fitText,
    drawChromeBlock: drawChromeBlock, drawCenteredChrome: drawCenteredChrome,
    drawDateStamp: drawDateStamp, drawBarcode: drawBarcode,
    addGrain: addGrain, addScanlines: addScanlines, addVignette: addVignette
  };
})(window);
