// js/menu.js — Overlay screen navigation, button bindings, and summary stat rendering.

const SCREEN_IDS = {
  MAIN_MENU: "screen-main-menu",
  LEVEL_SELECT: "screen-level-select",
  CONTROLS: "screen-controls",
  L1_INTRO: "screen-intro",
  L2_INTRO: "screen-intro",
  PAUSE: "screen-pause",
  L1_VICTORY: "screen-l1-victory",
  L2_UNLOCK: "screen-l1-victory",
  VICTORY: "screen-victory",
  GAME_OVER: "screen-gameover"
};

export class MenuController {
  constructor(handlers) {
    this.handlers = handlers;
    this.overlayLayer = document.getElementById("overlay-layer");
    this.screens = Array.from(this.overlayLayer.querySelectorAll(".screen"));
    this.abortController = new AbortController();

    this.cardL2 = document.getElementById("card-level-2");
    this.statusL2 = document.getElementById("l2-status");
    this.btnPlayL2 = document.getElementById("btn-play-level-2");
    this.btnMenuMute = document.getElementById("btn-menu-mute");

    this.introKicker = document.getElementById("intro-kicker");
    this.introTitle = document.getElementById("intro-title");
    this.introCopy = document.getElementById("intro-copy");
    this.introTips = document.getElementById("intro-tips");
    this.btnStartLevel = document.getElementById("btn-start-level");

    this.l1VicKicker = document.getElementById("l1-vic-kicker");
    this.l1VicTitle = document.getElementById("l1-vic-title");
    this.l2UnlockBanner = document.getElementById("l2-unlock-banner");
    this.l1VicStats = document.getElementById("l1-vic-stats");

    this.finalVicStats = document.getElementById("final-vic-stats");
    this.gameOverReason = document.getElementById("gameover-reason");
    this.gameOverStats = document.getElementById("gameover-stats");

    this.#bindEvents();
  }

  #bindEvents() {
    const signal = this.abortController.signal;
    this.overlayLayer.addEventListener(
      "click",
      (event) => {
        const button = event.target.closest("button[data-action]");
        if (!button || button.disabled) return;
        const action = button.dataset.action;
        const level = Number(button.dataset.level || 0);
        this.handlers.onAction?.(action, level);
      },
      { signal }
    );
  }

  setMuteLabel(muted) {
    if (this.btnMenuMute) {
      this.btnMenuMute.textContent = muted ? "Sound: OFF" : "Sound: ON";
    }
  }

  setLevel2Unlocked(unlocked) {
    if (!this.cardL2 || !this.statusL2 || !this.btnPlayL2) return;
    this.cardL2.classList.toggle("locked", !unlocked);
    this.statusL2.textContent = unlocked ? "OPEN" : "LOCKED";
    this.statusL2.classList.toggle("unlocked", unlocked);
    this.btnPlayL2.disabled = !unlocked;
    this.btnPlayL2.textContent = unlocked ? "Play Level 2" : "Complete Level 1";
  }

  hideAll() {
    this.overlayLayer.classList.add("hidden");
    this.overlayLayer.classList.add("transparent-clear");
    for (const screen of this.screens) {
      screen.classList.add("hidden");
    }
  }

  showState(state, payload = {}) {
    const screenId = SCREEN_IDS[state];
    if (!screenId) {
      this.hideAll();
      return;
    }

    this.overlayLayer.classList.remove("hidden", "transparent-clear");
    for (const screen of this.screens) {
      screen.classList.toggle("hidden", screen.id !== screenId);
    }

    if ((state === "L1_INTRO" || state === "L2_INTRO") && payload.levelConfig) {
      this.#populateIntro(payload.levelConfig);
    } else if (state === "L1_VICTORY" || state === "L2_UNLOCK") {
      this.#populateLevel1Victory(state === "L2_UNLOCK", payload.stats || []);
    } else if (state === "VICTORY") {
      this.#renderStats(this.finalVicStats, payload.stats || []);
    } else if (state === "GAME_OVER") {
      this.gameOverReason.textContent = payload.reason || "Containment lost.";
      this.#renderStats(this.gameOverStats, payload.stats || []);
    }
  }

  #populateIntro(levelConfig) {
    this.introKicker.textContent = levelConfig.kicker;
    this.introTitle.textContent = levelConfig.name;
    this.introCopy.textContent = levelConfig.intro;
    this.btnStartLevel.textContent = levelConfig.id === 1 ? "Begin First Firing" : "Enter Shadow Kiln";
    this.introTips.replaceChildren();

    for (const tip of levelConfig.tips || []) {
      const card = document.createElement("div");
      card.className = "tip-card";
      const heading = document.createElement("strong");
      heading.textContent = tip.label;
      const body = document.createElement("span");
      body.textContent = tip.text;
      card.append(heading, body);
      this.introTips.append(card);
    }
  }

  #populateLevel1Victory(newlyUnlocked, stats) {
    this.l1VicKicker.textContent = newlyUnlocked ? "CHAMBER II UNSEALED" : "CHAMBER I STABILIZED";
    this.l1VicTitle.textContent = newlyUnlocked ? "Level 2 Unlocked!" : "First Firing Complete";
    this.l2UnlockBanner.classList.toggle("hidden", !newlyUnlocked);
    this.#renderStats(this.l1VicStats, stats);
  }

  #renderStats(container, stats) {
    container.replaceChildren();
    for (const item of stats) {
      const box = document.createElement("div");
      box.className = "stat-box";
      const label = document.createElement("span");
      label.className = "stat-label";
      label.textContent = item.label;
      const val = document.createElement("span");
      val.className = "stat-val";
      val.textContent = item.value;
      box.append(label, val);
      container.append(box);
    }
  }

  destroy() {
    this.abortController.abort();
  }
}
