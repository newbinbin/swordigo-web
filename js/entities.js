(function (global) {
  'use strict';

  const Chronicles = (global.Chronicles = global.Chronicles || {});

  function rectsOverlap(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  function createPlayer(zoneId, x, y) {
    return {
      x,
      y,
      w: 24,
      h: 36,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      jumpsUsed: 0,

      // Combat & stats
      hp: 100,
      maxHp: 100,
      mp: 60,
      maxMp: 60,
      mpRegen: 6.5,
      lives: 3,
      maxLives: 5,
      level: 1,
      xp: 0,
      xpToNext: 100,
      gold: 0,
      score: 0,
      kills: 0,
      swordDmg: 16,
      magicDmg: 24,

      // Progression abilities & world flags
      canDash: false,
      canDoubleJump: false,
      openedChests: {},
      activatedCheckpoints: { cp_outskirts: true },
      discoveredZones: { outskirts: true },
      bossDefeated: false,
      victoryClaimed: false,

      // Respawn tracking
      checkpointZone: zoneId || 'outskirts',
      checkpointX: x,
      checkpointY: y,
      safeZone: zoneId || 'outskirts',
      safeX: x,
      safeY: y,

      // Action timers
      slashTimer: 0,
      slashCooldown: 0,
      slashHitIds: {},
      magicCooldown: 0,
      dashTimer: 0,
      dashCooldown: 0,
      invulnTimer: 0,
      hitFlash: 0,
      animTime: 0,
      dashAfterimages: [],
    };
  }

  const ENEMY_TEMPLATES = {
    slime: {
      name: 'Ruin Slime',
      w: 26,
      h: 22,
      hp: 36,
      speed: 58,
      dmg: 12,
      xp: 22,
      gold: 8,
      score: 45,
      flying: false,
      ranged: false,
      kbResist: 0.1,
      color: '#4ade80',
    },
    goblin: {
      name: 'Goblin Raider',
      w: 24,
      h: 34,
      hp: 54,
      speed: 96,
      dmg: 16,
      xp: 34,
      gold: 14,
      score: 75,
      flying: false,
      ranged: false,
      kbResist: 0.2,
      color: '#f97316',
    },
    wisp: {
      name: 'Arcane Wisp',
      w: 24,
      h: 24,
      hp: 42,
      speed: 65,
      dmg: 14,
      xp: 38,
      gold: 15,
      score: 85,
      flying: true,
      ranged: true,
      kbResist: 0.2,
      color: '#c084fc',
    },
    sentinel: {
      name: 'Stone Sentinel',
      w: 34,
      h: 44,
      hp: 110,
      speed: 54,
      dmg: 22,
      xp: 75,
      gold: 30,
      score: 160,
      flying: false,
      ranged: false,
      kbResist: 0.65,
      color: '#94a3b8',
    },
    stalker: {
      name: 'Shadow Stalker',
      w: 26,
      h: 32,
      hp: 72,
      speed: 135,
      dmg: 19,
      xp: 55,
      gold: 22,
      score: 120,
      flying: false,
      ranged: false,
      kbResist: 0.25,
      color: '#38bdf8',
    },
    knight: {
      name: 'Sanctum Knight',
      w: 28,
      h: 40,
      hp: 125,
      speed: 92,
      dmg: 24,
      xp: 85,
      gold: 36,
      score: 185,
      flying: false,
      ranged: false,
      kbResist: 0.55,
      color: '#f59e0b',
    },
    boss_malakor: {
      name: 'Malakor, Warden of the Sanctum',
      w: 44,
      h: 58,
      hp: 380,
      speed: 115,
      dmg: 28,
      xp: 350,
      gold: 200,
      score: 1200,
      flying: false,
      ranged: true,
      isBoss: true,
      kbResist: 0.88,
      color: '#d946ef',
    },
  };

  let nextEnemyUid = 1;

  function spawnEnemiesForZone(zone, bossDefeated) {
    const list = [];
    for (const s of zone.spawns) {
      if (s.type === 'boss_malakor' && bossDefeated) continue;
      const tpl = ENEMY_TEMPLATES[s.type];
      if (!tpl) continue;
      list.push({
        uid: 'e_' + (nextEnemyUid++),
        type: s.type,
        name: tpl.name,
        x: s.x,
        y: s.y - tpl.h,
        homeX: s.x,
        homeY: s.y - tpl.h,
        w: tpl.w,
        h: tpl.h,
        vx: 0,
        vy: 0,
        facing: -1,
        hp: tpl.hp,
        maxHp: tpl.hp,
        speed: tpl.speed,
        dmg: tpl.dmg,
        xp: tpl.xp,
        gold: tpl.gold,
        score: tpl.score,
        flying: tpl.flying,
        ranged: tpl.ranged,
        isBoss: Boolean(tpl.isBoss),
        kbResist: tpl.kbResist,
        color: tpl.color,
        onGround: false,
        patrolDir: 1,
        aiTimer: Math.random() * 1.2,
        attackCooldown: 1.0,
        invulnTimer: 0,
        hitFlash: 0,
        hpBarTimer: 0,
        bossState: 'idle',
        bossActive: false,
        bossEnraged: false,
      });
    }
    return list;
  }

  function moveAndCollideAxis(entity, zone, dx, dy, ignorePlatforms) {
    const TILE = Chronicles.World.TILE;
    const getTile = Chronicles.World.getTile;
    const isSolid = Chronicles.World.isSolid;
    const isPlatform = Chronicles.World.isPlatform;

    if (dx !== 0) {
      entity.x += dx;
      const topTile = Math.floor(entity.y / TILE);
      const bottomTile = Math.floor((entity.y + entity.h - 0.01) / TILE);
      if (dx > 0) {
        const rightTile = Math.floor((entity.x + entity.w) / TILE);
        for (let ty = topTile; ty <= bottomTile; ty++) {
          if (isSolid(getTile(zone, rightTile, ty))) {
            entity.x = rightTile * TILE - entity.w - 0.01;
            entity.vx = 0;
            break;
          }
        }
      } else {
        const leftTile = Math.floor(entity.x / TILE);
        for (let ty = topTile; ty <= bottomTile; ty++) {
          if (isSolid(getTile(zone, leftTile, ty))) {
            entity.x = (leftTile + 1) * TILE + 0.01;
            entity.vx = 0;
            break;
          }
        }
      }
    }

    if (dy !== 0) {
      const prevBottom = entity.y + entity.h;
      entity.y += dy;
      const leftTile = Math.floor(entity.x / TILE);
      const rightTile = Math.floor((entity.x + entity.w - 0.01) / TILE);

      if (dy > 0) {
        entity.onGround = false;
        const bottomTile = Math.floor((entity.y + entity.h) / TILE);
        for (let tx = leftTile; tx <= rightTile; tx++) {
          const ch = getTile(zone, tx, bottomTile);
          const tileTop = bottomTile * TILE;
          if (isSolid(ch)) {
            entity.y = tileTop - entity.h - 0.01;
            entity.vy = 0;
            entity.onGround = true;
            break;
          }
          if (!ignorePlatforms && isPlatform(ch) && prevBottom <= tileTop + 6) {
            entity.y = tileTop - entity.h - 0.01;
            entity.vy = 0;
            entity.onGround = true;
            break;
          }
        }
      } else {
        const topTile = Math.floor(entity.y / TILE);
        for (let tx = leftTile; tx <= rightTile; tx++) {
          if (isSolid(getTile(zone, tx, topTile))) {
            entity.y = (topTile + 1) * TILE + 0.01;
            entity.vy = 0;
            break;
          }
        }
      }
    }
  }

  function hasGroundAhead(entity, zone, dir) {
    const TILE = Chronicles.World.TILE;
    const probeX = dir > 0 ? entity.x + entity.w + 4 : entity.x - 4;
    const tx = Math.floor(probeX / TILE);
    const ty = Math.floor((entity.y + entity.h + 6) / TILE);
    const ch = Chronicles.World.getTile(zone, tx, ty);
    return Chronicles.World.isSolid(ch) || Chronicles.World.isPlatform(ch);
  }

  function checkHazardOverlap(entity, zone) {
    const TILE = Chronicles.World.TILE;
    const left = Math.floor((entity.x + 3) / TILE);
    const right = Math.floor((entity.x + entity.w - 3) / TILE);
    const top = Math.floor((entity.y + 4) / TILE);
    const bottom = Math.floor((entity.y + entity.h - 2) / TILE);
    for (let ty = top; ty <= bottom; ty++) {
      for (let tx = left; tx <= right; tx++) {
        const ch = Chronicles.World.getTile(zone, tx, ty);
        if (Chronicles.World.isHazard(ch)) {
          return ch;
        }
      }
    }
    return null;
  }

  Chronicles.Entities = {
    rectsOverlap,
    createPlayer,
    spawnEnemiesForZone,
    moveAndCollideAxis,
    hasGroundAhead,
    checkHazardOverlap,
  };
})(window);
