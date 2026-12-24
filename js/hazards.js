(function (global) {
  "use strict";

  class HazardSystem {
    constructor(arena) {
      this.arena = arena;
      this.hazards = [];
    }

    reset() {
      this.hazards = [];
    }

    spawn(options = {}) {
      const a = this.arena;
      const radius = options.radius ?? 15 + Math.random() * 8;
      const speed = options.speed ?? 130;
      const vx = options.vx ?? 0;
      const vy = options.vy ?? speed;

      const hazard = {
        x: options.x ?? a.x + radius + Math.random() * (a.width - radius * 2),
        y: options.y ?? a.y - radius - 8,
        vx,
        vy,
        radius,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: options.rotSpeed ?? (Math.random() - 0.5) * 3.5,
        damage: options.damage ?? 1,
        isTutorialTarget: Boolean(options.isTutorialTarget),
      };
      this.hazards.push(hazard);
      return hazard;
    }

    destroyInRange(x, y, range, onDestroy) {
      let count = 0;
      for (let i = this.hazards.length - 1; i >= 0; i--) {
        const h = this.hazards[i];
        const dist = Math.hypot(h.x - x, h.y - y);
        if (dist <= range + h.radius) {
          if (typeof onDestroy === "function") onDestroy(h);
          this.hazards.splice(i, 1);
          count += 1;
        }
      }
      return count;
    }

    update(dt, player, callbacks = {}) {
      const a = this.arena;
      const { onHit, onShieldBlock, onSafeHit, onAvoid } = callbacks;

      for (let i = this.hazards.length - 1; i >= 0; i--) {
        const h = this.hazards[i];
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.rot += h.rotSpeed * dt;

        // Player collision check
        const dist = Math.hypot(h.x - player.x, h.y - player.y);
        if (dist < h.radius + player.radius) {
          if (player.shieldTime > 0) {
            if (typeof onShieldBlock === "function") onShieldBlock(h);
            this.hazards.splice(i, 1);
            continue;
          }
          if (callbacks.safeMode) {
            if (typeof onSafeHit === "function") onSafeHit(h);
            this.hazards.splice(i, 1);
            continue;
          }
          if (player.invuln <= 0) {
            if (typeof onHit === "function") onHit(h);
            this.hazards.splice(i, 1);
            continue;
          }
        }

        // Remove when exiting arena bounds
        if (
          h.y > a.y + a.height + h.radius * 2 ||
          h.x < a.x - h.radius * 2 ||
          h.x > a.x + a.width + h.radius * 2
        ) {
          if (typeof onAvoid === "function") onAvoid(h);
          this.hazards.splice(i, 1);
        }
      }
    }

    render(ctx) {
      for (const h of this.hazards) {
        ctx.save();
        ctx.translate(h.x, h.y);
        ctx.rotate(h.rot);

        // Outer hazard body
        ctx.fillStyle = h.isTutorialTarget ? "#fb7185" : "#ff5c77";
        ctx.strokeStyle = h.isTutorialTarget ? "#ffffff" : "rgba(255, 190, 200, 0.5)";
        ctx.lineWidth = h.isTutorialTarget ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner crater detail
        ctx.fillStyle = "#a81d38";
        ctx.beginPath();
        ctx.arc(-h.radius * 0.28, -h.radius * 0.2, h.radius * 0.28, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }
  }

  global.HazardSystem = HazardSystem;
})(window);
