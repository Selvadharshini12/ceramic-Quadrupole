// js/controls.js — Deduplicated keyboard & logical-coordinate canvas mouse controls.

const MOVEMENT_CODES = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight"
]);

const PREVENT_DEFAULT_CODES = new Set([...MOVEMENT_CODES, "Space"]);

export class ControlsManager {
  constructor({ canvas, logicalWidth, logicalHeight, handlers }) {
    this.canvas = canvas;
    this.logicalWidth = logicalWidth;
    this.logicalHeight = logicalHeight;
    this.handlers = handlers;

    this.keys = new Set();
    this.pointer = { x: -1000, y: -1000, inside: false };
    this.abortController = new AbortController();

    this.#bind();
  }

  #bind() {
    const signal = this.abortController.signal;

    window.addEventListener(
      "keydown",
      (event) => {
        const code = event.code;
        if (PREVENT_DEFAULT_CODES.has(code)) {
          event.preventDefault();
        }

        if (MOVEMENT_CODES.has(code)) {
          this.keys.add(code);
          return;
        }

        // Prevent accidental repeated triggers while a key is held down.
        if (event.repeat) return;

        switch (code) {
          case "Space":
            this.handlers.onAlternate?.();
            break;
          case "KeyE":
            this.handlers.onInteract?.();
            break;
          case "KeyP":
            this.handlers.onPauseToggle?.();
            break;
          case "Escape":
            this.handlers.onEscape?.();
            break;
          case "KeyR":
            this.handlers.onRestart?.();
            break;
          default:
            break;
        }
      },
      { signal }
    );

    window.addEventListener(
      "keyup",
      (event) => {
        if (MOVEMENT_CODES.has(event.code)) {
          this.keys.delete(event.code);
        }
      },
      { signal }
    );

    window.addEventListener(
      "blur",
      () => {
        this.keys.clear();
      },
      { signal }
    );

    this.canvas.addEventListener(
      "mousemove",
      (event) => {
        const pt = this.#toLogicalCoords(event);
        this.pointer.x = pt.x;
        this.pointer.y = pt.y;
        this.pointer.inside = true;
        this.handlers.onPointerMove?.(pt);
      },
      { signal }
    );

    this.canvas.addEventListener(
      "mouseleave",
      () => {
        this.pointer.inside = false;
      },
      { signal }
    );

    this.canvas.addEventListener(
      "pointerdown",
      (event) => {
        if (event.button !== 0) return;
        const pt = this.#toLogicalCoords(event);
        this.pointer.x = pt.x;
        this.pointer.y = pt.y;
        this.handlers.onCanvasClick?.(pt);
      },
      { signal }
    );
  }

  #toLogicalCoords(event) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.logicalWidth / Math.max(1, rect.width);
    const scaleY = this.logicalHeight / Math.max(1, rect.height);
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY
    };
  }

  getMovementVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) x -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) x += 1;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) y -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) y += 1;
    return { x, y };
  }

  clearKeys() {
    this.keys.clear();
  }

  destroy() {
    this.keys.clear();
    this.abortController.abort();
  }
}
