// Black Tide — tuning for the whole game. One place for every number the
// world, the renderer and the screenshots agree on.
export const STEP = 1 / 60;
export const VIEW_W = 1280;
export const VIEW_H = 720;

// The charted sea: bigger than the screen, so there is somewhere to explore.
export const SEA_W = 3600;
export const SEA_H = 2600;

// A voyage lasts four minutes; the score is the gold you bank by then.
export const VOYAGE_SECONDS = 240;
export const BEST_KEY = 'black-tide-best-gold';

// Wind: direction in radians, strength in knots. Sailing with it is fast,
// across it is steady, straight into it is nearly stopped ("in irons").
export const WIND = {
  startDirection: -0.6,
  startStrength: 12,
  minStrength: 7,
  maxStrength: 17,
  veerPerSecond: 0.008,
};

// The player's sloop.
export const PLAYER = {
  radius: 20,
  hull: 100,
  maxSpeed: 150,
  turnRate: 1.5,
  gunsPerSide: 3,
  reloadSeconds: 2.4,
  reloadPerCrew: 0.12,
  minReloadSeconds: 1.0,
  cannonRange: 270,
  cannonDamage: 9,
  ballSpeed: 420,
  crew: 6,
  cargoHold: 6,
  sailLevels: 4,
};

// Cargo: each unit in the hold costs speed but sells for gold at a port.
export const CARGO = {
  speedPenaltyPerUnit: 0.03,
  chestValue: 80,
  lootValue: 12,
};

// Enemy kinds: raider (fast, thin hull), hunter (chases you), guard (holds the X).
export const ENEMY = {
  raider: { radius: 17, hull: 30, maxSpeed: 165, turnRate: 1.7, guns: 2, reload: 3.0, damage: 5, gold: 25, color: '#b8452e' },
  hunter: { radius: 21, hull: 65, maxSpeed: 135, turnRate: 1.3, guns: 4, reload: 2.6, damage: 8, gold: 45, color: '#2e2a33' },
  guard: { radius: 19, hull: 50, maxSpeed: 120, turnRate: 1.2, guns: 3, reload: 2.8, damage: 7, gold: 35, color: '#7a5a1e' },
};
export const MAX_ENEMIES = 5;
export const ENEMY_SPAWN_SECONDS = 9;

// Treasure: three X marks on the chart, each guarded while its chest is there.
export const TREASURE_COUNT = 3;
export const DIG_SECONDS = 3;
export const DIG_RADIUS = 70;

// Ports: dock (E) to trade. Prices are in gold.
export const PORTS = [
  { name: 'Port Royal', x: 420, y: 480, radius: 90 },
  { name: 'Tortuga', x: 3180, y: 2120, radius: 90 },
];
export const SHOP = {
  repairPerHull: 1,
  crewCost: 30,
  gunCost: 60,
  holdCost: 40,
  maxGunsPerSide: 6,
  maxCrew: 14,
};

// Islands: sand, palms and a rock ring the ship cannot cross.
export const ISLANDS = [
  { x: 900, y: 620, r: 150 },
  { x: 1800, y: 420, r: 120 },
  { x: 2700, y: 760, r: 170 },
  { x: 700, y: 1700, r: 170 },
  { x: 1700, y: 1500, r: 130 },
  { x: 2600, y: 1900, r: 150 },
  { x: 3150, y: 1300, r: 110 },
];
