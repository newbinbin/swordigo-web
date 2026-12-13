(function (global) {
  'use strict';

  const Chronicles = (global.Chronicles = global.Chronicles || {});

  const canvas = document.getElementById('game-canvas');
  const renderer = new Chronicles.Renderer(canvas);
  const audio = Chronicles.audio;
  const Storage = Chronicles.Storage;
  const WorldMod = Chronicles.World;
  const Ent = Chronicles.Entities;

  // DOM Elements
  const dom = {
    zoneBadge: document.getElementById('zone-badge'),
    apiStatus: document.getElementById('api-status'),
    btnAudio: document.getElementById('btn-audio'),
    btnSave: document.getElementById('btn-save'),
    btnLeaderboard: document.getElementById('btn-leaderboard'),
    btnPause: document.getElementById('btn-pause'),
    hud: document.getElementById('hud'),
    hpFill: document.getElementById('hud-hp-fill'),
    hpText: document.getElementById('hud-hp-text'),
    mpFill: document.getElementById('hud-mp-fill'),
    mpText: document.getElementById('hud-mp-text'),
    xpFill: document.getElementById('hud-xp-fill'),
    xpText: document.getElementById('hud-xp-text'),
    level: document.getElementById('hud-level'),
    lives: document.getElementById('hud-lives'),
    gold: document.getElementById('hud-gold'),
    score: document.getElementById('hud-score'),
    time: document.getElementById('hud-time'),
    atk: document.getElementById('hud-atk'),
    mag: document.getElementById('hud-mag'),
    chipDash: document.getElementById('chip-dash'),
    chipDjump: document.getElementById('chip-djump'),
    bossHud: document.getElementById('boss-hud'),
    bossName: document.getElementById('boss-name'),
    bossHpFill: document.getElementById('boss-hp-fill'),
    toast: document.getElementById('game-toast'),
    touchControls: document.getElementById('touch-controls'),

    // Overlays
    overlayTitle: document.getElementById('overlay-title'),
    overlayPause: document.getElementById('overlay-pause'),
    overlayEnd: document.getElementById('overlay-end'),
    overlayLeaderboard: document.getElementById('overlay-leaderboard'),

    // Title inputs/buttons
    playerNameInput: document.getElementById('player-name-input'),
    btnStartNew: document.getElementById('btn-start-new'),
    btnContinueSave: document.getElementById('btn-continue-save'),
    btnTitleLeaderboard: document.getElementById('btn-title-leaderboard'),

    // Pause buttons
    pauseTitle: document.getElementById('pause-title'),
    pauseReason: document.getElementById('pause-reason'),
    btnResume: document.getElementById('btn-resume'),
    btnPauseSave: document.getElementById('btn-pause-save'),
    btnPauseLoad: document.getElementById('btn-pause-load'),
    btnPauseRestart: document.getElementById('btn-pause-restart'),

    // End modal
    endBadge: document.getElementById('end-badge'),
    endTitle: document.getElementById('end-title'),
    endSubtitle: document.getElementById('end-subtitle'),
    sumScore: document.getElementById('sum-score'),
    sumLevel: document.getElementById('sum-level'),
    sumGold: document.getElementById('sum-gold'),
    sumTime: document.getElementById('sum-time'),
    sumKills: document.getElementById('sum-kills'),
    sumZone: document.getElementById('sum-zone'),
    submitNameInput: document.getElementById('submit-name-input'),
    btnSubmitScore: document.getElementById('btn-submit-score'),
    submitFeedback: document.getElementById('submit-feedback'),
    btnEndContinue: document.getElementById('btn-end-continue'),
    btnEndRestart: document.getElementById('btn-end-restart'),
    btnEndLeaderboard: document.getElementById('btn-end-leaderboard'),

    // Leaderboard modal
    leaderboardStatus: document.getElementById('leaderboard-status'),
    leaderboardBody: document.getElementById('leaderboard-body'),
    btnCloseLeaderboard: document.getElementById('btn-close-leaderboard'),
    btnRefreshLeaderboard: document.getElementById('btn-refresh-leaderboard'),
    btnLbDone: document.getElementById('btn-lb-done'),
  };

  // Game State
  let gameState = 'TITLE'; // TITLE | PLAYING | PAUSED | GAMEOVER | VICTORY
  let prevStateBeforeLb = 'TITLE';
  let world = WorldMod.createWorld();
  let currentZoneId = 'outskirts';
  let player = Ent.createPlayer('outskirts', world.zones.outskirts.spawn.x, world.zones.outskirts.spawn.y);
  let enemies = Ent.spawnEnemiesForZone(world.zones.outskirts, false);
  let projectiles = [];
  let drops = [];
  let particles = [];
  let floatingTexts = [];
  let relic = null;
  let camera = { x: 0, y: 0, shake: 0 };
  let totalTime = 0;
  let elapsedPlayTime = 0;
  let portalCooldown = 0;
  let toastTimer = 0;
  let scoreSubmittedThisRun = false;

  // Input state
  let keys = {};
  let justPressed = {};
  let jumpHeld = false;

  function setApiStatus(state, text) {
    dom.apiStatus.className = 'api-status ' + state;
    dom.apiStatus.textContent = text;
  }

  function showToast(msg, duration = 2.6) {
    dom.toast.textContent = msg;
    dom.toast.classList.remove('hidden');
    toastTimer = duration;
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function updateAudioButton() {
    dom.btnAudio.textContent = audio.muted ? '🔇' : '🔊';
    dom.btnAudio.title = audio.muted ? 'Suara Mati (M)' : 'Suara Aktif (M)';
  }

  function spawnParticles(x, y, color, count = 10, speed = 130) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * speed;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        size: 2 + Math.random() * 3,
        color,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
      });
    }
  }

  function addFloatingText(x, y, text, color = '#fde047') {
    floatingTexts.push({
      x,
      y,
      vy: -38,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  function currentZone() {
    return world.zones[currentZoneId];
  }

  function loadZone(zoneId, spawnX, spawnY) {
    currentZoneId = zoneId;
    const zone = currentZone();
    player.x = spawnX;
    player.y = spawnY;
    player.vx = 0;
    player.vy = 0;
    player.safeZone = zoneId;
    player.safeX = spawnX;
    player.safeY = spawnY;

    if (!player.discoveredZones[zoneId]) {
      player.discoveredZones[zoneId] = true;
      player.score += 150;
      showToast(`Area Baru Ditemukan: ${zone.name}! (+150 Skor)`, 3.2);
    } else {
      showToast(`Memasuki ${zone.name}`, 2.0);
    }

    enemies = Ent.spawnEnemiesForZone(zone, player.bossDefeated);
    projectiles = [];
    drops = [];
    particles = [];
    relic = null;
    if (zoneId === 'sanctum' && player.bossDefeated && !player.victoryClaimed) {
      relic = { x: 68 * WorldMod.TILE, y: 15.5 * WorldMod.TILE, collected: false };
    }
    dom.zoneBadge.textContent = zone.name;
    snapCamera();
  }

  function snapCamera() {
    const zone = currentZone();
    const maxX = Math.max(0, zone.width * WorldMod.TILE - canvas.width);
    const maxY = Math.max(0, zone.height * WorldMod.TILE - canvas.height);
    camera.x = Math.max(0, Math.min(maxX, player.x + player.w / 2 - canvas.width / 2));
    camera.y = Math.max(0, Math.min(maxY, player.y + player.h / 2 - canvas.height / 2));
  }

  function initNewGame() {
    world = WorldMod.createWorld();
    const startZone = world.zones.outskirts;
    player = Ent.createPlayer('outskirts', startZone.spawn.x, startZone.spawn.y);
    elapsedPlayTime = 0;
    scoreSubmittedThisRun = false;
    portalCooldown = 0;
    loadZone('outskirts', startZone.spawn.x, startZone.spawn.y);
    showToast('Selamat datang di Aethelgard! Jelajahi reruntuhan dan temukan peninggalan kuno.', 3.6);
    setGameState('PLAYING');
  }

  function applySnapshot(snapshot) {
    if (!snapshot || !snapshot.player) return false;
    world = WorldMod.createWorld();
    const sp = snapshot.player;
    const zId = world.zones[snapshot.zoneId] ? snapshot.zoneId : 'outskirts';
    player = Ent.createPlayer(zId, sp.x || world.zones[zId].spawn.x, sp.y || world.zones[zId].spawn.y);
    Object.assign(player, sp);
    elapsedPlayTime = Number(snapshot.elapsedSeconds) || 0;
    scoreSubmittedThisRun = false;
    loadZone(zId, player.x, player.y);
    showToast('Progres berhasil dimuat!', 2.5);
    return true;
  }

  async function saveGame(silent = false) {
    const name = Storage.savePlayerName(dom.playerNameInput.value);
    const snap = Storage.buildSaveSnapshot(player, currentZoneId, elapsedPlayTime);
    Storage.saveLocal(snap);
    refreshContinueButton();

    if (Storage.isHttpOrigin()) {
      setApiStatus('api-busy', 'API: Menyimpan...');
      try {
        await Storage.saveProgressServer(name, snap);
        setApiStatus('api-ok', 'API: Tersimpan');
        if (!silent) showToast('Progres tersimpan di server JSON & lokal!', 2.4);
      } catch (err) {
        setApiStatus('api-warn', 'API: Offline');
        if (!silent) showToast('Tersimpan lokal (server PHP belum terjangkau).', 2.6);
      }
    } else if (!silent) {
      showToast('Progres tersimpan di penyimpanan lokal browser.', 2.4);
    }
  }

  async function loadLatestGame() {
    const name = Storage.savePlayerName(dom.playerNameInput.value);
    if (Storage.isHttpOrigin()) {
      setApiStatus('api-busy', 'API: Memuat...');
      try {
        const res = await Storage.loadProgressServer(name);
        if (res && res.save && res.save.snapshot && applySnapshot(res.save.snapshot)) {
          setApiStatus('api-ok', 'API: Save dimuat');
          setGameState('PLAYING');
          return;
        }
        setApiStatus('api-ok', 'API: Terhubung');
      } catch (_) {
        setApiStatus('api-warn', 'API: Mode Lokal');
      }
    }
    const local = Storage.loadLocal();
    if (local && applySnapshot(local)) {
      setGameState('PLAYING');
    } else {
      showToast('Belum ada data save yang tersimpan.', 2.4);
    }
  }

  function refreshContinueButton() {
    const hasLocal = Boolean(Storage.loadLocal());
    dom.btnContinueSave.classList.toggle('hidden', !hasLocal);
  }

  function setGameState(nextState, reason = '') {
    gameState = nextState;
    dom.overlayTitle.classList.toggle('hidden', nextState !== 'TITLE');
    dom.overlayPause.classList.toggle('hidden', nextState !== 'PAUSED');
    dom.overlayEnd.classList.toggle('hidden', nextState !== 'GAMEOVER' && nextState !== 'VICTORY');
    dom.hud.classList.toggle('hidden', nextState === 'TITLE');

    if (nextState === 'PAUSED') {
      keys = {};
      justPressed = {};
      dom.pauseTitle.textContent = 'Permainan Dijeda';
      dom.pauseReason.textContent = reason || 'Tekan P atau Esc untuk melanjutkan.';
    }

    if (nextState === 'GAMEOVER' || nextState === 'VICTORY') {
      keys = {};
      const isWin = nextState === 'VICTORY';
      dom.endBadge.textContent = isWin ? 'Kemenangan Agung!' : 'Akhir Perjalanan';
      dom.endTitle.textContent = isWin ? 'Sanctum Dibebaskan!' : 'Game Over';
      dom.endSubtitle.textContent = isWin
        ? 'Kamu berhasil mengalahkan Malakor dan merebut Mahkota Fajar!'
        : 'Seluruh Revival Soul habis. Kirim skormu atau bangkit kembali!';
      dom.btnEndContinue.classList.toggle('hidden', !isWin);

      dom.sumScore.textContent = player.score;
      dom.sumLevel.textContent = player.level;
      dom.sumGold.textContent = player.gold;
      dom.sumTime.textContent = formatTime(elapsedPlayTime);
      dom.sumKills.textContent = player.kills;
      dom.sumZone.textContent = currentZone().name;
      dom.submitNameInput.value = Storage.savePlayerName(dom.playerNameInput.value);
      dom.submitFeedback.textContent = '';
      dom.btnSubmitScore.disabled = scoreSubmittedThisRun;
    }
  }

  function grantXp(amount) {
    player.xp += amount;
    while (player.xp >= player.xpToNext) {
      player.xp -= player.xpToNext;
      player.level += 1;
      player.xpToNext = Math.round(100 * Math.pow(1.25, player.level - 1));
      player.maxHp += 15;
      player.maxMp += 10;
      player.swordDmg += 2;
      player.magicDmg += 3;
      player.hp = player.maxHp;
      player.mp = player.maxMp;
      player.score += 100;
      audio.playLevelUp();
      spawnParticles(player.x + player.w / 2, player.y + player.h / 2, '#facc15', 22, 180);
      addFloatingText(player.x + player.w / 2, player.y - 16, `LEVEL UP! LV ${player.level}`, '#fde047');
      showToast(`Naik ke Level ${player.level}! HP/MP pulih & serangan meningkat!`, 3.0);
    }
  }

  function hurtPlayer(damage, knockDir) {
    if (player.invulnTimer > 0 || player.dashTimer > 0 || gameState !== 'PLAYING') return;
    player.hp -= damage;
    player.invulnTimer = 1.0;
    player.hitFlash = 0.16;
    player.vx = knockDir * 210;
    player.vy = -240;
    camera.shake = 7;
    audio.playHurt();
    spawnParticles(player.x + player.w / 2, player.y + player.h / 2, '#ef4444', 12, 150);
    addFloatingText(player.x + player.w / 2, player.y - 10, `-${damage}`, '#fca5a5');

    if (player.hp <= 0) {
      handlePlayerDeath();
    }
  }

  function handlePlayerDeath() {
    player.lives -= 1;
    if (player.lives > 0) {
      player.hp = player.maxHp;
      player.mp = player.maxMp;
      player.invulnTimer = 1.4;
      const cpZone = player.checkpointZone || 'outskirts';
      loadZone(cpZone, player.checkpointX, player.checkpointY - player.h - 4);
      showToast(`Bangkit di Checkpoint! Sisa Revival Soul: ${player.lives}`, 3.2);
    } else {
      player.hp = 0;
      audio.playGameOver();
      setGameState('GAMEOVER');
    }
  }

  function openChest(ch) {
    if (player.openedChests[ch.id]) return;
    player.openedChests[ch.id] = true;
    audio.playChest();
    spawnParticles(ch.x, ch.y - 12, '#fde047', 24, 170);
    player.score += 200;

    if (ch.rewardType === 'sword') {
      player.swordDmg += ch.amount;
    } else if (ch.rewardType === 'magic') {
      player.maxMp += 30;
      player.mp = player.maxMp;
      player.magicDmg += ch.amount;
    } else if (ch.rewardType === 'maxhp') {
      player.maxHp += ch.amount;
      player.hp = player.maxHp;
    } else if (ch.rewardType === 'relicHeart') {
      player.maxHp += ch.amount;
      player.hp = player.maxHp;
      player.lives = Math.min(player.maxLives, player.lives + 1);
    } else if (ch.rewardType === 'dash') {
      player.canDash = true;
    } else if (ch.rewardType === 'doubleJump') {
      player.canDoubleJump = true;
    }

    addFloatingText(ch.x, ch.y - 34, ch.label, '#fde047');
    showToast(`Peti Terbuka: ${ch.label}`, 3.5);
    saveGame(true);
  }

  function interactNearby() {
    const zone = currentZone();
    const px = player.x + player.w / 2;
    const py = player.y + player.h;

    for (const cp of zone.checkpoints) {
      if (Math.hypot(px - cp.x, py - cp.y) < 70) {
        player.activatedCheckpoints[cp.id] = true;
        player.checkpointZone = zone.id;
        player.checkpointX = cp.x;
        player.checkpointY = cp.y;
        player.hp = player.maxHp;
        player.mp = player.maxMp;
        audio.playCheckpoint();
        spawnParticles(cp.x, cp.y - 40, '#22d3ee', 18, 130);
        addFloatingText(cp.x, cp.y - 68, 'Checkpoint & Pulih!', '#67e8f9');
        saveGame(false);
        return true;
      }
    }

    for (const ch of zone.chests) {
      if (!player.openedChests[ch.id] && Math.hypot(px - ch.x, py - ch.y) < 70) {
        openChest(ch);
        return true;
      }
    }
    return false;
  }

  function damageEnemy(e, dmg, knockDir) {
    if (e.invulnTimer > 0) return;
    e.hp -= dmg;
    e.invulnTimer = 0.14;
    e.hitFlash = 0.12;
    e.hpBarTimer = 3.2;

    const kbScale = 1 - (e.kbResist || 0);
    if (!e.flying) {
      e.vx = knockDir * 190 * kbScale;
      e.vy = -120 * kbScale;
    } else {
      e.vx = knockDir * 130 * kbScale;
    }

    camera.shake = Math.max(camera.shake, e.isBoss ? 5.5 : 4);
    audio.playHit();
    spawnParticles(e.x + e.w / 2, e.y + e.h / 2, '#f8fafc', 8, 120);
    addFloatingText(e.x + e.w / 2, e.y - 8, `-${dmg}`, '#ffffff');

    if (e.hp <= 0) {
      player.kills += 1;
      player.score += e.score;
      grantXp(e.xp);
      spawnParticles(e.x + e.w / 2, e.y + e.h / 2, e.color, e.isBoss ? 48 : 16, e.isBoss ? 240 : 140);

      // Drops
      const dropCount = e.isBoss ? 10 : 2;
      for (let i = 0; i < dropCount; i++) {
        drops.push({
          kind: 'gold',
          value: Math.ceil(e.gold / dropCount),
          x: e.x + e.w / 2 + (Math.random() - 0.5) * 20,
          y: e.y + e.h / 2,
          vx: (Math.random() - 0.5) * 140,
          vy: -140 - Math.random() * 90,
          life: 14,
        });
      }
      if (Math.random() < 0.45 || e.isBoss) {
        drops.push({
          kind: Math.random() < 0.6 ? 'heal' : 'mana',
          value: 20,
          x: e.x + e.w / 2,
          y: e.y + e.h / 2,
          vx: (Math.random() - 0.5) * 90,
          vy: -160,
          life: 16,
        });
      }

      if (e.isBoss) {
        player.bossDefeated = true;
        camera.shake = 12;
        audio.playVictory();
        relic = { x: 68 * WorldMod.TILE, y: 15.5 * WorldMod.TILE, collected: false };
        showToast('Malakor Dikalahkan! Sentuh Mahkota Fajar untuk meraih kemenangan!', 4.5);
        saveGame(true);
      }
    }
  }

  function updatePlayer(dt) {
    const zone = currentZone();
    const p = player;
    p.animTime += dt;

    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.hitFlash > 0) p.hitFlash -= dt;
    if (p.slashCooldown > 0) p.slashCooldown -= dt;
    if (p.magicCooldown > 0) p.magicCooldown -= dt;
    if (p.dashCooldown > 0) p.dashCooldown -= dt;

    // Update dash afterimages
    for (let i = p.dashAfterimages.length - 1; i >= 0; i--) {
      p.dashAfterimages[i].alpha -= dt * 5;
      if (p.dashAfterimages[i].alpha <= 0) p.dashAfterimages.splice(i, 1);
    }

    // Passive Mana regeneration
    p.mp = Math.min(p.maxMp, p.mp + p.mpRegen * dt);

    // Horizontal input
    const moveLeft = keys['ArrowLeft'] || keys['KeyA'];
    const moveRight = keys['ArrowRight'] || keys['KeyD'];
    const dir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vy = 0;
      p.dashAfterimages.push({ x: p.x, y: p.y, alpha: 0.9 });
    } else {
      const targetVx = dir * 255;
      const accel = p.onGround ? 2200 : 1500;
      if (p.vx < targetVx) {
        p.vx = Math.min(targetVx, p.vx + accel * dt);
      } else if (p.vx > targetVx) {
        p.vx = Math.max(targetVx, p.vx - accel * dt);
      }
      if (dir !== 0 && p.slashTimer <= 0) {
        p.facing = dir;
      }

      // Gravity
      p.vy = Math.min(820, p.vy + 1450 * dt);
    }

    // Coyote time & jump buffer
    if (p.onGround) {
      p.coyoteTimer = 0.11;
      p.jumpsUsed = 0;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    if (justPressed['Space'] || justPressed['ArrowUp'] || justPressed['KeyW'] || justPressed['KeyZ'] || justPressed['KeyJ']) {
      p.jumpBufferTimer = 0.12;
      jumpHeld = true;
    } else {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }

    const isJumpStillHeld = keys['Space'] || keys['ArrowUp'] || keys['KeyW'] || keys['KeyZ'] || keys['KeyJ'];
    if (!isJumpStillHeld && jumpHeld && p.vy < -180) {
      p.vy *= 0.55; // Variable jump height
      jumpHeld = false;
    }

    // Execute Jump or Double Jump
    if (p.jumpBufferTimer > 0) {
      if (p.coyoteTimer > 0) {
        p.vy = -560;
        p.onGround = false;
        p.coyoteTimer = 0;
        p.jumpBufferTimer = 0;
        p.jumpsUsed = 1;
        audio.playJump(false);
        spawnParticles(p.x + p.w / 2, p.y + p.h, '#cbd5e1', 5, 70);
      } else if (p.canDoubleJump && p.jumpsUsed < 2) {
        p.vy = -520;
        p.jumpBufferTimer = 0;
        p.jumpsUsed = 2;
        audio.playJump(true);
        spawnParticles(p.x + p.w / 2, p.y + p.h, '#38bdf8', 9, 100);
      }
    }

    // Dash
    if (p.canDash && (justPressed['ShiftLeft'] || justPressed['ShiftRight'] || justPressed['KeyV']) && p.dashCooldown <= 0) {
      p.dashTimer = 0.17;
      p.dashCooldown = 0.65;
      p.vx = p.facing * 620;
      p.vy = 0;
      audio.playDash();
      spawnParticles(p.x + p.w / 2, p.y + p.h / 2, '#38bdf8', 10, 120);
    }

    // Sword Slash
    if ((justPressed['KeyX'] || justPressed['KeyK']) && p.slashCooldown <= 0) {
      p.slashTimer = 0.18;
      p.slashCooldown = 0.30;
      p.slashHitIds = {};
      audio.playSlash();
    }

    // Arcane Bolt Magic
    if ((justPressed['KeyC'] || justPressed['KeyL']) && p.magicCooldown <= 0) {
      if (p.mp >= 20) {
        p.mp -= 20;
        p.magicCooldown = 0.35;
        audio.playMagic();
        projectiles.push({
          fromPlayer: true,
          x: p.x + p.w / 2 + p.facing * 16,
          y: p.y + p.h / 2 - 2,
          vx: p.facing * 520,
          vy: 0,
          radius: 7,
          dmg: p.magicDmg,
          color: '#38bdf8',
          life: 1.4,
        });
      } else {
        addFloatingText(p.x + p.w / 2, p.y - 10, 'Mana Habis!', '#7dd3fc');
      }
    }

    // Interact
    if (justPressed['KeyE'] || justPressed['KeyF']) {
      interactNearby();
    }

    // Move & Collide
    Ent.moveAndCollideAxis(p, zone, p.vx * dt, 0, false);
    Ent.moveAndCollideAxis(p, zone, 0, p.vy * dt, false);

    // Track safe ledge when solidly standing on non-hazard ground
    if (p.onGround && !Ent.checkHazardOverlap(p, zone)) {
      const tx = Math.floor((p.x + p.w / 2) / WorldMod.TILE);
      const ty = Math.floor((p.y + p.h + 4) / WorldMod.TILE);
      if (WorldMod.isSolid(WorldMod.getTile(zone, tx, ty))) {
        p.safeZone = zone.id;
        p.safeX = p.x;
        p.safeY = p.y;
      }
    }

    // Active sword hitbox check
    if (p.slashTimer > 0) {
      p.slashTimer -= dt;
      const slashBox = {
        x: p.facing > 0 ? p.x + p.w - 4 : p.x - 42,
        y: p.y - 4,
        w: 46,
        h: p.h + 8,
      };
      for (const e of enemies) {
        if (!p.slashHitIds[e.uid] && Ent.rectsOverlap(slashBox, e)) {
          p.slashHitIds[e.uid] = true;
          damageEnemy(e, p.swordDmg, p.facing);
        }
      }
      for (const ch of zone.chests) {
        if (!player.openedChests[ch.id]) {
          const chBox = { x: ch.x - 16, y: ch.y - 24, w: 32, h: 24 };
          if (Ent.rectsOverlap(slashBox, chBox)) {
            openChest(ch);
          }
        }
      }
    }

    // Auto-activate checkpoints when touched for the first time
    for (const cp of zone.checkpoints) {
      const cpBox = { x: cp.x - 16, y: cp.y - 48, w: 32, h: 48 };
      if (Ent.rectsOverlap(p, cpBox) && (p.checkpointZone !== zone.id || !p.activatedCheckpoints[cp.id])) {
        p.activatedCheckpoints[cp.id] = true;
        p.checkpointZone = zone.id;
        p.checkpointX = cp.x;
        p.checkpointY = cp.y;
        p.hp = p.maxHp;
        p.mp = p.maxMp;
        audio.playCheckpoint();
        spawnParticles(cp.x, cp.y - 40, '#22d3ee', 16, 120);
        showToast(`Checkpoint Aktif: ${cp.name} (HP/MP Pulih)`, 2.6);
        saveGame(true);
      }
    }

    // Hazard check (Spikes ^ or Abyss ~)
    const haz = Ent.checkHazardOverlap(p, zone);
    if (haz === '^' || haz === '~' || p.y > zone.height * WorldMod.TILE + 20) {
      if (p.invulnTimer <= 0) {
        hurtPlayer(24, -p.facing);
        if (p.hp > 0 && gameState === 'PLAYING') {
          p.x = p.safeX;
          p.y = p.safeY - 4;
          p.vx = 0;
          p.vy = 0;
        }
      }
    }

    // Zone portals
    if (portalCooldown > 0) {
      portalCooldown -= dt;
    } else {
      for (const pt of zone.portals) {
        if (Ent.rectsOverlap(p, pt)) {
          portalCooldown = 0.55;
          loadZone(pt.targetZone, pt.targetX, pt.targetY);
          return;
        }
      }
    }

    // Victory relic pickup
    if (relic && !relic.collected) {
      const rBox = { x: relic.x - 20, y: relic.y - 20, w: 40, h: 40 };
      if (Ent.rectsOverlap(p, rBox)) {
        relic.collected = true;
        p.victoryClaimed = true;
        const timeBonus = Math.max(0, 1500 - Math.floor(elapsedPlayTime) * 2);
        p.score += 1000 + timeBonus;
        audio.playVictory();
        saveGame(true);
        setGameState('VICTORY');
      }
    }
  }

  function updateEnemies(dt) {
    const zone = currentZone();
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.hp <= 0) {
        enemies.splice(i, 1);
        continue;
      }

      if (e.invulnTimer > 0) e.invulnTimer -= dt;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.hpBarTimer > 0) e.hpBarTimer -= dt;
      if (e.attackCooldown > 0) e.attackCooldown -= dt;

      const ex = e.x + e.w / 2;
      const ey = e.y + e.h / 2;
      const dist = Math.hypot(px - ex, py - ey);

      if (e.isBoss) {
        updateBoss(e, dt, zone, px, py, ex, ey, dist);
      } else if (e.flying) {
        // Flying Wisp / Shooter AI
        e.aiTimer += dt;
        const hoverY = e.homeY + Math.sin(e.aiTimer * 2.4) * 24;
        if (dist < 360) {
          e.facing = px >= ex ? 1 : -1;
          const desiredX = px - e.facing * 150;
          e.vx = Math.max(-e.speed, Math.min(e.speed, (desiredX - ex) * 1.6));
          e.vy = (hoverY - e.y) * 2.5;
          if (e.attackCooldown <= 0) {
            e.attackCooldown = 2.1;
            const ang = Math.atan2(py - ey, px - ex);
            projectiles.push({
              fromPlayer: false,
              x: ex,
              y: ey,
              vx: Math.cos(ang) * 250,
              vy: Math.sin(ang) * 250,
              radius: 6,
              dmg: e.dmg,
              color: '#d946ef',
              life: 2.5,
            });
          }
        } else {
          e.vx = Math.cos(e.aiTimer) * 45;
          e.vy = (hoverY - e.y) * 2;
        }
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      } else {
        // Ground patrol / aggro AI
        e.vy = Math.min(780, e.vy + 1400 * dt);

        const aggroRange = e.type === 'stalker' ? 280 : 210;
        if (dist < aggroRange && Math.abs(py - ey) < 95) {
          e.facing = px >= ex ? 1 : -1;
          const chaseSpeed = e.type === 'stalker' ? e.speed * 1.25 : e.speed * 1.1;
          if (Ent.hasGroundAhead(e, zone, e.facing)) {
            e.vx = e.facing * chaseSpeed;
          } else {
            e.vx = 0;
          }
          if (e.type === 'slime' && e.onGround && e.attackCooldown <= 0) {
            e.vy = -310;
            e.attackCooldown = 1.4;
          }
        } else {
          if (!Ent.hasGroundAhead(e, zone, e.patrolDir)) {
            e.patrolDir *= -1;
          }
          e.facing = e.patrolDir;
          e.vx = e.patrolDir * e.speed * 0.7;
        }

        const prevX = e.x;
        Ent.moveAndCollideAxis(e, zone, e.vx * dt, 0, false);
        if (Math.abs(e.x - prevX) < 0.05 && Math.abs(e.vx) > 10) {
          e.patrolDir *= -1;
        }
        Ent.moveAndCollideAxis(e, zone, 0, e.vy * dt, false);
      }

      // Contact damage with player
      if (Ent.rectsOverlap(player, e)) {
        const knockDir = px >= ex ? 1 : -1;
        hurtPlayer(e.dmg, knockDir);
      }
    }
  }

  function updateBoss(b, dt, zone, px, py, ex, ey, dist) {
    if (!b.bossActive) {
      if (player.x >= (zone.bossArenaStartX || 50 * WorldMod.TILE)) {
        b.bossActive = true;
        audio.playBossRoar();
        showToast('Boss Muncul: Malakor, Warden of the Sanctum!', 3.2);
      } else {
        return;
      }
    }

    if (!b.bossEnraged && b.hp <= b.maxHp * 0.5) {
      b.bossEnraged = true;
      audio.playBossRoar();
      spawnParticles(ex, ey, '#d946ef', 28, 220);
      showToast('Malakor murka! Serangannya semakin cepat!', 3.0);
    }

    b.vy = Math.min(820, b.vy + 1450 * dt);
    b.aiTimer -= dt;
    const speedMul = b.bossEnraged ? 1.32 : 1.0;

    if (b.bossState === 'idle') {
      b.facing = px >= ex ? 1 : -1;
      b.vx = b.facing * b.speed * speedMul * 0.75;
      if (b.aiTimer <= 0) {
        const roll = Math.random();
        if (roll < 0.4) {
          b.bossState = 'windup_dash';
          b.aiTimer = b.bossEnraged ? 0.35 : 0.5;
          b.vx = 0;
        } else if (roll < 0.72) {
          b.bossState = 'leap_slam';
          b.vy = -520;
          b.vx = b.facing * 220 * speedMul;
          b.aiTimer = 1.1;
        } else {
          b.bossState = 'arcane_fan';
          b.vx = 0;
          b.aiTimer = 0.45;
          // Fire 3 arcane orbs toward player
          const baseAng = Math.atan2(py - ey, px - ex);
          for (const offset of [-0.28, 0, 0.28]) {
            projectiles.push({
              fromPlayer: false,
              x: ex,
              y: ey - 6,
              vx: Math.cos(baseAng + offset) * 290 * speedMul,
              vy: Math.sin(baseAng + offset) * 290 * speedMul,
              radius: 8,
              dmg: b.dmg - 4,
              color: '#f43f5e',
              life: 2.8,
            });
          }
          audio.playMagic();
        }
      }
    } else if (b.bossState === 'windup_dash') {
      b.vx = 0;
      b.hitFlash = 0.05;
      if (b.aiTimer <= 0) {
        b.bossState = 'dashing';
        b.aiTimer = 0.48;
        b.vx = b.facing * 410 * speedMul;
        audio.playDash();
      }
    } else if (b.bossState === 'dashing') {
      spawnParticles(ex, ey, '#d946ef', 2, 70);
      if (b.aiTimer <= 0) {
        b.bossState = 'idle';
        b.aiTimer = b.bossEnraged ? 0.85 : 1.25;
      }
    } else if (b.bossState === 'leap_slam') {
      if (b.onGround && b.aiTimer < 0.95) {
        camera.shake = 7;
        audio.playHit();
        // Spawn dual ground shockwave bolts
        for (const dir of [-1, 1]) {
          projectiles.push({
            fromPlayer: false,
            x: ex + dir * 20,
            y: b.y + b.h - 10,
            vx: dir * 320 * speedMul,
            vy: 0,
            radius: 8,
            dmg: b.dmg - 6,
            color: '#f59e0b',
            life: 1.6,
          });
        }
        b.bossState = 'idle';
        b.aiTimer = b.bossEnraged ? 0.9 : 1.3;
      }
    } else if (b.bossState === 'arcane_fan') {
      if (b.aiTimer <= 0) {
        b.bossState = 'idle';
        b.aiTimer = b.bossEnraged ? 0.8 : 1.2;
      }
    }

    Ent.moveAndCollideAxis(b, zone, b.vx * dt, 0, false);
    Ent.moveAndCollideAxis(b, zone, 0, b.vy * dt, false);
  }

  function updateProjectiles(dt) {
    const zone = currentZone();
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      const tx = Math.floor(pr.x / WorldMod.TILE);
      const ty = Math.floor(pr.y / WorldMod.TILE);
      if (pr.life <= 0 || WorldMod.isSolid(WorldMod.getTile(zone, tx, ty))) {
        spawnParticles(pr.x, pr.y, pr.color, 6, 90);
        projectiles.splice(i, 1);
        continue;
      }

      const prBox = {
        x: pr.x - pr.radius,
        y: pr.y - pr.radius,
        w: pr.radius * 2,
        h: pr.radius * 2,
      };

      if (pr.fromPlayer) {
        let hit = false;
        for (const e of enemies) {
          if (Ent.rectsOverlap(prBox, e)) {
            damageEnemy(e, pr.dmg, pr.vx >= 0 ? 1 : -1);
            hit = true;
            break;
          }
        }
        if (hit) {
          projectiles.splice(i, 1);
        }
      } else if (Ent.rectsOverlap(prBox, player)) {
        hurtPlayer(pr.dmg, pr.vx >= 0 ? 1 : -1);
        projectiles.splice(i, 1);
      }
    }
  }

  function updateDrops(dt) {
    const zone = currentZone();
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.life -= dt;
      d.vy = Math.min(600, d.vy + 900 * dt);
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 0.94;

      const tx = Math.floor(d.x / WorldMod.TILE);
      const ty = Math.floor((d.y + 7) / WorldMod.TILE);
      if (WorldMod.isSolid(WorldMod.getTile(zone, tx, ty)) || WorldMod.isPlatform(WorldMod.getTile(zone, tx, ty))) {
        d.y = ty * WorldMod.TILE - 7;
        d.vy = 0;
      }

      const box = { x: d.x - 8, y: d.y - 8, w: 16, h: 16 };
      if (Ent.rectsOverlap(box, player)) {
        audio.playPickup(d.kind);
        if (d.kind === 'gold') {
          player.gold += d.value;
          player.score += d.value * 5;
          addFloatingText(d.x, d.y - 8, `+${d.value}G`, '#facc15');
        } else if (d.kind === 'heal') {
          player.hp = Math.min(player.maxHp, player.hp + d.value);
          addFloatingText(d.x, d.y - 8, `+${d.value} HP`, '#f87171');
        } else if (d.kind === 'mana') {
          player.mp = Math.min(player.maxMp, player.mp + d.value);
          addFloatingText(d.x, d.y - 8, `+${d.value} MP`, '#38bdf8');
        }
        drops.splice(i, 1);
        continue;
      }

      if (d.life <= 0) drops.splice(i, 1);
    }
  }

  function updateEffects(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      pt.vy += 260 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) dom.toast.classList.add('hidden');
    }
    if (camera.shake > 0) {
      camera.shake = Math.max(0, camera.shake - dt * 28);
    }
  }

  function updateCamera(dt) {
    const zone = currentZone();
    const maxX = Math.max(0, zone.width * WorldMod.TILE - canvas.width);
    const maxY = Math.max(0, zone.height * WorldMod.TILE - canvas.height);
    const targetX = Math.max(0, Math.min(maxX, player.x + player.w / 2 - canvas.width / 2 + player.facing * 45));
    const targetY = Math.max(0, Math.min(maxY, player.y + player.h / 2 - canvas.height / 2));
    const lerp = Math.min(1, dt * 8);
    camera.x += (targetX - camera.x) * lerp;
    camera.y += (targetY - camera.y) * lerp;
  }

  function updateHud() {
    dom.hpFill.style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
    dom.hpText.textContent = `${Math.max(0, Math.round(player.hp))} / ${player.maxHp}`;

    dom.mpFill.style.width = `${Math.max(0, (player.mp / player.maxMp) * 100)}%`;
    dom.mpText.textContent = `${Math.round(player.mp)} / ${player.maxMp}`;

    dom.xpFill.style.width = `${Math.min(100, (player.xp / player.xpToNext) * 100)}%`;
    dom.xpText.textContent = `${player.xp} / ${player.xpToNext} XP`;
    dom.level.textContent = player.level;

    dom.lives.textContent = player.lives;
    dom.gold.textContent = player.gold;
    dom.score.textContent = player.score;
    dom.time.textContent = formatTime(elapsedPlayTime);
    dom.atk.textContent = player.swordDmg;
    dom.mag.textContent = player.magicDmg;

    dom.chipDash.classList.toggle('unlocked', player.canDash);
    dom.chipDash.classList.toggle('locked', !player.canDash);
    dom.chipDjump.classList.toggle('unlocked', player.canDoubleJump);
    dom.chipDjump.classList.toggle('locked', !player.canDoubleJump);

    const boss = enemies.find((e) => e.isBoss && e.bossActive);
    if (boss) {
      dom.bossHud.classList.remove('hidden');
      dom.bossName.textContent = boss.name + (boss.bossEnraged ? ' (Murka)' : '');
      dom.bossHpFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
    } else {
      dom.bossHud.classList.add('hidden');
    }
  }

  // Leaderboard UI
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function openLeaderboardModal() {
    if (gameState !== 'LEADERBOARD') {
      prevStateBeforeLb = gameState;
      if (gameState === 'PLAYING') {
        gameState = 'PAUSED';
      }
    }
    dom.overlayLeaderboard.classList.remove('hidden');
    await refreshLeaderboard();
  }

  function closeLeaderboardModal() {
    dom.overlayLeaderboard.classList.add('hidden');
    if (prevStateBeforeLb === 'PLAYING') {
      setGameState('PLAYING');
    }
  }

  async function refreshLeaderboard() {
    dom.leaderboardStatus.textContent = 'Mengambil data peringkat dari api/leaderboard.php...';
    setApiStatus('api-busy', 'API: Memuat...');
    try {
      const data = await Storage.getLeaderboard();
      const rows = Array.isArray(data.scores) ? data.scores : [];
      setApiStatus('api-ok', 'API: Terhubung');
      dom.leaderboardStatus.textContent = `Menampilkan ${rows.length} skor tertinggi (dari total ${data.totalEntries ?? rows.length} entri).`;

      if (rows.length === 0) {
        dom.leaderboardBody.innerHTML = '<tr><td colspan="7" class="empty-cell">Belum ada catatan skor. Jadilah yang pertama!</td></tr>';
        return;
      }

      dom.leaderboardBody.innerHTML = rows
        .map((r, idx) => {
          const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : idx + 1;
          const badge = r.victory ? '👑 Menang' : '⚔ Gugur';
          return `<tr>
            <td>${medal}</td>
            <td><strong>${escapeHtml(r.name)}</strong></td>
            <td>${Number(r.score) || 0}</td>
            <td>${Number(r.level) || 1}</td>
            <td>${escapeHtml(r.zone || 'Ruined Outskirts')}</td>
            <td>${formatTime(Number(r.timeSeconds) || 0)}</td>
            <td>${badge}</td>
          </tr>`;
        })
        .join('');
    } catch (err) {
      setApiStatus('api-warn', 'API: Tidak Aktif');
      dom.leaderboardStatus.textContent = `Gagal terhubung ke backend PHP (${err.message}). Pastikan dijalankan lewat server Apache2 + PHP.`;
      dom.leaderboardBody.innerHTML = '<tr><td colspan="7" class="empty-cell">Server PHP/JSON belum aktif.</td></tr>';
    }
  }

  async function submitCurrentScore() {
    if (scoreSubmittedThisRun) return;
    const cleanName = Storage.savePlayerName(dom.submitNameInput.value);
    dom.playerNameInput.value = cleanName;
    dom.btnSubmitScore.disabled = true;
    dom.submitFeedback.textContent = 'Mengirim skor ke server...';
    setApiStatus('api-busy', 'API: Mengirim...');

    try {
      const res = await Storage.postScore({
        name: cleanName,
        score: player.score,
        level: player.level,
        gold: player.gold,
        kills: player.kills,
        zone: currentZone().name,
        timeSeconds: Math.floor(elapsedPlayTime),
        victory: gameState === 'VICTORY' || player.victoryClaimed,
      });
      scoreSubmittedThisRun = true;
      setApiStatus('api-ok', 'API: Skor Tercatat');
      dom.submitFeedback.textContent = `Berhasil! Peringkat kamu: #${res.rank || '?'} di Top Leaderboard.`;
      dom.submitFeedback.style.color = '#6ee7b7';
    } catch (err) {
      dom.btnSubmitScore.disabled = false;
      setApiStatus('api-warn', 'API: Gagal');
      dom.submitFeedback.textContent = `Gagal mengirim skor: ${err.message}`;
      dom.submitFeedback.style.color = '#fca5a5';
    }
  }

  // Event Listeners
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      if (document.activeElement && document.activeElement.tagName !== 'INPUT') {
        e.preventDefault();
      }
    }
    if (document.activeElement && document.activeElement.tagName === 'INPUT') {
      return;
    }

    if (!keys[e.code]) {
      justPressed[e.code] = true;
    }
    keys[e.code] = true;

    if (e.code === 'KeyM') {
      audio.toggleMute();
      updateAudioButton();
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      if (!dom.overlayLeaderboard.classList.contains('hidden')) {
        closeLeaderboardModal();
      } else if (gameState === 'PLAYING') {
        setGameState('PAUSED');
      } else if (gameState === 'PAUSED') {
        setGameState('PLAYING');
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  // Auto-pause on tab switch or window blur
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && gameState === 'PLAYING') {
      setGameState('PAUSED', 'Otomatis dijeda saat tab berpindah agar karakter aman.');
    }
  });

  window.addEventListener('blur', () => {
    keys = {};
    if (gameState === 'PLAYING') {
      setGameState('PAUSED', 'Otomatis dijeda saat jendela kehilangan fokus.');
    }
  });

  // Touch support detection
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
    dom.touchControls.classList.remove('hidden');
  }
  dom.touchControls.querySelectorAll('.touch-btn').forEach((btn) => {
    const code = btn.dataset.key;
    btn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (!keys[code]) justPressed[code] = true;
      keys[code] = true;
    }, { passive: false });
    btn.addEventListener('touchend', (e) => {
      e.preventDefault();
      keys[code] = false;
    }, { passive: false });
  });

  // UI Button Bindings
  dom.btnAudio.addEventListener('click', () => {
    audio.toggleMute();
    updateAudioButton();
  });
  dom.btnSave.addEventListener('click', () => saveGame(false));
  dom.btnPause.addEventListener('click', () => {
    if (gameState === 'PLAYING') setGameState('PAUSED');
    else if (gameState === 'PAUSED') setGameState('PLAYING');
  });
  dom.btnLeaderboard.addEventListener('click', openLeaderboardModal);
  dom.btnTitleLeaderboard.addEventListener('click', openLeaderboardModal);
  dom.btnEndLeaderboard.addEventListener('click', openLeaderboardModal);
  dom.btnCloseLeaderboard.addEventListener('click', closeLeaderboardModal);
  dom.btnLbDone.addEventListener('click', closeLeaderboardModal);
  dom.btnRefreshLeaderboard.addEventListener('click', refreshLeaderboard);

  dom.btnStartNew.addEventListener('click', () => {
    Storage.savePlayerName(dom.playerNameInput.value);
    audio.ensureContext();
    initNewGame();
  });
  dom.btnContinueSave.addEventListener('click', () => {
    audio.ensureContext();
    loadLatestGame();
  });

  dom.btnResume.addEventListener('click', () => setGameState('PLAYING'));
  dom.btnPauseSave.addEventListener('click', () => saveGame(false));
  dom.btnPauseLoad.addEventListener('click', loadLatestGame);
  dom.btnPauseRestart.addEventListener('click', initNewGame);

  dom.btnSubmitScore.addEventListener('click', submitCurrentScore);
  dom.btnEndRestart.addEventListener('click', initNewGame);
  dom.btnEndContinue.addEventListener('click', () => {
    setGameState('PLAYING');
    showToast('Selamat melanjutkan eksplorasi Aethelgard!', 2.5);
  });

  // Main Loop
  let lastTs = performance.now();
  function frame(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    totalTime += dt;

    if (gameState === 'PLAYING') {
      elapsedPlayTime += dt;
      updatePlayer(dt);
      updateEnemies(dt);
      updateProjectiles(dt);
      updateDrops(dt);
      updateEffects(dt);
      updateCamera(dt);
      updateHud();
    } else {
      updateEffects(dt);
    }

    justPressed = {};

    renderer.render({
      zone: currentZone(),
      player,
      enemies,
      projectiles,
      drops,
      particles,
      floatingTexts,
      relic,
      camera,
      time: totalTime,
    });

    requestAnimationFrame(frame);
  }

  // Initialization
  dom.playerNameInput.value = Storage.loadPlayerName();
  updateAudioButton();
  refreshContinueButton();
  snapCamera();

  // Probe API status gently on startup
  if (Storage.isHttpOrigin()) {
    Storage.getLeaderboard()
      .then(() => setApiStatus('api-ok', 'API: Siap'))
      .catch(() => setApiStatus('api-warn', 'API: Offline'));
  } else {
    setApiStatus('api-warn', 'Mode Lokal (file://)');
  }

  requestAnimationFrame(frame);
})(window);
