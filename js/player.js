(function (global) {
  "use strict";

  class Player {
    constructor(x, y, config) {
      this.x = x;
      this.y = y;
      this.radius = config.radius;
      this.baseSpeed = config.speed;
      this.speed = config.speed;
      this.invuln = 0;

      // Active ability buffs
      this.shieldTime = 0;
      this.boostTime = 0;
      this.boostMultiplier = 1;

      // Facing direction (unit vector) & animation state
      this.dirX = 0;
      this.dirY = -1;
      this.moving = false;
      this.animTime = 0;
    }

    update(dt, input, arena) {
      if (this.invuln > 0) {
        this.invuln = Math.max(0, this.invuln - dt);
      }
      if (this.shieldTime > 0) {
        this.shieldTime = Math.max(0, this.shieldTime - dt);
      }
      if (this.boostTime > 0) {
        this.boostTime = Math.max(0, this.boostTime - dt);
        this.speed = this.baseSpeed * this.boostMultiplier;
      } else {
        this.speed = this.baseSpeed;
      }

      let dx = 0;
      let dy = 0;
      if (input.isDown("ArrowLeft") || input.isDown("KeyA")) dx -= 1;
      if (input.isDown("ArrowRight") || input.isDown("KeyD")) dx += 1;
      if (input.isDown("ArrowUp") || input.isDown("KeyW")) dy -= 1;
      if (input.isDown("ArrowDown") || input.isDown("KeyS")) dy += 1;

      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        dx /= len;
        dy /= len;
        this.dirX = dx;
        this.dirY = dy;
        this.moving = true;
        this.animTime += dt;
      } else {
        this.moving = false;
      }

      this.x += dx * this.speed * dt;
      this.y += dy * this.speed * dt;

      // Arena boundary collision detection & clamping
      const pad = this.radius + (arena.wallThickness || 0) / 2;
      const minX = arena.x + pad;
      const maxX = arena.x + arena.width - pad;
      const minY = arena.y + pad;
      const maxY = arena.y + arena.height - pad;

      const hitWall = { left: false, right: false, top: false, bottom: false };

      if (this.x < minX) {
        this.x = minX;
        hitWall.left = true;
      } else if (this.x > maxX) {
        this.x = maxX;
        hitWall.right = true;
      }

      if (this.y < minY) {
        this.y = minY;
        hitWall.top = true;
      } else if (this.y > maxY) {
        this.y = maxY;
        hitWall.bottom = true;
      }

      this.hitWall = hitWall;
      return hitWall;
    }

    render(ctx) {
      const blink = this.invuln > 0 && Math.floor(this.invuln * 14) % 2 === 0;
      if (blink) return;

      const angle = Math.atan2(this.dirY, this.dirX);
      const bob = this.moving ? Math.sin(this.animTime * 16) * 1.5 : 0;
      const r = this.radius;

      ctx.save();
      ctx.translate(this.x, this.y + bob);

      // Speed boost aura (Yellow Zone ability)
      if (this.boostTime > 0) {
        ctx.save();
        ctx.strokeStyle = "rgba(250, 204, 21, 0.85)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, r + 9 + Math.sin(this.animTime * 20) * 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Shield bubble (Blue Zone ability)
      if (this.shieldTime > 0) {
        ctx.save();
        ctx.fillStyle = "rgba(59, 130, 246, 0.22)";
        ctx.strokeStyle = "rgba(147, 197, 253, 0.9)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, r + 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Soft ground shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
      ctx.beginPath();
      ctx.ellipse(0, r - 2, r * 0.8, r * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rotate geometric character toward movement direction
      ctx.rotate(angle);

      // Main body (rounded diamond/ship silhouette)
      ctx.fillStyle = "#38bdf8";
      ctx.strokeStyle = "#e0f2fe";
      ctx.lineWidth = 2.5;
      ctx.shadowColor = "rgba(56, 189, 248, 0.5)";
      ctx.shadowBlur = 12;

      ctx.beginPath();
      ctx.moveTo(r * 1.15, 0);
      ctx.lineTo(-r * 0.55, -r * 0.85);
      ctx.lineTo(-r * 0.25, 0);
      ctx.lineTo(-r * 0.55, r * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.stroke();

      // Cockpit / visor eye
      ctx.fillStyle = "#0c4a6e";
      ctx.beginPath();
      ctx.arc(r * 0.2, 0, r * 0.32, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#e0f2fe";
      ctx.beginPath();
      ctx.arc(r * 0.3, -r * 0.1, r * 0.12, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  global.Player = Player;
})(window);
