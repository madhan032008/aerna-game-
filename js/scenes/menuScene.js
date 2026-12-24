(function (global) {
  "use strict";

  class MenuScene {
    constructor(game) {
      this.game = game;
      this.time = 0;
      this.bgStars = Array.from({ length: 55 }, () => ({
        x: Math.random() * game.width,
        y: Math.random() * game.height,
        r: 1 + Math.random() * 2,
        speed: 12 + Math.random() * 28,
        alpha: 0.3 + Math.random() * 0.7,
      }));
    }

    enter() {
      this.time = 0;
    }

    update(dt) {
      this.time += dt;

      for (const s of this.bgStars) {
        s.y += s.speed * dt;
        if (s.y > this.game.height + 4) {
          s.y = -4;
          s.x = Math.random() * this.game.width;
        }
      }

      const input = this.game.input;
      if (input.wasPressed("Enter") || input.wasPressed("Space") || input.pointer.clicked) {
        this.game.scenes.switchTo("play");
      }
    }

    render(ctx) {
      const { width, height } = this.game;

      // Background
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, "#111a34");
      grad.addColorStop(1, "#090e1d");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Drifting stars
      for (const s of this.bgStars) {
        ctx.fillStyle = `rgba(210, 228, 255, ${s.alpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Title
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      ctx.fillStyle = "#ffd166";
      ctx.font = "800 58px system-ui, sans-serif";
      ctx.shadowColor = "rgba(255, 209, 102, 0.35)";
      ctx.shadowBlur = 24;
      ctx.fillText(this.game.config.title.toUpperCase(), width / 2, height * 0.34);
      ctx.shadowBlur = 0;

      ctx.fillStyle = "#b8c7ea";
      ctx.font = "500 18px system-ui, sans-serif";
      ctx.fillText(this.game.config.tagline, width / 2, height * 0.45);

      // Pulsing start prompt
      const pulse = 0.65 + 0.35 * Math.sin(this.time * 4);
      ctx.fillStyle = `rgba(255, 255, 255, ${pulse})`;
      ctx.font = "600 22px system-ui, sans-serif";
      ctx.fillText("Press ENTER / SPACE or Click to Start", width / 2, height * 0.62);

      // Controls hint
      ctx.fillStyle = "rgba(184, 199, 234, 0.72)";
      ctx.font = "400 14px system-ui, sans-serif";
      ctx.fillText("Move: WASD / Arrow Keys   •   Pause: P / Esc", width / 2, height * 0.8);

      if (this.game.bestScore > 0) {
        ctx.fillStyle = "#7dd3fc";
        ctx.font = "600 15px system-ui, sans-serif";
        ctx.fillText(`Best Score: ${this.game.bestScore}`, width / 2, height * 0.87);
      }

      ctx.restore();
    }
  }

  global.MenuScene = MenuScene;
})(window);
