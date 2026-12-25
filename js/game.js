(function (global) {
  "use strict";

  const BEST_SCORE_KEY = "arena_zones_best_score";

  class Game {
    constructor(canvas, config = global.GAME_CONFIG) {
      this.config = config;
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.width = config.resolution.width;
      this.height = config.resolution.height;
      this.canvas.logicalWidth = this.width;
      this.canvas.logicalHeight = this.height;

      this.configureCanvas();
      this.sound = new global.Sound();
      this.input = new global.Input(canvas);
      this.scenes = new global.SceneManager(this);

      this.bestScore = this.loadBestScore();
      this.rafId = null;
      this.lastTime = 0;
      this.running = false;

      this.scenes.register("menu", new global.MenuScene(this));
      this.scenes.register("play", new global.PlayScene(this));
      this.scenes.register("gameover", new global.GameOverScene(this));

      this._loop = (timestamp) => {
        if (!this.running) return;

        const rawDt = (timestamp - this.lastTime) / 1000;
        this.lastTime = timestamp;
        const dt = Math.min(Math.max(rawDt, 0), 0.05);

        this.scenes.update(dt);
        this.scenes.render(this.ctx);
        this.input.endFrame();

        this.rafId = requestAnimationFrame(this._loop);
      };
    }

    configureCanvas() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = this.width * dpr;
      this.canvas.height = this.height * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    loadBestScore() {
      try {
        return Number(localStorage.getItem(BEST_SCORE_KEY)) || 0;
      } catch {
        return 0;
      }
    }

    setBestScore(score) {
      if (score > this.bestScore) {
        this.bestScore = score;
        try {
          localStorage.setItem(BEST_SCORE_KEY, String(score));
        } catch {
          // Ignore storage errors (e.g., private browsing)
        }
      }
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.scenes.switchTo("menu");
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame(this._loop);
    }

    stop() {
      this.running = false;
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }
  }

  global.Game = Game;
})(window);
