/* Векторные элементы: бонусы и иконки HUD. */
(function () {
  "use strict";

  var TAU = Math.PI * 2;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function roundedRect(ctx, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function heartPath(ctx, cx, cy, s) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + s * 0.43);
    ctx.bezierCurveTo(cx - s * 0.64, cy + s * 0.02, cx - s * 0.58, cy - s * 0.52, cx - s * 0.26, cy - s * 0.52);
    ctx.bezierCurveTo(cx - s * 0.09, cy - s * 0.52, cx, cy - s * 0.38, cx, cy - s * 0.27);
    ctx.bezierCurveTo(cx, cy - s * 0.38, cx + s * 0.09, cy - s * 0.52, cx + s * 0.26, cy - s * 0.52);
    ctx.bezierCurveTo(cx + s * 0.58, cy - s * 0.52, cx + s * 0.64, cy + s * 0.02, cx, cy + s * 0.43);
    ctx.closePath();
  }

  function drawHeart(ctx, cx, cy, s, filled, pulse) {
    ctx.save();
    ctx.translate(cx, cy);
    if (pulse && pulse !== 1) ctx.scale(pulse, pulse);
    heartPath(ctx, 0, 0, s);
    if (filled) {
      var g = ctx.createLinearGradient(0, -s * 0.5, 0, s * 0.45);
      g.addColorStop(0, "#ff9aa6");
      g.addColorStop(0.5, "#ff576d");
      g.addColorStop(1, "#e33054");
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(255, 235, 225, 0.75)";
      ctx.stroke();
      ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
      ctx.beginPath();
      ctx.ellipse(-s * 0.22, -s * 0.28, s * 0.1, s * 0.055, -0.6, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillStyle = "rgba(12, 7, 19, 0.5)";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(255, 240, 225, 0.3)";
      ctx.stroke();
    }
    ctx.restore();
  }

  function bonusColors(type) {
    if (type === "medkit") return { main: "#ff7787", soft: "rgba(255, 100, 120, ", rgb: "255, 110, 130" };
    if (type === "energy") return { main: "#ffd34f", soft: "rgba(255, 200, 70, ", rgb: "255, 205, 80" };
    if (type === "shield") return { main: "#78e7ff", soft: "rgba(100, 220, 255, ", rgb: "110, 225, 255" };
    // биткоин: фирменный оранжевый
    return { main: "#f9a11b", soft: "rgba(247, 147, 26, ", rgb: "247, 150, 35" };
  }

  function drawMedkit(ctx, x, y) {
    // ручка
    ctx.strokeStyle = "#e8c6a2";
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(x, y - 13, 7, Math.PI, TAU);
    ctx.stroke();
    // корпус
    roundedRect(ctx, x - 19, y - 15, 38, 31, 7);
    var g = ctx.createLinearGradient(0, y - 15, 0, y + 16);
    g.addColorStop(0, "#fff8ea");
    g.addColorStop(1, "#f2dcc3");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(90, 42, 44, 0.45)";
    ctx.stroke();
    // красный крест
    ctx.fillStyle = "#ff4e63";
    roundedRect(ctx, x - 4, y - 10, 8, 21, 2.5); ctx.fill();
    roundedRect(ctx, x - 10.5, y - 3.5, 21, 8, 2.5); ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    roundedRect(ctx, x - 3, y - 9, 2.5, 8, 1.2); ctx.fill();
  }

  function drawEnergy(ctx, x, y) {
    // банка-энергетик
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.1);
    roundedRect(ctx, -11, -16, 22, 33, 5.5);
    var g = ctx.createLinearGradient(-11, -16, 11, 17);
    g.addColorStop(0, "#fff3a0");
    g.addColorStop(0.45, "#ffc83c");
    g.addColorStop(1, "#f08b24");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(70, 28, 14, 0.55)";
    ctx.stroke();
    // крышка
    ctx.fillStyle = "#5a2c22";
    roundedRect(ctx, -8, -19, 16, 5, 2.2); ctx.fill();
    // молния
    ctx.fillStyle = "#4a1a1c";
    ctx.beginPath();
    ctx.moveTo(2, -12); ctx.lineTo(-6, 1); ctx.lineTo(-0.5, 1); ctx.lineTo(-3, 13);
    ctx.lineTo(6, -1.5); ctx.lineTo(0.5, -1.5); ctx.closePath();
    ctx.fill();
    // блик
    ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
    roundedRect(ctx, -8, -10, 3, 18, 1.5); ctx.fill();
    ctx.restore();
  }

  function shieldPath(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.52);
    ctx.lineTo(x + s * 0.42, y - s * 0.36);
    ctx.lineTo(x + s * 0.42, y + s * 0.04);
    ctx.bezierCurveTo(x + s * 0.4, y + s * 0.32, x + s * 0.18, y + s * 0.5, x, y + s * 0.58);
    ctx.bezierCurveTo(x - s * 0.18, y + s * 0.5, x - s * 0.4, y + s * 0.32, x - s * 0.42, y + s * 0.04);
    ctx.lineTo(x - s * 0.42, y - s * 0.36);
    ctx.closePath();
  }

  function drawShield(ctx, x, y, s) {
    shieldPath(ctx, x, y, s);
    var g = ctx.createLinearGradient(x, y - s * 0.5, x, y + s * 0.55);
    g.addColorStop(0, "#b9f7ff");
    g.addColorStop(0.5, "#59c9ff");
    g.addColorStop(1, "#2b7dff");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = Math.max(1.8, s * 0.085);
    ctx.strokeStyle = "rgba(240, 253, 255, 0.88)";
    ctx.stroke();
    // внутренний блик
    ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
    ctx.lineWidth = Math.max(1.4, s * 0.07);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.3);
    ctx.lineTo(x, y + s * 0.3);
    ctx.moveTo(x - s * 0.18, y + s * 0.01);
    ctx.lineTo(x + s * 0.18, y + s * 0.01);
    ctx.stroke();
  }

  function drawBitcoin(ctx, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    // тёмный ободок и золотая монета
    var g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, "#ffd35c");
    g.addColorStop(0.45, "#f9a11b");
    g.addColorStop(1, "#dd7207");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.lineWidth = Math.max(2, r * 0.11);
    ctx.strokeStyle = "#8a4206";
    ctx.stroke();

    // блик по верхнему краю
    ctx.strokeStyle = "rgba(255, 246, 204, 0.7)";
    ctx.lineWidth = Math.max(1.6, r * 0.09);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.8, Math.PI * 1.06, Math.PI * 1.56);
    ctx.stroke();

    // знак ₿: белая «B» с двумя вертикальными штрихами, с наклоном как в логотипе
    ctx.rotate(0.2);
    ctx.translate(-0.055 * r, 0);
    var s = r;
    ctx.fillStyle = "#fffaf0";
    // вертикальные штрихи, выступающие сверху и снизу
    roundedRect(ctx, -0.07 * s, -0.66 * s, 0.13 * s, 1.32 * s, 0.04 * s);
    ctx.fill();
    roundedRect(ctx, 0.17 * s, -0.66 * s, 0.13 * s, 1.32 * s, 0.04 * s);
    ctx.fill();
    // буква «B»
    ctx.strokeStyle = "#fffaf0";
    ctx.lineWidth = s * 0.17;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-0.24 * s, -0.42 * s);
    ctx.lineTo(-0.24 * s, 0.42 * s);
    ctx.moveTo(-0.24 * s, -0.42 * s);
    ctx.lineTo(0.1 * s, -0.42 * s);
    ctx.bezierCurveTo(0.36 * s, -0.42 * s, 0.36 * s, -0.04 * s, 0.1 * s, -0.04 * s);
    ctx.lineTo(-0.24 * s, -0.04 * s);
    ctx.moveTo(-0.24 * s, -0.04 * s);
    ctx.lineTo(0.16 * s, -0.04 * s);
    ctx.bezierCurveTo(0.44 * s, -0.04 * s, 0.44 * s, 0.42 * s, 0.16 * s, 0.42 * s);
    ctx.lineTo(-0.24 * s, 0.42 * s);
    ctx.stroke();
    ctx.restore();
  }

  function drawBonus(ctx, b, time) {
    var x = b.x;
    var y = b.y + Math.sin(time * 3.1 + (b.seed || 0)) * 4;
    var col = bonusColors(b.type);
    var pulse = 0.5 + 0.5 * Math.sin(time * 4.2 + (b.seed || 0) * 1.7);

    // свечение
    var haloR = b.r + 22 + pulse * 5;
    var g = ctx.createRadialGradient(x, y, 2, x, y, haloR);
    g.addColorStop(0, "rgba(" + col.rgb + ", 0.42)");
    g.addColorStop(0.5, "rgba(" + col.rgb + ", 0.17)");
    g.addColorStop(1, "rgba(" + col.rgb + ", 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, haloR, 0, TAU);
    ctx.fill();

    ctx.save();
    if (b.type === "coin") {
      drawBitcoin(ctx, x, y, b.r);
    } else if (b.type === "medkit") {
      drawMedkit(ctx, x, y);
    } else if (b.type === "energy") {
      drawEnergy(ctx, x, y);
    } else {
      drawShield(ctx, x, y, b.r * 2.15);
    }
    ctx.restore();

    // маленькие искорки вокруг
    ctx.fillStyle = "rgba(" + col.rgb + ", " + (0.35 + 0.3 * pulse).toFixed(2) + ")";
    for (var i = 0; i < 2; i++) {
      var a = time * (1.4 + i * 0.5) + (b.seed || 0) + i * 2.7;
      var sx = x + Math.cos(a) * (b.r + 12);
      var sy = y + Math.sin(a * 1.3) * (b.r * 0.75 + 4);
      ctx.beginPath();
      ctx.arc(sx, sy, 1.7, 0, TAU);
      ctx.fill();
    }
  }

  /* ---------- Иконки HUD ---------- */
  function drawShieldIcon(ctx, cx, cy, s, color) {
    ctx.save();
    shieldPath(ctx, cx, cy, s);
    ctx.fillStyle = color || "#7fe8ff";
    ctx.fill();
    ctx.lineWidth = Math.max(1.4, s * 0.1);
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.stroke();
    ctx.restore();
  }

  function drawBoltIcon(ctx, cx, cy, s, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s / 24, s / 24);
    ctx.fillStyle = color || "#ffd257";
    ctx.beginPath();
    ctx.moveTo(3.5, -12); ctx.lineTo(-7, 2.2); ctx.lineTo(-0.8, 2.2); ctx.lineTo(-3.5, 12);
    ctx.lineTo(7.2, -2.2); ctx.lineTo(0.8, -2.2); ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawSpeakerIcon(ctx, cx, cy, s, muted) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s / 24, s / 24);
    ctx.fillStyle = muted ? "#ff9a86" : "#ffe9cf";
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-10, -4); ctx.lineTo(-5, -4); ctx.lineTo(1.5, -9.5);
    ctx.lineTo(1.5, 9.5); ctx.lineTo(-5, 4); ctx.lineTo(-10, 4);
    ctx.closePath();
    ctx.fill();
    if (muted) {
      ctx.beginPath();
      ctx.moveTo(6, -4); ctx.lineTo(13.5, 4);
      ctx.moveTo(13.5, -4); ctx.lineTo(6, 4);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(2.5, 0, 5.2, -0.9, 0.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(2.5, 0, 9.2, -0.86, 0.86);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPauseIcon(ctx, cx, cy, s, color) {
    ctx.save();
    ctx.fillStyle = color || "#ffe9cf";
    var w = s * 0.26, h = s * 0.72, gap = s * 0.18;
    roundedRect(ctx, cx - gap - w, cy - h / 2, w, h, Math.min(3, w / 2));
    ctx.fill();
    roundedRect(ctx, cx + gap, cy - h / 2, w, h, Math.min(3, w / 2));
    ctx.fill();
    ctx.restore();
  }

  window.Actors = {
    roundedRect: roundedRect,
    heartPath: heartPath,
    drawHeart: drawHeart,
    drawBonus: drawBonus,
    drawShieldIcon: drawShieldIcon,
    drawBoltIcon: drawBoltIcon,
    drawSpeakerIcon: drawSpeakerIcon,
    drawPauseIcon: drawPauseIcon,
    drawBitcoin: drawBitcoin,
    drawShield: drawShield
  };
})();
