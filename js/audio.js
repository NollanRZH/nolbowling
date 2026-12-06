/* ============================================================================
   NolBowling 2.0 — Moteur Audio Synthwave 2.0 (Web Audio API)
   Drums synthwave (kick/snare/hi-hat), basse, lead dynamique (Fever mode),
   crash de quilles réaliste, roulement continu et jingles d'arcade.
   ============================================================================ */
window.NB_AUDIO = (() => {
  'use strict';

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  let ac = null;
  let noiseBuf = null;
  let rollNode = null, rollGain = null, rollFilter = null;
  let musicTimer = null, musicStep = 0;

  const state = {
    mute: false,
    sfxOn: true,
    musicOn: true,
    fever: false,
    rolling: false,
    gutter: false,
    ballSpeed: 0,
    inGame: false
  };

  function loadPrefs() {
    try {
      const p = JSON.parse(localStorage.getItem('nb_audio_v2') || 'null');
      if (p) {
        if (typeof p.sfxOn === 'boolean') state.sfxOn = p.sfxOn;
        if (typeof p.musicOn === 'boolean') state.musicOn = p.musicOn;
        if (typeof p.mute === 'boolean') state.mute = p.mute;
      }
    } catch (e) {}
  }

  function savePrefs() {
    try {
      localStorage.setItem('nb_audio_v2', JSON.stringify({
        mute: state.mute,
        sfxOn: state.sfxOn,
        musicOn: state.musicOn
      }));
    } catch (e) {}
  }

  loadPrefs();

  function getNoiseBuffer() {
    if (!ac) return null;
    if (noiseBuf) return noiseBuf;
    const len = ac.sampleRate * 2;
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    noiseBuf = buf;
    return buf;
  }

  function init() {
    if (!ac) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) ac = new Ctx();
    }
    if (ac && ac.state === 'suspended') {
      ac.resume().catch(() => {});
    }
    setupRollSound();
  }

  function setupRollSound() {
    if (!ac || rollNode) return;
    try {
      const buffer = getNoiseBuffer();
      if (!buffer) return;
      rollNode = ac.createBufferSource();
      rollNode.buffer = buffer;
      rollNode.loop = true;

      rollFilter = ac.createBiquadFilter();
      rollFilter.type = 'lowpass';
      rollFilter.frequency.value = 120;

      rollGain = ac.createGain();
      rollGain.gain.value = 0.0001;

      rollNode.connect(rollFilter);
      rollFilter.connect(rollGain);
      rollGain.connect(ac.destination);
      rollNode.start();
    } catch (e) {}
  }

  function updateRoll(isRolling, isGutter, speed, isFever = false) {
    state.rolling = isRolling;
    state.gutter = isGutter;
    state.ballSpeed = speed;
    state.fever = isFever;

    if (!ac || !rollGain || !rollFilter) return;
    const T = ac.currentTime;
    if (!state.mute && state.sfxOn && isRolling && !isGutter) {
      const norm = clamp(speed / 16, 0, 1);
      rollGain.gain.setTargetAtTime(0.018 + norm * 0.055, T, 0.05);
      rollFilter.frequency.setTargetAtTime(95 + norm * 250, T, 0.05);
    } else {
      rollGain.gain.setTargetAtTime(0.0001, T, 0.06);
    }
  }

  function canSfx() {
    return !state.mute && state.sfxOn;
  }

  function tone(f, d = 0.1, ty = 'square', v = 0.06, sl = 0, isMusic = false) {
    if (state.mute) return;
    if (isMusic && !state.musicOn) return;
    if (!isMusic && !state.sfxOn) return;
    try {
      if (!isMusic) init();
      if (!ac || ac.state !== 'running') return;
      const o = ac.createOscillator();
      const n = ac.createGain();
      const T = ac.currentTime;
      o.type = ty;
      o.frequency.setValueAtTime(f, T);
      if (sl) o.frequency.exponentialRampToValueAtTime(Math.max(28, f + sl), T + d);
      n.gain.setValueAtTime(v, T);
      n.gain.exponentialRampToValueAtTime(0.0008, T + d);
      o.connect(n);
      n.connect(ac.destination);
      o.start(T);
      o.stop(T + d);
    } catch (e) {}
  }

  function kick(v = 0.07) {
    if (state.mute || !state.musicOn || !ac || ac.state !== 'running') return;
    try {
      const T = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(135, T);
      o.frequency.exponentialRampToValueAtTime(38, T + 0.11);
      g.gain.setValueAtTime(v, T);
      g.gain.exponentialRampToValueAtTime(0.001, T + 0.13);
      o.connect(g);
      g.connect(ac.destination);
      o.start(T);
      o.stop(T + 0.14);
    } catch (e) {}
  }

  function snare(v = 0.025) {
    if (state.mute || !state.musicOn || !ac || ac.state !== 'running') return;
    try {
      const buf = getNoiseBuffer();
      if (!buf) return;
      const T = ac.currentTime;
      const src = ac.createBufferSource();
      src.buffer = buf;
      const flt = ac.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = 1800;
      const g = ac.createGain();
      g.gain.setValueAtTime(v, T);
      g.gain.exponentialRampToValueAtTime(0.0008, T + 0.09);
      src.connect(flt);
      flt.connect(g);
      g.connect(ac.destination);
      src.start(T, Math.random() * 1.2, 0.1);
    } catch (e) {}
  }

  function hihat(v = 0.012) {
    if (state.mute || !state.musicOn || !ac || ac.state !== 'running') return;
    try {
      const buf = getNoiseBuffer();
      if (!buf) return;
      const T = ac.currentTime;
      const src = ac.createBufferSource();
      src.buffer = buf;
      const flt = ac.createBiquadFilter();
      flt.type = 'highpass';
      flt.frequency.value = 6500;
      const g = ac.createGain();
      g.gain.setValueAtTime(v, T);
      g.gain.exponentialRampToValueAtTime(0.0005, T + 0.035);
      src.connect(flt);
      flt.connect(g);
      g.connect(ac.destination);
      src.start(T, Math.random() * 1.2, 0.04);
    } catch (e) {}
  }

  function pinHit(intensity = 1) {
    if (!canSfx()) return;
    init();
    if (!ac || ac.state !== 'running') return;
    const norm = clamp(intensity / 8, 0.2, 1);
    // Claque boisée filtrée + ping arcade brillant
    try {
      const buf = getNoiseBuffer();
      if (buf) {
        const T = ac.currentTime;
        const src = ac.createBufferSource();
        src.buffer = buf;
        const flt = ac.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.value = 900 + Math.random() * 900;
        flt.Q.value = 2.5;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.06 * norm, T);
        g.gain.exponentialRampToValueAtTime(0.001, T + 0.065);
        src.connect(flt);
        flt.connect(g);
        g.connect(ac.destination);
        src.start(T, Math.random() * 1.2, 0.07);
      }
    } catch (e) {}
    tone(320 + Math.random() * 420, 0.065, 'triangle', 0.045 * norm, 60);
  }

  function arp(notes, stepMs = 65, ty = 'square', v = 0.065) {
    if (!canSfx()) return;
    notes.forEach((f, i) => setTimeout(() => tone(f, 0.15, ty, v), i * stepMs));
  }

  function powerup() {
    arp([523.25, 659.25, 783.99, 1046.5], 45, 'triangle', 0.075);
  }

  function goldenPin() {
    arp([783.99, 987.77, 1174.66, 1567.98], 50, 'sine', 0.08);
  }

  function achievement() {
    arp([523.25, 659.25, 783.99, 1046.5, 1318.5], 70, 'triangle', 0.075);
  }

  function railBounce() {
    tone(420, 0.09, 'sawtooth', 0.06, 260);
  }

  function strikeImpact() {
    if (!canSfx()) return;
    tone(110, 0.25, 'sine', 0.11, -75);
    pinHit(10);
  }

  const BASS_SEQ = [
    110, 110, 220, 110, 130.81, 130.81, 261.63, 130.81,
    87.31, 87.31, 174.61, 87.31, 98.00, 98.00, 196.00, 146.83
  ];
  const LEAD_SEQ = [
    440, 0, 523.25, 0, 659.25, 0, 587.33, 523.25,
    349.23, 0, 440, 0, 392.00, 0, 493.88, 0
  ];
  const FEVER_SEQ = [
    880, 659.25, 1046.5, 659.25, 987.77, 659.25, 880, 783.99,
    698.46, 523.25, 880, 523.25, 783.99, 587.33, 987.77, 783.99
  ];

  function startMusicLoop() {
    if (musicTimer) return;
    musicTimer = setInterval(() => {
      if (state.mute || !state.musicOn || !ac || ac.state !== 'running') return;
      const step = musicStep % 16;

      // Batterie synthwave (kick sur 0,4,8,12 ; snare sur 4,12 ; hi-hat sur contretemps)
      if (step % 4 === 0) kick(state.fever ? 0.085 : 0.055);
      if (step === 4 || step === 12) snare(state.fever ? 0.032 : 0.02);
      if (step % 2 === 1) hihat(state.fever ? 0.016 : 0.009);

      const bass = BASS_SEQ[step];
      if (bass) tone(bass, 0.13, 'sawtooth', 0.015, 0, true);

      if (!state.rolling) {
        if (state.fever) {
          const fl = FEVER_SEQ[step];
          if (fl) tone(fl, 0.12, 'triangle', 0.013, 0, true);
        } else {
          const lead = LEAD_SEQ[step];
          if (lead && (musicStep % 32 >= 16 || step % 4 === 0)) {
            tone(lead, 0.17, 'triangle', 0.014, 0, true);
          }
        }
      }
      musicStep++;
    }, 170);
  }
  startMusicLoop();

  return {
    init,
    tone,
    arp,
    pinHit,
    powerup,
    goldenPin,
    achievement,
    railBounce,
    strikeImpact,
    updateRoll,
    get mute() { return state.mute; },
    set mute(v) { state.mute = !!v; savePrefs(); },
    get sfxOn() { return state.sfxOn; },
    set sfxOn(v) { state.sfxOn = !!v; if (state.sfxOn) state.mute = false; savePrefs(); },
    get musicOn() { return state.musicOn; },
    set musicOn(v) { state.musicOn = !!v; if (state.musicOn) state.mute = false; savePrefs(); }
  };
})();
