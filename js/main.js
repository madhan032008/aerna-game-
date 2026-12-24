window.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("gameCanvas");
  const game = new window.Game(canvas, window.GAME_CONFIG);
  game.start();
});
