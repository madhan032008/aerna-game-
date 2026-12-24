(function (global) {
  "use strict";

  const PREVENT_DEFAULT_KEYS = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Space",
  ]);

  class Input {
    constructor(canvas) {
      this.canvas = canvas;
      this.down = new Set();
      this.pressed = new Set();
      this.released = new Set();
      this.pointer = { x: 0, y: 0, down: false, clicked: false };

      this._onKeyDown = (e) => {
        if (PREVENT_DEFAULT_KEYS.has(e.code)) {
          e.preventDefault();
        }
        if (!this.down.has(e.code)) {
          this.pressed.add(e.code);
        }
        this.down.add(e.code);
      };

      this._onKeyUp = (e) => {
        this.down.delete(e.code);
        this.released.add(e.code);
      };

      this._onBlur = () => {
        this.down.clear();
        this.pointer.down = false;
      };

      this._onPointerMove = (e) => {
        const rect = this.canvas.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        this.pointer.x = ((e.clientX - rect.left) / rect.width) * this.canvas.logicalWidth;
        this.pointer.y = ((e.clientY - rect.top) / rect.height) * this.canvas.logicalHeight;
      };

      this._onPointerDown = (e) => {
        this._onPointerMove(e);
        this.pointer.down = true;
        this.pointer.clicked = true;
      };

      this._onPointerUp = () => {
        this.pointer.down = false;
      };

      window.addEventListener("keydown", this._onKeyDown);
      window.addEventListener("keyup", this._onKeyUp);
      window.addEventListener("blur", this._onBlur);
      canvas.addEventListener("pointermove", this._onPointerMove);
      canvas.addEventListener("pointerdown", this._onPointerDown);
      window.addEventListener("pointerup", this._onPointerUp);
    }

    isDown(code) {
      return this.down.has(code);
    }

    wasPressed(code) {
      return this.pressed.has(code);
    }

    wasReleased(code) {
      return this.released.has(code);
    }

    endFrame() {
      this.pressed.clear();
      this.released.clear();
      this.pointer.clicked = false;
    }

    destroy() {
      window.removeEventListener("keydown", this._onKeyDown);
      window.removeEventListener("keyup", this._onKeyUp);
      window.removeEventListener("blur", this._onBlur);
      this.canvas.removeEventListener("pointermove", this._onPointerMove);
      this.canvas.removeEventListener("pointerdown", this._onPointerDown);
      window.removeEventListener("pointerup", this._onPointerUp);
    }
  }

  global.Input = Input;
})(window);
