/* Фон игры: закат, руины, пустошь и дорога. Всё рисуется процедурно, без внешних картинок. */
(function () {
  "use strict";

  var W = 1280, H = 720, GROUND_Y = 604;

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function mod(n, m) { return ((n % m) + m) % m; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---------- Статические данные ---------- */
  var rng = mulberry32(0xC0FFEE);
  var stars = [];
  for (var i = 0; i < 60; i++) {
    stars.push({
      x: rng() * W, y: 12 + Math.pow(rng(), 1.5) * 270,
      r: 0.6 + rng() * 1.4, a: 0.18 + rng() * 0.55, ph: rng() * 6.28
    });
  }

  var clouds = [
    { x: 120, y: 128, w: 330, h: 26, a: 0.2, s: 7 },
    { x: 620, y: 84, w: 230, h: 17, a: 0.14, s: 4 },
    { x: 1010, y: 186, w: 390, h: 28, a: 0.24, s: 9 },
    { x: 420, y: 238, w: 290, h: 20, a: 0.18, s: 6 },
    { x: 1480, y: 150, w: 350, h: 24, a: 0.16, s: 8 },
    { x: 1820, y: 250, w: 250, h: 17, a: 0.12, s: 5 }
  ];
  var CLOUD_W = 2200;

  var birds = [
    { x: 1080, y: 146, s: 1.0, sp: 17, ph: 0.2 },
    { x: 1150, y: 182, s: 0.72, sp: 21, ph: 1.7 },
    { x: 980, y: 112, s: 0.55, sp: 14, ph: 3.1 }
  ];

  function buildSkyline(seed, PW, cfg) {
    var r = mulberry32(seed), arr = [], x = 0;
    while (x < PW - 26) {
      var w = Math.min(cfg.minW + r() * (cfg.maxW - cfg.minW), PW - x);
      if (w < 16) break;
      var h = cfg.minH + Math.pow(r(), cfg.pow || 1) * (cfg.maxH - cfg.minH);
      var b = {
        x: x, w: w, h: h, roof: r(), seed: r(), wins: [],
        chimney: cfg.chimneys && r() < cfg.chimneyP && w > 38,
        stackH: 22 + r() * 26
      };
      if (cfg.windows) {
        for (var yy = 13; yy < h - 9; yy += 15) {
          for (var xx = 7; xx < w - 7; xx += 12) {
            if (r() < cfg.winP) {
              b.wins.push({ dx: xx, dy: yy, w: 4 + Math.floor(r() * 2), h: 5 + Math.floor(r() * 3), a: 0.22 + r() * 0.55 });
            }
          }
        }
      }
      arr.push(b);
      x += w + (r() < cfg.gapP ? 4 + r() * cfg.gapMax : 0);
    }
    return arr;
  }

  var CITY_FAR_W = 1500;
  var cityFar = buildSkyline(0xFA4C1, CITY_FAR_W, {
    minW: 30, maxW: 86, minH: 34, maxH: 132, pow: 1.35, minGapP: 0, gapP: 0.45, gapMax: 22
  });
  var CITY_NEAR_W = 1700;
  var cityNear = buildSkyline(0x9EA12, CITY_NEAR_W, {
    minW: 34, maxW: 128, minH: 32, maxH: 178, pow: 1.25, gapP: 0.3, gapMax: 34,
    windows: true, winP: 0.12, chimneys: true, chimneyP: 0.26
  });

  var PROPS_W = 1500;
  var props = [];
  (function () {
    var types = ["pole", "tree", "sign", "barrel", "pole", "tree", "tank", "tree"];
    var r = mulberry32(0x51763);
    var x = 70;
    for (var i = 0; i < types.length; i++) {
      props.push({ x: x, type: types[i], s: 0.86 + r() * 0.25, flip: r() < 0.5 });
      x += 125 + r() * 95;
    }
    var k = PROPS_W / x;
    props.forEach(function (p) { p.x *= k; });
  })();

  var GROUND_W = 1100;
  var shoulderBits = [];
  (function () {
    var r = mulberry32(0x5A9D);
    for (var i = 0; i < 34; i++) {
      shoulderBits.push({
        x: r() * GROUND_W, y: 2 + r() * 7, len: 3 + r() * 8,
        type: r() < 0.6 ? 0 : 1, a: 0.35 + r() * 0.45
      });
    }
  })();

  var cracks = [];
  (function () {
    var r = mulberry32(0xC4AC);
    for (var i = 0; i < 7; i++) {
      var pts = [[0, 0]], px = 0, py = 0;
      for (var j = 0; j < 4; j++) {
        px += 12 + r() * 20; py += (r() - 0.5) * 13;
        pts.push([px, py]);
      }
      cracks.push({ x: r() * GROUND_W, y: 20 + r() * 78, pts: pts });
    }
  })();

  var pebbles = [];
  (function () {
    var r = mulberry32(0x9EBB1E);
    for (var i = 0; i < 26; i++) {
      pebbles.push({ x: r() * GROUND_W, y: 24 + r() * 78, rx: 1.2 + r() * 3.2, ry: 0.8 + r() * 1.6, a: 0.08 + r() * 0.12, light: r() < 0.45 });
    }
  })();

  var gradientCache = null;
  var gradientCtx = null;
  function getGradients(ctx) {
    if (gradientCache && gradientCtx === ctx) return gradientCache;
    gradientCtx = ctx;
    var sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, "#1a1136");
    sky.addColorStop(0.26, "#392049");
    sky.addColorStop(0.48, "#753258");
    sky.addColorStop(0.66, "#b64e4f");
    sky.addColorStop(0.81, "#e9814c");
    sky.addColorStop(0.93, "#f6a958");
    sky.addColorStop(1, "#f9ba66");

    var sunGlow = ctx.createRadialGradient(940, 398, 20, 940, 398, 340);
    sunGlow.addColorStop(0, "rgba(255, 221, 140, 0.58)");
    sunGlow.addColorStop(0.36, "rgba(255, 164, 92, 0.27)");
    sunGlow.addColorStop(0.7, "rgba(255, 128, 82, 0.08)");
    sunGlow.addColorStop(1, "rgba(255, 120, 80, 0)");

    var sun = ctx.createRadialGradient(904, 360, 8, 940, 398, 114);
    sun.addColorStop(0, "#fff7cf");
    sun.addColorStop(0.42, "#ffdc85");
    sun.addColorStop(0.8, "#ffa051");
    sun.addColorStop(1, "#ff7d45");

    var road = ctx.createLinearGradient(0, GROUND_Y, 0, H);
    road.addColorStop(0, "#4b343b");
    road.addColorStop(0.28, "#3a2831");
    road.addColorStop(0.72, "#261a22");
    road.addColorStop(1, "#170f16");

    var sand = ctx.createLinearGradient(0, GROUND_Y, 0, GROUND_Y + 11);
    sand.addColorStop(0, "#f0b36d");
    sand.addColorStop(0.45, "#d79455");
    sand.addColorStop(1, "#b47140");

    var haze = ctx.createLinearGradient(0, 430, 0, GROUND_Y);
    haze.addColorStop(0, "rgba(255, 150, 90, 0)");
    haze.addColorStop(0.7, "rgba(255, 160, 95, 0.2)");
    haze.addColorStop(1, "rgba(255, 186, 118, 0.32)");

    gradientCache = { sky: sky, sunGlow: sunGlow, sun: sun, road: road, sand: sand, haze: haze };
    return gradientCache;
  }

  /* ---------- Небо ---------- */
  function drawSky(ctx, bgTravel, time) {
    var g = getGradients(ctx);
    ctx.fillStyle = g.sky;
    ctx.fillRect(0, 0, W, GROUND_Y + 2);

    // звёзды
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var alpha = s.a * (0.62 + 0.38 * Math.sin(time * 1.25 + s.ph));
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = "#ffeac9";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, 6.2832);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // солнечное свечение и диск
    ctx.fillStyle = g.sunGlow;
    ctx.beginPath();
    ctx.arc(940, 398, 340, 0, 6.2832);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(940, 398, 112, 0, 6.2832);
    ctx.fillStyle = g.sun;
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = "rgba(63, 30, 66, 0.5)";
    var bars = [[390, 3, 240], [412, 5, 240], [437, 7, 240], [466, 10, 240], [500, 14, 240]];
    for (var b = 0; b < bars.length; b++) {
      ctx.fillRect(940 - bars[b][2] / 2, bars[b][0], bars[b][2], bars[b][1]);
    }
    ctx.restore();

    // облака
    var cloudColors = ["rgba(255, 168, 118, 1)", "rgba(255, 186, 128, 1)", "rgba(210, 118, 128, 1)"];
    for (var c = 0; c < clouds.length; c++) {
      var cl = clouds[c];
      var cx = mod(cl.x + time * cl.s + bgTravel * 0.02, CLOUD_W) - 420;
      var col = cloudColors[c % cloudColors.length];
      ctx.save();
      ctx.globalAlpha = cl.a;
      ctx.fillStyle = col;
      // мягкое вытянутое облако из нескольких эллипсов
      ctx.beginPath();
      ctx.ellipse(cx, cl.y, cl.w * 0.5, cl.h * 0.5, 0, 0, 6.2832);
      ctx.ellipse(cx - cl.w * 0.28, cl.y + cl.h * 0.22, cl.w * 0.3, cl.h * 0.38, 0, 0, 6.2832);
      ctx.ellipse(cx + cl.w * 0.3, cl.y + cl.h * 0.16, cl.w * 0.34, cl.h * 0.44, 0, 0, 6.2832);
      ctx.ellipse(cx + cl.w * 0.08, cl.y - cl.h * 0.34, cl.w * 0.26, cl.h * 0.48, 0, 0, 6.2832);
      ctx.fill();
      ctx.restore();
    }

    // птицы
    ctx.save();
    ctx.strokeStyle = "rgba(38, 22, 48, 0.62)";
    ctx.lineCap = "round";
    for (var k = 0; k < birds.length; k++) {
      var bd = birds[k];
      var bx = mod(bd.x - time * bd.sp + bgTravel * 0.015, 1560) - 120;
      var by = bd.y + Math.sin(time * 0.7 + bd.ph) * 9;
      var wing = Math.sin(time * 5.2 + bd.ph) * 5 * bd.s;
      ctx.lineWidth = 2.1 * bd.s;
      ctx.beginPath();
      ctx.moveTo(bx - 12 * bd.s, by - 2 * bd.s + wing);
      ctx.quadraticCurveTo(bx - 5 * bd.s, by - 5 * bd.s, bx, by);
      ctx.quadraticCurveTo(bx + 5 * bd.s, by - 5 * bd.s, bx + 12 * bd.s, by - 2 * bd.s + wing);
      ctx.stroke();
    }
    ctx.restore();

    // дымка у горизонта
    ctx.fillStyle = g.haze;
    ctx.fillRect(0, 430, W, GROUND_Y - 430 + 2);
  }

  /* ---------- Городские руины ---------- */
  function drawBuilding(ctx, b, sx, baseY, color, detail) {
    var top = baseY - b.h;
    var w = b.w, h = b.h;
    ctx.fillStyle = color;
    ctx.fillRect(sx, top, w, h);

    // надстройки/крыши
    var r = b.roof;
    if (r < 0.34) {
      // плоская крыша с парапетом
      ctx.fillRect(sx + w * 0.12, top - 5, w * 0.34, 5);
      ctx.fillRect(sx + w * 0.64, top - 3, w * 0.2, 3);
    } else if (r < 0.52) {
      // разрушенная ступенчатая крыша
      ctx.fillRect(sx, top - h * 0.12, w * 0.34, h * 0.12);
      ctx.fillRect(sx + w * 0.42, top - h * 0.22, w * 0.26, h * 0.22);
      ctx.fillRect(sx + w * 0.76, top - h * 0.07, w * 0.2, h * 0.07);
    } else if (r < 0.68) {
      // антенна
      ctx.fillRect(sx + w * 0.7 - 1.5, top - 22 - b.seed * 16, 3, 26);
      ctx.fillRect(sx + w * 0.7 - 8, top - 20, 16, 2);
      if (detail) {
        ctx.fillStyle = "rgba(255, 120, 100, " + (0.35 + 0.35 * Math.abs(Math.sin(b.seed * 9))) + ")";
        ctx.fillRect(sx + w * 0.7 - 2.2, top - 22 - b.seed * 16, 4.4, 4.4);
        ctx.fillStyle = color;
      }
    } else if (r < 0.84) {
      // скошенная крыша
      ctx.beginPath();
      ctx.moveTo(sx, top);
      ctx.lineTo(sx + w * 0.22, top - 11 - b.seed * 8);
      ctx.lineTo(sx + w, top);
      ctx.closePath();
      ctx.fill();
    } else {
      // бак на крыше
      ctx.fillRect(sx + w * 0.34, top - 15, w * 0.3, 11);
      ctx.fillRect(sx + w * 0.37, top - 4, 3, 4);
      ctx.fillRect(sx + w * 0.58, top - 4, 3, 4);
    }

    // окна
    if (detail && b.wins.length) {
      for (var i = 0; i < b.wins.length; i++) {
        var win = b.wins[i];
        ctx.fillStyle = "rgba(20, 12, 26, 0.5)";
        ctx.fillRect(sx + win.dx, top + win.dy, win.w, win.h);
        if (win.a > 0.5) {
          ctx.fillStyle = "rgba(255, 198, 112, " + (win.a * 0.7).toFixed(3) + ")";
          ctx.fillRect(sx + win.dx + 1, top + win.dy + 1, win.w - 2, win.h - 2);
        }
      }
    }
  }

  function drawSmoke(ctx, x, y, b, time) {
    for (var k = 0; k < 5; k++) {
      var t = mod(time * 0.13 + k * 0.2 + b.seed, 1);
      var px = x + t * 34 + Math.sin(time * 0.6 + k * 1.7 + b.seed * 6) * (4 + t * 9);
      var py = y - t * 78;
      var alpha = (1 - t) * 0.2;
      ctx.fillStyle = "rgba(56, 35, 62, " + alpha.toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(px, py, 5 + t * 19, 0, 6.2832);
      ctx.fill();
    }
  }

  function drawFarCity(ctx, bgTravel) {
    var off = bgTravel * 0.095;
    ctx.save();
    ctx.globalAlpha = 0.72;
    for (var i = 0; i < cityFar.length; i++) {
      var b = cityFar[i];
      var x = mod(b.x - off, CITY_FAR_W);
      for (var k = 0; k < 2; k++) {
        var sx = x - k * CITY_FAR_W;
        if (sx + b.w < -10 || sx > W + 10) continue;
        drawBuilding(ctx, b, sx, 600, "#6f3a5a", false);
      }
    }
    ctx.restore();
  }

  function drawNearCity(ctx, bgTravel, time) {
    var off = bgTravel * 0.21;
    for (var i = 0; i < cityNear.length; i++) {
      var b = cityNear[i];
      var x = mod(b.x - off, CITY_NEAR_W);
      for (var k = 0; k < 2; k++) {
        var sx = x - k * CITY_NEAR_W;
        if (sx + b.w < -20 || sx > W + 20) continue;
        var stackTopY = 0;
        if (b.chimney) {
          stackTopY = 602 - b.h - b.stackH;
          drawSmoke(ctx, sx + b.w * 0.72, stackTopY + 2, b, time);
          ctx.fillStyle = "#3b1e3f";
          ctx.fillRect(sx + b.w * 0.68, stackTopY, 11, b.stackH + 2);
          ctx.fillStyle = "#2e1734";
          ctx.fillRect(sx + b.w * 0.68 - 2, stackTopY, 15, 4);
        }
        drawBuilding(ctx, b, sx, 602, "#3b1e3f", true);
      }
    }
  }

  /* ---------- Силуэты на горизонте ---------- */
  function drawProp(ctx, p, x) {
    ctx.save();
    ctx.translate(x, GROUND_Y + 3);
    ctx.scale(p.s * (p.flip ? -1 : 1), p.s);
    ctx.strokeStyle = "#26172e";
    ctx.fillStyle = "#26172e";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (p.type === "pole") {
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(5, -128); ctx.stroke();
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-30, -106); ctx.lineTo(38, -112); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-21, -88); ctx.lineTo(31, -93); ctx.stroke();
      ctx.lineWidth = 3;
      [-26, -6, 14, 32].forEach(function (ix, n) {
        ctx.beginPath(); ctx.moveTo(ix + 2, -106 - n); ctx.lineTo(ix + 2, -116 - n); ctx.stroke();
      });
      // провисший провод
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = "rgba(38, 23, 46, 0.7)";
      ctx.beginPath();
      ctx.moveTo(34, -110);
      ctx.quadraticCurveTo(120, -78, 205, -108);
      ctx.stroke();
    } else if (p.type === "tree") {
      ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-7, -44, 2, -88); ctx.stroke();
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-2, -52); ctx.quadraticCurveTo(-30, -66, -38, -96); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -66); ctx.quadraticCurveTo(26, -82, 30, -110); ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-33, -88); ctx.quadraticCurveTo(-44, -96, -48, -116); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(26, -100); ctx.quadraticCurveTo(34, -112, 24, -126); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2, -88); ctx.quadraticCurveTo(6, -104, -2, -116); ctx.stroke();
    } else if (p.type === "sign") {
      ctx.rotate(-0.045);
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(-24, -72); ctx.moveTo(34, 0); ctx.lineTo(28, -72); ctx.stroke();
      ctx.fillStyle = "#2b1932";
      ctx.fillRect(-58, -128, 116, 62);
      ctx.strokeStyle = "rgba(255, 179, 108, 0.2)";
      ctx.lineWidth = 3;
      ctx.strokeRect(-50, -120, 100, 46);
      ctx.strokeStyle = "rgba(255, 150, 90, 0.22)";
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-45, -90); ctx.lineTo(-12, -108); ctx.moveTo(-30, -80); ctx.lineTo(18, -106); ctx.stroke();
    } else if (p.type === "barrel") {
      ctx.fillRect(-26, -44, 24, 44);
      ctx.fillRect(6, -38, 22, 38);
      ctx.fillStyle = "rgba(255, 175, 105, 0.16)";
      ctx.fillRect(-26, -32, 24, 4);
      ctx.fillRect(6, -27, 22, 4);
    } else if (p.type === "tank") {
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-26, 0); ctx.lineTo(-20, -72); ctx.moveTo(26, 0); ctx.lineTo(20, -72);
      ctx.moveTo(-20, -44); ctx.lineTo(22, -58); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-38, -72); ctx.lineTo(38, -72); ctx.lineTo(38, -118);
      ctx.quadraticCurveTo(38, -136, 0, -136); ctx.quadraticCurveTo(-38, -136, -38, -118);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255, 170, 100, 0.12)";
      ctx.fillRect(-34, -112, 68, 4);
    }
    ctx.restore();
  }

  function drawProps(ctx, bgTravel) {
    var off = bgTravel * 0.46;
    ctx.save();
    ctx.globalAlpha = 0.94;
    for (var i = 0; i < props.length; i++) {
      var p = props[i];
      var x = mod(p.x - off, PROPS_W);
      if (x < W + 90) drawProp(ctx, p, x);
      if (x - PROPS_W > -90) drawProp(ctx, p, x - PROPS_W);
    }
    ctx.restore();
  }

  /* ---------- Земля и дорога ---------- */
  function drawGround(ctx, bgTravel, time) {
    var g = getGradients(ctx);
    ctx.fillStyle = g.road;
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);

    // песчаная обочина
    ctx.fillStyle = g.sand;
    ctx.fillRect(0, GROUND_Y, W, 11);
    ctx.fillStyle = "rgba(255, 224, 172, 0.45)";
    ctx.fillRect(0, GROUND_Y, W, 1.6);
    ctx.fillStyle = "rgba(58, 32, 32, 0.35)";
    ctx.fillRect(0, GROUND_Y + 11, W, 2.2);

    // травинки и камешки на обочине
    var so = mod(bgTravel, GROUND_W);
    for (var i = 0; i < shoulderBits.length; i++) {
      var sb = shoulderBits[i];
      var sx = mod(sb.x - so, GROUND_W);
      for (var k = 0; k < 2; k++) {
        var xx = sx - k * GROUND_W;
        if (xx < -20 || xx > W + 20) continue;
        if (sb.type === 0) {
          ctx.strokeStyle = "rgba(118, 72, 42, " + sb.a.toFixed(2) + ")";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(xx, GROUND_Y + 4 + sb.y * 0.4);
          ctx.lineTo(xx - 2, GROUND_Y + 4 + sb.y * 0.4 - sb.len);
          ctx.moveTo(xx + 1, GROUND_Y + 4 + sb.y * 0.4);
          ctx.lineTo(xx + 3, GROUND_Y + 4 + sb.y * 0.4 - sb.len * 0.8);
          ctx.stroke();
        } else {
          ctx.fillStyle = "rgba(99, 62, 45, " + sb.a.toFixed(2) + ")";
          ctx.beginPath();
          ctx.ellipse(xx, GROUND_Y + 3 + sb.y * 0.6, sb.len * 0.55, 1.4 + sb.len * 0.12, 0, 0, 6.2832);
          ctx.fill();
        }
      }
    }

    // трещины на асфальте
    var co = mod(bgTravel, GROUND_W);
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(8, 5, 12, 0.4)";
    ctx.lineWidth = 1.7;
    for (var c = 0; c < cracks.length; c++) {
      var cr = cracks[c];
      var cx = mod(cr.x - co, GROUND_W);
      for (var kk = 0; kk < 2; kk++) {
        var bx = cx - kk * GROUND_W;
        if (bx < -120 || bx > W + 20) continue;
        ctx.beginPath();
        ctx.moveTo(bx, GROUND_Y + cr.y);
        for (var j = 0; j < cr.pts.length; j++) ctx.lineTo(bx + cr.pts[j][0], GROUND_Y + cr.y + cr.pts[j][1]);
        ctx.stroke();
      }
    }
    ctx.restore();

    // камешки на асфальте
    var po = mod(bgTravel, GROUND_W);
    for (var p = 0; p < pebbles.length; p++) {
      var pb = pebbles[p];
      var px = mod(pb.x - po, GROUND_W);
      for (var kp = 0; kp < 2; kp++) {
        var ppx = px - kp * GROUND_W;
        if (ppx < -10 || ppx > W + 10) continue;
        ctx.fillStyle = pb.light
          ? "rgba(255, 208, 160, " + pb.a.toFixed(2) + ")"
          : "rgba(10, 6, 12, " + (pb.a + 0.12).toFixed(2) + ")";
        ctx.beginPath();
        ctx.ellipse(ppx, GROUND_Y + pb.y, pb.rx, pb.ry, 0.2, 0, 6.2832);
        ctx.fill();
      }
    }

    // разметка
    var dashOffset = mod(bgTravel, 148);
    ctx.fillStyle = "rgba(255, 213, 148, 0.25)";
    for (var dx = -dashOffset; dx < W; dx += 148) {
      ctx.fillRect(dx, GROUND_Y + 84, 76, 6);
    }
    ctx.fillStyle = "rgba(255, 213, 148, 0.08)";
    for (var dx2 = -mod(bgTravel * 1.08, 210); dx2 < W; dx2 += 210) {
      ctx.fillRect(dx2, GROUND_Y + 105, 94, 3);
    }

    // лёгкое затемнение к низу
    var bottom = ctx.createLinearGradient(0, 660, 0, H);
    bottom.addColorStop(0, "rgba(8, 4, 12, 0)");
    bottom.addColorStop(1, "rgba(8, 4, 12, 0.5)");
    ctx.fillStyle = bottom;
    ctx.fillRect(0, 660, W, H - 660);
  }

  window.Backdrop = {
    W: W, H: H, GROUND_Y: GROUND_Y,
    draw: function (ctx, bgTravel, time) {
      drawSky(ctx, bgTravel, time);
      drawFarCity(ctx, bgTravel);
      drawNearCity(ctx, bgTravel, time);
      drawProps(ctx, bgTravel);
      drawGround(ctx, bgTravel, time);
    }
  };
})();
