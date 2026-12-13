(function (global) {
  'use strict';

  const Chronicles = (global.Chronicles = global.Chronicles || {});

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = canvas.width;
      this.height = canvas.height;
      this.ambientDots = [];
      for (let i = 0; i < 42; i++) {
        this.ambientDots.push({
          x: Math.random(),
          y: Math.random(),
          size: 1.5 + Math.random() * 2.5,
          speed: 0.015 + Math.random() * 0.035,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    render(state) {
      const ctx = this.ctx;
      const { zone, player, enemies, projectiles, drops, particles, floatingTexts, relic, camera, time } = state;
      const theme = zone.theme;

      ctx.save();

      // Sky gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, this.height);
      skyGrad.addColorStop(0, theme.skyTop);
      skyGrad.addColorStop(1, theme.skyBottom);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, this.width, this.height);

      // Parallax layer 1 (distant arches/mountains)
      this.drawParallax(ctx, camera.x, theme, zone.id, time);

      // Ambient particles
      this.drawAmbient(ctx, theme, time);

      // Apply camera + screen shake
      const shakeX = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake * 2 : 0;
      const shakeY = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake * 2 : 0;
      ctx.translate(-Math.round(camera.x + shakeX), -Math.round(camera.y + shakeY));

      // Tiles
      this.drawTiles(ctx, zone, camera, time);

      // Portals
      for (const p of zone.portals) {
        this.drawPortal(ctx, p, player, time);
      }

      // Checkpoints
      for (const cp of zone.checkpoints) {
        const active = player.checkpointZone === zone.id && player.activatedCheckpoints[cp.id];
        this.drawCheckpoint(ctx, cp, active, player, time);
      }

      // Chests
      for (const ch of zone.chests) {
        const opened = Boolean(player.openedChests[ch.id]);
        this.drawChest(ctx, ch, opened, player, time);
      }

      // Victory Relic
      if (relic && !relic.collected) {
        this.drawRelic(ctx, relic, time);
      }

      // Drops
      for (const d of drops) {
        this.drawDrop(ctx, d, time);
      }

      // Enemies
      for (const e of enemies) {
        this.drawEnemy(ctx, e, time);
      }

      // Player
      this.drawPlayer(ctx, player, time);

      // Projectiles
      for (const pr of projectiles) {
        this.drawProjectile(ctx, pr, time);
      }

      // Particles
      for (const pt of particles) {
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Floating texts
      ctx.textAlign = 'center';
      ctx.font = 'bold 13px "Segoe UI", sans-serif';
      for (const ft of floatingTexts) {
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.fillStyle = '#000';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;

      ctx.restore();
    }

    drawParallax(ctx, camX, theme, zoneId, time) {
      // Distant moon / crystal / rune halo
      ctx.save();
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = zoneId === 'outskirts' ? '#fef08a' : zoneId === 'cavern' ? '#38bdf8' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(760 - camX * 0.04, 110, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Far silhouettes
      ctx.fillStyle = theme.mountainFar;
      const farOffset = -(camX * 0.16) % 240;
      for (let x = farOffset - 240; x < this.width + 240; x += 240) {
        ctx.beginPath();
        ctx.moveTo(x, this.height);
        ctx.lineTo(x + 70, 230);
        ctx.lineTo(x + 150, 280);
        ctx.lineTo(x + 240, this.height);
        ctx.closePath();
        ctx.fill();
      }

      // Midground ancient pillars / stalactites
      ctx.fillStyle = theme.mountainNear;
      const nearOffset = -(camX * 0.34) % 180;
      for (let x = nearOffset - 180; x < this.width + 180; x += 180) {
        if (zoneId === 'cavern') {
          // Stalactites & crystals
          ctx.beginPath();
          ctx.moveTo(x + 20, 0);
          ctx.lineTo(x + 42, 130);
          ctx.lineTo(x + 64, 0);
          ctx.fill();

          ctx.fillRect(x + 110, 340, 22, 200);
        } else {
          // Ruined pillars
          ctx.fillRect(x + 40, 260, 26, 280);
          ctx.fillRect(x + 32, 250, 42, 14);
          if (zoneId === 'sanctum') {
            ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
            ctx.fillRect(x + 49, 290 + Math.sin(time * 2 + x) * 4, 8, 22);
            ctx.fillStyle = theme.mountainNear;
          }
        }
      }
    }

    drawAmbient(ctx, theme, time) {
      const color =
        theme.ambientParticle === 'leaf'
          ? 'rgba(134, 239, 172, 0.45)'
          : theme.ambientParticle === 'spore'
          ? 'rgba(56, 189, 248, 0.5)'
          : 'rgba(251, 191, 36, 0.55)';
      ctx.fillStyle = color;
      for (const dot of this.ambientDots) {
        const px = ((dot.x + time * dot.speed) % 1) * this.width;
        const py = ((dot.y + Math.sin(time + dot.phase) * 0.04 + 1) % 1) * this.height;
        ctx.beginPath();
        ctx.arc(px, py, dot.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawTiles(ctx, zone, camera, time) {
      const TILE = Chronicles.World.TILE;
      const startX = Math.max(0, Math.floor(camera.x / TILE) - 1);
      const endX = Math.min(zone.width - 1, Math.ceil((camera.x + this.width) / TILE) + 1);
      const startY = Math.max(0, Math.floor(camera.y / TILE) - 1);
      const endY = Math.min(zone.height - 1, Math.ceil((camera.y + this.height) / TILE) + 1);
      const theme = zone.theme;

      for (let ty = startY; ty <= endY; ty++) {
        for (let tx = startX; tx <= endX; tx++) {
          const ch = zone.grid[ty][tx];
          if (ch === '.') continue;
          const x = tx * TILE;
          const y = ty * TILE;

          if (ch === '#') {
            ctx.fillStyle = theme.stoneMain;
            ctx.fillRect(x, y, TILE, TILE);
            ctx.fillStyle = theme.stoneAccent;
            ctx.fillRect(x + 2, y + 4, 12, 8);
            ctx.fillRect(x + 17, y + 18, 11, 9);
            // Top trim if air/non-solid above
            const above = ty > 0 ? zone.grid[ty - 1][tx] : '#';
            if (above !== '#') {
              ctx.fillStyle = theme.stoneTop;
              ctx.fillRect(x, y, TILE, 5);
            }
            ctx.strokeStyle = 'rgba(0,0,0,0.22)';
            ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
          } else if (ch === '=') {
            ctx.fillStyle = theme.platform;
            ctx.fillRect(x, y, TILE, 9);
            ctx.fillStyle = 'rgba(255,255,255,0.22)';
            ctx.fillRect(x, y, TILE, 2);
          } else if (ch === '^') {
            ctx.fillStyle = '#e2e8f0';
            for (let s = 0; s < 3; s++) {
              const sx = x + s * 10 + 1;
              ctx.beginPath();
              ctx.moveTo(sx, y + TILE);
              ctx.lineTo(sx + 5, y + 10);
              ctx.lineTo(sx + 10, y + TILE);
              ctx.closePath();
              ctx.fill();
            }
          } else if (ch === '~') {
            const wave = Math.sin(time * 4 + tx) * 2;
            ctx.fillStyle = zone.id === 'sanctum' ? 'rgba(168, 85, 247, 0.55)' : 'rgba(14, 165, 233, 0.55)';
            ctx.fillRect(x, y + 6 + wave, TILE, TILE - 6);
          } else if (ch === 'T') {
            // Torch
            ctx.fillStyle = '#78350f';
            ctx.fillRect(x + 13, y + 14, 6, 18);
            const flicker = 6 + Math.sin(time * 14 + tx) * 2;
            const glow = ctx.createRadialGradient(x + 16, y + 11, 2, x + 16, y + 11, 34);
            glow.addColorStop(0, 'rgba(251, 191, 36, 0.45)');
            glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(x + 16, y + 11, 34, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#fb923c';
            ctx.beginPath();
            ctx.arc(x + 16, y + 11, flicker, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(x + 16, y + 11, flicker * 0.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    drawPortal(ctx, p, player, time) {
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      const pulse = 1 + Math.sin(time * 4) * 0.08;

      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34 * pulse);
      grad.addColorStop(0, '#e0f2fe');
      grad.addColorStop(0.5, '#38bdf8');
      grad.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 24 * pulse, 32 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 16, 26, 0, 0, Math.PI * 2);
      ctx.stroke();

      const dist = Math.hypot(player.x + player.w / 2 - cx, player.y + player.h / 2 - cy);
      if (dist < 110) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(cx - 82, p.y - 26, 164, 20);
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 11px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(p.label, cx, p.y - 12);
      }
    }

    drawCheckpoint(ctx, cp, isActive, player, time) {
      const x = cp.x;
      const y = cp.y;
      // Stone pedestal
      ctx.fillStyle = '#64748b';
      ctx.fillRect(x - 14, y - 10, 28, 10);
      ctx.fillStyle = '#475569';
      ctx.fillRect(x - 9, y - 42, 18, 32);

      // Floating crystal
      const bob = Math.sin(time * 3.5) * 4;
      ctx.fillStyle = isActive ? '#22d3ee' : '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(x, y - 62 + bob);
      ctx.lineTo(x + 9, y - 50 + bob);
      ctx.lineTo(x, y - 38 + bob);
      ctx.lineTo(x - 9, y - 50 + bob);
      ctx.closePath();
      ctx.fill();

      if (isActive) {
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y - 50 + bob, 16 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }

      const dist = Math.hypot(player.x + player.w / 2 - x, player.y + player.h - y);
      if (dist < 80) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(x - 76, y - 86, 152, 20);
        ctx.fillStyle = '#67e8f9';
        ctx.font = 'bold 11px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('[E] ' + cp.name + ' (Pulih)', x, y - 72);
      }
    }

    drawChest(ctx, ch, opened, player, time) {
      const x = ch.x - 16;
      const y = ch.y - 24;
      ctx.fillStyle = opened ? '#78350f' : '#b45309';
      ctx.fillRect(x, y + 6, 32, 18);
      ctx.fillStyle = opened ? '#92400e' : '#f59e0b';
      ctx.fillRect(x - 1, opened ? y - 2 : y, 34, 9);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(x + 13, y + 7, 6, 7);

      if (!opened) {
        const pulse = 0.4 + Math.sin(time * 5) * 0.25;
        ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 3, y - 3, 38, 30);

        const dist = Math.hypot(player.x + player.w / 2 - ch.x, player.y + player.h - ch.y);
        if (dist < 85) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.fillRect(ch.x - 58, y - 24, 116, 18);
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 11px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('[E / Pedang] Buka', ch.x, y - 11);
        }
      }
    }

    drawRelic(ctx, relic, time) {
      const bob = Math.sin(time * 4) * 5;
      const cx = relic.x;
      const cy = relic.y + bob;
      const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 42);
      glow.addColorStop(0, 'rgba(253, 224, 71, 0.8)');
      glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, 42, 0, Math.PI * 2);
      ctx.fill();

      // Golden Crown
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(cx - 16, cy + 10);
      ctx.lineTo(cx - 18, cy - 10);
      ctx.lineTo(cx - 7, cy - 1);
      ctx.lineTo(cx, cy - 15);
      ctx.lineTo(cx + 7, cy - 1);
      ctx.lineTo(cx + 18, cy - 10);
      ctx.lineTo(cx + 16, cy + 10);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 12px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Mahkota Fajar (Sentuh untuk Menang!)', cx, cy - 26);
    }

    drawDrop(ctx, d, time) {
      const bob = Math.sin(time * 6 + d.x) * 2.5;
      const cy = d.y + bob;
      if (d.kind === 'gold') {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(d.x, cy, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (d.kind === 'xp') {
        ctx.fillStyle = '#c084fc';
        ctx.beginPath();
        ctx.moveTo(d.x, cy - 7);
        ctx.lineTo(d.x + 6, cy);
        ctx.lineTo(d.x, cy + 7);
        ctx.lineTo(d.x - 6, cy);
        ctx.closePath();
        ctx.fill();
      } else if (d.kind === 'heal') {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(d.x, cy, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillRect(d.x - 1.5, cy - 4, 3, 8);
        ctx.fillRect(d.x - 4, cy - 1.5, 8, 3);
      } else if (d.kind === 'mana') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(d.x, cy, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(d.x - 2, cy - 2, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawPlayer(ctx, p, time) {
      // Dash afterimages
      for (const img of p.dashAfterimages) {
        ctx.save();
        ctx.globalAlpha = img.alpha * 0.45;
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(img.x, img.y, p.w, p.h);
        ctx.restore();
      }

      if (p.invulnTimer > 0 && Math.floor(time * 20) % 2 === 0 && p.dashTimer <= 0) {
        return; // i-frame blink
      }

      ctx.save();
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      ctx.translate(cx, cy);
      ctx.scale(p.facing, 1);

      const flash = p.hitFlash > 0;
      const walkBob = p.onGround && Math.abs(p.vx) > 15 ? Math.sin(p.animTime * 14) * 2 : 0;

      // Flowing crimson scarf/cape
      ctx.fillStyle = flash ? '#ffffff' : '#dc2626';
      ctx.beginPath();
      ctx.moveTo(-4, -8);
      ctx.lineTo(-17 - Math.min(8, Math.abs(p.vx) * 0.03), 4 + Math.sin(time * 12) * 3);
      ctx.lineTo(-4, 10);
      ctx.closePath();
      ctx.fill();

      // Legs
      const stride = p.onGround && Math.abs(p.vx) > 15 ? Math.sin(p.animTime * 15) * 4 : 0;
      ctx.fillStyle = flash ? '#ffffff' : '#1e293b';
      ctx.fillRect(-7 + stride, 10, 5, 8);
      ctx.fillRect(2 - stride, 10, 5, 8);

      // Tunic / armor body
      ctx.fillStyle = flash ? '#ffffff' : '#2563eb';
      ctx.fillRect(-8, -6 + walkBob, 16, 17);
      ctx.fillStyle = flash ? '#ffffff' : '#f59e0b';
      ctx.fillRect(-8, 4 + walkBob, 16, 3); // Golden belt

      // Head / knight hood
      ctx.fillStyle = flash ? '#ffffff' : '#e2e8f0';
      ctx.beginPath();
      ctx.arc(0, -12 + walkBob, 8.5, 0, Math.PI * 2);
      ctx.fill();

      // Hair/hood crest
      ctx.fillStyle = flash ? '#ffffff' : '#1d4ed8';
      ctx.fillRect(-9, -20 + walkBob, 18, 6);

      // Eyes
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(2, -14 + walkBob, 4, 3);

      // Sword (resting or slashing)
      if (p.slashTimer > 0) {
        const progress = 1 - p.slashTimer / 0.18;
        const angle = -1.2 + progress * 2.4;
        ctx.save();
        ctx.rotate(angle);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(8, -3, 28, 5);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(6, -6, 4, 11);
        ctx.restore();

        // Crescent slash arc
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.88)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(8, 0, 34, -0.9, 0.9);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(7, -1 + walkBob, 14, 3.5);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(6, -3 + walkBob, 3, 7);
      }

      ctx.restore();
    }

    drawEnemy(ctx, e, time) {
      ctx.save();
      const flash = e.hitFlash > 0;
      const cx = e.x + e.w / 2;
      const cy = e.y + e.h / 2;

      if (e.isBoss && e.bossEnraged) {
        ctx.strokeStyle = `rgba(217, 70, 239, ${0.4 + Math.sin(time * 8) * 0.25})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, 38, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = flash ? '#ffffff' : e.color;

      if (e.type === 'slime') {
        const squash = Math.sin(time * 7 + e.x) * 2;
        ctx.beginPath();
        ctx.ellipse(cx, e.y + e.h - 9, e.w / 2 + squash, e.h / 2 - squash * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#052e16';
        ctx.fillRect(cx + e.facing * 4 - 4, cy - 2, 3, 4);
        ctx.fillRect(cx + e.facing * 4 + 2, cy - 2, 3, 4);
      } else if (e.type === 'wisp') {
        const hover = Math.sin(time * 6 + e.x) * 3;
        ctx.beginPath();
        ctx.arc(cx, cy + hover, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(cx + e.facing * 3, cy + hover - 1, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Humanoid / Golem / Boss
        ctx.fillRect(e.x + 2, e.y + 8, e.w - 4, e.h - 8);
        // Head / Horns
        ctx.fillStyle = flash ? '#ffffff' : '#1e293b';
        ctx.fillRect(e.x + 4, e.y, e.w - 8, 12);
        if (e.isBoss) {
          ctx.fillStyle = flash ? '#ffffff' : '#f59e0b';
          ctx.beginPath();
          ctx.moveTo(e.x + 4, e.y + 4);
          ctx.lineTo(e.x - 6, e.y - 12);
          ctx.lineTo(e.x + 12, e.y + 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(e.x + e.w - 4, e.y + 4);
          ctx.lineTo(e.x + e.w + 6, e.y - 12);
          ctx.lineTo(e.x + e.w - 12, e.y + 2);
          ctx.fill();
        }
        // Glowing eyes
        ctx.fillStyle = e.isBoss ? '#f43f5e' : '#fef08a';
        const eyeX = e.facing > 0 ? cx + 2 : cx - 8;
        ctx.fillRect(eyeX, e.y + 4, 6, 3);
      }

      // Enemy floating HP bar when recently damaged (non-boss; boss has main HUD bar)
      if (!e.isBoss && e.hp < e.maxHp && e.hpBarTimer > 0) {
        const bw = Math.max(28, e.w);
        const bx = cx - bw / 2;
        const by = e.y - 10;
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(bx, by, bw, 5);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(bx + 1, by + 1, Math.max(0, ((bw - 2) * e.hp) / e.maxHp), 3);
      }

      ctx.restore();
    }

    drawProjectile(ctx, pr) {
      ctx.save();
      const grad = ctx.createRadialGradient(pr.x, pr.y, 1, pr.x, pr.y, pr.radius * 2);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, pr.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius * 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  Chronicles.Renderer = Renderer;
})(window);
