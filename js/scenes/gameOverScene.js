(function (global) {
  "use strict";

  class GameOverScene {
    constructor(game) {
      this.game = game;
      this.finalScore = 0;
      this.level = 1;
      this.reason = "Game Over";
      this.completionTime = 0;
    }

    enter(data) {
      this.finalScore = data && typeof data.score === "number" ? data.score : 0;
      this.level = data && typeof data.level === "number" ? data.level : 1;
      this.reason = (data && data.reason) || "Game Over";
      this.completionTime =
        data && typeof data.completionTime === "number"
          ? data.completionTime
          : this.game.config.timer.duration;
    }

    isWin() {
      const r = this.reason.toLowerCase();
      return r.includes("clear") || r.includes("win");
    }

    update() {
      const input = this.game.input;
      const win = this.isWin();

      if (input.wasPressed("KeyR")) {
        this.game.scenes.switchTo("play");
        return;
      }

      if (win && (input.wasPressed("Enter") || input.wasPressed("Space") || input.pointer.clicked)) {
        // Continue to next level (or restart if already at max level)
        this.game.scenes.switchTo("play");
        return;
      }

      if (!win && (input.wasPressed("Enter") || input.wasPressed("Space") || input.pointer.clicked)) {
        this.game.scenes.switchTo("play");
        return;
      }

      if (input.wasPressed("Escape")) {
        this.game.scenes.switchTo("menu");
      }
    }

    render(ctx) {
      const { width, height } = this.game;
      const win = this.isWin();

      ctx.fillStyle = "#0a0f1f";
      ctx.fillRect(0, 0, width, height);

      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      if (win) {
        // WIN SCREEN
        ctx.fillStyle = "#4ade80";
        ctx.font = "800 54px system-ui, sans-serif";
        ctx.fillText("YOU WIN!", width / 2, height * 0.24);

        ctx.fillStyle = "#e8eefc";
        ctx.font = "700 24px system-ui, sans-serif";
        ctx.fillText(`Final Score: ${this.finalScore}`, width / 2, height * 0.39);

        ctx.fillStyle = "#93c5fd";
        ctx.font = "600 20px system-ui, sans-serif";
        ctx.fillText(
          `Completion Time: ${Math.round(this.completionTime)}s   •   Level Reached: ${this.level}`,
          width / 2,
          height * 0.48
        );

        ctx.fillStyle = "#ffd166";
        ctx.font = "600 18px system-ui, sans-serif";
        ctx.fillText(`Best Score: ${this.game.bestScore}`, width / 2, height * 0.56);

        // Action options
        ctx.fillStyle = "#86efac";
        ctx.font = "700 20px system-ui, sans-serif";
        ctx.fillText("Press ENTER / SPACE or Click to Continue", width / 2, height * 0.7);

        ctx.fillStyle = "#cbd5e1";
        ctx.font = "500 16px system-ui, sans-serif";
        ctx.fillText("Press R to Restart   •   ESC for Menu", width / 2, height * 0.79);
      } else {
        // LOSE SCREEN
        ctx.fillStyle = "#ff5c77";
        ctx.font = "800 52px system-ui, sans-serif";
        ctx.fillText(this.reason.toUpperCase(), width / 2, height * 0.24);

        ctx.fillStyle = "#e8eefc";
        ctx.font = "700 26px system-ui, sans-serif";
        ctx.fillText(`Final Score: ${this.finalScore}`, width / 2, height * 0.39);

        ctx.fillStyle = "#ffd166";
        ctx.font = "600 18px system-ui, sans-serif";
        ctx.fillText(`Best Score: ${this.game.bestScore}   •   Level ${this.level}`, width / 2, height * 0.48);

        // Short gameplay tip
        const tip = this.reason.toLowerCase().includes("time")
          ? "Tip: Switch zones often and chain abilities to clear objectives faster."
          : "Tip: Use Blue Zone Shield to block hits and Green Zone to heal!";
        ctx.fillStyle = "#93c5fd";
        ctx.font = "500 16px system-ui, sans-serif";
        ctx.fillText(tip, width / 2, height * 0.58);

        // Restart button graphic
        const btnW = 240;
        const btnH = 44;
        const btnX = width / 2 - btnW / 2;
        const btnY = height * 0.69 - btnH / 2;
        ctx.fillStyle = "rgba(56, 189, 248, 0.22)";
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2;
        ctx.fillRect(btnX, btnY, btnW, btnH);
        ctx.strokeRect(btnX, btnY, btnW, btnH);

        ctx.fillStyle = "#e0f2fe";
        ctx.font = "700 18px system-ui, sans-serif";
        ctx.fillText("RESTART [ENTER / R]", width / 2, height * 0.69);

        ctx.fillStyle = "#94a3b8";
        ctx.font = "400 14px system-ui, sans-serif";
        ctx.fillText("Press ESC for Menu", width / 2, height * 0.8);
      }

      ctx.restore();
    }
  }

  global.GameOverScene = GameOverScene;
})(window);
