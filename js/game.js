/* ============================================================================
   NolBowling 2.0 : Moteur Principal (Physique 60Hz, Multijoueur P2P, Défis,
   Power-Ups, Arènes Néon, Succès, Slow-Mo, Pause & UI Complète)
   ============================================================================ */
(() => {
  'use strict';

  const {
    MODES, THEMES, SKINS, BOT_LEVELS, PLAYER_COLORS,
    POWERUPS, CHALLENGES, ACHIEVEMENTS, LANGS, LANG_TAG, I18N
  } = window.NB_DATA;
  const AUDIO = window.NB_AUDIO;
  const BALLS = window.NB_BALLS;

  /* ==========================================================================
     1. INITIALISATION, DETECTION APPAREIL & CONSTANTES
     ========================================================================== */
  const DB_URL = 'https://nolbowling-default-rtdb.europe-west1.firebasedatabase.app';
  const FB_API_KEY = 'AIzaSyA7RImkkUT9uTxmzj8fTemzbgG2ChXGQO8';
  const PEER_CFG = {
    config: {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun3.l.google.com:19302' }
      ],
      iceCandidatePoolSize: 4
    }
  };

  const wrapEl = document.getElementById('wrap');
  const stage = document.getElementById('stage');
  const crtEl = document.getElementById('crt');
  const cv = document.getElementById('c');
  const g = cv.getContext('2d', { alpha: false, desynchronized: true });
  const W = 480, H = 800;
  const isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  const Q = isTouchDevice
    ? Math.min(1.5, Math.max(1, window.devicePixelRatio || 1))
    : Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  cv.width = Math.round(W * Q);
  cv.height = Math.round(H * Q);

  let staticLaneCanvas = null;
  let staticLaneThemeId = '';
  let deviceKind = isTouchDevice ? 'mobile' : 'pc';

  function detectDeviceKind() {
    const vw = window.visualViewport ? window.visualViewport.width : window.innerWidth;
    const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const ratio = vw / Math.max(1, vh);
    if (isTouchDevice && vw < 720) deviceKind = 'mobile';
    else if (!isTouchDevice && vw >= 720 && ratio >= 1.15) deviceKind = 'pc';
    else deviceKind = 'other';
  }

  function fit() {
    detectDeviceKind();
    const vw = window.visualViewport ? window.visualViewport.width : window.innerWidth;
    const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const isMobile = vw < 600 || vh > vw * 1.25;
    const scaleFactor = isMobile ? 0.994 : 0.975;
    const s = Math.min(vw / W, vh / H) * scaleFactor;
    stage.style.width = Math.max(240, Math.floor(W * s)) + 'px';
    stage.style.height = Math.max(400, Math.floor(H * s)) + 'px';
  }
  window.addEventListener('resize', fit);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);
  fit();
  try { document.fonts.load("10px 'Press Start 2P'"); } catch (e) {}

  const LL = 90, LR = 390, BR = 16, PR = 12;
  const FONT = "'Press Start 2P', monospace";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ==========================================================================
     2. SAUVEGARDE, STATS, SUCCES, THEMES & LANGUES
     ========================================================================== */
  let stats = {
    best: 0,
    strikes: 0,
    spares: 0,
    maxStreak: 0,
    games: 0,
    skin: 0,
    nick: '',
    theme: 0,
    crt: true,
    challenges: {},
    achievements: {},
    powerups: 0,
    goldenPins: 0
  };
  try {
    const saved = JSON.parse(localStorage.getItem('nb_stats_v2') || 'null');
    if (saved) stats = { ...stats, ...saved };
    else {
      const oldBest = +localStorage.getItem('nb_best') || 0;
      if (oldBest > 0) stats.best = oldBest;
    }
    if (!stats.challenges || typeof stats.challenges !== 'object') stats.challenges = {};
    if (!stats.achievements || typeof stats.achievements !== 'object') stats.achievements = {};
    stats.theme = clamp(Number(stats.theme) || 0, 0, THEMES.length - 1);
    stats.skin = clamp(Number(stats.skin) || 0, 0, SKINS.length - 1);
  } catch (e) {}

  function saveStats() {
    try { localStorage.setItem('nb_stats_v2', JSON.stringify(stats)); } catch (e) {}
  }

  function currentTheme() {
    return THEMES[stats.theme] || THEMES[0];
  }

  function applyThemeAndCrt() {
    const th = currentTheme();
    wrapEl.className = th.wrapClass || '';
    crtEl.className = stats.crt ? '' : 'crt-off';
    staticLaneCanvas = null;
    staticLaneThemeId = '';
  }
  applyThemeAndCrt();

  function isSkinUnlocked(sk) {
    if (!sk) return false;
    if (stats.strikes >= sk.req) return true;
    if (sk.reqChallenges && Object.keys(stats.challenges).length >= sk.reqChallenges) return true;
    return false;
  }

  let LANG = 'fr';
  try {
    const sv = localStorage.getItem('nb_lang');
    if (LANGS.includes(sv)) LANG = sv;
    else {
      const nl = (navigator.language || 'fr').toLowerCase();
      LANG = nl.startsWith('es') ? 'es' : nl.startsWith('en') ? 'en' : 'fr';
    }
  } catch (e) {}

  function tr(str) {
    if (LANG === 'fr' || typeof str !== 'string' || !str) return str;
    const d = I18N[LANG];
    if (!d) return str;
    if (d[str] !== undefined) return d[str];
    for (const k in d) {
      if (k.length > 2 && (k.endsWith(' ') || k.endsWith('(')) && str.startsWith(k)) {
        return d[k] + tr(str.slice(k.length));
      }
    }
    if (d[' GAGNE !'] && str.endsWith(' GAGNE !')) return str.slice(0, -8) + d[' GAGNE !'];
    return str;
  }

  const nickInputEl = document.getElementById('nickInput');
  const roomInputEl = document.getElementById('roomInput');

  function applyLangToDom() {
    try {
      document.documentElement.lang = LANG === 'es' ? 'es-MX' : LANG;
      nickInputEl.placeholder = tr('TON PSEUDO');
    } catch (e) {}
  }

  function cycleLang() {
    LANG = LANGS[(LANGS.indexOf(LANG) + 1) % LANGS.length];
    try { localStorage.setItem('nb_lang', LANG); } catch (e) {}
    applyLangToDom();
    AUDIO.tone(600, 0.06);
  }
  applyLangToDom();

  const STARS = Array.from({ length: 34 }, () => ({
    x: Math.random() * W,
    y: 88 + Math.random() * 135,
    s: Math.random() * 1.7 + 0.6,
    ph: Math.random() * 6.28
  }));

  const RAIN_DROPS = Array.from({ length: 22 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    vy: 2.5 + Math.random() * 3.5,
    len: 8 + Math.random() * 14
  }));

  /* ==========================================================================
     3. ETAT DU JEU, TOASTS SUCCES, POWER-UPS & DEFIS
     ========================================================================== */
  let st = 'menu'; // menu | aim | roll | between | pass | over | stats | online | challenges | challenge_over | settings
  let tk = 0;
  let paused = false;
  let mode = 0, np = 1, mrow = 0;
  let playType = 'solo';
  let localPlayers = 2;
  let onlineCapacity = 2;
  let botDiff = 1;

  // Défis arcade
  let activeChallengeIdx = 0;
  let challengeThrowsLeft = 0;
  let challengeSuccess = false;
  let challengeScroll = 0;

  // Boules dropdown
  let ballMenuOpen = false;
  let ballScrollPx = 0;
  let ballScrollVel = 0;
  let ballDragActive = false;
  let ballDragLastY = 0;
  let ballDragMoved = false;
  let ballScrollLocked = false;
  let ballMenuCloseUntil = 0;
  let lastDropdownMetrics = { boxX: 22, boxY: 220, boxW: W - 44, boxH: 480, listTop: 264, listH: 420, maxScroll: 0 };

  // Toast succès animé
  let achQueue = [];
  let activeAchToast = null;

  function unlockAchievement(id) {
    if (stats.achievements[id]) return;
    const def = ACHIEVEMENTS.find(a => a.id === id);
    if (!def) return;
    stats.achievements[id] = Date.now();
    saveStats();
    achQueue.push(def);
    AUDIO.achievement();
    haptic([25, 40, 25]);
  }

  function cleanNickChars(raw) {
    return String(raw || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 10);
  }

  function sanitizeNick(raw, fallback = 'JOUEUR') {
    const clean = cleanNickChars(raw);
    return clean.length > 0 ? clean : fallback;
  }

  let myNick = sanitizeNick(stats.nick, 'JOUEUR');
  let onlineCount = 1;
  const publicRooms = new Map();
  let lastPublishedRoomCode = '';
  let statsTab = 'world'; // 'world' | 'local' | 'trophies'
  let lbModeFilter = 0;
  let globalLeaderboards = { 0: [], 1: [], 2: [] };
  let lbLoading = false;
  let lbLastSync = 0;
  let trophiesScroll = 0;

  nickInputEl.value = stats.nick ? myNick : '';
  nickInputEl.addEventListener('input', () => {
    const filtered = cleanNickChars(nickInputEl.value);
    if (nickInputEl.value !== filtered) {
      const pos = nickInputEl.selectionStart || filtered.length;
      nickInputEl.value = filtered;
      try { nickInputEl.setSelectionRange(pos, pos); } catch (e) {}
    }
    if (filtered.length > 0) {
      myNick = filtered;
      stats.nick = myNick;
      saveStats();
    }
  });
  nickInputEl.addEventListener('blur', () => {
    const finalNick = sanitizeNick(nickInputEl.value, 'JOUEUR');
    myNick = finalNick;
    nickInputEl.value = finalNick;
    stats.nick = myNick;
    saveStats();
  });
  roomInputEl.addEventListener('input', () => {
    const filtered = String(roomInputEl.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    if (roomInputEl.value !== filtered) roomInputEl.value = filtered;
  });

  // Etat d'une partie
  let NF = 0, FIN = false, IS_CHALLENGE = false;
  let PL = [], cp = 0, fi = 0, fr = [], sb = 10, turnChg = false, level = 1;
  let pins = [], ball = null, bumpers = [], parts = [], texts = [], trails = [], shockwaves = [];
  let laneOrb = null; // Power-up orb en mode INFINI
  let activePowerup = null; // 'mega' | 'rails' | 'magnet' | 'double' | null
  let wasSplitBeforeThrow = false;
  let lastThrowWasPerfect = false;
  let lastSpeedKmh = 0;
  let slowMoT = 0;
  let shake = 0, flash = 0, flashCol = '#fff';
  let overAt = 0;
  let aimA = 0, aimPh = 0, powPh = 0, power = 0, aimLock = 0;
  let px = 240, ptrX = 240, steerOn = false, keys = {};
  let calmT = 0, settleT = 0, wait = 0;
  let msg = '', msgSub = '', msgC = '#ff0', msgT = 0;
  let gutter = false;
  let hits = [], mx = -1, my = -1, ptrDown = false, sx = 0, sy = 0, moved = false, hitBtn = false;
  let swipeMode = false, swipeStartY = 0, swipeStartX = 0, swipeTime = 0;
  let copiedToast = 0;
  let botPlan = null;
  let autoStartTimer = null;
  let disconnectReturnTimer = null;

  let peer = null;
  const hostConns = [];
  let guestConn = null;
  let mySlot = 0;
  let remoteSkin = -1;
  let netRole = null;
  let netStatus = 'PRET A CONNECTER';
  let roomCode = '';
  let onlineSub = 'lobby';
  let lobbyScroll = 0;
  let netSyncTimer = 0;
  let roomRoster = [];

  let sweeper = { active: false, t: 0, dur: 52, resetRack: false, cleared: false };

  function haptic(pattern = 15) {
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) {}
  }

  function clearPendingTimers() {
    if (autoStartTimer) { clearTimeout(autoStartTimer); autoStartTimer = null; }
    if (disconnectReturnTimer) { clearTimeout(disconnectReturnTimer); disconnectReturnTimer = null; }
  }

  /* ==========================================================================
     4. FIREBASE REALTIME (PRESENCE, SALONS, LEADERBOARDS)
     ========================================================================== */
  const fbAuth = { uid: null, idToken: null, refreshToken: null, expiresAt: 0, pending: null };

  async function fbSignIn() {
    if (fbAuth.pending) return fbAuth.pending;
    fbAuth.pending = (async () => {
      try {
        let data = null;
        let saved = null;
        try { saved = localStorage.getItem('nb_fb_refresh'); } catch (e) {}
        if (saved) {
          const r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${FB_API_KEY}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(saved)
          });
          if (r.ok) {
            const j = await r.json();
            data = { idToken: j.id_token, refreshToken: j.refresh_token, localId: j.user_id, expiresIn: j.expires_in };
          }
        }
        if (!data) {
          const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${FB_API_KEY}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ returnSecureToken: true })
          });
          if (!r.ok) return false;
          data = await r.json();
        }
        if (!data || !data.idToken || !data.localId) return false;
        fbAuth.idToken = data.idToken;
        fbAuth.refreshToken = data.refreshToken;
        fbAuth.uid = data.localId;
        fbAuth.expiresAt = Date.now() + (Number(data.expiresIn) || 3600) * 1000;
        try { localStorage.setItem('nb_fb_refresh', data.refreshToken); } catch (e) {}
        return true;
      } catch (e) { return false; }
    })();
    const res = await fbAuth.pending;
    fbAuth.pending = null;
    return res;
  }

  async function fbEnsureAuth() {
    if (fbAuth.idToken && Date.now() < fbAuth.expiresAt - 120000) return true;
    return fbSignIn();
  }

  async function fbPut(path, data) {
    try {
      if (!(await fbEnsureAuth())) return;
      await fetch(`${DB_URL}/${path}.json?auth=${encodeURIComponent(fbAuth.idToken)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        keepalive: true
      });
    } catch (e) {}
  }

  function fbDelete(path) {
    const send = () => {
      try {
        fetch(`${DB_URL}/${path}.json?auth=${encodeURIComponent(fbAuth.idToken)}`, {
          method: 'DELETE',
          keepalive: true
        }).catch(() => {});
      } catch (e) {}
    };
    if (fbAuth.idToken && Date.now() < fbAuth.expiresAt) send();
    else fbEnsureAuth().then(ok => { if (ok) send(); });
  }

  async function fbPutOwn(folder, data) {
    if (!(await fbEnsureAuth()) || !fbAuth.uid) return;
    return fbPut(`${folder}/${fbAuth.uid}`, data);
  }
  function fbDeleteOwn(folder) {
    if (fbAuth.uid) fbDelete(`${folder}/${fbAuth.uid}`);
  }

  function validSkinIdx(v) {
    return Number.isInteger(v) && v >= 0 && v < SKINS.length ? v : -1;
  }

  function publishRoomToFirebase(roomObj) {
    if (!roomObj || !roomObj.code) return;
    const payload = {
      code: roomObj.code,
      host: sanitizeNick(roomObj.host, 'HOTE'),
      count: Number(roomObj.count) || 1,
      max: Number(roomObj.max) || 2,
      mode: Number(roomObj.mode) || 0,
      ts: Date.now()
    };
    lastPublishedRoomCode = payload.code;
    publicRooms.set(payload.code, payload);
    fbPutOwn('rooms', payload);
  }

  function removeRoomFromFirebase(code) {
    const target = code || lastPublishedRoomCode;
    if (!target) return;
    if (target === lastPublishedRoomCode) lastPublishedRoomCode = '';
    publicRooms.delete(target);
    fbDeleteOwn('rooms');
  }

  async function submitLeaderboardScore(modeIdx, scoreVal, strikesCount = 0) {
    const safeScore = Math.floor(Number(scoreVal) || 0);
    if (safeScore <= 0 || safeScore > 999999) return;
    if (![0, 1, 2].includes(modeIdx)) return;
    if (!(await fbEnsureAuth()) || !fbAuth.uid) return;

    const path = `leaderboards/m${modeIdx}/${fbAuth.uid}`;
    let prevScore = 0;
    try {
      const check = await fetch(`${DB_URL}/${path}.json`, { cache: 'no-store' });
      if (check.ok) {
        const existing = await check.json();
        if (existing && typeof existing.score === 'number') prevScore = existing.score;
      }
    } catch (e) {}

    if (safeScore >= prevScore) {
      await fbPut(path, {
        nick: sanitizeNick(myNick, 'JOUEUR'),
        score: safeScore,
        strikes: Math.max(0, Math.floor(Number(strikesCount) || 0)),
        skin: validSkinIdx(stats.skin) >= 0 ? stats.skin : 0,
        ts: Date.now()
      });
      if (st === 'stats') syncGlobalLeaderboards(true);
    }
  }

  async function syncGlobalLeaderboards(force = false) {
    if (lbLoading && !force) return;
    if (!force && Date.now() - lbLastSync < 4000) return;
    lbLoading = true;
    try {
      const res = await fetch(`${DB_URL}/leaderboards.json`, { cache: 'no-store' });
      if (res.ok) {
        const raw = await res.json();
        [0, 1, 2].forEach(mIdx => {
          const bucket = raw && raw[`m${mIdx}`];
          const entries = [];
          if (bucket && typeof bucket === 'object') {
            Object.entries(bucket).forEach(([uid, item]) => {
              if (!item || typeof item !== 'object') return;
              const sc = Math.floor(Number(item.score) || 0);
              if (sc <= 0 || sc > 999999) return;
              entries.push({
                uid,
                nick: sanitizeNick(item.nick, 'JOUEUR'),
                score: sc,
                strikes: Math.max(0, Math.floor(Number(item.strikes) || 0)),
                skin: validSkinIdx(item.skin) >= 0 ? item.skin : 0,
                ts: Number(item.ts) || 0
              });
            });
          }
          entries.sort((a, b) => (b.score - a.score) || (a.ts - b.ts));
          globalLeaderboards[mIdx] = entries.slice(0, 10);
        });
        lbLastSync = Date.now();
      }
    } catch (e) {}
    lbLoading = false;
  }

  async function syncFirebaseLobby() {
    const now = Date.now();
    try {
      const [roomsRes, presRes] = await Promise.all([
        fetch(`${DB_URL}/rooms.json`, { cache: 'no-store' }),
        fetch(`${DB_URL}/presence.json`, { cache: 'no-store' })
      ]);
      if (roomsRes.ok) {
        const roomsData = await roomsRes.json();
        publicRooms.clear();
        if (roomsData && typeof roomsData === 'object') {
          Object.entries(roomsData).forEach(([key, r]) => {
            if (!r || typeof r !== 'object') return;
            if (now - (Number(r.ts) || 0) > 25000) {
              fbDelete(`rooms/${key}`);
              return;
            }
            const code = String(r.code || '').toUpperCase();
            if (!/^[A-HJ-NP-Z2-9]{4}$/.test(code)) return;
            const count = Number(r.count) || 1;
            const max = Number(r.max) || 2;
            if (count < max) {
              publicRooms.set(code, {
                code,
                host: sanitizeNick(r.host, 'HOTE'),
                count,
                max,
                mode: Number(r.mode) || 0,
                ts: Number(r.ts) || now
              });
            }
          });
        }
      }
      if (presRes.ok) {
        const presData = await presRes.json();
        let active = 0;
        if (presData && typeof presData === 'object') {
          Object.entries(presData).forEach(([id, p]) => {
            const ts = typeof p === 'object' && p ? Number(p.ts) || 0 : Number(p) || 0;
            if (now - ts > 25000) fbDelete(`presence/${id}`);
            else active++;
          });
        }
        onlineCount = Math.max(1, active);
      }
    } catch (e) {}
  }

  function sendPresencePing() {
    fbPutOwn('presence', { ts: Date.now(), nick: myNick });
  }

  function initFirebaseRealtime() {
    sendPresencePing();
    syncFirebaseLobby();
    if (stats.best > 0) submitLeaderboardScore(0, stats.best, stats.strikes);

    setInterval(() => {
      sendPresencePing();
      if (netRole === 'host' && onlineSub === 'hosting' && roomCode && roomRoster.length < onlineCapacity) {
        publishRoomToFirebase({
          code: roomCode, host: myNick, count: roomRoster.length, max: onlineCapacity, mode: Math.min(2, mode)
        });
      }
    }, 5000);

    setInterval(() => {
      if (st === 'menu' || st === 'online') syncFirebaseLobby();
    }, 1500);

    window.addEventListener('beforeunload', () => {
      if (netRole === 'host' && roomCode) removeRoomFromFirebase(roomCode);
      else if (lastPublishedRoomCode) removeRoomFromFirebase(lastPublishedRoomCode);
      fbDeleteOwn('presence');
    });
  }
  setTimeout(initFirebaseRealtime, 150);

  function getActivePublicRooms() {
    const now = Date.now();
    const list = [];
    publicRooms.forEach((r, code) => {
      if (!r || now - (r.ts || 0) > 25000) publicRooms.delete(code);
      else if (r.count < r.max) list.push(r);
    });
    list.sort((a, b) => (b.ts || 0) - (a.ts || 0));
    return list;
  }

  /* ==========================================================================
     5. REGLES DE BOWLING & CALCUL DU SCORE
     ========================================================================== */
  const f0 = v => (v === 0 ? '-' : '' + v);

  function calc(p) {
    const r = p.rolls;
    const out = [];
    let i = 0, tot = 0;
    for (let f = 0; i < r.length && (!FIN || f < NF); f++) {
      const c = { m: [], t: null, isStrike: false };
      if (FIN && f === NF - 1) {
        const s = r.slice(i);
        const [a, b, d] = s;
        c.m = [a === 10 ? 'X' : f0(a)];
        if (b !== undefined) {
          c.m.push(a === 10 ? (b === 10 ? 'X' : f0(b)) : (a + b === 10 ? '/' : f0(b)));
        }
        if (d !== undefined) {
          c.m.push(
            a === 10
              ? (b === 10 ? (d === 10 ? 'X' : f0(d)) : (b + d === 10 ? '/' : f0(d)))
              : (d === 10 ? 'X' : f0(d))
          );
        }
        tot += s.reduce((x, y) => x + y, 0);
        c.t = tot;
        i = r.length;
      } else if (r[i] === 10) {
        c.m = ['X'];
        c.isStrike = true;
        if (r[i + 2] !== undefined) {
          tot += 10 + r[i + 1] + r[i + 2];
          c.t = tot;
        }
        i++;
      } else if (r[i + 1] !== undefined) {
        const s = r[i] + r[i + 1];
        if (s === 10) {
          c.m = [f0(r[i]), '/'];
          if (r[i + 2] !== undefined) {
            tot += 10 + r[i + 2];
            c.t = tot;
          }
        } else {
          c.m = [f0(r[i]), f0(r[i + 1])];
          tot += s;
          c.t = tot;
        }
        i += 2;
      } else {
        c.m = [f0(r[i])];
        i++;
      }
      out.push(c);
    }
    return { fr: out, tot };
  }

  const total = p => (p ? calc(p).tot + p.bonus : 0);

  /* ==========================================================================
     6. MULTIJOUEUR P2P (1 A 4 JOUEURS) & ANTI-TRICHE
     ========================================================================== */
  const isBotTurn = () => {
    if (playType === 'bot' && cp === 1) return true;
    if (playType === 'online' && roomRoster[cp] && roomRoster[cp].isBot) return true;
    return false;
  };
  const isMyNetTurn = () => {
    if (playType !== 'online') return true;
    if (roomRoster[cp] && roomRoster[cp].isBot) return netRole === 'host';
    return cp === mySlot;
  };
  const canLocalControl = () => !paused && !isBotTurn() && isMyNetTurn();

  const netSec = {
    lastMsgByPeer: new Map(),
    warnByPeer: new Map(),
    turnLaunchSeen: false,
    turnResSeen: false,
    lastLaunchMeta: null
  };

  function resetNetTurnSecurity() {
    netSec.turnLaunchSeen = false;
    netSec.turnResSeen = false;
    netSec.lastLaunchMeta = null;
    remoteSkin = -1;
  }

  function flagNetCheater(conn, reason) {
    if (!conn) return;
    const id = conn.peer || 'unknown';
    const count = (netSec.warnByPeer.get(id) || 0) + 1;
    netSec.warnByPeer.set(id, count);
    if (count >= 3) {
      try {
        conn.send({ type: 'kicked', reason: reason || 'ACTION INVALIDE' });
        conn.close();
      } catch (e) {}
    }
  }

  function validateNetPacket(d, senderPeerId = null) {
    if (!d || typeof d !== 'object' || typeof d.type !== 'string') return false;
    if (netRole === 'host' && senderPeerId) {
      if (!['hello', 'rematch', 'aim', 'launch', 'roll_sync', 'throw_res'].includes(d.type)) return false;
      const slotEntry = roomRoster.find(r => r.peerId === senderPeerId);
      if (!slotEntry) return null;
      if (d.type === 'hello') return (st === 'online' && onlineSub === 'hosting' && typeof d.nick === 'string') ? true : null;
      if (d.type === 'rematch') return st === 'over' ? true : null;
      if (slotEntry.slot !== cp || isBotTurn()) return null;
    }
    if (d.type === 'aim') {
      if (!Number.isFinite(d.px) || !Number.isFinite(d.aimA) || !Number.isFinite(d.power)) return false;
      if (d.px < LL + BR || d.px > LR - BR || Math.abs(d.aimA) > 0.45 || d.power < 0 || d.power > 1.02) return false;
      if (d.aimLock !== 0 && d.aimLock !== 1) return false;
      return st === 'aim' ? true : null;
    }
    if (d.type === 'launch') {
      if (!Number.isFinite(d.px) || !Number.isFinite(d.vx) || !Number.isFinite(d.vy)) return false;
      if (!Number.isFinite(d.aimA) || !Number.isFinite(d.power)) return false;
      if (d.px < LL + BR || d.px > LR - BR || Math.abs(d.aimA) > 0.45 || d.power < 0 || d.power > 1.01) return false;
      const expectedSpeed = 7.2 + clamp(d.power, 0, 1) * 9.2;
      if (Math.abs(Math.hypot(d.vx, d.vy) - expectedSpeed) > 0.35 || d.vy >= -5.5) return false;
      if (Math.abs(d.spin || 0) > 1.05) return false;
      return (st === 'aim' && !netSec.turnLaunchSeen) ? true : null;
    }
    if (d.type === 'roll_sync') {
      if (st !== 'roll' || !netSec.turnLaunchSeen) return null;
      if (!Number.isFinite(d.bx) || !Number.isFinite(d.by) || !Number.isFinite(d.vx) || !Number.isFinite(d.vy)) return false;
      if (d.bx < 20 || d.bx > 460 || d.by < 0 || d.by > 760 || Math.hypot(d.vx, d.vy) > 19.5 || Math.abs(d.spin || 0) > 1.05) return null;
      return true;
    }
    if (d.type === 'throw_res') {
      if (!Array.isArray(d.pins) || d.pins.length > 20) return false;
      for (let i = 0; i < d.pins.length; i++) if (!d.pins[i] || typeof d.pins[i] !== 'object') return false;
      if (pins.length && d.pins.length !== pins.length) return false;
      return ((st === 'roll' || st === 'between') && !netSec.turnResSeen) ? true : null;
    }
    return ['full', 'kicked', 'lobby_state', 'start', 'rematch'].includes(d.type);
  }

  function netSkinForTurn() {
    if (cp === mySlot) return stats.skin;
    const e = roomRoster[cp];
    return e && Number.isInteger(e.skin) ? e.skin : stats.skin;
  }

  function cleanGameMsg(d) {
    if (!d || typeof d !== 'object') return d;
    if (d.type === 'aim') {
      return {
        type: 'aim',
        px: clamp(Number(d.px) || 240, LL + BR + 4, LR - BR - 4),
        aimLock: d.aimLock ? 1 : 0,
        aimA: clamp(Number(d.aimA) || 0, -0.42, 0.42),
        power: clamp(Number(d.power) || 0, 0, 1),
        skin: validSkinIdx(d.skin)
      };
    }
    if (d.type === 'launch') {
      return {
        type: 'launch',
        px: clamp(Number(d.px) || 240, LL + BR + 4, LR - BR - 4),
        vx: Number(d.vx) || 0,
        vy: Number(d.vy) || -8,
        spin: clamp(Number(d.spin) || 0, -1, 1),
        aimA: clamp(Number(d.aimA) || 0, -0.42, 0.42),
        power: clamp(Number(d.power) || 0, 0, 1),
        perfect: !!d.perfect,
        skin: validSkinIdx(d.skin)
      };
    }
    if (d.type === 'roll_sync') {
      return {
        type: 'roll_sync',
        bx: clamp(Number(d.bx) || 240, LL - 24, LR + 24),
        by: clamp(Number(d.by) || 400, 20, 745),
        vx: clamp(Number(d.vx) || 0, -18, 18),
        vy: clamp(Number(d.vy) || -8, -18, 4),
        spin: clamp(Number(d.spin) || 0, -1, 1)
      };
    }
    if (d.type === 'throw_res') {
      return {
        type: 'throw_res',
        gutter: !!d.gutter,
        pins: Array.isArray(d.pins) ? d.pins.map(p => ({ down: !!p.down, gone: !!p.gone })) : []
      };
    }
    return d;
  }

  function netBroadcastFromHost(data, excludeConn = null) {
    for (let i = 0; i < hostConns.length; i++) {
      const c = hostConns[i];
      if (c && c.open && c !== excludeConn) {
        try { c.send(data); } catch (e) {}
      }
    }
  }

  function netSend(data) {
    if (playType !== 'online') return;
    if (netRole === 'host') netBroadcastFromHost(data);
    else if (netRole === 'guest' && guestConn && guestConn.open) {
      try { guestConn.send(data); } catch (e) {}
    }
  }

  function closeNetwork() {
    clearPendingTimers();
    nickInputEl.style.display = 'none';
    roomInputEl.style.display = 'none';
    if (netRole === 'host' && roomCode) removeRoomFromFirebase(roomCode);
    while (hostConns.length) {
      const c = hostConns.pop();
      try { c.close(); } catch (e) {}
    }
    if (guestConn) { try { guestConn.close(); } catch (e) {} guestConn = null; }
    if (peer) { try { peer.destroy(); } catch (e) {} peer = null; }
    netSec.lastMsgByPeer.clear();
    netSec.warnByPeer.clear();
    resetNetTurnSecurity();
    netRole = null;
    mySlot = 0;
    roomCode = '';
    roomRoster = [];
    onlineSub = 'lobby';
    lobbyScroll = 0;
  }

  function genCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 4; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }

  function syncLobbyRoster() {
    roomRoster.forEach((p, idx) => { p.slot = idx; });
    netBroadcastFromHost({
      type: 'lobby_state',
      roster: roomRoster.map(r => ({ nick: r.nick, slot: r.slot, isBot: !!r.isBot, peerId: r.peerId, skin: Number.isInteger(r.skin) ? r.skin : 0 })),
      max: onlineCapacity,
      mode: Math.min(2, mode)
    });
    if (roomRoster.length >= onlineCapacity) {
      removeRoomFromFirebase(roomCode);
      if (!autoStartTimer) {
        autoStartTimer = setTimeout(() => {
          autoStartTimer = null;
          if (st === 'online' && onlineSub === 'hosting') launchOnlineMatch();
        }, 650);
      }
    } else {
      publishRoomToFirebase({ code: roomCode, host: myNick, count: roomRoster.length, max: onlineCapacity, mode: Math.min(2, mode) });
    }
  }

  function launchOnlineMatch() {
    if (netRole !== 'host') return;
    clearPendingTimers();
    removeRoomFromFirebase(roomCode);
    while (roomRoster.length < onlineCapacity && roomRoster.length > 1) {
      roomRoster.push({
        nick: 'BOT ' + roomRoster.length,
        slot: roomRoster.length,
        isBot: true,
        peerId: null,
        skin: (roomRoster.length * 3) % SKINS.length
      });
    }
    roomRoster.forEach((p, idx) => { p.slot = idx; });
    netBroadcastFromHost({
      type: 'start',
      mode: Math.min(2, mode),
      roster: roomRoster.map(r => ({ nick: r.nick, slot: r.slot, isBot: !!r.isBot, peerId: r.peerId, skin: Number.isInteger(r.skin) ? r.skin : 0 }))
    });
    startGame(true);
  }

  function bindHostClient(c) {
    c.on('open', () => {
      if (st !== 'online' || onlineSub !== 'hosting' || roomRoster.length >= onlineCapacity) {
        try { c.send({ type: 'full' }); c.close(); } catch (e) {}
        return;
      }
      hostConns.push(c);
      const slotIdx = roomRoster.length;
      roomRoster.push({ nick: 'JOUEUR ' + (slotIdx + 1), slot: slotIdx, isBot: false, peerId: c.peer, skin: 0 });
      AUDIO.arp([523.25, 659.25], 55);
      haptic(20);
      syncLobbyRoster();
    });
    c.on('data', d => {
      if (!d || typeof d !== 'object') return;
      const now = performance.now();
      const lastT = netSec.lastMsgByPeer.get(c.peer) || 0;
      if (d.type !== 'throw_res' && d.type !== 'launch' && now - lastT < 16) return;
      netSec.lastMsgByPeer.set(c.peer, now);
      const verdict = validateNetPacket(d, c.peer);
      if (!verdict) {
        if (verdict === false) flagNetCheater(c, 'PAQUET SUSPECT BLOQUE');
        return;
      }
      if (d.type === 'hello') {
        const item = roomRoster.find(r => r.peerId === c.peer);
        if (item) {
          if (d.nick) item.nick = sanitizeNick(String(d.nick).slice(0, 64), 'JOUEUR');
          if (Number.isInteger(d.skin) && d.skin >= 0 && d.skin < SKINS.length) item.skin = d.skin;
          syncLobbyRoster();
        }
      } else {
        const cleaned = cleanGameMsg(d);
        netBroadcastFromHost(cleaned, c);
        handleNetData(cleaned);
      }
    });
    c.on('close', () => {
      const cIdx = hostConns.indexOf(c);
      if (cIdx !== -1) hostConns.splice(cIdx, 1);
      if (st === 'online' && onlineSub === 'hosting') {
        const rIdx = roomRoster.findIndex(r => r.peerId === c.peer);
        if (rIdx !== -1) roomRoster.splice(rIdx, 1);
        syncLobbyRoster();
      } else if (playType === 'online' && st !== 'menu' && st !== 'over') {
        say('UN JOUEUR A QUITTE', '#f35', 140, 'RETOUR MENU');
        if (!disconnectReturnTimer) {
          disconnectReturnTimer = setTimeout(() => {
            disconnectReturnTimer = null;
            closeNetwork();
            st = 'menu';
          }, 1800);
        }
      }
    });
  }

  function setupGuestConn(connection) {
    guestConn = connection;
    const connTimeout = setTimeout(() => {
      if (playType === 'online' && st === 'online' && (!guestConn || !guestConn.open)) {
        netStatus = 'DELAI DEPASSE - REESSAIE';
        AUDIO.tone(150, 0.2, 'sawtooth');
      }
    }, 6500);
    guestConn.on('open', () => {
      clearTimeout(connTimeout);
      netStatus = 'CONNECTE AU SALON !';
      AUDIO.arp([523.25, 659.25, 783.99], 60);
      haptic([20, 40, 20]);
      netSend({ type: 'hello', nick: myNick, skin: stats.skin });
    });
    guestConn.on('data', d => {
      if (netRole === 'guest' && !validateNetPacket(d)) return;
      handleNetData(d);
    });
    guestConn.on('close', () => {
      clearTimeout(connTimeout);
      if (playType === 'online' && st !== 'menu' && st !== 'over') {
        say('HOTE DECONNECTE', '#f35', 140, 'RETOUR MENU');
        if (!disconnectReturnTimer) {
          disconnectReturnTimer = setTimeout(() => {
            disconnectReturnTimer = null;
            closeNetwork();
            st = 'menu';
          }, 1800);
        }
      }
      netStatus = 'CONNEXION FERMEE';
    });
    guestConn.on('error', () => {
      clearTimeout(connTimeout);
      netStatus = 'SALON INTROUVABLE';
    });
  }

  function handleNetData(d) {
    if (!d || typeof d !== 'object') return;
    if (d.type === 'kicked') {
      closeNetwork();
      st = 'online';
      onlineSub = 'lobby';
      netStatus = 'EXCLUS : ' + (d.reason || 'TRICHE DETECTEE');
      AUDIO.tone(130, 0.35, 'sawtooth');
      return;
    }
    if (d.type === 'full') {
      netStatus = 'SALON DEJA COMPLET !';
      onlineSub = 'lobby';
      AUDIO.tone(150, 0.25, 'sawtooth');
    } else if (d.type === 'lobby_state') {
      roomRoster = Array.isArray(d.roster) ? d.roster : [];
      onlineCapacity = d.max || onlineCapacity;
      if (typeof d.mode === 'number') mode = clamp(d.mode, 0, 2);
      const me = roomRoster.find(r => r.peerId === (peer && peer.id));
      if (me) mySlot = me.slot;
      netStatus = `SALON (${roomRoster.length}/${onlineCapacity}) - EN ATTENTE...`;
    } else if (d.type === 'start') {
      clearPendingTimers();
      roomRoster = Array.isArray(d.roster) ? d.roster : [];
      const me = roomRoster.find(r => r.peerId === (peer && peer.id));
      if (me) mySlot = me.slot;
      mode = typeof d.mode === 'number' ? clamp(d.mode, 0, 2) : mode;
      roomInputEl.style.display = 'none';
      nickInputEl.style.display = 'none';
      startGame(true);
    } else if (d.type === 'aim') {
      if (!isMyNetTurn() && st === 'aim' && validateNetPacket(d)) {
        if (validSkinIdx(d.skin) >= 0) remoteSkin = d.skin;
        px = clamp(d.px, LL + BR + 4, LR - BR - 4);
        if (ball) ball.x = px;
        aimLock = d.aimLock;
        aimA = clamp(d.aimA, -0.42, 0.42);
        power = clamp(d.power, 0, 1);
      }
    } else if (d.type === 'launch') {
      if (!isMyNetTurn() && st === 'aim' && ball && validateNetPacket(d)) {
        netSec.turnLaunchSeen = true;
        if (validSkinIdx(d.skin) >= 0) remoteSkin = d.skin;
        px = clamp(d.px, LL + BR + 4, LR - BR - 4);
        ball.x = px; ball.y = 735;
        const safePow = clamp(d.power, 0, 1);
        const safeAng = clamp(d.aimA, -0.42, 0.42);
        const s = 7.2 + safePow * 9.2;
        ball.vx = Math.sin(safeAng) * s;
        ball.vy = -Math.cos(safeAng) * s;
        ball.spin = clamp(d.spin || 0, -1, 1);
        ball.rolling = true;
        aimA = safeAng; power = safePow;
        lastSpeedKmh = Math.round(16 + safePow * 24);
        st = 'roll'; settleT = 0;
        sb = pins.filter(p => !p.gone).length;
        AUDIO.tone(180, 0.35, 'sawtooth', 0.08, -100);
        const isActuallyPerfect = safePow > 0.86 && safePow < 0.98;
        if (d.perfect && isActuallyPerfect) {
          say('PUISSANCE PARFAITE', '#0f8', 55, !FIN ? '+25 PTS BONUS' : '');
          if (!FIN && PL[cp]) PL[cp].bonus += 25;
        }
      }
    } else if (d.type === 'roll_sync') {
      if (!isMyNetTurn() && st === 'roll' && ball && ball.rolling && validateNetPacket(d)) {
        if (Math.hypot(d.bx - ball.x, d.by - ball.y) < 48) {
          ball.x = clamp(d.bx, LL - 24, LR + 24);
          ball.y = clamp(d.by, 20, 745);
          ball.vx = clamp(d.vx, -18, 18);
          ball.vy = clamp(d.vy, -18, 4);
          ball.spin = clamp(d.spin, -1, 1);
        }
      }
    } else if (d.type === 'throw_res') {
      if (!isMyNetTurn() && validateNetPacket(d)) {
        netSec.turnResSeen = true;
        if (st === 'roll') endThrow(d);
        else if (st === 'between') {
          pins.forEach((p, idx) => {
            if (d.pins && d.pins[idx]) {
              p.down = !!d.pins[idx].down;
              p.gone = !!d.pins[idx].gone;
            }
          });
        }
      }
    } else if (d.type === 'rematch') {
      if (netRole === 'guest') startGame(true);
    }
  }

  function commitNickField(fallback = 'JOUEUR') {
    myNick = sanitizeNick(nickInputEl.value, fallback);
    nickInputEl.value = myNick;
    stats.nick = myNick;
    saveStats();
    sendPresencePing();
  }

  function hostRoom() {
    commitNickField('JOUEUR 1');
    closeNetwork();
    if (mode === 3) mode = 0; // Défis est solo, on repasse en INFINI si en ligne
    if (onlineCapacity === 1) {
      netRole = 'host'; mySlot = 0;
      roomRoster = [{ nick: myNick, slot: 0, isBot: false, peerId: null, skin: stats.skin }];
      startGame(true);
      return;
    }
    if (typeof Peer === 'undefined') { netStatus = 'PEERJS INDISPONIBLE'; return; }
    netRole = 'host'; mySlot = 0; onlineSub = 'hosting';
    roomCode = genCode();
    roomRoster = [{ nick: myNick, slot: 0, isBot: false, peerId: null, skin: stats.skin }];
    netStatus = 'CREATION DU SALON...';
    publishRoomToFirebase({ code: roomCode, host: myNick, count: 1, max: onlineCapacity, mode });
    try {
      peer = new Peer('nolbowl-' + roomCode, PEER_CFG);
      roomRoster[0].peerId = peer.id;
      peer.on('open', id => {
        if (roomRoster[0]) roomRoster[0].peerId = id;
        netStatus = 'EN ATTENTE DES JOUEURS...';
        publishRoomToFirebase({ code: roomCode, host: myNick, count: roomRoster.length, max: onlineCapacity, mode });
      });
      peer.on('connection', c => bindHostClient(c));
      peer.on('error', err => {
        if (err && err.type === 'unavailable-id') { removeRoomFromFirebase(roomCode); hostRoom(); }
        else netStatus = 'ERREUR : ' + (err && err.type ? err.type : 'RESEAU');
      });
    } catch (e) {
      removeRoomFromFirebase(roomCode);
      netStatus = 'RESEAU BLOQUE';
    }
  }

  function openJoinRoom() {
    commitNickField('JOUEUR 2');
    closeNetwork();
    netRole = 'guest'; onlineSub = 'joining';
    netStatus = 'ENTRE LE CODE A 4 LETTRES';
    roomInputEl.value = '';
    roomInputEl.style.display = 'block';
    setTimeout(() => { if (st === 'online' && onlineSub === 'joining') roomInputEl.focus(); }, 50);
  }

  function connectToRoomCode(code) {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (cleanCode.length !== 4) {
      netStatus = 'CODE INVALIDE (4 CAR.)';
      AUDIO.tone(150, 0.2, 'sawtooth');
      return;
    }
    commitNickField('JOUEUR');
    closeNetwork();
    if (typeof Peer === 'undefined') { netStatus = 'PEERJS INDISPONIBLE'; return; }
    netRole = 'guest'; onlineSub = 'joining'; roomCode = cleanCode;
    netStatus = 'CONNEXION A ' + cleanCode + '...';
    try {
      peer = new Peer(PEER_CFG);
      peer.on('open', () => {
        const c = peer.connect('nolbowl-' + cleanCode, { reliable: true });
        setupGuestConn(c);
      });
      peer.on('error', () => {
        netStatus = 'SALON INTROUVABLE';
        AUDIO.tone(150, 0.25, 'sawtooth');
      });
    } catch (e) { netStatus = 'RESEAU BLOQUE'; }
  }

  function joinRoomSubmit() { connectToRoomCode(roomInputEl.value); }

  /* ==========================================================================
     7. PHYSIQUE, QUILLES, POWER-UPS, QUILLE D'OR & SLOW-MO
     ========================================================================== */
  function rack(pinFilterIds = null) {
    pins = [];
    let num = 1;
    // Quille d'or en mode INFINI solo/local/bot (1 frame sur 3)
    const spawnGolden = !FIN && !IS_CHALLENGE && playType !== 'online' && fi > 0 && (fi % 3 === 0);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j <= i; j++) {
        const id = num++;
        const x = 240 + (j - i / 2) * 36;
        const y = 275 - i * 30;
        const present = !pinFilterIds || pinFilterIds.includes(id);
        pins.push({
          id,
          row: i,
          col: j,
          x, y, ox: x, oy: y,
          vx: 0, vy: 0,
          down: !present,
          gone: !present,
          hit: false,
          golden: spawnGolden && id === 1,
          imp: 0,
          ang: 0,
          dir: 1,
          wob: 0
        });
      }
    }
  }

  function setBumpers(forcedCount = null) {
    bumpers = [];
    let count = 0;
    if (forcedCount !== null) count = forcedCount;
    else if (!FIN && !IS_CHALLENGE && level >= 2) count = Math.min(3, Math.floor(level / 2));
    for (let i = 0; i < count; i++) {
      const y = 415 - i * 52;
      const amp = 65 + (i % 2) * 25;
      bumpers.push({
        cx: 240, x: 240, y, r: 13, amp,
        sp: 1.3 + level * 0.14 + i * 0.25,
        ph: i * 2.1,
        hitCd: 0
      });
    }
  }

  function spawnLanePowerupOrb() {
    laneOrb = null;
    if (FIN || IS_CHALLENGE || playType === 'online') return;
    if (Math.random() > 0.45) return;
    const pu = POWERUPS[Math.floor(Math.random() * POWERUPS.length)];
    laneOrb = {
      type: pu.id,
      def: pu,
      x: 160 + Math.random() * 160,
      y: 455 + Math.random() * 120,
      r: 15,
      collected: false,
      ph: Math.random() * 6.28
    };
  }

  function isFeverActive() {
    if (FIN || IS_CHALLENGE) return false;
    const p = PL[cp];
    return !!(p && p.streak >= 2);
  }

  function newBall() {
    const isMega = activePowerup === 'mega';
    ball = {
      x: px,
      y: 735,
      vx: 0,
      vy: 0,
      r: isMega ? BR * 1.45 : BR,
      rolling: false,
      spin: 0,
      rot: 0,
      bumperHits: 0,
      slowMoTriggered: false
    };
    gutter = false;
    trails = [];
  }

  function newThrow() {
    st = 'aim';
    paused = false;
    aimLock = 0;
    power = 0;
    powPh = 0;
    calmT = 0;
    settleT = 0;
    netSyncTimer = 0;
    swipeMode = false;
    slowMoT = 0;
    lastThrowWasPerfect = false;
    resetNetTurnSecurity();
    const standingNow = pins.filter(p => !p.gone);
    wasSplitBeforeThrow = checkSplit(standingNow);
    if (!IS_CHALLENGE) {
      if (fr.length === 0) activePowerup = null;
      if (fr.length === 0) spawnLanePowerupOrb();
    } else {
      const ch = CHALLENGES[activeChallengeIdx];
      activePowerup = ch && ch.powerup ? ch.powerup : null;
      laneOrb = null;
    }
    newBall();
    if (isBotTurn() && (playType !== 'online' || netRole === 'host')) planBotShot();
    else botPlan = null;
  }

  function planBotShot() {
    const cfg = BOT_LEVELS[botDiff];
    const standing = pins.filter(p => !p.gone);
    let targetX = 240;
    if (standing.length === 10) targetX = 250;
    else if (standing.length > 0) targetX = standing.reduce((acc, p) => acc + p.ox, 0) / standing.length;
    const randErr = () => (Math.random() - 0.5) * 2;
    const chosenPx = clamp(targetX + randErr() * cfg.errPos * 0.6, LL + BR + 12, LR - BR - 12);
    const dx = targetX - chosenPx;
    const dy = 250 - 735;
    const idealAngle = clamp(Math.atan2(dx, -dy) + randErr() * cfg.errAng, -0.38, 0.38);
    const idealPower = clamp(0.91 + randErr() * cfg.errPow, 0.5, 0.99);
    const idealSpin = clamp((-idealAngle * 0.95 + randErr() * (1 - cfg.spinSkill) * 0.5) * cfg.spinSkill, -0.85, 0.85);
    botPlan = { timer: 0, targetPx: chosenPx, targetAng: idealAngle, targetPow: idealPower, targetSpin: idealSpin, phase: 'move' };
  }

  function startChallenge(idx) {
    clearPendingTimers();
    AUDIO.init();
    paused = false;
    ballMenuOpen = false;
    nickInputEl.style.display = 'none';
    roomInputEl.style.display = 'none';
    activeChallengeIdx = clamp(idx, 0, CHALLENGES.length - 1);
    const ch = CHALLENGES[activeChallengeIdx];
    IS_CHALLENGE = true;
    FIN = false;
    NF = 0;
    playType = 'solo';
    np = 1;
    PL = [{ rolls: [], bonus: 0, strikes: 0, spares: 0, streak: 0, bestStreak: 0, opens: 0 }];
    cp = 0; fi = 0; fr = []; level = 1; px = 240;
    challengeThrowsLeft = ch.throws;
    challengeSuccess = false;
    texts = []; parts = []; trails = []; shockwaves = [];
    msgT = 0; turnChg = false; sweeper.active = false;
    rack(ch.pins);
    setBumpers(ch.bumpers);
    activePowerup = ch.powerup || null;
    newThrow();
    say(ch.name, '#ff0', 110, ch.desc);
    AUDIO.arp([392, 523.25, 659.25, 783.99], 65);
  }

  function startGame(fromNet = false) {
    clearPendingTimers();
    AUDIO.init();
    paused = false;
    ballMenuOpen = false;
    nickInputEl.style.display = 'none';
    roomInputEl.style.display = 'none';
    if (mode === 3) {
      st = 'challenges';
      return;
    }
    if (playType === 'online' && !fromNet) netSend({ type: 'rematch' });
    const m = MODES[mode];
    IS_CHALLENGE = false;
    NF = m.f;
    FIN = NF > 0;
    if (playType === 'solo') np = 1;
    else if (playType === 'bot') np = 2;
    else if (playType === 'local') np = localPlayers;
    else if (playType === 'online') np = Math.max(1, roomRoster.length || onlineCapacity);

    PL = [];
    for (let i = 0; i < np; i++) {
      PL.push({ rolls: [], bonus: 0, strikes: 0, spares: 0, streak: 0, bestStreak: 0, opens: 0 });
    }
    cp = 0; fi = 0; fr = []; level = 1; px = 240;
    activePowerup = null; laneOrb = null;
    texts = []; parts = []; trails = []; shockwaves = [];
    msgT = 0; turnChg = false; sweeper.active = false;
    rack();
    setBumpers();
    newThrow();
    AUDIO.arp([392, 523.25, 659.25, 783.99], 75);
  }

  const spd = () => (FIN || IS_CHALLENGE ? 1 : Math.min(1.95, 1 + (level - 1) * 0.08));

  function say(m, c = '#ff0', t = 95, sub = '') {
    msg = tr(m);
    msgSub = tr(sub);
    msgC = c;
    msgT = t;
  }

  function burst(x, y, n, col, s = 4) {
    const maxParts = isTouchDevice ? 55 : 110;
    if (parts.length > maxParts) parts.splice(0, parts.length - maxParts);
    const count = Math.min(n, isTouchDevice ? 10 : 18);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * 6.283;
      const v = Math.random() * s + 0.6;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 22 + Math.random() * 18, c: col, s: Math.random() * 2.8 + 1.2 });
    }
  }

  function spawnShockwave(x, y, col = '#00ffff', maxR = 90) {
    shockwaves.push({ x, y, r: 8, maxR, col, l: 24, maxL: 24 });
  }

  function pop(x, y, t, c = '#0ff') {
    if (texts.length > 18) texts.shift();
    texts.push({ x, y, t: tr(t), c, l: 64 });
  }

  function togglePause() {
    if (['aim', 'roll', 'between', 'pass'].includes(st)) {
      paused = !paused;
      AUDIO.tone(paused ? 380 : 580, 0.07);
    }
  }

  function returnToMenuFromGame() {
    paused = false;
    if (playType === 'online') closeNetwork();
    IS_CHALLENGE = false;
    st = 'menu';
    AUDIO.tone(440, 0.06);
  }

  function action() {
    AUDIO.init();
    if (paused) return;
    if (st === 'over' && tk - overAt < 50) return;
    if (st === 'challenge_over' && tk - overAt < 35) return;
    if (st === 'menu') {
      if (ballMenuOpen) { ballMenuOpen = false; return; }
      if (mode === 3) { st = 'challenges'; return; }
      if (playType === 'online') openOnlineLobby();
      else startGame();
      return;
    }
    if (st === 'stats' || st === 'settings' || st === 'challenges') { st = 'menu'; return; }
    if (st === 'over') { startGame(); return; }
    if (st === 'challenge_over') {
      if (challengeSuccess && activeChallengeIdx + 1 < CHALLENGES.length) startChallenge(activeChallengeIdx + 1);
      else startChallenge(activeChallengeIdx);
      return;
    }
    if (st === 'pass') { newThrow(); return; }
    if (st === 'aim') {
      if (!canLocalControl()) return;
      if (aimLock === 0) {
        aimLock = 1;
        powPh = 0;
        AUDIO.tone(660, 0.08, 'square', 0.07);
        haptic(12);
        netSend({ type: 'aim', px, aimLock, aimA, power, skin: netSkinForTurn() });
      } else {
        launch();
      }
    }
  }

  function pointerAction() {
    if (paused || ['menu', 'over', 'stats', 'online', 'challenges', 'challenge_over', 'settings'].includes(st)) return;
    action();
  }

  function launch() {
    if (!ball) return;
    const s = 7.2 + power * 9.2;
    ball.vx = Math.sin(aimA) * s;
    ball.vy = -Math.cos(aimA) * s;
    ball.rolling = true;
    lastSpeedKmh = Math.round(16 + power * 24);
    st = 'roll';
    settleT = 0;
    steerOn = false;
    swipeMode = false;
    sb = pins.filter(p => !p.gone).length;
    AUDIO.tone(180, 0.35, 'sawtooth', 0.08, -100);
    haptic(20);

    const isPerfect = power > 0.86 && power < 0.98;
    lastThrowWasPerfect = isPerfect;
    if (isPerfect) {
      const feverMult = isFeverActive() ? 2 : 1;
      const pts = 25 * feverMult;
      say('PUISSANCE PARFAITE', '#0f8', 55, !FIN && !IS_CHALLENGE ? `+${pts} PTS BONUS` : '');
      if (!FIN && !IS_CHALLENGE && PL[cp]) PL[cp].bonus += pts;
      flash = 0.2;
      flashCol = '#00ff88';
      AUDIO.tone(987.77, 0.12, 'triangle', 0.08);
      haptic([15, 30, 25]);
    }

    if (playType === 'online' && isMyNetTurn()) {
      netSend({
        type: 'launch',
        skin: netSkinForTurn(),
        px: ball.x, vx: ball.vx, vy: ball.vy, spin: ball.spin,
        aimA, power, perfect: isPerfect
      });
    }
  }

  function collide(a, b, ma, mb, e) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    const R = a.r + b.r;
    if (d >= R || d === 0) return 0;
    const nx = dx / d, ny = dy / d;
    const ov = R - d, tm = ma + mb;
    a.x -= nx * ov * mb / tm;
    a.y -= ny * ov * mb / tm;
    b.x += nx * ov * ma / tm;
    b.y += ny * ov * ma / tm;
    const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (vn > 0) {
      const j = (1 + e) * vn / (1 / ma + 1 / mb);
      a.vx -= j * nx / ma; a.vy -= j * ny / ma;
      b.vx += j * nx / mb; b.vy += j * ny / mb;
      return vn;
    }
    return 0.01;
  }

  function checkSplit(standing) {
    if (standing.length < 2 || standing.length > 4) return false;
    if (standing.some(p => p.id === 1)) return false;
    let maxDist = 0;
    for (let i = 0; i < standing.length; i++) {
      for (let j = i + 1; j < standing.length; j++) {
        const d = Math.hypot(standing[i].ox - standing[j].ox, standing[i].oy - standing[j].oy);
        if (d > maxDist) maxDist = d;
      }
    }
    return maxDist >= 68;
  }

  function triggerSweeper(resetRack) {
    sweeper.active = true;
    sweeper.t = 0;
    sweeper.resetRack = resetRack;
    sweeper.cleared = false;
  }

  function isHumanMeTurn() {
    if (playType === 'solo') return true;
    if (playType === 'bot') return cp === 0;
    if (playType === 'online') return cp === mySlot;
    return false;
  }

  function endThrow(netOverride = null) {
    if (netOverride && netOverride.pins) {
      pins.forEach((p, idx) => {
        if (netOverride.pins[idx]) {
          p.down = netOverride.pins[idx].down;
          p.gone = netOverride.pins[idx].gone;
        }
      });
      gutter = !!netOverride.gutter;
    } else if (playType === 'online' && isMyNetTurn()) {
      netSend({ type: 'throw_res', gutter, pins: pins.map(p => ({ down: p.down, gone: p.gone })) });
    }

    const dn = pins.filter(p => p.down && !p.gone);
    const n = dn.length;
    const standing = pins.filter(p => !p.down && !p.gone);
    const left = standing.length;
    const pl = PL[cp];
    if (!pl) return;

    // Mode DEFIS
    if (IS_CHALLENGE) {
      challengeThrowsLeft--;
      const ch = CHALLENGES[activeChallengeIdx];
      if (left === 0) {
        challengeSuccess = true;
        const starsEarned = challengeThrowsLeft >= 1 ? 3 : 2;
        const prevStars = stats.challenges[ch.id] || 0;
        if (starsEarned > prevStars) stats.challenges[ch.id] = starsEarned;
        const clearedCount = Object.keys(stats.challenges).length;
        if (clearedCount >= 3) unlockAchievement('challenger');
        if (clearedCount >= CHALLENGES.length) unlockAchievement('challenge_master');
        saveStats();
        say('DEFI REUSSI !', '#0f8', 110, ch.name);
        shake = 18; flash = 0.35; flashCol = '#00ff88';
        AUDIO.arp([523.25, 659.25, 783.99, 1046.5, 1318.5], 55, 'triangle', 0.08);
        burst(240, 240, 22, '#0f8', 6);
        st = 'challenge_over';
        overAt = tk;
        if (ball) ball.x = -100;
        return;
      } else if (challengeThrowsLeft <= 0) {
        challengeSuccess = false;
        say('DEFI ECHOUE', '#f35', 100, ch.name);
        AUDIO.tone(140, 0.35, 'sawtooth', 0.08, -70);
        st = 'challenge_over';
        overAt = tk;
        if (ball) ball.x = -100;
        return;
      } else {
        say(n + ' / ' + sb, '#0ff', 60, left + ' RESTANTES');
        triggerSweeper(false);
        if (ball) ball.x = -100;
        st = 'between';
        wait = 84;
        return;
      }
    }

    // Quille d'or abattue ?
    const hitGolden = dn.some(p => p.golden);
    if (hitGolden && !FIN) {
      const gPts = isFeverActive() ? 200 : 100;
      pl.bonus += gPts;
      stats.goldenPins = (stats.goldenPins || 0) + 1;
      unlockAchievement('golden_hunter');
      AUDIO.goldenPin();
      pop(240, 245, '+' + gPts + ' OR!', '#ffd700');
      burst(240, 260, 18, '#ffd700', 5.5);
    }

    // Power-up SCORE x2
    if (activePowerup === 'double' && n > 0 && !FIN) {
      pl.bonus += n * 10;
      pop(240, 265, 'x2 +' + (n * 10), '#ffdd00');
    }

    pl.rolls.push(n);
    fr.push(n);

    let done = false, reset = false;
    if (FIN && fi === NF - 1) {
      const t = fr.length, a = fr[0];
      if (t === 1) { reset = a === 10; done = false; }
      else if (t === 2) {
        if (a === 10) { reset = fr[1] === 10; done = false; }
        else if (a + fr[1] === 10) { reset = true; done = false; }
        else done = true;
      } else done = true;
    } else {
      done = left === 0 || fr.length === 2;
    }

    const isFirstBallOfRack = fr.length === 1 || (FIN && fi === NF - 1 && (
      (fr.length === 2 && fr[0] === 10) ||
      (fr.length === 3 && (fr[1] === 10 || (fr[0] !== 10 && fr[0] + fr[1] === 10)))
    ));
    const isStrike = isFirstBallOfRack && sb === 10 && n === 10;
    const isSpare = !isStrike && left === 0 && n > 0;
    const countForCareer = isHumanMeTurn();

    if (isStrike) {
      pl.strikes++;
      pl.streak++;
      if (pl.streak > pl.bestStreak) pl.bestStreak = pl.streak;
      if (countForCareer) {
        stats.strikes++;
        if (pl.streak > stats.maxStreak) stats.maxStreak = pl.streak;
        unlockAchievement('first_strike');
        if (pl.streak >= 3) unlockAchievement('turkey');
        if (lastThrowWasPerfect) unlockAchievement('perfect_power');
        if (ball && ball.bumperHits > 0) unlockAchievement('ricochet_pro');
      }

      const streakNames = ['', 'STRIKE !!!', 'DOUBLE STRIKE !!', 'TURKEY !!!', 'FOUR BAGGER !!', 'MEGA STREAK !!'];
      const title = streakNames[Math.min(pl.streak, streakNames.length - 1)];
      let sub = '';
      if (!FIN && pl.streak > 1) {
        const comboBonus = (pl.streak - 1) * 50 * (pl.streak >= 2 ? 2 : 1);
        pl.bonus += comboBonus;
        sub = pl.streak === 2 ? 'FEVER MODE x2 !' : 'SERIE x' + pl.streak + ' (+' + comboBonus + ')';
      } else if (ball && ball.bumperHits > 0 && !FIN) {
        const bBonus = ball.bumperHits * 30;
        pl.bonus += bBonus;
        sub = 'RICOCHET +' + bBonus;
      }

      say(title, '#ff0', 115, sub);
      shake = 22; flash = 0.38; flashCol = pl.streak >= 2 ? '#ffaa00' : '#ff00ff';
      spawnShockwave(240, 240, '#ff00ff', 130);
      haptic([40, 30, 60]);
      AUDIO.arp([523.25, 659.25, 783.99, 1046.5, 1318.5], 55, 'sawtooth', 0.075);
      for (let i = 0; i < 4; i++) {
        setTimeout(() => burst(80 + Math.random() * 320, 150 + Math.random() * 230, 18, ['#f0f', '#0ff', '#ff0', '#0f8'][i % 4], 6), i * 110);
      }
    } else if (isSpare) {
      pl.spares++;
      pl.streak = 0;
      if (countForCareer) {
        stats.spares++;
        if (stats.spares >= 10) unlockAchievement('spare_king');
        if (wasSplitBeforeThrow) unlockAchievement('split_breaker');
      }
      if (wasSplitBeforeThrow) {
        if (!FIN) pl.bonus += 75;
        say('SPLIT REUSSI !', '#ff8800', 110, !FIN ? '+75 PTS BONUS' : 'BELLE RECUPERATION');
        shake = 16; flash = 0.34; flashCol = '#ff8800';
        spawnShockwave(240, 240, '#ff8800', 115);
        AUDIO.arp([523.25, 659.25, 783.99, 1174.66], 60, 'triangle', 0.08);
        burst(240, 240, 24, '#ff8800', 6);
      } else {
        say('SPARE !', '#0ff', 95, 'BELLE RECUPERATION');
        shake = 10; flash = 0.26; flashCol = '#00ffff';
        AUDIO.arp([440, 554.37, 659.25, 880], 65, 'square', 0.07);
        burst(240, 250, 20, '#0ff', 5);
      }
      haptic([25, 30, 35]);
    } else {
      if (done) { pl.streak = 0; pl.opens++; }
      if (n === 0) {
        say(gutter ? 'GOUTTIERE...' : 'RATE...', '#f35', 75, gutter ? 'GARDE LE CENTRE !' : '');
        AUDIO.tone(140, 0.38, 'sawtooth', 0.08, -85);
        haptic(45);
      } else if (!done && checkSplit(standing)) {
        const is710 = standing.length === 2 && standing.some(p => p.id === 7) && standing.some(p => p.id === 10);
        say(is710 ? 'SPLIT 7-10 !' : 'SPLIT !', '#ff6600', 85, n + ' • ' + left + ' LEFT');
        AUDIO.arp([330, 293.66, 261.63], 70, 'triangle', 0.06);
      } else {
        say(n + ' / 10', '#fff', 55, left > 0 && !done ? left + ' UP' : '');
        AUDIO.tone(480 + n * 42, 0.12);
      }
    }

    if (n > 0) pop(240, 295, '+' + n, isStrike ? '#ff0' : '#0ff');

    if (countForCareer) {
      const curTot = total(pl);
      if (curTot >= 200) unlockAchievement('score_200');
      if (!FIN && np === 1 && curTot > stats.best) {
        stats.best = curTot;
        submitLeaderboardScore(0, curTot, pl.strikes);
      }
    }
    saveStats();

    const oldL = level;
    let shouldResetRack = false;
    if (done) {
      fr = [];
      cp++;
      if (cp >= np) { cp = 0; fi++; }
      turnChg = playType === 'local' && np > 1;
      shouldResetRack = true;
      level = FIN ? 1 : 1 + Math.floor(fi / 2);
      setBumpers();
      if (level > oldL) {
        setTimeout(() => {
          if (st !== 'menu' && st !== 'over') {
            say('NIVEAU ' + level + ' !', '#f0f', 95, 'OBSTACLES & VITESSE +');
            AUDIO.arp([392, 493.88, 587.33, 783.99], 85, 'triangle', 0.075);
          }
        }, 750);
      }
    } else if (reset) {
      shouldResetRack = true;
    }

    triggerSweeper(shouldResetRack);
    if (ball) ball.x = -100;
    st = 'between';
    wait = 92;
  }

  function ballPins() {
    if (!ball || !ball.rolling || gutter) return;
    const ballMass = activePowerup === 'mega' ? 4.8 : 3.1;
    for (let i = 0; i < pins.length; i++) {
      const p = pins[i];
      if (p.gone) continue;
      const o = { x: p.x, y: p.y, r: PR, vx: p.vx, vy: p.vy };
      const v = collide(ball, o, ballMass, 1, 0.56);
      if (v) {
        p.x = o.x; p.y = o.y;
        const latBoost = clamp(ball.spin * 0.45, -0.45, 0.45);
        p.vx = o.vx * 0.86 + latBoost * v * 0.35;
        p.vy = o.vy * 0.92;
        ball.vx *= 0.94; ball.vy *= 0.95;

        if (v > 0.35) {
          p.imp += v * (activePowerup === 'mega' ? 1.15 : 0.85);
          p.wob = Math.min(3.5, Math.max(p.wob, v / 3.2));
          if (!p.hit) {
            p.hit = true;
            burst(p.x, p.y, 6, p.golden ? '#ffd700' : '#fff', 3.4);
            AUDIO.pinHit(v);
            // Slow-mo cinématique sur impact puissant de la quille 1 (poche 1-3) !
            if (p.id === 1 && !ball.slowMoTriggered && v > 8.5 && playType !== 'online') {
              ball.slowMoTriggered = true;
              slowMoT = 18;
              AUDIO.strikeImpact();
              spawnShockwave(p.x, p.y, currentTheme().accent, 80);
            }
          }
          shake = Math.max(shake, Math.min(8, v * 0.95));
        }
      }
    }
  }

  function ballBumpers() {
    if (!ball || !ball.rolling || gutter) return;
    for (let i = 0; i < bumpers.length; i++) {
      const b = bumpers[i];
      if (b.hitCd > 0) b.hitCd--;
      const bo = { x: b.x, y: b.y, r: b.r, vx: 0, vy: 0 };
      const v = collide(ball, bo, 1, 100, 0.92);
      if (v > 0 && b.hitCd === 0) {
        b.hitCd = 14;
        ball.bumperHits++;
        if (ball.vy > -4.5) ball.vy = -6.5;
        burst(b.x, b.y, 12, '#f0f', 4.5);
        spawnShockwave(b.x, b.y, '#ff00ff', 48);
        pop(b.x, b.y - 10, '+30', '#f0f');
        if (!FIN && !IS_CHALLENGE && PL[cp]) PL[cp].bonus += 30;
        AUDIO.tone(880, 0.12, 'sawtooth', 0.07, 220);
        haptic(18);
        shake = Math.max(shake, 6);
      }
    }
  }

  function ballPowerupOrb() {
    if (!laneOrb || laneOrb.collected || !ball || !ball.rolling || gutter) return;
    const d = Math.hypot(ball.x - laneOrb.x, ball.y - laneOrb.y);
    if (d < ball.r + laneOrb.r + 6) {
      laneOrb.collected = true;
      activePowerup = laneOrb.type;
      if (activePowerup === 'mega') ball.r = BR * 1.45;
      stats.powerups = (stats.powerups || 0) + 1;
      if (stats.powerups >= 5) unlockAchievement('power_user');
      saveStats();
      AUDIO.powerup();
      haptic([15, 25, 20]);
      burst(laneOrb.x, laneOrb.y, 16, laneOrb.def.col, 5);
      spawnShockwave(laneOrb.x, laneOrb.y, laneOrb.def.col, 65);
      pop(laneOrb.x, laneOrb.y - 12, laneOrb.def.name, laneOrb.def.col);
      say(laneOrb.def.name, laneOrb.def.col, 70, laneOrb.def.desc);
    }
  }

  function pinPhysics() {
    const live = [];
    for (let i = 0; i < pins.length; i++) if (!pins[i].gone) live.push(pins[i]);
    for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) {
        const a = live[i], b = live[j];
        const A = { x: a.x, y: a.y, r: PR, vx: a.vx, vy: a.vy };
        const B = { x: b.x, y: b.y, r: PR, vx: b.vx, vy: b.vy };
        const v = collide(A, B, 1, 1, 0.64);
        if (v) {
          a.x = A.x; a.y = A.y; a.vx = A.vx; a.vy = A.vy;
          b.x = B.x; b.y = B.y; b.vx = B.vx; b.vy = B.vy;
          if (v > 0.35) {
            a.imp += v * 0.78; b.imp += v * 0.78;
            a.wob = Math.max(a.wob, Math.min(3.5, v / 3.2));
            b.wob = Math.max(b.wob, Math.min(3.5, v / 3.2));
          }
          if (v > 1.8) AUDIO.pinHit(v * 0.6);
        }
      }
    }
    for (let i = 0; i < live.length; i++) {
      const p = live[i];
      p.x += p.vx / 3;
      p.y += p.vy / 3;
      if (p.x < 64) { p.x = 64; p.vx = Math.abs(p.vx) * 0.4; }
      if (p.x > 416) { p.x = 416; p.vx = -Math.abs(p.vx) * 0.4; }
      if (p.y < 46) { p.y = 46; p.vy = Math.abs(p.vy) * 0.4; }
      if (!p.down && (p.imp > 4.65 || Math.hypot(p.x - p.ox, p.y - p.oy) > 19.5)) {
        p.down = true;
        p.dir = p.vx < 0 ? -1 : 1;
        burst(p.x, p.y, 7, p.golden ? '#ffd700' : '#ff0', 3.2);
      }
      if (p.down) p.ang += (p.dir * 1.55 - p.ang) * 0.045;
      else p.wob *= 0.975;
    }
  }

  function update() {
    tk++;

    // Mise à jour toast succès
    if (!activeAchToast && achQueue.length > 0) {
      activeAchToast = { def: achQueue.shift(), t: 0, dur: 190 };
    }
    if (activeAchToast) {
      activeAchToast.t++;
      if (activeAchToast.t >= activeAchToast.dur) activeAchToast = null;
    }

    // Pluie néon (thèmes Tokyo & Matrix)
    const thId = currentTheme().id;
    if (thId === 'matrix' || thId === 'tokyo') {
      for (let i = 0; i < RAIN_DROPS.length; i++) {
        const d = RAIN_DROPS[i];
        d.y += d.vy;
        if (d.y > H) { d.y = -20; d.x = Math.random() * W; }
      }
    }

    if (ballMenuOpen && !ballDragActive && Math.abs(ballScrollVel) > 0.15) {
      ballScrollPx = clamp(ballScrollPx + ballScrollVel, 0, lastDropdownMetrics.maxScroll);
      ballScrollVel *= 0.88;
      if (ballScrollPx <= 0 || ballScrollPx >= lastDropdownMetrics.maxScroll) ballScrollVel = 0;
    }

    if (paused) {
      AUDIO.updateRoll(false, false, 0, false);
      return;
    }

    // Slow-mo cinématique : on exécute la physique 1 tick sur 3 pendant slowMoT
    if (slowMoT > 0) {
      slowMoT--;
      if (slowMoT % 3 !== 0) {
        updateVisualEffectsOnly();
        return;
      }
    }

    for (let i = 0; i < bumpers.length; i++) {
      const b = bumpers[i];
      b.x = b.cx + Math.sin((tk / 60) * b.sp + b.ph) * b.amp;
    }

    updateVisualEffectsOnly();

    if (sweeper.active) {
      sweeper.t++;
      const half = sweeper.dur / 2;
      if (sweeper.t >= half && !sweeper.cleared) {
        sweeper.cleared = true;
        for (let i = 0; i < pins.length; i++) if (pins[i].down) pins[i].gone = true;
        if (sweeper.resetRack) rack();
      }
      if (sweeper.t >= sweeper.dur) sweeper.active = false;
    }

    if (st === 'aim' && ball) {
      if (isBotTurn() && botPlan) {
        botPlan.timer++;
        if (botPlan.phase === 'move') {
          px += (botPlan.targetPx - px) * 0.14;
          ball.x = px;
          aimPh += 0.045 * spd();
          aimA = Math.sin(aimPh) * 0.42;
          if (Math.abs(px - botPlan.targetPx) < 1.5 && botPlan.timer > 32) {
            px = botPlan.targetPx; ball.x = px; botPlan.phase = 'angle';
          }
        } else if (botPlan.phase === 'angle') {
          aimPh += 0.045 * spd();
          aimA = Math.sin(aimPh) * 0.42;
          if (Math.abs(aimA - botPlan.targetAng) < 0.035 || botPlan.timer > 110) {
            aimA = botPlan.targetAng; aimLock = 1; powPh = 0;
            AUDIO.tone(660, 0.08, 'square', 0.07);
            botPlan.phase = 'power';
          }
        } else if (botPlan.phase === 'power') {
          powPh += 0.072 * spd();
          power = (Math.sin(powPh - 1.57) + 1) / 2;
          if (Math.abs(power - botPlan.targetPow) < 0.045 || botPlan.timer > 185) {
            power = botPlan.targetPow;
            launch();
          }
        }
        if (playType === 'online' && netRole === 'host' && tk % 3 === 0) {
          netSend({ type: 'aim', px, aimLock, aimA, power, skin: netSkinForTurn() });
        }
      } else if (canLocalControl()) {
        if (aimLock === 0) {
          if (keys.ArrowLeft || keys.a || keys.A) px -= 4.2;
          if (keys.ArrowRight || keys.d || keys.D) px += 4.2;
          px = clamp(px, LL + BR + 4, LR - BR - 4);
          ball.x = px;
          aimPh += 0.045 * spd();
          aimA = Math.sin(aimPh) * 0.42;
        } else {
          powPh += 0.072 * spd();
          power = (Math.sin(powPh - 1.57) + 1) / 2;
        }
        if (playType === 'online' && tk % 3 === 0) {
          netSend({ type: 'aim', px, aimLock, aimA, power, skin: netSkinForTurn() });
        }
      }
    }

    if (st === 'roll' && ball) {
      settleT++;
      let steer = 0;
      if (isBotTurn() && botPlan) {
        steer = clamp((botPlan.targetSpin - ball.spin) * 2.5, -1, 1);
      } else if (canLocalControl()) {
        const kb = (keys.ArrowRight || keys.d || keys.D ? 1 : 0) - (keys.ArrowLeft || keys.a || keys.A ? 1 : 0);
        steer = kb || (steerOn ? clamp((ptrX - ball.x) / 85, -1, 1) : 0);
      }

      if (ball.rolling && !gutter) {
        if ((ball.y > 290 && canLocalControl()) || isBotTurn()) {
          ball.spin = clamp(ball.spin + steer * 0.026, -1, 1);
        }
        ball.vx += ball.spin * (ball.y > 470 ? 0.007 : 0.085);

        // Power-up AIMANT : légère attraction vers le centre de masse des quilles restantes
        if (activePowerup === 'magnet' && ball.y < 520 && ball.y > 220) {
          const up = pins.filter(p => !p.gone && !p.down);
          if (up.length > 0) {
            const tx = up.reduce((acc, p) => acc + p.x, 0) / up.length;
            ball.vx += clamp((tx - ball.x) * 0.0028, -0.22, 0.22);
          }
        }
        ball.rot += Math.hypot(ball.vx, ball.vy) * 0.045;
      }

      if (playType === 'online' && isMyNetTurn()) {
        netSyncTimer++;
        if (netSyncTimer % 2 === 0) {
          netSend({ type: 'roll_sync', bx: ball.x, by: ball.y, vx: ball.vx, vy: ball.vy, spin: ball.spin });
        }
      }

      const railsOn = activePowerup === 'rails' || (IS_CHALLENGE && CHALLENGES[activeChallengeIdx].rails);

      for (let s = 0; s < 3; s++) {
        if (ball.rolling) {
          ball.x += ball.vx / 3;
          ball.y += ball.vy / 3;

          if (!gutter && (ball.x < LL || ball.x > LR)) {
            if (railsOn) {
              ball.x = ball.x < LL ? LL + 2 : LR - 2;
              ball.vx = -ball.vx * 0.85;
              ball.spin *= -0.5;
              AUDIO.railBounce();
              burst(ball.x, ball.y, 8, '#00ff88', 3.5);
              shake = Math.max(shake, 4);
            } else {
              gutter = true;
              AUDIO.tone(110, 0.32, 'sawtooth', 0.075, -45);
            }
          }
          if (gutter) {
            const tx = ball.x < 240 ? LL - 17 : LR + 17;
            ball.x += ((tx - ball.x) * 0.22) / 3;
            ball.vx = 0;
            if (ball.vy > -5.5) ball.vy = -5.5;
          }
          ballPowerupOrb();
          ballBumpers();
          ballPins();
        }
        pinPhysics();
      }

      for (let i = 0; i < pins.length; i++) {
        const p = pins[i];
        const k = p.down ? 0.955 : 0.98;
        p.vx *= k; p.vy *= k; p.imp *= 0.985;
      }

      ball.vx *= 0.9975;
      ball.vy *= 0.9975;
      const sp = Math.hypot(ball.vx, ball.vy);
      if (ball.rolling && (ball.y < 28 || sp < 0.4)) {
        ball.rolling = false;
        ball.x = -100;
        ball.vx = ball.vy = 0;
      }

      const calm = pins.every(p => p.gone || Math.hypot(p.vx, p.vy) < 0.15);
      if (!ball.rolling && calm) calmT++;
      else calmT = 0;

      if (playType === 'online' && !isMyNetTurn()) {
        if (settleT > 760) endThrow();
      } else if (calmT > 24 || settleT > 700) {
        endThrow();
      }
    }

    if (st === 'between') {
      wait--;
      if (wait <= 0) {
        if (FIN && fi >= NF) {
          stats.games++;
          if (np === 1) submitLeaderboardScore(mode, total(PL[0]), PL[0].strikes);
          else if (playType === 'bot' && PL[0]) {
            submitLeaderboardScore(mode, total(PL[0]), PL[0].strikes);
            if (botDiff === 2 && total(PL[0]) > total(PL[1])) unlockAchievement('bot_slayer');
          } else if (playType === 'online' && PL[mySlot]) {
            submitLeaderboardScore(mode, total(PL[mySlot]), PL[mySlot].strikes);
          }
          saveStats();
          st = 'over';
          overAt = tk;
          AUDIO.arp([523.25, 659.25, 783.99, 1046.5], 105, 'triangle', 0.08);
        } else if (turnChg) {
          turnChg = false;
          st = 'pass';
          AUDIO.tone(440, 0.15, 'triangle', 0.07);
        } else {
          newThrow();
        }
      }
    }

    const spNow = ball && ball.rolling ? Math.hypot(ball.vx, ball.vy) : 0;
    AUDIO.updateRoll(st === 'roll' && ball && ball.rolling, gutter, spNow, isFeverActive());
  }

  function updateVisualEffectsOnly() {
    if (shake > 0) shake *= 0.9;
    if (flash > 0) flash = Math.max(0, flash - 0.025);
    if (msgT > 0) msgT--;
    if (copiedToast > 0) copiedToast--;

    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.x += p.vx; p.y += p.vy; p.vy += 0.06; p.l--;
      if (p.l <= 0) parts.splice(i, 1);
    }
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.l--;
      sw.r += (sw.maxR - sw.r) * 0.22;
      if (sw.l <= 0) shockwaves.splice(i, 1);
    }
    for (let i = texts.length - 1; i >= 0; i--) {
      const t = texts[i];
      t.y -= 0.75; t.l--;
      if (t.l <= 0) texts.splice(i, 1);
    }
    if (ball && ball.rolling) {
      const sk = getActiveBallSkin();
      const stepMod = isTouchDevice ? 3 : 2;
      if (tk % stepMod === 0) {
        const trailCol = gutter ? '#f35' : (isFeverActive() ? '#ffaa00' : (sk.id === 'prism' ? `hsl(${(tk * 5) % 360},100%,60%)` : sk.trail));
        trails.push({ x: ball.x, y: ball.y, r: ball.r, l: 12, c: trailCol });
        if (trails.length > (isTouchDevice ? 6 : 9)) trails.shift();
        const maxParts = isTouchDevice ? 55 : 110;
        if (parts.length < maxParts) {
          parts.push({
            x: ball.x + (Math.random() - 0.5) * 10,
            y: ball.y + 8,
            vx: (Math.random() - 0.5) * 0.9,
            vy: 0.6,
            l: isFeverActive() ? 20 : 14,
            c: trailCol,
            s: isFeverActive() ? 3.2 : 2.5
          });
        }
      }
    }
    for (let i = trails.length - 1; i >= 0; i--) {
      trails[i].l--;
      if (trails[i].l <= 0) trails.splice(i, 1);
    }
  }

  /* ==========================================================================
     8. RENDU OPTIMISE, ARENES NEON, HUD & MENUS
     ========================================================================== */
  const VS = 1.25, S0 = 1 / 2.2;
  function P(x, y) {
    const T = clamp((y - 40) / 700, 0, 1.05);
    const s = 1 / (1 + 1.2 * (1 - T));
    return [240 + (x - 240) * s * VS, 92 + 608 * (s - S0) / (1 - S0), s * VS];
  }

  function txt(s, x, y, size, col, al = 'center', glow = false, out = false) {
    s = tr(s);
    g.font = size + 'px ' + FONT;
    g.textAlign = al;
    if (out) {
      g.lineWidth = 5;
      g.strokeStyle = '#05010f';
      g.lineJoin = 'round';
      g.strokeText(s, x, y);
    }
    g.fillStyle = col;
    if (glow && !isTouchDevice) {
      g.shadowColor = col;
      g.shadowBlur = 10;
    }
    g.fillText(s, x, y);
    if (glow && !isTouchDevice) g.shadowBlur = 0;
  }

  function quad(ctx, a, fill) {
    ctx.beginPath();
    a.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function line(ctx, a, b, col, w, blur = 0) {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    if (blur && !isTouchDevice) {
      ctx.shadowColor = col;
      ctx.shadowBlur = blur;
    }
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
    if (blur && !isTouchDevice) ctx.shadowBlur = 0;
  }

  function btn(x, y, w, h, l, sel, fn, sz = 9, c = '#0ff', locked = false, noTapSelect = false) {
    l = tr(l);
    hits.push({ x, y, w, h, fn, noTapSelect });
    const hv = mx >= x && mx <= x + w && my >= y && my <= y + h;
    g.fillStyle = locked ? '#ffffff08' : (sel ? c : (hv ? '#ffffff2c' : '#ffffff12'));
    g.fillRect(x, y, w, h);
    g.strokeStyle = locked ? '#666' : c;
    g.lineWidth = hv || sel ? 2.5 : 1.5;
    g.strokeRect(x, y, w, h);
    if (l) {
      txt(l, x + w / 2, y + h / 2 + sz / 2 - 1, sz, locked ? '#777' : (sel ? '#05010f' : '#fff'), 'center', false);
    }
  }

  function buildStaticLaneCache() {
    const th = currentTheme();
    const off = document.createElement('canvas');
    off.width = Math.round(W * Q);
    off.height = Math.round(H * Q);
    const ctx = off.getContext('2d');
    ctx.setTransform(Q, 0, 0, Q, 0, 0);

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, th.bg[0]);
    bg.addColorStop(0.28, th.bg[1]);
    bg.addColorStop(0.55, th.bg[2]);
    bg.addColorStop(1, th.bg[3]);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Soleil rétro-néon
    const cx = 240, cy = 145, R = 68;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, Math.PI, 0);
    ctx.closePath();
    ctx.clip();
    const sunGr = ctx.createLinearGradient(0, cy - R, 0, cy);
    sunGr.addColorStop(0, th.sun[0]);
    sunGr.addColorStop(0.5, th.sun[1]);
    sunGr.addColorStop(1, th.sun[2]);
    ctx.fillStyle = sunGr;
    ctx.fillRect(cx - R, cy - R, R * 2, R);
    ctx.fillStyle = th.sunBand;
    for (let i = 0; i < 6; i++) {
      const y = cy - 6 - i * 10;
      ctx.fillRect(cx - R, y, R * 2, 1.5 + i * 0.45);
    }
    ctx.restore();

    // Montagnes / skyline
    ctx.strokeStyle = th.mountain;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 148); ctx.lineTo(45, 118); ctx.lineTo(95, 142); ctx.lineTo(140, 124); ctx.lineTo(175, 148);
    ctx.moveTo(305, 148); ctx.lineTo(345, 122); ctx.lineTo(395, 140); ctx.lineTo(440, 114); ctx.lineTo(480, 148);
    ctx.stroke();

    // Gouttières
    quad(ctx, [P(LL - 34, 40), P(LL, 40), P(LL, 740), P(LL - 34, 740)], '#04010d');
    quad(ctx, [P(LR, 40), P(LR + 34, 40), P(LR + 34, 740), P(LR, 740)], '#04010d');

    // Piste
    const gr = ctx.createLinearGradient(0, 92, 0, 700);
    gr.addColorStop(0, th.lane[0]);
    gr.addColorStop(0.45, th.lane[1]);
    gr.addColorStop(1, th.lane[2]);
    quad(ctx, [P(LL, 40), P(LR, 40), P(LR, 740), P(LL, 740)], gr);

    // Zone d'huile
    const oilGr = ctx.createLinearGradient(0, 260, 0, 740);
    oilGr.addColorStop(0, th.oil[0]);
    oilGr.addColorStop(0.5, th.oil[1]);
    oilGr.addColorStop(1, th.oil[2]);
    quad(ctx, [P(LL + 35, 470), P(LR - 35, 470), P(LR - 25, 740), P(LL + 25, 740)], oilGr);

    for (let i = 1; i < 6; i++) line(ctx, P(LL + i * 50, 40), P(LL + i * 50, 740), '#ffffff18', 1);

    // Flèches de visée
    ctx.fillStyle = th.arrow;
    for (let i = 0; i < 7; i++) {
      const [x, y, s] = P(LL + 37.5 * (i + 1), 470 + Math.abs(i - 3) * 16);
      const z = 7 * s;
      ctx.beginPath();
      ctx.moveTo(x, y - z * 1.7);
      ctx.lineTo(x - z, y + z * 0.5);
      ctx.lineTo(x + z, y + z * 0.5);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#fff9';
    [1, 2, 3, 4, 5].forEach(i => {
      const [x, y, s] = P(LL + i * 50, 590);
      ctx.beginPath();
      ctx.arc(x, y, 2.3 * s, 0, 7);
      ctx.fill();
    });

    line(ctx, P(LL, 40), P(LL, 740), th.rail, 4, 8);
    line(ctx, P(LR, 40), P(LR, 740), th.rail, 4, 8);
    line(ctx, P(LL, 690), P(LR, 690), th.foul, 4, 8);
    quad(ctx, [P(LL, 470), P(LR, 470), P(LR, 740), P(LL, 740)], '#ffffff09');

    const a = P(LL - 34, 40), b = P(LR + 34, 40);
    ctx.fillStyle = '#07021a';
    ctx.fillRect(a[0], 86, b[0] - a[0], a[1] - 86);
    ctx.strokeStyle = th.pitStroke;
    ctx.lineWidth = 2;
    ctx.strokeRect(a[0], 86, b[0] - a[0], a[1] - 86);

    staticLaneCanvas = off;
    staticLaneThemeId = th.id;
  }

  function drawLane() {
    const th = currentTheme();
    if (!staticLaneCanvas || staticLaneThemeId !== th.id) buildStaticLaneCache();
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(staticLaneCanvas, 0, 0);
    g.restore();

    for (let i = 0; i < STARS.length; i++) {
      const stStar = STARS[i];
      const a = 0.35 + 0.65 * Math.abs(Math.sin(tk * 0.04 + stStar.ph));
      g.fillStyle = `rgba(255, 255, 255, ${a.toFixed(2)})`;
      g.fillRect(stStar.x, stStar.y, stStar.s, stStar.s);
    }

    // Pluie néon ambiante (Matrix / Cyber Tokyo)
    if (th.id === 'matrix' || th.id === 'tokyo') {
      g.strokeStyle = th.id === 'matrix' ? 'rgba(0,255,102,0.18)' : 'rgba(0,240,255,0.16)';
      g.lineWidth = 1.2;
      for (let i = 0; i < RAIN_DROPS.length; i++) {
        const d = RAIN_DROPS[i];
        if (d.x > 85 && d.x < 395 && d.y > 160) continue; // ne gêne pas la lecture de la piste
        g.beginPath();
        g.moveTo(d.x, d.y);
        g.lineTo(d.x, d.y + d.len);
        g.stroke();
      }
    }

    // Rails anti-gouttière actifs OU Fever mode
    const railsOn = activePowerup === 'rails' || (IS_CHALLENGE && CHALLENGES[activeChallengeIdx] && CHALLENGES[activeChallengeIdx].rails);
    const fever = isFeverActive();
    if (railsOn) {
      line(g, P(LL, 40), P(LL, 740), '#00ff88', 6, 12);
      line(g, P(LR, 40), P(LR, 740), '#00ff88', 6, 12);
    } else if (fever) {
      const fCol = Math.floor(tk / 8) % 2 === 0 ? '#ffdd00' : '#ff00ff';
      line(g, P(LL, 40), P(LL, 740), fCol, 5, 12);
      line(g, P(LR, 40), P(LR, 740), fCol, 5, 12);
    }

    g.strokeStyle = gutter ? '#ff2244cc' : (fever ? '#ffaa00cc' : th.chevron);
    g.lineWidth = 2;
    for (let k = 0; k < 14; k++) {
      const y = 740 - ((k * 50 + tk * (fever ? 5.2 : 3.2)) % 700);
      if (y < 60) continue;
      [LL - 17, LR + 17].forEach(x => {
        const a = P(x - 9, y + 8), b = P(x, y), c = P(x + 9, y + 8);
        g.beginPath();
        g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]);
        g.stroke();
      });
    }

    for (let k = 0; k < 5; k++) {
      const y = 40 + ((tk * 2.4 + k * 140) % 700);
      line(g, P(LL, y), P(LR, y), '#ffffff0e', 2);
    }
  }

  function drawLaneOrb() {
    if (!laneOrb || laneOrb.collected) return;
    const bob = Math.sin(tk * 0.1 + laneOrb.ph) * 4;
    const [x, y, s] = P(laneOrb.x, laneOrb.y);
    const r = laneOrb.r * s;
    const col = laneOrb.def.col;

    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.beginPath();
    g.ellipse(x, y + r * 0.5, r * 1.1, r * 0.4, 0, 0, 7);
    g.fill();

    g.save();
    g.translate(x, y - r * 0.6 + bob);
    g.fillStyle = col + '33';
    g.beginPath();
    g.arc(0, 0, r * 1.35, 0, 7);
    g.fill();

    g.fillStyle = '#0b0428';
    g.strokeStyle = col;
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.fill();
    g.stroke();

    txt(laneOrb.def.icon, 0, 4 * s, Math.max(7, 9 * s), col, 'center', false);
    g.restore();
  }

  function drawSweeper() {
    if (!sweeper.active) return;
    const prog = Math.sin((sweeper.t / sweeper.dur) * Math.PI);
    const wy = 160 + prog * 135;
    const left = P(LL - 10, wy);
    const right = P(LR + 10, wy);
    const h = 16 * left[2];
    const th = currentTheme();
    g.fillStyle = '#120536';
    g.strokeStyle = th.accent;
    g.lineWidth = 2.5;
    g.fillRect(left[0], left[1] - h, right[0] - left[0], h);
    g.strokeRect(left[0], left[1] - h, right[0] - left[0], h);
    g.fillStyle = th.accent2;
    const seg = (right[0] - left[0]) / 8;
    for (let i = 0; i < 8; i += 2) g.fillRect(left[0] + i * seg + 4, left[1] - h + 3, seg - 8, h - 6);
  }

  function drawPin(p) {
    const [x0, y0, s] = P(p.x, p.y);
    const r = PR * s;

    g.fillStyle = p.golden ? 'rgba(255, 215, 0, 0.35)' : 'rgba(0, 0, 0, 0.5)';
    g.beginPath();
    g.ellipse(x0, y0 + r * 0.25, r * 1.2, r * 0.48, 0, 0, 7);
    g.fill();

    g.save();
    g.translate(x0, y0);
    g.rotate(p.down ? p.ang : Math.sin(tk * 0.6) * p.wob * 0.12);
    if (p.down) g.globalAlpha = 0.88;

    const h = r * 3.45;
    const gr = g.createLinearGradient(-r, 0, r, 0);
    if (p.golden) {
      gr.addColorStop(0, '#ffb700');
      gr.addColorStop(0.45, '#fff6a1');
      gr.addColorStop(1, '#c47a00');
    } else {
      gr.addColorStop(0, '#c8d6e5');
      gr.addColorStop(0.4, '#ffffff');
      gr.addColorStop(1, '#8395a7');
    }
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(0, -h * 0.34, r * 0.9, h * 0.34, 0, 0, 7);
    g.fill();
    g.beginPath();
    g.arc(0, -h * 0.84, r * 0.5, 0, 7);
    g.fill();

    g.fillStyle = p.golden ? '#ffffff' : '#ff1e56';
    g.beginPath();
    g.ellipse(0, -h * 0.66, r * 0.7, r * 0.2, 0, 0, 7);
    g.fill();
    g.beginPath();
    g.ellipse(0, -h * 0.58, r * 0.8, r * 0.14, 0, 0, 7);
    g.fill();
    g.restore();
  }

  function drawBumper(b) {
    const [x, y, s] = P(b.x, b.y);
    const r = b.r * s;
    const pulse = b.hitCd > 0 ? 1.25 : 1 + Math.sin(tk * 0.15) * 0.06;
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.beginPath();
    g.ellipse(x, y + r * 0.6, r * 1.15, r * 0.45, 0, 0, 7);
    g.fill();
    const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.5, 2, x, y - r * 0.3, r * 1.15 * pulse);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.35, b.hitCd > 0 ? '#ffff00' : '#ff44ff');
    gr.addColorStop(1, '#8800aa');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y - r * 0.3, r * pulse, 0, 7);
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = 1.5;
    g.stroke();
  }

  function getActiveBallSkin() {
    if (playType === 'online') {
      if (cp === mySlot) return SKINS[stats.skin] || SKINS[0];
      if (remoteSkin >= 0 && SKINS[remoteSkin]) return SKINS[remoteSkin];
      const entry = roomRoster[cp];
      if (entry && Number.isInteger(entry.skin) && SKINS[entry.skin]) return SKINS[entry.skin];
    }
    return SKINS[stats.skin] || SKINS[0];
  }

  function drawBall() {
    if (!ball || !isFinite(ball.x) || !isFinite(ball.y) || ball.x < 0) return;
    const sk = getActiveBallSkin();

    for (let i = 0; i < trails.length; i++) {
      const trItem = trails[i];
      const [tx, ty, ts] = P(trItem.x, trItem.y);
      const rad = trItem.r * ts * (trItem.l / 14) * 0.85;
      g.globalAlpha = (trItem.l / 14) * 0.34;
      g.fillStyle = trItem.c;
      g.beginPath();
      g.arc(tx, ty - rad * 0.3, rad, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;

    const [x, y, s] = P(ball.x, ball.y);
    const r = ball.r * s;

    g.fillStyle = sk.id === 'ylazia' ? 'rgba(95, 8, 120, 0.55)' : 'rgba(0, 0, 0, 0.55)';
    g.beginPath();
    g.ellipse(x, y + r * 0.7, r * 1.18, r * 0.46, 0, 0, 7);
    g.fill();

    // Halo power-up actif
    if (activePowerup) {
      const puDef = POWERUPS.find(p => p.id === activePowerup);
      if (puDef) {
        g.strokeStyle = puDef.col;
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(x, y - r * 0.3, r * 1.18 + Math.sin(tk * 0.2) * 2, 0, 7);
        g.stroke();
      }
    }

    BALLS.drawSkinPreview(g, sk, x, y - r * 0.3, r, false, ball.rot * 0.5 + ball.spin * 0.5, tk);
  }

  function drawAim() {
    if (!ball) return;
    const dx = Math.sin(aimA), dy = -Math.cos(aimA);
    const col = aimLock ? '#ff0' : '#0f8';
    const pts = [];
    g.fillStyle = col;
    for (let i = 1; i <= 14; i++) {
      const wy = ball.y + dy * i * 22;
      if (wy < 60) break;
      const [x, y, s] = P(ball.x + dx * i * 22, wy);
      pts.push([x, y - 4]);
      if (i < 14) {
        g.beginPath();
        g.arc(x, y - 4, Math.max(1.5, (3.6 - i * 0.1) * s * 1.1), 0, 7);
        g.fill();
      }
    }
    if (pts.length > 2) {
      const a = pts[pts.length - 2], b = pts[pts.length - 1];
      const an = Math.atan2(b[1] - a[1], b[0] - a[0]);
      g.save();
      g.translate(b[0], b[1]);
      g.rotate(an);
      g.beginPath();
      g.moveTo(10, 0); g.lineTo(-5, -7); g.lineTo(-5, 7);
      g.closePath();
      g.fill();
      g.restore();
    }
  }

  function drawPinRadar() {
    if (st !== 'aim' && st !== 'roll') return;
    const rx = 420, ry = 104, rw = 52, rh = 56;
    g.fillStyle = 'rgba(11, 4, 40, 0.82)';
    g.fillRect(rx, ry, rw, rh);
    g.strokeStyle = currentTheme().accent + '99';
    g.lineWidth = 1.5;
    g.strokeRect(rx, ry, rw, rh);
    for (let i = 0; i < pins.length; i++) {
      const p = pins[i];
      const pxR = rx + rw / 2 + (p.ox - 240) * 0.36;
      const pyR = ry + rh - 10 - (275 - p.oy) * 0.38;
      g.beginPath();
      g.arc(pxR, pyR, 3.2, 0, 7);
      g.fillStyle = (p.gone || p.down) ? '#ffffff22' : (p.golden ? '#ffd700' : (p.id === 1 ? '#ff0' : '#0ff'));
      g.fill();
    }

    // Badge Power-Up actif ou Vitesse KM/H à gauche
    if (st === 'roll' && lastSpeedKmh > 0) {
      g.fillStyle = 'rgba(11, 4, 40, 0.82)';
      g.fillRect(8, 104, 72, 26);
      g.strokeStyle = '#ff08';
      g.lineWidth = 1.5;
      g.strokeRect(8, 104, 72, 26);
      txt(lastSpeedKmh + ' KM/H', 44, 121, 6.8, '#ff0', 'center', false);
    }
    if (activePowerup) {
      const pu = POWERUPS.find(p => p.id === activePowerup);
      if (pu) {
        const py = st === 'roll' ? 136 : 104;
        g.fillStyle = 'rgba(11, 4, 40, 0.85)';
        g.fillRect(8, py, 78, 24);
        g.strokeStyle = pu.col;
        g.lineWidth = 1.5;
        g.strokeRect(8, py, 78, 24);
        txt(pu.short, 47, py + 16, 6.8, pu.col, 'center', false);
      }
    }
  }

  function playerLabel(idx, short = false) {
    if (playType === 'solo') return short ? 'SCORE' : 'SCORE FINAL';
    if (playType === 'bot') return idx === 0 ? (short ? 'TOI' : 'JOUEUR (TOI)') : (short ? 'BOT' : 'BOT ' + BOT_LEVELS[botDiff].n);
    if (playType === 'online') {
      const entry = roomRoster[idx];
      if (entry && entry.nick) return short ? entry.nick.slice(0, 6) : entry.nick;
      return short ? 'J' + (idx + 1) : 'JOUEUR ' + (idx + 1);
    }
    return short ? 'J' + (idx + 1) : 'JOUEUR ' + (idx + 1);
  }

  function drawFrameCells(c, idx, x, y, cw, rh) {
    const isFinalFrame = FIN && idx === NF - 1;
    const slots = isFinalFrame ? 3 : 2;
    const bw = Math.min(16, cw / (slots + 0.5));
    const mh = Math.round(rh * 0.4);
    const m = c ? c.m : [];

    for (let sIdx = 0; sIdx < slots; sIdx++) {
      const bx = x + cw - 3 - (slots - sIdx) * bw;
      g.strokeStyle = '#fff3';
      g.lineWidth = 1;
      g.strokeRect(bx, y + 3, bw, mh);
    }

    // Alignement bowling officiel : Throw 1 toujours à gauche (sauf Strike 'X' en frame normale -> droite)
    m.forEach((v, j) => {
      const slotPos = (!isFinalFrame && m.length === 1 && v === 'X') ? 1 : j;
      const bx = x + cw - 3 - (slots - slotPos) * bw;
      g.strokeStyle = '#fff6';
      g.lineWidth = 1;
      g.strokeRect(bx, y + 3, bw, mh);
      txt(v, bx + bw / 2, y + 3 + mh / 2 + 3.5, 7.5, v === 'X' ? '#f0f' : (v === '/' ? '#0ff' : '#fff'), 'center', false);
    });
  }

  function drawBoard() {
    if (IS_CHALLENGE) {
      const ch = CHALLENGES[activeChallengeIdx];
      g.fillStyle = '#0b0428';
      g.fillRect(0, 0, W, 90);
      txt(tr('DEFI #') + (activeChallengeIdx + 1) + ' • ' + tr(ch.name), W / 2, 28, 9.2, '#ff0', 'center', false);
      txt(ch.desc, W / 2, 52, 6.8, '#0ff', 'center', false);
      const leftPins = pins.filter(p => !p.gone && !p.down).length;
      txt('BALLS: ' + challengeThrowsLeft + '   •   PINS: ' + leftPins, W / 2, 76, 7.8, '#0f8', 'center', false);
      line(g, [0, 90], [W, 90], currentTheme().accent, 3, 6);
      return;
    }

    const V = FIN ? Math.min(NF, 5) : 5;
    const s0 = FIN ? (NF > 5 && fi >= 5 ? 5 : 0) : Math.max(0, fi - 4);
    const cw = (W - 76) / V;
    const boardH = np > 2 ? 96 : 90;

    g.fillStyle = '#0b0428';
    g.fillRect(0, 0, W, boardH);

    if (np > 2) {
      const tabW = (W - 12) / np;
      for (let i = 0; i < np; i++) {
        const plItem = PL[i] || PL[0];
        const on = i === cp;
        const col = PLAYER_COLORS[i % PLAYER_COLORS.length];
        const tx = 6 + i * tabW;
        g.fillStyle = on ? '#ffffff26' : '#ffffff08';
        g.fillRect(tx + 1, 4, tabW - 2, 24);
        g.strokeStyle = on ? '#ff0' : col + '77';
        g.lineWidth = on ? 2 : 1;
        g.strokeRect(tx + 1, 4, tabW - 2, 24);
        txt(playerLabel(i, true) + ':' + total(plItem), tx + tabW / 2, 20, 6.5, on ? '#ff0' : col, 'center', false);
      }

      const p = PL[cp] || PL[0];
      const a = calc(p);
      const col = PLAYER_COLORS[cp % PLAYER_COLORS.length];
      const y = 33, rh = 56;
      txt(playerLabel(cp, true), 6, y + 14, 7.5, '#ff0', 'left', false);
      txt(String(a.tot + p.bonus).padStart(5, '0'), 6, y + rh - 8, 9, '#fff', 'left', false);

      for (let k = 0; k < V; k++) {
        const idx = s0 + k;
        const x = 72 + k * cw;
        const c = a.fr[idx];
        const cur = idx === fi && st !== 'over';
        g.fillStyle = cur ? '#ffffff28' : '#ffffff0a';
        g.fillRect(x + 1, y, cw - 2, rh);
        g.strokeStyle = cur ? '#ff0' : col + '66';
        g.lineWidth = cur ? 2 : 1;
        g.strokeRect(x + 1, y, cw - 2, rh);
        txt(String(idx + 1), x + 4, y + 9, 6, '#fff6', 'left', false);
        drawFrameCells(c, idx, x, y, cw, rh);
        if (c && c.t !== null) txt(String(c.t), x + cw / 2, y + rh - 5, 9.5, '#ff0', 'center', false);
      }
      line(g, [0, boardH], [W, boardH], currentTheme().accent, 3, 6);
      return;
    }

    const rh = np > 1 ? 38 : 60;
    const y0 = np > 1 ? 5 : 14;
    PL.forEach((p, i) => {
      const y = y0 + i * (rh + 5);
      const a = calc(p);
      const on = i === cp;
      const col = i ? '#f0f' : '#0ff';
      txt(playerLabel(i, true), 6, y + 14, 7.5, on ? '#ff0' : col, 'left', false);
      txt(String(a.tot + p.bonus).padStart(5, '0'), 6, y + rh - 8, 9, '#fff', 'left', false);

      for (let k = 0; k < V; k++) {
        const idx = s0 + k;
        const x = 72 + k * cw;
        const c = a.fr[idx];
        const cur = on && idx === fi && st !== 'over';
        g.fillStyle = cur ? '#ffffff28' : '#ffffff0a';
        g.fillRect(x + 1, y, cw - 2, rh);
        g.strokeStyle = cur ? '#ff0' : col + '66';
        g.lineWidth = cur ? 2 : 1;
        g.strokeRect(x + 1, y, cw - 2, rh);
        txt(String(idx + 1), x + 4, y + 9, 6, '#fff6', 'left', false);
        drawFrameCells(c, idx, x, y, cw, rh);
        if (c && c.t !== null) txt(String(c.t), x + cw / 2, y + rh - 5, rh > 40 ? 10 : 8, '#ff0', 'center', false);
      }
    });
    line(g, [0, 90], [W, 90], currentTheme().accent, 3, 6);
  }

  function hud() {
    drawBoard();
    g.fillStyle = '#0b0428';
    g.fillRect(0, 706, W, 94);
    line(g, [0, 706], [W, 706], currentTheme().accent2, 3, 6);

    btn(8, 766, 72, 26, 'PAUSE', paused, togglePause, 7.2, '#f0f');
    btn(400, 766, 72, 26, AUDIO.mute ? 'MUET' : 'SON', false, () => {
      AUDIO.init();
      AUDIO.mute = !AUDIO.mute;
    }, 7.2, '#0ff');

    if (st === 'aim' || st === 'roll') {
      if (IS_CHALLENGE) {
        txt(tr('DEFI #') + (activeChallengeIdx + 1) + ' • ' + tr(CHALLENGES[activeChallengeIdx].name), W / 2, 754, 7.2, '#ff0', 'center', false);
      } else {
        const lvTxt = !FIN ? ' • LV ' + level + (isFeverActive() ? ' FEVER!' : '') : '';
        const who = np > 1 ? playerLabel(cp, true) + ' • ' : '';
        const curCol = isFeverActive() ? '#ffdd00' : (np > 1 ? PLAYER_COLORS[cp % PLAYER_COLORS.length] : '#0ff');
        txt(who + 'F' + (fi + 1) + (FIN ? '/' + NF : '') + ' • #' + (fr.length + 1) + lvTxt, W / 2, 754, 7.3, curCol, 'center', false);
      }
    }

    if (st === 'aim') {
      g.fillStyle = '#ffffff18';
      g.fillRect(40, 714, 400, 18);
      g.fillStyle = '#0f85';
      g.fillRect(40 + 400 * 0.86, 714, 400 * 0.12, 18);
      if (aimLock) {
        const pg = g.createLinearGradient(40, 0, 440, 0);
        pg.addColorStop(0, '#0ff'); pg.addColorStop(0.8, '#ff0'); pg.addColorStop(1, '#f24');
        g.fillStyle = pg;
        g.fillRect(40, 714, 400 * power, 18);
        g.fillStyle = '#fff';
        g.fillRect(40 + 400 * power - 2, 710, 4, 26);
      }
      g.strokeStyle = '#fff';
      g.lineWidth = 2;
      g.strokeRect(40, 714, 400, 18);

      if (isBotTurn()) {
        txt('TOUR DU BOT (' + playerLabel(cp, true) + ')...', W / 2, 775, 7.5, '#f0f');
        txt('ANALYSE DE LA PISTE EN COURS', W / 2, 792, 6.6, '#ff0');
      } else if (!isMyNetTurn()) {
        txt('TOUR DE ' + playerLabel(cp, false) + '...', W / 2, 775, 7.5, '#f0f');
        txt('OBSERVE SON LANCER EN DIRECT', W / 2, 792, 6.6, '#0ff');
      } else {
        txt(aimLock ? 'CLIC / TAP : LANCER' : 'GLISSE : POSITION • TAP : ANGLE', W / 2, 775, 6.8, '#fff');
        txt(aimLock ? 'VISE LA ZONE VERTE !' : 'OU SWIPE VERS LE HAUT POUR TIRER', W / 2, 792, 6.4, '#ff0');
      }
    } else if (st === 'roll' && ball) {
      g.fillStyle = '#ffffff18';
      g.fillRect(120, 716, 240, 14);
      const mid = 240, spW = ball.spin * 118;
      g.fillStyle = ball.spin < 0 ? '#0ff' : '#f0f';
      g.fillRect(spW < 0 ? mid + spW : mid, 716, Math.abs(spW), 14);
      g.strokeStyle = '#fff8';
      g.lineWidth = 1.5;
      g.strokeRect(120, 716, 240, 14);
      g.fillStyle = '#fff';
      g.fillRect(mid - 1, 713, 2, 20);
      if (isBotTurn()) txt('LANCER DU BOT EN COURS...', W / 2, 778, 7.5, '#f0f');
      else if (!isMyNetTurn()) txt('LANCER DE ' + playerLabel(cp, false) + '...', W / 2, 778, 7.5, '#f0f');
      else txt(gutter ? 'GOUTTIERE...' : 'EFFET EN VOL : < > OU GLISSE', W / 2, 778, 7.2, gutter ? '#f35' : '#0ff');
    } else if (st === 'between') {
      txt('PREPARE TOI...', W / 2, 778, 8, '#fff8');
    }
  }

  function overlay(a = 0.88) {
    g.fillStyle = `rgba(5, 1, 15, ${a})`;
    g.fillRect(0, 0, W, H);
  }

  function openOnlineLobby() {
    ballMenuOpen = false;
    st = 'online';
    onlineSub = 'lobby';
    lobbyScroll = 0;
    netStatus = 'CHOISIS UN SALON OU CREE LE TIEN';
    nickInputEl.value = stats.nick ? myNick : '';
    nickInputEl.style.display = 'block';
    sendPresencePing();
    syncFirebaseLobby();
  }

  function drawPauseOverlay() {
    hits = [];
    overlay(0.84);
    const bx = 54, by = 155, bw = W - 108, bh = 490;
    g.fillStyle = '#0c0429';
    g.fillRect(bx, by, bw, bh);
    g.strokeStyle = '#f0f';
    g.lineWidth = 3;
    g.strokeRect(bx, by, bw, bh);

    txt('PAUSE', W / 2, by + 48, 22, '#0ff', 'center', true);

    btn(84, by + 76, 312, 44, 'REPRENDRE', true, () => { paused = false; AUDIO.tone(620, 0.06); }, 10, '#0f8');
    btn(84, by + 132, 312, 38, 'RECOMMENCER', false, () => {
      paused = false;
      if (IS_CHALLENGE) startChallenge(activeChallengeIdx);
      else startGame();
    }, 8.5, '#0ff');

    btn(84, by + 188, 150, 34, AUDIO.musicOn ? 'MUSIQUE : ON' : 'MUSIQUE : OFF', AUDIO.musicOn, () => {
      AUDIO.init(); AUDIO.musicOn = !AUDIO.musicOn; AUDIO.tone(520, 0.05);
    }, 6.8, '#ff0');
    btn(246, by + 188, 150, 34, AUDIO.sfxOn ? 'EFFETS : ON' : 'EFFETS : OFF', AUDIO.sfxOn, () => {
      AUDIO.init(); AUDIO.sfxOn = !AUDIO.sfxOn; AUDIO.tone(520, 0.05);
    }, 6.8, '#0ff');

    btn(84, by + 234, 312, 34, stats.crt ? 'CRT : ON' : 'CRT : OFF', stats.crt, () => {
      stats.crt = !stats.crt; applyThemeAndCrt(); saveStats(); AUDIO.tone(520, 0.05);
    }, 7.2, '#f0f');

    btn(84, by + 280, 312, 34, 'ARENE : ' + currentTheme().name, false, () => {
      stats.theme = (stats.theme + 1) % THEMES.length;
      applyThemeAndCrt(); saveStats(); AUDIO.tone(600, 0.06);
    }, 7, currentTheme().accent);

    btn(84, by + 332, 312, 34, 'LANGUE : ' + LANG_TAG[LANG], false, cycleLang, 7.2, '#0f8');

    btn(84, by + 412, 312, 44, 'MENU PRINCIPAL', false, returnToMenuFromGame, 9, '#f35');
  }

  function drawSettings() {
    overlay(0.92);
    txt('PARAMETRES', W / 2, 74, 20, '#0ff', 'center', true);
    txt('AUDIO, ARENE & AFFICHAGE', W / 2, 102, 7.2, '#f0f', 'center', false);

    btn(50, 146, 380, 46, AUDIO.musicOn ? 'MUSIQUE : ON' : 'MUSIQUE : OFF', AUDIO.musicOn, () => {
      AUDIO.init(); AUDIO.musicOn = !AUDIO.musicOn; AUDIO.tone(540, 0.06);
    }, 9, '#ff0');

    btn(50, 206, 380, 46, AUDIO.sfxOn ? 'EFFETS : ON' : 'EFFETS : OFF', AUDIO.sfxOn, () => {
      AUDIO.init(); AUDIO.sfxOn = !AUDIO.sfxOn; AUDIO.tone(540, 0.06);
    }, 9, '#0ff');

    btn(50, 266, 380, 46, stats.crt ? 'CRT : ON' : 'CRT : OFF', stats.crt, () => {
      stats.crt = !stats.crt; applyThemeAndCrt(); saveStats(); AUDIO.tone(540, 0.06);
    }, 9, '#f0f');

    txt('ARENE NEON', W / 2, 352, 8.5, '#0f8', 'center', false);
    THEMES.forEach((th, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      btn(40 + col * 206, 368 + row * 56, 194, 46, th.name, stats.theme === i, () => {
        stats.theme = i; applyThemeAndCrt(); saveStats(); AUDIO.tone(620, 0.06);
      }, 7.2, th.accent);
    });

    btn(50, 504, 380, 42, 'MENTIONS LEGALES', false, () => {
      closeNetwork(); window.location.href = 'mentions-legales.html';
    }, 8, '#ff0');

    btn(50, 558, 380, 42, 'SITES PARTENAIRES', false, () => {
      closeNetwork(); window.location.href = 'sites-partenaires.html';
    }, 8, '#0f8');

    btn(110, 668, 260, 46, 'RETOUR MENU', true, () => { st = 'menu'; AUDIO.tone(440, 0.06); }, 10, '#0ff');
  }

  function drawChallengesMenu() {
    overlay(0.92);
    const cleared = Object.keys(stats.challenges).length;
    txt('DEFIS ARCADE', W / 2, 62, 18, '#ff0', 'center', true);
    txt(cleared + ' / ' + CHALLENGES.length + ' COMPLETE', W / 2, 88, 8, '#0f8', 'center', false);

    const perPage = 6;
    const maxPage = Math.ceil(CHALLENGES.length / perPage) - 1;
    challengeScroll = clamp(challengeScroll, 0, maxPage);
    const startIdx = challengeScroll * perPage;

    for (let k = 0; k < perPage; k++) {
      const idx = startIdx + k;
      if (idx >= CHALLENGES.length) break;
      const ch = CHALLENGES[idx];
      const stars = stats.challenges[ch.id] || 0;
      const ry = 114 + k * 78;
      g.fillStyle = stars > 0 ? 'rgba(0, 255, 136, 0.12)' : '#140842';
      g.fillRect(28, ry, W - 56, 68);
      g.strokeStyle = stars > 0 ? '#0f8' : '#0ff8';
      g.lineWidth = 1.5;
      g.strokeRect(28, ry, W - 56, 68);

      txt('#' + (idx + 1) + ' ' + tr(ch.name), 42, ry + 24, 8.2, stars > 0 ? '#0f8' : '#fff', 'left', false);
      txt(ch.desc, 42, ry + 48, 6, '#ff0', 'left', false);
      if (stars > 0) txt('*'.repeat(stars), W - 122, ry + 24, 10, '#ffdd00', 'right', false);

      btn(W - 116, ry + 16, 78, 36, 'JOUER', false, () => startChallenge(idx), 7.5, stars > 0 ? '#0f8' : '#0ff');
    }

    btn(28, 600, 120, 36, '< PREV', challengeScroll > 0, () => {
      challengeScroll = Math.max(0, challengeScroll - 1); AUDIO.tone(500, 0.05);
    }, 7.5, '#ff0');
    txt((challengeScroll + 1) + ' / ' + (maxPage + 1), W / 2, 623, 8, '#fff', 'center', false);
    btn(W - 148, 600, 120, 36, 'NEXT >', challengeScroll < maxPage, () => {
      challengeScroll = Math.min(maxPage, challengeScroll + 1); AUDIO.tone(500, 0.05);
    }, 7.5, '#ff0');

    btn(110, 668, 260, 46, 'RETOUR MENU', true, () => { st = 'menu'; AUDIO.tone(440, 0.06); }, 10, '#f0f');
  }

  function drawChallengeOver() {
    hits = [];
    overlay(0.9);
    const ch = CHALLENGES[activeChallengeIdx];
    txt(challengeSuccess ? 'DEFI REUSSI !' : 'DEFI ECHOUE', W / 2, 165, 22, challengeSuccess ? '#0f8' : '#f35', 'center', true);
    txt('#' + (activeChallengeIdx + 1) + ' ' + tr(ch.name), W / 2, 215, 11, '#ff0', 'center', false);
    txt(ch.desc, W / 2, 248, 7.2, '#fff', 'center', false);

    if (challengeSuccess && activeChallengeIdx + 1 < CHALLENGES.length) {
      btn(80, 340, 320, 50, 'DEFI SUIVANT', true, () => startChallenge(activeChallengeIdx + 1), 11, '#0f8');
    }
    btn(80, 408, 320, 46, 'REESSAYER', !challengeSuccess, () => startChallenge(activeChallengeIdx), 10, '#0ff');
    btn(80, 470, 320, 44, 'LISTE DES DEFIS', false, () => { st = 'challenges'; AUDIO.tone(480, 0.06); }, 9, '#ff0');
    btn(80, 530, 320, 44, 'MENU PRINCIPAL', false, () => { IS_CHALLENGE = false; st = 'menu'; AUDIO.tone(440, 0.06); }, 9, '#f0f');
  }

  function drawBallDropdown() {
    hits = []; // Bloque tout clic sur le menu principal derrière la fenêtre
    overlay(0.66);
    let boxX, boxY, boxW, boxH, itemH, itemGap, cols, ballR, nameSize, badgeSize, modeTag;
    if (deviceKind === 'mobile') {
      boxX = 16; boxY = 165; boxW = W - 32; boxH = 535; cols = 1; itemH = 62; itemGap = 8; ballR = 19; nameSize = 8.2; badgeSize = 7; modeTag = 'MOBILE • GLISSE POUR SCROLLER';
    } else if (deviceKind === 'pc') {
      boxX = 18; boxY = 175; boxW = W - 36; boxH = 510; cols = 2; itemH = 58; itemGap = 8; ballR = 16; nameSize = 6.6; badgeSize = 6.2; modeTag = 'PC • MOLETTE / CLIC';
    } else {
      boxX = 24; boxY = 172; boxW = W - 48; boxH = 515; cols = 1; itemH = 58; itemGap = 8; ballR = 17; nameSize = 7.6; badgeSize = 6.8; modeTag = 'ECRAN LARGE • SCROLL FLUIDE';
    }

    g.fillStyle = '#0c0429';
    g.fillRect(boxX, boxY, boxW, boxH);
    g.strokeStyle = '#0f8';
    g.lineWidth = 3;
    g.strokeRect(boxX, boxY, boxW, boxH);

    g.fillStyle = '#18084d';
    g.fillRect(boxX + 3, boxY + 3, boxW - 6, 48);
    txt('BOULES (' + SKINS.length + ') • STRIKES: ' + stats.strikes, boxX + 14, boxY + 22, 7.2, '#0f8', 'left', false);
    txt(modeTag, boxX + 14, boxY + 40, 5.6, '#ff0', 'left', false);

    const listTop = boxY + 58;
    const listH = boxH - 68;
    const rowsTotal = Math.ceil(SKINS.length / cols);
    const contentH = rowsTotal * (itemH + itemGap) - itemGap;
    const maxScroll = Math.max(0, contentH - listH);

    ballScrollPx = clamp(ballScrollPx, 0, maxScroll);
    lastDropdownMetrics = { boxX, boxY, boxW, boxH, listTop, listH, maxScroll };

    g.save();
    g.beginPath();
    g.rect(boxX + 4, listTop, boxW - 18, listH);
    g.clip();

    const innerW = boxW - 24;
    const colW = cols > 1 ? Math.floor((innerW - itemGap * (cols - 1)) / cols) : innerW;

    for (let i = 0; i < SKINS.length; i++) {
      const sk = SKINS[i];
      const unlocked = isSkinUnlocked(sk);
      const sel = stats.skin === i;
      const rIdx = Math.floor(i / cols);
      const cIdx = i % cols;
      const ix = boxX + 8 + cIdx * (colW + itemGap);
      const iy = listTop + rIdx * (itemH + itemGap) - ballScrollPx;
      if (iy + itemH < listTop - 10 || iy > listTop + listH + 10) continue;

      const hitTop = Math.max(iy, listTop);
      const hitBot = Math.min(iy + itemH, listTop + listH);
      const onSelectBall = () => {
        if (ballDragMoved || ballScrollLocked) return;
        if (unlocked) {
          stats.skin = i;
          saveStats();
          ballMenuOpen = false;
          ballMenuCloseUntil = performance.now() + 280;
          AUDIO.tone(660, 0.08);
          haptic(12);
        } else {
          AUDIO.tone(160, 0.15, 'sawtooth');
        }
      };

      // Dessin visuel de la carte (sans pousser de hitbox non clippée)
      const hv = mx >= ix && mx <= ix + colW && my >= hitTop && my <= hitBot;
      g.fillStyle = !unlocked ? '#ffffff08' : (sel ? sk.glow : (hv ? '#ffffff2c' : '#ffffff12'));
      g.fillRect(ix, iy, colW, itemH);
      g.strokeStyle = !unlocked ? '#666' : sk.glow;
      g.lineWidth = hv || sel ? 2.5 : 1.5;
      g.strokeRect(ix, iy, colW, itemH);

      if (hitBot > hitTop) {
        hits.push({ x: ix, y: hitTop, w: colW, h: hitBot - hitTop, fn: onSelectBall, noTapSelect: true });
      }

      const previewX = ix + 10 + ballR;
      const previewY = iy + itemH / 2;
      BALLS.drawSkinPreview(g, sk, previewX, previewY, ballR, !unlocked, sel ? Math.sin(tk * 0.06) * 0.15 : 0, tk);

      const textX = ix + 18 + ballR * 2;
      if (cols === 1) {
        txt(sk.name, textX, iy + itemH * 0.40, nameSize, sel ? '#05010f' : (unlocked ? '#fff' : '#888'), 'left', false);
        const subTxt = sel ? 'BOULE SELECTIONNEE' : (unlocked ? 'TAP POUR EQUIPER' : `${stats.strikes}/${sk.req} STRIKES`);
        txt(subTxt, textX, iy + itemH * 0.72, badgeSize, sel ? '#05010f' : (unlocked ? '#0f8' : '#f55'), 'left', false);
      } else {
        const shortName = sk.name.length > 11 ? sk.label || sk.name.slice(0, 10) : sk.name;
        txt(shortName, textX, iy + 22, nameSize, sel ? '#05010f' : (unlocked ? '#fff' : '#888'), 'left', false);
        const rightTxt = sel ? 'ACTIVE' : (unlocked ? 'DISPO' : `${stats.strikes}/${sk.req}X`);
        txt(rightTxt, textX, iy + 41, badgeSize, sel ? '#05010f' : (unlocked ? '#0f8' : '#f55'), 'left', false);
      }
    }
    g.restore();

    // Bouton fermer X dessiné/enregistré en dernier pour priorité maximale
    btn(boxX + boxW - 44, boxY + 10, 34, 30, 'X', false, () => {
      ballMenuOpen = false;
      ballMenuCloseUntil = performance.now() + 260;
      AUDIO.tone(440, 0.05);
    }, 9, '#f35');

    if (maxScroll > 0) {
      const trackX = boxX + boxW - 11, trackY = listTop + 2, trackH = listH - 4;
      g.fillStyle = '#ffffff18';
      g.fillRect(trackX, trackY, 5, trackH);
      const thumbH = Math.max(28, (listH / contentH) * trackH);
      const thumbY = trackY + (ballScrollPx / maxScroll) * (trackH - thumbH);
      g.fillStyle = '#0f8';
      g.fillRect(trackX, thumbY, 5, thumbH);
    }
  }

  function drawMenu() {
    overlay(0.84);
    const th = currentTheme();
    const pulse = 0.5 + 0.5 * Math.sin(tk * 0.12);
    const activeRoomsCount = getActivePublicRooms().length;

    g.fillStyle = 'rgba(0, 255, 136, 0.12)';
    g.fillRect(24, 12, 386, 22);
    g.strokeStyle = '#0f88';
    g.lineWidth = 1.5;
    g.strokeRect(24, 12, 386, 22);
    g.fillStyle = `rgba(0, 255, 136, ${(0.5 + pulse * 0.5).toFixed(2)})`;
    g.beginPath();
    g.arc(38, 23, 4.5, 0, 7);
    g.fill();

    const onlineLabel = LANG === 'en'
      ? (activeRoomsCount > 0 ? `${onlineCount} ONLINE • ${activeRoomsCount} ROOM${activeRoomsCount > 1 ? 'S' : ''}` : `${onlineCount} PLAYER${onlineCount > 1 ? 'S' : ''} ONLINE`)
      : LANG === 'es'
        ? (activeRoomsCount > 0 ? `${onlineCount} EN LINEA • ${activeRoomsCount} SALA${activeRoomsCount > 1 ? 'S' : ''}` : `${onlineCount} EN LINEA`)
        : (activeRoomsCount > 0 ? `${onlineCount} EN LIGNE • ${activeRoomsCount} SALON${activeRoomsCount > 1 ? 'S' : ''}` : `${onlineCount} ${onlineCount > 1 ? 'JOUEURS EN LIGNE' : 'JOUEUR EN LIGNE'}`);
    txt(onlineLabel, 224, 27, 6.6, '#0f8', 'center', false);
    btn(418, 12, 42, 22, LANG_TAG[LANG], false, cycleLang, 7, '#f0f');

    const y = Math.sin(tk / 20) * 3.5;
    txt('NOL', W / 2, 86 + y, 48, th.accent, 'center', true);
    txt('BOWLING', W / 2, 138 + y, 40, th.accent2, 'center', true);
    txt('ARCADE 2.0 • ' + th.name, W / 2, 162, 7.2, '#ff0', 'center', false);

    // 4 modes (grille 2x2 ou 4 colonnes compactes)
    txt('MODE DE JEU', W / 2, 188, 7.2, mrow === 0 ? '#ff0' : '#0ff', 'center', false);
    MODES.forEach((m, i) => {
      btn(18 + i * 112, 196, 106, 30, m.n, mode === i, () => {
        mode = i; mrow = 0; AUDIO.tone(520, 0.06);
      }, 6.6, i === 3 ? '#ff0' : '#0ff');
    });
    txt(MODES[mode].d, W / 2, 240, 6.2, '#fffb', 'center', false);

    // Adversaire (caché/info si mode DEFIS)
    if (mode === 3) {
      const cleared = Object.keys(stats.challenges).length;
      txt(`DEFIS ARCADE : ${cleared}/${CHALLENGES.length}`, W / 2, 286, 8, '#0f8', 'center', false);
      txt('SPLITS • BUMPERS • POWER-UPS', W / 2, 312, 6.6, '#ff0', 'center', false);
    } else {
      txt('ADVERSAIRE', W / 2, 266, 7.2, mrow === 1 ? '#ff0' : '#f0f', 'center', false);
      const P_TYPES = [['SOLO', 'solo'], ['VS BOT', 'bot'], ['LOCAL', 'local'], ['EN LIGNE', 'online']];
      P_TYPES.forEach(([label, val], i) => {
        btn(18 + i * 112, 274, 106, 30, label, playType === val, () => {
          playType = val;
          if (val === 'solo') np = 1;
          else if (val === 'bot') np = 2;
          else if (val === 'local') np = localPlayers;
          else np = onlineCapacity;
          mrow = 1;
          AUDIO.tone(520, 0.06);
        }, 6.8, val === 'online' ? '#0f8' : '#f0f');
      });

      if (playType === 'bot') {
        BOT_LEVELS.forEach((b, i) => {
          btn(24 + i * 148, 314, 136, 26, b.n, botDiff === i, () => { botDiff = i; AUDIO.tone(600, 0.06); }, 7, '#ff0');
        });
        txt(BOT_LEVELS[botDiff].desc, W / 2, 358, 6, '#ff0', 'center', false);
      } else if (playType === 'local') {
        [2, 3, 4].forEach((cnt, i) => {
          btn(54 + i * 126, 314, 118, 26, cnt + ' JOUEURS', localPlayers === cnt, () => {
            localPlayers = cnt; np = cnt; AUDIO.tone(600, 0.06);
          }, 6.8, '#ff0');
        });
        txt('TOUR A TOUR SUR LE MEME ECRAN (' + localPlayers + ')', W / 2, 358, 6, '#fffb', 'center', false);
      } else if (playType === 'online') {
        txt('SALONS PUBLICS OU PRIVES • 1 A 4 JOUEURS', W / 2, 332, 6.2, '#0f8', 'center', false);
        txt('REJOINS UN SALON DISPO OU CREE LE TIEN', W / 2, 352, 6, '#fffb', 'center', false);
      } else {
        txt('POCHE 1-3 + EFFET POUR UN VRAI STRIKE', W / 2, 338, 6.3, '#fffb', 'center', false);
      }
    }

    // Sélecteur de boule
    const activeSkin = SKINS[stats.skin] || SKINS[0];
    const selBtnX = 40, selBtnY = 378, selBtnW = W - 80, selBtnH = 52;
    btn(selBtnX, selBtnY, selBtnW, selBtnH, '', ballMenuOpen, () => {
      ballMenuOpen = !ballMenuOpen;
      if (ballMenuOpen) {
        ballScrollVel = 0; ballScrollLocked = false;
        ballScrollPx = Math.max(0, stats.skin * 52 - 90);
      }
      AUDIO.tone(580, 0.06);
    }, 8, activeSkin.glow || '#0f8');

    BALLS.drawSkinPreview(g, activeSkin, selBtnX + 28, selBtnY + selBtnH / 2, 15, false, Math.sin(tk * 0.05) * 0.12, tk);
    txt('SELECTIONNER BOULE', selBtnX + 56, selBtnY + 20, 7.6, ballMenuOpen ? '#05010f' : '#0f8', 'left', false);
    txt(activeSkin.name + (ballMenuOpen ? ' ▲' : ' ▼'), selBtnX + 56, selBtnY + 39, 6.6, ballMenuOpen ? '#05010f' : '#fff', 'left', false);

    // Bouton principal JOUER / DEFIS / SALONS
    const mainLabel = mode === 3 ? 'CHOISIR UN DEFI' : (playType === 'online' ? 'SALONS EN LIGNE' : 'JOUER');
    btn(60, 444, 360, 46, mainLabel, !ballMenuOpen && Math.floor(tk / 28) % 2 === 0, () => {
      if (mode === 3) { st = 'challenges'; AUDIO.tone(600, 0.06); }
      else if (playType === 'online') openOnlineLobby();
      else startGame();
    }, 10.5, '#0f8');

    // Rangée 1 secondaire : RECORDS + OPTIONS
    btn(60, 502, 174, 36, 'RECORDS', false, () => {
      ballMenuOpen = false; st = 'stats'; statsTab = 'world';
      lbModeFilter = Math.min(2, mode);
      syncGlobalLeaderboards(true);
      AUDIO.tone(580, 0.07);
    }, 7.8, '#0ff');
    btn(246, 502, 174, 36, 'OPTIONS', false, () => {
      ballMenuOpen = false; st = 'settings'; AUDIO.tone(580, 0.07);
    }, 7.8, '#f0f');

    // Rangée 2 rapide : ARENE + SON
    btn(60, 548, 224, 32, 'ARENE : ' + th.name, false, () => {
      stats.theme = (stats.theme + 1) % THEMES.length;
      applyThemeAndCrt(); saveStats(); AUDIO.tone(600, 0.06);
    }, 6.4, th.accent);
    btn(294, 548, 126, 32, AUDIO.mute ? 'SON : OFF' : 'SON : ON', false, () => {
      AUDIO.init(); AUDIO.mute = !AUDIO.mute;
    }, 6.8, '#ff0');

    // Rangée 3 : Mentions légales + Partenaires (côte à côte proprement)
    btn(60, 590, 174, 30, 'MENTIONS LEGALES', false, () => {
      closeNetwork(); window.location.href = 'mentions-legales.html';
    }, 6, '#ff0');
    btn(246, 590, 174, 30, 'SITES PARTENAIRES', false, () => {
      closeNetwork(); window.location.href = 'sites-partenaires.html';
    }, 6, '#0f8');

    [
      '1. PLACE LA BOULE • 2. BLOQUE L ANGLE',
      '3. VISE LE VERT • 4. EFFET EN VOL < >'
    ].forEach((s, i) => txt(s, W / 2, 680 + i * 19, 6.4, '#fff9', 'center', false));

    const achDone = Object.keys(stats.achievements).length;
    txt('RECORD INFINI : ' + String(stats.best).padStart(5, '0') + `  •  ${achDone}/${ACHIEVEMENTS.length}*`, W / 2, 766, 7.6, '#ff0', 'center', false);

    if (ballMenuOpen) drawBallDropdown();
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    } else {
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
    }
    copiedToast = 110;
    AUDIO.tone(880, 0.1, 'triangle', 0.07);
    haptic(15);
  }

  function drawOnline() {
    overlay(0.93);
    txt('MULTIJOUEUR EN LIGNE', W / 2, 70, 16.5, '#0f8', 'center', true);
    const activeTxt = LANG === 'en' ? `${onlineCount} ONLINE` : LANG === 'es' ? `${onlineCount} EN LINEA` : `${onlineCount} EN LIGNE`;
    txt(activeTxt, W / 2, 96, 7.2, '#0ff', 'center', false);
    txt('TON PSEUDO :', W / 2, 134, 7.5, '#f0f', 'center', false);

    if (onlineSub === 'lobby') {
      const mIdx = Math.min(2, mode);
      txt('CREER UN SALON (' + tr(MODES[mIdx].n) + ') :', W / 2, 224, 7, '#ff0', 'center', false);
      [1, 2, 3, 4].forEach((cnt, i) => {
        btn(24 + i * 110, 236, 102, 34, cnt === 1 ? '1 JOUEUR' : cnt + ' J.', onlineCapacity === cnt, () => {
          onlineCapacity = cnt; AUDIO.tone(540, 0.06);
        }, 7, '#ff0');
      });

      const createLabel = onlineCapacity === 1 ? 'LANCER SOLO EN LIGNE' : `CREER SALON (${onlineCapacity} J.)`;
      btn(40, 280, 400, 44, createLabel, true, hostRoom, 9.5, '#0ff');

      g.fillStyle = '#ffffff0a';
      g.fillRect(24, 342, W - 48, 250);
      g.strokeStyle = '#0f86';
      g.lineWidth = 1.5;
      g.strokeRect(24, 342, W - 48, 250);

      const rooms = getActivePublicRooms();
      const maxScroll = Math.max(0, rooms.length - 3);
      if (lobbyScroll > maxScroll) lobbyScroll = maxScroll;
      txt(`SALONS DISPO (${rooms.length})`, 144, 364, 7.2, '#0f8', 'center', false);
      btn(W - 134, 348, 102, 26, 'ACTUALISER', false, () => {
        sendPresencePing(); syncFirebaseLobby(); AUDIO.tone(520, 0.05);
      }, 6.2, '#0ff');

      if (rooms.length === 0) {
        txt('AUCUN SALON PUBLIC POUR L INSTANT', W / 2, 445, 6.8, '#fff8', 'center', false);
        txt('CREE UN SALON CI-DESSUS POUR ETRE', W / 2, 470, 6.2, '#0ff9', 'center', false);
        txt('VISIBLE PAR LES AUTRES JOUEURS !', W / 2, 488, 6.2, '#0ff9', 'center', false);
      } else {
        rooms.slice(lobbyScroll, lobbyScroll + 3).forEach((r, idx) => {
          const ry = 380 + idx * 66;
          const mName = MODES[r.mode] ? tr(MODES[r.mode].n) : tr('INFINI');
          g.fillStyle = '#140842';
          g.fillRect(36, ry, W - 72, 56);
          g.strokeStyle = '#f0f8';
          g.lineWidth = 1.5;
          g.strokeRect(36, ry, W - 72, 56);
          txt(r.host || 'HOTE', 48, ry + 22, 8.5, '#fff', 'left', false);
          txt(`${mName} • ${r.count}/${r.max}`, 48, ry + 42, 6.5, '#ff0', 'left', false);
          btn(W - 154, ry + 10, 108, 36, 'REJOINDRE', false, () => {
            nickInputEl.style.display = 'none';
            connectToRoomCode(r.code);
          }, 7, '#0f8');
        });
      }
      btn(40, 606, 400, 40, 'REJOINDRE AVEC UN CODE', false, openJoinRoom, 8.2, '#f0f');
    } else if (onlineSub === 'hosting') {
      txt(`SALON ${roomRoster.length}/${onlineCapacity} • ${tr(MODES[Math.min(2, mode)].n)}`, W / 2, 226, 8.2, '#ff0', 'center', false);
      for (let i = 0; i < onlineCapacity; i++) {
        const sy = 244 + i * 44;
        const p = roomRoster[i];
        const col = PLAYER_COLORS[i % PLAYER_COLORS.length];
        g.fillStyle = p ? '#140842' : '#ffffff08';
        g.fillRect(50, sy, W - 100, 36);
        g.strokeStyle = p ? col : '#ffffff33';
        g.lineWidth = 1.5;
        g.strokeRect(50, sy, W - 100, 36);
        txt('J' + (i + 1), 64, sy + 23, 8, col, 'left', false);
        if (p) {
          txt(p.nick + (i === 0 ? ' (HOST)' : ''), 105, sy + 23, 7.6, '#fff', 'left', false);
          txt('PRET', W - 64, sy + 23, 7, '#0f8', 'right', false);
        } else {
          txt('EN ATTENTE...', 105, sy + 23, 7.2, '#fff6', 'left', false);
        }
      }
      const codeY = 250 + onlineCapacity * 44;
      txt('CODE SALON : ' + (roomCode || '....'), W / 2, codeY + 14, 11, '#0ff', 'center', false);
      btn(110, codeY + 26, 260, 34, copiedToast > 0 ? 'CODE COPIE !' : 'COPIER LE CODE', false, () => copyText(roomCode), 8, '#0f8');
      if (roomRoster.length >= 2 && roomRoster.length < onlineCapacity) {
        btn(70, codeY + 70, 340, 42, 'LANCER MAINTENANT', true, launchOnlineMatch, 9.2, '#ff0');
      } else {
        txt('DEMARRAGE AUTO DES QUE COMPLET !', W / 2, codeY + 86, 6.6, '#0f8', 'center', false);
      }
    } else if (onlineSub === 'joining') {
      txt('SAISIS LE CODE DU SALON :', W / 2, 315, 9, '#fff', 'center', false);
      btn(110, 425, 260, 48, 'CONNECTER', true, joinRoomSubmit, 11.5, '#0f8');
      txt(netStatus, W / 2, 505, 7.8, '#ff0', 'center', false);
    }

    btn(110, 668, 260, 44, 'RETOUR MENU', false, () => { closeNetwork(); st = 'menu'; AUDIO.tone(440, 0.06); }, 10, '#f0f');
  }

  function drawStats() {
    overlay(0.93);
    txt('CLASSEMENT EN LIGNE', W / 2, 54, 15.5, '#0ff', 'center', true);
    txt('TOP 10 MONDIAL & CARRIERE', W / 2, 78, 7.2, '#f0f', 'center', false);

    // 3 onglets : TOP 10 | STATS | SUCCES
    btn(24, 94, 138, 32, 'TOP 10', statsTab === 'world', () => {
      statsTab = 'world'; syncGlobalLeaderboards(true); AUDIO.tone(560, 0.06);
    }, 7.2, '#ff0');
    btn(171, 94, 138, 32, 'STATS', statsTab === 'local', () => {
      statsTab = 'local'; AUDIO.tone(560, 0.06);
    }, 7.2, '#0ff');
    const achCount = Object.keys(stats.achievements).length;
    btn(318, 94, 138, 32, `${tr('SUCCES')} ${achCount}/${ACHIEVEMENTS.length}`, statsTab === 'trophies', () => {
      statsTab = 'trophies'; AUDIO.tone(560, 0.06);
    }, 6.2, '#0f8');

    if (statsTab === 'world') {
      [0, 1, 2].forEach(i => {
        btn(34 + i * 140, 138, 132, 28, MODES[i].n, lbModeFilter === i, () => {
          lbModeFilter = i; syncGlobalLeaderboards(true); AUDIO.tone(520, 0.05);
        }, 7, '#0f8');
      });

      const list = globalLeaderboards[lbModeFilter] || [];
      g.fillStyle = '#0c0429';
      g.fillRect(28, 176, W - 56, 476);
      g.strokeStyle = '#0ff8';
      g.lineWidth = 1.5;
      g.strokeRect(28, 176, W - 56, 476);

      if (list.length === 0) {
        txt(lbLoading ? 'CHARGEMENT DU TOP 10...' : 'AUCUN RECORD EN LIGNE', W / 2, 395, 8.2, '#fff8', 'center', false);
        txt('SOIS LE PREMIER DU TOP 10 !', W / 2, 424, 7.2, '#0f8', 'center', false);
      } else {
        const rankColors = ['#ff0', '#e0e0e0', '#ff9f43'];
        list.forEach((entry, idx) => {
          const ry = 186 + idx * 45;
          const isMe = fbAuth.uid && entry.uid === fbAuth.uid;
          const rCol = idx < 3 ? rankColors[idx] : '#0ff';
          g.fillStyle = isMe ? 'rgba(0, 255, 136, 0.16)' : (idx % 2 === 0 ? '#ffffff0b' : '#ffffff05');
          g.fillRect(36, ry, W - 72, 39);
          if (isMe) { g.strokeStyle = '#0f8'; g.lineWidth = 1.5; g.strokeRect(36, ry, W - 72, 39); }
          txt('#' + (idx + 1), 46, ry + 25, 8.5, rCol, 'left', false);
          const sk = SKINS[entry.skin] || SKINS[0];
          BALLS.drawSkinPreview(g, sk, 94, ry + 19.5, 11, false, 0, tk);
          txt(entry.nick, 114, ry + 24, 8, isMe ? '#0f8' : '#fff', 'left', false);
          if (entry.strikes > 0) txt(entry.strikes + 'X', 268, ry + 24, 6.8, '#f0f', 'left', false);
          txt(String(entry.score).padStart(5, '0'), W - 46, ry + 25, 9.5, idx === 0 ? '#ff0' : '#0ff', 'right', false);
        });
      }

      btn(34, 668, 128, 44, 'ACTUALISER', false, () => { syncGlobalLeaderboards(true); AUDIO.tone(620, 0.06); }, 7, '#0f8');
      btn(174, 668, 272, 44, 'RETOUR MENU', true, () => { st = 'menu'; AUDIO.tone(440, 0.06); }, 10, '#0ff');
      return;
    }

    if (statsTab === 'trophies') {
      const perPage = 6;
      const maxPage = Math.ceil(ACHIEVEMENTS.length / perPage) - 1;
      trophiesScroll = clamp(trophiesScroll, 0, maxPage);
      const startIdx = trophiesScroll * perPage;
      for (let k = 0; k < perPage; k++) {
        const idx = startIdx + k;
        if (idx >= ACHIEVEMENTS.length) break;
        const a = ACHIEVEMENTS[idx];
        const unlocked = !!stats.achievements[a.id];
        const ry = 144 + k * 74;
        g.fillStyle = unlocked ? 'rgba(0, 255, 136, 0.12)' : '#ffffff08';
        g.fillRect(28, ry, W - 56, 64);
        g.strokeStyle = unlocked ? a.col : '#ffffff33';
        g.lineWidth = unlocked ? 2 : 1;
        g.strokeRect(28, ry, W - 56, 64);

        txt(unlocked ? '★' : '🔒', 50, ry + 39, 14, unlocked ? a.col : '#666', 'center', false);
        txt(a.name, 76, ry + 27, 8, unlocked ? a.col : '#888', 'left', false);
        txt(a.desc, 76, ry + 48, 6.1, unlocked ? '#fff' : '#666', 'left', false);
      }
      btn(28, 600, 120, 36, '< PREV', trophiesScroll > 0, () => { trophiesScroll = Math.max(0, trophiesScroll - 1); AUDIO.tone(500, 0.05); }, 7.5, '#ff0');
      txt((trophiesScroll + 1) + ' / ' + (maxPage + 1), W / 2, 623, 8, '#fff', 'center', false);
      btn(W - 148, 600, 120, 36, 'NEXT >', trophiesScroll < maxPage, () => { trophiesScroll = Math.min(maxPage, trophiesScroll + 1); AUDIO.tone(500, 0.05); }, 7.5, '#ff0');
      btn(110, 668, 260, 44, 'RETOUR MENU', true, () => { st = 'menu'; AUDIO.tone(440, 0.06); }, 10, '#0ff');
      return;
    }

    const rows = [
      ['RECORD MODE INFINI', String(stats.best).padStart(5, '0'), '#ff0'],
      ['TOTAL STRIKES (X)', String(stats.strikes), '#f0f'],
      ['TOTAL SPARES (/)', String(stats.spares), '#0ff'],
      ['MEILLEURE SERIE X', String(stats.maxStreak), '#0f8'],
      ['DEFIS REUSSIS', Object.keys(stats.challenges).length + '/' + CHALLENGES.length, '#ffaa00'],
      ['PARTIES TERMINEES', String(stats.games), '#fff']
    ];
    rows.forEach(([label, val, col], i) => {
      const y = 166 + i * 64;
      g.fillStyle = '#ffffff0d';
      g.fillRect(36, y - 22, W - 72, 46);
      g.strokeStyle = col + '66';
      g.lineWidth = 1.5;
      g.strokeRect(36, y - 22, W - 72, 46);
      txt(label, 50, y + 4, 7.6, '#ddd', 'left', false);
      txt(val, W - 50, y + 6, 12, col, 'right', false);
    });
    txt('DEBLOQUE DES BOULES EN FAISANT DES STRIKES !', W / 2, 568, 6.6, '#ff0', 'center', false);
    btn(110, 668, 260, 44, 'RETOUR MENU', true, () => { st = 'menu'; AUDIO.tone(440, 0.06); }, 10, '#0ff');
  }

  function drawOver() {
    hits = [];
    overlay(0.92);
    txt('FIN DE PARTIE', W / 2, 108, 22, '#f0f', 'center', true);

    const ranked = PL.map((p, i) => ({
      idx: i, label: playerLabel(i, false), score: total(p),
      strikes: p.strikes, spares: p.spares, bestStreak: p.bestStreak
    })).sort((a, b) => b.score - a.score);

    const topScore = ranked[0] ? ranked[0].score : 0;
    const isTie = ranked.length > 1 && ranked[0].score === ranked[1].score;

    if (np === 1) {
      const p = ranked[0];
      txt(String(p.score).padStart(5, '0'), W / 2, 200, 38, '#ff0', 'center', true);
      if (FIN) txt('MODE ' + tr(MODES[mode].n), W / 2, 232, 8.5, '#0ff', 'center', false);
      else if (p.score > 0 && p.score >= stats.best) txt('* NOUVEAU RECORD PERSONNEL ! *', W / 2, 234, 7.6, '#0f8', 'center', false);
      else txt('RECORD INFINI : ' + String(stats.best).padStart(5, '0'), W / 2, 234, 8.2, '#0ff', 'center', false);

      [['STRIKES (X)', p.strikes, '#f0f'], ['SPARES (/)', p.spares, '#0ff'], ['MEILLEURE SERIE', p.bestStreak, '#0f8']].forEach(([lbl, v, col], i) => {
        const y = 290 + i * 52;
        g.fillStyle = '#ffffff0d';
        g.fillRect(60, y - 22, W - 120, 38);
        g.strokeStyle = col + '66';
        g.lineWidth = 1.5;
        g.strokeRect(60, y - 22, W - 120, 38);
        txt(lbl, 76, y + 3, 7.8, '#ddd', 'left', false);
        txt(String(v), W - 76, y + 4, 11, col, 'right', false);
      });
    } else {
      txt(isTie ? 'EGALITE PARFAITE !' : tr(ranked[0].label) + ' GAGNE !', W / 2, 165, 12.5, '#ff0', 'center', true);
      ranked.forEach((r, rankIdx) => {
        const y = 205 + rankIdx * 64;
        const col = PLAYER_COLORS[r.idx % PLAYER_COLORS.length];
        const win = r.score === topScore;
        g.fillStyle = win ? 'rgba(255, 255, 0, 0.14)' : '#ffffff0a';
        g.fillRect(42, y, W - 84, 52);
        g.strokeStyle = win ? '#ff0' : col + '77';
        g.lineWidth = win ? 2.5 : 1.5;
        g.strokeRect(42, y, W - 84, 52);
        txt('#' + (rankIdx + 1) + ' ' + tr(r.label), 58, y + 22, 8, win ? '#ff0' : col, 'left', false);
        txt(r.strikes + 'X  ' + r.spares + '/', 58, y + 41, 7, '#fff9', 'left', false);
        txt(String(r.score).padStart(5, '0'), W - 58, y + 32, 13, '#fff', 'right', false);
      });
    }

    const shareStr = np === 1
      ? `NolBowling 2.0 (${tr(MODES[mode].n)}) : ${topScore} pts (${ranked[0].strikes}X)`
      : `NolBowling 2.0 : ${ranked.map(r => tr(r.label) + ' ' + r.score).join(' - ')}`;

    btn(90, 488, 300, 38, copiedToast > 0 ? 'SCORE COPIE !' : 'COPIER LE SCORE', false, () => copyText(shareStr), 8, '#0ff');
    btn(90, 540, 300, 48, 'REJOUER', true, () => startGame(), 12, '#0f8');
    btn(90, 600, 300, 40, 'RECORDS', false, () => {
      st = 'stats'; statsTab = 'world'; lbModeFilter = Math.min(2, mode);
      syncGlobalLeaderboards(true); AUDIO.tone(580, 0.07);
    }, 8.5, '#ff0');
    btn(90, 652, 300, 42, 'MENU PRINCIPAL', false, returnToMenuFromGame, 9, '#f0f');
  }

  function drawPass() {
    hits = [];
    overlay(0.9);
    const col = PLAYER_COLORS[cp % PLAYER_COLORS.length];
    txt('TOUR DE', W / 2, 260, 18, '#fff', 'center', false);
    txt(playerLabel(cp, false), W / 2, 325, 24, col, 'center', true);
    txt('PASSE L APPAREIL AU JOUEUR ' + (cp + 1), W / 2, 378, 8, '#ff0', 'center', false);
    btn(90, 440, 300, 54, 'A TOI DE JOUER !', true, () => newThrow(), 11, '#0f8');
  }

  function drawAchievementToast() {
    if (!activeAchToast) return;
    const { def, t, dur } = activeAchToast;
    let slide = 1;
    if (t < 18) slide = t / 18;
    else if (t > dur - 22) slide = (dur - t) / 22;
    const ty = 96 - (1 - slide) * 70;
    g.globalAlpha = clamp(slide * 1.15, 0, 1);
    g.fillStyle = 'rgba(12, 4, 41, 0.95)';
    g.fillRect(36, ty, W - 72, 54);
    g.strokeStyle = def.col;
    g.lineWidth = 2.5;
    g.strokeRect(36, ty, W - 72, 54);
    txt('★ ' + tr('SUCCES DEBLOQUE !'), W / 2, ty + 20, 7, '#ffdd00', 'center', false);
    txt(def.name, W / 2, ty + 40, 8.8, def.col, 'center', false);
    g.globalAlpha = 1;
  }

  function render() {
    hits = [];
    g.setTransform(Q, 0, 0, Q, 0, 0);
    if (shake > 0.3 && !paused) g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

    drawLane();
    drawLaneOrb();

    const ordered = [];
    for (let i = 0; i < pins.length; i++) if (!pins[i].gone) ordered.push({ t: 'p', y: pins[i].y, o: pins[i] });
    for (let i = 0; i < bumpers.length; i++) ordered.push({ t: 'b', y: bumpers[i].y, o: bumpers[i] });
    const inGame = !['menu', 'online', 'stats', 'challenges', 'settings'].includes(st);
    if (ball && ball.x >= 0 && inGame) ordered.push({ t: 'B', y: ball.y });
    ordered.sort((a, b) => a.y - b.y);

    for (let i = 0; i < ordered.length; i++) {
      const it = ordered[i];
      if (it.t === 'p') drawPin(it.o);
      else if (it.t === 'b') drawBumper(it.o);
      else drawBall();
    }

    drawSweeper();
    if (st === 'aim' && canLocalControl()) drawAim();
    if (inGame) drawPinRadar();

    // Ondes de choc
    for (let i = 0; i < shockwaves.length; i++) {
      const sw = shockwaves[i];
      const [sxw, syw] = P(sw.x, sw.y);
      g.globalAlpha = clamp(sw.l / sw.maxL, 0, 1) * 0.85;
      g.strokeStyle = sw.col;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(sxw, syw, sw.r, 0, 7);
      g.stroke();
    }
    g.globalAlpha = 1;

    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      g.globalAlpha = clamp(p.l / 24, 0, 1);
      g.fillStyle = p.c;
      g.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
    }
    g.globalAlpha = 1;

    for (let i = 0; i < texts.length; i++) {
      const t = texts[i];
      g.globalAlpha = clamp(t.l / 25, 0, 1);
      txt(t.t, t.x, t.y, 11.5, t.c, 'center', false, true);
    }
    g.globalAlpha = 1;

    if (inGame) hud();

    if (msgT > 0 && inGame && !paused) {
      g.globalAlpha = clamp(msgT / 18, 0, 1);
      txt(msg, W / 2, 415, 18.5, msgC, 'center', true, true);
      if (msgSub) txt(msgSub, W / 2, 444, 8.2, '#fff', 'center', false, true);
      g.globalAlpha = 1;
    }

    if (flash > 0) {
      g.fillStyle = flashCol;
      g.globalAlpha = flash;
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
    }

    if (st === 'menu') drawMenu();
    else if (st === 'online') drawOnline();
    else if (st === 'stats') drawStats();
    else if (st === 'settings') drawSettings();
    else if (st === 'challenges') drawChallengesMenu();
    else if (st === 'challenge_over') drawChallengeOver();
    else if (st === 'pass') drawPass();
    else if (st === 'over') drawOver();
    else if (paused) drawPauseOverlay();

    drawAchievementToast();
  }

  /* ==========================================================================
     9. CONTROLES SOURIS, TACTILE & CLAVIER + BOUCLE FIXE 60HZ
     ========================================================================== */
  function toCanvasPos(clientX, clientY) {
    const r = cv.getBoundingClientRect();
    return [
      ((clientX - r.left) / Math.max(1, r.width)) * W,
      ((clientY - r.top) / Math.max(1, r.height)) * H
    ];
  }

  cv.addEventListener('pointerdown', e => {
    AUDIO.init();
    if (performance.now() < ballMenuCloseUntil) return;
    const [x, y] = toCanvasPos(e.clientX, e.clientY);
    mx = x; my = y; sx = x; sy = y;
    ptrDown = true; moved = false; hitBtn = false;

    if (st === 'menu' && ballMenuOpen) {
      const m = lastDropdownMetrics;
      const inBox = x >= m.boxX && x <= m.boxX + m.boxW && y >= m.boxY && y <= m.boxY + m.boxH;
      if (!inBox) {
        ballMenuOpen = false;
        ballMenuCloseUntil = performance.now() + 260;
        hitBtn = true;
        ptrDown = false;
        AUDIO.tone(440, 0.05);
        return;
      }
      if (x >= m.boxX && x <= m.boxX + m.boxW && y >= m.listTop && y <= m.listTop + m.listH) {
        ballDragActive = true; ballDragLastY = y; ballDragMoved = false; ballScrollVel = 0;
        try { cv.setPointerCapture(e.pointerId); } catch (_) {}
      }
    }

    for (let i = hits.length - 1; i >= 0; i--) {
      const h = hits[i];
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        hitBtn = true;
        if (!h.noTapSelect) { h.fn(); return; }
        break; // Ne jamais traverser vers un bouton situé en dessous
      }
    }

    if (st === 'menu' && ballMenuOpen) return;

    if (st === 'aim' && canLocalControl()) {
      swipeMode = true; swipeStartX = x; swipeStartY = y; swipeTime = performance.now();
      try { cv.setPointerCapture(e.pointerId); } catch (_) {}
      if (aimLock === 0 && y > 450 && y < 706) {
        px = clamp(x, LL + BR + 4, LR - BR - 4);
        if (ball) ball.x = px;
      }
    } else if (st === 'roll' && canLocalControl()) {
      steerOn = true; ptrX = x;
      try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    }
  });

  cv.addEventListener('pointermove', e => {
    const [x, y] = toCanvasPos(e.clientX, e.clientY);
    mx = x; my = y;
    if (!ptrDown) return;
    if (Math.hypot(x - sx, y - sy) > 7) moved = true;

    if (ballDragActive) {
      const dy = ballDragLastY - y;
      if (Math.abs(y - sy) > 10) { ballDragMoved = true; ballScrollLocked = true; }
      ballScrollPx = clamp(ballScrollPx + dy, 0, lastDropdownMetrics.maxScroll);
      ballScrollVel = dy; ballDragLastY = y;
      return;
    }
    if (st === 'aim' && canLocalControl() && aimLock === 0) {
      px = clamp(x, LL + BR + 4, LR - BR - 4);
      if (ball) ball.x = px;
    } else if (st === 'roll' && canLocalControl() && steerOn) {
      ptrX = x;
    }
  });

  cv.addEventListener('pointerup', e => {
    const [x, y] = toCanvasPos(e.clientX, e.clientY);
    mx = x; my = y;
    if (ballDragActive) {
      const wasDrag = ballDragMoved;
      ballDragActive = false;
      if (!wasDrag) {
        for (let i = hits.length - 1; i >= 0; i--) {
          const h = hits[i];
          if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h && h.noTapSelect) { h.fn(); break; }
        }
      }
      setTimeout(() => { ballDragMoved = false; ballScrollLocked = false; }, 60);
      ptrDown = false;
      return;
    }
    if (!hitBtn && !moved) pointerAction();
    else if (st === 'aim' && canLocalControl() && swipeMode) {
      const dy = swipeStartY - y, dx = x - swipeStartX;
      const dt = Math.max(40, performance.now() - swipeTime);
      if (dy > 55 && dt < 550) {
        aimA = clamp(Math.atan2(dx, dy), -0.42, 0.42);
        power = clamp(dy / 260, 0.35, 1);
        aimLock = 1;
        launch();
      }
    }
    ptrDown = false; steerOn = false; swipeMode = false;
  });

  cv.addEventListener('pointercancel', () => {
    ptrDown = false; steerOn = false; swipeMode = false; ballDragActive = false;
  });

  cv.addEventListener('wheel', e => {
    if (st === 'menu' && ballMenuOpen) {
      e.preventDefault();
      ballScrollPx = clamp(ballScrollPx + e.deltaY * 0.65, 0, lastDropdownMetrics.maxScroll);
    }
  }, { passive: false });

  window.addEventListener('keydown', e => {
    if (document.activeElement === nickInputEl || document.activeElement === roomInputEl) {
      if (e.key === 'Enter') {
        if (document.activeElement === roomInputEl) joinRoomSubmit();
        else nickInputEl.blur();
      }
      return;
    }
    keys[e.key] = true;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      action();
    } else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (ballMenuOpen) ballMenuOpen = false;
      else if (['stats', 'online', 'settings', 'challenges'].includes(st)) {
        closeNetwork(); st = 'menu';
      } else if (['aim', 'roll', 'between', 'pass'].includes(st)) {
        togglePause();
      }
    } else if (e.key === 'm' || e.key === 'M') {
      AUDIO.init(); AUDIO.mute = !AUDIO.mute;
    } else if ((e.key === 'r' || e.key === 'R') && st === 'over') {
      startGame();
    }
  });

  window.addEventListener('keyup', e => { keys[e.key] = false; });

  // Boucle fixe 60Hz (indépendante du taux de rafraîchissement 60/120/144/240Hz)
  const FIXED_DT = 1000 / 60;
  let lastFrameTs = 0;
  let accum = 0;

  function loop(ts) {
    if (!lastFrameTs) lastFrameTs = ts;
    const dt = Math.min(80, ts - lastFrameTs);
    lastFrameTs = ts;
    accum += dt;
    let steps = 0;
    while (accum >= FIXED_DT && steps < 4) {
      update();
      accum -= FIXED_DT;
      steps++;
    }
    render();
    requestAnimationFrame(loop);
  }

  window.addEventListener('load', () => requestAnimationFrame(loop));
})();
