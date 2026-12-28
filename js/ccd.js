/* 千禧显影机 · 照片 CCD 滤镜 & AI 图合成（远端图片 → 1080x1440 成品） */
(function (global) {
  'use strict';
  var P = global.Y2KPoster;
  var W = P.W, H = P.H, INK = P.INK, CN = P.CN, MONO = P.MONO;

  function drawCover(ctx, img, cropBottomFrac) {
    var iw = img.width || img.naturalWidth, ih = img.height || img.naturalHeight;
    var sh = cropBottomFrac ? Math.round(ih * (1 - cropBottomFrac)) : ih;
    var scale = Math.max(W / iw, H / sh);
    var dw = iw * scale, dh = sh * scale;
    ctx.drawImage(img, 0, 0, iw, sh, (W - dw) / 2, (H - dh) / 2, dw, dh);
  }

  function downsampleBlur(ctx, canvas, factor, mode, alpha) {
    var tw = Math.max(2, Math.round(W * factor)), th = Math.max(2, Math.round(H * factor));
    var tiny = document.createElement('canvas'); tiny.width = tw; tiny.height = th;
    var tx = tiny.getContext('2d');
    tx.imageSmoothingEnabled = true; tx.imageSmoothingQuality = 'high';
    tx.drawImage(canvas, 0, 0, tw, th);
    ctx.save();
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.globalCompositeOperation = mode; ctx.globalAlpha = alpha;
    ctx.drawImage(tiny, 0, 0, W, H);
    ctx.restore();
  }

  /* ---------- 三种千禧味道 ---------- */
  function applyPreset(ctx, key) {
    ctx.save();
    if (key === 'pink') {
      var g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, 'rgba(255,155,230,0.55)');
      g.addColorStop(0.55, 'rgba(190,150,255,0.34)');
      g.addColorStop(1, 'rgba(120,100,255,0.42)');
      ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = 'rgba(255,214,246,0.1)'; ctx.fillRect(0, 0, W, H);
    } else if (key === 'peach') {
      var g2 = ctx.createLinearGradient(0, 0, 0, H);
      g2.addColorStop(0, 'rgba(255,179,122,0.5)');
      g2.addColorStop(0.6, 'rgba(255,214,150,0.3)');
      g2.addColorStop(1, 'rgba(255,150,130,0.42)');
      ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = 'rgba(255,224,190,0.1)'; ctx.fillRect(0, 0, W, H);
    } else {
      var g3 = ctx.createLinearGradient(0, 0, 0, H);
      g3.addColorStop(0, 'rgba(110,175,255,0.42)');
      g3.addColorStop(0.5, 'rgba(150,205,255,0.18)');
      g3.addColorStop(1, 'rgba(80,100,225,0.36)');
      ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = g3; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'overlay'; ctx.fillStyle = 'rgba(66,88,168,0.16)'; ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  function pillTag(ctx, x, y, s, dark) {
    ctx.save();
    ctx.font = '800 28px ' + CN;
    var tw = ctx.measureText(s).width, pad = 20, h = 54;
    P.rr(ctx, x, y, tw + pad * 2, h, 27);
    ctx.fillStyle = dark ? 'rgba(36,26,94,0.8)' : 'rgba(255,255,255,0.88)';
    ctx.fill();
    ctx.strokeStyle = dark ? 'rgba(255,255,255,0.5)' : INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = dark ? '#ffffff' : INK;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(s, x + pad, y + h / 2 + 1);
    ctx.restore();
  }

  function holoFrame(ctx) {
    ctx.save();
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#ffb7ec'); g.addColorStop(0.3, '#b7a4ff'); g.addColorStop(0.55, '#8fd3ff');
    g.addColorStop(0.78, '#ffe9a8'); g.addColorStop(1, '#ffb7ec');
    ctx.strokeStyle = g; ctx.lineWidth = 18;
    ctx.strokeRect(9, 9, W - 18, H - 18);
    ctx.strokeStyle = 'rgba(36,26,94,0.55)'; ctx.lineWidth = 3;
    ctx.strokeRect(20, 20, W - 40, H - 40);
    ctx.restore();
  }

  /* ---------- 照片 → 千禧 CCD ---------- */
  function composePhoto(canvas, img, presetKey, seed) {
    var ctx = canvas.getContext('2d');
    var rng = P.mulberry32((seed >>> 0) || 7);
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#241a5e'; ctx.fillRect(0, 0, W, H);
    // 1 铺满
    drawCover(ctx, img, 0);
    // 2 CCD 低清柔化：缩到 44% 再放大
    var sw = Math.round(W * 0.44), shh = Math.round(H * 0.44);
    var small = document.createElement('canvas'); small.width = sw; small.height = shh;
    var sx = small.getContext('2d');
    sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
    sx.drawImage(canvas, 0, 0, sw, shh);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(small, 0, 0, W, H);
    // 3 调色
    applyPreset(ctx, presetKey);
    // 4 高光溢出（小图放大叠 screen）
    downsampleBlur(ctx, canvas, 1 / 18, 'screen', 0.4);
    // 5 轻微色散
    ctx.save();
    ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.12;
    ctx.drawImage(canvas, 6, 0);
    ctx.restore();
    // 6 贴纸层
    holoFrame(ctx);
    pillTag(ctx, 38, 38, '✦ Y2K · 千禧显影机', true);
    pillTag(ctx, 38, H - 96, 'SO 2000 ★', false);
    P.scatterSparkles(ctx, rng, 7, ['#ffffff', '#fff2a8', '#ffd0f4']);
    P.drawDateStamp(ctx, rng, W - 48, H - 52);
    // 7 质感
    P.addGrain(ctx, rng, 0.1);
    P.addScanlines(ctx, 0.045);
    P.addVignette(ctx, 0.24);
    ctx.restore();
  }

  /* ---------- AI 图 → 千禧成品（底部字幕 + 日期戳） ----------
     cropBottomFrac：源图底部要裁掉的比例（Pollinations 的图右下角带平台水印，传 0.07） */
  function composeAi(canvas, img, text, seed, cropBottomFrac) {
    var ctx = canvas.getContext('2d');
    var rng = P.mulberry32((seed >>> 0) || 11);
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#1c1640'; ctx.fillRect(0, 0, W, H);
    drawCover(ctx, img, cropBottomFrac || 0);
    downsampleBlur(ctx, canvas, 1 / 18, 'screen', 0.16);
    // 底部压暗，托住字幕
    var scrim = ctx.createLinearGradient(0, H * 0.42, 0, H);
    scrim.addColorStop(0, 'rgba(12,8,36,0)');
    scrim.addColorStop(0.55, 'rgba(12,8,36,0.42)');
    scrim.addColorStop(1, 'rgba(12,8,36,0.8)');
    ctx.fillStyle = scrim; ctx.fillRect(0, H * 0.42, W, H * 0.58);
    P.scatterSparkles(ctx, rng, 5, ['#ffffff', '#fff2a8', '#ffd0f4'], 0.05, 0.4);
    // 句子字幕：白字 + 柔和阴影，左对齐压在底部
    var fit = P.fitText(ctx, text, W * 0.86, 3, [76, 68, 60, 54, 48, 42, 38], '900', CN);
    var lineH = fit.lineH || Math.round(fit.size * 1.28);
    var lastBaseline = H - 92;
    var firstBaseline = lastBaseline - lineH * (fit.lines.length - 1);
    ctx.save();
    ctx.font = '900 ' + fit.size + 'px ' + CN;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.shadowColor = 'rgba(8,6,30,0.55)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = '#ffffff';
    for (var i = 0; i < fit.lines.length; i++) {
      ctx.fillText(fit.lines[i], 64, firstBaseline + i * lineH);
    }
    ctx.restore();
    P.smallTag(ctx, 42, 44, '★ AI · 2000');
    P.drawDateStamp(ctx, rng, W - 44, 82);
    P.addGrain(ctx, rng, 0.06);
    P.addScanlines(ctx, 0.03);
    ctx.restore();
  }

  global.Y2KPhoto = {
    composePhoto: composePhoto,
    composeAi: composeAi,
    drawCover: drawCover
  };
})(window);
