/* Чекунец: Апокалипсис — игровая логика, ввод, состояния, сохранение рекорда. */
(function () {
  "use strict";

  var W = 1280, H = 720, GROUND_Y = 604;
  var BEST_KEY = "chekunec_apocalypse_best_v1";

  var C = {
    HERO_X: 380, MENU_HERO_X: 1082, MENU_GAP: 288,
    HERO_W: 153, HERO_H: 136,
    CHASER_W: 96, CHASER_H: 178,
    METER_PX: 76,
    START_GAP: 308, MAX_GAP: 332, CATCH_GAP: 86,
    BASE_SPEED: 430, MAX_BASE_SPEED: 720, RAMP_DIST: 76 * 420,
    BOOST_MULT: 1.34, BOOST_TIME: 5.5, BOOST_SCORE_MULT: 2,
    GRAVITY: 2400, JUMP_V: 960, SLIDE_TIME: 0.58,
    START_GRACE: 1.7,
    CHICK_Y_OFF: 116, CHICK_R: 31, CHICK_W: 46, CHICK_H: 68,
    PET_H: 72,
    TIRE_W: 98, TIRE_H: 82, CAR_W: 217, CAR_H: 98,
    MAX_HEARTS: 3,
    STUN_TIME: 0.58, INVULN_TIME: 1.65, SHIELD_INVULN: 1.15,
    IS_COARSE: false,
    HUD: { mute: { x: 1184, y: 44 }, pause: { x: 1233, y: 44 } }
  };
  try {
    C.IS_COARSE = !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  } catch (err) { C.IS_COARSE = false; }

  /* ---------- Вспомогательные ---------- */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function irand(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }
  function formatNum(n) {
    try { return Math.round(n).toLocaleString("ru-RU"); } catch (err) { return String(Math.round(n)); }
  }
  function isButton(el) { return !!(el && el.tagName === "BUTTON"); }
  function $(id) { return document.getElementById(id); }

  /* ---------- DOM ---------- */
  var canvas = $("game");
  var ctx = canvas.getContext("2d");
  var overlayStart = $("overlayStart");
  var overlayHero = $("overlayHero");
  var overlayPet = $("overlayPet");
  var overlayPause = $("overlayPause");
  var overlayOver = $("overlayOver");
  var elPauseScore = $("pauseScore"), elPauseDist = $("pauseDist");
  var elOverTitle = $("overTitle"), elOverSub = $("overSub");
  var elOverScore = $("overScore"), elOverDist = $("overDist");
  var elOverBonuses = $("overBonuses"), elOverBest = $("overBest");
  var elNewRecord = $("newRecordBadge");
  var elMenuRecord = $("menuRecord"), elMenuBest = $("menuBest");
  var frameEl = $("frame");
  var btnStart = $("btnStart"), btnResume = $("btnResume"), btnExit = $("btnExit");
  var btnHero1 = $("btnHero1"), btnHero8 = $("btnHero8");
  var btnPetNone = $("btnPetNone"), btnPet6 = $("btnPet6"), btnPet7 = $("btnPet7");
  var btnRestartFromPause = $("btnRestartFromPause");
  var btnRetry = $("btnRetry"), btnMenu = $("btnMenu");
  var touchJump = $("touchJump"), touchSlide = $("touchSlide");

  /* ---------- Ресурсы ---------- */
  var images = { hero: new Image(), hero2: new Image(), chaser: new Image(), tires: new Image(), car: new Image(), chick: new Image(), pet6: new Image(), pet7: new Image(), boost9: new Image() };
  images.hero.src = "assets/sprites/hero.png";
  images.hero2.src = "assets/sprites/hero2.png";
  images.boost9.src = "assets/sprites/boost9.png";
  images.chaser.src = "assets/sprites/chaser.png";
  images.tires.src = "assets/sprites/tires.png";
  images.car.src = "assets/sprites/car.png";
  images.chick.src = "assets/sprites/chick.png";
  images.pet6.src = "assets/sprites/pet6.png";
  images.pet7.src = "assets/sprites/pet7.png";

  /* ---------- Состояние ---------- */
  var state = {
    mode: "menu",
    time: 0, bgTravel: 0, lastTs: 0,
    heroX: C.HERO_X, chaserX: C.HERO_X - C.START_GAP, gap: C.START_GAP,
    hearts: C.MAX_HEARTS, maxHearts: C.MAX_HEARTS, shield: false, boost: 0,
    hero: 1, pet: 0,
    invuln: 0, stun: 0,
    jumpY: 0, vy: 0, onGround: true,
    sliding: false, slideT: 0, jumpBuffer: 0, slideBuffer: 0,
    runPhase: 0, speed: 0, baseSpeed: C.BASE_SPEED,
    traveled: 0, scoreF: 0, score: 0, bonusCount: 0,
    best: 0, newRecord: false, overReason: "",
    obstacles: [], bonuses: [], particles: [], floaters: [],
    nextSpawnAt: 0, nextBonusSpawnAt: 0, patterns: 0, bonusGroups: 0,
    hintT: 0, chickHint: 0, chickHints: 0, grace: 0,
    hitFlash: 0, shieldFlash: 0, shake: 0, dustAcc: 0, sparkAcc: 0
  };

  function syncTouch() {
    if (frameEl) frameEl.classList.toggle("is-playing", state.mode === "playing");
  }

  function loadBest() {
    try {
      var raw = window.localStorage.getItem(BEST_KEY);
      var v = parseInt(raw, 10);
      if (isFinite(v) && v > 0) return Math.min(v, 99999999);
    } catch (err) { /* localStorage может быть недоступен */ }
    return 0;
  }
  function saveBest() {
    try { window.localStorage.setItem(BEST_KEY, String(state.best)); } catch (err) { /* ignore */ }
  }
  function refreshMenuRecord() {
    if (elMenuRecord) elMenuRecord.hidden = !(state.best > 0);
    if (elMenuBest) elMenuBest.textContent = formatNum(state.best);
  }

  function progress() { return clamp(state.traveled / C.RAMP_DIST, 0, 1); }

  /* ---------- Частицы и всплывающий текст ---------- */
  function pushParticle(p) {
    state.particles.push(p);
    if (state.particles.length > 300) state.particles.splice(0, state.particles.length - 300);
  }
  function addDust(x, y, vx, vy, size, grow, life, alpha, color) {
    pushParticle({ kind: "dust", x: x, y: y, vx: vx, vy: vy, size: size, grow: grow, life: life, max: life, alpha: alpha, color: color || "242, 202, 150" });
  }
  function addSpark(x, y, vx, vy, size, life, color) {
    pushParticle({ kind: "spark", x: x, y: y, vx: vx, vy: vy, size: size, life: life, max: life, color: color || "255, 200, 100" });
  }
  function addFloater(text, x, y, size, color) {
    state.floaters.push({ text: text, x: x, y: y, size: size || 22, color: color || "#fff1d6", life: 1.0, max: 1.0 });
    if (state.floaters.length > 12) state.floaters.shift();
  }
  function burstDust(x, y, n, power, life) {
    for (var i = 0; i < n; i++) {
      addDust(x + rand(-14, 14), y - rand(0, 6), rand(-1, 1) * power, -rand(10, 60), rand(1.8, 4), rand(12, 26), rand(life * 0.6, life), rand(0.18, 0.34));
    }
  }
  function burstSparks(x, y, n, power, color, color2) {
    for (var i = 0; i < n; i++) {
      var a = rand(0, Math.PI * 2), sp = rand(power * 0.35, power);
      addSpark(x + rand(-8, 8), y + rand(-10, 10), Math.cos(a) * sp - 60, Math.sin(a) * sp - 60, rand(2, 4.5), rand(0.25, 0.55), Math.random() < 0.5 ? color : (color2 || color));
    }
  }

  function updateEffects(dt) {
    var i, p, f;
    for (i = state.particles.length - 1; i >= 0; i--) {
      p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) { state.particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === "spark") p.vy += 620 * dt;
      else { p.vy -= 14 * dt; p.vx *= (1 - 0.9 * dt); }
    }
    for (i = state.floaters.length - 1; i >= 0; i--) {
      f = state.floaters[i];
      f.life -= dt;
      f.y -= 38 * dt;
      if (f.life <= 0) state.floaters.splice(i, 1);
    }
  }

  /* ---------- Спавн препятствий ---------- */
  function pushTire(x) {
    state.obstacles.push({
      type: "tire", x: x, drawW: C.TIRE_W, drawH: C.TIRE_H,
      halfW: 40, top: GROUND_Y - 74, seed: rand(0, 6.28)
    });
  }

  function spawnObstaclePattern() {
    var p = progress();
    var x = W + 150;
    var offset = x - state.heroX;
    var idx = state.patterns++;
    var type;
    if (idx < 2) {
      type = "tire";
    } else {
      var r = Math.random();
      var chickP = 0.30;
      var carP = 0.25;
      var doubleP = p > 0.30 ? 0.10 + p * 0.10 : 0;
      var lastChick = state.obstacles.length && state.obstacles[state.obstacles.length - 1].type === "chick";
      if (r < chickP) type = lastChick ? "tire" : "chick";
      else if (r < chickP + carP) type = "car";
      else if (r < chickP + carP + doubleP) type = "doubleTire";
      else type = "tire";
    }

    var patternW;
    if (type === "tire") {
      pushTire(x);
      patternW = C.TIRE_W;
    } else if (type === "doubleTire") {
      pushTire(x);
      pushTire(x + 100);
      patternW = 100 + C.TIRE_W;
    } else if (type === "car") {
      state.obstacles.push({
        type: "car", x: x, drawW: C.CAR_W, drawH: C.CAR_H,
        halfW: 82, top: GROUND_Y - 84, seed: rand(0, 6.28)
      });
      patternW = C.CAR_W;
    } else {
      state.obstacles.push({
        type: "chick", x: x, drawR: C.CHICK_R, seed: rand(0, 6.28), hinted: false
      });
      patternW = C.CHICK_W;
    }

    var gapT = lerp(1.32, 0.94, p) + Math.random() * 0.42;
    var arrival = state.traveled + offset;
    state.nextSpawnAt = arrival + patternW + (state.baseSpeed || C.BASE_SPEED) * gapT - offset;
  }

  /* ---------- Спавн бонусов ---------- */
  function bonusConflicts(x, w) {
    var lo = x - 160, hi = x + w + 160;
    for (var i = 0; i < state.obstacles.length; i++) {
      var o = state.obstacles[i];
      var half = o.type === "chick" ? o.drawR : (o.type === "car" ? C.CAR_W / 2 : C.TIRE_W / 2);
      if (o.x + half > lo && o.x - half < hi) return true;
    }
    return false;
  }

  function spawnBonusGroup() {
    var x = W + 120;
    var offset = x - state.heroX;
    var r = Math.random();
    var type = "coin";
    if (state.bonusGroups > 0) {
      if (r < 0.34) type = "energy";
      else if (r < 0.50) type = "shield";
      else if (r < 0.66) type = "medkit";
      else type = "coin";
    }

    var items = [], width = 0, i, n, arc;
    if (type === "coin") {
      n = irand(3, 5);
      arc = Math.random() < 0.55;
      for (i = 0; i < n; i++) {
        var cy = arc
          ? GROUND_Y - 90 - Math.sin(((i + 0.5) / n) * Math.PI) * 160
          : GROUND_Y - 72;
        items.push({ type: "coin", x: x + 28 + i * 44, y: cy, r: 15, seed: rand(0, 6.28) });
      }
      width = (n - 1) * 44 + 56;
    } else {
      items.push({ type: type, x: x + 30, y: GROUND_Y - 84, r: 18, seed: rand(0, 6.28) });
      width = 60;
    }

    if (bonusConflicts(x, width)) {
      // препятствие на том же месте — отложим бонус и попробуем чуть позже
      state.nextBonusSpawnAt = state.traveled + 170;
      return;
    }

    for (i = 0; i < items.length; i++) state.bonuses.push(items[i]);
    state.bonusGroups++;
    var arrival = state.traveled + offset;
    state.nextBonusSpawnAt = arrival + width + 462 + Math.random() * 286 - offset;
  }

  /* ---------- Герой: действия ---------- */
  function tryJump() {
    if (state.mode !== "playing" || state.stun > 0) return;
    if (state.onGround) {
      doJump();
    } else {
      state.jumpBuffer = 0.14;
    }
  }
  function doJump() {
    state.sliding = false;
    state.slideT = 0;
    state.slideBuffer = 0;
    state.jumpBuffer = 0;
    state.onGround = false;
    state.jumpY = 0.01;
    state.vy = -C.JUMP_V;
    Sfx.jump();
    burstDust(state.heroX - 8, GROUND_Y, 5, 90, 0.4);
  }
  function trySlide() {
    if (state.mode !== "playing" || state.stun > 0) return;
    if (state.onGround) {
      startSlide();
    } else {
      // в воздухе: быстрое падение и подкат сразу после приземления
      state.vy = Math.max(state.vy, 620);
      state.slideBuffer = 0.3;
    }
  }
  function startSlide() {
    state.sliding = true;
    state.slideT = C.SLIDE_TIME;
    state.jumpBuffer = 0;
    Sfx.slide();
    burstDust(state.heroX - 16, GROUND_Y, 7, 130, 0.5);
  }

  /* ---------- Урон ---------- */
  function hitObstacle(ox, oy, kind) {
    if (state.invuln > 0 || state.mode !== "playing") return false;
    var hx = ox == null ? state.heroX : ox, hy = oy == null ? GROUND_Y - 64 : oy;
    state.lastHitKind = kind || "?";
    state.lastHitSpeed = Math.round(state.speed);
    state.lastHitJump = Math.round(state.jumpY);
    state.lastHitShield = !!state.shield;

    if (state.shield) {
      state.shield = false;
      state.shieldFlash = 1;
      state.invuln = C.SHIELD_INVULN;
      state.shake = Math.max(state.shake, 8);
      burstSparks(hx, hy, 16, 340, "130, 235, 255", "220, 250, 255");
      addFloater("ЩИТ РАЗБИТ!", state.heroX, GROUND_Y - 160, 24, "#8feaff");
      Sfx.shieldBreak();
      return false;
    }

    state.hearts = Math.max(0, state.hearts - 1);
    state.hitFlash = 1;
    state.shake = Math.max(state.shake, 12);
    state.stun = C.STUN_TIME;
    state.invuln = C.INVULN_TIME;
    state.sliding = false;
    state.slideT = 0;
    state.jumpBuffer = 0;
    state.slideBuffer = 0;
    burstSparks(hx, hy, 14, 300, "255, 110, 90", "255, 205, 110");
    Sfx.hit();

    if (state.hearts <= 0) {
      endRun("worn");
      return true;
    }

    state.gap = Math.max(C.CATCH_GAP + 22, state.gap - 44);
    addFloater("-1 ЖИЗНЬ", state.heroX, GROUND_Y - 160, 23, "#ff8f9c");
    return false;
  }

  /* ---------- Столкновения ---------- */
  function heroBox() {
    var feet = GROUND_Y - state.jumpY;
    if (state.sliding && state.onGround) {
      return { x1: state.heroX - 30, x2: state.heroX + 30, y1: feet - 48, y2: feet };
    }
    return { x1: state.heroX - 23, x2: state.heroX + 23, y1: feet - 112, y2: feet - 2 };
  }

  function circleHitsBox(cx, cy, r, b) {
    var nx = clamp(cx, b.x1, b.x2);
    var ny = clamp(cy, b.y1, b.y2);
    var dx = cx - nx, dy = cy - ny;
    return dx * dx + dy * dy <= r * r;
  }

  function checkObstacleCollisions() {
    if (state.invuln > 0) return false;
    var b = heroBox();
    for (var i = 0; i < state.obstacles.length; i++) {
      var o = state.obstacles[i];
      if (o.x < state.heroX - 200 || o.x > state.heroX + 200) continue;
      var hit = false, hx = o.x, hy = GROUND_Y - 60;
      if (o.type === "chick") {
        var cy = GROUND_Y - C.CHICK_Y_OFF;
        // цыплёнка нельзя перепрыгнуть: хитбокс тянется вверх,
        // но подкат под него всё ещё проходит (герой при подкате низкий)
        hit = (b.x2 > o.x - o.drawR) && (b.x1 < o.x + o.drawR) &&
              (b.y2 > cy - 260) && (b.y1 < cy + o.drawR);
        hy = cy;
      } else {
        hit = (b.x2 > o.x - o.halfW) && (b.x1 < o.x + o.halfW) && (b.y2 > o.top);
      }
      if (hit) {
        if (hitObstacle(hx, hy, o.type)) return true;
        if (state.mode !== "playing") return true;
        b = heroBox();
        if (state.invuln > 0) return false;
      }
    }
    return false;
  }

  function collectBonus(bn) {
    var hb = heroBox();
    var pad = bn.r + 12;
    if (bn.x + pad < hb.x1 || bn.x - pad > hb.x2) return false;
    if (bn.y + pad < hb.y1 || bn.y - pad > hb.y2) return false;

    state.bonusCount++;
    var tx = bn.x, ty = bn.y;

    if (bn.type === "coin") {
      state.scoreF += 25;
      addFloater("+25", tx, ty - 26, 21, "#ffbd4a");
      burstSparks(tx, ty, 6, 190, "247, 150, 35", "255, 244, 200");
      Sfx.coin();
    } else if (bn.type === "medkit") {
      if (state.hearts < state.maxHearts) {
        state.hearts++;
        addFloater("+1 ЖИЗНЬ", tx, ty - 30, 24, "#ff9baa");
      } else {
        state.scoreF += 150;
        addFloater("+150", tx, ty - 30, 24, "#ff9baa");
      }
      burstSparks(tx, ty, 10, 230, "255, 130, 150", "255, 235, 225");
      Sfx.medkit();
    } else if (bn.type === "energy") {
      state.boost = C.BOOST_TIME;
      addFloater("УСКОРЕНИЕ x2", tx, ty - 32, 24, "#ffd861");
      burstSparks(tx, ty, 12, 260, "255, 205, 80", "255, 245, 190");
      Sfx.boost();
    } else if (bn.type === "shield") {
      if (state.shield) {
        state.scoreF += 100;
        addFloater("+100", tx, ty - 30, 23, "#8feaff");
      } else {
        state.shield = true;
        addFloater("ЩИТ!", tx, ty - 30, 25, "#8feaff");
      }
      burstSparks(tx, ty, 10, 230, "120, 232, 255", "230, 250, 255");
      Sfx.shield();
    }
    return true;
  }

  function checkBonusPickups() {
    for (var i = state.bonuses.length - 1; i >= 0; i--) {
      if (collectBonus(state.bonuses[i])) state.bonuses.splice(i, 1);
    }
  }

  /* ---------- Завершение забега ---------- */
  function endRun(reason) {
    if (state.mode !== "playing") return;
    state.overReason = reason;
    state.mode = "gameover";

    state.sliding = false; state.slideT = 0;
    state.jumpY = 0; state.vy = 0; state.onGround = true;
    state.stun = 0; state.invuln = 0; state.jumpBuffer = 0; state.slideBuffer = 0;
    state.boost = 0; state.shield = false;
    state.hintT = 0; state.chickHint = 0; state.grace = 0;
    state.gap = C.CATCH_GAP - 6;
    state.chaserX = state.heroX - state.gap;

    state.score = Math.max(0, Math.floor(state.scoreF));
    var isNew = state.score > state.best && state.score > 0;
    if (isNew) { state.best = state.score; saveBest(); }
    state.newRecord = isNew;

    elOverTitle.textContent = reason === "caught" ? "ТЕБЯ ДОГНАЛИ!" : "СИЛЫ КОНЧИЛИСЬ!";
    elOverSub.textContent = reason === "caught"
      ? "Чекушка догнала, пока ты приходил в себя после удара!"
      : "Хлам и Чекушка тебя доконали. В следующий раз хватай аптечки!";
    elOverScore.textContent = formatNum(state.score);
    elOverDist.textContent = formatNum(Math.floor(state.traveled / C.METER_PX)) + " м";
    elOverBonuses.textContent = formatNum(state.bonusCount);
    elOverBest.textContent = formatNum(state.best);
    elNewRecord.hidden = !isNew;
    overlayOver.hidden = false;
    refreshMenuRecord();
    syncTouch();

    Sfx.caught();
    Sfx.gameOver();
    if (isNew) {
      window.setTimeout(function () {
        if (state.mode === "gameover") Sfx.record();
      }, 1000);
    }
  }

  /* ---------- Запуск / пауза / меню ---------- */
  function blurActive() {
    try {
      var el = document.activeElement;
      if (el && el !== document.body && typeof el.blur === "function") el.blur();
    } catch (err) { /* ignore */ }
  }

  function startRun(hero, pet) {
    Sfx.unlock();
    if (hero !== undefined) state.hero = hero;
    if (pet !== undefined) state.pet = pet;
    state.mode = "playing";
    overlayStart.hidden = true;
    overlayHero.hidden = true;
    overlayPet.hidden = true;
    overlayPause.hidden = true;
    overlayOver.hidden = true;
    blurActive();

    state.maxHearts = C.MAX_HEARTS + (state.pet === 6 ? 1 : 0);
    state.hearts = state.maxHearts;
    state.shield = (state.pet === 7);
    state.boost = 0;
    state.invuln = 0.7;
    state.stun = 0;
    state.jumpY = 0; state.vy = 0; state.onGround = true;
    state.sliding = false; state.slideT = 0; state.jumpBuffer = 0; state.slideBuffer = 0;
    state.runPhase = 0;
    state.baseSpeed = C.BASE_SPEED;
    state.speed = C.BASE_SPEED;
    state.traveled = 0;
    state.scoreF = 0; state.score = 0; state.bonusCount = 0;
    state.newRecord = false; state.overReason = "";
    state.obstacles = []; state.bonuses = []; state.particles = []; state.floaters = [];
    state.patterns = 0; state.bonusGroups = 0;
    state.nextSpawnAt = 480;
    state.nextBonusSpawnAt = 1680;
    state.hintT = 3.2;
    state.chickHint = 0; state.chickHints = 0;
    state.grace = C.START_GRACE;
    state.hitFlash = 0; state.shieldFlash = 0; state.shake = 0;
    state.dustAcc = 0; state.sparkAcc = 0;
    state.heroX = C.HERO_X;
    state.gap = C.START_GAP;
    state.chaserX = state.heroX - state.gap;
    state.lastTs = 0;
    syncTouch();
    Sfx.click();
  }

  function pauseRun() {
    if (state.mode !== "playing") return;
    state.mode = "paused";
    elPauseScore.textContent = formatNum(state.score);
    elPauseDist.textContent = formatNum(Math.floor(state.traveled / C.METER_PX)) + " м";
    overlayPause.hidden = false;
    syncTouch();
    Sfx.click();
  }

  function resumeRun() {
    if (state.mode !== "paused") return;
    state.mode = "playing";
    overlayPause.hidden = true;
    state.lastTs = 0;
    // короткая авто-фора после паузы, чтобы освоиться после возвращения
    state.grace = Math.max(state.grace, 0.9);
    blurActive();
    syncTouch();
    Sfx.click();
  }

  function goMenu() {
    state.mode = "menu";
    overlayStart.hidden = false;
    overlayHero.hidden = true;
    overlayPet.hidden = true;
    overlayPause.hidden = true;
    overlayOver.hidden = true;
    state.obstacles = []; state.bonuses = []; state.particles = []; state.floaters = [];
    state.jumpY = 0; state.vy = 0; state.onGround = true;
    state.sliding = false; state.slideT = 0; state.stun = 0;
    state.shield = false; state.boost = 0; state.invuln = 0;
    state.hitFlash = 0; state.shieldFlash = 0; state.shake = 0;
    state.heroX = C.MENU_HERO_X;
    state.gap = C.MENU_GAP;
    state.chaserX = state.heroX - state.gap;
    state.lastTs = 0;
    refreshMenuRecord();
    blurActive();
    syncTouch();
    Sfx.click();
  }

  /* ---------- Обновление: меню ---------- */
  function updateMenu(dt) {
    state.time += dt;
    state.bgTravel += 46 * dt;
    state.heroX = C.MENU_HERO_X;
    state.gap = C.MENU_GAP;
    state.chaserX = state.heroX - state.gap;
    updateEffects(dt);
  }

  /* ---------- Обновление: игра ---------- */
  function updateGameOver(dt) {
    state.time += dt * 0.75;
    state.bgTravel += 9 * dt;
    state.shake = Math.max(0, state.shake - 34 * dt);
    state.hitFlash = Math.max(0, state.hitFlash - 3.4 * dt);
    state.shieldFlash = Math.max(0, state.shieldFlash - 3.4 * dt);
    state.invuln = Math.max(0, state.invuln - dt);
    state.stun = Math.max(0, state.stun - dt);
    updateEffects(dt);
  }

  function updatePlaying(dt) {
    var i, o, p;

    state.time += dt;

    // таймеры состояния
    state.invuln = Math.max(0, state.invuln - dt);
    state.stun = Math.max(0, state.stun - dt);
    state.hitFlash = Math.max(0, state.hitFlash - 3.4 * dt);
    state.shieldFlash = Math.max(0, state.shieldFlash - 3.4 * dt);
    state.shake = Math.max(0, state.shake - 34 * dt);
    state.hintT = Math.max(0, state.hintT - dt);
    state.chickHint = Math.max(0, state.chickHint - dt);
    state.jumpBuffer = Math.max(0, state.jumpBuffer - dt);
    state.slideBuffer = Math.max(0, state.slideBuffer - dt);
    state.grace = Math.max(0, state.grace - dt);

    if (state.boost > 0) {
      state.boost = Math.max(0, state.boost - dt);
      if (state.boost === 0) addFloater("УСКОРЕНИЕ ЗАКОНЧИЛОСЬ", state.heroX, GROUND_Y - 150, 19, "#ffd891");
    }

    var p = progress();

    // погоня: герой бежит сам. Вне оглушения отрыв растёт до предела,
    // а пока герой оглушён ударом — Чекушка приближается
    if (state.grace > 0) {
      // короткая авто-фора после старта или паузы
      state.gap = Math.min(C.MAX_GAP, state.gap + 64 * dt);
    } else if (state.stun > 0) {
      state.gap -= (172 + 52 * p) * dt;
    } else {
      state.gap += (134 - 24 * p) * dt;
      if (state.boost > 0) state.gap += 72 * dt;
    }
    state.gap = Math.min(state.gap, C.MAX_GAP);
    state.chaserX = state.heroX - state.gap;

    if (state.gap <= C.CATCH_GAP) {
      endRun("caught");
      return;
    }

    // скорость
    state.baseSpeed = C.BASE_SPEED + (C.MAX_BASE_SPEED - C.BASE_SPEED) * p;
    var speed = state.baseSpeed;
    if (state.boost > 0) speed *= C.BOOST_MULT;
    if (state.stun > 0) speed *= 0.8;
    state.speed = speed;

    // движение мира
    var dx = speed * dt;
    state.traveled += dx;
    state.bgTravel += dx;
    state.runPhase += dt * (state.stun > 0 ? 6 : (7.5 + speed * 0.013));

    for (i = state.obstacles.length - 1; i >= 0; i--) {
      o = state.obstacles[i];
      o.x -= dx;
      if (o.x < -170) state.obstacles.splice(i, 1);
    }
    for (i = state.bonuses.length - 1; i >= 0; i--) {
      state.bonuses[i].x -= dx;
      if (state.bonuses[i].x < -80) state.bonuses.splice(i, 1);
    }

    // физика героя
    if (!state.onGround) {
      state.vy += C.GRAVITY * dt;
      state.jumpY -= state.vy * dt;
      if (state.jumpY <= 0) {
        state.jumpY = 0;
        state.vy = 0;
        state.onGround = true;
        Sfx.land();
        burstDust(state.heroX, GROUND_Y, 6, 105, 0.42);
        if (state.stun <= 0) {
          if (state.jumpBuffer > 0) doJump();
          else if (state.slideBuffer > 0) { state.slideBuffer = 0; startSlide(); }
        }
      }
    } else if (state.sliding) {
      state.slideT -= dt;
      if (state.slideT <= 0) { state.sliding = false; state.slideT = 0; }
    }

    // очки за дистанцию
    state.scoreF += (dx / C.METER_PX) * (state.boost > 0 ? C.BOOST_SCORE_MULT : 1);
    state.score = Math.max(0, Math.floor(state.scoreF));

    // подсказка про летающего цыплёнка
    for (i = 0; i < state.obstacles.length; i++) {
      o = state.obstacles[i];
      if (o.type === "chick" && !o.hinted && o.x > state.heroX && o.x - state.heroX < 600) {
        o.hinted = true;
        if (state.chickHints < 3) { state.chickHints++; state.chickHint = 1.8; }
      }
    }

    // спавн
    if (state.traveled >= state.nextSpawnAt) spawnObstaclePattern();
    if (state.traveled >= state.nextBonusSpawnAt) spawnBonusGroup();

    // сбор бонусов
    checkBonusPickups();

    // столкновения с препятствиями
    if (checkObstacleCollisions()) return;
    if (state.mode !== "playing") return;

    // пыль из-под ног
    state.dustAcc += dt;
    if (state.onGround) {
      var slidingNow = state.sliding;
      var interval = slidingNow ? 0.026 : 0.055;
      if (state.dustAcc >= interval) {
        state.dustAcc = 0;
        if (slidingNow) {
          addDust(state.heroX - 28 + rand(-6, 6), GROUND_Y - rand(2, 8), -rand(120, 220) - speed * 0.15, -rand(20, 70), rand(2, 4), rand(16, 30), rand(0.3, 0.5), rand(0.22, 0.36));
          addDust(state.heroX + 10 + rand(-8, 8), GROUND_Y - rand(2, 6), -rand(40, 110) - speed * 0.1, -rand(10, 40), rand(1.6, 3), rand(12, 24), rand(0.25, 0.4), rand(0.16, 0.28));
        } else if (speed > 60) {
          addDust(state.heroX - 22 + rand(-8, 8), GROUND_Y - rand(1, 5), -speed * rand(0.12, 0.3), -rand(12, 48), rand(1.6, 3.2), rand(10, 22), rand(0.26, 0.44), rand(0.14, 0.26));
        }
      }
    }

    // искры при ускорении
    if (state.boost > 0) {
      state.sparkAcc += dt;
      if (state.sparkAcc >= 0.045) {
        state.sparkAcc = 0;
        var sx = state.heroX - rand(30, 74), sy = GROUND_Y - rand(18, 120);
        addSpark(sx, sy, -rand(180, 380) - speed * 0.15, rand(-40, 60), rand(2.4, 5), rand(0.2, 0.38), Math.random() < 0.5 ? "255, 196, 84" : "255, 132, 62");
        if (state.onGround) addSpark(sx, GROUND_Y - rand(0, 8), -rand(160, 300), -rand(20, 90), rand(1.8, 3.6), rand(0.18, 0.32), "255, 214, 120");
      }
    } else {
      state.sparkAcc = 0;
    }

    updateEffects(dt);
  }

  /* ---------- Ввод ---------- */
  function onKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var code = e.code;
    var mode = state.mode;
    Sfx.unlock();

    if (code === "KeyM") {
      if (!e.repeat) Sfx.toggleMute();
      return;
    }
    if (code === "KeyP" || code === "Escape") {
      if (mode === "playing") { e.preventDefault(); pauseRun(); }
      else if (mode === "paused") { e.preventDefault(); resumeRun(); }
      else if (mode === "gameover" && code === "Escape") { e.preventDefault(); goMenu(); }
      return;
    }

    if (mode === "menu") {
      if (code === "Escape" && (!overlayPet.hidden || !overlayHero.hidden)) {
        e.preventDefault();
        overlayHero.hidden = true;
        overlayPet.hidden = true;
        return;
      }
      if (code === "Enter" || code === "NumpadEnter" || code === "Space") {
        if (isButton(document.activeElement)) return; // пусть сработает сама кнопка
        e.preventDefault();
        if (!e.repeat && overlayHero.hidden && overlayPet.hidden) overlayHero.hidden = false;
        return;
      }
      if (code === "ArrowUp" || code === "ArrowDown" || code === "ArrowLeft" || code === "ArrowRight") e.preventDefault();
      return;
    }

    if (mode === "paused") {
      if (code === "KeyR") {
        e.preventDefault();
        if (!e.repeat) startRun();
        return;
      }
      if (code === "Enter" || code === "NumpadEnter" || code === "Space") {
        if (isButton(document.activeElement)) return;
        e.preventDefault();
        if (!e.repeat) resumeRun();
        return;
      }
      if (code === "ArrowUp" || code === "ArrowDown" || code === "ArrowLeft" || code === "ArrowRight") e.preventDefault();
      return;
    }

    if (mode === "gameover") {
      if (code === "KeyR" || code === "Enter" || code === "NumpadEnter" || code === "Space") {
        if (isButton(document.activeElement) && (code === "Enter" || code === "NumpadEnter" || code === "Space")) return;
        e.preventDefault();
        if (!e.repeat) startRun();
        return;
      }
      if (code === "ArrowUp" || code === "ArrowDown" || code === "ArrowLeft" || code === "ArrowRight") e.preventDefault();
      return;
    }

    // mode === "playing": герой бежит сам, клавиши нужны только для прыжка и подката
    if (code === "ArrowUp" || code === "Space") {
      e.preventDefault();
      if (!e.repeat) tryJump();
    } else if (code === "ArrowDown" || code === "KeyS") {
      e.preventDefault();
      if (!e.repeat) trySlide();
    } else if (code === "Enter" || code === "NumpadEnter" || code === "ArrowLeft" || code === "ArrowRight") {
      e.preventDefault();
    }
  }

  function bindButton(btn, handler) {
    if (!btn) return;
    btn.addEventListener("click", function (e) {
      e.preventDefault();
      Sfx.unlock();
      handler();
    });
  }

  function bindHoldButton(btn, onDown, onUp) {
    if (!btn) return;
    var release = function () {
      btn.classList.remove("is-down");
      if (onUp) onUp();
    };
    btn.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      Sfx.unlock();
      btn.classList.add("is-down");
      try { btn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      onDown();
    });
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointercancel", release);
    btn.addEventListener("lostpointercapture", release);
    btn.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  }

  function canvasPos(e) {
    var r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (W / Math.max(1, r.width)),
      y: (e.clientY - r.top) * (H / Math.max(1, r.height))
    };
  }
  function near(p, c, r) {
    var dx = p.x - c.x, dy = p.y - c.y;
    return dx * dx + dy * dy <= r * r;
  }

  /* ---------- Размер холста / DPR ---------- */
  function resizeCanvas() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /* ---------- Главный цикл ---------- */
  function frame(ts) {
    window.requestAnimationFrame(frame);
    if (!state.lastTs) state.lastTs = ts;
    var dt = (ts - state.lastTs) / 1000;
    state.lastTs = ts;
    if (!(dt > 0)) dt = 0;
    if (dt > 0.034) dt = 0.034;

    if (state.mode === "paused") return;

    if (state.mode === "menu") updateMenu(dt);
    else if (state.mode === "playing") updatePlaying(dt);
    else if (state.mode === "gameover") updateGameOver(dt);

    Render.draw();
  }

  /* ---------- Инициализация ---------- */
  function init() {
    state.best = loadBest();
    state.heroX = C.MENU_HERO_X;
    state.gap = C.MENU_GAP;
    state.chaserX = state.heroX - state.gap;
    state.baseSpeed = C.BASE_SPEED;
    state.speed = C.BASE_SPEED;
    refreshMenuRecord();

    resizeCanvas();
    Render.init(ctx, state, images, C, formatNum);
    syncTouch();

    if (document.fonts && document.fonts.load) {
      try {
        document.fonts.load("400 32px 'Russo One'", "ОЧКИ 0123456789");
        document.fonts.load("800 15px Rubik", "ГЕРОЙ БЕЖИТ САМ: ПРОБЕЛ — ПРЫЖОК, ↓ — ПОДКАТ");
      } catch (err) { /* ignore */ }
    }

    bindButton(btnStart, function () { overlayHero.hidden = false; });
    bindButton(btnExit, function () { try { window.close(); } catch (e) {} });
    bindButton(btnHero1, function () { state.hero = 1; overlayHero.hidden = true; overlayPet.hidden = false; });
    bindButton(btnHero8, function () { state.hero = 8; overlayHero.hidden = true; overlayPet.hidden = false; });
    bindButton(btnPetNone, function () { startRun(state.hero, 0); });
    bindButton(btnPet6, function () { startRun(state.hero, 6); });
    bindButton(btnPet7, function () { startRun(state.hero, 7); });
    bindButton(btnResume, function () { resumeRun(); });
    bindButton(btnRestartFromPause, function () { startRun(); });
    bindButton(btnRetry, function () { startRun(); });
    bindButton(btnMenu, function () { goMenu(); });

    bindHoldButton(touchJump, function () { tryJump(); }, null);
    bindHoldButton(touchSlide, function () { if (state.mode === "playing") trySlide(); }, null);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", resizeCanvas);

    canvas.addEventListener("pointerdown", function (e) {
      Sfx.unlock();
      if (state.mode !== "playing") return;
      var p = canvasPos(e);
      if (near(p, C.HUD.pause, 27)) {
        e.preventDefault();
        pauseRun();
      } else if (near(p, C.HUD.mute, 27)) {
        e.preventDefault();
        Sfx.toggleMute();
      }
    });
    canvas.addEventListener("pointermove", function (e) {
      if (state.mode !== "playing" || (e.pointerType && e.pointerType !== "mouse")) return;
      var p = canvasPos(e);
      canvas.style.cursor = (near(p, C.HUD.pause, 27) || near(p, C.HUD.mute, 27)) ? "pointer" : "default";
    });
    canvas.addEventListener("pointerleave", function () { canvas.style.cursor = "default"; });

    window.addEventListener("blur", function () {
      if (state.mode === "playing") pauseRun();
    });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden && state.mode === "playing") pauseRun();
    });

    // стартовые оверлеи
    overlayStart.hidden = false;
    overlayHero.hidden = true;
    overlayPet.hidden = true;
    overlayPause.hidden = true;
    overlayOver.hidden = true;

    window.requestAnimationFrame(frame);
  }

  // Небольшой отладочный доступ (не влияет на игру)
  window.__chekunec = { state: state, C: C };

  init();
})();
