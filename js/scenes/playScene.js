(function (global) {
  "use strict";

  class PlayScene {
    constructor(game) {
      this.game = game;
      this.bgStars = Array.from({ length: 45 }, () => ({
        x: Math.random() * game.width,
        y: Math.random() * game.height,
        r: 1 + Math.random() * 1.5,
        speed: 14 + Math.random() * 28,
      }));
      this.reset();
    }

    getCurrentLevelConfig() {
      const levels = this.game.config.levels;
      return levels[Math.min(this.levelIndex, levels.length - 1)];
    }

    buildZones() {
      const { arena, zones } = this.game.config;
      const halfW = arena.width / 2;
      const halfH = arena.height / 2;
      return zones.map((z) => ({
        ...z,
        x: arena.x + z.col * halfW,
        y: arena.y + z.row * halfH,
        width: halfW,
        height: halfH,
      }));
    }

    getZoneAt(x, y) {
      return (
        this.zones.find(
          (z) => x >= z.x && x < z.x + z.width && y >= z.y && y < z.y + z.height
        ) || null
      );
    }

    reset() {
      const { arena, player, timer } = this.game.config;
      this.arena = arena;
      this.zones = this.buildZones();
      this.player = new global.Player(
        arena.x + arena.width / 2,
        arena.y + arena.height - 56,
        player
      );
      this.activeZone = this.getZoneAt(this.player.x, this.player.y);
      this.score = 0;
      this.lives = player.lives;
      this.maxLives = player.lives;
      this.timeLeft = timer.duration;
      this.levelIndex = 0;
      this.paused = false;
      this.items = [];
      this.particles = [];
      this.attackWaves = [];
      this.abilityCooldowns = {};
      this.spawnTimer = 0.4;
      this.shakeTime = 0;
      this.wallFlash = 0;
    }

    enter() {
      this.reset();
    }

    update(dt) {
      const input = this.game.input;

      if (input.wasPressed("KeyP") || input.wasPressed("Escape")) {
        this.paused = !this.paused;
      }
      if (this.paused) return;

      const { arena, player: playerCfg, scoring, levels } = this.game.config;
      const levelCfg = this.getCurrentLevelConfig();

      // Countdown timer
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0) {
        const objectiveCompleted = this.score >= levelCfg.targetScore;
        this.game.setBestScore(this.score);
        this.game.scenes.switchTo("gameover", {
          score: this.score,
          level: levelCfg.level,
          reason: objectiveCompleted ? "Level Clear!" : "Time's Up!",
        });
        return;
      }

      if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);

      // Background parallax
      for (const s of this.bgStars) {
        s.y += s.speed * dt;
        if (s.y > this.game.height + 3) {
          s.y = -3;
          s.x = Math.random() * this.game.width;
        }
      }

      // Player movement (WASD / Arrow keys) & arena boundary collision
      const hitWall = this.player.update(dt, input, arena);
      if (hitWall.left || hitWall.right || hitWall.top || hitWall.bottom) {
        this.wallFlash = 0.16;
      } else if (this.wallFlash > 0) {
        this.wallFlash = Math.max(0, this.wallFlash - dt);
      }

      // Detect which zone the player is currently inside
      const nextZone = this.getZoneAt(this.player.x, this.player.y);
      if (nextZone && this.activeZone && nextZone.id !== this.activeZone.id) {
        // Award points when entering a new zone
        this.score += scoring.zoneEnter;
        this.spawnBurst(this.player.x, this.player.y, nextZone.labelColor, 6);
        this.checkLevelUp(levels, scoring);
      }
      this.activeZone = nextZone;

      // Tick zone ability cooldowns
      for (const id of Object.keys(this.abilityCooldowns)) {
        if (this.abilityCooldowns[id] > 0) {
          this.abilityCooldowns[id] = Math.max(0, this.abilityCooldowns[id] - dt);
        }
      }

      // Trigger only the ability connected to the current active zone
      if (input.wasPressed("Space") || input.pointer.clicked) {
        this.activateZoneAbility(scoring);
      }

      // Update expanding Red Zone attack shockwaves
      for (let i = this.attackWaves.length - 1; i >= 0; i--) {
        const w = this.attackWaves[i];
        w.life -= dt;
        w.radius = w.maxRadius * (1 - w.life / w.maxLife);
        if (w.life <= 0) {
          this.attackWaves.splice(i, 1);
        }
      }

      // Spawn stars and meteors using level settings
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnItem(levelCfg);
        this.spawnTimer = levelCfg.spawnInterval;
      }

      // Update items & collisions
      for (let i = this.items.length - 1; i >= 0; i--) {
        const item = this.items[i];
        item.y += item.speed * dt;
        item.rot += item.rotSpeed * dt;

        const dist = Math.hypot(item.x - this.player.x, item.y - this.player.y);
        if (dist < item.radius + this.player.radius) {
          if (item.type === "star") {
            this.score += scoring.star;
            this.spawnBurst(item.x, item.y, "#ffd166", 10);
            this.checkLevelUp(levels, scoring);
          } else if (this.player.shieldTime > 0) {
            // Shield absorbs the hit
            this.spawnBurst(item.x, item.y, "#60a5fa", 10);
          } else if (this.player.invuln <= 0) {
            this.lives -= 1;
            this.player.invuln = playerCfg.invulnDuration;
            this.shakeTime = 0.22;
            this.spawnBurst(this.player.x, this.player.y, "#ff5c77", 14);
            if (this.lives <= 0) {
              this.game.setBestScore(this.score);
              this.game.scenes.switchTo("gameover", {
                score: this.score,
                level: levelCfg.level,
                reason: "Out of Lives",
              });
              return;
            }
          }
          this.items.splice(i, 1);
          continue;
        }

        if (item.y > arena.y + arena.height + item.radius * 2) {
          if (item.type === "meteor") {
            // Award points for avoiding hazards
            this.score += scoring.avoidHazard;
            this.checkLevelUp(levels, scoring);
          }
          this.items.splice(i, 1);
        }
      }

      // Update particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
        }
      }
    }

    activateZoneAbility(scoring) {
      const zone = this.activeZone;
      if (!zone || !zone.ability) return;

      const ab = zone.ability;
      if ((this.abilityCooldowns[ab.id] || 0) > 0) return;

      if (ab.id === "shield") {
        this.player.shieldTime = ab.duration;
        this.abilityCooldowns[ab.id] = ab.cooldown;
        this.score += scoring.abilityUse;
        this.spawnBurst(this.player.x, this.player.y, "#60a5fa", 14);
      } else if (ab.id === "attack") {
        this.abilityCooldowns[ab.id] = ab.cooldown;
        this.score += scoring.abilityUse;
        this.attackWaves.push({
          x: this.player.x,
          y: this.player.y,
          radius: this.player.radius,
          maxRadius: ab.range,
          life: 0.28,
          maxLife: 0.28,
        });
        for (let i = this.items.length - 1; i >= 0; i--) {
          const item = this.items[i];
          if (item.type === "meteor") {
            const dist = Math.hypot(item.x - this.player.x, item.y - this.player.y);
            if (dist <= ab.range + item.radius) {
              this.score += scoring.bonusZone;
              this.spawnBurst(item.x, item.y, "#f87171", 12);
              this.items.splice(i, 1);
            }
          }
        }
      } else if (ab.id === "heal") {
        if (this.lives >= this.maxLives) return;
        this.lives = Math.min(this.maxLives, this.lives + ab.amount);
        this.abilityCooldowns[ab.id] = ab.cooldown;
        this.score += scoring.abilityUse;
        this.spawnBurst(this.player.x, this.player.y, "#4ade80", 14);
      } else if (ab.id === "boost") {
        this.player.boostTime = ab.duration;
        this.player.boostMultiplier = ab.multiplier;
        this.abilityCooldowns[ab.id] = ab.cooldown;
        this.score += scoring.abilityUse;
        this.spawnBurst(this.player.x, this.player.y, "#facc15", 14);
      }
      this.checkLevelUp(this.game.config.levels, scoring);
    }

    checkLevelUp(levels, scoring) {
      const current = levels[this.levelIndex];
      if (!current || this.levelIndex >= levels.length - 1) return;
      if (this.score >= current.targetScore) {
        this.levelIndex += 1;
        const next = levels[this.levelIndex];
        this.score += scoring.levelClearBonus;
        this.timeLeft += next.timeBonus || 0;
        this.spawnBurst(this.player.x, this.player.y, "#4cc9f0", 18);
      }
    }

    spawnItem(levelCfg) {
      const { arena } = this.game.config;
      const isMeteor = Math.random() < levelCfg.meteorChance;
      const radius = isMeteor ? 15 + Math.random() * 8 : 12;
      const speed =
        levelCfg.itemSpeedMin + Math.random() * (levelCfg.itemSpeedMax - levelCfg.itemSpeedMin);

      this.items.push({
        type: isMeteor ? "meteor" : "star",
        x: arena.x + radius + Math.random() * (arena.width - radius * 2),
        y: arena.y - radius - 6,
        radius,
        speed,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 3.5,
      });
    }

    spawnBurst(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const speed = 70 + Math.random() * 140;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color,
          r: 2 + Math.random() * 3,
          life: 0.3 + Math.random() * 0.25,
          maxLife: 0.55,
        });
      }
    }

    render(ctx) {
      const { width, height, config } = this.game;
      const { arena, timer, levels } = config;
      const levelCfg = this.getCurrentLevelConfig();

      ctx.save();
      if (this.shakeTime > 0) {
        const mag = 5 * (this.shakeTime / 0.22);
        ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
      }

      // Outer background
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, "#101933");
      grad.addColorStop(1, "#090e1c");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Stars backdrop
      ctx.fillStyle = "rgba(210, 228, 255, 0.3)";
      for (const s of this.bgStars) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Arena boundary box & colored zones
      ctx.save();
      ctx.beginPath();
      this.roundRect(ctx, arena.x, arena.y, arena.width, arena.height, arena.borderRadius);
      ctx.fillStyle = "rgba(13, 21, 42, 0.9)";
      ctx.fill();
      ctx.clip();

      // Draw each zone with its distinct color, label, and collision highlight
      for (const z of this.zones) {
        const isActive = this.activeZone && this.activeZone.id === z.id;
        ctx.fillStyle = isActive ? z.activeFill : z.fill;
        ctx.fillRect(z.x, z.y, z.width, z.height);

        // Inner highlight border when player is inside this zone
        if (isActive) {
          ctx.save();
          ctx.strokeStyle = z.border;
          ctx.lineWidth = 4;
          ctx.strokeRect(z.x + 2, z.y + 2, z.width - 4, z.height - 4);
          ctx.restore();
        }

        // Zone label
        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "800 22px system-ui, sans-serif";
        ctx.fillStyle = z.labelColor;
        ctx.globalAlpha = isActive ? 0.95 : 0.6;
        ctx.fillText(z.label, z.x + z.width / 2, z.y + z.height / 2);
        ctx.restore();
      }

      // Clear cross divider lines between zones
      ctx.strokeStyle = "rgba(226, 232, 240, 0.45)";
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(arena.x + arena.width / 2, arena.y);
      ctx.lineTo(arena.x + arena.width / 2, arena.y + arena.height);
      ctx.moveTo(arena.x, arena.y + arena.height / 2);
      ctx.lineTo(arena.x + arena.width, arena.y + arena.height / 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Items inside arena
      for (const item of this.items) {
        ctx.save();
        ctx.translate(item.x, item.y);
        ctx.rotate(item.rot);
        if (item.type === "star") {
          this.drawStar(ctx, 0, 0, 5, item.radius, item.radius * 0.48, "#ffd166");
        } else {
          ctx.fillStyle = "#ff5c77";
          ctx.beginPath();
          ctx.arc(0, 0, item.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#a81d38";
          ctx.beginPath();
          ctx.arc(-item.radius * 0.28, -item.radius * 0.2, item.radius * 0.28, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Particles
      for (const p of this.particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Attack shockwaves (Red Zone ability)
      for (const w of this.attackWaves) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, w.life / w.maxLife);
        ctx.strokeStyle = "#f87171";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Player sprite
      this.player.render(ctx);

      ctx.restore(); // end arena clip

      // Crisp outer arena boundary drawn on top (pulses softly on wall collision)
      ctx.save();
      ctx.beginPath();
      this.roundRect(ctx, arena.x, arena.y, arena.width, arena.height, arena.borderRadius);
      ctx.lineWidth = arena.wallThickness;
      ctx.strokeStyle =
        this.wallFlash > 0 ? "rgba(255, 255, 255, 0.95)" : "rgba(148, 197, 255, 0.85)";
      ctx.stroke();
      ctx.restore();

      ctx.restore(); // end shake

      // HUD Bar above arena
      ctx.save();
      ctx.font = "700 18px system-ui, sans-serif";
      ctx.textBaseline = "middle";
      const hudY = arena.y / 2;

      ctx.textAlign = "left";
      ctx.fillStyle = "#e8eefc";
      ctx.fillText(`Score: ${this.score}`, arena.x, hudY);

      ctx.fillStyle = "#7dd3fc";
      ctx.fillText(`Level ${levelCfg.level}`, arena.x + 150, hudY);

      // Active zone indicator in the HUD
      if (this.activeZone) {
        const z = this.activeZone;
        const badgeX = arena.x + 255;
        ctx.fillStyle = z.color;
        ctx.beginPath();
        ctx.arc(badgeX, hudY, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = z.labelColor;
        ctx.fillText(z.label, badgeX + 14, hudY);
      }

      ctx.textAlign = "center";
      ctx.fillStyle = this.timeLeft <= timer.warningThreshold ? "#ff7a90" : "#ffd166";
      ctx.fillText(`Time: ${Math.ceil(this.timeLeft)}s`, width / 2 + 120, hudY);

      ctx.textAlign = "right";
      ctx.fillStyle = "#ff7a90";
      ctx.fillText(`Lives: ${"♥".repeat(this.lives)}`, arena.x + arena.width, hudY);
      ctx.restore();

      // Bottom HUD bar: Objective text (left) + Active ability & cooldown bar (right)
      const bottomY = arena.y + arena.height + 24;

      // Objective text
      const nextTarget =
        this.levelIndex < levels.length - 1
          ? `Objective: Reach ${levelCfg.targetScore} pts`
          : `Objective: Beat the clock!`;
      ctx.save();
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = "600 14px system-ui, sans-serif";
      ctx.fillStyle = "#cbd5e1";
      ctx.fillText(nextTarget, arena.x, bottomY);
      ctx.restore();

      // Active zone & zone-linked ability HUD panel
      if (this.activeZone && this.activeZone.ability) {
        const z = this.activeZone;
        const ab = z.ability;
        const cd = this.abilityCooldowns[ab.id] || 0;
        const progress = ab.cooldown > 0 ? Math.max(0, Math.min(1, 1 - cd / ab.cooldown)) : 1;
        const ready = cd <= 0;

        const barW = 340;
        const barH = 26;
        const barX = arena.x + arena.width - barW;
        const barY = bottomY - barH / 2;

        ctx.save();
        // Background track
        ctx.beginPath();
        this.roundRect(ctx, barX, barY, barW, barH, 8);
        ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = ready ? z.border : "rgba(148, 163, 184, 0.35)";
        ctx.stroke();

        // Cooldown fill bar
        if (progress > 0) {
          ctx.save();
          ctx.beginPath();
          this.roundRect(ctx, barX, barY, barW, barH, 8);
          ctx.clip();
          ctx.fillStyle = ready ? z.activeFill : "rgba(148, 163, 184, 0.22)";
          ctx.fillRect(barX, barY, barW * progress, barH);
          ctx.restore();
        }

        // Label text
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "700 13px system-ui, sans-serif";
        ctx.fillStyle = ready ? z.labelColor : "#cbd5e1";

        let statusText;
        if (ab.id === "shield" && this.player.shieldTime > 0) {
          statusText = `ACTIVE ${this.player.shieldTime.toFixed(1)}s`;
        } else if (ab.id === "boost" && this.player.boostTime > 0) {
          statusText = `ACTIVE ${this.player.boostTime.toFixed(1)}s`;
        } else if (ab.id === "heal" && ready && this.lives >= this.maxLives) {
          statusText = "FULL HP";
        } else {
          statusText = ready ? "READY [SPACE]" : `COOLDOWN ${cd.toFixed(1)}s`;
        }

        ctx.fillText(
          `${ab.name.toUpperCase()}  •  ${statusText}`,
          barX + barW / 2,
          barY + barH / 2
        );
        ctx.restore();
      }

      // Pause overlay
      if (this.paused) {
        ctx.fillStyle = "rgba(7, 10, 20, 0.65)";
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "800 42px system-ui, sans-serif";
        ctx.fillText("PAUSED", width / 2, height * 0.46);
        ctx.font = "500 18px system-ui, sans-serif";
        ctx.fillStyle = "#b8c7ea";
        ctx.fillText("Press P or Esc to resume", width / 2, height * 0.56);
      }
    }

    roundRect(ctx, x, y, w, h, r) {
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    drawStar(ctx, cx, cy, spikes, outerR, innerR, color) {
      let rot = (Math.PI / 2) * 3;
      const step = Math.PI / spikes;
      ctx.beginPath();
      ctx.moveTo(cx, cy - outerR);
      for (let i = 0; i < spikes; i++) {
        ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
        rot += step;
        ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
        rot += step;
      }
      ctx.lineTo(cx, cy - outerR);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
  }

  global.PlayScene = PlayScene;
})(window);
