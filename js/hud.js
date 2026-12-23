// js/hud.js — Live DOM HUD synchronization for resources, captures, polarity, and alerts.

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export class HudController {
  constructor(handlers = {}) {
    this.handlers = handlers;
    this.root = document.getElementById("hud");
    this.levelCode = document.getElementById("hud-level-code");
    this.levelName = document.getElementById("hud-level-name");
    this.stage = document.getElementById("hud-stage");
    this.capturesText = document.getElementById("hud-captures");
    this.captureBar = document.getElementById("hud-capture-bar");
    this.timerPlate = document.getElementById("hud-timer-plate");
    this.timerText = document.getElementById("hud-timer");

    this.stabilityVal = document.getElementById("hud-stability-val");
    this.stabilityBar = document.getElementById("hud-stability-bar");
    this.energyVal = document.getElementById("hud-energy-val");
    this.energyBar = document.getElementById("hud-energy-bar");
    this.tempVal = document.getElementById("hud-temp-val");
    this.tempBar = document.getElementById("hud-temp-bar");

    this.nodeLabel = document.getElementById("hud-node-label");
    this.chips = {
      N: document.getElementById("chip-n"),
      E: document.getElementById("chip-e"),
      S: document.getElementById("chip-s"),
      W: document.getElementById("chip-w")
    };

    this.warningBanner = document.getElementById("warning-banner");
    this.warningText = document.getElementById("warning-text");

    this.btnMute = document.getElementById("btn-hud-mute");
    this.btnRestart = document.getElementById("btn-hud-restart");
    this.btnPause = document.getElementById("btn-hud-pause");

    this.abortController = new AbortController();
    this.#bindButtons();
  }

  #bindButtons() {
    const signal = this.abortController.signal;
    this.btnMute?.addEventListener("click", () => this.handlers.onMute?.(), { signal });
    this.btnRestart?.addEventListener("click", () => this.handlers.onRestart?.(), { signal });
    this.btnPause?.addEventListener("click", () => this.handlers.onPause?.(), { signal });
  }

  show() {
    this.root.classList.remove("hidden");
  }

  hide() {
    this.root.classList.add("hidden");
  }

  setMuteState(muted) {
    if (!this.btnMute) return;
    this.btnMute.classList.toggle("muted", muted);
    this.btnMute.textContent = muted ? "OFF" : "SFX";
  }

  update(snapshot) {
    const {
      levelId,
      levelName,
      stageIndex,
      totalStages,
      captures,
      targetCaptures,
      timeRemaining,
      stability,
      energy,
      temperature,
      tempMin,
      tempMax,
      activeNodeLabel,
      poles,
      warning
    } = snapshot;

    this.levelCode.textContent = `LEVEL ${levelId}`;
    this.levelName.textContent = levelName;
    this.stage.textContent = `STAGE ${stageIndex} / ${totalStages}`;

    this.capturesText.textContent = `${captures} / ${targetCaptures}`;
    const capPct = Math.min(100, (captures / Math.max(1, targetCaptures)) * 100);
    this.captureBar.style.width = `${capPct.toFixed(1)}%`;

    this.timerText.textContent = formatClock(timeRemaining);
    this.timerPlate.classList.toggle("urgent", timeRemaining <= 20);

    const stabPct = Math.max(0, Math.min(100, stability));
    this.stabilityVal.textContent = `${Math.round(stabPct)}%`;
    this.stabilityBar.style.width = `${stabPct.toFixed(1)}%`;
    this.stabilityBar.classList.toggle("meter-danger", stabPct <= 30);

    const energyPct = Math.max(0, Math.min(100, energy));
    this.energyVal.textContent = `${Math.round(energyPct)}%`;
    this.energyBar.style.width = `${energyPct.toFixed(1)}%`;
    this.energyBar.classList.toggle("meter-danger", energyPct <= 22);

    const tempPct = Math.max(
      0,
      Math.min(100, ((temperature - tempMin) / Math.max(1, tempMax - tempMin)) * 100)
    );
    this.tempVal.textContent = `${Math.round(temperature)}°C`;
    this.tempBar.style.width = `${tempPct.toFixed(1)}%`;
    this.tempBar.classList.toggle("meter-danger", tempPct >= 78);

    this.nodeLabel.textContent = activeNodeLabel || "NODE A";
    if (poles) {
      for (const key of ["N", "E", "S", "W"]) {
        const chip = this.chips[key];
        if (!chip) continue;
        const pos = poles[key] > 0;
        chip.textContent = `${key} ${pos ? "+" : "−"}`;
        chip.classList.toggle("pole-pos", pos);
        chip.classList.toggle("pole-neg", !pos);
      }
    }

    if (warning) {
      this.warningBanner.classList.remove("hidden");
      this.warningText.textContent = warning;
    } else {
      this.warningBanner.classList.add("hidden");
    }
  }

  destroy() {
    this.abortController.abort();
  }
}
