/* Синтезированные звуки игры (Web Audio API, без внешних файлов) */
(function () {
  "use strict";

  var STORAGE_KEY = "chekunec_apocalypse_muted_v1";
  var ctx = null;
  var master = null;
  var noiseBuf = null;
  var muted = false;

  try {
    muted = window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch (err) {
    muted = false;
  }

  function ensure() {
    if (ctx) {
      if (ctx.state === "suspended") {
        try { ctx.resume(); } catch (err) { /* ignore */ }
      }
      return ctx;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.55;
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 5;
      comp.attack.value = 0.004;
      comp.release.value = 0.18;
      master.connect(comp);
      comp.connect(ctx.destination);
      return ctx;
    } catch (err) {
      ctx = null;
      master = null;
      return null;
    }
  }

  function getNoise(c) {
    if (noiseBuf) return noiseBuf;
    var len = Math.floor(c.sampleRate * 1.2);
    noiseBuf = c.createBuffer(1, len, c.sampleRate);
    var data = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }

  function tone(freq, opts) {
    var c = ensure();
    if (!c || muted) return;
    opts = opts || {};
    var to = opts.to || freq;
    var dur = opts.dur || 0.15;
    var type = opts.type || "sine";
    var vol = opts.vol == null ? 0.16 : opts.vol;
    var delay = opts.delay || 0;
    var attack = opts.attack || 0.006;
    var t0 = c.currentTime + delay;
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + Math.min(attack, dur * 0.5));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  function noise(opts) {
    var c = ensure();
    if (!c || muted) return;
    opts = opts || {};
    var dur = opts.dur || 0.2;
    var vol = opts.vol == null ? 0.2 : opts.vol;
    var type = opts.type || "lowpass";
    var f0 = opts.f0 || 800;
    var f1 = opts.f1 || f0;
    var q = opts.q || 0.8;
    var delay = opts.delay || 0;
    var t0 = c.currentTime + delay;
    var src = c.createBufferSource();
    src.buffer = getNoise(c);
    src.loop = true;
    var flt = c.createBiquadFilter();
    flt.type = type;
    flt.Q.value = q;
    flt.frequency.setValueAtTime(Math.max(20, f0), t0);
    if (f1 !== f0) flt.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    var gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt);
    flt.connect(gain);
    gain.connect(master);
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + dur + 0.03);
  }

  var Sfx = {
    unlock: function () { ensure(); },
    isMuted: function () { return muted; },
    setMuted: function (value) {
      muted = !!value;
      try { window.localStorage.setItem(STORAGE_KEY, muted ? "1" : "0"); } catch (err) { /* ignore */ }
      return muted;
    },
    toggleMute: function () {
      Sfx.setMuted(!muted);
      if (!muted) Sfx.click();
      return muted;
    },

    click: function () {
      tone(520, { to: 720, dur: 0.06, type: "triangle", vol: 0.09 });
    },
    jump: function () {
      tone(270, { to: 660, dur: 0.16, type: "triangle", vol: 0.15 });
      tone(540, { to: 1250, dur: 0.11, type: "sine", vol: 0.05 });
      noise({ dur: 0.09, vol: 0.035, f0: 1400, f1: 2600, type: "bandpass", q: 0.8 });
    },
    land: function () {
      noise({ dur: 0.08, vol: 0.075, f0: 230, f1: 80, type: "lowpass" });
    },
    slide: function () {
      noise({ dur: 0.27, vol: 0.13, f0: 1700, f1: 240, type: "bandpass", q: 0.9 });
      tone(170, { to: 72, dur: 0.21, type: "sine", vol: 0.075 });
    },
    coin: function () {
      tone(988, { dur: 0.07, type: "triangle", vol: 0.12 });
      tone(1319, { dur: 0.15, type: "triangle", vol: 0.12, delay: 0.055 });
    },
    medkit: function () {
      [523, 659, 784, 1046].forEach(function (f, i) {
        tone(f, { dur: 0.17, type: "sine", vol: 0.13, delay: i * 0.06 });
      });
    },
    shield: function () {
      tone(392, { to: 784, dur: 0.3, type: "sine", vol: 0.14 });
      tone(587, { to: 1175, dur: 0.32, type: "triangle", vol: 0.075, delay: 0.04 });
    },
    boost: function () {
      noise({ dur: 0.42, vol: 0.15, f0: 300, f1: 2800, type: "bandpass", q: 0.7 });
      tone(180, { to: 920, dur: 0.42, type: "sawtooth", vol: 0.075 });
      tone(360, { to: 1840, dur: 0.4, type: "triangle", vol: 0.06 });
    },
    shieldBreak: function () {
      noise({ dur: 0.25, vol: 0.2, f0: 4500, f1: 700, type: "bandpass", q: 0.8 });
      tone(880, { to: 180, dur: 0.28, type: "triangle", vol: 0.12 });
    },
    hit: function () {
      noise({ dur: 0.22, vol: 0.28, f0: 760, f1: 140, type: "lowpass" });
      tone(150, { to: 48, dur: 0.3, type: "square", vol: 0.13 });
      tone(90, { to: 40, dur: 0.35, type: "sine", vol: 0.22 });
    },
    caught: function () {
      noise({ dur: 0.32, vol: 0.24, f0: 900, f1: 120, type: "lowpass" });
      tone(220, { to: 55, dur: 0.36, type: "sawtooth", vol: 0.12 });
    },
    gameOver: function () {
      [220, 185, 147, 110].forEach(function (f, i) {
        tone(f, { dur: 0.34, type: "triangle", vol: 0.16, delay: i * 0.14 });
        tone(f / 2, { dur: 0.36, type: "sine", vol: 0.12, delay: i * 0.14 });
      });
      noise({ dur: 0.4, vol: 0.18, f0: 500, f1: 80, delay: 0.56 });
    },
    record: function () {
      [523, 659, 784, 1046, 1319].forEach(function (f, i) {
        tone(f, { dur: 0.2, type: "triangle", vol: 0.13, delay: i * 0.085 });
        tone(f * 2, { dur: 0.16, type: "sine", vol: 0.04, delay: i * 0.085 });
      });
    }
  };

  window.Sfx = Sfx;
})();
