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

    reset(levelIndex = 0) {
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
      this.levelIndex = Math.max(0, Math.min(levelIndex, this.game.config.levels.length - 1));
      this.paused = false;
      this.items = [];
      this.particles = [];
      this.attackWaves = [];
      this.abilityCooldowns = {};
      this.spawnTimer = 0.4;
      this.shakeTime = 0;
      this.wallFlash = 0;

      // Level 2 competing hazard pattern & survival objective state
      this.patternTime = 0;
      this.patternRing = { active: false, radius: 0, maxRadius: 210, timer: 2.2 };
      this.l2AbilitiesUsed = new Set();

      // Level 1 structured tutorial state (disabled when starting directly at Level 2)
      this.tutorialActive = this.levelIndex === 0;
      this.tutorialStep = 0;
      this.tutorialTarget = null;
      this.tutorialExit = null;
      this.tutorialMeter = 0;
      this.popupMessage = "";
      this.popupTimer = 0;
      this.popupColor = "#e0f2fe";
      if (this.tutorialActive) {
        this.showPopup("Stand in a zone to unlock its ability! Start in BLUE ZONE.", "#93c5fd", 4);
      } else {
        this.showPopup("Level 2: Use all 4 zone abilities & survive the timer!", "#fde047", 3.5);
      }
      this.tutorialSteps = [
        {
          id: "blue",
          zoneId: "blue",
          text: "Step 1/5: Enter BLUE ZONE & press [SPACE] for Shield",
        },
        {
          id: "red",
          zoneId: "red",
          text: "Step 2/5: Enter RED ZONE & destroy the target with [SPACE]",
        },
        {
          id: "green",
          zoneId: "green",
          text: "Step 3/5: Enter GREEN ZONE & press [SPACE] to Heal +1",
        },
        {
          id: "yellow",
          zoneId: "yellow",
          text: "Step 4/5: Enter YELLOW ZONE & press [SPACE] for Speed Boost",
        },
        {
          id: "exit",
          zoneId: null,
          text: "Step 5/5: Reach the glowing EXIT in the center!",
        },
      ];
    }

    enter(data) {
      const idx = data && typeof data.levelIndex === "number" ? data.levelIndex : 0;
      this.reset(idx);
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
        const objectiveCompleted =
          this.levelIndex === 1
            ? this.l2AbilitiesUsed.size >= 4
            : this.score >= levelCfg.targetScore;
        this.game.setBestScore(this.score);
        this.game.scenes.switchTo("gameover", {
          score: this.score,
          level: levelCfg.level,
          reason: objectiveCompleted ? "Level Clear!" : "Time's Up!",
        });
        return;
      }

      if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.popupTimer > 0) this.popupTimer = Math.max(0, this.popupTimer - dt);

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

      // Spawn stars and meteors using level settings (gentle during Level 1 tutorial)
      if (!this.tutorialActive || this.tutorialStep >= 4) {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
          this.spawnItem(levelCfg);
          this.spawnTimer = levelCfg.spawnInterval;
        }
      }

      // Update Level 2 competing hazard patterns (predictable sweeps, orbiters, expanding ring)
      if (this.levelIndex === 1) {
        this.patternTime += dt;
        this.updateLevel2Patterns(dt, arena, playerCfg, levels);
      }

      // Update Level 1 tutorial exit check
      if (this.tutorialActive && this.tutorialStep === 4 && this.tutorialExit) {
        const distToExit = Math.hypot(
          this.player.x - this.tutorialExit.x,
          this.player.y - this.tutorialExit.y
        );
        if (distToExit < this.player.radius + this.tutorialExit.radius) {
          this.completeTutorial(levels, scoring);
        }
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
          } else if (this.tutorialActive) {
            // Safe Level 1 hazard: non-damaging bounce/burst
            this.spawnBurst(item.x, item.y, "#fde047", 8);
            this.showPopup("Safe in Level 1! Practice moving & using zone abilities.", "#fde047", 2.2);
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

      const cdScale = this.levelIndex === 1 ? 0.75 : 1;

      if (ab.id === "shield") {
        this.player.shieldTime = ab.duration;
        this.abilityCooldowns[ab.id] = ab.cooldown * cdScale;
        this.score += scoring.abilityUse;
        this.spawnBurst(this.player.x, this.player.y, "#60a5fa", 14);
        if (this.tutorialActive && this.tutorialStep === 0) {
          this.advanceTutorial(scoring);
        }
      } else if (ab.id === "attack") {
        this.abilityCooldowns[ab.id] = ab.cooldown * cdScale;
        this.score += scoring.abilityUse;
        this.attackWaves.push({
          x: this.player.x,
          y: this.player.y,
          radius: this.player.radius,
          maxRadius: ab.range,
          life: 0.28,
          maxLife: 0.28,
        });
        let destroyedTarget = false;
        for (let i = this.items.length - 1; i >= 0; i--) {
          const item = this.items[i];
          if (item.type === "meteor") {
            const dist = Math.hypot(item.x - this.player.x, item.y - this.player.y);
            if (dist <= ab.range + item.radius) {
              this.score += scoring.bonusZone;
              this.spawnBurst(item.x, item.y, "#f87171", 12);
              if (item.isTutorialTarget) destroyedTarget = true;
              this.items.splice(i, 1);
            }
          }
        }
        if (this.tutorialActive && this.tutorialStep === 1 && destroyedTarget) {
          this.advanceTutorial(scoring);
        }
      } else if (ab.id === "heal") {
        if (this.lives >= this.maxLives) return;
        this.lives = Math.min(this.maxLives, this.lives + ab.amount);
        this.abilityCooldowns[ab.id] = ab.cooldown * cdScale;
        this.score += scoring.abilityUse;
        this.spawnBurst(this.player.x, this.player.y, "#4ade80", 14);
        if (this.tutorialActive && this.tutorialStep === 2) {
          this.advanceTutorial(scoring);
        }
      } else if (ab.id === "boost") {
        this.player.boostTime = ab.duration;
        this.player.boostMultiplier = ab.multiplier;
        this.abilityCooldowns[ab.id] = ab.cooldown * cdScale;
        this.score += scoring.abilityUse;
        this.spawnBurst(this.player.x, this.player.y, "#facc15", 14);
        if (this.tutorialActive && this.tutorialStep === 3) {
          this.advanceTutorial(scoring);
        }
      }

      if (this.levelIndex === 1) {
        this.l2AbilitiesUsed.add(ab.id);
        if (this.l2AbilitiesUsed.size === 4) {
          this.showPopup("All 4 abilities used! Survive until time runs out!", "#ffd166", 3);
        }
      }
      this.checkLevelUp(this.game.config.levels, scoring);
    }

    showPopup(text, color = "#e0f2fe", duration = 2.6) {
      this.popupMessage = text;
      this.popupColor = color;
      this.popupTimer = duration;
    }

    advanceTutorial(scoring) {
      this.score += 20;
      this.tutorialStep += 1;
      const arena = this.game.config.arena;

      if (this.tutorialStep === 1) {
        this.showPopup("Nice! Now enter RED ZONE — its ability is Pulse Attack [SPACE].", "#fca5a5", 3.2);
        // Spawn a stationary target inside the Red Zone
        const redZone = this.zones.find((z) => z.id === "red");
        if (redZone) {
          this.items.push({
            type: "meteor",
            isTutorialTarget: true,
            x: redZone.x + redZone.width / 2,
            y: redZone.y + redZone.height / 2 + 28,
            radius: 20,
            speed: 0,
            rot: 0,
            rotSpeed: 1.5,
          });
        }
      } else if (this.tutorialStep === 2) {
        this.showPopup("Target cleared! Enter GREEN ZONE to unlock Heal +1 [SPACE].", "#86efac", 3.2);
        // Ensure player has room to practice healing in Green Zone
        if (this.lives >= this.maxLives) {
          this.lives = this.maxLives - 1;
        }
      } else if (this.tutorialStep === 3) {
        this.showPopup("Healed! Enter YELLOW ZONE to unlock Speed Boost [SPACE].", "#fde047", 3.2);
      } else if (this.tutorialStep === 4) {
        this.showPopup("Great job! Follow the arrow to the EXIT portal.", "#7dd3fc", 3.4);
        // Open the Exit portal in the center of the arena
        this.tutorialExit = {
          x: arena.x + arena.width / 2,
          y: arena.y + arena.height / 2,
          radius: 28,
        };
        this.spawnBurst(this.tutorialExit.x, this.tutorialExit.y, "#38bdf8", 18);
      }
    }

    updateLevel2Patterns(dt, arena, playerCfg, levels) {
      const cx = arena.x + arena.width / 2;
      const cy = arena.y + arena.height / 2;

      // 1. Horizontal sweep bar
      const hSweepY = arena.y + 115 + Math.sin(this.patternTime * 0.6) * 40;
      const hSweepX = arena.x + ((Math.sin(this.patternTime * 1.1) + 1) / 2) * (arena.width - 120);
      const hRect = { x: hSweepX, y: hSweepY, w: 120, h: 16 };

      // 2. Vertical sweep bar
      const vSweepX = arena.x + arena.width - 140 + Math.cos(this.patternTime * 0.5) * 40;
      const vSweepY = arena.y + ((Math.cos(this.patternTime * 0.95) + 1) / 2) * (arena.height - 96);
      const vRect = { x: vSweepX, y: vSweepY, w: 16, h: 96 };

      // 3. Rotating projectiles around center
      const orbitR = 130;
      const orbiters = [0, Math.PI].map((offset) => ({
        x: cx + Math.cos(this.patternTime * 1.6 + offset) * orbitR,
        y: cy + Math.sin(this.patternTime * 1.6 + offset) * orbitR,
        r: 12,
      }));

      // 4. Expanding ring from center
      const ring = this.patternRing;
      if (!ring.active) {
        ring.timer -= dt;
        if (ring.timer <= 0) {
          ring.active = true;
          ring.radius = 20;
        }
      } else {
        ring.radius += 115 * dt;
        if (ring.radius >= ring.maxRadius) {
          ring.active = false;
          ring.timer = 2.8;
        }
      }

      this.l2Shapes = { hRect, vRect, orbiters, cx, cy };

      // Damage helper
      const hitPlayer = () => {
        if (this.player.shieldTime > 0) {
          this.spawnBurst(this.player.x, this.player.y, "#60a5fa", 10);
          return;
        }
        if (this.player.invuln > 0) return;
        this.lives -= 1;
        this.player.invuln = playerCfg.invulnDuration;
        this.shakeTime = 0.24;
        this.spawnBurst(this.player.x, this.player.y, "#ff5c77", 14);
        if (this.lives <= 0) {
          this.game.setBestScore(this.score);
          this.game.scenes.switchTo("gameover", {
            score: this.score,
            level: levels[this.levelIndex].level,
            reason: "Out of Lives",
          });
        }
      };

      const rectHit = (rect) => {
        const closestX = Math.max(rect.x, Math.min(this.player.x, rect.x + rect.w));
        const closestY = Math.max(rect.y, Math.min(this.player.y, rect.y + rect.h));
        return Math.hypot(this.player.x - closestX, this.player.y - closestY) < this.player.radius;
      };

      if (rectHit(hRect) || rectHit(vRect)) {
        hitPlayer();
        return;
      }
      for (const orb of orbiters) {
        if (Math.hypot(this.player.x - orb.x, this.player.y - orb.y) < this.player.radius + orb.r) {
          hitPlayer();
          return;
        }
      }
      if (ring.active) {
        const d = Math.hypot(this.player.x - cx, this.player.y - cy);
        if (Math.abs(d - ring.radius) < this.player.radius * 0.75) {
          hitPlayer();
        }
      }
    }

    completeTutorial(levels, scoring) {
      this.tutorialActive = false;
      this.tutorialExit = null;
      if (this.levelIndex < levels.length - 1) {
        this.levelIndex += 1;
        const next = levels[this.levelIndex];
        this.score += scoring.levelClearBonus;
        this.timeLeft += next.timeBonus || 0;
        this.spawnBurst(this.player.x, this.player.y, "#ffd166", 24);
      }
    }

    checkLevelUp(levels, scoring) {
      // Level 1 advances via the tutorial Exit; Level 2 completes when the timer hits 0 with 4/4 abilities
      if (this.tutorialActive || this.levelIndex === 1) return;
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
      const speed = this.tutorialActive
        ? 55 + Math.random() * 25
        : levelCfg.itemSpeedMin + Math.random() * (levelCfg.itemSpeedMax - levelCfg.itemSpeedMin);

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
      const tutorialStepObj = this.tutorialActive ? this.tutorialSteps[this.tutorialStep] : null;
      for (const z of this.zones) {
        const isActive = this.activeZone && this.activeZone.id === z.id;
        const isTutorialTarget = tutorialStepObj && tutorialStepObj.zoneId === z.id;
        ctx.fillStyle = isActive ? z.activeFill : z.fill;
        ctx.fillRect(z.x, z.y, z.width, z.height);

        // Inner highlight border when player is inside this zone
        if (isActive || isTutorialTarget) {
          ctx.save();
          ctx.strokeStyle = isTutorialTarget ? "#ffffff" : z.border;
          ctx.lineWidth = isTutorialTarget ? 4 : 4;
          if (isTutorialTarget && !isActive) {
            ctx.setLineDash([12, 8]);
          }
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

      // Level 2 competing hazard patterns (horizontal/vertical sweeps, orbiters, expanding ring)
      if (this.levelIndex === 1 && this.l2Shapes) {
        const { hRect, vRect, orbiters, cx, cy } = this.l2Shapes;
        ctx.save();
        ctx.fillStyle = "rgba(239, 68, 68, 0.85)";
        ctx.strokeStyle = "#fecaca";
        ctx.lineWidth = 2;

        // Horizontal sweep block
        ctx.fillRect(hRect.x, hRect.y, hRect.w, hRect.h);
        ctx.strokeRect(hRect.x, hRect.y, hRect.w, hRect.h);

        // Vertical sweep block
        ctx.fillRect(vRect.x, vRect.y, vRect.w, vRect.h);
        ctx.strokeRect(vRect.x, vRect.y, vRect.w, vRect.h);

        // Orbiting projectiles
        for (const orb of orbiters) {
          ctx.beginPath();
          ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Expanding ring
        if (this.patternRing.active) {
          ctx.strokeStyle = "rgba(248, 113, 113, 0.75)";
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(cx, cy, this.patternRing.radius, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Tutorial Exit Portal (Level 1 Step 5)
      if (this.tutorialActive && this.tutorialExit) {
        const ex = this.tutorialExit;
        const pulse = 1 + Math.sin(performance.now() * 0.006) * 0.1;
        ctx.save();
        ctx.translate(ex.x, ex.y);
        ctx.fillStyle = "rgba(56, 189, 248, 0.25)";
        ctx.strokeStyle = "#7dd3fc";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, ex.radius * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.font = "800 12px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("EXIT", 0, 0);
        ctx.restore();
      }

      // Tutorial directional arrow pointing to the active step's zone or Exit
      if (this.tutorialActive && tutorialStepObj) {
        let tx = null;
        let ty = null;
        let arrowColor = "#ffffff";
        if (tutorialStepObj.zoneId) {
          const targetZone = this.zones.find((z) => z.id === tutorialStepObj.zoneId);
          if (targetZone && (!this.activeZone || this.activeZone.id !== targetZone.id)) {
            tx = targetZone.x + targetZone.width / 2;
            ty = targetZone.y + targetZone.height / 2;
            arrowColor = targetZone.labelColor;
          }
        } else if (this.tutorialExit) {
          tx = this.tutorialExit.x;
          ty = this.tutorialExit.y;
          arrowColor = "#7dd3fc";
        }
        if (tx !== null && ty !== null) {
          const angle = Math.atan2(ty - this.player.y, tx - this.player.x);
          const dist = Math.hypot(tx - this.player.x, ty - this.player.y);
          if (dist > 48) {
            const ax = this.player.x + Math.cos(angle) * 44;
            const ay = this.player.y + Math.sin(angle) * 44;
            ctx.save();
            ctx.translate(ax, ay);
            ctx.rotate(angle);
            ctx.fillStyle = arrowColor;
            ctx.beginPath();
            ctx.moveTo(10, 0);
            ctx.lineTo(-7, -7);
            ctx.lineTo(-4, 0);
            ctx.lineTo(-7, 7);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }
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

      // Objective text (guided tutorial in Level 1, 4-ability survival in Level 2)
      const nextTarget = this.tutorialActive
        ? this.tutorialSteps[this.tutorialStep].text
        : this.levelIndex === 1
          ? `Objective: Use all 4 abilities (${this.l2AbilitiesUsed.size}/4) & survive!`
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

      // Optional tutorial pop-up toast inside the top of the arena
      if (this.popupTimer > 0 && this.popupMessage) {
        ctx.save();
        const alpha = Math.min(1, this.popupTimer / 0.5);
        ctx.globalAlpha = alpha;
        ctx.font = "700 14px system-ui, sans-serif";
        const textW = ctx.measureText(this.popupMessage).width;
        const boxW = Math.min(arena.width - 32, textW + 32);
        const boxH = 32;
        const boxX = width / 2 - boxW / 2;
        const boxY = arena.y + 12;
        ctx.beginPath();
        this.roundRect(ctx, boxX, boxY, boxW, boxH, 8);
        ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = this.popupColor;
        ctx.stroke();
        ctx.fillStyle = this.popupColor;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(this.popupMessage, width / 2, boxY + boxH / 2);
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
