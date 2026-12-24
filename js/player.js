(function (global) {
  "use strict";

  class Player {
    constructor(x, y, config) {
      this.x = x;
      this.y = y;
      this.radius = config.radius;
      this.speed = config.speed;
      this.invuln = 0;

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

      // Clamp to arena boundaries
      const r = this.radius;
      this.x = Math.max(arena.x + r, Math.min(arena.x + arena.width - r, this.x));
      this.y = Math.max(arena.y + r, Math.min(arena.y + arena.height - r, this.y));
    }

    render(ctx) {
      const blink = this.invuln > 0 && Math.floor(this.invuln * 14) % 2 === 0;
      if (blink) return;

      const angle = Math.atan2(this.dirY, this.dirX);
      const bob = this.moving ? Math.sin(this.animTime * 16) * 1.5 : 0;
      const r = this.radius;

      ctx.save();
      ctx.translate(this.x, this.y + bob);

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
