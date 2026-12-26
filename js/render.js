/* Отрисовка игрового мира, персонажей, частиц и HUD. */
(function () {
  "use strict";

  var W = 1280, H = 720, GROUND_Y = 604;
  var TAU = Math.PI * 2;

  var ctx = null, state = null, images = {}, C = null, formatNum = null;
  var grads = null, gradCtx = null;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mod(n, m) { return ((n % m) + m) % m; }
  function frac(x) { return x - Math.floor(x); }

  function getGrads() {
    if (grads && gradCtx === ctx) return grads;
    gradCtx = ctx;
    var hud = ctx.createLinearGradient(0, 0, 0, 132);
    hud.addColorStop(0, "rgba(10, 6, 18, 0.62)");
    hud.addColorStop(0.62, "rgba(10, 6, 18, 0.25)");
    hud.addColorStop(1, "rgba(10, 6, 18, 0)");

    var vignette = ctx.createRadialGradient(W / 2, H * 0.47, 280, W / 2, H * 0.47, 760);
    vignette.addColorStop(0, "rgba(8, 4, 12, 0)");
    vignette.addColorStop(0.62, "rgba(8, 4, 12, 0.1)");
    vignette.addColorStop(1, "rgba(8, 4, 12, 0.46)");

    var danger = ctx.createRadialGradient(W / 2, H / 2, 250, W / 2, H / 2, 760);
    danger.addColorStop(0, "rgba(255, 45, 70, 0)");
    danger.addColorStop(0.58, "rgba(255, 45, 70, 0.1)");
    danger.addColorStop(1, "rgba(255, 40, 65, 0.72)");

    var flashRed = ctx.createRadialGradient(W / 2, H / 2, 180, W / 2, H / 2, 760);
    flashRed.addColorStop(0, "rgba(255, 60, 75, 0.06)");
    flashRed.addColorStop(0.6, "rgba(255, 50, 70, 0.42)");
    flashRed.addColorStop(1, "rgba(255, 40, 60, 0.92)");

    var flashCyan = ctx.createRadialGradient(W / 2, H / 2, 180, W / 2, H / 2, 760);
    flashCyan.addColorStop(0, "rgba(90, 225, 255, 0.04)");
    flashCyan.addColorStop(0.6, "rgba(90, 220, 255, 0.34)");
    flashCyan.addColorStop(1, "rgba(80, 215, 255, 0.9)");

    grads = { hud: hud, vignette: vignette, danger: danger, flashRed: flashRed, flashCyan: flashCyan };
    return grads;
  }

  /* ---------- Персонажи ---------- */
  function drawHeroSprite() {
    var img = state.hero === 8 ? images.hero2 : images.hero, menu = state.mode === "menu", over = state.mode === "gameover";
    var x = state.heroX;
    var feetY = (menu || over) ? GROUND_Y : GROUND_Y - state.jumpY;
    var jumpK = (menu || over) ? 0 : state.jumpY;
    var shadowK = clamp(1 - jumpK / 280, 0.4, 1);

    // тень
    ctx.save();
    ctx.fillStyle = "rgba(8, 4, 12, " + (0.34 * shadowK).toFixed(3) + ")";
    ctx.beginPath();
    ctx.ellipse(x, GROUND_Y + 5, 54 * shadowK, 9 * shadowK, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    // тёплое свечение при ускорении
    if (!menu && !over && state.boost > 0) {
      var gr = ctx.createRadialGradient(x - 32, GROUND_Y - 44, 6, x - 32, GROUND_Y - 44, 128);
      gr.addColorStop(0, "rgba(255, 185, 80, 0.34)");
      gr.addColorStop(0.55, "rgba(255, 140, 60, 0.13)");
      gr.addColorStop(1, "rgba(255, 140, 60, 0)");
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(x - 32, GROUND_Y - 44, 128, 0, TAU);
      ctx.fill();
    }

    var bob = 0, rot = 0, sx = 1, sy = 1;
    if (menu) {
      bob = Math.sin(state.time * 2.1) * 3;
      rot = Math.sin(state.time * 1.35) * 0.018;
    } else if (over) {
      rot = 0.13;
    } else {
      if (state.sliding && state.onGround) {
        rot = 0.065;
        sy = 0.58;
        sx = 1.05;
      } else if (state.onGround) {
        if (state.speed > 40) {
          bob = -Math.abs(Math.sin(state.runPhase)) * 6;
          rot = Math.sin(state.runPhase) * 0.02 * Math.min(1, state.speed / 450);
        } else {
          bob = Math.sin(state.time * 2) * 1.5;
        }
        if (state.stun > 0) {
          rot += Math.sin(state.time * 42) * 0.045;
          bob = 0;
        }
      } else {
        rot = clamp(state.vy * 0.000075, -0.075, 0.095);
      }
    }

    ctx.save();
    ctx.translate(x, feetY + bob);
    ctx.rotate(rot);
    if (sy !== 1) {
      ctx.translate(4, 0);
      ctx.scale(sx, sy);
    }
    ctx.scale(-1, 1); // разворачиваем лицом вправо
    if (!menu && !over && state.mode === "playing" && state.invuln > 0 && !state.shield && Math.floor(state.time * 24) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }
    if (img && img.complete && img.naturalWidth) {
      ctx.drawImage(img, -C.HERO_W / 2, -C.HERO_H, C.HERO_W, C.HERO_H);
    } else {
      ctx.fillStyle = "#c8956a";
      Actors.roundedRect(ctx, -C.HERO_W / 2, -C.HERO_H, C.HERO_W, C.HERO_H, 20);
      ctx.fill();
    }
    ctx.restore();

    // щит
    if (state.shield && !menu && !over && state.mode === "playing") {
      var sliding = state.sliding && state.onGround;
      var cy = feetY - (sliding ? 36 : 64);
      var r = (sliding ? 62 : 78) * (1 + 0.025 * Math.sin(state.time * 5.5));
      ctx.save();
      var sg = ctx.createRadialGradient(x, cy, r * 0.36, x, cy, r);
      sg.addColorStop(0, "rgba(110, 230, 255, 0.02)");
      sg.addColorStop(0.72, "rgba(110, 230, 255, 0.13)");
      sg.addColorStop(1, "rgba(150, 240, 255, 0.36)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(x, cy, r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(185, 247, 255, 0.8)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(x, cy, r, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.62)";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      var a1 = -2.45 + Math.sin(state.time * 1.5) * 0.16;
      ctx.beginPath();
      ctx.arc(x, cy, r - 5, a1, a1 + 0.7);
      ctx.stroke();
      var a2 = 0.65 - Math.sin(state.time * 1.2) * 0.14;
      ctx.beginPath();
      ctx.arc(x, cy, r - 5, a2, a2 + 0.52);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawChaserSprite() {
    var img = images.chaser, menu = state.mode === "menu", over = state.mode === "gameover";
    var x = state.chaserX;
    var close = clamp(1 - (state.gap - C.CATCH_GAP) / (C.START_GAP - C.CATCH_GAP), 0, 1);

    ctx.save();
    ctx.fillStyle = "rgba(8, 4, 12, 0.34)";
    ctx.beginPath();
    ctx.ellipse(x, GROUND_Y + 5, 40, 8, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    if (!menu) {
      var auraA = (over ? 0.34 : close * 0.3) + 0.04 * Math.sin(state.time * 6);
      if (auraA > 0.03) {
        var ag = ctx.createRadialGradient(x, GROUND_Y - 86, 8, x, GROUND_Y - 86, 118);
        ag.addColorStop(0, "rgba(255, 72, 98, " + (auraA * 0.85).toFixed(3) + ")");
        ag.addColorStop(1, "rgba(255, 72, 98, 0)");
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.arc(x, GROUND_Y - 86, 118, 0, TAU);
        ctx.fill();
      }
    }

    var bob = 0, lean = 0, sc = 1;
    if (menu) {
      bob = Math.sin(state.time * 1.9 + 1.1) * 3;
      lean = Math.sin(state.time * 1.2) * 0.018;
    } else if (over) {
      lean = 0.15;
      sc = 1.06;
    } else {
      if (state.speed > 40) bob = -Math.abs(Math.sin(state.runPhase * 0.92 + 1.35)) * 5;
      lean = 0.02 + close * 0.11;
      sc = 1 + close * 0.045;
    }

    ctx.save();
    ctx.translate(x, GROUND_Y + bob);
    ctx.rotate(lean);
    ctx.scale(sc, sc);
    if (img && img.complete && img.naturalWidth) {
      ctx.drawImage(img, -C.CHASER_W / 2, -C.CHASER_H, C.CHASER_W, C.CHASER_H);
    } else {
      ctx.fillStyle = "#b7a48e";
      Actors.roundedRect(ctx, -C.CHASER_W / 2, -C.CHASER_H, C.CHASER_W, C.CHASER_H, 22);
      ctx.fill();
    }
    ctx.restore();
  }

  /* ---------- Препятствия и бонусы ---------- */
  function drawGroundObstacles() {
    for (var i = 0; i < state.obstacles.length; i++) {
      var o = state.obstacles[i];
      if (o.type !== "tire" && o.type !== "car") continue;
      var img = o.type === "tire" ? images.tires : images.car;
      var w = o.drawW, h = o.drawH;
      ctx.save();
      ctx.fillStyle = "rgba(8, 4, 12, 0.34)";
      ctx.beginPath();
      ctx.ellipse(o.x, GROUND_Y + 5, w * 0.47, 8.5, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
      if (img && img.complete && img.naturalWidth) {
        ctx.drawImage(img, o.x - w / 2, GROUND_Y - h + 1, w, h);
      } else {
        ctx.fillStyle = o.type === "tire" ? "#2a2530" : "#e9e3da";
        Actors.roundedRect(ctx, o.x - w / 2, GROUND_Y - h, w, h, 8);
        ctx.fill();
      }
    }
  }

  function drawChicks() {
    for (var i = 0; i < state.obstacles.length; i++) {
      var o = state.obstacles[i];
      if (o.type !== "chick") continue;
      var bob = Math.sin(state.time * 4.4 + o.seed) * 2.5;
      var cy = GROUND_Y - C.CHICK_Y_OFF + bob;
      var img = images.chick;
      // тень на земле
      ctx.save();
      ctx.fillStyle = "rgba(8, 4, 12, 0.24)";
      ctx.beginPath();
      ctx.ellipse(o.x, GROUND_Y + 6, 24, 6, 0, 0, TAU);
      ctx.fill();
      // воздушный след позади
      ctx.strokeStyle = "rgba(255, 214, 160, 0.26)";
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(o.x + 22, cy + 2, 27, -0.62, 0.34);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 230, 190, 0.14)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(o.x + 41, cy + 2, 18, -0.5, 0.22);
      ctx.stroke();
      ctx.restore();
      // сам летающий цыплёнок
      ctx.save();
      ctx.translate(o.x, cy);
      ctx.rotate(Math.sin(state.time * 4.4 + o.seed + 0.9) * 0.055);
      if (img && img.complete && img.naturalWidth) {
        ctx.drawImage(img, -C.CHICK_W / 2, -C.CHICK_H / 2, C.CHICK_W, C.CHICK_H);
      } else {
        ctx.fillStyle = "#f0d89a";
        Actors.roundedRect(ctx, -C.CHICK_W / 2, -C.CHICK_H / 2, C.CHICK_W, C.CHICK_H, 12);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawBonuses() {
    for (var i = 0; i < state.bonuses.length; i++) {
      var b = state.bonuses[i];
      if (b.type === "energy" && images.boost9 && images.boost9.complete && images.boost9.naturalWidth) {
        var x = b.x;
        var y = b.y + Math.sin(state.time * 3.1 + (b.seed || 0)) * 4;
        var h = b.r * 2.6;
        var w = Math.round(images.boost9.naturalWidth * h / images.boost9.naturalHeight);
        ctx.save();
        ctx.drawImage(images.boost9, x - w / 2, y - h / 2, w, h);
        ctx.restore();
      } else {
        Actors.drawBonus(ctx, b, state.time);
      }
    }
  }

  /* ---------- Частицы и всплывающий текст ---------- */
  function drawParticles() {
    var i, p, t;
    ctx.save();
    // пыль
    for (i = 0; i < state.particles.length; i++) {
      p = state.particles[i];
      if (p.kind !== "dust") continue;
      t = clamp(p.life / p.max, 0, 1);
      ctx.globalAlpha = p.alpha * t;
      ctx.fillStyle = "rgb(" + p.color + ")";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size + (1 - t) * p.grow, 0, TAU);
      ctx.fill();
    }
    // искры
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    for (i = 0; i < state.particles.length; i++) {
      p = state.particles[i];
      if (p.kind !== "spark") continue;
      t = clamp(p.life / p.max, 0, 1);
      ctx.globalAlpha = Math.min(1, t * 1.5);
      ctx.strokeStyle = "rgb(" + p.color + ")";
      ctx.lineWidth = Math.max(1, p.size * (0.35 + 0.65 * t));
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFloaters() {
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    for (var i = 0; i < state.floaters.length; i++) {
      var f = state.floaters[i];
      var a = clamp(f.life / Math.max(0.001, f.max * 0.45), 0, 1);
      ctx.globalAlpha = a;
      ctx.font = "900 " + f.size + "px Rubik, Arial, sans-serif";
      ctx.lineWidth = Math.max(3, f.size * 0.22);
      ctx.strokeStyle = "rgba(22, 10, 28, 0.86)";
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();
  }

  function drawSpeedLines() {
    ctx.save();
    ctx.lineCap = "round";
    for (var i = 0; i < 15; i++) {
      var x = W + 220 - mod(state.time * (1150 + i * 85) + i * 311, W + 460);
      var y = 56 + ((i * 173 + 47) % 520);
      var len = 96 + (i % 4) * 52;
      ctx.strokeStyle = "rgba(255, 238, 194, " + (0.08 + 0.035 * (i % 3)).toFixed(3) + ")";
      ctx.lineWidth = 2 + (i % 2);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- HUD ---------- */
  function drawPill(x, y, w, h, fill, stroke) {
    Actors.roundedRect(ctx, x, y, w, h, h / 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function drawKeyHint(cx, cy, text, opts) {
    opts = opts || {};
    var alpha = clamp(opts.alpha == null ? 1 : opts.alpha, 0, 1);
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    var pulse = 1 + 0.04 * Math.sin(state.time * 7);
    ctx.font = "800 15px Rubik, Arial, sans-serif";
    var tw = ctx.measureText(text).width;
    var keyW = opts.noKey ? 0 : 34;
    var w = 26 + keyW + tw + 20;
    var x = cx - w / 2, y = cy - 19;
    drawPill(x, y, w, 38, opts.fill || "rgba(14, 9, 22, 0.76)", opts.stroke || "rgba(255, 208, 140, 0.38)");
    var tx = x + 13;
    if (!opts.noKey) {
      ctx.save();
      ctx.translate(x + 13 + 14, cy);
      ctx.scale(pulse, pulse);
      Actors.roundedRect(ctx, -14, -14, 28, 28, 7);
      var kg = ctx.createLinearGradient(0, -14, 0, 14);
      kg.addColorStop(0, "#ffe7bd");
      kg.addColorStop(1, "#f4b771");
      ctx.fillStyle = kg;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
      ctx.stroke();
      ctx.fillStyle = "#2b1622";
      ctx.font = "900 19px Rubik, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(opts.key || "→", 0, 1);
      ctx.restore();
      tx += keyW;
    }
    ctx.font = "800 15px Rubik, Arial, sans-serif";
    ctx.fillStyle = opts.color || "#ffe9cf";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, tx, cy + 1);
    ctx.restore();
  }

  function drawHud() {
    var g = getGrads();
    ctx.save();
    ctx.fillStyle = g.hud;
    ctx.fillRect(0, 0, W, 132);

    // сердца
    var lowPulse = state.hearts === 1 ? 1 + 0.09 * Math.sin(state.time * 8) : 1;
    for (var i = 0; i < state.maxHearts; i++) {
      var filled = i < state.hearts;
      var pulse = filled && i === 0 ? lowPulse : 1;
      Actors.drawHeart(ctx, 42 + i * 40, 44, 27, filled, pulse);
    }

    // чипы эффектов
    var chipX = 176;
    if (state.shield) {
      ctx.font = "800 12px Rubik, Arial, sans-serif";
      var sw = 34 + ctx.measureText("ЩИТ").width + 13;
      drawPill(chipX, 28, sw, 32, "rgba(40, 150, 200, 0.26)", "rgba(130, 235, 255, 0.55)");
      Actors.drawShieldIcon(ctx, chipX + 18, 44, 17, "#8feaff");
      ctx.fillStyle = "#c9f6ff";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("ЩИТ", chipX + 32, 45);
      chipX += sw + 8;
    }
    if (state.boost > 0) {
      var bw = 164;
      drawPill(chipX, 26, bw, 38, "rgba(255, 188, 64, 0.2)", "rgba(255, 214, 120, 0.55)");
      Actors.drawBoltIcon(ctx, chipX + 19, 43, 20, "#ffd55e");
      ctx.font = "800 11px Rubik, Arial, sans-serif";
      ctx.fillStyle = "#ffe7ad";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("УСКОРЕНИЕ", chipX + 34, 38);
      Actors.roundedRect(ctx, chipX + 34, 46, bw - 48, 5, 2.5);
      ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
      ctx.fill();
      var fracW = clamp(state.boost / C.BOOST_TIME, 0, 1) * (bw - 48);
      if (fracW > 1) {
        Actors.roundedRect(ctx, chipX + 34, 46, fracW, 5, 2.5);
        var bg = ctx.createLinearGradient(chipX + 34, 0, chipX + bw - 14, 0);
        bg.addColorStop(0, "#ffd46a");
        bg.addColorStop(1, "#ff8b45");
        ctx.fillStyle = bg;
        ctx.fill();
      }
      chipX += bw + 8;
    }

    // дистанция
    var distText = "ДИСТАНЦИЯ · " + formatNum(Math.floor(state.traveled / C.METER_PX)) + " м";
    ctx.font = "700 14px Rubik, Arial, sans-serif";
    var dw = ctx.measureText(distText).width;
    var pw = Math.max(178, dw + 38);
    drawPill(W / 2 - pw / 2, 26, pw, 34, "rgba(14, 9, 22, 0.6)", "rgba(255, 255, 255, 0.13)");
    ctx.fillStyle = "rgba(255, 240, 220, 0.9)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(distText, W / 2, 44);

    // очки и рекорд
    var liveRecord = state.best > 0 && state.score > state.best;
    var sx = W - 132;
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    ctx.font = "700 11px Rubik, Arial, sans-serif";
    ctx.fillStyle = "rgba(255, 243, 224, 0.62)";
    ctx.fillText("ОЧКИ", sx, 35);
    ctx.font = "400 32px 'Russo One', 'Arial Black', Impact, sans-serif";
    ctx.fillStyle = liveRecord ? "#ffd66e" : "#fff1d9";
    ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    ctx.fillText(formatNum(state.score), sx, 69);
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.font = "700 11.5px Rubik, Arial, sans-serif";
    ctx.fillStyle = liveRecord ? "#ffd66e" : "rgba(255, 224, 172, 0.78)";
    ctx.fillText(liveRecord ? "РЕКОРД ПОБИТ!" : "РЕКОРД " + formatNum(state.best), sx, 90);

    // кнопки звука и паузы
    var btnStyle = function (b) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, 19, 0, TAU);
      ctx.fillStyle = "rgba(14, 9, 22, 0.62)";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.17)";
      ctx.stroke();
    };
    btnStyle(C.HUD.mute);
    Actors.drawSpeakerIcon(ctx, C.HUD.mute.x, C.HUD.mute.y, 22, Sfx.isMuted());
    btnStyle(C.HUD.pause);
    Actors.drawPauseIcon(ctx, C.HUD.pause.x, C.HUD.pause.y, 17, "#ffe9cf");

    // подсказки
    if (state.mode === "playing") {
      if (state.hintT > 0) {
        var ha = clamp(state.hintT / 0.8, 0, 1);
        if (C.IS_COARSE) {
          drawKeyHint(W / 2, 100, "ГЕРОЙ БЕЖИТ САМ — ЖМИ «ПРЫЖОК» / «ПОДКАТ»", { alpha: ha, noKey: true, fill: "rgba(14, 9, 22, 0.74)" });
        } else {
          drawKeyHint(W / 2, 100, "ГЕРОЙ БЕЖИТ САМ: ПРОБЕЛ — ПРЫЖОК, ↓ — ПОДКАТ", { alpha: ha, noKey: true, fill: "rgba(14, 9, 22, 0.74)" });
        }
      }
      if (state.chickHint > 0) {
        var wa = clamp(state.chickHint / 0.45, 0, 1);
        var bounce = Math.sin(state.time * 11) * 2;
        drawKeyHint(W / 2, 146 + bounce, C.IS_COARSE ? "ПОДКАТ: ЖМИ «ПОДКАТ»" : "ЛЕТИТ ЦЫПЛЁНОК — ЖМИ", {
          alpha: wa, key: "↓", noKey: C.IS_COARSE,
          fill: "rgba(66, 17, 27, 0.86)", stroke: "rgba(255, 150, 110, 0.7)", color: "#ffe3d2"
        });
      }
    }
    ctx.restore();
  }

  function drawPet() {
    var pet = state.pet;
    if (pet !== 6 && pet !== 7) return;
    var img = pet === 6 ? images.pet6 : images.pet7;
    if (!img || !img.complete || !img.naturalWidth) return;
    var x = state.heroX - 78;
    var bob = -Math.abs(Math.sin(state.runPhase * 1.05)) * 4;
    var h = C.PET_H;
    var w = Math.round(img.naturalWidth * h / img.naturalHeight);
    ctx.save();
    if (state.mode === "gameover") ctx.globalAlpha = 0.85;
    ctx.drawImage(img, x - w / 2, GROUND_Y - h + bob, w, h);
    ctx.restore();
  }
  function drawAmbientOverlays() {
    var g = getGrads();
    ctx.fillStyle = g.vignette;
    ctx.fillRect(0, 0, W, H);

    if ((state.mode === "playing" || state.mode === "paused") && state.hearts === 1 && state.mode === "playing") {
      ctx.save();
      ctx.globalAlpha = 0.55 + 0.25 * Math.sin(state.time * 6);
      ctx.fillStyle = g.danger;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    if (state.hitFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.hitFlash) * 0.62;
      ctx.fillStyle = g.flashRed;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    if (state.shieldFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.shieldFlash) * 0.62;
      ctx.fillStyle = g.flashCyan;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  function draw() {
    if (!ctx) return;
    ctx.save();
    var shake = state.mode === "playing" ? state.shake : 0;
    if (shake > 0.2) {
      ctx.translate((Math.random() * 2 - 1) * shake, (Math.random() * 2 - 1) * shake * 0.7);
    }
    Backdrop.draw(ctx, state.bgTravel, state.time);

    var mode = state.mode;
    if (mode === "menu") {
      drawChaserSprite();
      drawPet();
      drawHeroSprite();
      drawParticles();
      drawFloaters();
    } else if (mode === "gameover") {
      drawGroundObstacles();
      drawBonuses();
      drawChaserSprite();
      drawPet();
      drawHeroSprite();
      drawChicks();
      drawParticles();
      drawFloaters();
    } else {
      drawGroundObstacles();
      drawBonuses();
      drawChaserSprite();
      drawPet();
      drawHeroSprite();
      drawChicks();
      drawParticles();
      drawFloaters();
      if (state.boost > 0 && mode === "playing") drawSpeedLines();
      drawHud();
    }
    ctx.restore();

    drawAmbientOverlays();
  }

  window.Render = {
    init: function (context, gameState, imgs, constants, fmt) {
      ctx = context; state = gameState; images = imgs; C = constants; formatNum = fmt;
      grads = null; gradCtx = null;
    },
    draw: draw
  };
})();
