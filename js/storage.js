(function (global) {
  'use strict';

  const Chronicles = (global.Chronicles = global.Chronicles || {});

  const LOCAL_SAVE_KEY = 'aethelgard_save_v1';
  const LOCAL_NAME_KEY = 'aethelgard_player_name';

  function sanitizeName(name) {
    const cleaned = String(name || '')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .slice(0, 20);
    return cleaned || 'Ksatria';
  }

  function savePlayerName(name) {
    const clean = sanitizeName(name);
    try {
      localStorage.setItem(LOCAL_NAME_KEY, clean);
    } catch (_) {}
    return clean;
  }

  function loadPlayerName() {
    try {
      return sanitizeName(localStorage.getItem(LOCAL_NAME_KEY) || 'Ksatria');
    } catch (_) {
      return 'Ksatria';
    }
  }

  function buildSaveSnapshot(player, currentZoneId, elapsedSeconds) {
    return {
      version: 1,
      savedAt: new Date().toISOString(),
      zoneId: currentZoneId,
      elapsedSeconds: Math.floor(elapsedSeconds),
      player: {
        x: Math.round(player.x),
        y: Math.round(player.y),
        hp: Math.round(player.hp),
        maxHp: player.maxHp,
        mp: Math.round(player.mp),
        maxMp: player.maxMp,
        lives: player.lives,
        level: player.level,
        xp: player.xp,
        xpToNext: player.xpToNext,
        gold: player.gold,
        score: player.score,
        kills: player.kills,
        swordDmg: player.swordDmg,
        magicDmg: player.magicDmg,
        canDash: player.canDash,
        canDoubleJump: player.canDoubleJump,
        openedChests: player.openedChests,
        activatedCheckpoints: player.activatedCheckpoints,
        discoveredZones: player.discoveredZones,
        bossDefeated: player.bossDefeated,
        victoryClaimed: player.victoryClaimed,
        checkpointZone: player.checkpointZone,
        checkpointX: player.checkpointX,
        checkpointY: player.checkpointY,
      },
    };
  }

  function saveLocal(snapshot) {
    try {
      localStorage.setItem(LOCAL_SAVE_KEY, JSON.stringify(snapshot));
      return true;
    } catch (_) {
      return false;
    }
  }

  function loadLocal() {
    try {
      const raw = localStorage.getItem(LOCAL_SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.player ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function isHttpOrigin() {
    return global.location && (global.location.protocol === 'http:' || global.location.protocol === 'https:');
  }

  async function fetchJson(url, options = {}) {
    if (!isHttpOrigin()) {
      throw new Error('Mode file:// lokal — jalankan via Apache/HTTP untuk API PHP.');
    }
    const resp = await fetch(url, {
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...options,
    });
    const text = await resp.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (_) {
      throw new Error(`Respons server bukan JSON valid (HTTP ${resp.status}).`);
    }
    if (!resp.ok) {
      throw new Error((data && data.error) || `Permintaan gagal (HTTP ${resp.status}).`);
    }
    return data;
  }

  async function getLeaderboard() {
    return fetchJson('api/leaderboard.php', { method: 'GET' });
  }

  async function postScore(payload) {
    return fetchJson('api/leaderboard.php', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async function saveProgressServer(playerName, snapshot) {
    return fetchJson('api/progress.php', {
      method: 'POST',
      body: JSON.stringify({
        playerName: sanitizeName(playerName),
        snapshot,
      }),
    });
  }

  async function loadProgressServer(playerName) {
    const q = encodeURIComponent(sanitizeName(playerName));
    return fetchJson(`api/progress.php?player=${q}`, { method: 'GET' });
  }

  Chronicles.Storage = {
    sanitizeName,
    savePlayerName,
    loadPlayerName,
    buildSaveSnapshot,
    saveLocal,
    loadLocal,
    isHttpOrigin,
    getLeaderboard,
    postScore,
    saveProgressServer,
    loadProgressServer,
  };
})(window);
