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

const LEVEL_2 = {
  id: 2,
  kicker: "CHAMBER II",
  name: "The Shadow Kiln",
  theme: "kiln2",
  timeLimit: 135,
  targetCaptures: 16,
  tubeHalfWidth: 42,
  playerStart: { x: 210, y: 505 },
  bounds: { minX: 48, maxX: 1232, minY: 84, maxY: 616 },
  resources: {
    initialStability: 100,
    initialEnergy: 100,
    energyRegen: 7.4,
    switchEnergyCost: 7.5,
    poleToggleEnergyCost: 4.0,
    initialTemp: 520,
    tempMin: 360,
    tempMax: 1120,
    ambientTemp: 520,
    coolingRate: 13.5,
    switchHeat: 42,
    poleToggleHeat: 22,
    wallHitStabilityLoss: 5.2,
    overheatStabilityDrain: 11.5,
    overheatThreshold: 870
  },
  intro:
    "The deeper kiln burns hotter and unforgiving. Coordinate twin quadrupole assemblies while outrunning your 3-second trailing shadow echo and dodging expanding thermal crack lines.",
  tips: [
    { label: "3-SECOND SHADOW", text: "An echo retraces your exact path 3 seconds behind. Never linger or double back." },
    { label: "THERMAL CRACKS", text: "Fissures glow orange before splitting open and spreading across the chamber." },
    { label: "TWIN QUADRUPOLES", text: "Press E or click a node/electrode to switch between Assembly A and B." }
  ],
  source: { x: 125, y: 225 },
  collector: { x: 1150, y: 220, radius: 36 },
  tube: [
    { x: 125, y: 225 },
    { x: 265, y: 225 },
    { x: 380, y: 315 },
    { x: 455, y: 315 },
    { x: 540, y: 315 },
    { x: 640, y: 440 },
    { x: 745, y: 440 },
    { x: 825, y: 330 },
    { x: 895, y: 330 },
    { x: 965, y: 330 },
    { x: 1055, y: 220 },
    { x: 1150, y: 220 }
  ],
  quadrupoles: [
    {
      id: "A",
      label: "QUADRUPOLE A",
      x: 455,
      y: 315,
      radius: 86,
      poleRadius: 20,
      fieldStrength: 300,
      fieldRange: 165,
      active: true,
      polarity: { N: 1, E: -1, S: 1, W: -1 },
      controlNodes: [
        { id: "A1", label: "NODE A1", x: 305, y: 495, radius: 22 },
        { id: "A2", label: "NODE A2", x: 535, y: 525, radius: 22 }
      ]
    },
    {
      id: "B",
      label: "QUADRUPOLE B",
      x: 895,
      y: 330,
      radius: 86,
      poleRadius: 20,
      fieldStrength: 310,
      fieldRange: 165,
      active: false,
      polarity: { N: -1, E: 1, S: -1, W: 1 },
      controlNodes: [
        { id: "B1", label: "NODE B1", x: 740, y: 185, radius: 22 },
        { id: "B2", label: "NODE B2", x: 1020, y: 500, radius: 22 }
      ]
    }
  ],
  stages: [
    {
      name: "Ember Wake",
      capturesRequired: 5,
      spawnInterval: 2.35,
      ionSpeed: 132,
      maxConcurrent: 4,
      message: "Shadow Kiln: Your echo awakens in 3 seconds. Keep moving!"
    },
    {
      name: "Fissure Surge",
      capturesRequired: 11,
      spawnInterval: 1.9,
      ionSpeed: 152,
      maxConcurrent: 5,
      message: "Stage 2: Thermal cracks spread faster — coordinate A & B!"
    },
    {
      name: "Crucible Edge",
      capturesRequired: 16,
      spawnInterval: 1.55,
      ionSpeed: 170,
      maxConcurrent: 6,
      message: "Stage 3: Maximum kiln pressure! Hold stability to win."
    }
  ],
  hazards: {
    shadowEnabled: true,
    shadowDelay: 3.0,
    shadowRadius: 15,
    shadowWarningDistance: 120,
    cracksEnabled: true,
    crackSpawnInterval: 8.5,
    maxActiveCracks: 3,
    crackAnchors: [
      { x1: 180, y1: 375, x2: 390, y2: 560 },
      { x1: 590, y1: 150, x2: 675, y2: 345 },
      { x1: 425, y1: 565, x2: 740, y2: 545 },
      { x1: 690, y1: 275, x2: 885, y2: 145 },
      { x1: 820, y1: 550, x2: 1120, y2: 430 },
      { x1: 990, y1: 140, x2: 1185, y2: 375 }
    ]
  }
};

const LEVEL_REGISTRY = {
  1: LEVEL_1,
  2: LEVEL_2
};

export function getLevelConfig(levelId) {
  return LEVEL_REGISTRY[levelId] || LEVEL_1;
}

export function getAvailableLevelIds() {
  return Object.keys(LEVEL_REGISTRY).map(Number);
}
