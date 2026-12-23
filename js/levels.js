// js/levels.js — Data-driven chamber layouts, stages, and resource tuning.

const LEVEL_1 = {
  id: 1,
  kicker: "CHAMBER I",
  name: "The First Firing",
  theme: "kiln1",
  timeLimit: 125,
  targetCaptures: 12,
  tubeHalfWidth: 46,
  playerStart: { x: 315, y: 535 },
  bounds: { minX: 48, maxX: 1232, minY: 84, maxY: 616 },
  resources: {
    initialStability: 100,
    initialEnergy: 100,
    energyRegen: 8.5,
    switchEnergyCost: 6.5,
    poleToggleEnergyCost: 3.5,
    initialTemp: 410,
    tempMin: 360,
    tempMax: 1120,
    ambientTemp: 410,
    coolingRate: 18,
    switchHeat: 34,
    poleToggleHeat: 18,
    wallHitStabilityLoss: 4.2,
    overheatStabilityDrain: 9.5,
    overheatThreshold: 880
  },
  intro:
    "Learn to steer drifting cyan ions through the ancient terracotta conduit. Switch the four ceramic electrodes to focus each wave into the collection vessel before stability or kiln heat gives out.",
  tips: [
    { label: "STAGE PROGRESSION", text: "Deliver 12 ions across 3 escalating flow stages." },
    { label: "ALTERNATE POLES", text: "Press Space to invert N/S & E/W together. Click any pole for fine tweaks." },
    { label: "ENERGY & HEAT", text: "Rapid switching drains field energy and raises kiln temperature." }
  ],
  source: { x: 145, y: 455 },
  collector: { x: 1125, y: 345, radius: 38 },
  tube: [
    { x: 145, y: 455 },
    { x: 295, y: 455 },
    { x: 430, y: 355 },
    { x: 560, y: 355 },
    { x: 640, y: 355 },
    { x: 725, y: 355 },
    { x: 855, y: 260 },
    { x: 1005, y: 260 },
    { x: 1125, y: 345 }
  ],
  quadrupoles: [
    {
      id: "A",
      label: "QUADRUPOLE A",
      x: 640,
      y: 355,
      radius: 96,
      poleRadius: 21,
      fieldStrength: 280,
      fieldRange: 175,
      active: true,
      polarity: { N: 1, E: -1, S: 1, W: -1 },
      controlNodes: [
        { id: "A1", label: "NODE A1", x: 505, y: 505, radius: 22 },
        { id: "A2", label: "NODE A2", x: 775, y: 505, radius: 22 }
      ]
    }
  ],
  stages: [
    {
      name: "Warm Draw",
      capturesRequired: 4,
      spawnInterval: 2.8,
      ionSpeed: 112,
      maxConcurrent: 3,
      message: "Stage 1: Flip poles with Space or click electrodes to guide ions upward."
    },
    {
      name: "Glaze Current",
      capturesRequired: 8,
      spawnInterval: 2.15,
      ionSpeed: 132,
      maxConcurrent: 4,
      message: "Stage 2: Faster ion stream — watch your field energy and temperature."
    },
    {
      name: "Peak Firing",
      capturesRequired: 12,
      spawnInterval: 1.75,
      ionSpeed: 152,
      maxConcurrent: 5,
      message: "Stage 3: Full firing pressure! Deliver the final ions cleanly."
    }
  ],
  hazards: {
    shadowEnabled: false,
    shadowDelay: 3.0,
    cracksEnabled: false,
    crackAnchors: []
  }
};

const LEVEL_REGISTRY = {
  1: LEVEL_1
};

export function getLevelConfig(levelId) {
  return LEVEL_REGISTRY[levelId] || LEVEL_1;
}

export function getAvailableLevelIds() {
  return Object.keys(LEVEL_REGISTRY).map(Number);
}
