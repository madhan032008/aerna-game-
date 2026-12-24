(function (global) {
  "use strict";

  class SceneManager {
    constructor(game) {
      this.game = game;
      this.scenes = new Map();
      this.current = null;
      this.currentName = null;
    }

    register(name, scene) {
      this.scenes.set(name, scene);
    }

    switchTo(name, data) {
      const next = this.scenes.get(name);
      if (!next) {
        throw new Error(`Scene "${name}" is not registered.`);
      }
      if (this.current && typeof this.current.exit === "function") {
        this.current.exit();
      }
      this.current = next;
      this.currentName = name;
      if (typeof this.current.enter === "function") {
        this.current.enter(data);
      }
    }

    update(dt) {
      if (this.current && typeof this.current.update === "function") {
        this.current.update(dt);
      }
    }

    render(ctx) {
      if (this.current && typeof this.current.render === "function") {
        this.current.render(ctx);
      }
    }
  }

  global.SceneManager = SceneManager;
})(window);
