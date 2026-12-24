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
      wallThickness: 4,
    },

    // Visually distinct arena zones (2x2 grid inside the arena)
    zones: [
      {
        id: "blue",
        label: "BLUE ZONE",
        color: "#2563eb",
        fill: "rgba(37, 99, 235, 0.22)",
        activeFill: "rgba(59, 130, 246, 0.36)",
        border: "rgba(96, 165, 250, 0.65)",
        labelColor: "#93c5fd",
        ability: {
          id: "shield",
          name: "Shield",
          cooldown: 8,
          duration: 4,
        },
        col: 0,
        row: 0,
      },
      {
        id: "red",
        label: "RED ZONE",
        color: "#dc2626",
        fill: "rgba(220, 38, 38, 0.22)",
        activeFill: "rgba(239, 68, 68, 0.36)",
        border: "rgba(248, 113, 113, 0.65)",
        labelColor: "#fca5a5",
        ability: {
          id: "attack",
          name: "Pulse Attack",
          cooldown: 2.5,
          range: 115,
        },
        col: 1,
        row: 0,
      },
      {
        id: "green",
        label: "GREEN ZONE",
        color: "#16a34a",
        fill: "rgba(22, 163, 74, 0.22)",
        activeFill: "rgba(34, 197, 94, 0.36)",
        border: "rgba(74, 222, 128, 0.65)",
        labelColor: "#86efac",
        ability: {
          id: "heal",
          name: "Heal +1",
          cooldown: 8,
          amount: 1,
        },
        col: 0,
        row: 1,
      },
      {
        id: "yellow",
        label: "YELLOW ZONE",
        color: "#ca8a04",
        fill: "rgba(202, 138, 4, 0.22)",
        activeFill: "rgba(234, 179, 8, 0.36)",
        border: "rgba(250, 204, 21, 0.65)",
        labelColor: "#fde047",
        ability: {
          id: "boost",
          name: "Speed Boost",
          cooldown: 6,
          duration: 3,
          multiplier: 1.6,
        },
        col: 1,
        row: 1,
      },
    ],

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
      zoneEnter: 5,
      abilityUse: 15,
      avoidHazard: 5,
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
