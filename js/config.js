(function (global) {
  "use strict";

  const GAME_CONFIG = {
    title: "Arena Zones",
    tagline: "An easy arcade experience — grab points, beat the clock!",
    difficulty: "easy",

    // Logical canvas resolution (scaled cleanly to DPR & viewport)
    resolution: {
      width: 960,
      height: 600,
    },

    // Playable arena boundaries inside the canvas
    arena: {
      x: 48,
      y: 72,
      width: 864,
      height: 480,
      borderRadius: 12,
      wallThickness: 3,
    },

    // Player movement & feel (easy, responsive arcade tuning)
    player: {
      radius: 18,
      speed: 320,
      lives: 5,
      invulnDuration: 1.5,
    },

    // Round timer duration in seconds
    timer: {
      duration: 60,
      warningThreshold: 10,
    },

    // Score values
    scoring: {
      star: 10,
      bonusZone: 25,
      levelClearBonus: 50,
    },

    // Easy arcade level progression settings
    levels: [
      {
        level: 1,
        targetScore: 100,
        spawnInterval: 0.95,
        meteorChance: 0.2,
        itemSpeedMin: 110,
        itemSpeedMax: 150,
        timeBonus: 0,
      },
      {
        level: 2,
        targetScore: 250,
        spawnInterval: 0.8,
        meteorChance: 0.25,
        itemSpeedMin: 130,
        itemSpeedMax: 175,
        timeBonus: 15,
      },
      {
        level: 3,
        targetScore: 450,
        spawnInterval: 0.68,
        meteorChance: 0.3,
        itemSpeedMin: 150,
        itemSpeedMax: 200,
        timeBonus: 15,
      },
    ],
  };

  global.GAME_CONFIG = GAME_CONFIG;
})(window);
