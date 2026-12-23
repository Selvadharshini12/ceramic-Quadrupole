// js/main.js — Application bootstrap, Canvas DPR sizing, and lifecycle wiring.

import { CeramicQuadrupoleGame } from "./game.js";

export const LOGICAL_WIDTH = 1280;
export const LOGICAL_HEIGHT = 720;

let gameInstance = null;

function initApp() {
  const canvas = document.getElementById("game-canvas");
  if (!canvas) {
    throw new Error("Ceramic Quadrupole: #game-canvas element missing.");
  }

  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) {
    throw new Error("Ceramic Quadrupole: 2D Canvas context unavailable.");
  }

  const syncCanvasResolution = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(LOGICAL_WIDTH * dpr);
    const targetH = Math.round(LOGICAL_HEIGHT * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  syncCanvasResolution();

  gameInstance = new CeramicQuadrupoleGame({
    canvas,
    ctx,
    width: LOGICAL_WIDTH,
    height: LOGICAL_HEIGHT,
    onResize: syncCanvasResolution
  });

  const handleResize = () => {
    syncCanvasResolution();
    gameInstance?.handleResize();
  };

  window.addEventListener("resize", handleResize);
  window.addEventListener("beforeunload", () => {
    window.removeEventListener("resize", handleResize);
    gameInstance?.destroy();
    gameInstance = null;
  });

  gameInstance.start();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initApp, { once: true });
} else {
  initApp();
}
