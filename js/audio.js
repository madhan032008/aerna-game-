(function (global) {
  "use strict";

  class Sound {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    unlock() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }

    playTone(freq, duration = 0.12, type = "sine", volume = 0.08, endFreq = null) {
      if (this.muted) return;
      this.unlock();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    star() {
      this.playTone(660, 0.09, "triangle", 0.08, 880);
    }

    zoneEnter() {
      this.playTone(420, 0.07, "sine", 0.04, 520);
    }

    shield() {
      this.playTone(320, 0.22, "sine", 0.08, 640);
    }

    attack() {
      this.playTone(220, 0.18, "sawtooth", 0.07, 90);
    }

    heal() {
      this.playTone(520, 0.14, "triangle", 0.08, 780);
    }

    boost() {
      this.playTone(440, 0.2, "square", 0.05, 880);
    }

    hit() {
      this.playTone(150, 0.2, "sawtooth", 0.09, 65);
    }

    levelClear() {
      this.playTone(523, 0.14, "triangle", 0.08, 659);
      setTimeout(() => this.playTone(784, 0.22, "triangle", 0.09, 1046), 110);
    }

    gameOver() {
      this.playTone(280, 0.22, "sawtooth", 0.07, 140);
    }

    click() {
      this.playTone(560, 0.05, "sine", 0.05, 620);
    }
  }

  global.Sound = Sound;
})(window);
