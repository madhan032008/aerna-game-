(function (global) {
  "use strict";

  class GameOverScene {
    constructor(game) {
      this.game = game;
      this.finalScore = 0;
      this.level = 1;
      this.reason = "Game Over";
    }

    enter(data) {
      this.finalScore = data && typeof data.score === "number" ? data.score : 0;
      this.level = data && typeof data.level === "number" ? data.level : 1;
      this.reason = (data && data.reason) || "Game Over";
    }

    update() {
      const input = this.game.input;
      if (
        input.wasPressed("Enter") ||
        input.wasPressed("Space") ||
        input.wasPressed("KeyR") ||
        input.pointer.clicked
      ) {
        this.game.scenes.switchTo("play");
      } else if (input.wasPressed("Escape")) {
        this.game.scenes.switchTo("menu");
      }
    }

    render(ctx) {
      const { width, height } = this.game;

      ctx.fillStyle = "#0a0f1f";
      ctx.fillRect(0, 0, width, height);

      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const isWin = this.reason.toLowerCase().includes("clear") || this.reason.toLowerCase().includes("win");

      ctx.fillStyle = isWin ? "#4ade80" : "#ff5c77";
      ctx.font = "800 52px system-ui, sans-serif";
      ctx.fillText(this.reason.toUpperCase(), width / 2, height * 0.32);

      ctx.fillStyle = "#e8eefc";
      ctx.font = "700 28px system-ui, sans-serif";
      ctx.fillText(`Score: ${this.finalScore}   •   Level ${this.level}`, width / 2, height * 0.48);

      ctx.fillStyle = "#ffd166";
      ctx.font = "600 20px system-ui, sans-serif";
      ctx.fillText(`Best: ${this.game.bestScore}`, width / 2, height * 0.56);

      ctx.fillStyle = "#b8c7ea";
      ctx.font = "500 18px system-ui, sans-serif";
      ctx.fillText("Press ENTER / R or Click to Play Again", width / 2, height * 0.72);
      ctx.font = "400 14px system-ui, sans-serif";
      ctx.fillText("Press ESC for Menu", width / 2, height * 0.79);

      ctx.restore();
    }
  }

  global.GameOverScene = GameOverScene;
})(window);
