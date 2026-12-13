(function (global) {
  'use strict';

  const Chronicles = (global.Chronicles = global.Chronicles || {});

  const TILE = 32;

  function createEmptyGrid(width, height) {
    const grid = [];
    for (let y = 0; y < height; y++) {
      grid.push(new Array(width).fill('.'));
    }
    return grid;
  }

  function fillRect(grid, x, y, w, h, ch) {
    const maxY = grid.length;
    const maxX = grid[0].length;
    for (let py = Math.max(0, y); py < Math.min(maxY, y + h); py++) {
      for (let px = Math.max(0, x); px < Math.min(maxX, x + w); px++) {
        grid[py][px] = ch;
      }
    }
  }

  function buildOutskirts() {
    const W = 84;
    const H = 20;
    const g = createEmptyGrid(W, H);

    // Outer boundary walls & ceiling lip
    fillRect(g, 0, 0, 2, H, '#');
    fillRect(g, W - 2, 0, 2, 13, '#');
    fillRect(g, 0, 0, W, 1, '#');

    // Main terrain segments
    fillRect(g, 0, 17, 20, 3, '#'); // Start & Checkpoint
    fillRect(g, 20, 18, 5, 2, '~'); // Small shallow water/pit with bridge
    fillRect(g, 20, 16, 5, 1, '='); // Wooden bridge over pit
    fillRect(g, 25, 17, 16, 3, '#'); // Mid ruins ground

    // Ruined steps & upper alcove for Whetstone
    fillRect(g, 26, 14, 4, 1, '=');
    fillRect(g, 30, 12, 6, 1, '#');

    // Secret high canopy reachable via Double Jump
    fillRect(g, 14, 11, 4, 1, '=');
    fillRect(g, 15, 7, 5, 1, '#');

    // Chasm with floating ruin stones
    fillRect(g, 41, 19, 10, 1, '~');
    fillRect(g, 42, 16, 3, 1, '=');
    fillRect(g, 47, 14, 3, 1, '=');

    // East terrace & Zephyr Boots climb
    fillRect(g, 51, 17, 33, 3, '#');
    fillRect(g, 56, 14, 4, 1, '=');
    fillRect(g, 61, 11, 6, 1, '#');
    // Spike trap under east platform
    fillRect(g, 61, 16, 4, 1, '^');

    // Archway frame near Cavern entrance
    fillRect(g, 79, 12, 3, 2, '#');

    // Torches
    g[16][6] = 'T';
    g[16][16] = 'T';
    g[16][29] = 'T';
    g[11][33] = 'T';
    g[16][54] = 'T';
    g[10][64] = 'T';
    g[16][78] = 'T';

    return {
      id: 'outskirts',
      name: 'Ruined Outskirts',
      subtitle: 'Reruntuhan Hutan Kuno',
      theme: {
        skyTop: '#0f2537',
        skyBottom: '#1c4d5e',
        mountainFar: '#163847',
        mountainNear: '#1e4b52',
        stoneMain: '#475569',
        stoneTop: '#22c55e',
        stoneAccent: '#64748b',
        platform: '#92400e',
        ambientParticle: 'leaf',
      },
      width: W,
      height: H,
      grid: g,
      spawn: { x: 4 * TILE, y: 15 * TILE },
      checkpoints: [
        { id: 'cp_outskirts', name: 'Altar Reruntuhan', x: 7 * TILE, y: 17 * TILE },
      ],
      chests: [
        {
          id: 'chest_whetstone',
          x: 32 * TILE,
          y: 12 * TILE,
          rewardType: 'sword',
          amount: 5,
          label: 'Batu Asah Kuno (+5 Sword DMG)',
        },
        {
          id: 'chest_dash',
          x: 64 * TILE,
          y: 11 * TILE,
          rewardType: 'dash',
          amount: 1,
          label: 'Sepatu Zephyr (Membuka Shadow Dash!)',
        },
        {
          id: 'chest_outskirts_heart',
          x: 17 * TILE,
          y: 7 * TILE,
          rewardType: 'maxhp',
          amount: 25,
          label: 'Kristal Hati (+25 Max HP)',
        },
      ],
      portals: [
        {
          id: 'to_cavern',
          x: 81 * TILE,
          y: 15 * TILE,
          w: 2 * TILE,
          h: 2 * TILE,
          targetZone: 'cavern',
          targetX: 4 * TILE,
          targetY: 15 * TILE,
          label: 'Menuju Sunken Cavern',
        },
      ],
      spawns: [
        { type: 'slime', x: 15 * TILE, y: 16 * TILE },
        { type: 'goblin', x: 28 * TILE, y: 16 * TILE },
        { type: 'slime', x: 34 * TILE, y: 11 * TILE },
        { type: 'wisp', x: 46 * TILE, y: 10 * TILE },
        { type: 'goblin', x: 55 * TILE, y: 16 * TILE },
        { type: 'sentinel', x: 72 * TILE, y: 16 * TILE },
      ],
    };
  }

  function buildCavern() {
    const W = 84;
    const H = 20;
    const g = createEmptyGrid(W, H);

    // Ceiling & walls
    fillRect(g, 0, 0, W, 2, '#');
    fillRect(g, 0, 0, 2, 13, '#');
    fillRect(g, W - 2, 0, 2, 10, '#');
    fillRect(g, W - 2, 15, 2, 5, '#');

    // Entrance ledge
    fillRect(g, 0, 17, 17, 3, '#');

    // Crystal chasm 1 with stepping stones
    fillRect(g, 17, 19, 10, 1, '~');
    fillRect(g, 18, 16, 3, 1, '=');
    fillRect(g, 23, 14, 3, 1, '=');

    // Central crystal floor & spire
    fillRect(g, 27, 17, 27, 3, '#');
    fillRect(g, 33, 14, 4, 1, '=');
    fillRect(g, 38, 12, 4, 1, '=');
    fillRect(g, 42, 10, 6, 1, '#'); // Double Jump Sigil Pedestal
    fillRect(g, 49, 13, 3, 1, '=');

    // Spikes under spire
    fillRect(g, 36, 16, 4, 1, '^');

    // Dash grotto chasm (x=54..61)
    fillRect(g, 54, 19, 8, 1, '~');
    fillRect(g, 56, 16, 2, 1, '='); // Safe stepping stone if dash isn't used
    fillRect(g, 62, 17, 22, 3, '#');

    // Ascending east ledges to Sanctum
    fillRect(g, 71, 15, 4, 1, '=');
    fillRect(g, 76, 14, 8, 6, '#');

    // Torches
    g[16][8] = 'T';
    g[16][29] = 'T';
    g[9][45] = 'T';
    g[16][51] = 'T';
    g[16][66] = 'T';
    g[13][79] = 'T';

    return {
      id: 'cavern',
      name: 'Sunken Cavern',
      subtitle: 'Gua Kristal Bawah Tanah',
      theme: {
        skyTop: '#071426',
        skyBottom: '#0f2b46',
        mountainFar: '#0b2239',
        mountainNear: '#133452',
        stoneMain: '#334155',
        stoneTop: '#38bdf8',
        stoneAccent: '#475569',
        platform: '#0e7490',
        ambientParticle: 'spore',
      },
      width: W,
      height: H,
      grid: g,
      spawn: { x: 4 * TILE, y: 15 * TILE },
      checkpoints: [
        { id: 'cp_cavern', name: 'Mata Air Kristal', x: 8 * TILE, y: 17 * TILE },
      ],
      chests: [
        {
          id: 'chest_djump',
          x: 45 * TILE,
          y: 10 * TILE,
          rewardType: 'doubleJump',
          amount: 1,
          label: 'Sigil Bersayap (Membuka Double Jump!)',
        },
        {
          id: 'chest_grimoire',
          x: 66 * TILE,
          y: 17 * TILE,
          rewardType: 'magic',
          amount: 6,
          label: 'Grimoire Arcane (+30 Max MP & +6 Magic DMG)',
        },
      ],
      portals: [
        {
          id: 'to_outskirts',
          x: 1.5 * TILE,
          y: 15 * TILE,
          w: 2 * TILE,
          h: 2 * TILE,
          targetZone: 'outskirts',
          targetX: 78 * TILE,
          targetY: 15 * TILE,
          label: 'Kembali ke Ruined Outskirts',
        },
        {
          id: 'to_sanctum',
          x: 80.5 * TILE,
          y: 12 * TILE,
          w: 2 * TILE,
          h: 2 * TILE,
          targetZone: 'sanctum',
          targetX: 4 * TILE,
          targetY: 15 * TILE,
          label: 'Masuk Ancient Sanctum',
        },
      ],
      spawns: [
        { type: 'wisp', x: 21 * TILE, y: 10 * TILE },
        { type: 'stalker', x: 31 * TILE, y: 16 * TILE },
        { type: 'wisp', x: 42 * TILE, y: 6 * TILE },
        { type: 'sentinel', x: 48 * TILE, y: 16 * TILE },
        { type: 'stalker', x: 68 * TILE, y: 16 * TILE },
        { type: 'wisp', x: 74 * TILE, y: 10 * TILE },
      ],
    };
  }

  function buildSanctum() {
    const W = 86;
    const H = 20;
    const g = createEmptyGrid(W, H);

    // Temple walls & vaulted ceiling
    fillRect(g, 0, 0, W, 2, '#');
    fillRect(g, 0, 0, 2, 13, '#');
    fillRect(g, W - 2, 0, 2, H, '#');

    // Vestibule + Checkpoint
    fillRect(g, 0, 17, 16, 3, '#');

    // Spike trench gauntlet with elevated arcane platforms
    fillRect(g, 16, 18, 28, 2, '#');
    fillRect(g, 16, 17, 28, 1, '^');
    fillRect(g, 18, 15, 7, 1, '#');
    fillRect(g, 27, 13, 6, 1, '=');
    fillRect(g, 35, 15, 7, 1, '#');

    // High Double Jump gallery
    fillRect(g, 21, 10, 3, 1, '=');
    fillRect(g, 26, 7, 9, 1, '#');

    // Threshold before boss chamber
    fillRect(g, 44, 17, 42, 3, '#');

    // Boss Chamber tactical platforms (x=54..80)
    fillRect(g, 55, 13, 5, 1, '=');
    fillRect(g, 74, 13, 5, 1, '=');

    // Torches
    g[16][6] = 'T';
    g[16][12] = 'T';
    g[14][21] = 'T';
    g[6][30] = 'T';
    g[14][38] = 'T';
    g[16][48] = 'T';
    g[16][58] = 'T';
    g[16][76] = 'T';

    return {
      id: 'sanctum',
      name: 'Ancient Sanctum',
      subtitle: 'Kuil Agung Terkutuk',
      theme: {
        skyTop: '#160b24',
        skyBottom: '#2d1444',
        mountainFar: '#241038',
        mountainNear: '#361852',
        stoneMain: '#443652',
        stoneTop: '#f59e0b',
        stoneAccent: '#6b5380',
        platform: '#b45309',
        ambientParticle: 'ember',
      },
      width: W,
      height: H,
      grid: g,
      spawn: { x: 4 * TILE, y: 15 * TILE },
      bossArenaStartX: 50 * TILE,
      checkpoints: [
        { id: 'cp_sanctum', name: 'Serambi Kuil Suci', x: 9 * TILE, y: 17 * TILE },
      ],
      chests: [
        {
          id: 'chest_sunfire',
          x: 28 * TILE,
          y: 7 * TILE,
          rewardType: 'sword',
          amount: 8,
          label: 'Pedang Api Surya (+8 Sword DMG)',
        },
        {
          id: 'chest_sanctum_heart',
          x: 32 * TILE,
          y: 7 * TILE,
          rewardType: 'relicHeart',
          amount: 35,
          label: 'Jantung Cahaya (+35 Max HP & +1 Soul)',
        },
      ],
      portals: [
        {
          id: 'to_cavern_back',
          x: 1.5 * TILE,
          y: 15 * TILE,
          w: 2 * TILE,
          h: 2 * TILE,
          targetZone: 'cavern',
          targetX: 78 * TILE,
          targetY: 12 * TILE,
          label: 'Kembali ke Sunken Cavern',
        },
      ],
      spawns: [
        { type: 'knight', x: 21 * TILE, y: 14 * TILE },
        { type: 'wisp', x: 30 * TILE, y: 10 * TILE },
        { type: 'knight', x: 38 * TILE, y: 14 * TILE },
        { type: 'wisp', x: 46 * TILE, y: 12 * TILE },
        { type: 'boss_malakor', x: 70 * TILE, y: 14 * TILE },
      ],
    };
  }

  function createWorld() {
    const zones = {
      outskirts: buildOutskirts(),
      cavern: buildCavern(),
      sanctum: buildSanctum(),
    };
    return {
      TILE,
      zones,
      zoneOrder: ['outskirts', 'cavern', 'sanctum'],
    };
  }

  function getTile(zone, tx, ty) {
    if (tx < 0 || tx >= zone.width) return '#';
    if (ty < 0) return '#';
    if (ty >= zone.height) return '~';
    return zone.grid[ty][tx];
  }

  function isSolid(ch) {
    return ch === '#';
  }

  function isPlatform(ch) {
    return ch === '=';
  }

  function isHazard(ch) {
    return ch === '^' || ch === '~';
  }

  Chronicles.World = {
    TILE,
    createWorld,
    getTile,
    isSolid,
    isPlatform,
    isHazard,
  };
})(window);
